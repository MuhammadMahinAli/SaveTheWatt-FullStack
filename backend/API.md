# React integration contract

Base URL: `http://127.0.0.1:8080/api`. JSON for all requests and responses; send `Content-Type: application/json`. Default CORS permits local Vite on port 5173. Forms may show validation hints, but all final validation and calculations must use the Java API.

| Method | Path | Request JSON | Result |
|---|---|---|---|
| GET | /health | — | status |
| GET | /dashboard | — | calculation summary, breakdown, budget |
| GET | /bill | — | same calculation summary |
| GET | /prediction | — | same summary including separate meter projection |
| GET | /rooms | — | room array |
| GET | /rooms/{id} | — | room |
| POST | /rooms | name | created room |
| PUT | /rooms/{id} | name | renamed room |
| DELETE | /rooms/{id} | — | deleted: true |
| GET | /appliances | — | appliance array and calculated values |
| GET | /appliances/{id} | — | appliance |
| POST | /appliances | type, name, roomId, wattage, hoursPerDay, quantity, dutyCycle | created appliance |
| PUT | /appliances/{id} | same fields as POST | updated appliance |
| DELETE | /appliances/{id} | — | deleted: true |
| GET | /meter-readings | — | chronological cumulative readings |
| POST | /meter-readings | date, readingKwh | created reading |
| DELETE | /meter-readings/{id} | — | deletes only latest |
| GET | /settings | — | current settings |
| PUT or POST | /settings | location, latitude, longitude, electricityRate, monthlyBudget | updated settings; omitted fields unchanged |
| POST | /savings | applianceId, reducedHoursPerDay | energy and cost saved |
| GET | /reports | — | summary, appliances, meter interval history |
| GET | /weather | — | condition, temperatureC, humidity, timestamp, status |
| POST | /chat | message, optional history array | reply, source |

### Example workflow

1. Onboard user with POST /settings, preserving chosen coordinates (e.g. Petaling Jaya as default), rate and budget.
2. POST /rooms with {"name":"Living Room"}.
3. POST /appliances with:

```json
{
  "type": "COOLING",
  "name": "Air conditioner",
  "roomId": "R001",
  "wattage": 1500,
  "hoursPerDay": 8,
  "quantity": 1,
  "dutyCycle": 0.5
}
```

Use actual returned room ID in step 3. Type is REGULAR or COOLING; quantity defaults to 1, dutyCycle defaults to 1.0. A regular appliance ignores the duty cycle. Returned appliance includes id, type, name, roomId, wattage, hoursPerDay, quantity, dutyCycle, dailyKwh, monthlyKwh, monthlyCost. PUT requires the complete editable appliance object.

4. GET /dashboard gives mode, estimateDays, dailyKwh, monthlyKwh, monthlyCost, electricityRate, monthlyBudget, budgetStatus, budgetRemaining, applianceCount, roomCount, meterReadingCount, measuredKwh, measuredDays, meterPredictedMonthlyKwh, meterPredictedMonthlyCost, highestConsumer, rooms, estimateNote. Null means unavailable, not zero; with fewer than two readings a meter forecast is null. Use rooms for breakdown and report meterHistory for actual reading intervals. Do not fabricate a history chart from a projected monthly amount.
5. POST /meter-readings with {"date":"2026-12-01","readingKwh":1540.5}; later readings must have a strictly later valid date and non-decreasing kWh.
6. POST /savings with {"applianceId":"A001","reducedHoursPerDay":2}; response provides monthlyKwhSaved, monthlyCostSaved, estimateDays.
7. GET /weather: status LIVE, STALE, NOT_CONFIGURED or UNAVAILABLE. Display null fields as unavailable. Refresh every 15 minutes while dashboard active. Set location together with its latitude and longitude; Java does not geocode arbitrary text automatically.
8. POST /chat with {"message":"How can I save on cooling?","history":[{"role":"user","message":"I want to lower my bill."},{"role":"assistant","message":"Tell me which appliances you use."}]}. History is optional. The backend uses up to 12 recent messages and includes the current energy summary; reply source GEMINI or RULE_BASED.
9. GET /reports: summary is the dashboard object; appliances is the appliance array; meterHistory includes from, to, kwh for each interval.

### Errors

Example:
```json
{"error":"InvalidInputException","message":"Daily usage must be between 0 and 24 hours."}
```

- 400: invalid body or data.
- 404: unknown endpoint or resource (NotFoundException).
- 409: array capacity reached (StorageFullException).
- 422: invalid cumulative meter input (InvalidMeterReadingException).
- 403: disallowed browser origin.
- 500: file/storage or unexpected server error.

React should read the JSON message from non-2xx responses and show it next to the appropriate form. A successful chat fallback or missing weather configuration returns 200 with an explicit source/status.
