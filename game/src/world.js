// Ember Isles world builder — everything the camera can see, built with
// three.js: sunset sky, sea with a sun-glitter lane, the volcano island,
// the lit harbour town, the lighthouse, both runways and the mission rings.
import * as THREE from 'three';
import { WORLD, RUNWAYS, SUN, MOON, RING_RADIUS } from './config.js';
import { terrainHeight, groundColour, isSea } from './terrain.js';
import { mulberry32, pick } from './random.js';

const SKIES = {
  sunset: {
    top: [0.16, 0.1, 0.32], mid: [0.85, 0.32, 0.28], low: [1.0, 0.62, 0.2],
    fog: 0xdd7a45, fogNear: 900, fogFar: 5200, hemiSky: 0xffb37a, hemiGround: 0x3a2a22,
    sun: 0xffe9a8, sunGlow: 0xff9a3c, sea: 0x2e5566, light: 0xffd9a0, lightIntensity: 1.5,
  },
  storm: {
    top: [0.1, 0.09, 0.16], mid: [0.32, 0.2, 0.28], low: [0.75, 0.42, 0.22],
    fog: 0x6b5560, fogNear: 500, fogFar: 3800, hemiSky: 0x8a7a8a, hemiGround: 0x241e22,
    sun: 0xd8c9a8, sunGlow: 0x8a6a4a, sea: 0x24343f, light: 0xc9b8a8, lightIntensity: 0.9,
  },
  night: {
    top: [0.02, 0.03, 0.09], mid: [0.06, 0.08, 0.2], low: [0.16, 0.12, 0.26],
    fog: 0x0d1024, fogNear: 700, fogFar: 4800, hemiSky: 0x4a5a9a, hemiGround: 0x14141e,
    sun: 0xe8ecff, sunGlow: 0x8a94c8, sea: 0x0e1e2e, light: 0xaab8e8, lightIntensity: 0.7,
  },
};

function skyColourAt(sky, t) {
  // t: 0 = horizon, 1 = zenith. Blend low -> mid -> top.
  const c = [0, 0, 0];
  if (t < 0.45) {
    const k = t / 0.45;
    for (let i = 0; i < 3; i += 1) c[i] = sky.low[i] + (sky.mid[i] - sky.low[i]) * k;
  } else {
    const k = (t - 0.45) / 0.55;
    for (let i = 0; i < 3; i += 1) c[i] = sky.mid[i] + (sky.top[i] - sky.mid[i]) * k;
  }
  return c;
}

function buildSky(scene, sky) {
  const geo = new THREE.SphereGeometry(6000, 28, 18);
  const pos = geo.attributes.position;
  const colours = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    const t = Math.max(0, Math.min(1, (pos.getY(i) / 6000 + 0.08) / 1.08));
    const c = skyColourAt(sky, t);
    colours[i * 3] = c[0];
    colours[i * 3 + 1] = c[1];
    colours[i * 3 + 2] = c[2];
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false });
  const dome = new THREE.Mesh(geo, mat);
  scene.add(dome);
  return dome;
}

function disc(scene, x, y, z, radius, colour, opacity = 1) {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 40),
    new THREE.MeshBasicMaterial({ color: colour, transparent: opacity < 1, opacity, fog: false }),
  );
  m.position.set(x, y, z);
  m.lookAt(0, y * 0.2, 0);
  scene.add(m);
  return m;
}

function buildSea(scene, sky, mode) {
  const sea = new THREE.Mesh(
    new THREE.CircleGeometry(6200, 48),
    new THREE.MeshPhongMaterial({ color: sky.sea, shininess: 140, specular: 0x664422 }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = 0;
  scene.add(sea);
  // Sun-glitter lane: a long additive streak on the water toward the sun.
  const glitter = new THREE.Mesh(
    new THREE.PlaneGeometry(5200, 320),
    new THREE.MeshBasicMaterial({
      color: mode === 'night' ? 0x5a6a9a : 0xffb347, transparent: true,
      opacity: mode === 'night' ? 0.1 : 0.3, blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  );
  glitter.rotation.x = -Math.PI / 2;
  glitter.position.set(-1400, 0.5, 300);
  glitter.rotation.z = Math.atan2(SUN.z - 300, SUN.x + 1400);
  scene.add(glitter);
  return sea;
}

function buildTerrain(scene) {
  const size = 5200;
  const seg = 150;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colours = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = terrainHeight(x, z);
    // Push the sea floor 2 m under the sea plane: the two flat sheets at
    // y=0 z-fight at glancing angles and the sea reads as dark speckle.
    pos.setY(i, h > 0.5 ? h : -2);
    const c = groundColour(x, z, h);
    colours[i * 3] = c[0];
    colours[i * 3 + 1] = c[1];
    colours[i * 3 + 2] = c[2];
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  scene.add(mesh);
  return mesh;
}

function buildVolcano(scene, mode) {
  const v = WORLD.volcano;
  const topY = terrainHeight(v.x, v.z);
  // Lava glow in the crater.
  const lava = new THREE.Mesh(
    new THREE.CircleGeometry(34, 24),
    new THREE.MeshBasicMaterial({ color: mode === 'night' ? 0xff5a18 : 0xff7a22 }),
  );
  lava.rotation.x = -Math.PI / 2;
  lava.position.set(v.x, topY + 3, v.z);
  scene.add(lava);
  const lavaRing = new THREE.Mesh(
    new THREE.RingGeometry(30, 46, 24),
    new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.85 }),
  );
  lavaRing.rotation.x = -Math.PI / 2;
  lavaRing.position.set(v.x, topY + 3.4, v.z);
  scene.add(lavaRing);
  // Smoke: soft translucent puffs that rise and recycle.
  const puffs = [];
  const rng = mulberry32(41);
  for (let i = 0; i < 9; i += 1) {
    const r = 13 + rng() * 15;
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(r, 12, 10),
      new THREE.MeshBasicMaterial({
        color: mode === 'storm' ? 0x4a4248 : 0x8a7a6e, transparent: true,
        opacity: mode === 'night' ? 0.1 : 0.16, depthWrite: false,
      }),
    );
    puff.position.set(v.x + (rng() - 0.5) * 40, topY + 20 + i * 16, v.z + (rng() - 0.5) * 40);
    puff.userData.phase = i / 9;
    scene.add(puff);
    puffs.push(puff);
  }
  return { lava, lavaRing, puffs, topY };
}

function buildTown(scene, mode) {
  const rng = mulberry32(20261126);
  const group = new THREE.Group();
  const wallColours = [0xc98f5f, 0xb0704f, 0xd9a06b, 0x9a7a52, 0xc47a4a, 0xe0b184];
  const roofColours = [0x7a2e22, 0x5a3a2a, 0x8a3a2a, 0x4a2e22];
  const houses = [];
  for (let i = 0; i < WORLD.town.houses; i += 1) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * WORLD.town.radius;
    const x = WORLD.town.x + Math.cos(a) * r;
    const z = WORLD.town.z + Math.sin(a) * r * 0.8;
    const y = terrainHeight(x, z);
    if (isSea(x, z)) continue;
    // Never build on the runway strip itself.
    const rw = RUNWAYS.ember;
    const rad = (rw.heading * Math.PI) / 180;
    const fx = Math.sin(rad);
    const fz = -Math.cos(rad);
    const along = (x - rw.x) * fx + (z - rw.z) * fz;
    const across = Math.abs((x - rw.x) * fz - (z - rw.z) * fx);
    if (Math.abs(along) < rw.length / 2 + 25 && across < rw.width / 2 + 25) continue;
    const w = 10 + rng() * 7;
    const h = 7 + rng() * 5;
    const d = 9 + rng() * 6;
    const house = new THREE.Group();
    const walls = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshLambertMaterial({ color: pick(rng, wallColours) }),
    );
    walls.position.y = h / 2;
    house.add(walls);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(w, d) * 0.72, 4 + rng() * 2, 4),
      new THREE.MeshLambertMaterial({ color: pick(rng, roofColours) }),
    );
    roof.position.y = h + 2.2;
    roof.rotation.y = Math.PI / 4;
    house.add(roof);
    // Lit windows: warm planes on the walls that face the flight path.
    // Big and numerous — a harbour town must read as lit windows from
    // 800 m out, not as dark boxes.
    const winMat = new THREE.MeshBasicMaterial({ color: mode === 'night' ? 0xffd27a : 0xffc46a });
    const nWin = 2 + Math.floor(rng() * 3);
    for (let k = 0; k < nWin; k += 1) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 4.2), winMat);
      const side = k % 2 === 0 ? 1 : -1;
      win.position.set(side * (w / 2 + 0.15), 3.5 + rng() * 2, (rng() - 0.5) * d * 0.5);
      win.rotation.y = side * Math.PI / 2;
      house.add(win);
    }
    house.position.set(x, y, z);
    house.rotation.y = rng() * Math.PI;
    group.add(house);
    houses.push(house);
  }
  scene.add(group);
  return houses;
}

function buildLighthouse(scene, mode) {
  const L = WORLD.lighthouse;
  const y = terrainHeight(L.x, L.z);
  const group = new THREE.Group();
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(5, 7, 36, 12),
    new THREE.MeshLambertMaterial({ color: 0xf2ead8 }),
  );
  tower.position.y = 18;
  group.add(tower);
  for (const [by, c] of [[10, 0xc23a2a], [24, 0xc23a2a]]) {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(5.6, 6.2, 5, 12),
      new THREE.MeshLambertMaterial({ color: c }),
    );
    band.position.y = by;
    group.add(band);
  }
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(3.4, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xfff2b0 }),
  );
  lamp.position.y = 38;
  group.add(lamp);
  // Rotating beam: two long additive blades. Bright at night, faint at
  // sunset — a daylight beam reads as a scratch across the frame.
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfff2b0, transparent: true,
    opacity: mode === 'night' ? 0.22 : mode === 'storm' ? 0.12 : 0.07,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const beam = new THREE.Group();
  for (const s of [1, -1]) {
    const blade = new THREE.Mesh(new THREE.PlaneGeometry(520, 10), beamMat);
    blade.position.set(s * 260, 0, 0);
    beam.add(blade);
  }
  beam.position.y = 38;
  group.add(beam);
  group.position.set(L.x, y, L.z);
  scene.add(group);
  return { group, beam };
}

function buildRunway(scene, runway, mode) {
  const group = new THREE.Group();
  const rad = (runway.heading * Math.PI) / 180;
  const fx = Math.sin(rad);
  const fz = -Math.cos(rad);
  // Long axis of the strip: rotate a flat plane so +X follows (fx, fz).
  const yaw = Math.PI / 2 - rad;
  const stripGeo = new THREE.PlaneGeometry(runway.length, runway.width);
  stripGeo.rotateX(-Math.PI / 2);
  stripGeo.rotateY(yaw);
  const strip = new THREE.Mesh(stripGeo, new THREE.MeshLambertMaterial({ color: 0x232328 }));
  strip.position.y = runway.altitude + 0.4;
  group.add(strip);
  // Centreline dashes.
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xf2f2e8 });
  const dashGeo = new THREE.PlaneGeometry(18, 2.2);
  dashGeo.rotateX(-Math.PI / 2);
  dashGeo.rotateY(yaw);
  for (let d = -runway.length / 2 + 30; d < runway.length / 2 - 20; d += 46) {
    const dash = new THREE.Mesh(dashGeo, dashMat);
    dash.position.set(fx * d, runway.altitude + 0.6, fz * d);
    group.add(dash);
  }
  // Edge lights (amber) + threshold lights (green at the approach end,
  // red at the far end).
  const edgeMat = new THREE.MeshBasicMaterial({ color: mode === 'night' ? 0xffc46a : 0xffb347 });
  const inMat = new THREE.MeshBasicMaterial({ color: 0x37d67a });
  const outMat = new THREE.MeshBasicMaterial({ color: 0xff4a3c });
  for (let d = -runway.length / 2; d <= runway.length / 2; d += 42) {
    for (const s of [-1, 1]) {
      const light = new THREE.Mesh(new THREE.SphereGeometry(1.5, 8, 6), edgeMat);
      light.position.set(fx * d - fz * s * (runway.width / 2 + 2), runway.altitude + 1.2, fz * d + fx * s * (runway.width / 2 + 2));
      group.add(light);
    }
  }
  for (const s of [-1, 0, 1]) {
    // Approach end is at along = -length/2 (the plane arrives from there).
    const t = new THREE.Mesh(new THREE.SphereGeometry(1.8, 8, 6), inMat);
    t.position.set(-fx * (runway.length / 2) - fz * s * 8, runway.altitude + 1.2, -fz * (runway.length / 2) + fx * s * 8);
    group.add(t);
    const o = new THREE.Mesh(new THREE.SphereGeometry(1.8, 8, 6), outMat);
    o.position.set(fx * (runway.length / 2) - fz * s * 8, runway.altitude + 1.2, fz * (runway.length / 2) + fx * s * 8);
    group.add(o);
  }
  // Approach lights: a dotted lane stretching out past the threshold,
  // on the side the plane arrives from.
  const appMat = new THREE.MeshBasicMaterial({ color: 0xfff2b0 });
  for (let d = runway.length / 2 + 30; d <= runway.length / 2 + 230; d += 40) {
    for (const s of [-1, 0, 1]) {
      const light = new THREE.Mesh(new THREE.SphereGeometry(1.6, 8, 6), appMat);
      light.position.set(-fx * d - fz * s * 9, runway.altitude + 1.2, -fz * d + fx * s * 9);
      group.add(light);
    }
  }
  group.position.set(runway.x, 0, runway.z);
  scene.add(group);
  return group;
}

function buildRings(scene, rings, mode) {
  const meshes = [];
  const bright = mode === 'night' ? 0xffc21c : 0xffb400;
  for (let i = 0; i < rings.length; i += 1) {
    const ring = rings[i];
    const mat = new THREE.MeshBasicMaterial({ color: 0x8a6a2a, transparent: true, opacity: 0.85 });
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(RING_RADIUS, 1.5, 10, 44), mat);
    mesh.position.set(ring.x, ring.y, ring.z);
    // Face the ring along the path from the previous point to the next.
    const prev = rings[i - 1] || { x: 420, y: 240, z: 300 };
    const next = rings[i + 1] || ring;
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    mesh.rotation.y = Math.atan2(dx, dz);
    mesh.userData.baseColour = bright;
    scene.add(mesh);
    meshes.push(mesh);
  }
  return meshes;
}

function buildClouds(scene, mode, rng) {
  const group = new THREE.Group();
  if (mode === 'storm') {
    // The storm wall: a dark bank along the northern ridge.
    for (let i = 0; i < 26; i += 1) {
      const c = new THREE.Mesh(
        new THREE.SphereGeometry(60 + rng() * 110, 10, 8),
        new THREE.MeshLambertMaterial({ color: 0x2e2833, transparent: true, opacity: 0.88 }),
      );
      c.scale.y = 0.32;
      c.position.set(-1300 + rng() * 2600, 200 + rng() * 190, -980 + rng() * 320);
      group.add(c);
    }
    // A few dark scud clouds over the course.
    for (let i = 0; i < 8; i += 1) {
      const c = new THREE.Mesh(
        new THREE.SphereGeometry(30 + rng() * 40, 10, 8),
        new THREE.MeshLambertMaterial({ color: 0x3a3238, transparent: true, opacity: 0.8 }),
      );
      c.scale.y = 0.3;
      c.position.set(-900 + rng() * 1400, 300 + rng() * 120, -600 + rng() * 500);
      group.add(c);
    }
  } else {
    const tint = mode === 'night' ? 0x2a3350 : 0xffc9a8;
    for (let i = 0; i < 12; i += 1) {
      const c = new THREE.Mesh(
        new THREE.SphereGeometry(34 + rng() * 60, 10, 8),
        new THREE.MeshLambertMaterial({ color: tint, transparent: true, opacity: mode === 'night' ? 0.5 : 0.75 }),
      );
      c.scale.y = 0.26;
      c.position.set(-2200 + rng() * 4400, 330 + rng() * 160, -2200 + rng() * 4400);
      group.add(c);
    }
  }
  scene.add(group);
  return group;
}

function buildStars(scene) {
  const rng = mulberry32(99);
  const n = 420;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 1) {
    const a = rng() * Math.PI * 2;
    const e = 0.15 + rng() * 1.2;
    const r = 5600;
    pos[i * 3] = Math.cos(a) * Math.cos(e) * r;
    pos[i * 3 + 1] = Math.sin(e) * r;
    pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xdfe6ff, size: 7, sizeAttenuation: false, fog: false }));
  scene.add(stars);
  return stars;
}

function buildRain(scene) {
  const n = 700;
  const pos = new Float32Array(n * 6);
  const drops = [];
  const rng = mulberry32(7);
  for (let i = 0; i < n; i += 1) {
    drops.push({ x: (rng() - 0.5) * 500, y: rng() * 260, z: (rng() - 0.5) * 500, v: 160 + rng() * 60 });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xaab8cc, transparent: true, opacity: 0.45 }));
  rain.visible = false;
  rain.frustumCulled = false;
  scene.add(rain);
  return { rain, drops, pos };
}

// Build the whole world for one mission's sky. Returns handles for animation.
export function buildWorld(scene, missionDef) {
  const mode = missionDef.sky;
  const sky = SKIES[mode];
  scene.fog = new THREE.Fog(sky.fog, sky.fogNear, sky.fogFar);
  // Night needs a stronger hemisphere fill: under a dim blue moon the
  // plane's tail faces away from the light and reads as a black blob.
  scene.add(new THREE.HemisphereLight(sky.hemiSky, sky.hemiGround, mode === 'night' ? 1.3 : 0.85));
  const sun = new THREE.DirectionalLight(sky.light, sky.lightIntensity);
  if (mode === 'night') sun.position.set(MOON.x, MOON.y, MOON.z);
  else sun.position.set(SUN.x, SUN.y, SUN.z);
  scene.add(sun);

  buildSky(scene, sky);
  if (mode === 'night') {
    disc(scene, MOON.x, MOON.y, MOON.z, 130, 0xe8ecff);
    disc(scene, MOON.x, MOON.y, MOON.z, 300, sky.sunGlow, 0.25);
    buildStars(scene);
  } else {
    disc(scene, SUN.x, SUN.y, SUN.z, 210, sky.sun);
    disc(scene, SUN.x, SUN.y, SUN.z, 480, sky.sunGlow, 0.3);
  }
  buildSea(scene, sky, mode);
  buildTerrain(scene);
  const volcano = buildVolcano(scene, mode);
  buildTown(scene, mode);
  const lighthouse = buildLighthouse(scene, mode);
  buildRunway(scene, RUNWAYS.ember, mode);
  buildRunway(scene, RUNWAYS.paloma, mode);
  const rings = buildRings(scene, missionDef.rings, mode);
  const rng = mulberry32(1234);
  buildClouds(scene, mode, rng);
  const rain = mode === 'storm' ? buildRain(scene) : null;
  if (rain) rain.rain.visible = true;

  // Lightning bolt for the storm: a jagged additive line, hidden until a strike.
  let bolt = null;
  if (mode === 'storm') {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9 * 3), 3));
    bolt = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xfff6c8, transparent: true, opacity: 0 }));
    bolt.frustumCulled = false;
    scene.add(bolt);
  }

  const state = {
    mode, rings, volcano, lighthouse, rain, bolt,
    flash: 0, nextStrike: 4 + Math.random() * 5, flashLight: null,
  };
  state.flashLight = new THREE.PointLight(0xfff2c8, 0, 3000);
  state.flashLight.position.set(0, 900, -900);
  scene.add(state.flashLight);

  return state;
}

// Per-frame animation: smoke rises, the lighthouse beam sweeps, the next ring
// pulses, rain falls around the plane, lightning strikes on its own clock.
export function updateWorld(state, dt, elapsed, flight, mission) {
  const v = state.volcano;
  for (const puff of v.puffs) {
    puff.userData.phase += dt * 0.045;
    if (puff.userData.phase > 1) puff.userData.phase = 0;
    const p = puff.userData.phase;
    puff.position.y = v.topY + 20 + p * 150;
    const s = 1 + p * 1.8;
    puff.scale.set(s, s * 0.8, s);
    puff.material.opacity = (state.mode === 'night' ? 0.1 : 0.16) * (1 - p * 0.7);
  }
  state.lighthouse.beam.rotation.y += dt * 0.55;

  // Rings: passed rings are hidden (a green hoop looming in the sky
  // reads as a glitch, not progress); next = bright pulsing gold, later
  // rings = dim, showing the course.
  for (let i = 0; i < state.rings.length; i += 1) {
    const mesh = state.rings[i];
    if (!mission) {
      // Menu backdrop: all rings dim, showing the course.
      mesh.visible = true;
      mesh.material.color.setHex(0x8a6a2a);
      mesh.material.opacity = 0.45;
      mesh.scale.set(1, 1, 1);
    } else if (i < mission.ringsPassed) {
      mesh.visible = false;
    } else if (i === mission.ringsPassed) {
      mesh.visible = true;
      mesh.material.color.setHex(mesh.userData.baseColour);
      mesh.material.opacity = 0.95;
      const pulse = 1 + 0.035 * Math.sin(elapsed * 4);
      mesh.scale.set(pulse, pulse, pulse);
    } else if (i === mission.ringsPassed + 1) {
      // The ring after next, dim, so the course reads without a sky
      // full of hoops. Anything further out is hidden.
      mesh.visible = true;
      mesh.material.color.setHex(0x8a6a2a);
      mesh.material.opacity = 0.45;
      mesh.scale.set(1, 1, 1);
    } else {
      mesh.visible = false;
    }
  }

  // Rain follows the plane.
  if (state.rain && flight) {
    const { rain, drops, pos } = state.rain;
    for (let i = 0; i < drops.length; i += 1) {
      const d = drops[i];
      d.y -= d.v * dt;
      if (d.y < 0) {
        d.y = 240 + Math.random() * 40;
        d.x = flight.x + (Math.random() - 0.5) * 500;
        d.z = flight.z + (Math.random() - 0.5) * 500;
      }
      pos[i * 6] = flight.x + (d.x - flight.x);
      pos[i * 6 + 1] = d.y;
      pos[i * 6 + 2] = flight.z + (d.z - flight.z);
      pos[i * 6 + 3] = pos[i * 6] + 2;
      pos[i * 6 + 4] = d.y - 14;
      pos[i * 6 + 5] = pos[i * 6 + 2] + 1;
    }
    rain.geometry.attributes.position.needsUpdate = true;
  }

  // Lightning: schedule strikes, flash the sky, draw one jagged bolt.
  if (state.mode === 'storm' && state.bolt) {
    state.nextStrike -= dt;
    if (state.nextStrike <= 0) {
      state.flash = 1;
      state.nextStrike = 5 + Math.random() * 9;
      const bx = -1100 + Math.random() * 2200;
      const bz = -1000 + Math.random() * 300;
      const pts = state.bolt.geometry.attributes.position;
      let x = bx;
      let y = 420;
      let z = bz;
      for (let i = 0; i < 9; i += 1) {
        pts.setXYZ(i, x, y, z);
        x += (Math.random() - 0.5) * 60;
        y -= 42;
        z += (Math.random() - 0.5) * 40;
      }
      pts.needsUpdate = true;
      state.flashLight.position.set(bx, 700, bz);
    }
    state.flash = Math.max(0, state.flash - dt * 4);
    state.bolt.material.opacity = state.flash > 0.55 ? 0.95 : 0;
    state.flashLight.intensity = state.flash * 90000;
  }
}
