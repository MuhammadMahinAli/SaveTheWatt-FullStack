package savethewatt.model;

import java.time.LocalDate;
import savethewatt.exception.InvalidMeterReadingException;

public class MeterReading {
    private final String id;
    private final LocalDate date;
    private final double readingKwh;
    public MeterReading(String id, LocalDate date, double readingKwh) throws InvalidMeterReadingException {
        if (date == null || date.isAfter(LocalDate.now()) || !Double.isFinite(readingKwh)
                || readingKwh < 0 || readingKwh > 1e12)
            throw new InvalidMeterReadingException("Reading must be nonnegative and its date cannot be in the future.");
        this.id = id; this.date = date; this.readingKwh = readingKwh;
    }
    public String getId() { return id; }
    public LocalDate getDate() { return date; }
    public double getReadingKwh() { return readingKwh; }
}
