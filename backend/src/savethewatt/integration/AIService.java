package savethewatt.integration;

import java.io.IOException;
import java.net.URI;
import java.net.http.*;
import java.time.Duration;
import savethewatt.server.JsonHelper;

/** Uses one Gemini REST API, without SDK dependencies or exposing API keys to React. */
public class AIService {
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private final String key, model;

    public AIService(String key, String model) { this.key = key; this.model = model; }
    public boolean configured() { return key != null && !key.isBlank() && model != null && model.matches("[A-Za-z0-9._-]+"); }

    public String chat(String instructions, String userMessage, JsonHelper history)
            throws IOException, InterruptedException {
        if (!configured()) throw new IOException("Gemini is not configured.");
        JsonHelper contents = JsonHelper.array();
        if (history.isArray()) {
            for (int i = Math.max(0, history.size() - 12); i < history.size(); i++) {
                JsonHelper item = history.get(i);
                String role = item.get("role").textOr("");
                String message = item.get("message").textOr("");
                if (role.equals("assistant")) role = "model";
                if ((role.equals("user") || role.equals("model")) && !message.isBlank() && message.length() <= 4000)
                    contents.add(content(role, message));
            }
        }
        contents.add(content("user", userMessage));
        JsonHelper payload = JsonHelper.object()
                .put("systemInstruction", JsonHelper.object().put("parts", JsonHelper.array()
                        .add(JsonHelper.object().put("text", instructions))))
                .put("contents", contents)
                .put("generationConfig", JsonHelper.object().put("maxOutputTokens", 800));
        HttpRequest request = HttpRequest.newBuilder(URI.create("https://generativelanguage.googleapis.com/v1beta/models/"
                        + model + ":generateContent")).timeout(Duration.ofSeconds(30))
                .header("Content-Type", "application/json").header("x-goog-api-key", key)
                .POST(HttpRequest.BodyPublishers.ofString(payload.toString())).build();
        HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) throw new IOException("Gemini API unavailable.");
        return extractReply(response.body());
    }
    private JsonHelper content(String role, String message) {
        return JsonHelper.object().put("role", role)
                .put("parts", JsonHelper.array().add(JsonHelper.object().put("text", message)));
    }
    public static String extractReply(String body) throws IOException {
        JsonHelper parts = JsonHelper.parse(body).get("candidates").get(0).get("content").get("parts");
        StringBuilder reply = new StringBuilder();
        for (int i = 0; i < parts.size(); i++) {
            if (!"true".equals(parts.get(i).get("thought").toString()))
                reply.append(parts.get(i).get("text").textOr(""));
        }
        if (reply.toString().isBlank()) throw new IOException("Gemini did not return a reply.");
        return reply.toString();
    }
}
