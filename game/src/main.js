// Ember Isles — Volcano Intercept: main loop, chase camera, screens.
// Wires the pure flight model + missions to the three.js world and the DOM HUD.
import * as THREE from 'three';
import { MISSIONS, SPAWN, SUN } from './config.js';
import { newFlight, stepFlight, autopilotControl, windAt, clamp } from './flightModel.js';
import { newMission, afterStep, steerTarget, objectiveLine } from './missions.js';
import { buildWorld, updateWorld } from './world.js';
import { buildAircraft, updateAircraft } from './aircraft.js';
import { buildHud, updateHud, logEvent, showBanner, showEnd, hideEnd } from './hud.js';
import { newControls, attachControls, readStick } from './controls.js';
import { unlockSound, updateEngineSound, playRing, playPhoto, playTouchdown, playCrash, playWin } from './sound.js';
import { SHOTS, stageShot } from './shotScenes.js';

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const shotMode = Boolean(shotName && SHOTS[shotName]);
const startMissionId = Number(params.get('mission') || (shotMode ? SHOTS[shotName].mission : 0));

const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.5, 9000);
const hud = buildHud();
const controls = newControls();
attachControls(controls, canvas);

let scene = null;
let world = null;
let aircraft = null;
let flight = null;
let mission = null;
let state = 'menu'; // menu | flying | paused | won | lost
let frozen = false; // shot mode: render the staged frame, don't fly
let shotCamera = null;
let camPos = new THREE.Vector3();
let camSnap = false;
let clock = 0;
let lastRings = 0;
let lastPhotos = 0;
let lastLandings = 0;

function loadMission(id) {
  const def = MISSIONS[id];
  scene = new THREE.Scene();
  world = buildWorld(scene, def);
  aircraft = buildAircraft();
  scene.add(aircraft.group);
  flight = newFlight(SPAWN);
  flight.fuel = def.fuel;
  flight.autopilot = false;
  mission = newMission(id);
  lastRings = 0;
  lastPhotos = 0;
  lastLandings = 0;
  camSnap = true;
  hideEnd(hud);
  document.getElementById('menu').style.display = 'none';
  document.getElementById('hud').style.display = 'block';
  state = 'flying';
  showBanner(hud, def.name, def.sub);
  logEvent(hud, `Mission: ${def.name} — ${objectiveLine(mission)}`);
}

function buildMenu() {
  const list = document.getElementById('mission-list');
  MISSIONS.forEach((def) => {
    const btn = document.createElement('button');
    btn.className = 'mission-btn';
    btn.innerHTML = `<b>${def.name}</b><span>${def.sub}</span>`;
    btn.addEventListener('click', () => {
      unlockSound();
      loadMission(def.id);
    });
    list.appendChild(btn);
  });
  document.getElementById('menu').style.display = 'block';
  document.getElementById('hud').style.display = 'none';
}

function endMission(won, title, extraLines) {
  state = won ? 'won' : 'lost';
  const mm = String(Math.floor(mission.elapsed / 60)).padStart(2, '0');
  const ss = String(Math.floor(mission.elapsed % 60)).padStart(2, '0');
  const lines = [
    `Score ${mission.score} — ${mission.ringsPassed}/${mission.ringsTotal} rings`,
    `Time ${mm}:${ss} — fuel ${Math.round(flight.fuel)}% left`,
    ...extraLines,
    'Press R to fly again, or M for the mission list.',
  ];
  showEnd(hud, won, title, lines);
  if (won) playWin();
  else playCrash();
}

function updateCamera(dt) {
  const hRad = (flight.heading * Math.PI) / 180;
  const fx = Math.sin(hRad);
  const fz = -Math.cos(hRad);
  const rx = Math.cos(hRad);
  const rz = Math.sin(hRad);
  const dist = shotCamera ? shotCamera.dist : 19;
  const height = shotCamera ? shotCamera.height : 2.2;
  // Default chase sits slightly off-axis (3.5 m) so the plane reads as a
  // plane in live play, not a red disc seen straight down its tail.
  const lateral = shotCamera ? shotCamera.lateral : 3.5;
  const tx = flight.x - fx * dist + rx * lateral;
  const ty = flight.y + height;
  const tz = flight.z - fz * dist + rz * lateral;
  if (camSnap) {
    camPos.set(tx, ty, tz);
    camSnap = false;
  } else {
    const k = 1 - Math.exp(-dt * 7);
    camPos.x += (tx - camPos.x) * k;
    camPos.y += (ty - camPos.y) * k;
    camPos.z += (tz - camPos.z) * k;
  }
  camera.position.copy(camPos);
  camera.lookAt(flight.x + fx * 46, flight.y + 2, flight.z + fz * 46);
}

function step(dt) {
  const wind = windAt(mission.elapsed, mission.def.wind, 7);
  let input;
  if (flight.autopilot) {
    const target = steerTarget(mission, flight);
    input = autopilotControl(flight, target, dt, wind);
  } else {
    input = readStick(controls);
  }
  const event = stepFlight(flight, input, dt, wind);
  const result = afterStep(mission, flight, event, dt);
  if (mission.ringsPassed > lastRings) {
    lastRings = mission.ringsPassed;
    playRing();
    logEvent(hud, mission.events[mission.events.length - 1] || 'Ring cleared');
  }
  if (mission.checkpointsDone > lastPhotos) {
    lastPhotos = mission.checkpointsDone;
    playPhoto();
    logEvent(hud, mission.events[mission.events.length - 1] || 'Photo taken');
  }
  if (mission.landingsDone.length > lastLandings) {
    lastLandings = mission.landingsDone.length;
    playTouchdown(flight.touchdownVspeed > -1.6);
    logEvent(hud, mission.events[mission.events.length - 1] || 'Touchdown');
  }
  if (result === 'won') {
    endMission(true, 'MISSION COMPLETE', [`Touchdown ${flight.touchdownVspeed.toFixed(2)} m/s — ${flight.touchdownVspeed > -1.6 ? 'greased landing!' : 'down safe.'}`]);
  } else if (result === 'lost') {
    endMission(false, 'SORTIE LOST', [`${mission.failReason}.`]);
  }
  updateEngineSound(flight.throttle, flight.speed);
}

controls.onKey = (code) => {
  unlockSound();
  if (code === 'KeyA' && state === 'flying') {
    flight.autopilot = !flight.autopilot;
    logEvent(hud, flight.autopilot ? 'Autopilot ON — sit back, it flies the line' : 'Autopilot OFF — you have the stick');
  }
  if (code === 'KeyG' && state === 'flying') {
    flight.gearDown = !flight.gearDown;
    logEvent(hud, flight.gearDown ? 'Gear down' : 'Gear up');
  }
  if (code === 'KeyP') {
    if (state === 'flying') { state = 'paused'; showBanner(hud, 'PAUSED', 'Press P to resume'); }
    else if (state === 'paused') { state = 'flying'; }
  }
  if (code === 'KeyR' && (state === 'won' || state === 'lost' || state === 'paused')) {
    loadMission(mission.id);
  }
  if (code === 'KeyM' && (state === 'won' || state === 'lost' || state === 'paused')) {
    state = 'menu';
    hideEnd(hud);
    document.getElementById('menu').style.display = 'block';
    document.getElementById('hud').style.display = 'none';
  }
  if (state === 'menu' && /^Digit[1-5]$/.test(code)) {
    const id = Number(code.slice(5)) - 1;
    if (MISSIONS[id]) { unlockSound(); loadMission(id); }
  }
};

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock += dt;
  if (!scene) return;
  if (state === 'flying' && !frozen) step(dt);
  if (state === 'flying' || frozen) {
    updateWorld(world, dt, clock, flight, mission);
    updateAircraft(aircraft, flight, dt);
    updateCamera(dt);
    const wind = windAt(mission.elapsed, mission.def.wind, 7);
    updateHud(hud, flight, mission, wind);
  }
  renderer.render(scene, camera);
}

// Boot.
buildMenu();
if (shotMode) {
  loadMission(SHOTS[shotName].mission);
  shotCamera = stageShot(shotName, mission, flight);
  frozen = true;
  // The feed still shows loadMission's "Ring 1 of N" line — replace it
  // with the staged objective so the shot never shows a stale state.
  hud.events.innerHTML = '';
  logEvent(hud, `Mission: ${mission.def.name} — ${objectiveLine(mission)}`);
  document.getElementById('menu').style.display = 'none';
  document.getElementById('hud').style.display = 'block';
  document.getElementById('hud-banner').style.display = 'none';
  // Hold the staged frame: settle the camera, then keep rendering.
  updateWorld(world, 0.016, 1, flight, mission);
  updateAircraft(aircraft, flight, 0.016);
  updateCamera(1);
  const wind = windAt(mission.elapsed, mission.def.wind, 7);
  updateHud(hud, flight, mission, wind);
  renderer.render(scene, camera);
} else if (startMissionId > 0) {
  loadMission(startMissionId);
}
requestAnimationFrame(frame);

// Debug handle for play-testing from the console.
window.EMBER = {
  ready: true,
  get flight() { return flight; },
  get mission() { return mission; },
  get state() { return state; },
  loadMission,
};
