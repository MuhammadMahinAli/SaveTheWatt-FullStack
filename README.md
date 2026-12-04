# SaveTheWatt ⚡
An electricity-management web application for the WIX1002 Fundamentals of Programming project. React provides the interface; Core Java owns validation, electricity estimates, usage logging, advice integration, savings simulation, CSV reports, and persistent data. The original UI was imported from [MarziaMahjabin/FOP_hackathon](https://github.com/MarziaMahjabin/FOP_hackathon).
 
## Quick start (Windows, macOS or Linux)

Install Git, **JDK 21** (Java 17+ also works), and **Node.js 22 LTS**. Clone this repository:

```sh
git clone https://github.com/MuhammadMahinAli/SaveTheWatt-FullStack.git
cd SaveTheWatt-FullStack
npm ci
```

### Terminal 1: Java backend

macOS/Linux or Git Bash on Windows:

```sh
bash backend/run.sh
```

PowerShell on Windows:

```powershell
cd backend
New-Item -ItemType Directory -Force out | Out-Null
$files = Get-ChildItem src -Recurse -Filter *.java | ForEach-Object { $_.FullName }
javac -encoding UTF-8 -d out $files
java -cp out savethewatt.Main
```

### Terminal 2: React frontend

From the repository root:

```sh
npm run dev
```

Open **http://localhost:5173**. The Java health endpoint is http://localhost:8080/api/health. Vite proxies `/api` to Java, so no separate frontend configuration is required. Onboarding is remembered after refresh/restart. Live Java mode is the default; mock mode is optional (`VITE_USE_MOCK_API=true`) and clearly labelled. If Java is unavailable, the app reports an error rather than switching silently.

### API keys (optional for local functionality)

- Google Weather: enable the Weather API in Google Cloud and create a restricted API key: https://developers.google.com/maps/documentation/weather/get-api-key
- OpenAI: create a server-side API key at https://platform.openai.com/api-keys
- Weather requires an enabled billing account. Check the free monthly cap and set appropriate quotas/billing alerts. OpenAI API usage may incur charges; set project budgets and monitor usage. Never commit real keys. Select an available text model from https://developers.openai.com/api/docs/models.

For local macOS/Linux use, you can copy `backend/.env.example` to `backend/.env`, fill in the keys privately, and run `bash backend/run.sh`. The file is ignored by Git. Alternatively set environment variables in the terminal **before** starting Java:

```sh
export GOOGLE_WEATHER_API_KEY="YOUR_GOOGLE_WEATHER_KEY"
export OPENAI_API_KEY="YOUR_OPENAI_KEY"
export OPENAI_MODEL="gpt-6-luna"
bash backend/run.sh
```

PowerShell:

```powershell
$env:GOOGLE_WEATHER_API_KEY="YOUR_GOOGLE_WEATHER_KEY"
$env:OPENAI_API_KEY="YOUR_OPENAI_KEY"
$env:OPENAI_MODEL="gpt-6-luna"
# Then start Java using the commands above.
```

No keys are necessary for the calculation, manual usage, parser, settings, simulator or export features. Chat offers a clearly labelled rule-based fallback if OpenAI is unavailable. Weather displays unavailable when no live data is available. Change the approximate city coordinates in **Settings** (default Petaling Jaya).

## Architecture

```text
Browser (React/Vite)
       | JSON HTTP /api/ui/*
       v
Java HttpServer (WebServer)
       |
       v
FrontendService -> EnergyManager -> FileManager -> *.txt
       |             | 
       |             +-> Appliance (abstract class)
       |                    +-> RegularAppliance
       |                    +-> CoolingAppliance (duty cycle)
       +-> EnergyAdvisor -> AIService -> OpenAI Responses API
       +-> WeatherService -> Google Weather API
```

```text
SaveTheWatt-FullStack/
  src/
    pages/             # Onboarding, Overview, MyDevices, WattAI, Insights
    components/        # Original React design and interactions
    services/api.js    # REST requests
    styles/            # Original styles
  public/assets/
  backend/
    src/savethewatt/
      Main.java
      model/           # Appliance subclasses, Room, UserSettings, UsageLog
      service/         # EnergyManager, FrontendService, billing and predictions
      server/          # WebServer and array-backed JsonHelper
      storage/         # FileManager (TXT)
      integration/     # Google Weather + OpenAI
      exception/       # Custom exceptions
    tests/BackendTest.java
    run.sh
    test.sh
    API.md
  tests/fullstack.mjs
  Dockerfile
```

### FOP assignment requirements

- Core Java only for server/business logic (no Spring Boot, database, or third-party Java libraries).
- OOP, encapsulated data models, inheritance and runtime polymorphism using an abstract Appliance class.
- Arrays and counters for appliances, rooms, usage logs, readings, serialization and calculations. No Java Collections used for storing app objects.
- Custom exceptions thrown by model/service validation and caught by HTTP server.
- TXT reads, writes and reloads. Default directory `backend/data` when running `run.sh`.
- React GUI connected to Java REST API; OpenAI and Google Weather integration are server-side.
- Input validation (rate, budget, duration, quantity, wattage, category, room).
- Weather never fabricated. Watt AI asks for confirmation before actual usage is written. Ambiguous parser results ask for clarification.
- The estimate is planned household consumption over 30 days: watts × quantity × hours/day × 30 ÷ 1000, with optional cooling duty cycle. The user's flat RM/kWh rate is not an official tariff calculator. Logged usage is separate, not cumulative meter readings; charts show logged energy only, not a prediction or live meter. The billing period setting is saved as a preference; estimates use a consistent 30-day period.
- Potential savings use a hypothetical 25% runtime reduction of adjustable devices, excluding refrigerators. Simulation is not a guarantee or actual device control.
- Text history stores up to 100 appliances, 20 rooms, 365 meter readings and 10,000 usage logs per household. OCR meter scanning and smart meter integration remain intentionally marked Coming Soon, as in the original design.
- Single-household coursework application; no database-based multi-user authentication.

## Test the application

```sh
bash backend/test.sh
npm run build
node tests/fullstack.mjs
```

The test script compiles Java. The integration test starts a separate server on port 18080 using a temporary data folder, exercises the actual HTTP API and serves the built React HTML. It does not use your personal data or live API keys. The key-backed Google/OpenAI network calls cannot be verified until configured; original Java fixture tests and offline behavior are covered.

## Production build without Docker

From repository root:
```sh
npm ci
npm run build
STATIC_DIR="$PWD/dist" bash backend/run.sh
```
Open http://localhost:8080. One Java process now serves both the built frontend and the API.

## Free hosting options

### A. Local demo / self-host (best for presentation)
Use the production build above. TXT data lives on your own machine. For a remote demo, expose it only via an HTTPS reverse proxy/tunnel with access controls, with `APP_PASSWORD` set; never expose plain HTTP with credentials to the internet. Your computer must remain powered on and connected.

### B. Oracle Cloud Always Free eligible VM (best for persistent cloud hosting, if available)
See https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm .
Create an Always Free-eligible Linux VM in your home region with persistent boot/block storage, install Docker, clone this private repo using your GitHub-authorized access, and run:
```sh
docker build -t savethewatt .
mkdir -p "$HOME/savethewatt-data"
# Copy backend/.env.example to a private file, set APP_PASSWORD and optionally API keys.
cp backend/.env.example "$HOME/savethewatt.env"
chmod 600 "$HOME/savethewatt.env"
# Edit the env file before starting: set a long, unique APP_PASSWORD.
docker run -d --name savethewatt --restart unless-stopped \
  --env-file "$HOME/savethewatt.env" \
  -p 127.0.0.1:8080:8080 \
  -v "$HOME/savethewatt-data:/app/data" savethewatt
```
For an internet-facing deployment, configure an HTTPS reverse proxy (e.g. Caddy with a domain and TLS), opening only required TLS web ports and keeping port 8080 private. The single shared password protects the site and APIs. Use a strong unique password and backups; this is not a multi-tenant service. Oracle capacity is not guaranteed, idle instances can be reclaimed, and usage outside Always Free limits may cost money. Verify the cost estimate and avoid billable resources. Keep backups of TXT files.

### C. Render free web service (quick demo only, not recommended for permanent storage)
Connect your GitHub repo, choose **Docker** runtime, set `APP_PASSWORD` (required for cloud bind), optional `GOOGLE_WEATHER_API_KEY`, `OPENAI_API_KEY`, `OPENAI_MODEL`; set health check path to `/api/health`. Render supplies PORT. Add `FRONTEND_ORIGIN` as your actual HTTPS Render URL if needed. Render hosts the HTTPS UI and Java API together; no separate frontend deploy. Free web services spin down after inactivity and file changes can disappear on restart/redeploy; free persistent disks are unavailable. Use only dummy demo data. See https://render.com/docs/free .

### Deployment environment variables

| Variable | Purpose |
|---|---|
| PORT | HTTP port (default 8080) |
| HOST | Default 127.0.0.1; Docker sets 0.0.0.0 |
| DATA_DIR | Persistent TXT directory |
| STATIC_DIR | Built React dist directory |
| FRONTEND_ORIGIN | Allowed separate React origin, if needed |
| APP_USERNAME | Optional shared account username (default savethewatt) |
| APP_PASSWORD | Password required for non-local bind |
| GOOGLE_WEATHER_API_KEY | Optional Weather API key |
| OPENAI_API_KEY | Optional OpenAI API key |
| OPENAI_MODEL | Configurable text model |

Docker data is stored in a mounted volume; never commit the actual household text files or API keys. For the full coursework demonstration, use the live Java backend and ideally configure both API keys.
