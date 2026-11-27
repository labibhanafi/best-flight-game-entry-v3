// Terrain height field — pure math, shared by the 3D world builder and the
// headless flight model, so the autopilot flies the same ground the player sees.
import { WORLD, RUNWAYS } from './config.js';

function smooth01(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

// One island bump: cosine falloff, 1 at the centre, 0 at the rim.
function bump(x, z, cx, cz, radius, height) {
  const dx = x - cx;
  const dz = z - cz;
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d >= radius) return 0;
  const t = 1 - d / radius;
  return height * (0.5 + 0.5 * Math.cos(Math.PI * (1 - t)));
}

function gentleNoise(x, z) {
  return 5 * Math.sin(x * 0.0041 + 1.7) * Math.cos(z * 0.0037 - 0.6)
    + 3 * Math.sin(x * 0.011 + z * 0.007 + 0.4)
    + 2 * Math.cos(x * 0.023 - z * 0.019);
}

function stripFlatten(x, z, height, runway) {
  // Distance from the runway centreline, in the runway's own frame.
  const rad = (runway.heading * Math.PI) / 180;
  const fx = Math.sin(rad);
  const fz = -Math.cos(rad);
  const dx = x - runway.x;
  const dz = z - runway.z;
  const along = dx * fx + dz * fz;
  const across = Math.abs(dx * fz - dz * fx);
  const halfLen = runway.length / 2 + 90;
  const halfWid = runway.width / 2 + 70;
  if (Math.abs(along) > halfLen || across > halfWid) return height;
  const edge = Math.max(Math.abs(along) / halfLen, across / halfWid);
  const k = smooth01((edge - 0.45) / 0.55);
  return runway.altitude + (height - runway.altitude) * k;
}

// A cleared approach lane on the side the planes arrive from: the runway
// strip's extended centreline, 750 m out, carved down to ~4 m so a normal
// glideslope clears the island instead of flying through it. It overlaps
// the strip by 100 m past the threshold, so there is no terrain seam —
// a cliff right at the threshold — for a landing plane to hit.
function corridorFlatten(x, z, height, runway) {
  const rad = (runway.heading * Math.PI) / 180;
  const fx = Math.sin(rad);
  const fz = -Math.cos(rad);
  const dx = x - runway.x;
  const dz = z - runway.z;
  const along = dx * fx + dz * fz; // negative = approach side
  const across = Math.abs(dx * fz - dz * fx);
  const halfWid = 75;
  const start = -runway.length / 2 + 100;
  if (along > start || along < -runway.length / 2 - 750 || across > halfWid) return height;
  const edge = Math.max(smooth01((start - along) / 850), across / halfWid);
  const k = smooth01((edge - 0.35) / 0.65);
  return 4 + (height - 4) * k;
}

// Is the point inside a runway strip or its cleared approach lane?
export function isApproachCorridor(x, z) {
  for (const key of Object.keys(RUNWAYS)) {
    const r = RUNWAYS[key];
    const rad = (r.heading * Math.PI) / 180;
    const fx = Math.sin(rad);
    const fz = -Math.cos(rad);
    const dx = x - r.x;
    const dz = z - r.z;
    const along = dx * fx + dz * fz;
    const across = Math.abs(dx * fz - dz * fx);
    if (Math.abs(along) <= r.length / 2 + 90 && across <= r.width / 2 + 70) return true;
    if (along <= -r.length / 2 + 100 && along >= -r.length / 2 - 750 && across <= 75) return true;
  }
  return false;
}

export function terrainHeight(x, z) {
  const w = WORLD;
  let h = 0;
  h += bump(x, z, w.emberIsle.x, w.emberIsle.z, w.emberIsle.radius, w.emberIsle.height);
  h += bump(x, z, w.palomaIsle.x, w.palomaIsle.z, w.palomaIsle.radius, w.palomaIsle.height);
  h += bump(x, z, w.isletA.x, w.isletA.z, w.isletA.radius, w.isletA.height);
  h += bump(x, z, w.isletB.x, w.isletB.z, w.isletB.radius, w.isletB.height);
  // Volcano cone on Ember Isle's north shoulder, with a crater dip.
  const vdx = x - w.volcano.x;
  const vdz = z - w.volcano.z;
  const vd = Math.sqrt(vdx * vdx + vdz * vdz);
  if (vd < w.volcano.radius) {
    const t = 1 - vd / w.volcano.radius;
    h += w.volcano.height * Math.pow(t, 0.85);
    if (vd < w.volcano.crater) h -= 42 * smooth01(1 - vd / w.volcano.crater);
  }
  // Storm ridge far to the north.
  const rz = (z - w.ridge.z) / w.ridge.width;
  h += w.ridge.height * Math.exp(-rz * rz) * smooth01((x + 1400) / 400) * smooth01((1400 - x) / 400);
  if (h > 1) h += gentleNoise(x, z) * smooth01(h / 40);
  // Flatten the ground under both runways so landings are honest, and
  // carve the approach lanes so a glideslope clears the island.
  h = stripFlatten(x, z, h, RUNWAYS.ember);
  h = stripFlatten(x, z, h, RUNWAYS.paloma);
  h = corridorFlatten(x, z, h, RUNWAYS.ember);
  h = corridorFlatten(x, z, h, RUNWAYS.paloma);
  return Math.max(0, h);
}

// Is the point over open sea (no island under it)?
export function isSea(x, z) {
  return terrainHeight(x, z) < 0.5;
}

// Colour of the ground at a point, for the terrain mesh vertex colours.
export function groundColour(x, z, height) {
  const w = WORLD;
  const vdx = x - w.volcano.x;
  const vdz = z - w.volcano.z;
  const vd = Math.sqrt(vdx * vdx + vdz * vdz);
  if (vd < w.volcano.radius * 0.62) {
    // Dark volcanic rock, glowing faintly near the crater.
    const glow = Math.max(0, 1 - vd / (w.volcano.radius * 0.3));
    return [0.16 + glow * 0.45, 0.1 + glow * 0.12, 0.08];
  }
  if (height < 3.5) return [0.76, 0.66, 0.42]; // sand
  if (height < 14) return [0.32, 0.5, 0.22]; // low grass
  if (height < 60) return [0.25, 0.44, 0.2]; // high grass
  return [0.32, 0.3, 0.26]; // rock
}
