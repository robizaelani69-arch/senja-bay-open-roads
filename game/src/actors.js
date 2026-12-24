// People and vehicles: the courier you play, neighbours on the pavements,
// the little orange car you can take, and traffic that loops the streets.
import * as THREE from '../vendor/three.module.min.js';
import { ROADS_X, ROADS_Z, ROAD_W } from './world.js';

const std = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0.02, ...opts });

function limb(w, len, color) {
  const pivot = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(w, len, 3, 8), std(color));
  mesh.position.y = -len / 2;
  mesh.castShadow = true;
  pivot.add(mesh);
  return pivot;
}

// A friendly low-poly person with swinging arms and legs, a cap and,
// for the courier, a parcel backpack that shows the job at a glance.
export function makePerson({ shirt, trousers, skin, cap, backpack = false }) {
  const g = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.y = 0.98;
  g.add(hips);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.52, 4, 10), std(shirt));
  torso.position.y = 0.42;
  torso.scale.z = 0.78;
  torso.castShadow = true;
  hips.add(torso);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.37, 0.18, 10), std(0x4a3626));
  belt.position.y = 0.02;
  hips.add(belt);
  const head = new THREE.Group();
  head.position.y = 1.02;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.31, 14, 12), std(skin, { roughness: 0.65 }));
  skull.castShadow = true;
  head.add(skull);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.325, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), std(0x2e2018));
  hair.position.y = 0.035;
  head.add(hair);
  if (cap) {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.46), std(cap));
    crown.position.y = 0.09;
    head.add(crown);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.05, 12), std(cap));
    brim.position.set(0, 0.13, 0.34);
    brim.scale.z = 0.75;
    head.add(brim);
  }
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), std(0x201812));
    eye.position.set(sx * 0.11, 0.02, 0.29);
    head.add(eye);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 5, 10, Math.PI), std(0x8a4a3a));
  smile.position.set(0, -0.09, 0.29);
  smile.rotation.z = Math.PI;
  head.add(smile);
  hips.add(head);

  const armL = limb(0.11, 0.52, shirt); armL.position.set(-0.46, 0.72, 0);
  const armR = limb(0.11, 0.52, shirt); armR.position.set(0.46, 0.72, 0);
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), std(skin));
  handL.position.y = -0.62; armL.add(handL);
  const handR = handL.clone(); armR.add(handR);
  hips.add(armL, armR);
  const legL = limb(0.14, 0.6, trousers); legL.position.set(-0.19, -0.02, 0);
  const legR = limb(0.14, 0.6, trousers); legR.position.set(0.19, -0.02, 0);
  for (const leg of [legL, legR]) {
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.36), std(0xf2ead8));
    shoe.position.set(0, -0.88, 0.07);
    shoe.castShadow = true;
    leg.add(shoe);
  }
  hips.add(legL, legR);

  let parcel = null;
  if (backpack) {
    parcel = new THREE.Group();
    const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.4), std(0xe07b39, { roughness: 0.7 }));
    boxMesh.castShadow = true;
    parcel.add(boxMesh);
    const tape = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.12, 0.42), std(0xf7e3ae));
    parcel.add(tape);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.24), std(0xfff6e0));
    label.position.z = -0.21; label.rotation.y = Math.PI;
    parcel.add(label);
    parcel.position.set(0, 0.48, -0.44);
    hips.add(parcel);
  }

  // phase advances with distance walked, so feet match the ground speed
  let phase = Math.random() * 6;
  function animate(dt, speed, airborne = false) {
    phase += dt * (2.2 + speed * 1.55);
    const swing = airborne ? 0.55 : Math.min(1, speed / 4.5) * 0.85;
    const s = Math.sin(phase) * swing;
    legL.rotation.x = s;
    legR.rotation.x = -s;
    armL.rotation.x = -s * 0.8;
    armR.rotation.x = s * 0.8;
    armL.rotation.z = 0.1; armR.rotation.z = -0.1;
    hips.position.y = 0.98 + Math.abs(Math.cos(phase)) * 0.07 * Math.min(1, speed / 4);
    hips.rotation.x = Math.min(0.24, speed * 0.022);
    head.rotation.y = Math.sin(phase * 0.5) * 0.06;
  }
  return { group: g, animate, parcel };
}

// A rounded little hatchback: glossy paint, glass cabin, turning wheels,
// headlights that glow as the evening comes on.
export function makeCar(color, { taxi = false } = {}) {
  const g = new THREE.Group();
  const paint = std(color, { roughness: 0.32, metalness: 0.35 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.72, 4.5), paint);
  body.position.y = 0.68;
  body.castShadow = true;
  g.add(body);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.5, 0.9), paint);
  nose.position.set(0, 0.55, 2.45);
  nose.rotation.x = 0.16;
  nose.castShadow = true;
  g.add(nose);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.78, 2.3),
    std(0x2b435f, { roughness: 0.14, metalness: 0.55 }));
  cabin.position.set(0, 1.36, -0.18);
  cabin.castShadow = true;
  g.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.12, 2.1), paint);
  roof.position.set(0, 1.8, -0.18);
  g.add(roof);
  for (const sx of [-1, 1]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.12), paint);
    mirror.position.set(sx * 1.14, 1.32, 0.78);
    g.add(mirror);
    const headlight = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.1, 12),
      std(0xffe9b0, { emissive: 0xffcf7a, emissiveIntensity: 2.4 }));
    headlight.rotation.x = Math.PI / 2;
    headlight.position.set(sx * 0.68, 0.72, 2.86);
    g.add(headlight);
    const taillight = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.18, 0.08),
      std(0xc93a3a, { emissive: 0xa01818, emissiveIntensity: 1.6 }));
    taillight.position.set(sx * 0.68, 0.82, -2.27);
    g.add(taillight);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 4.3), std(0xf4ead2, { roughness: 0.5 }));
    stripe.position.set(sx * 1.06, 0.62, 0);
    g.add(stripe);
  }
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.3, 0.08), std(0x2e3440, { metalness: 0.6, roughness: 0.4 }));
  grille.position.set(0, 0.5, 2.88);
  g.add(grille);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.24), std(0xf7f2e2));
  plate.position.set(0, 0.52, -2.28); plate.rotation.y = Math.PI;
  g.add(plate);
  if (taxi) {
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.34, 0.4),
      std(0xffd94a, { emissive: 0xcc9900, emissiveIntensity: 0.9 }));
    sign.position.set(0, 2.05, -0.18);
    g.add(sign);
  }
  const wheels = [];
  const tyre = std(0x1e2126, { roughness: 0.95 });
  const hub = std(0xd8dce2, { metalness: 0.7, roughness: 0.3 });
  for (const [wx, wz] of [[-1.02, 1.55], [1.02, 1.55], [-1.02, -1.55], [1.02, -1.55]]) {
    const wheel = new THREE.Group();
    const tyreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.34, 16), tyre);
    tyreMesh.rotation.z = Math.PI / 2;
    tyreMesh.castShadow = true;
    wheel.add(tyreMesh);
    const hubMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.37, 10), hub);
    hubMesh.rotation.z = Math.PI / 2;
    wheel.add(hubMesh);
    wheel.position.set(wx, 0.42, wz);
    g.add(wheel);
    wheels.push(wheel);
  }
  return { group: g, wheels };
}

const NPC_LOOKS = [
  { shirt: 0xd95f43, trousers: 0x33506e, skin: 0xc98a5e, cap: 0xf2ead8 },
  { shirt: 0x2e8b7a, trousers: 0x5a4632, skin: 0x8a5a3a, cap: null },
  { shirt: 0xe0a33e, trousers: 0x4a4a6e, skin: 0xe0aa7a, cap: 0xc94f43 },
  { shirt: 0x7a4a8b, trousers: 0x2e3440, skin: 0xa86a44, cap: null },
  { shirt: 0x4a6fa5, trousers: 0xd8cfb8, skin: 0xc98a5e, cap: 0x2e8b7a },
  { shirt: 0xf0ead8, trousers: 0x7a3a3a, skin: 0x6e4630, cap: 0xe0a33e },
];

// Neighbours strolling the pavements, turning at corners, in no hurry.
export function makePedestrians(scene, count = 16) {
  const people = [];
  for (let i = 0; i < count; i++) {
    const person = makePerson(NPC_LOOKS[i % NPC_LOOKS.length]);
    const vertical = i % 2 === 0;
    const road = vertical ? ROADS_X[i % ROADS_X.length] : ROADS_Z[i % ROADS_Z.length];
    const side = (i % 4 < 2 ? 1 : -1) * (ROAD_W / 2 + 2.2);
    const walker = {
      person, vertical, road, side,
      along: -130 + (i * 47) % 260,
      dir: i % 3 === 0 ? -1 : 1,
      speed: 1.15 + (i % 5) * 0.16,
    };
    scene.add(person.group);
    people.push(walker);
  }
  function update(dt) {
    for (const w of people) {
      w.along += w.dir * w.speed * dt;
      if (w.along > 148) { w.along = 148; w.dir = -1; }
      if (w.along < -148) { w.along = -148; w.dir = 1; }
      const x = w.vertical ? w.road + w.side : w.along;
      const z = w.vertical ? w.along : w.road + w.side;
      w.person.group.position.set(x, 0, z);
      const heading = w.vertical
        ? (w.dir > 0 ? 0 : Math.PI)
        : (w.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      w.person.group.rotation.y = heading;
      w.person.animate(dt, w.speed);
    }
  }
  return { update, people };
}

// Traffic: cars loop rectangular blocks on the correct side of the road,
// slowing near junctions so the city feels driven, not railed.
export function makeTraffic(scene, count = 9) {
  const colors = [0xc94f43, 0x2e7a8b, 0xe8e2d4, 0x4a6fa5, 0x7ab648, 0xe0a33e, 0x9a5fc0, 0x546a84, 0xd97b3f];
  const cars = [];
  for (let i = 0; i < count; i++) {
    const { group, wheels } = makeCar(colors[i % colors.length], { taxi: i === 3 });
    scene.add(group);
    // a rectangle around one city block
    const bx = ROADS_X[i % 3], bz = ROADS_Z[i % 4];
    const loop = [
      [bx + 3.6, bz + 3.6], [bx + 56.4, bz + 3.6],
      [bx + 56.4, bz + 56.4], [bx + 3.6, bz + 56.4],
    ];
    cars.push({ group, wheels, loop, seg: i % 4, t: (i * 0.37) % 1, speed: 8.5 + (i % 4) * 1.6 });
  }
  function update(dt) {
    for (const car of cars) {
      const a = car.loop[car.seg];
      const b = car.loop[(car.seg + 1) % 4];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const nearCorner = Math.min(car.t, 1 - car.t) < 0.16;
      car.t += (car.speed * (nearCorner ? 0.55 : 1) * dt) / len;
      if (car.t >= 1) { car.t = 0; car.seg = (car.seg + 1) % 4; }
      const x = a[0] + (b[0] - a[0]) * car.t;
      const z = a[1] + (b[1] - a[1]) * car.t;
      car.group.position.set(x, 0, z);
      car.group.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]);
      for (const wheel of car.wheels) wheel.rotation.x += dt * car.speed * 2.2;
    }
  }
  return { update, cars };
}
