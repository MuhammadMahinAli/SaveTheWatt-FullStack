package savethewatt.model;

import savethewatt.exception.InvalidInputException;

public class Room {
    private final String id, name;
    public Room(String id, String name) throws InvalidInputException {
        if (id == null || id.isBlank() || name == null || name.isBlank() || name.length() > 100
                || name.contains("|") || name.contains("\r") || name.contains("\n"))
            throw new InvalidInputException("Room name must contain 1–100 characters without a pipe or newline.");
        this.id = id; this.name = name.trim();
    }
    public String getId() { return id; }
    public String getName() { return name; }
}
