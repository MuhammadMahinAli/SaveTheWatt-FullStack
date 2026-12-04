package savethewatt.service;

import java.io.IOException;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.*;
import savethewatt.exception.*;
import savethewatt.integration.*;
import savethewatt.model.*;
import savethewatt.server.JsonHelper;

/** React API contract. All validation, estimates, persistence and parsing stay in Java. */
public final class FrontendService {
    private final EnergyManager manager;
    private final EnergyAdvisor advisor;
    private final WeatherService weather;
    private static final int DAYS = 30;
    private static final ZoneId ZONE = ZoneId.of("Asia/Kuala_Lumpur");
    private static final String[] CATEGORIES = {"Air Conditioner","Washing Machine","Cooking Appliance",
        "Refrigerator","Water Heater","Fan","Lights","Custom"};

    public FrontendService(EnergyManager manager, EnergyAdvisor advisor, WeatherService weather) {
        this.manager = manager; this.advisor = advisor; this.weather = weather;
    }
    private static double round(double n) { return Math.round(n * 100.0) / 100.0; }
    private LocalDate today() { return LocalDate.now(ZONE); }
    private double rate() { return manager.getSettings().getElectricityRate(); }
    private double kwh(Appliance a, double hours) {
        return a.getWattage() * a.getQuantity() * a.getDutyCycle() * hours / 1000;
    }
    public JsonHelper settings() {
        UserSettings s = manager.getSettings();
        return JsonHelper.object().put("ratePerKwh", s.getElectricityRate()).put("monthlyBudget", s.getMonthlyBudget())
            .put("previousMonthBill", s.getPreviousMonthBill()).put("billingPeriod", s.getBillingPeriod())
            .put("trackingMethod", "Manual Tracking").put("onboardingCompleted", s.isOnboardingCompleted())
            .put("location", s.getLocation()).put("latitude", s.getLatitude()).put("longitude", s.getLongitude());
    }
    public JsonHelper saveSettings(JsonHelper b, boolean complete) throws InvalidInputException, IOException {
        UserSettings old = manager.getSettings();
        String method = b.get("trackingMethod").textOr("manual");
        if (!"manual".equalsIgnoreCase(method) && !"Manual Tracking".equalsIgnoreCase(method)) throw new InvalidInputException("Only manual tracking is available.");
        UserSettings s = new UserSettings(b.get("location").textOr(old.getLocation()),
            b.get("latitude").numberOr(old.getLatitude()), b.get("longitude").numberOr(old.getLongitude()),
            b.get("ratePerKwh").number(), b.get("monthlyBudget").number(),
            b.get("previousMonthBill").nullableNumber(), b.get("billingPeriod").textOr(old.getBillingPeriod()),
            complete || old.isOnboardingCompleted());
        manager.updateSettings(s);
        return settings();
    }
    private String category(JsonHelper b) throws InvalidInputException {
        String c = b.get("category").textOr("Custom");
        for (String allowed : CATEGORIES) if (allowed.equals(c)) return c;
        throw new InvalidInputException("Unknown appliance category.");
    }
    private Room room(String name) throws IOException, InvalidInputException {
        if (name.isBlank()) name = "Other";
        for (Room room : manager.getRooms()) if (room.getName().equalsIgnoreCase(name)) return room;
        return manager.addRoom(name);
    }
    public JsonHelper saveAppliance(JsonHelper b, boolean update) throws InvalidInputException, IOException {
        String c = category(b);
        String type = c.equals("Air Conditioner") || c.equals("Refrigerator") ? "COOLING" : "REGULAR";
        String name = b.get("name").text(), roomName = b.get("room").textOr("Other");
        double w = b.get("watts").number(), hours = b.get("hours").number();
        int qty = b.get("qty").integer();
        double duty = b.get("dutyCycle").numberOr(1.0);
        // Validate before creating a room or writing a file.
        Appliance checked = type.equals("COOLING") ? new CoolingAppliance("test", name, "test", w, hours, qty, duty)
            : new RegularAppliance("test", name, "test", w, hours, qty);
        String id = update ? b.get("id").text() : null;
        if (update) manager.findAppliance(id);
        String roomId = room(roomName).getId();
        Appliance a = update ? manager.updateAppliance(id,type,name,roomId,w,hours,qty,duty,c)
            : manager.addAppliance(type,name,roomId,w,hours,qty,duty,c);
        return appliance(a);
    }
    private JsonHelper appliance(Appliance a) throws InvalidInputException {
        double energy = a.calculateMonthlyEnergy(DAYS);
        return JsonHelper.object().put("id", a.getId()).put("name", a.getName()).put("category",a.getCategory())
            .put("room",manager.findRoom(a.getRoomId()).getName()).put("watts",a.getWattage())
            .put("qty",a.getQuantity()).put("hours",a.getHoursPerDay()).put("dutyCycle",a.getDutyCycle())
            .put("monthlyKwh", round(energy)).put("monthlyCost", round(energy*rate()))
            .put("potentialSavingsRm", a.getCategory().equals("Refrigerator") ? 0 : round(energy*rate()*0.25));
    }
    public JsonHelper appliances() throws InvalidInputException {
        JsonHelper result = JsonHelper.array();
        for (Appliance a : manager.getAppliances()) result.add(appliance(a));
        return result;
    }
    public JsonHelper prediction() throws InvalidInputException {
        double energy = 0, saving = 0, max = 0;
        Appliance highest = null;
        for (Appliance a : manager.getAppliances()) {
            double thisKwh = a.calculateMonthlyEnergy(DAYS);
            energy += thisKwh;
            if (!a.getCategory().equals("Refrigerator")) saving += thisKwh*0.25;
            if (thisKwh > max) { max = thisKwh; highest = a; }
        }
        double bill = energy * rate(), budget = manager.getSettings().getMonthlyBudget();
        JsonHelper rooms = JsonHelper.array();
        for (Room r : manager.getRooms()) {
            double re = 0;
            for (Appliance a : manager.getAppliances()) if (a.getRoomId().equals(r.getId())) re += a.calculateMonthlyEnergy(DAYS);
            if (re > 0) rooms.add(JsonHelper.object().put("room",r.getName()).put("kwh",round(re))
                .put("cost",round(re*rate())).put("sharePct",Math.round(100*re/energy)));
        }
        return JsonHelper.object().put("isEstimate",true).put("predictedMonthlyBill",round(bill))
            .put("estimatedMonthlyKwh",round(energy)).put("dailyAverageKwh",round(energy/DAYS))
            .put("budgetUsedPercent",Math.round(100*bill/budget)).put("remainingBudget",round(budget-bill))
            .put("potentialSavingsRm",round(saving*rate())).put("potentialSavingsKwh",round(saving))
            .put("highestAppliance",highest == null ? null : appliance(highest)).put("appliances",appliances())
            .put("roomBreakdown",rooms);
    }
    public JsonHelper dashboard() throws InvalidInputException {
        JsonHelper recent = JsonHelper.array();
        UsageLog[] logs = manager.getUsageLogs();
        for (int i = logs.length-1; i >= Math.max(0, logs.length-8); i--) {
            UsageLog l = logs[i];
            recent.add(JsonHelper.object().put("id",l.id()).put("applianceId",l.applianceId()).put("applianceName",l.name())
                .put("dateLabel",l.date().equals(today()) ? "Today" : l.date().toString()).put("durationMinutes",l.minutes())
                .put("durationLabel",l.minutes() >= 60 ? round(l.minutes()/60.0)+" hrs logged" : l.minutes()+" mins")
                .put("kwh",round(l.kwh())).put("cost",round(l.cost())));
        }
        JsonHelper history = JsonHelper.array();
        Double previous = manager.getSettings().getPreviousMonthBill();
        if (previous != null) history.add(JsonHelper.object().put("month",today().minusMonths(1).format(DateTimeFormatter.ofPattern("MMM",Locale.ENGLISH)))
            .put("estimatedBill",previous));
        return JsonHelper.object().put("settings",settings()).put("prediction",prediction()).put("usageLogs",recent)
            .put("historicalSpending",history).put("currentMonth", today().format(DateTimeFormatter.ofPattern("MMM",Locale.ENGLISH))+" (Est)")
            .put("trends",JsonHelper.object().put("daily",trend(logs,"daily",7)).put("weekly",trend(logs,"weekly",4))
                .put("monthly",trend(logs,"monthly",6)));
    }
    private JsonHelper trend(UsageLog[] logs, String mode, int count) {
        JsonHelper labels = JsonHelper.array(), values = JsonHelper.array();
        LocalDate now = today();
        for (int i = count-1; i >= 0; i--) {
            LocalDate start, end;
            if (mode.equals("daily")) { start=now.minusDays(i); end=start.plusDays(1); }
            else if (mode.equals("weekly")) { end=now.plusDays(1).minusWeeks(i); start=end.minusWeeks(1); }
            else { start=now.withDayOfMonth(1).minusMonths(i); end=start.plusMonths(1); }
            double sum = 0;
            for (UsageLog l : logs) if (!l.date().isBefore(start) && l.date().isBefore(end)) sum += l.kwh();
            labels.add(start.format(DateTimeFormatter.ofPattern(mode.equals("monthly")?"MMM":"d MMM",Locale.ENGLISH)));
            values.add(round(sum));
        }
        return JsonHelper.object().put("labels",labels).put("values",values);
    }
    public JsonHelper logUsage(JsonHelper entries) throws InvalidInputException, IOException {
        if (!entries.isArray() || entries.size()==0 || entries.size()>100) throw new InvalidInputException("Provide 1–100 usage entries.");
        UsageLog[] batch = new UsageLog[entries.size()];
        UsageLog[] previous = manager.getUsageLogs();
        double energy = 0, cost = 0; LocalDate date = today();
        for (int i=0; i<batch.length; i++) {
            JsonHelper e=entries.get(i);
            Appliance a=manager.findAppliance(e.get("applianceId").text());
            int minutes=e.get("minutes").integer(), todayMinutes=0;
            if (minutes <= 0 || minutes > 1440) throw new InvalidInputException("Duration must be 1–1440 minutes.");
            for (UsageLog l : previous) if (l.date().equals(date) && l.applianceId().equals(a.getId())) todayMinutes += l.minutes();
            for (int j=0;j<i;j++) if(batch[j].applianceId().equals(a.getId())) todayMinutes += batch[j].minutes();
            if (todayMinutes+minutes>1440) throw new InvalidInputException("Total daily usage cannot exceed 24 hours for "+a.getName()+".");
            double k=kwh(a,minutes/60.0);
            batch[i]=new UsageLog(UUID.randomUUID().toString(),a.getId(),a.getName(),date,minutes,k,k*rate());
            energy+=k; cost+=k*rate();
        }
        manager.appendUsage(batch);
        return JsonHelper.object().put("totalKwh",round(energy)).put("totalCost",round(cost));
    }
    public JsonHelper simulate(JsonHelper adjustments) throws InvalidInputException {
        if (!adjustments.isArray() || adjustments.size()>100) throw new InvalidInputException("Invalid adjustments.");
        String[] ids = new String[adjustments.size()];
        double[] hours = new double[ids.length];
        for (int i=0;i<ids.length;i++) {
            ids[i]=adjustments.get(i).get("applianceId").text();
            manager.findAppliance(ids[i]); hours[i]=adjustments.get(i).get("proposedHours").number();
            if (hours[i]<0 || hours[i]>24) throw new InvalidInputException("Proposed hours must be 0–24.");
            for(int j=0;j<i;j++) if(ids[j].equals(ids[i])) throw new InvalidInputException("Duplicate appliance adjustment.");
        }
        double baseline=0, proposed=0;
        for(Appliance a:manager.getAppliances()) {
            baseline+=a.calculateMonthlyEnergy(DAYS);
            double h=a.getHoursPerDay();
            for(int i=0;i<ids.length;i++) if(ids[i].equals(a.getId())) h=hours[i];
            proposed+=kwh(a,h)*DAYS;
        }
        return JsonHelper.object().put("currentBill",round(baseline*rate())).put("proposedBill",round(proposed*rate()))
            .put("monthlySavingsRm",round((baseline-proposed)*rate())).put("energySavedKwh",round(baseline-proposed));
    }
    private static final Pattern DURATION=Pattern.compile("(\\d+(?:\\.\\d+)?)\\s*(hours?|hrs?|h|minutes?|mins?|m)\\b",Pattern.CASE_INSENSITIVE);
    private String[] aliases(Appliance a) {
        return switch(a.getCategory()) {
            case "Air Conditioner" -> new String[]{"ac","air conditioner","air con"};
            case "Washing Machine" -> new String[]{"washer","washing machine","laundry"};
            case "Cooking Appliance" -> new String[]{"rice cooker","oven","cooker","stove"};
            case "Refrigerator" -> new String[]{"fridge","refrigerator"};
            case "Water Heater" -> new String[]{"heater","water heater"};
            case "Fan" -> new String[]{"fan"};
            case "Lights" -> new String[]{"light","lights"};
            default -> new String[0];
        };
    }
    private boolean contains(String s,String phrase) { return Pattern.compile("(?<![a-z0-9])"+Pattern.quote(phrase.toLowerCase(Locale.ROOT))+"(?![a-z0-9])").matcher(s).find(); }
    private Appliance match(String part) throws InvalidInputException {
        Appliance exact=null, alias=null; int matches=0;
        for(Appliance a:manager.getAppliances()) if(contains(part,a.getName())) {
            if(exact!=null) return null;
            exact=a;
        }
        if(exact!=null) return exact;
        for(Appliance a:manager.getAppliances()) {
            boolean matched=false;
            for(String word:aliases(a)) if(contains(part,word)) matched=true;
            if(matched) { alias=a; matches++; }
        }
        return matches==1?alias:null;
    }
    public JsonHelper advice(JsonHelper b) throws InvalidInputException {
        String message=b.get("message").text().trim(), lower=message.toLowerCase(Locale.ROOT);
        if(message.isBlank() || message.length()>4000) throw new InvalidInputException("Enter a message of 1–4000 characters.");
        // Only explicitly reported usage is eligible for a confirmation proposal.
        if (Pattern.compile("\\b(used|ran|logged|log|record|switched on)\\b").matcher(lower).find()
            && !lower.contains("?") && !lower.startsWith("how") && !lower.startsWith("what")) {
            Matcher m=DURATION.matcher(lower);
            JsonHelper items=JsonHelper.array(); int start=0;
            while(m.find()) {
                Appliance a=match(lower.substring(start,m.start()));
                long mins=Math.round(Double.parseDouble(m.group(1))*(m.group(2).startsWith("h")?60:1));
                if(a==null || mins<1 || mins>1440) return clarification();
                double k=kwh(a,mins/60.0);
                items.add(JsonHelper.object().put("applianceId",a.getId()).put("name",a.getName())
                    .put("category",a.getCategory()).put("watts",a.getWattage()).put("qty",a.getQuantity())
                    .put("minutes",mins).put("dutyCycle",a.getDutyCycle()).put("kwh",round(k)).put("cost",round(k*rate())));
                start=m.end();
            }
            if(items.size()>0) return JsonHelper.object().put("status","confirmation")
                .put("reply","I matched these registered appliances. Verify each duration and confirm before saving.").put("parsedItems",items);
            return clarification();
        }
        JsonHelper result=advisor.ask(manager,message,b.get("history"));
        return result.put("status", "OPENAI".equals(result.get("source").textOr(""))?"advice":"offline");
    }
    private JsonHelper clarification() {
        return JsonHelper.object().put("status","clarification").put("reply",
            "Please name each registered appliance and duration, e.g. 'I used Living Room AC for 2 hours'. If several devices match, use the full device name. Nothing was saved.");
    }
    public JsonHelper weather() {
        UserSettings s=manager.getSettings();
        return WeatherService.toJson(weather.getWeather(s),s.getLocation());
    }
    private String csv(String value) {
        if (!value.isEmpty() && "=+-@".indexOf(value.charAt(0))>=0) value="'"+value;
        return "\""+value.replace("\"","\"\"")+"\"";
    }
    public JsonHelper report() throws InvalidInputException {
        StringBuilder out=new StringBuilder("Appliance,Category,Room,Wattage(W),Quantity,HoursPerDay,EstMonthlyKwh,EstMonthlyCost(RM)\n");
        for(Appliance a:manager.getAppliances()) out.append(csv(a.getName())).append(',').append(csv(a.getCategory())).append(',')
            .append(csv(manager.findRoom(a.getRoomId()).getName())).append(',').append(a.getWattage()).append(',').append(a.getQuantity())
            .append(',').append(a.getHoursPerDay()).append(',').append(round(a.calculateMonthlyEnergy(DAYS))).append(',')
            .append(round(a.calculateMonthlyEnergy(DAYS)*rate())).append('\n');
        out.append("\nLogged date,Appliance,Minutes,Estimated kWh,Estimated RM\n");
        for(UsageLog l:manager.getUsageLogs()) out.append(l.date()).append(',').append(csv(l.name())).append(',').append(l.minutes())
            .append(',').append(round(l.kwh())).append(',').append(round(l.cost())).append('\n');
        return JsonHelper.object().put("filename","SaveTheWatt_Energy_Report.csv").put("csvContent",out.toString());
    }
}
