package savethewatt.server;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.Base64;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import savethewatt.exception.*;
import savethewatt.integration.*;
import savethewatt.model.*;
import savethewatt.service.*;

/** Local REST server connecting React to the Java-only business logic. */
public class WebServer {
    private final HttpServer server;
    private final EnergyManager manager;
    private final ReportGenerator reports = new ReportGenerator();
    private final SavingPlanner savings = new SavingPlanner();
    private final WeatherService weather;
    private final EnergyAdvisor advisor;
    private final FrontendService ui;
    private final String frontendOrigin;
    private final String password = System.getenv().getOrDefault("APP_PASSWORD", "");
    private final String username = System.getenv().getOrDefault("APP_USERNAME", "savethewatt");

    public WebServer(int port, EnergyManager manager, WeatherService weather, AIService ai,
                     String frontendOrigin) throws IOException {
        this.manager = manager; this.weather = weather; this.frontendOrigin = frontendOrigin;
        this.advisor = new EnergyAdvisor(ai, weather, reports);
        this.ui = new FrontendService(manager, advisor, weather);
        String host = System.getenv().getOrDefault("HOST", "127.0.0.1");
        if (!host.equals("127.0.0.1") && !host.equals("localhost") && password.isBlank())
            throw new IOException("Set APP_PASSWORD before binding outside localhost.");
        server = HttpServer.create(new InetSocketAddress(host, port), 0);
        server.createContext("/api", this::handle);
        String staticDirectory = System.getenv("STATIC_DIR");
        if (staticDirectory != null && !staticDirectory.isBlank()) {
            Path root = Path.of(staticDirectory).toRealPath();
            server.createContext("/", ex -> serveStatic(ex, root));
        }
        // Default single-threaded request execution keeps the local demo simple.
    }
    public void start() { server.start(); }
    public void stop() { server.stop(0); }
    public int getPort() { return server.getAddress().getPort(); }

    private boolean authorized(HttpExchange ex) throws IOException {
        if (password.isBlank() || ex.getRequestURI().getPath().equals("/api/health")) return true;
        String auth=ex.getRequestHeaders().getFirst("Authorization");
        if (auth != null && auth.startsWith("Basic ")) {
            try {
                if (MessageDigest.isEqual(Base64.getDecoder().decode(auth.substring(6)),
                    (username+":"+password).getBytes(StandardCharsets.UTF_8))) return true;
            } catch (IllegalArgumentException ignored) {}
        }
        ex.getResponseHeaders().set("WWW-Authenticate","Basic realm=\"SaveTheWatt\"");
        ex.sendResponseHeaders(401,-1);
        return false;
    }
    private void serveStatic(HttpExchange ex, Path root) throws IOException {
        try {
            if (!authorized(ex)) return;
            if (!ex.getRequestMethod().equals("GET") && !ex.getRequestMethod().equals("HEAD")) {
                ex.sendResponseHeaders(405,-1); return;
            }
            String path = ex.getRequestURI().getPath();
            Path file = root.resolve(path.equals("/") ? "index.html" : path.substring(1)).normalize();
            if (!file.startsWith(root) || !Files.isRegularFile(file) || !file.toRealPath().startsWith(root)) {
                ex.sendResponseHeaders(404,-1); return;
            }
            String type = Files.probeContentType(file);
            if (file.toString().endsWith(".js")) type = "text/javascript";
            if (type != null) ex.getResponseHeaders().set("Content-Type", type);
            ex.getResponseHeaders().set("X-Content-Type-Options","nosniff");
            ex.getResponseHeaders().set("Cache-Control","no-cache");
            if (ex.getRequestMethod().equals("HEAD")) { ex.sendResponseHeaders(200,-1); return; }
            ex.sendResponseHeaders(200,Files.size(file));
            Files.copy(file, ex.getResponseBody());
        } finally { ex.close(); }
    }
    private void handle(HttpExchange exchange) throws IOException {
        try {
            if (!authorized(exchange)) return;
            String origin = exchange.getRequestHeaders().getFirst("Origin");
            if (origin != null) {
                String host = exchange.getRequestHeaders().getFirst("Host");
                if (!(origin.equals("https://" + host) || origin.equals("http://" + host) || origin.equals(frontendOrigin) || origin.equals("http://localhost:5173")
                        || origin.equals("http://127.0.0.1:5173"))) {
                    respond(exchange, 403, error("ForbiddenOrigin", "Frontend origin not allowed."));
                    return;
                }
                exchange.getResponseHeaders().set("Access-Control-Allow-Origin", origin);
                exchange.getResponseHeaders().set("Vary", "Origin");
            }
            exchange.getResponseHeaders().set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
            exchange.getResponseHeaders().set("Access-Control-Allow-Headers", "Content-Type");
            if (exchange.getRequestMethod().equals("OPTIONS")) {
                exchange.sendResponseHeaders(204, -1); return;
            }
            route(exchange);
        } catch (StorageFullException e) { respond(exchange, 409, error(e.getClass().getSimpleName(), e.getMessage())); }
        catch (InvalidMeterReadingException e) { respond(exchange, 422, error(e.getClass().getSimpleName(), e.getMessage())); }
        catch (NotFoundException e) { respond(exchange, 404, error(e.getClass().getSimpleName(), e.getMessage())); }
        catch (InvalidInputException | IllegalArgumentException | DateTimeParseException e) {
            respond(exchange, 400, error(e instanceof InvalidInputException ? e.getClass().getSimpleName()
                    : "InvalidInputException", e.getMessage()));
        } catch (IOException e) {
            System.err.println("Request or storage I/O failed: " + e.getClass().getSimpleName());
            respond(exchange, 500, error("StorageError", "Unable to complete the operation."));
        } catch (RuntimeException e) {
            System.err.println("Unexpected request failure: " + e.getClass().getSimpleName());
            respond(exchange, 500, error("ServerError", "Unexpected server error."));
        } finally { exchange.close(); }
    }

    private void route(HttpExchange ex) throws IOException, InvalidInputException {
        String method = ex.getRequestMethod(), path = ex.getRequestURI().getPath();
        if (path.endsWith("/") && path.length() > 1) path = path.substring(0, path.length()-1);
        if (path.startsWith("/api/ui/")) {
            JsonHelper result;
            if (method.equals("GET")) result = switch(path) {
                case "/api/ui/dashboard" -> ui.dashboard();
                case "/api/ui/appliances" -> JsonHelper.object().put("appliances", ui.appliances());
                case "/api/ui/settings" -> ui.settings();
                case "/api/ui/prediction" -> ui.prediction();
                case "/api/ui/weather" -> ui.weather();
                default -> throw new NotFoundException("Endpoint not found.");
            };
            else if (method.equals("POST")) {
                JsonHelper b = body(ex);
                result = switch(path) {
                    case "/api/ui/settings" -> ui.saveSettings(b, false);
                    case "/api/ui/onboarding/complete" -> ui.saveSettings(b, true);
                    case "/api/ui/appliances/add" -> ui.saveAppliance(b,false);
                    case "/api/ui/appliances/update" -> ui.saveAppliance(b,true);
                    case "/api/ui/appliances/delete" -> {
                        manager.deleteAppliance(b.get("id").text());
                        yield JsonHelper.object().put("deleted",true);
                    }
                    case "/api/ui/usage" -> ui.logUsage(b.get("entries"));
                    case "/api/ui/simulate" -> ui.simulate(b.get("adjustments"));
                    case "/api/ui/advice" -> ui.advice(b);
                    case "/api/ui/reports" -> ui.report();
                    default -> throw new NotFoundException("Endpoint not found.");
                };
            } else throw new NotFoundException("Endpoint not found.");
            respond(ex,200,result); return;
        }
        if (method.equals("GET")) {
            switch (path) {
                case "/api/health" -> { respond(ex, 200, JsonHelper.object().put("status", "ok")); return; }
                case "/api/dashboard", "/api/bill", "/api/prediction" -> { respond(ex, 200, reports.dashboard(manager)); return; }
                case "/api/reports" -> { respond(ex, 200, reports.report(manager)); return; }
                case "/api/rooms" -> {
                    JsonHelper list = JsonHelper.array();
                    for (Room r : manager.getRooms()) list.add(roomJson(r));
                    respond(ex, 200, list); return;
                }
                case "/api/appliances" -> {
                    JsonHelper list = JsonHelper.array();
                    for (Appliance a : manager.getAppliances()) list.add(reports.applianceJson(a, manager.getSettings()));
                    respond(ex, 200, list); return;
                }
                case "/api/meter-readings" -> {
                    JsonHelper list = JsonHelper.array();
                    for (MeterReading r : manager.getReadings()) list.add(readingJson(r));
                    respond(ex, 200, list); return;
                }
                case "/api/settings" -> { respond(ex, 200, settingsJson(manager.getSettings())); return; }
                case "/api/weather" -> {
                    UserSettings s = manager.getSettings();
                    respond(ex, 200, WeatherService.toJson(weather.getWeather(s), s.getLocation())); return;
                }
            }
            if (path.startsWith("/api/appliances/")) {
                respond(ex, 200, reports.applianceJson(manager.findAppliance(id(path, "/api/appliances/")), manager.getSettings())); return;
            }
            if (path.startsWith("/api/rooms/")) {
                respond(ex, 200, roomJson(manager.findRoom(id(path, "/api/rooms/")))); return;
            }
        }
        if (method.equals("POST")) {
            switch (path) {
                case "/api/rooms" -> { performRoomAdd(ex); return; }
                case "/api/appliances" -> { performAppliance(ex, null); return; }
                case "/api/meter-readings" -> {
                    JsonHelper b = body(ex);
                    MeterReading reading = manager.addReading(LocalDate.parse(b.get("date").text()), b.get("readingKwh").number());
                    respond(ex, 201, readingJson(reading)); return;
                }
                case "/api/savings" -> {
                    JsonHelper b = body(ex);
                    Appliance a = manager.findAppliance(b.get("applianceId").text());
                    double reducedHours = b.get("reducedHoursPerDay").number();
                    double savedKwh = savings.calculateSavedEnergy(a, reducedHours, ReportGenerator.ESTIMATE_DAYS);
                    respond(ex, 200, JsonHelper.object().put("applianceId", a.getId())
                            .put("reducedHoursPerDay", reducedHours).put("monthlyKwhSaved", savedKwh)
                            .put("monthlyCostSaved", savedKwh * manager.getSettings().getElectricityRate())
                            .put("estimateDays", ReportGenerator.ESTIMATE_DAYS)); return;
                }
                case "/api/chat" -> {
                    JsonHelper b = body(ex);
                    respond(ex, 200, advisor.ask(manager, b.get("message").text(), b.get("history"))); return;
                }
                case "/api/settings" -> { performSettings(ex); return; }
            }
        }
        if (method.equals("PUT")) {
            if (path.equals("/api/settings")) { performSettings(ex); return; }
            if (path.startsWith("/api/rooms/")) {
                Room r = manager.renameRoom(id(path, "/api/rooms/"), body(ex).get("name").text());
                respond(ex, 200, roomJson(r)); return;
            }
            if (path.startsWith("/api/appliances/")) { performAppliance(ex, id(path, "/api/appliances/")); return; }
        }
        if (method.equals("DELETE")) {
            if (path.startsWith("/api/appliances/")) manager.deleteAppliance(id(path, "/api/appliances/"));
            else if (path.startsWith("/api/rooms/")) manager.deleteRoom(id(path, "/api/rooms/"));
            else if (path.startsWith("/api/meter-readings/")) manager.deleteLatestReading(id(path, "/api/meter-readings/"));
            else { throw new NotFoundException("Endpoint not found."); }
            respond(ex, 200, JsonHelper.object().put("deleted", true)); return;
        }
        throw new NotFoundException("Endpoint not found.");
    }
    private void performRoomAdd(HttpExchange ex) throws IOException, InvalidInputException {
        Room r = manager.addRoom(body(ex).get("name").text());
        respond(ex, 201, roomJson(r));
    }
    private void performSettings(HttpExchange ex) throws IOException, InvalidInputException {
        JsonHelper b = body(ex);
        UserSettings old = manager.getSettings();
        UserSettings s = new UserSettings(b.get("location").textOr(old.getLocation()),
                b.get("latitude").numberOr(old.getLatitude()), b.get("longitude").numberOr(old.getLongitude()),
                b.get("electricityRate").numberOr(old.getElectricityRate()),
                b.get("monthlyBudget").numberOr(old.getMonthlyBudget()), old.getPreviousMonthBill(), old.getBillingPeriod(), old.isOnboardingCompleted());
        manager.updateSettings(s); respond(ex, 200, settingsJson(s));
    }
    private void performAppliance(HttpExchange ex, String id) throws IOException, InvalidInputException {
        JsonHelper b = body(ex);
        String type = b.get("type").textOr("REGULAR"), name = b.get("name").text(), roomId = b.get("roomId").text();
        double w = b.get("wattage").number(), hours = b.get("hoursPerDay").number();
        int quantity = b.get("quantity").isNull() ? 1 : b.get("quantity").integer();
        double duty = b.get("dutyCycle").numberOr(1.0);
        Appliance a = id == null ? manager.addAppliance(type, name, roomId, w, hours, quantity, duty)
                : manager.updateAppliance(id, type, name, roomId, w, hours, quantity, duty);
        respond(ex, id == null ? 201 : 200, reports.applianceJson(a, manager.getSettings()));
    }
    private String id(String path, String prefix) throws NotFoundException {
        String id = path.substring(prefix.length());
        if (id.isBlank() || id.contains("/")) throw new NotFoundException("Invalid resource path.");
        return id;
    }
    private JsonHelper body(HttpExchange ex) throws IOException, InvalidInputException {
        byte[] bytes = ex.getRequestBody().readNBytes(100_001);
        if (bytes.length > 100_000) throw new InvalidInputException("Request body is too large.");
        JsonHelper b = JsonHelper.parse(new String(bytes, StandardCharsets.UTF_8));
        if (!b.isObject()) throw new InvalidInputException("Request body must be a JSON object.");
        return b;
    }
    private JsonHelper roomJson(Room r) {
        return JsonHelper.object().put("id", r.getId()).put("name", r.getName());
    }
    private JsonHelper readingJson(MeterReading r) {
        return JsonHelper.object().put("id", r.getId()).put("date", r.getDate().toString()).put("readingKwh", r.getReadingKwh());
    }
    private JsonHelper settingsJson(UserSettings s) {
        return JsonHelper.object().put("location", s.getLocation()).put("latitude", s.getLatitude())
                .put("longitude", s.getLongitude()).put("electricityRate", s.getElectricityRate())
                .put("monthlyBudget", s.getMonthlyBudget()).put("trackingMode", "MANUAL");
    }
    private JsonHelper error(String type, String message) {
        return JsonHelper.object().put("error", type).put("message", message == null ? "Invalid request." : message);
    }
    private void respond(HttpExchange ex, int status, JsonHelper json) throws IOException {
        byte[] data = json.toString().getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", "application/json; charset=UTF-8");
        ex.getResponseHeaders().set("Cache-Control", "no-store");
        ex.sendResponseHeaders(status, data.length);
        ex.getResponseBody().write(data);
    }
}
