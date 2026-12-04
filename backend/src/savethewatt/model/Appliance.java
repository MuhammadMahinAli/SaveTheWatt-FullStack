package savethewatt.model;

import savethewatt.exception.InvalidInputException;

/** Parent class for different appliance energy calculation methods. */
public abstract class Appliance {
    private final String id, name, roomId;
    private String category = "Custom";
    private final double wattage, hoursPerDay;
    private final int quantity;

    protected Appliance(String id, String name, String roomId, double wattage,
                        double hoursPerDay, int quantity) throws InvalidInputException {
        if (id == null || id.isBlank() || roomId == null || roomId.isBlank())
            throw new InvalidInputException("Appliance and room IDs are required.");
        if (name == null || name.isBlank() || name.length() > 100 || name.contains("|")
                || name.contains("\n") || name.contains("\r"))
            throw new InvalidInputException("Appliance name must contain 1–100 characters without a pipe or newline.");
        if (!Double.isFinite(wattage) || wattage <= 0 || wattage > 100000)
            throw new InvalidInputException("Wattage must be greater than 0 and at most 100000 W.");
        if (!Double.isFinite(hoursPerDay) || hoursPerDay < 0 || hoursPerDay > 24)
            throw new InvalidInputException("Daily usage must be between 0 and 24 hours.");
        if (quantity < 1 || quantity > 100)
            throw new InvalidInputException("Quantity must be between 1 and 100.");
        this.id = id; this.name = name.trim(); this.roomId = roomId;
        this.wattage = wattage; this.hoursPerDay = hoursPerDay; this.quantity = quantity;
    }

    public String getCategory() { return category; }
    public void setCategory(String value) throws InvalidInputException {
        if (value == null || value.isBlank() || value.length() > 60 || value.matches("(?s).*[|\\r\\n].*"))
            throw new InvalidInputException("Invalid appliance category.");
        category = value;
    }
    public String getId() { return id; }
    public String getName() { return name; }
    public String getRoomId() { return roomId; }
    public double getWattage() { return wattage; }
    public double getHoursPerDay() { return hoursPerDay; }
    public int getQuantity() { return quantity; }
    public double getDutyCycle() { return 1.0; }
    public abstract String getType();
    public abstract double calculateEnergy(); // kWh per day
    public double calculateMonthlyEnergy(int days) { return calculateEnergy() * days; }
}
