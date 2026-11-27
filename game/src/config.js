// Ember Isles — Volcano Intercept (v3): world constants and mission definitions.
// Pure data, no imports. All distances in metres, heights in metres, angles in
// degrees for headings (0 = north, -z; 90 = east, +x) and radians where noted.
export const WORLD = {
  seaLevel: 0,
  // Main island: big grassy cone-island with the volcano on its north-west shoulder.
  emberIsle: { x: 0, z: 0, radius: 950, height: 55 },
  volcano: { x: -550, z: -380, radius: 380, height: 265, crater: 55 },
  // Harbour town on the west shore, south of the runway.
  town: { x: -420, z: 330, radius: 170, houses: 48 },
  lighthouse: { x: -950, z: 320 },
  // Two small islets for the horizon.
  isletA: { x: -1050, z: -950, radius: 220, height: 26 },
  isletB: { x: 950, z: -1150, radius: 260, height: 34 },
  palomaIsle: { x: 1450, z: 950, radius: 380, height: 42 },
  // Storm ridge: a low dark ridge far to the north, the storm wall's home.
  ridge: { z: -750, width: 160, height: 46 },
};

// Runways: heading is the landing direction in degrees (270 = flying west, -x).
export const RUNWAYS = {
  ember: {
    id: 'ember', name: 'Ember Strip', x: -350, z: 260, heading: 270,
    length: 620, width: 30, altitude: 2,
  },
  paloma: {
    id: 'paloma', name: 'Paloma Strip', x: 1450, z: 950, heading: 90,
    length: 420, width: 24, altitude: 2,
  },
};

// Where the player starts a free flight / mission 1.
export const SPAWN = { x: 420, y: 240, z: 300, heading: 275, speed: 49, throttle: 0.57 };

// Golden-hour sun direction (west, low) and night moon direction.
export const SUN = { x: -3800, y: 430, z: 620 };
export const MOON = { x: 900, y: 1500, z: -2400 };

// Mission definitions. Rings are {x, y, z} world points; checkpoints are
// {x, y, z, altMin, altMax, label}; landings are runway ids in order.
export const MISSIONS = [
  {
    id: 0,
    name: 'Volcano Intercept',
    sub: 'Thread 12 intercept rings around the smoking volcano, then bring the mail home to Ember Strip.',
    sky: 'sunset',
    fuel: 100,
    timeLimit: 600,
    wind: { speed: 3, from: 45 },
    rings: [
      { x: 300, y: 230, z: 380 }, { x: 150, y: 245, z: 300 }, { x: 0, y: 255, z: 180 },
      { x: -150, y: 270, z: 0 }, { x: -380, y: 285, z: -260 }, { x: -560, y: 270, z: -420 },
      { x: -700, y: 240, z: -260 }, { x: -640, y: 220, z: -40 }, { x: -480, y: 205, z: 140 },
      { x: -280, y: 215, z: 260 }, { x: -120, y: 235, z: 330 }, { x: -160, y: 150, z: 260 },
    ],
    checkpoints: [],
    landings: ['ember'],
  },
  {
    id: 1,
    name: 'Island Hop',
    sub: 'Mail to Paloma Strip across the strait, touch down, then race home to Ember Strip on one tank.',
    sky: 'sunset',
    fuel: 100,
    timeLimit: 600,
    wind: { speed: 5, from: 120 },
    rings: [],
    checkpoints: [],
    landings: ['paloma', 'ember'],
  },
  {
    id: 2,
    name: 'Ember Survey',
    sub: 'Photograph four landmarks from the survey band — volcano rim, harbour town, lighthouse point, Paloma peak — then land.',
    sky: 'sunset',
    fuel: 100,
    timeLimit: 600,
    wind: { speed: 4, from: 200 },
    rings: [],
    checkpoints: [
      { x: -550, y: 330, z: -380, altMin: 290, altMax: 370, label: 'Volcano rim' },
      { x: -420, y: 150, z: 330, altMin: 110, altMax: 190, label: 'Harbour town' },
      { x: -950, y: 140, z: 320, altMin: 100, altMax: 180, label: 'Lighthouse point' },
      { x: 1450, y: 160, z: 950, altMin: 120, altMax: 200, label: 'Paloma peak' },
    ],
    landings: ['ember'],
  },
  {
    id: 3,
    name: 'Storm Ridge Run',
    sub: 'Nine rings along the ridge in a gale, rain on the windscreen, lightning on the northern wall. Seven-minute clock.',
    sky: 'storm',
    fuel: 100,
    timeLimit: 420,
    wind: { speed: 14, from: 340 },
    rings: [
      { x: -200, y: 220, z: -520 }, { x: -450, y: 235, z: -620 }, { x: -750, y: 250, z: -680 },
      { x: -1050, y: 240, z: -620 }, { x: -1250, y: 220, z: -480 }, { x: -1150, y: 205, z: -300 },
      { x: -950, y: 215, z: -180 }, { x: -700, y: 230, z: -120 }, { x: -450, y: 200, z: -60 },
    ],
    checkpoints: [],
    landings: ['ember'],
  },
  {
    id: 4,
    name: 'Night Mail',
    sub: 'Dusk run: six lit rings over dark water, then one careful landing on a lit runway in the dark.',
    sky: 'night',
    fuel: 100,
    timeLimit: 600,
    wind: { speed: 3, from: 25 },
    rings: [
      { x: 120, y: 210, z: 420 }, { x: -40, y: 225, z: 240 }, { x: -220, y: 210, z: 60 },
      { x: -140, y: 195, z: -120 }, { x: 60, y: 205, z: -180 }, { x: 220, y: 190, z: -40 },
    ],
    checkpoints: [],
    landings: ['ember'],
  },
];

export const SCORES = {
  ring: 100,
  ringCentreBonus: 25,
  photo: 150,
  landing: 200,
  greasedBonus: 100,
  fuelBonusPerPct: 2,
};

export const RING_RADIUS = 30;
export const RING_PASS_RADIUS = 27;
export const RING_CENTRE_RADIUS = 10;
