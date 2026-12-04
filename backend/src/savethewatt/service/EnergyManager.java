package savethewatt.service;

import java.io.IOException;
import java.time.LocalDate;
import savethewatt.exception.*;
import savethewatt.model.*;
import savethewatt.storage.FileManager;

/** The application's central in-memory state, backed by plain arrays and text files. */
public class EnergyManager {
    public static final int MAX_APPLIANCES = 100, MAX_ROOMS = 20, MAX_READINGS = 365;
    private final Appliance[] appliances = new Appliance[MAX_APPLIANCES];
    private final Room[] rooms = new Room[MAX_ROOMS];
    private final MeterReading[] readings = new MeterReading[MAX_READINGS];
    private int applianceCount, roomCount, readingCount;
    private final FileManager files;
    private final UsageLog[] logs = new UsageLog[10000];
    private int logCount;
    private UserSettings settings;

    public EnergyManager(FileManager files) throws IOException, InvalidInputException {
        this.files = files;
        roomCount = files.loadRooms(rooms);
        applianceCount = files.loadAppliances(appliances);
        readingCount = files.loadReadings(readings);
        settings = files.loadSettings();
        logCount = files.loadUsage(logs);
        // Refuse inconsistent stored data instead of silently deleting it.
        for (int i = 0; i < applianceCount; i++) findRoom(appliances[i].getRoomId());
    }

    public synchronized Room[] getRooms() {
        Room[] copy = new Room[roomCount];
        System.arraycopy(rooms, 0, copy, 0, roomCount);
        return copy;
    }
    public synchronized Appliance[] getAppliances() {
        Appliance[] copy = new Appliance[applianceCount];
        System.arraycopy(appliances, 0, copy, 0, applianceCount);
        return copy;
    }
    public synchronized MeterReading[] getReadings() {
        MeterReading[] copy = new MeterReading[readingCount];
        System.arraycopy(readings, 0, copy, 0, readingCount);
        return copy;
    }
    public synchronized UserSettings getSettings() { return settings; }
    public synchronized void updateSettings(UserSettings newSettings) throws IOException {
        files.saveSettings(newSettings);
        settings = newSettings;
    }

    private String nextRoomId() {
        for (int n = 1; ; n++) {
            String candidate = String.format("R%03d", n);
            boolean found = false;
            for (int i = 0; i < roomCount; i++) if (rooms[i].getId().equals(candidate)) found = true;
            if (!found) return candidate;
        }
    }
    public synchronized UsageLog[] getUsageLogs() {
        UsageLog[] result = new UsageLog[logCount];
        System.arraycopy(logs, 0, result, 0, logCount);
        return result;
    }
    public synchronized void appendUsage(UsageLog[] batch) throws IOException, InvalidInputException {
        if (logCount + batch.length > logs.length) throw new StorageFullException("Usage log capacity reached.");
        UsageLog[] updated = new UsageLog[logs.length];
        System.arraycopy(logs, 0, updated, 0, logCount);
        System.arraycopy(batch, 0, updated, logCount, batch.length);
        files.saveUsage(updated, logCount + batch.length);
        System.arraycopy(batch, 0, logs, logCount, batch.length);
        logCount += batch.length;
    }
    private String nextApplianceId() {
        for (int n = 1; ; n++) {
            String candidate = String.format("A%03d", n);
            boolean found = false;
            for (int i = 0; i < applianceCount; i++) if (appliances[i].getId().equals(candidate)) found = true;
            for (int i = 0; i < logCount; i++) if (logs[i].applianceId().equals(candidate)) found = true;
            if (!found) return candidate;
        }
    }
    public synchronized Room findRoom(String id) throws NotFoundException {
        for (int i = 0; i < roomCount; i++) if (rooms[i].getId().equals(id)) return rooms[i];
        throw new NotFoundException("Room not found: " + id);
    }
    public synchronized Appliance findAppliance(String id) throws NotFoundException {
        for (int i = 0; i < applianceCount; i++) if (appliances[i].getId().equals(id)) return appliances[i];
        throw new NotFoundException("Appliance not found: " + id);
    }

    public synchronized Room addRoom(String name) throws InvalidInputException, IOException {
        if (roomCount == rooms.length) throw new StorageFullException("Room storage is full.");
        Room room = new Room(nextRoomId(), name);
        for (int i = 0; i < roomCount; i++)
            if (rooms[i].getName().equalsIgnoreCase(room.getName()))
                throw new InvalidInputException("A room with that name already exists.");
        rooms[roomCount] = room;
        try { files.saveRooms(rooms, roomCount + 1); }
        catch (IOException e) { rooms[roomCount] = null; throw e; }
        roomCount++;
        return room;
    }
    public synchronized Room renameRoom(String id, String name) throws InvalidInputException, IOException {
        Room old = findRoom(id);
        Room replacement = new Room(id, name);
        for (int i = 0; i < roomCount; i++) {
            if (!rooms[i].getId().equals(id) && rooms[i].getName().equalsIgnoreCase(replacement.getName()))
                throw new InvalidInputException("A room with that name already exists.");
        }
        for (int i = 0; i < roomCount; i++) {
            if (rooms[i].getId().equals(id)) {
                rooms[i] = replacement;
                try { files.saveRooms(rooms, roomCount); }
                catch (IOException e) { rooms[i] = old; throw e; }
                return replacement;
            }
        }
        throw new NotFoundException("Room not found.");
    }
    public synchronized void deleteRoom(String id) throws InvalidInputException, IOException {
        findRoom(id);
        for (int i = 0; i < applianceCount; i++)
            if (appliances[i].getRoomId().equals(id))
                throw new InvalidInputException("Move or remove the room's appliances before deleting it.");
        Room[] updated = new Room[rooms.length];
        int count = 0;
        for (int i = 0; i < roomCount; i++)
            if (!rooms[i].getId().equals(id)) updated[count++] = rooms[i];
        files.saveRooms(updated, count);
        System.arraycopy(updated, 0, rooms, 0, rooms.length);
        roomCount = count;
    }

    private Appliance createAppliance(String id, String type, String name, String roomId,
                                      double wattage, double hours, int quantity, double dutyCycle)
            throws InvalidInputException {
        findRoom(roomId);
        if ("REGULAR".equalsIgnoreCase(type))
            return new RegularAppliance(id, name, roomId, wattage, hours, quantity);
        if ("COOLING".equalsIgnoreCase(type))
            return new CoolingAppliance(id, name, roomId, wattage, hours, quantity, dutyCycle);
        throw new InvalidInputException("Appliance type must be REGULAR or COOLING.");
    }
    public synchronized Appliance addAppliance(String type, String name, String roomId,
                                               double wattage, double hours, int quantity, double dutyCycle)
            throws InvalidInputException, IOException {
        return addAppliance(type, name, roomId, wattage, hours, quantity, dutyCycle, "COOLING".equalsIgnoreCase(type) ? "Air Conditioner" : "Custom");
    }
    public synchronized Appliance addAppliance(String type, String name, String roomId, double wattage,
            double hours, int quantity, double dutyCycle, String category) throws InvalidInputException, IOException {
        if (applianceCount == appliances.length) throw new StorageFullException("Appliance storage is full.");
        Appliance a = createAppliance(nextApplianceId(), type, name, roomId, wattage, hours, quantity, dutyCycle);
        a.setCategory(category);
        appliances[applianceCount] = a;
        try { files.saveAppliances(appliances, applianceCount + 1); }
        catch (IOException e) { appliances[applianceCount] = null; throw e; }
        applianceCount++;
        return a;
    }
    public synchronized Appliance updateAppliance(String id, String type, String name, String roomId,
                                                  double wattage, double hours, int quantity, double dutyCycle)
            throws InvalidInputException, IOException {
        return updateAppliance(id, type, name, roomId, wattage, hours, quantity, dutyCycle, findAppliance(id).getCategory());
    }
    public synchronized Appliance updateAppliance(String id, String type, String name, String roomId, double wattage,
            double hours, int quantity, double dutyCycle, String category) throws InvalidInputException, IOException {
        Appliance old = findAppliance(id);
        Appliance replacement = createAppliance(id, type, name, roomId, wattage, hours, quantity, dutyCycle);
        replacement.setCategory(category);
        for (int i = 0; i < applianceCount; i++) {
            if (appliances[i].getId().equals(id)) {
                appliances[i] = replacement;
                try { files.saveAppliances(appliances, applianceCount); }
                catch (IOException e) { appliances[i] = old; throw e; }
                return replacement;
            }
        }
        throw new NotFoundException("Appliance not found.");
    }
    public synchronized void deleteAppliance(String id) throws InvalidInputException, IOException {
        findAppliance(id);
        Appliance[] updated = new Appliance[appliances.length];
        int count = 0;
        for (int i = 0; i < applianceCount; i++)
            if (!appliances[i].getId().equals(id)) updated[count++] = appliances[i];
        files.saveAppliances(updated, count);
        System.arraycopy(updated, 0, appliances, 0, appliances.length);
        applianceCount = count;
    }
    public synchronized MeterReading addReading(LocalDate date, double kwh)
            throws InvalidInputException, IOException {
        if (readingCount == readings.length) throw new StorageFullException("Meter reading storage is full.");
        MeterReading newReading = new MeterReading(String.format("M%03d", readingCount + 1), date, kwh);
        if (readingCount > 0) {
            MeterReading previous = readings[readingCount - 1];
            if (!date.isAfter(previous.getDate()))
                throw new InvalidMeterReadingException("Reading date must be later than the most recent reading.");
            if (kwh < previous.getReadingKwh())
                throw new InvalidMeterReadingException("Cumulative reading cannot be lower than the previous reading.");
        }
        readings[readingCount] = newReading;
        try { files.saveReadings(readings, readingCount + 1); }
        catch (IOException e) { readings[readingCount] = null; throw e; }
        readingCount++;
        return newReading;
    }
    public synchronized void deleteLatestReading(String id) throws InvalidInputException, IOException {
        if (readingCount == 0 || !readings[readingCount-1].getId().equals(id))
            throw new InvalidMeterReadingException("Only the latest meter reading can be deleted.");
        files.saveReadings(readings, readingCount - 1);
        readings[--readingCount] = null;
    }
}
