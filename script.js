// ─── CONFIG ───────────────────────────────────────────────────────────────────
// FREE API key — openweathermap.org pe free account banao
// phir apni key yahan paste karo:
const API_KEY = "acc51dd262adc0b166f77eebb006ddf2";
// ─────────────────────────────────────────────────────────────────────────────

const BASE  = "https://api.openweathermap.org/data/2.5";
const BASE3 = "https://api.openweathermap.org/data/3.0";

// State
let currentData    = null;
let forecastData   = null;
let isCelsius      = true;
let currentTimezone = 0;
let clockInterval  = null;

// Popular cities
const CITIES = [
  {name:"Karachi",    flag:"🇵🇰"}, {name:"Lahore",    flag:"🇵🇰"},
  {name:"Islamabad",  flag:"🇵🇰"}, {name:"London",    flag:"🇬🇧"},
  {name:"New York",   flag:"🇺🇸"}, {name:"Dubai",     flag:"🇦🇪"},
  {name:"Tokyo",      flag:"🇯🇵"}, {name:"Paris",     flag:"🇫🇷"},
  {name:"Sydney",     flag:"🇦🇺"}, {name:"Mumbai",    flag:"🇮🇳"},
  {name:"Singapore",  flag:"🇸🇬"}, {name:"Toronto",   flag:"🇨🇦"},
  {name:"Berlin",     flag:"🇩🇪"}, {name:"Cairo",     flag:"🇪🇬"},
  {name:"Istanbul",   flag:"🇹🇷"}, {name:"Moscow",    flag:"🇷🇺"},
];

// Weather icon mapping
function getIcon(code, isNight) {
  const n = isNight;
  const map = {
    "01d":"☀️","01n":"🌙","02d":"⛅","02n":"☁️",
    "03d":"☁️","03n":"☁️","04d":"☁️","04n":"☁️",
    "09d":"🌧","09n":"🌧","10d":"🌦","10n":"🌧",
    "11d":"⛈","11n":"⛈","13d":"❄️","13n":"❄️",
    "50d":"🌫","50n":"🌫",
  };
  return map[code] || "🌤";
}

// Wind direction
function windDir(deg) {
  const dirs = ["N","NE","E","SE","S","SW","W","NW"];
  return dirs[Math.round(deg/45) % 8];
}

// Format time from unix + offset
function fmtTime(unix, offset) {
  const d = new Date((unix + offset) * 1000);
  return d.toUTCString().slice(17,22);
}

function fmtDate(unix, offset) {
  const d = new Date((unix + offset) * 1000);
  const days   = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  return `${days[d.getUTCDay()]}, ${d.getUTCDate()} ${months[d.getUTCMonth()]}`;
}

// Temperature conversion
function toDisplay(c) {
  return isCelsius ? Math.round(c) : Math.round(c * 9/5 + 32);
}
function unitLabel() { return isCelsius ? "°C" : "°F"; }

// AQI label
function aqiInfo(aqi) {
  const labels = ["","Good 🟢","Fair 🟡","Moderate 🟠","Poor 🔴","Very Poor 🟣"];
  const pcts   = [0, 10, 30, 55, 80, 95];
  return { label: labels[aqi] || "—", pct: pcts[aqi] || 10 };
}

// Sky theme from weather code
function setSkyTheme(code, isNight, temp) {
  const root = document.documentElement;
  const rain = document.getElementById("rain");
  const snow = document.getElementById("snow");
  const orb  = document.getElementById("orb");

  rain.style.opacity = "0";
  snow.style.opacity = "0";

  if (isNight) {
    root.style.setProperty("--sky1", "#020408");
    root.style.setProperty("--sky2", "#0a0f1e");
    root.style.setProperty("--glow", "rgba(100,130,255,0.08)");
    orb.style.background = "radial-gradient(circle at 35% 35%, #e8eeff, #c8d4ff 50%, #8fa0d0)";
    orb.style.boxShadow  = "0 0 40px 15px rgba(200,212,255,0.1), 0 0 80px 40px rgba(200,212,255,0.05)";
    document.getElementById("stars").style.opacity = "1";
  } else {
    document.getElementById("stars").style.opacity = "0";
    if (code >= 800) { // Clear
      root.style.setProperty("--sky1", "#0a1628");
      root.style.setProperty("--sky2", "#1a3a6e");
      root.style.setProperty("--glow", "rgba(245,200,66,0.2)");
      orb.style.background = "radial-gradient(circle at 35% 35%, #fff9c4, #f5c842 50%, #e67e00)";
      orb.style.boxShadow  = "0 0 60px 20px rgba(245,200,66,0.25)";
    } else if (code >= 700) { // Fog/mist
      root.style.setProperty("--sky2","#1a2030");
      root.style.setProperty("--glow","rgba(150,160,180,0.1)");
    } else if (code >= 600) { // Snow
      root.style.setProperty("--sky2","#1a2840");
      root.style.setProperty("--glow","rgba(200,220,255,0.15)");
      snow.style.opacity = "1";
    } else if (code >= 500) { // Rain
      root.style.setProperty("--sky2","#0d1a2e");
      root.style.setProperty("--glow","rgba(80,130,200,0.12)");
      rain.style.opacity = "1";
    } else if (code >= 300) { // Drizzle
      rain.style.opacity = "0.5";
      root.style.setProperty("--sky2","#111d30");
    } else if (code >= 200) { // Thunderstorm
      root.style.setProperty("--sky2","#0a0d1a");
      root.style.setProperty("--glow","rgba(180,120,255,0.1)");
      rain.style.opacity = "1";
    } else if (code >= 801) { // Partly cloudy
      root.style.setProperty("--sky2","#152844");
      root.style.setProperty("--glow","rgba(110,181,255,0.1)");
    }
  }
}

// Generate clouds
function makeClouds(count) {
  const wrap = document.getElementById("clouds");
  wrap.innerHTML = "";
  for (let i=0; i<count; i++) {
    const c = document.createElement("div");
    c.className = "cloud";
    c.style.cssText = `
      top:${5+Math.random()*40}%;
      left:${Math.random()*80}%;
      width:${80+Math.random()*200}px;
      height:${30+Math.random()*50}px;
      opacity:${0.3+Math.random()*0.4};
      --sp:${50+Math.random()*80}s;
      animation-delay:-${Math.random()*60}s;
    `;
    wrap.appendChild(c);
  }
}

// Generate rain
function makeRain(count) {
  const wrap = document.getElementById("rain");
  wrap.innerHTML = "";
  for (let i=0; i<count; i++) {
    const d = document.createElement("div");
    d.className = "drop";
    const h = 10 + Math.random()*20;
    d.style.cssText = `
      left:${Math.random()*100}%;
      height:${h}px;
      opacity:${0.3+Math.random()*0.5};
      animation-duration:${0.4+Math.random()*0.6}s;
      animation-delay:-${Math.random()}s;
    `;
    wrap.appendChild(d);
  }
}

// Generate snow
function makeSnow(count) {
  const wrap = document.getElementById("snow");
  wrap.innerHTML = "";
  for (let i=0; i<count; i++) {
    const f = document.createElement("div");
    f.className = "flake";
    const sz = 2+Math.random()*4;
    f.style.cssText = `
      left:${Math.random()*100}%;
      width:${sz}px; height:${sz}px;
      opacity:${0.4+Math.random()*0.5};
      animation-duration:${3+Math.random()*4}s;
      animation-delay:-${Math.random()*5}s;
    `;
    wrap.appendChild(f);
  }
}

// Generate stars
function makeStars() {
  const wrap = document.getElementById("stars");
  wrap.innerHTML = "";
  for (let i=0;i<120;i++) {
    const s = document.createElement("div");
    s.className = "star";
    const sz = Math.random()*2.5;
    s.style.cssText = `
      left:${Math.random()*100}%;top:${Math.random()*70}%;
      width:${sz}px;height:${sz}px;
      --d:${2+Math.random()*3}s;--delay:-${Math.random()*3}s;
    `;
    wrap.appendChild(s);
  }
}

// Live clock
function startClock(offset) {
  if (clockInterval) clearInterval(clockInterval);
  function tick() {
    const now = new Date((Date.now()/1000 + offset)*1000);
    document.getElementById("loc-time").textContent =
      now.toUTCString().slice(17,22);
  }
  tick();
  clockInterval = setInterval(tick, 1000);
}

// ─── MAIN FETCH ───────────────────────────────────────────────────────────────
async function fetchWeather(city) {
  if (API_KEY === "YOUR_API_KEY_HERE") {
    showDemo(city);
    return;
  }

  showSpinner(true);
  showMsg("", false);
  document.getElementById("card").classList.remove("show");

  try {
    // Current weather
    const wRes = await fetch(
      `${BASE}/weather?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric`
    );
    if (!wRes.ok) {
      const err = await wRes.json();
      throw new Error(err.message || "City not found");
    }
    const w = await wRes.json();

    // Forecast
    const fRes = await fetch(
      `${BASE}/forecast?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric`
    );
    const f = await fRes.json();

    // Air quality
    const aqRes = await fetch(
      `${BASE}/air_pollution?lat=${w.coord.lat}&lon=${w.coord.lon}&appid=${API_KEY}`
    );
    const aq = await aqRes.json();

    currentData  = w;
    forecastData = f;
    renderWeather(w, f, aq);

  } catch(e) {
    showMsg("❌ " + (e.message === "city not found" ? "City not found. Try another name." : e.message), true);
  } finally {
    showSpinner(false);
  }
}

function renderWeather(w, f, aq) {
  const offset   = w.timezone;
  const code     = w.weather[0].id;
  const iconCode = w.weather[0].icon;
  const isNight  = iconCode.endsWith("n");

  currentTimezone = offset;

  // Location
  document.getElementById("loc-name").textContent    = w.name;
  document.getElementById("loc-country").textContent = `${w.sys.country} · ${w.coord.lat.toFixed(2)}°N ${w.coord.lon.toFixed(2)}°E`;
  document.getElementById("loc-date").textContent    = fmtDate(Math.floor(Date.now()/1000), offset);

  // Temp
  const tempC = w.main.temp;
  const feelsC= w.main.feels_like;
  document.getElementById("temp-val").textContent   = toDisplay(tempC);
  document.getElementById("unit-lbl").textContent   = unitLabel();
  document.getElementById("w-desc").textContent     = w.weather[0].description;
  document.getElementById("feels-like").textContent = `Feels like ${toDisplay(feelsC)}${unitLabel()}`;
  document.getElementById("w-icon").textContent     = getIcon(iconCode, isNight);

  // Stats
  document.getElementById("s-humidity").textContent = w.main.humidity + "%";
  document.getElementById("s-wind").textContent     = (w.wind.speed * 3.6).toFixed(0) + " km/h";
  document.getElementById("s-vis").textContent      = (w.visibility/1000).toFixed(1) + " km";
  document.getElementById("s-pressure").textContent = w.main.pressure + " hPa";
  document.getElementById("s-cloud").textContent    = w.clouds.all + "%";
  document.getElementById("s-wdir").textContent     = windDir(w.wind.deg);
  document.getElementById("s-rain").textContent     = w.rain ? w.rain["1h"].toFixed(1)+" mm" : "0 mm";

  // Dew point
  const dew = w.main.temp - ((100 - w.main.humidity)/5);
  document.getElementById("s-dew").textContent = toDisplay(dew) + unitLabel();

  // Sun times
  const sr = fmtTime(w.sys.sunrise, offset);
  const ss = fmtTime(w.sys.sunset,  offset);
  document.getElementById("sunrise").textContent = sr;
  document.getElementById("sunset").textContent  = ss;

  // Sun progress
  const now  = Math.floor(Date.now()/1000);
  const pct  = Math.min(100, Math.max(0,
    ((now - w.sys.sunrise) / (w.sys.sunset - w.sys.sunrise)) * 100
  ));
  document.getElementById("sun-prog").style.width = pct + "%";
  document.getElementById("sun-dot").style.left   = pct + "%";

  // Air quality
  if (aq && aq.list && aq.list[0]) {
    const aqi = aq.list[0].main.aqi;
    const info = aqiInfo(aqi);
    document.getElementById("aqi-needle").style.left = info.pct + "%";
    document.getElementById("aqi-label").textContent = info.label;
    // UV (use components as proxy)
    const uv = aq.list[0].components.no2 ? Math.min(11, Math.round(aq.list[0].components.no2/10)) : 3;
    document.getElementById("uv-dot").style.left = (uv/11*100) + "%";
    document.getElementById("uv-val").textContent = uv + " / 11";
  }

  // Hourly
  renderHourly(f.list.slice(0,8), offset);

  // 5-day
  renderForecast(f.list, offset);

  // Sky
  setSkyTheme(code, isNight, w.main.temp);
  const cloudCount = w.clouds.all > 70 ? 6 : w.clouds.all > 30 ? 3 : 1;
  makeClouds(cloudCount);
  if (w.rain) makeRain(80);
  if (w.snow) makeSnow(60);
  makeStars();
  startClock(offset);

  document.getElementById("card").classList.add("show");
}

function renderHourly(list, offset) {
  const wrap = document.getElementById("hourly-row");
  wrap.innerHTML = list.map(h => {
    const t    = fmtTime(h.dt, offset);
    const icon = getIcon(h.weather[0].icon);
    return `<div class="hourly-item">
      <div class="h-time">${t}</div>
      <div class="h-icon">${icon}</div>
      <div class="h-temp">${toDisplay(h.main.temp)}${unitLabel()}</div>
    </div>`;
  }).join("");
}

function renderForecast(list, offset) {
  const days = {};
  list.forEach(item => {
    const d = new Date((item.dt + offset)*1000);
    const key = d.getUTCDay();
    if (!days[key]) days[key] = {min:999, max:-999, icons:[], rain:0, dt:item.dt};
    days[key].min  = Math.min(days[key].min, item.main.temp_min);
    days[key].max  = Math.max(days[key].max, item.main.temp_max);
    days[key].icons.push(item.weather[0].icon);
    days[key].rain += item.pop * 100;
  });

  const names = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  const wrap  = document.getElementById("forecast-row");
  wrap.innerHTML = Object.values(days).slice(0,5).map(d => {
    const icon  = getIcon(d.icons[Math.floor(d.icons.length/2)]);
    const rain  = Math.round(d.rain / d.icons.length);
    const dayName = names[new Date((d.dt + offset)*1000).getUTCDay()];
    return `<div class="forecast-item">
      <div class="fc-day">${dayName}</div>
      <div class="fc-icon">${icon}</div>
      <div class="fc-hi">${toDisplay(d.max)}${unitLabel()}</div>
      <div class="fc-lo">${toDisplay(d.min)}${unitLabel()}</div>
      ${rain > 10 ? `<div class="fc-rain">💧${rain}%</div>` : ""}
    </div>`;
  }).join("");
}

// Toggle C/F
function toggleUnit() {
  isCelsius = !isCelsius;
  if (currentData) renderWeather(currentData, forecastData, null);
}

// UI helpers
function showSpinner(v) {
  document.getElementById("spinner").classList.toggle("show", v);
}

function showMsg(txt, isErr) {
  const el = document.getElementById("msg");
  el.textContent = txt;
  el.className   = "msg" + (txt ? " show" : "") + (isErr ? " error" : "");
}

// Search
function search() {
  const val = document.getElementById("search-input").value.trim();
  if (val) fetchWeather(val);
}

// Enter key
document.getElementById("search-input").addEventListener("keydown", e => {
  if (e.key === "Enter") search();
});

// ─── DEMO MODE (no API key) ───────────────────────────────────────────────────
function showDemo(city) {
  // Realistic mock data for demo
  const mock = {
    name: city || "Karachi",
    sys: { country:"PK", sunrise:1700000000, sunset:1700043200 },
    coord: { lat:24.86, lon:67.01 },
    main: { temp:29, feels_like:32, humidity:72, pressure:1010, temp_min:25, temp_max:33 },
    weather: [{id:802, description:"partly cloudy", icon:"02d"}],
    wind: { speed:4.2, deg:220 },
    clouds: { all:40 },
    visibility: 8000,
    rain: null,
    timezone: 18000,
  };
  const mockForecast = {
    list: Array.from({length:40}, (_,i) => ({
      dt: Math.floor(Date.now()/1000) + i*10800,
      main: {
        temp: 20+Math.random()*15,
        temp_min: 18+Math.random()*8,
        temp_max: 28+Math.random()*10,
        humidity: 60+Math.random()*30,
      },
      weather: [{id:800+Math.floor(Math.random()*4), icon:["01d","02d","03d","10d"][Math.floor(Math.random()*4)]}],
      pop: Math.random()*0.4,
    }))
  };
  const mockAQ = { list:[{ main:{aqi:2}, components:{no2:20} }] };
  currentData  = mock;
  forecastData = mockForecast;
  renderWeather(mock, mockForecast, mockAQ);
  showMsg("🔑 Demo mode — Get a free API key at openweathermap.org and paste it in the code for live data.", false);
}

// ─── Popular cities ───────────────────────────────────────────────────────────
function buildCities() {
  const wrap = document.getElementById("cities-grid");
  wrap.innerHTML = CITIES.map(c =>
    `<div class="city-chip" onclick="fetchWeather('${c.name}');document.getElementById('search-input').value='${c.name}'">
      ${c.flag} ${c.name}
    </div>`
  ).join("");
}

// ─── Init ─────────────────────────────────────────────────────────────────────
buildCities();
makeStars();
makeClouds(3);

// Default city
fetchWeather("Karachi");
