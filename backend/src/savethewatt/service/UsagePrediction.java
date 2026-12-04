package savethewatt.service;

import java.time.temporal.ChronoUnit;
import savethewatt.model.MeterReading;

public class UsagePrediction {
    public double predictMonthlyEnergy(double estimatedDailyKwh, int days) {
        return estimatedDailyKwh * days;
    }
    /** Measured consumption from the first to the most recent recorded date. */
    public double measuredEnergy(MeterReading[] readings, int count) {
        return count < 2 ? 0 : readings[count - 1].getReadingKwh() - readings[0].getReadingKwh();
    }
    public long measuredDays(MeterReading[] readings, int count) {
        return count < 2 ? 0 : ChronoUnit.DAYS.between(readings[0].getDate(), readings[count - 1].getDate());
    }
    public Double predictFromMeter(MeterReading[] readings, int count, int days) {
        long elapsed = measuredDays(readings, count);
        return elapsed > 0 ? measuredEnergy(readings, count) / elapsed * days : null;
    }
}
