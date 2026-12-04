package savethewatt.integration;

import java.io.IOException;
import java.net.URI;
import java.net.http.*;
import java.time.Duration;
import savethewatt.server.JsonHelper;

/** Calls the OpenAI Responses API using Core Java; keys never reach React. */
public class AIService {
    public static final String DEFAULT_MODEL = "gpt-6-luna";
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private final String key, model;

    public AIService(String key, String model) { this.key = key; this.model = model; }
    public boolean configured() { return key != null && !key.isBlank() && model != null && model.matches("[A-Za-z0-9._-]+"); }

    public String chat(String instructions, String userMessage, JsonHelper history)
            throws IOException, InterruptedException {
        if (!configured()) throw new IOException("OpenAI is not configured.");
        JsonHelper payload = buildPayload(model, instructions, userMessage, history);
        HttpRequest request = HttpRequest.newBuilder(URI.create("https://api.openai.com/v1/responses"))
                .timeout(Duration.ofSeconds(30))
                .header("Content-Type", "application/json")
                .header("Authorization", "Bearer " + key)
                .POST(HttpRequest.BodyPublishers.ofString(payload.toString())).build();
        HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            System.err.println("OpenAI API returned HTTP " + response.statusCode());
            throw new IOException("OpenAI API unavailable.");
        }
        return extractReply(response.body());
    }

    public static JsonHelper buildPayload(String model, String instructions, String userMessage, JsonHelper history) {
        JsonHelper input = JsonHelper.array();
        if (history.isArray()) {
            for (int i = Math.max(0, history.size() - 12); i < history.size(); i++) {
                JsonHelper item = history.get(i);
                String role = item.get("role").textOr("");
                String message = item.get("message").textOr("");
                if ((role.equals("user") || role.equals("assistant")) && !message.isBlank() && message.length() <= 4000)
                    input.add(content(role, message));
            }
        }
        input.add(content("user", userMessage));
        JsonHelper payload = JsonHelper.object().put("model", model).put("instructions", instructions)
                .put("input", input).put("max_output_tokens", 800).put("store", false);
        // Luna supports non-reasoning requests, keeping short advice fast and inexpensive.
        if (model.startsWith("gpt-6-luna"))
            payload.put("reasoning", JsonHelper.object().put("effort", "none"));
        return payload;
    }

    private static JsonHelper content(String role, String message) {
        return JsonHelper.object().put("role", role).put("content", message);
    }

    public static String extractReply(String body) throws IOException {
        JsonHelper response = JsonHelper.parse(body);
        if (!"completed".equals(response.get("status").textOr("")))
            throw new IOException("OpenAI did not complete the response.");
        JsonHelper output = response.get("output");
        StringBuilder reply = new StringBuilder();
        for (int i = 0; i < output.size(); i++) {
            JsonHelper item = output.get(i);
            if (!"message".equals(item.get("type").textOr("")) ||
                !"assistant".equals(item.get("role").textOr(""))) continue;
            JsonHelper parts = item.get("content");
            for (int j = 0; j < parts.size(); j++) {
                JsonHelper part = parts.get(j);
                if ("output_text".equals(part.get("type").textOr("")))
                    reply.append(part.get("text").textOr(""));
            }
        }
        if (reply.toString().isBlank()) throw new IOException("OpenAI did not return a reply.");
        return reply.toString();
    }
}
