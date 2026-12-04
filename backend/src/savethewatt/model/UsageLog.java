package savethewatt.model;

import java.time.LocalDate;

/** Historical readings preserve the appliance name and estimated cost at logging time. */
public record UsageLog(String id, String applianceId, String name, LocalDate date,
                       int minutes, double kwh, double cost) {}
