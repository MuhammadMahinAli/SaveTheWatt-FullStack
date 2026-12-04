package savethewatt.integration;

import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.net.http.*;
import java.time.Duration;
import java.time.Instant;
import savethewatt.model.*;
import savethewatt.server.JsonHelper;

/** Google Weather current conditions; actual weather is never fabricated. */
public class WeatherService {
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private final String key;
    private WeatherData cached;
    private double cachedLatitude, cachedLongitude;
    private Instant attemptedAt = Instant.EPOCH;

    public WeatherService(String key) { this.key = key; }

    public synchronized WeatherData getWeather(UserSettings settings) {
        boolean sameLocation = cachedLatitude == settings.getLatitude() && cachedLongitude == settings.getLongitude();
        if (!sameLocation) { cached = null; attemptedAt = Instant.EPOCH; }
        cachedLatitude = settings.getLatitude(); cachedLongitude = settings.getLongitude();
        if (key == null || key.isBlank()) return unavailable("NOT_CONFIGURED");
        if (Duration.between(attemptedAt, Instant.now()).toMinutes() < 15)
            return cached == null ? unavailable("UNAVAILABLE") : cached;
        attemptedAt = Instant.now();
        try {
            String url = "https://weather.googleapis.com/v1/currentConditions:lookup?location.latitude="
                    + cachedLatitude + "&location.longitude=" + cachedLongitude
                    + "&key=" + URLEncoder.encode(key, StandardCharsets.UTF_8);
            HttpRequest request = HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(10))
                    .GET().build();
            HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) {
                System.err.println("Google Weather API returned HTTP " + response.statusCode());
                return failed();
            }
            WeatherData fresh = parseWeather(response.body());
            if (!"LIVE".equals(fresh.getStatus())) return failed();
            cached = fresh;
            return cached;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt(); return failed();
        } catch (Exception e) {
            System.err.println("Google Weather request failed (" + e.getClass().getSimpleName() + ").");
            return failed();
        }
    }
    public static WeatherData parseWeather(String body) {
        JsonHelper json = JsonHelper.parse(body);
        Double temperature = json.get("temperature").get("degrees").nullableNumber();
        if (temperature == null) return unavailable("UNAVAILABLE");
        return new WeatherData("LIVE", json.get("weatherCondition").get("description").get("text").textOr("Unknown"),
                json.get("currentTime").textOr(Instant.now().toString()), temperature,
                json.get("relativeHumidity").nullableNumber());
    }
    private WeatherData failed() {
        if (cached != null && cached.getTemperatureC() != null)
            cached = new WeatherData("STALE", cached.getCondition(), cached.getObservedAt(),
                    cached.getTemperatureC(), cached.getHumidity());
        else cached = unavailable("UNAVAILABLE");
        return cached;
    }
    private static WeatherData unavailable(String status) { return new WeatherData(status, null, null, null, null); }
    public static JsonHelper toJson(WeatherData w, String location) {
        return JsonHelper.object().put("status", w.getStatus()).put("location", location)
                .put("condition", w.getCondition()).put("observedAt", w.getObservedAt())
                .put("temperatureC", w.getTemperatureC()).put("humidity", w.getHumidity());
    }
}
