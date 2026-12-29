RAILPULSE PERSONAL — STARTER PWA

What this version really does:
1. Opens the official Indian Railways NTES website for real running-status enquiries.
2. Uses the phone's own GPS, after you explicitly press Start GPS monitoring.
3. Calculates a stationary-duration timer from repeated low-speed GPS readings.
4. Works as an installable website on Android and iPhone when hosted over HTTPS.

Important limitations:
- It does NOT fetch or parse NTES running status inside this app. There is no unrestricted public NTES API established for this project. Official NTES integration documentation describes credentials shared separately with authorised integrations.
- It does NOT know the operational reason for a halt or predict when a train will restart.
- The GPS timer detects that the PHONE appears stationary. It cannot prove the train itself is stopped.
- Keep the app open during monitoring. Mobile browsers may pause GPS in the background, particularly on iPhone.
- This is a personal prototype, not an official Indian Railways product.

HOW TO USE
1. Host this folder on an HTTPS static host.
2. Open the HTTPS URL on Android Chrome or iPhone Safari.
3. Add to Home Screen:
   Android Chrome: menu ⋮ > Add to Home screen / Install app.
   iPhone Safari: Share > Add to Home Screen.
4. Enter your train number and tap Check status. NTES opens in a new tab; search the same train there.
5. When aboard, return to RailPulse and tap Start GPS monitoring. Allow location access.
6. Keep the app open to observe the stationary timer.
7. Tap Stop GPS monitoring when finished.

ZERO-COST HOSTING OPTIONS
You can try GitHub Pages or Cloudflare Pages static hosting. Their free-plan availability and terms can change. Do not put API secrets in this front-end project.

NEXT STEP FOR TRUE IN-APP LIVE STATUS
Obtain authorised railway data access or a properly licensed provider API. Then add a backend adapter to fetch train status. Never scrape undocumented private endpoints or expose credentials in browser JavaScript.
RailPulse deployment refresh
