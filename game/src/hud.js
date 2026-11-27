// HUD — bright, high-contrast DOM overlay: top instrument bar, attitude
// ball + compass tape, fuel/throttle/wind block, event feed and banners.
// Numbers are big on purpose: they must still read at 300 px wide.
import { wrapDeg } from './flightModel.js';

const FT_PER_M = 3.28084;
const KTS_PER_MS = 1.94384;

function $(id) {
  return document.getElementById(id);
}

export function buildHud() {
  return {
    alt: $('hud-alt'), spd: $('hud-spd'), hdg: $('hud-hdg'), time: $('hud-time'),
    missionName: $('hud-mission-name'), missionObj: $('hud-mission-obj'),
    rings: $('hud-rings'), score: $('hud-score'),
    fuelBar: $('hud-fuel-bar'), fuelText: $('hud-fuel-text'),
    thrBar: $('hud-thr-bar'), thrText: $('hud-thr-text'),
    wind: $('hud-wind'), gear: $('hud-gear'), autopilot: $('hud-autopilot'),
    airframe: $('hud-airframe'), events: $('hud-events'),
    banner: $('hud-banner'), bannerTitle: $('hud-banner-title'), bannerSub: $('hud-banner-sub'),
    end: $('hud-end'), endTitle: $('hud-end-title'), endLines: $('hud-end-lines'),
    attCanvas: $('hud-attitude'), tapeCanvas: $('hud-tape'),
    storm: $('hud-storm'),
    last: {},
  };
}

function setText(el, key, hud, value) {
  if (hud.last[key] !== value) {
    hud.last[key] = value;
    el.textContent = value;
  }
}

function setBar(el, key, hud, pct) {
  const v = Math.max(0, Math.min(100, Math.round(pct)));
  if (hud.last[key] !== v) {
    hud.last[key] = v;
    el.style.width = `${v}%`;
  }
}

function drawAttitude(hud, flight) {
  const c = hud.attCanvas;
  if (!c) return;
  const ctx = c.getContext('2d');
  const w = c.width;
  const h = c.height;
  const cx = w / 2;
  const cy = h / 2;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, cx - 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate((-flight.roll * Math.PI) / 180);
  const pitchPx = (flight.pitch * h) / 90;
  ctx.translate(0, pitchPx);
  // Sky / ground halves, bright so they read as instruments, not decoration.
  ctx.fillStyle = '#3a7bd5';
  ctx.fillRect(-w, -h, w * 2, h);
  ctx.fillStyle = '#8a5a2e';
  ctx.fillRect(-w, 0, w * 2, h);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-w, 0);
  ctx.lineTo(w, 0);
  ctx.stroke();
  ctx.restore();
  // Fixed wings + centre dot.
  ctx.strokeStyle = '#ffd27a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy);
  ctx.lineTo(cx - 10, cy);
  ctx.moveTo(cx + 10, cy);
  ctx.lineTo(cx + 34, cy);
  ctx.stroke();
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawTape(hud, flight) {
  const c = hud.tapeCanvas;
  if (!c) return;
  const ctx = c.getContext('2d');
  const w = c.width;
  const h = c.height;
  ctx.clearRect(0, 0, w, h);
  const hdg = ((flight.heading % 360) + 360) % 360;
  const pxPerDeg = w / 120;
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 10) {
    const deg = Math.round(((hdg + d) % 360 + 360) % 360);
    const x = w / 2 + d * pxPerDeg;
    const major = deg % 30 === 0;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, h - 6);
    ctx.lineTo(x, h - (major ? 20 : 12));
    ctx.stroke();
    if (major) {
      const label = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : deg === 270 ? 'W' : String(deg);
      ctx.fillText(label, x, 16);
    }
  }
  // Centre caret.
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath();
  ctx.moveTo(w / 2 - 7, 0);
  ctx.lineTo(w / 2 + 7, 0);
  ctx.lineTo(w / 2, 10);
  ctx.closePath();
  ctx.fill();
}

export function updateHud(hud, flight, mission, wind) {
  const altFt = Math.round(flight.y * FT_PER_M);
  const spdKts = Math.round(flight.speed * KTS_PER_MS);
  const hdg = Math.round(((flight.heading % 360) + 360) % 360);
  const mm = String(Math.floor(mission.elapsed / 60)).padStart(2, '0');
  const ss = String(Math.floor(mission.elapsed % 60)).padStart(2, '0');
  setText(hud.alt, 'alt', hud, String(altFt));
  setText(hud.spd, 'spd', hud, String(spdKts));
  setText(hud.hdg, 'hdg', hud, `${hdg}°`);
  setText(hud.time, 'time', hud, `${mm}:${ss}`);
  setText(hud.missionName, 'mname', hud, mission.def.name);
  setText(hud.missionObj, 'mobj', hud, missionObjectiveText(mission, flight));
  setText(hud.rings, 'rings', hud, mission.def.rings.length ? `${mission.ringsPassed}/${mission.ringsTotal}` : `${mission.landingsDone.length}/${mission.landingsTotal}`);
  setText(hud.score, 'score', hud, String(mission.score));
  setBar(hud.fuelBar, 'fuel', hud, flight.fuel);
  setText(hud.fuelText, 'fuelT', hud, `${Math.round(flight.fuel)}%`);
  setBar(hud.thrBar, 'thr', hud, flight.throttle * 100);
  setText(hud.thrText, 'thrT', hud, `${Math.round(flight.throttle * 100)}%`);
  const windKts = Math.round(Math.hypot(wind.x, wind.z) * KTS_PER_MS);
  const windFrom = Math.round((Math.atan2(wind.x, -wind.z) / Math.PI * 180 + 540) % 360);
  setText(hud.wind, 'wind', hud, `WIND ${windKts} kts ${windFrom}°`);
  setText(hud.gear, 'gear', hud, flight.gearDown ? 'GEAR DOWN' : 'GEAR UP');
  setText(hud.autopilot, 'ap', hud, flight.autopilot ? 'AUTOPILOT ON' : 'AUTOPILOT OFF');
  const dmg = Math.round(flight.damage);
  setText(hud.airframe, 'dmg', hud, dmg > 0 ? `AIRFRAME ${dmg}% DMG` : 'AIRFRAME OK');
  hud.fuelBar.style.background = flight.fuel < 25 ? '#ff5a3c' : '#37d67a';
  if (hud.storm) hud.storm.style.display = mission.def.sky === 'storm' ? 'block' : 'none';
  drawAttitude(hud, flight);
  drawTape(hud, flight);
}

function missionObjectiveText(mission, flight) {
  if (mission.nextRing) {
    const d = Math.round(Math.hypot(flight.x - mission.nextRing.x, flight.z - mission.nextRing.z));
    return `Ring ${mission.ringsPassed + 1} — ${d} m`;
  }
  if (mission.nextCheckpoint) return `Photo: ${mission.nextCheckpoint.label}`;
  if (mission.nextLanding) {
    return `Land on ${mission.nextLanding === 'ember' ? 'Ember Strip' : 'Paloma Strip'}`;
  }
  return 'Mission complete — nice flying!';
}

export function logEvent(hud, text) {
  const div = document.createElement('div');
  div.textContent = text;
  hud.events.prepend(div);
  while (hud.events.children.length > 5) hud.events.removeChild(hud.events.lastChild);
}

export function showBanner(hud, title, sub, ms = 4200) {
  hud.bannerTitle.textContent = title;
  hud.bannerSub.textContent = sub;
  hud.banner.style.display = 'block';
  if (showBanner.timer) clearTimeout(showBanner.timer);
  showBanner.timer = setTimeout(() => {
    hud.banner.style.display = 'none';
  }, ms);
}

export function showEnd(hud, won, title, lines) {
  hud.endTitle.textContent = title;
  hud.endTitle.style.color = won ? '#37d67a' : '#ff5a3c';
  hud.endLines.innerHTML = '';
  for (const line of lines) {
    const div = document.createElement('div');
    div.textContent = line;
    hud.endLines.appendChild(div);
  }
  hud.end.style.display = 'block';
}

export function hideEnd(hud) {
  hud.end.style.display = 'none';
}

export { wrapDeg };
