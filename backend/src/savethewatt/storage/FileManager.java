package savethewatt.storage;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.time.LocalDate;
import savethewatt.exception.*;
import savethewatt.model.*;

/** Human-readable pipe-separated text. No database or Java Collections. */
public class FileManager {
    private final Path directory;
    public FileManager(Path directory) throws IOException {
        this.directory = directory;
        Files.createDirectories(directory);
    }

    public int loadUsage(UsageLog[] target) throws IOException {
        int count = 0;
        try (BufferedReader r = reader("usage_logs.txt")) {
            String line;
            while ((line = r.readLine()) != null) {
                if (line.isBlank()) continue;
                capacity(count, target.length);
                String[] f = fields(line, 7);
                target[count++] = new UsageLog(f[0], f[1], f[2], LocalDate.parse(f[3]),
                    Integer.parseInt(f[4]), Double.parseDouble(f[5]), Double.parseDouble(f[6]));
            }
        }
        return count;
    }
    public void saveUsage(UsageLog[] values, int count) throws IOException {
        String[] lines = new String[count];
        for (int i = 0; i < count; i++) {
            UsageLog l = values[i];
            lines[i] = l.id() + "|" + l.applianceId() + "|" + l.name() + "|" + l.date() + "|" + l.minutes()
                + "|" + l.kwh() + "|" + l.cost();
        }
        write("usage_logs.txt", lines, count);
    }
    private BufferedReader reader(String name) throws IOException {
        Path path = directory.resolve(name);
        if (!Files.exists(path)) Files.createFile(path);
        return Files.newBufferedReader(path, StandardCharsets.UTF_8);
    }
    private void write(String name, String[] lines, int count) throws IOException {
        Path target = directory.resolve(name);
        Path temp = Files.createTempFile(directory, name, ".tmp");
        try {
            try (BufferedWriter writer = Files.newBufferedWriter(temp, StandardCharsets.UTF_8)) {
                for (int i = 0; i < count; i++) {
                    writer.write(lines[i]); writer.newLine();
                }
            }
            try { Files.move(temp, target, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING); }
            catch (AtomicMoveNotSupportedException ex) {
                Files.move(temp, target, StandardCopyOption.REPLACE_EXISTING);
            }
        } finally { Files.deleteIfExists(temp); }
    }
    private String[] fields(String line, int expected) throws IOException {
        String[] values = line.split("\\|", -1);
        if (values.length != expected) throw new IOException("Invalid stored text: expected " + expected + " fields.");
        return values;
    }
    private void capacity(int index, int max) throws IOException {
        if (index >= max) throw new IOException("Stored data exceeds array capacity.");
    }

    public int loadRooms(Room[] target) throws IOException, InvalidInputException {
        int count = 0;
        try (BufferedReader r = reader("rooms.txt")) {
            String line;
            while ((line = r.readLine()) != null) {
                if (line.isBlank()) continue;
                capacity(count, target.length);
                String[] f = fields(line, 2);
                target[count++] = new Room(f[0], f[1]);
            }
        }
        return count;
    }
    public int loadAppliances(Appliance[] target) throws IOException, InvalidInputException {
        int count = 0;
        try (BufferedReader r = reader("appliances.txt")) {
            String line;
            while ((line = r.readLine()) != null) {
                if (line.isBlank()) continue;
                capacity(count, target.length);
                String[] f = line.split("\\|", -1);
                if (f.length != 8 && f.length != 9) throw new IOException("Invalid appliance record.");
                double w = Double.parseDouble(f[4]), h = Double.parseDouble(f[5]);
                int q = Integer.parseInt(f[6]);
                if (f[1].equals("REGULAR"))
                    target[count++] = new RegularAppliance(f[0], f[2], f[3], w, h, q);
                else if (f[1].equals("COOLING"))
                    target[count++] = new CoolingAppliance(f[0], f[2], f[3], w, h, q, Double.parseDouble(f[7]));
                else throw new IOException("Unknown appliance type in data file.");
                target[count-1].setCategory(f.length == 9 ? f[8] : ("COOLING".equals(f[1]) ? "Air Conditioner" : "Custom"));
            }
        }
        return count;
    }
    public int loadReadings(MeterReading[] target) throws IOException, InvalidInputException {
        int count = 0;
        try (BufferedReader r = reader("meter_readings.txt")) {
            String line;
            while ((line = r.readLine()) != null) {
                if (line.isBlank()) continue;
                capacity(count, target.length);
                String[] f = fields(line, 3);
                MeterReading reading = new MeterReading(f[0], LocalDate.parse(f[1]), Double.parseDouble(f[2]));
                if (count > 0 && (!reading.getDate().isAfter(target[count-1].getDate())
                        || reading.getReadingKwh() < target[count-1].getReadingKwh()))
                    throw new IOException("Stored readings are out of order.");
                target[count++] = reading;
            }
        }
        return count;
    }
    public UserSettings loadSettings() throws IOException, InvalidInputException {
        try (BufferedReader r = reader("settings.txt")) {
            String line = r.readLine();
            if (line != null && !line.isBlank()) {
                String[] f = line.split("\\|", -1);
                if (f.length == 5) return new UserSettings(f[0], Double.parseDouble(f[1]), Double.parseDouble(f[2]),
                        Double.parseDouble(f[3]), Double.parseDouble(f[4]));
                if (f.length != 8) throw new IOException("Invalid settings record.");
                return new UserSettings(f[0], Double.parseDouble(f[1]), Double.parseDouble(f[2]),
                        Double.parseDouble(f[3]), Double.parseDouble(f[4]), f[5].isBlank() ? null : Double.valueOf(f[5]),
                        f[6], Boolean.parseBoolean(f[7]));
            }
        }
        UserSettings settings = UserSettings.defaults();
        saveSettings(settings);
        return settings;
    }
    public void saveRooms(Room[] values, int count) throws IOException {
        String[] lines = new String[count];
        for (int i = 0; i < count; i++) lines[i] = values[i].getId() + "|" + values[i].getName();
        write("rooms.txt", lines, count);
    }
    public void saveAppliances(Appliance[] values, int count) throws IOException {
        String[] lines = new String[count];
        for (int i = 0; i < count; i++) {
            Appliance a = values[i];
            lines[i] = a.getId() + "|" + a.getType() + "|" + a.getName() + "|" + a.getRoomId() + "|"
                    + a.getWattage() + "|" + a.getHoursPerDay() + "|" + a.getQuantity() + "|" + a.getDutyCycle() + "|" + a.getCategory();
        }
        write("appliances.txt", lines, count);
    }
    public void saveReadings(MeterReading[] values, int count) throws IOException {
        String[] lines = new String[count];
        for (int i = 0; i < count; i++) {
            MeterReading r = values[i];
            lines[i] = r.getId() + "|" + r.getDate() + "|" + r.getReadingKwh();
        }
        write("meter_readings.txt", lines, count);
    }
    public void saveSettings(UserSettings s) throws IOException {
        String line = s.getLocation() + "|" + s.getLatitude() + "|" + s.getLongitude() + "|"
                + s.getElectricityRate() + "|" + s.getMonthlyBudget() + "|" +
                (s.getPreviousMonthBill() == null ? "" : s.getPreviousMonthBill()) + "|" + s.getBillingPeriod() + "|" + s.isOnboardingCompleted();
        write("settings.txt", new String[]{line}, 1);
    }
}
