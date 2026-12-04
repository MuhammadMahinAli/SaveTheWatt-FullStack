package savethewatt.service;

import savethewatt.exception.InvalidInputException;
import savethewatt.model.Appliance;

public class SavingPlanner {
    public double calculateSavedEnergy(Appliance appliance, double reducedHours, int days)
            throws InvalidInputException {
        if (!Double.isFinite(reducedHours) || reducedHours < 0 || reducedHours > appliance.getHoursPerDay())
            throw new InvalidInputException("Hours reduced must be between zero and the appliance's daily usage.");
        return appliance.getWattage() / 1000.0 * reducedHours * appliance.getQuantity()
                * appliance.getDutyCycle() * days;
    }
}
