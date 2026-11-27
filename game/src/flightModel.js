// Arcade flight model — pure math, no DOM, no three.js, so the headless
// autopilot test flies exactly the same physics as the browser game.
import { terrainHeight, isSea, isApproachCorridor } from './terrain.js';
import { RUNWAYS } from './config.js';

export const DEG = Math.PI / 180;

export function wrapDeg(a) {
  let v = a % 360;
  if (v > 180) v -= 360;
  if (v < -180) v += 360;
  return v;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// Wind definition {speed m/s, from deg} -> vector the air moves toward.
export function windVector(wind, gust = 0) {
  const from = (wind.from + 180) * DEG;
  const s = wind.speed * (1 + gust);
  return { x: Math.sin(from) * s, z: -Math.cos(from) * s };
}

// Slow gusts so the storm feels alive but the autopilot can still cope.
export function windAt(elapsed, wind, seed = 7) {
  const gust = 0.22 * Math.sin(elapsed * 0.45 + seed) + 0.12 * Math.sin(elapsed * 1.31 + seed * 2);
  return windVector(wind, gust);
}

export function newFlight(spawn) {
  return {
    x: spawn.x, y: spawn.y, z: spawn.z,
    heading: spawn.heading, pitch: 0, roll: 0,
    speed: spawn.speed, throttle: spawn.throttle ?? 0.57,
    fuel: 100, damage: 0, distanceFlown: 0,
    crashed: false, crashReason: '',
    landed: false, landedRunway: '', touchdownVspeed: 0,
    stalled: false, onGround: false, gearDown: true,
    verticalSpeed: 0, elapsed: 0,
  };
}

function runwayAt(x, z) {
  for (const key of Object.keys(RUNWAYS)) {
    const r = RUNWAYS[key];
    const rad = (r.heading * DEG);
    const fx = Math.sin(rad);
    const fz = -Math.cos(rad);
    const dx = x - r.x;
    const dz = z - r.z;
    const along = dx * fx + dz * fz;
    const across = Math.abs(dx * fz - dz * fx);
    if (Math.abs(along) <= r.length / 2 && across <= r.width / 2) return r;
  }
  return null;
}

// input: { pitch: -1..1 (up positive), roll: -1..1, throttle: -1..1 delta,
//          throttleSet: 0..1 or null, gear: bool|null }
// Returns an event string: '' | 'touchdown' | 'crashed' | 'ditched'.
export function stepFlight(f, input, dt, wind) {
  if (f.crashed || f.landed) return '';
  f.elapsed += dt;

  // Throttle.
  if (input.throttleSet != null) f.throttle = clamp(input.throttleSet, 0, 1);
  else if (input.throttle) f.throttle = clamp(f.throttle + input.throttle * dt * 0.45, 0, 1);
  if (f.fuel <= 0) f.throttle = 0;

  // Speed chases the throttle, with drag.
  const targetSpeed = 22 + 58 * f.throttle;
  const rate = targetSpeed > f.speed ? 5.5 : 8.0;
  f.speed += clamp(targetSpeed - f.speed, -rate * dt, rate * dt);
  f.stalled = f.speed < 28;

  // Attitude chases the stick.
  const wantPitch = clamp((input.pitch || 0) * 20, -20, 20);
  const wantRoll = clamp((input.roll || 0) * 55, -55, 55);
  f.pitch += clamp(wantPitch - f.pitch, -32 * dt, 32 * dt);
  f.roll += clamp(wantRoll - f.roll, -70 * dt, 70 * dt);

  // Coordinated turn: heading rate from bank angle, with a strong arcade
  // boost — a bush plane that threads 30 m rings 250 m apart has to turn
  // on a dime, or it ends up orbiting the ring instead of flying through it.
  const rollRad = f.roll * DEG;
  const turnRate = 2.5 * (9.81 * Math.tan(rollRad)) / Math.max(20, f.speed); // rad/s
  f.heading = (f.heading + (turnRate / DEG) * dt + 360) % 360;

  // Velocity: forward + wind, plus a stall sink.
  const hRad = f.heading * DEG;
  const pRad = f.pitch * DEG;
  let vy = Math.sin(pRad) * f.speed;
  if (f.stalled) vy -= (28 - f.speed) * 0.45;
  if (f.y > 620) vy = Math.min(vy, 0);
  const vx = Math.sin(hRad) * Math.cos(pRad) * f.speed + wind.x;
  const vz = -Math.cos(hRad) * Math.cos(pRad) * f.speed + wind.z;
  f.x += vx * dt;
  f.y += vy * dt;
  f.z += vz * dt;
  f.verticalSpeed = vy;
  f.distanceFlown += f.speed * dt;

  // Fuel burn: a full-throttle minute costs about 5%.
  f.fuel = Math.max(0, f.fuel - (0.02 + 0.055 * f.throttle) * dt);

  // Rolling on the runway after a landing: stay on the ground, let the
  // throttle build speed, and lift off once the nose is up and the speed
  // is there. No touchdown is re-triggered while rolling.
  if (f.onGround) {
    f.y = terrainHeight(f.x, f.z) + 1.2;
    if (f.pitch > 3 && f.speed > 30) {
      f.onGround = false;
      return 'takeoff';
    }
    f.speed = Math.max(0, f.speed - 4 * dt + (f.throttle > 0.5 ? 9 * dt : 0));
    return '';
  }

  // Ground contact.
  const ground = terrainHeight(f.x, f.z);
  if (f.y <= ground + 1.2) {
    f.y = ground + 1.2;
    const runway = runwayAt(f.x, f.z);
    const vs = vy;
    if (runway && f.gearDown && vs > -4.5 && f.speed < 48 && Math.abs(wrapDeg(runway.heading - f.heading)) < 35) {
      f.landed = true;
      f.onGround = true;
      f.landedRunway = runway.id;
      f.touchdownVspeed = vs;
      if (vs < -2.2) f.damage += 18;
      return 'touchdown';
    }
    if (isSea(f.x, f.z)) {
      f.crashed = true;
      f.crashReason = 'ditched in the sea';
      return 'ditched';
    }
    if (vs < -4.5) {
      f.crashed = true;
      f.crashReason = 'hard impact on terrain';
      return 'crashed';
    }
    f.crashed = true;
    f.crashReason = 'clipped the ground';
    return 'crashed';
  }

  if (f.damage >= 100) {
    f.crashed = true;
    f.crashReason = 'airframe failure';
    return 'crashed';
  }
  return '';
}

// Autopilot: steer toward a target point {x, y, z, kind}.
// kind: 'ring' | 'checkpoint' | 'approach' (line up for a runway) | 'final'
// (short final, flare) | 'cruise'. Returns a stepFlight input.
export function autopilotControl(f, target, dt, wind) {
  const input = { pitch: 0, roll: 0, throttleSet: null, gear: null };
  if (!target) {
    input.throttleSet = 0.5;
    return input;
  }
  const dx = target.x - f.x;
  const dy = target.y - f.y;
  const dz = target.z - f.z;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

  // Crab into the wind: pick the air heading whose ground track points
  // straight at the target (air velocity = track * speed - wind). A plain
  // "point at the target" controller drifts sideways in wind and misses
  // the runway centreline by tens of metres.
  //
  // For fly-through targets (rings, checkpoints, the approach gate), aim
  // THROUGH the point — 150 m beyond it along the line from the plane.
  // Chasing the point itself makes the desired heading spin as you close
  // in, and the plane ends up orbiting the ring instead of flying through it.
  let aimX = target.x;
  let aimZ = target.z;
  if ((target.kind === 'ring' || target.kind === 'checkpoint' || target.kind === 'approach') && dist < 250) {
    aimX = target.x + (dx / dist) * 150;
    aimZ = target.z + (dz / dist) * 150;
  }
  const adx = aimX - f.x;
  const adz = aimZ - f.z;
  const adist = Math.max(1, Math.hypot(adx, adz));
  const tx = adx / adist;
  const tz = adz / adist;
  let airX = tx * f.speed - wind.x;
  let airZ = tz * f.speed - wind.z;
  if (Math.hypot(airX, airZ) < 5) {
    airX = tx;
    airZ = tz;
  }
  const desiredHeading = (Math.atan2(airX, -airZ) / DEG + 360) % 360;
  const headingError = wrapDeg(desiredHeading - f.heading);

  // Bank toward the heading error, damped by current roll.
  const wantRoll = clamp(headingError * 1.8, -50, 50);
  input.roll = clamp((wantRoll - f.roll) / 12, -1, 1);

  // Pitch by vertical speed: chase a desired climb/sink rate, which makes
  // the glideslope and the flare behave instead of oscillating.
  let desiredVy;
  if (target.kind === 'final') {
    if (target.pastThreshold) {
      // Over the strip: settle onto it, then flare for a soft touchdown.
      desiredVy = clamp((2.5 - f.y) * 0.5, -3, 0);
      if (f.y < 6) desiredVy = -1.2;
    } else {
      const gdist = target.glideDist != null ? target.glideDist : dist;
      const glideAlt = 2 + gdist * Math.tan(4 * DEG);
      // Chase the slope both ways: climb back to it if below, never force a
      // descent into the ground when the plane is under the glide path.
      desiredVy = clamp((glideAlt - f.y) * 0.5, -8, 3);
      if (f.y < 15 && gdist < 60) desiredVy = -1.2; // flare, only on short final
    }
  } else if (target.kind === 'approach') {
    desiredVy = clamp((target.y - f.y) * 0.4, -10, 6);
  } else {
    desiredVy = clamp((target.y - f.y) * 0.35, -8, 10);
  }
  // Terrain guard: climb out of the hill ahead — but never on short final,
  // where the cleared approach lane and the glideslope own the descent.
  let emergencyClimb = false;
  let fullPower = false;
  if (target.kind !== 'final') {
    const aheadX = f.x + Math.sin(f.heading * DEG) * 220;
    const aheadZ = f.z - Math.cos(f.heading * DEG) * 220;
    const groundAhead = terrainHeight(aheadX, aheadZ);
    const groundHere = terrainHeight(f.x, f.z);
    const inLane = isApproachCorridor(aheadX, aheadZ);
    if (!inLane && f.y < groundAhead + 70) desiredVy = Math.max(desiredVy, 3);
    if (!inLane && f.y < groundHere + 50) {
      desiredVy = Math.max(desiredVy, 12);
      fullPower = true;
    }
    if (!inLane && f.y < groundHere + 25) emergencyClimb = true;
    if (inLane && f.y < groundAhead + 40) desiredVy = Math.max(desiredVy, 1);
  } else {
    // On final, one hard floor remains: never sink into terrain that is
    // not the runway strip itself.
    const groundHere = terrainHeight(f.x, f.z);
    if (!runwayAt(f.x, f.z) && f.y < groundHere + 15) desiredVy = Math.max(desiredVy, 6);
  }
  const wantPitch = (Math.asin(clamp(desiredVy / Math.max(20, f.speed), -0.35, 0.35)) / DEG);
  input.pitch = clamp((wantPitch - f.pitch) / 6, -1, 1);

  // Throttle holds a target speed per phase; slow down for tight ring turns.
  let wantSpeed = 49;
  if (target.kind === 'approach') wantSpeed = 40;
  if (target.kind === 'final') wantSpeed = 33;
  if ((target.kind === 'ring' || target.kind === 'checkpoint') && dist < 250) wantSpeed = 40;
  if ((target.kind === 'ring' || target.kind === 'checkpoint') && dist < 120) wantSpeed = 36;
  input.throttleSet = clamp(0.57 + (wantSpeed - f.speed) * 0.022, 0.12, 1);
  if (target.kind === 'final' && (target.glideDist != null ? target.glideDist : dist) < 60) input.throttleSet = 0.22;
  input.gear = true;
  if (emergencyClimb) {
    input.pitch = 1;
    input.throttleSet = 1.0;
  } else if (fullPower) {
    input.throttleSet = 1.0;
  }
  return input;
}
