package savethewatt.model;

public class WeatherData {
    private final String status, condition, observedAt;
    private final Double temperatureC, humidity;

    public WeatherData(String status, String condition, String observedAt,
                       Double temperatureC, Double humidity) {
        this.status = status; this.condition = condition; this.observedAt = observedAt;
        this.temperatureC = temperatureC; this.humidity = humidity;
    }
    public String getStatus() { return status; }
    public String getCondition() { return condition; }
    public String getObservedAt() { return observedAt; }
    public Double getTemperatureC() { return temperatureC; }
    public Double getHumidity() { return humidity; }
}
