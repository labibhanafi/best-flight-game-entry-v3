// The mail plane — a red-and-cream bush plane, built from primitives:
// a proper fuselage with a glazed cockpit, strut-braced wings, a spinning
// prop with a motion disc, nav lights and a belly mail pod. Local forward
// is -Z; main.js yaws it with rotation.y = -heading (order 'YXZ').
import * as THREE from 'three';

const RED = 0xc23a2a;
const CREAM = 0xf2e6cc;
const DARK = 0x1a2a3a;
const STEEL = 0x5a5a60;

function box(w, h, d, colour, x = 0, y = 0, z = 0, shiny = 0) {
  const mat = shiny
    ? new THREE.MeshPhongMaterial({ color: colour, shininess: 110, specular: 0x888888 })
    : new THREE.MeshLambertMaterial({ color: colour });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

export function buildAircraft() {
  const group = new THREE.Group();
  group.rotation.order = 'YXZ';

  // Fuselage: a tapered body, cream nose, red tail band.
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 0.85, 7.2, 12),
    new THREE.MeshLambertMaterial({ color: RED }),
  );
  body.rotation.x = Math.PI / 2;
  body.position.z = 0.2;
  group.add(body);
  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(1.05, 1.6, 12),
    new THREE.MeshLambertMaterial({ color: CREAM }),
  );
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -4.6;
  group.add(nose);
  const tailBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 0.88, 0.7, 12),
    new THREE.MeshLambertMaterial({ color: CREAM }),
  );
  tailBand.rotation.x = Math.PI / 2;
  tailBand.position.z = 3.1;
  group.add(tailBand);

  // Cockpit glazing: windshield + side windows, dark and glossy.
  const shield = box(1.7, 0.95, 0.18, DARK, 0, 0.85, -2.3, 1);
  shield.rotation.x = -0.42;
  group.add(shield);
  group.add(box(0.12, 0.7, 1.5, DARK, -1.02, 0.7, -1.4, 1));
  group.add(box(0.12, 0.7, 1.5, DARK, 1.02, 0.7, -1.4, 1));
  // Cabin roof + mail pod under the belly.
  group.add(box(1.5, 0.5, 2.4, CREAM, 0, 1.05, -0.6));
  const pod = box(1.1, 0.8, 2.6, 0x8a5a2e, 0, -1.15, 0.3);
  group.add(pod);
  group.add(box(1.14, 0.12, 2.62, 0x5a3a1e, 0, -0.78, 0.3));

  // Main wing (cream, red tips) + struts.
  group.add(box(13.4, 0.26, 2.3, CREAM, 0, 0.55, -0.4));
  group.add(box(1.1, 0.3, 2.32, RED, -6.4, 0.55, -0.4));
  group.add(box(1.1, 0.3, 2.32, RED, 6.4, 0.55, -0.4));
  for (const s of [-1, 1]) {
    const strut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 2.6, 6),
      new THREE.MeshLambertMaterial({ color: STEEL }),
    );
    strut.position.set(s * 2.6, -0.35, -0.4);
    strut.rotation.z = s * 0.5;
    group.add(strut);
  }

  // Tail: stabiliser + fin with a cream flash.
  group.add(box(4.4, 0.2, 1.5, CREAM, 0, 0.35, 3.5));
  group.add(box(0.24, 2.3, 1.9, RED, 0, 1.35, 3.5));
  group.add(box(0.26, 0.8, 1.92, CREAM, 0, 1.5, 3.5));

  // Fixed gear: two wheels on sprung legs.
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 1.5, 6),
      new THREE.MeshLambertMaterial({ color: STEEL }),
    );
    leg.position.set(s * 0.85, -1.5, -0.9);
    leg.rotation.z = s * 0.25;
    group.add(leg);
    const wheel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 0.35, 12),
      new THREE.MeshLambertMaterial({ color: 0x1a1a1a }),
    );
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(s * 1.05, -2.15, -0.9);
    group.add(wheel);
  }

  // Propeller: hub, two blades, and a faint motion disc.
  const prop = new THREE.Group();
  const hub = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 10, 8),
    new THREE.MeshLambertMaterial({ color: STEEL }),
  );
  prop.add(hub);
  for (const a of [0, Math.PI]) {
    const blade = box(0.34, 3.6, 0.12, 0x2a2a22, 0, 0, 0);
    blade.rotation.z = a;
    prop.add(blade);
  }
  prop.position.z = -5.5;
  group.add(prop);
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(1.95, 28),
    new THREE.MeshBasicMaterial({ color: 0xd8d8d8, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }),
  );
  disc.position.z = -5.45;
  group.add(disc);

  // Nav lights: red left, green right, white tail — always lit.
  const nav = {};
  nav.left = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a22 }));
  nav.left.position.set(-6.95, 0.55, -0.4);
  nav.right = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0x2aff66 }));
  nav.right.position.set(6.95, 0.55, -0.4);
  nav.tail = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff6d8 }));
  nav.tail.position.set(0, 0.6, 4.35);
  group.add(nav.left, nav.right, nav.tail);

  return { group, prop, disc, nav };
}

// Place the plane from the flight state; spin the prop with airspeed.
export function updateAircraft(ac, flight, dt) {
  ac.group.position.set(flight.x, flight.y, flight.z);
  ac.group.rotation.y = -flight.heading * (Math.PI / 180);
  ac.group.rotation.x = flight.pitch * (Math.PI / 180);
  ac.group.rotation.z = -flight.roll * (Math.PI / 180);
  const spin = (6 + flight.speed * 1.4) * dt;
  ac.prop.rotation.z += spin;
  ac.disc.material.opacity = flight.speed > 8 ? 0.14 : 0.05;
}
