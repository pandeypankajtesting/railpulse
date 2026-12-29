const $ = (id) => document.getElementById(id);
let watchId = null;
let stationarySince = null;
let stationaryTimer = null;
let lastGoodPosition = null;
let stationarySamples = 0;
let isStationary = false;

function fmtDuration(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = String(Math.floor(s / 3600)).padStart(2, "0");
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const sec = String(s % 60).padStart(2, "0");
  return `${h}:${m}:${sec}`;
}
function updateTimer() {
  if (stationarySince) $("timer").textContent = fmtDuration(Date.now() - stationarySince);
}
function setMovement(stopped, speedKmh) {
  if (stopped) {
    stationarySamples++;
    if (!isStationary && stationarySamples >= 3) {
      isStationary = true;
      stationarySince = Date.now();
      $("movementLabel").textContent = "Your phone appears to be stationary. This is not a confirmed railway stop.";
    }
  } else {
    stationarySamples = 0;
    if (isStationary) {
      isStationary = false;
      stationarySince = null;
      $("timer").textContent = "00:00:00";
      $("movementLabel").textContent = "Movement detected. Stationary timer reset.";
    } else {
      $("movementLabel").textContent = "Movement detected.";
    }
  }
}
function onPosition(pos) {
  const c = pos.coords;
  const accuracy = c.accuracy;
  $("accuracy").textContent = Number.isFinite(accuracy) ? `${Math.round(accuracy)} m` : "—";
  $("lastUpdate").textContent = new Date(pos.timestamp).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit",second:"2-digit"});
  let speedKmh = Number.isFinite(c.speed) && c.speed >= 0 ? c.speed * 3.6 : null;
  if (speedKmh === null && lastGoodPosition) {
    const dt = (pos.timestamp - lastGoodPosition.timestamp) / 1000;
    if (dt > 0) {
      const rad = x => x * Math.PI / 180;
      const R = 6371000;
      const dLat = rad(c.latitude - lastGoodPosition.lat);
      const dLon = rad(c.longitude - lastGoodPosition.lon);
      const a = Math.sin(dLat/2)**2 + Math.cos(rad(lastGoodPosition.lat))*Math.cos(rad(c.latitude))*Math.sin(dLon/2)**2;
      const distance = 2 * R * Math.asin(Math.sqrt(a));
      speedKmh = (distance / dt) * 3.6;
    }
  }
  if (accuracy <= 50) {
    lastGoodPosition = {lat:c.latitude, lon:c.longitude, timestamp:pos.timestamp};
    $("speed").textContent = speedKmh === null ? "Unavailable" : `${speedKmh.toFixed(1)} km/h`;
    // GPS-derived speed is noisy. Use a conservative threshold and several samples.
    const slow = speedKmh !== null && speedKmh < 2.5;
    setMovement(slow, speedKmh);
  } else {
    $("movementLabel").textContent = "GPS accuracy is weak. Waiting for a better location fix.";
  }
}
function gpsError(err) {
  $("gpsStatus").textContent = err.code === 1 ? "Location permission denied" : "Unable to get GPS location";
  $("gpsDot").classList.remove("on");
  stopGPS(false);
}
function startGPS() {
  if (!("geolocation" in navigator)) {
    $("gpsStatus").textContent = "This browser does not support GPS";
    return;
  }
  if (!window.isSecureContext) {
    $("gpsStatus").textContent = "GPS requires HTTPS. Open the installed HTTPS app.";
    return;
  }
  watchId = navigator.geolocation.watchPosition(onPosition, gpsError, {
    enableHighAccuracy: true, maximumAge: 3000, timeout: 20000
  });
  $("gpsStatus").textContent = "GPS monitoring is active";
  $("gpsDot").classList.add("on");
  $("gpsButton").textContent = "Stop GPS monitoring";
  $("gpsButton").classList.add("stop");
  stationaryTimer = setInterval(updateTimer, 1000);
}
function stopGPS(updateUI = true) {
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  watchId = null;
  if (stationaryTimer) clearInterval(stationaryTimer);
  stationaryTimer = null;
  if (updateUI) {
    $("gpsStatus").textContent = "GPS monitoring is off";
    $("gpsDot").classList.remove("on");
    $("gpsButton").textContent = "Start GPS monitoring";
    $("gpsButton").classList.remove("stop");
  }
}
$("gpsButton").addEventListener("click", () => watchId === null ? startGPS() : stopGPS());
$("openNtes").addEventListener("click", () => {
  const number = $("trainNo").value.trim();
  if (!/^\d{5,6}$/.test(number)) {
    $("trainNo").focus();
    $("trainNo").setCustomValidity("Enter a valid 5 or 6 digit train number.");
    $("trainNo").reportValidity();
    $("trainNo").setCustomValidity("");
    return;
  }
  // NTES is the authoritative source. We open its official interface rather than
  // scraping undocumented endpoints or fabricating running-status data.
  window.open("https://enquiry.indianrail.gov.in/", "_blank", "noopener");
});
$("trainNo").addEventListener("input", () => $("trainNo").value = $("trainNo").value.replace(/\D/g, "").slice(0,6));
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(()=>{}));
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden && watchId !== null) {
    $("movementLabel").textContent = "App is in background. GPS updates may pause depending on your phone/browser.";
  }
});
