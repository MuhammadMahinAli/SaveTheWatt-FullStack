package savethewatt;

import java.nio.file.Path;
import savethewatt.integration.*;
import savethewatt.server.WebServer;
import savethewatt.service.EnergyManager;
import savethewatt.storage.FileManager;

public class Main {
    public static void main(String[] args) {
        try {
            int port = Integer.parseInt(System.getenv().getOrDefault("PORT", "8080"));
            Path data = Path.of(System.getenv().getOrDefault("DATA_DIR", "data"));
            EnergyManager manager = new EnergyManager(new FileManager(data));
            WeatherService weather = new WeatherService(System.getenv("GOOGLE_WEATHER_API_KEY"));
            AIService ai = new AIService(System.getenv("OPENAI_API_KEY"),
                    System.getenv().getOrDefault("OPENAI_MODEL", AIService.DEFAULT_MODEL));
            WebServer server = new WebServer(port, manager, weather, ai,
                    System.getenv().getOrDefault("FRONTEND_ORIGIN", "http://localhost:5173"));
            Runtime.getRuntime().addShutdownHook(new Thread(server::stop));
            server.start();
            System.out.println("SaveTheWatt Java backend: http://127.0.0.1:" + server.getPort() + "/api/health");
            System.out.println("TXT data directory: " + data.toAbsolutePath());
            System.out.println("OpenAI configured: " + ai.configured() + " (fallback is available)");
        } catch (Exception e) {
            System.err.println("Could not start SaveTheWatt: " + e.getMessage());
            System.exit(1);
        }
    }
}
