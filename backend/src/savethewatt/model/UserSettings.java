package savethewatt.model;

import savethewatt.exception.InvalidInputException;

public class UserSettings {
    private final String location;
    private final double latitude, longitude, electricityRate, monthlyBudget;
    private final Double previousMonthBill;
    private final String billingPeriod;
    private final boolean onboardingCompleted;

    public UserSettings(String location, double latitude, double longitude,
                        double electricityRate, double monthlyBudget) throws InvalidInputException {
        this(location, latitude, longitude, electricityRate, monthlyBudget, null, "1st – 30th of every month", false);
    }
    public UserSettings(String location, double latitude, double longitude, double electricityRate,
                        double monthlyBudget, Double previousMonthBill, String billingPeriod,
                        boolean onboardingCompleted) throws InvalidInputException {
        if (previousMonthBill != null && (!Double.isFinite(previousMonthBill) || previousMonthBill < 0 || previousMonthBill > 1e7))
            throw new InvalidInputException("Invalid previous bill.");
        if (!"1st – 30th of every month".equals(billingPeriod) && !"15th – 14th of next month".equals(billingPeriod)
                && !"21st – 20th of next month".equals(billingPeriod))
            throw new InvalidInputException("Invalid billing period.");
        this.previousMonthBill = previousMonthBill;
        this.billingPeriod = billingPeriod;
        this.onboardingCompleted = onboardingCompleted;
        if (location == null || location.isBlank() || location.length() > 100 || location.contains("|")
                || location.contains("\r") || location.contains("\n"))
            throw new InvalidInputException("Location name is invalid.");
        if (!Double.isFinite(latitude) || latitude < -90 || latitude > 90 ||
                !Double.isFinite(longitude) || longitude < -180 || longitude > 180)
            throw new InvalidInputException("Invalid geographical coordinates.");
        if (!Double.isFinite(electricityRate) || electricityRate <= 0 || electricityRate > 100)
            throw new InvalidInputException("Electricity rate must be greater than zero and at most RM100/kWh.");
        if (!Double.isFinite(monthlyBudget) || monthlyBudget <= 0 || monthlyBudget > 1e7)
            throw new InvalidInputException("Monthly budget must be positive and at most RM10,000,000.");
        this.location = location.trim(); this.latitude = latitude; this.longitude = longitude;
        this.electricityRate = electricityRate; this.monthlyBudget = monthlyBudget;
    }
    public static UserSettings defaults() throws InvalidInputException {
        return new UserSettings("Petaling Jaya", 3.1073, 101.6067, 0.50, 200);
    }
    public Double getPreviousMonthBill() { return previousMonthBill; }
    public String getBillingPeriod() { return billingPeriod; }
    public boolean isOnboardingCompleted() { return onboardingCompleted; }
    public String getLocation() { return location; }
    public double getLatitude() { return latitude; }
    public double getLongitude() { return longitude; }
    public double getElectricityRate() { return electricityRate; }
    public double getMonthlyBudget() { return monthlyBudget; }
}
