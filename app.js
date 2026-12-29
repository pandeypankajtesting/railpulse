const $ = id => document.getElementById(id);
const API = "https://lokox.devh.in/api/v1";
let lastFetchAt = 0;
let watchId = null, stationarySince = null, stationaryTimer = null;
let lastGoodPosition = null, stationarySamples = 0, isStationary = false;
let currentTrain = "", currentDate = "";

function indiaToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
  const v = Object.fromEntries(parts.map(p => [p.type,p.value]));
  return `${v.year}-${v.month}-${v.day}`;
}
$("journeyDate").value = indiaToday();
$("journeyDate").max = indiaToday();

function showError(message) { $("error").textContent = message; $("error").classList.remove("hidden"); }
function clearError() { $("error").textContent = ""; $("error").classList.add("hidden"); }
function formatDelay(value) {
  if (value === null || value === undefined || value === "") return "Not available";
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  if (n <= 0) return "On time";
  const h = Math.floor(n/60), m = n%60;
  return h ? `${h}h ${m}m late` : `${m} min late`;
}
function statusLabel(data) {
  const s = String(data.running_status || data["running status"] || "").toLowerCase();
  if (s === "running") return ["RUNNING",""];
  if (s === "end") return ["COMPLETED","neutral"];
  if (s === "not_started") return ["NOT STARTED","neutral"];
  if (s === "cancelled") return ["CANCELLED","warn"];
  return ["STATUS UNKNOWN","neutral"];
}
function safeText(value, fallback="—") {
  return value === null || value === undefined || value === "" ? fallback : String(value);
}
function unwrapPayload(json) {
  // Loko's documented response is a direct object. Keep support for common
  // API gateway wrappers without assuming every response is wrapped.
  if (json && typeof json === "object") {
    if (json.data && typeof json.data === "object" &&
        (json.data.train_name || json.data.running_status || json.data.days_schedule)) return json.data;
    if (json.result && typeof json.result === "object" &&
        (json.result.train_name || json.result.running_status || json.result.days_schedule)) return json.result;
  }
  return json;
}
function hasTrainPayload(data) {
  return !!(data && typeof data === "object" &&
    (data.train_name || data.running_status || data["running status"] ||
     Array.isArray(data.days_schedule) || Array.isArray(data.stops)));
}
function describeProviderError(data, httpStatus) {
  const e = data && data.error;
  if (typeof e === "string" && e.trim()) return e;
  if (e && typeof e === "object") {
    if (e.message) return String(e.message);
    if (e.detail) return String(e.detail);
    try { return JSON.stringify(e); } catch {}
  }
  if (data && typeof data.message === "string" && data.message.trim()) return data.message;
  if (data && typeof data.detail === "string" && data.detail.trim()) return data.detail;
  return `The provider returned no usable train-status fields (HTTP ${httpStatus}).`;
}
function renderStatus(data) {
  $("result").classList.remove("hidden");
  $("trainName").textContent = safeText(data.train_name, `Train ${currentTrain}`);
  $("trainMeta").textContent = `Train ${currentTrain} · Journey start ${currentDate}`;
  $("delay").textContent = formatDelay(data.delay);
  $("currentStation").textContent = safeText(data.curStn || data.current_station);
  const [label, cls] = statusLabel(data);
  $("runBadge").textContent = label;
  $("runBadge").className = `run-badge ${cls}`;
  const position = data.position || data.current_position || "";
  $("positionText").textContent = position ? String(position) :
    (data.departedCurStn ? "Departed current station" : "Latest reported train position");
  $("updatedAt").textContent = `Last updated: ${safeText(data.lastUpdated || data.lastUpdateIsoDate, "Not provided")}`;

  // Loko's documented live-status schema uses days_schedule entries with
  // station_code, sch_arrival_time, sch_departure_time, actual_* and delay_*.
  const stops = Array.isArray(data.days_schedule) ? data.days_schedule :
    (Array.isArray(data.stops) ? data.stops : []);
  $("stationCount").textContent = `${stops.length} stops`;
  const list = $("routeList");
  list.replaceChildren();
  stops.forEach((stop, index) => {
    const row = document.createElement("div");
    const isCurrent = stop.station_code && data.curStn &&
      String(stop.station_code).toUpperCase() === String(data.curStn).toUpperCase();
    row.className = "route-item" + (isCurrent ? " current" : "");
    const marker = document.createElement("span"); marker.className = "route-marker";
    const info = document.createElement("div");
    const name = document.createElement("div"); name.className = "route-name";
    name.textContent = safeText(stop.station_name || stop.station || stop.station_code, `Stop ${index+1}`);
    const code = document.createElement("div"); code.className = "route-code";
    code.textContent = safeText(stop.station_code, "");
    info.append(name, code);
    const time = document.createElement("div"); time.className = "route-time";
    const actual = stop.actual_arrival_time || stop.actual_departure_time;
    const scheduled = stop.sch_arrival_time || stop.sch_departure_time;
    const delay = stop.delay_in_arrival ?? stop.delay_in_departure;
    const actualEl = document.createElement("b");
    actualEl.textContent = safeText(actual || scheduled);
    const delayEl = document.createElement("span");
    delayEl.textContent = delay === undefined ? "" : formatDelay(delay);
    time.append(actualEl, delayEl);
    row.append(marker, info, time); list.append(row);
  });
  if (!stops.length) {
    const p = document.createElement("p"); p.className = "hint";
    p.textContent = "The provider returned train status but no station list.";
    list.append(p);
  }
}
async function fetchLiveStatus(force=false) {
  clearError();
  $("debugDetails").classList.add("hidden");
  $("debugText").textContent = "";
  const train = $("trainNo").value.trim();
  const date = $("journeyDate").value;
  if (!/^\d{5,6}$/.test(train)) { showError("Enter a valid 5 or 6 digit train number."); $("trainNo").focus(); return; }
  if (!date) { showError("Select the date the train started its journey."); return; }
  if (date > indiaToday()) { showError("Journey start date cannot be in the future."); return; }
  if (!force && Date.now() - lastFetchAt < 60000 && train === currentTrain && date === currentDate) {
    showError("This provider caches live results for about one minute. Please wait before refreshing."); return;
  }
  currentTrain = train; currentDate = date;
  $("loading").classList.remove("hidden");
  $("checkStatus").disabled = true;
  $("refreshStatus").disabled = true;
  try {
    const response = await fetch(`${API}/train/live/status`, {
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({train_number:train,date})
    });
    const raw = await response.text();
    let json;
    try { json = JSON.parse(raw); }
    catch {
      throw new Error(`The data provider did not return JSON (HTTP ${response.status}).`);
    }
    const data = unwrapPayload(json);

    // A valid payload wins over incidental metadata fields such as "error".
    if (response.ok && hasTrainPayload(data)) {
      lastFetchAt = Date.now();
      renderStatus(data);
      $("result").scrollIntoView({behavior:"smooth", block:"start"});
      return;
    }

    const detail = describeProviderError(data, response.status);
    const message = response.ok
      ? `The provider responded, but did not return train status: ${detail}`
      : `Train data request failed (HTTP ${response.status}): ${detail}`;
    showError(message);
    $("debugText").textContent = JSON.stringify({
      http_status: response.status,
      response: json
    }, null, 2);
    $("debugDetails").classList.remove("hidden");
  } catch (err) {
    showError(err.message || "Could not retrieve train status. Check your internet connection.");
    $("debugText").textContent = String(err.stack || err);
    $("debugDetails").classList.remove("hidden");
  } finally {
    $("loading").classList.add("hidden");
    $("checkStatus").disabled = false;
    $("refreshStatus").disabled = false;
  }
}
function fmtDuration(ms) {
  const s = Math.max(0,Math.floor(ms/1000));
  return [Math.floor(s/3600),Math.floor((s%3600)/60),s%60].map(v=>String(v).padStart(2,"0")).join(":");
}
function updateTimer() { if (stationarySince) $("timer").textContent = fmtDuration(Date.now()-stationarySince); }
function setMovement(stopped) {
  if (stopped) {
    stationarySamples++;
    if (!isStationary && stationarySamples >= 3) {
      isStationary = true; stationarySince = Date.now();
      $("movementLabel").textContent = "Your phone appears stationary. This is not a confirmed train stop.";
    }
  } else {
    stationarySamples = 0;
    if (isStationary) {
      isStationary = false; stationarySince = null; $("timer").textContent = "00:00:00";
      $("movementLabel").textContent = "Movement detected. Stationary timer reset.";
    } else $("movementLabel").textContent = "Movement detected.";
  }
}
function onPosition(pos) {
  const c=pos.coords, accuracy=c.accuracy;
  $("accuracy").textContent = Number.isFinite(accuracy)?`${Math.round(accuracy)} m`:"—";
  $("lastUpdate").textContent = new Date(pos.timestamp).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit",second:"2-digit"});
  let speed=Number.isFinite(c.speed)&&c.speed>=0?c.speed*3.6:null;
  if (speed===null && lastGoodPosition) {
    const rad=x=>x*Math.PI/180, R=6371000, dt=(pos.timestamp-lastGoodPosition.timestamp)/1000;
    if(dt>0){const dLat=rad(c.latitude-lastGoodPosition.lat),dLon=rad(c.longitude-lastGoodPosition.lon);
      const a=Math.sin(dLat/2)**2+Math.cos(rad(lastGoodPosition.lat))*Math.cos(rad(c.latitude))*Math.sin(dLon/2)**2;
      speed=(2*R*Math.asin(Math.sqrt(a))/dt)*3.6;}
  }
  if(accuracy<=50){
    lastGoodPosition={lat:c.latitude,lon:c.longitude,timestamp:pos.timestamp};
    $("speed").textContent=speed===null?"Unavailable":`${speed.toFixed(1)} km/h`;
    setMovement(speed!==null && speed<2.5);
  } else $("movementLabel").textContent="GPS accuracy is weak. Waiting for a better location fix.";
}
function stopGPS(updateUI=true){
  if(watchId!==null) navigator.geolocation.clearWatch(watchId); watchId=null;
  if(stationaryTimer) clearInterval(stationaryTimer); stationaryTimer=null;
  if(updateUI){$("gpsStatus").textContent="GPS monitoring is off";$("gpsDot").classList.remove("on");$("gpsButton").textContent="Start GPS monitoring";}
}
function startGPS(){
  if(!navigator.geolocation){$("gpsStatus").textContent="GPS is not supported by this browser";return;}
  if(!window.isSecureContext){$("gpsStatus").textContent="GPS requires a secure HTTPS page";return;}
  watchId=navigator.geolocation.watchPosition(onPosition,err=>{
    $("gpsStatus").textContent=err.code===1?"Location permission denied":"Unable to get GPS location";
    stopGPS();
  },{enableHighAccuracy:true,maximumAge:3000,timeout:20000});
  $("gpsStatus").textContent="GPS monitoring is active";$("gpsDot").classList.add("on");$("gpsButton").textContent="Stop GPS monitoring";
  stationaryTimer=setInterval(updateTimer,1000);
}
$("gpsButton").addEventListener("click",()=>watchId===null?startGPS():stopGPS());
if("serviceWorker" in navigator && location.protocol.startsWith("http")) addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
document.addEventListener("visibilitychange",()=>{if(document.hidden&&watchId!==null)$("movementLabel").textContent="App is in background. Browser GPS updates may pause.";});
