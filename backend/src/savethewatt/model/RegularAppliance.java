package savethewatt.model;

import savethewatt.exception.InvalidInputException;

public class RegularAppliance extends Appliance {
    public RegularAppliance(String id, String name, String roomId, double wattage,
                           double hoursPerDay, int quantity) throws InvalidInputException {
        super(id, name, roomId, wattage, hoursPerDay, quantity);
    }
    @Override public String getType() { return "REGULAR"; }
    @Override public double calculateEnergy() {
        return getWattage() / 1000.0 * getHoursPerDay() * getQuantity();
    }
}
