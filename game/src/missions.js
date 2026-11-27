// Mission state machine — pure logic, shared by the browser game and the
// headless autopilot test. A mission is won by finishing every objective and
// landing on the required runway; it is lost by crashing, running dry, or
// running out of time.
import { MISSIONS, RUNWAYS, SCORES, RING_PASS_RADIUS, RING_CENTRE_RADIUS } from './config.js';
import { terrainHeight } from './terrain.js';
import { wrapDeg, clamp } from './flightModel.js';

export function newMission(id) {
  const def = MISSIONS[id];
  return {
    id,
    def,
    phase: 'fly',
    score: 0,
    ringsPassed: 0,
    ringsTotal: def.rings.length,
    checkpointsDone: 0,
    checkpointsTotal: def.checkpoints.length,
    landingsDone: [],
    landingsTotal: def.landings.length,
    elapsed: 0,
    failReason: '',
    events: [],
    nextRing: def.rings[0] || null,
    nextCheckpoint: def.checkpoints[0] || null,
    nextLanding: def.landings[0] || null,
  };
}

function log(m, text) {
  m.events.push(text);
  if (m.events.length > 8) m.events.shift();
}

function dist3(ax, ay, az, bx, by, bz) {
  const dx = ax - bx;
  const dy = ay - by;
  const dz = az - bz;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

// Where should the pilot (or autopilot) aim right now?
// Returns {x, y, z, kind, label} or null when the mission is over.
export function steerTarget(m, f) {
  const def = m.def;
  if (m.phase === 'done' || m.phase === 'failed') return null;
  // Rings first, then photo checkpoints, then the landing sequence.
  if (m.nextRing) {
    return { x: m.nextRing.x, y: m.nextRing.y, z: m.nextRing.z, kind: 'ring', label: `Ring ${m.ringsPassed + 1}/${m.ringsTotal}` };
  }
  if (m.nextCheckpoint) {
    return { x: m.nextCheckpoint.x, y: m.nextCheckpoint.y, z: m.nextCheckpoint.z, kind: 'checkpoint', label: m.nextCheckpoint.label };
  }
  if (m.nextLanding) {
    const r = RUNWAYS[m.nextLanding];
    const rad = (r.heading * Math.PI) / 180;
    const fx = Math.sin(rad);
    const fz = -Math.cos(rad);
    // Threshold = the approach end of the strip; the gate is 700 m out
    // from it on the extended centreline, low enough to join the glide.
    const thX = r.x - fx * (r.length / 2);
    const thZ = r.z - fz * (r.length / 2);
    const ax = thX - fx * 700;
    const az = thZ - fz * 700;
    const toThreshold = dist3(f.x, f.y, f.z, thX, r.altitude + 2, thZ);
    const aligned = Math.abs(wrapDeg(r.heading - f.heading)) < 25;
    const distToGate = dist3(f.x, f.y, f.z, ax, 55, az);
    const along = (f.x - r.x) * fx + (f.z - r.z) * fz;
    if (!m.finalLocked && ((toThreshold < 650 && aligned && f.y < 130) || (distToGate < 150 && f.y < 100))) {
      m.finalLocked = true;
    }
    if (m.finalLocked) {
      // Stay on final until touchdown — unless the plane flew past the far
      // end of the runway without landing (go around and line up again).
      if (along > r.length / 2 + 50) m.finalLocked = false;
      else {
        // Aim at a point on the centreline 150 m ahead of the plane — a
        // carrot that pulls it onto the centreline fast. Aiming 400 m past
        // the threshold makes the cross-track correction too gentle and the
        // plane touches down in the grass beside the strip.
        const aimAlong = Math.min(along + 150, 400);
        const glide = r.altitude + 2 + toThreshold * Math.tan(4 * Math.PI / 180);
        return {
          x: r.x + fx * aimAlong, y: Math.max(glide, r.altitude + 4), z: r.z + fz * aimAlong,
          kind: 'final', label: `Land on ${r.name}`, glideDist: toThreshold,
          pastThreshold: along > -r.length / 2,
        };
      }
    }
    return { x: ax, y: 55, z: az, kind: 'approach', label: `Line up for ${r.name}` };
  }
  return null;
}

// Advance the mission one step. event is stepFlight's return for this step.
// Returns 'won' | 'lost' | '' (still flying).
export function afterStep(m, f, event, dt) {
  if (m.phase === 'done' || m.phase === 'failed') return m.phase === 'done' ? 'won' : 'lost';
  m.elapsed += dt;

  if (m.elapsed > m.def.timeLimit) {
    m.phase = 'failed';
    m.failReason = 'out of time';
    return 'lost';
  }
  if (f.fuel <= 0 && !f.onGround) {
    m.phase = 'failed';
    m.failReason = 'fuel exhausted';
    return 'lost';
  }
  if (f.crashed) {
    m.phase = 'failed';
    m.failReason = f.crashReason;
    return 'lost';
  }

  // Ring pass: close enough to the centre in 3D.
  if (m.nextRing) {
    const d = dist3(f.x, f.y, f.z, m.nextRing.x, m.nextRing.y, m.nextRing.z);
    if (d < RING_PASS_RADIUS) {
      const centre = d < RING_CENTRE_RADIUS;
      m.score += SCORES.ring + (centre ? SCORES.ringCentreBonus : 0);
      m.ringsPassed += 1;
      log(m, `Ring ${m.ringsPassed} +${SCORES.ring + (centre ? SCORES.ringCentreBonus : 0)}${centre ? ' (dead centre!)' : ''}`);
      m.nextRing = m.def.rings[m.ringsPassed] || null;
    }
  }

  // Photo checkpoint: inside the horizontal radius and the altitude band.
  if (m.nextCheckpoint) {
    const c = m.nextCheckpoint;
    const dh = Math.hypot(f.x - c.x, f.z - c.z);
    if (dh < 55 && f.y >= c.altMin && f.y <= c.altMax) {
      m.score += SCORES.photo;
      m.checkpointsDone += 1;
      log(m, `${c.label} photographed +${SCORES.photo}`);
      m.nextCheckpoint = m.def.checkpoints[m.checkpointsDone] || null;
    }
  }

  // Landing: stepFlight already decided it was a good touchdown. It only
  // counts when every earlier objective is done — landing early just means
  // taking off again, it must not consume the landing objective.
  const objectivesClear = !m.nextRing && !m.nextCheckpoint;
  if (event === 'touchdown' && objectivesClear && m.nextLanding && f.landedRunway === m.nextLanding) {
    const greased = f.touchdownVspeed > -1.6;
    m.score += SCORES.landing + (greased ? SCORES.greasedBonus : 0);
    m.landingsDone.push(f.landedRunway);
    log(m, `Touchdown on ${RUNWAYS[f.landedRunway].name} +${SCORES.landing + (greased ? SCORES.greasedBonus : 0)}${greased ? ' (greased!)' : ''}`);
    m.nextLanding = m.def.landings[m.landingsDone.length] || null;
    m.finalLocked = false; // next leg lines up from the approach gate again
    // Taking off again for the next leg: keep rolling on the runway —
    // stepFlight lifts the plane off once the nose is up and speed is up.
    if (m.nextLanding) {
      f.landed = false;
      f.speed = 34;
      f.throttle = 0.6;
    }
  } else if (event === 'touchdown') {
    // Landed early or on the wrong runway — take off again, objective kept.
    log(m, `Touchdown — not the objective yet, take off again`);
    f.landed = false;
    f.speed = 34;
    f.throttle = 0.6;
  }

  // Win: every objective done and wheels on the final runway.
  if (!m.nextRing && !m.nextCheckpoint && !m.nextLanding && f.landed) {
    const fuelBonus = Math.round(f.fuel * SCORES.fuelBonusPerPct);
    m.score += fuelBonus;
    log(m, `Fuel bonus +${fuelBonus}`);
    m.phase = 'done';
    return 'won';
  }
  return '';
}

// Human-readable objective line for the HUD.
export function objectiveLine(m) {
  if (m.nextRing) return `Ring ${m.ringsPassed + 1} of ${m.ringsTotal}`;
  if (m.nextCheckpoint) return `Photo: ${m.nextCheckpoint.label}`;
  if (m.nextLanding) return `Land on ${RUNWAYS[m.nextLanding].name}`;
  return 'Mission complete';
}

export function terrainClearance(f) {
  return Math.max(0, f.y - terrainHeight(f.x, f.z));
}

export { clamp };
