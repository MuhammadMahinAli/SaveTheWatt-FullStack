package savethewatt.service;

import savethewatt.model.Appliance;

public class BillCalculator {
    public double calculateDailyEnergy(Appliance[] appliances, int count) {
        double total = 0;
        for (int i = 0; i < count; i++) total += appliances[i].calculateEnergy();
        return total;
    }
    public double calculateCost(double kwh, double rate) { return kwh * rate; }
    public double roomDailyEnergy(Appliance[] appliances, int count, String roomId) {
        double total = 0;
        for (int i = 0; i < count; i++)
            if (appliances[i].getRoomId().equals(roomId)) total += appliances[i].calculateEnergy();
        return total;
    }
    public Appliance highestConsumer(Appliance[] appliances, int count) {
        if (count == 0) return null;
        Appliance highest = appliances[0];
        for (int i = 1; i < count; i++)
            if (appliances[i].calculateEnergy() > highest.calculateEnergy()) highest = appliances[i];
        return highest;
    }
}
