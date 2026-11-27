// Staged screenshot scenes (?shot=cover|ring|landing|night|storm).
// Each one freezes a mid-mission moment — never a zero state — with the
// plane, the next ring, the volcano, the town, the runway and the sun
// composed in a single frame. The game runs the same code for a shot as
// for play; only the starting state is staged.
export const SHOTS = {
  cover: {
    mission: 0, ringsPassed: 3, score: 300, elapsed: 24, fuel: 68,
    // East of the island, 170 m up, heading 290: the sun sits ~23° left,
    // the volcano ~19° right, the ring ~16° right, runway/town/lighthouse
    // 8–16° left — the whole wedge in one frame, volcano whole, not a
    // slope filling the corner.
    flight: { x: 420, y: 170, z: 420, heading: 290, pitch: 2, roll: -4, speed: 49, throttle: 0.57 },
    camera: { dist: 22, height: 1.5, lateral: 9 },
    file: '1-cover.jpg',
  },
  ring: {
    mission: 0, ringsPassed: 1, score: 100, elapsed: 17, fuel: 74,
    flight: { x: 230, y: 240, z: 350, heading: 302, pitch: 1, roll: -8, speed: 49, throttle: 0.57 },
    camera: { dist: 20, height: 1.2, lateral: 8 },
    file: '2-ring.jpg',
  },
  landing: {
    mission: 0, ringsPassed: 12, score: 1200, elapsed: 162, fuel: 79,
    flight: { x: 150, y: 62, z: 260, heading: 270, pitch: -3, roll: 0, speed: 34, throttle: 0.3 },
    camera: { dist: 18, height: 2.5, lateral: 8 },
    file: '3-landing.jpg',
  },
  night: {
    mission: 4, ringsPassed: 1, score: 100, elapsed: 17, fuel: 82,
    // On the ring-1 → ring-2 axis so the next ring is face-on, not
    // edge-on; the volcano sits dead ahead (bearing ~320) as a silhouette.
    flight: { x: 80, y: 215, z: 380, heading: 318, pitch: 1, roll: -6, speed: 47, throttle: 0.55 },
    camera: { dist: 20, height: 1.5, lateral: 8 },
    file: '4-night.jpg',
  },
  storm: {
    mission: 3, ringsPassed: 1, score: 100, elapsed: 40, fuel: 71,
    // On the ring-1 → ring-2 axis heading 292: the next ring is face-on
    // and the dark storm wall fills the sky beyond it.
    flight: { x: -100, y: 225, z: -420, heading: 292, pitch: 1, roll: -8, speed: 48, throttle: 0.62 },
    camera: { dist: 20, height: 1.5, lateral: -8 },
    file: '5-storm.jpg',
  },
};

// Apply a staged scene to a fresh mission + flight. Returns the camera
// prescription for main.js.
export function stageShot(name, mission, flight) {
  const s = SHOTS[name];
  if (!s) return null;
  mission.ringsPassed = s.ringsPassed;
  mission.score = s.score;
  mission.elapsed = s.elapsed;
  mission.nextRing = mission.def.rings[s.ringsPassed] || null;
  mission.events = [`Ring ${s.ringsPassed} cleared — keep flying the line`];
  flight.x = s.flight.x;
  flight.y = s.flight.y;
  flight.z = s.flight.z;
  flight.heading = s.flight.heading;
  flight.pitch = s.flight.pitch;
  flight.roll = s.flight.roll;
  flight.speed = s.flight.speed;
  flight.throttle = s.flight.throttle;
  flight.fuel = s.fuel;
  flight.elapsed = s.elapsed;
  return s.camera;
}
