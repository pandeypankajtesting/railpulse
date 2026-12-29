RAILPULSE PERSONAL v0.2

NEW:
- In-app live train status using Loko's documented public API.
- Train number + journey start date input.
- Displays returned train name, running state, delay, current station, update time and station list.
- Retains on-device GPS stationary timer.
- Includes required visible "Train data by Loko" attribution.

LIVE DATA PROVIDER:
Loko API docs: https://loko.devh.in/docs/live-train-status
Endpoint: POST https://lokox.devh.in/api/v1/train/live/status
Request JSON: {"train_number":"12841","date":"YYYY-MM-DD"}
The date means the date the train departed its originating station, not necessarily today's date.

ATTRIBUTION:
Loko requires visible "Train data by Loko" credit with link on every screen showing its data. Included in result card.

IMPORTANT:
- This is an independent third-party data provider, not Indian Railways/CRIS/NTES.
- The public browser API is documented as keyless for web/mobile apps, with visible attribution and rate limits. Availability/terms can change.
- Verify important journey information with official NTES: https://enquiry.indianrail.gov.in/
- This app does not infer stop reason or restart countdown.
- GPS timer measures phone stationary behaviour only; it cannot confirm the train is stopped.
- Keep the app open during GPS monitoring; browser background tracking is not guaranteed.
- No API key or secret is included in this static app.


V0.2.1 PATCH:
- Improved response parsing for direct and wrapped JSON payloads.
- A valid train payload is accepted even if the response includes unrelated metadata.
- If the provider returns an error or unexpected schema, the app now shows the provider's actual message and expandable technical response details.
- Service worker cache name changed to railpulse-v021 to force updated assets after deployment.
-deployed
