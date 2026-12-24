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
  // woven shirt fabric: fine stripes and stitching painted on canvas
  const shirtTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#' + shirt.toString(16).padStart(6, '0');
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 128; i += 4) {
      ctx.fillStyle = i % 8 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.09)';
      ctx.fillRect(i, 0, 2, 128);
    }
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`;
      ctx.fillRect(Math.random() * 128, Math.random() * 128, 1.6, 1.6);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  })();
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.31, 0.56, 5, 12),
    new THREE.MeshStandardMaterial({ map: shirtTex, bumpMap: shirtTex, bumpScale: 0.15, roughness: 0.92 }));
  torso.position.y = 0.44;
  torso.scale.set(1.08, 1, 0.74);
  torso.castShadow = true;
  hips.add(torso);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.22, 8), std(skin, { roughness: 0.65 }));
  neck.position.y = 0.92;
  hips.add(neck);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.05, 6, 14), std(shirt, { roughness: 0.9 }));
  collar.position.y = 0.86;
  collar.rotation.x = Math.PI / 2;
  hips.add(collar);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.37, 0.18, 10), std(0x4a3626));
  belt.position.y = 0.02;
  hips.add(belt);
  const head = new THREE.Group();
  head.position.y = 1.02;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.27, 18, 14), std(skin, { roughness: 0.58 }));
  skull.scale.set(0.92, 1.08, 0.98);
  skull.castShadow = true;
  head.add(skull);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.13, 7), std(skin, { roughness: 0.6 }));
  nose.position.set(0, -0.02, 0.27);
  nose.rotation.x = Math.PI / 2 + 0.25;
  head.add(nose);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), std(skin, { roughness: 0.62 }));
    ear.position.set(sx * 0.25, 0, 0);
    ear.scale.set(0.45, 1, 0.7);
    head.add(ear);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.025, 0.03), std(0x2e2018));
    brow.position.set(sx * 0.1, 0.11, 0.245);
    brow.rotation.z = sx * -0.12;
    head.add(brow);
  }
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.285, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
    std(0x2e2018, { roughness: 0.82 }));
  hair.position.set(0, 0.045, -0.02);
  hair.scale.set(0.95, 1.05, 1);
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
    eye.position.set(sx * 0.1, 0.03, 0.25);
    head.add(eye);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 5, 10, Math.PI), std(0x8a4a3a));
  smile.position.set(0, -0.12, 0.245);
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
  // clearcoat paint over a metallic base: sky and sunset slide across it
  const paint = new THREE.MeshPhysicalMaterial({
    color, roughness: 0.34, metalness: 0.25,
    clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1.35,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.66, 4.5), paint);
  body.position.y = 0.7;
  body.castShadow = true;
  g.add(body);
  // shoulder crease and lower sill give the flanks a pressed-metal read
  for (const sx of [-1, 1]) {
    const crease = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 4.2),
      new THREE.MeshPhysicalMaterial({ color, roughness: 0.25, metalness: 0.3, clearcoat: 1, envMapIntensity: 1.6 }));
    crease.position.set(sx * 1.05, 0.92, 0);
    g.add(crease);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 3.1), std(0x24282e, { roughness: 0.8 }));
    sill.position.set(sx * 1.04, 0.38, 0);
    g.add(sill);
    // door shut-lines and handles
    for (const dz of [0.72, -0.78]) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.62, 0.045), std(0x1c1e22, { roughness: 0.9 }));
      seam.position.set(sx * 1.05, 0.72, dz);
      g.add(seam);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.34),
        std(0xd8dce2, { metalness: 0.8, roughness: 0.25 }));
      handle.position.set(sx * 1.06, 0.94, dz - 0.42);
      g.add(handle);
    }
    // wheel-arch trims
    for (const wz of [1.55, -1.55]) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.09, 6, 14, Math.PI), std(0x24282e, { roughness: 0.85 }));
      arch.position.set(sx * 1.02, 0.46, wz);
      arch.rotation.y = Math.PI / 2;
      g.add(arch);
    }
  }
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.46, 0.95), paint);
  nose.position.set(0, 0.58, 2.42);
  nose.rotation.x = 0.17;
  nose.castShadow = true;
  g.add(nose);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.52, 0.5), paint);
  tail.position.set(0, 0.76, -2.32);
  tail.rotation.x = -0.1;
  g.add(tail);
  // glasshouse: raked windscreen, tinted glass reflecting the sky
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x1d3049, roughness: 0.06, metalness: 0.1,
    clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 2.0,
  });
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.72, 2.15), glass);
  cabin.position.set(0, 1.34, -0.22);
  cabin.castShadow = true;
  g.add(cabin);
  const windscreen = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.85, 0.08), glass);
  windscreen.position.set(0, 1.3, 0.98);
  windscreen.rotation.x = -0.52;
  g.add(windscreen);
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.8, 0.08), glass);
  rearGlass.position.set(0, 1.32, -1.42);
  rearGlass.rotation.x = 0.46;
  g.add(rearGlass);
  for (const sx of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.74, 0.12), paint);
    pillar.position.set(sx * 0.9, 1.34, -0.22);
    g.add(pillar);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.11, 1.95), paint);
  roof.position.set(0, 1.75, -0.24);
  roof.castShadow = true;
  g.add(roof);
  // bumpers, exhaust and a small rear spoiler
  const bumperMat = std(0x2c3038, { roughness: 0.7 });
  const bumperF = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.3, 0.34), bumperMat);
  bumperF.position.set(0, 0.36, 2.72);
  g.add(bumperF);
  const bumperR = bumperF.clone();
  bumperR.position.z = -2.52;
  g.add(bumperR);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.4, 9),
    std(0xb9bec6, { metalness: 0.85, roughness: 0.3 }));
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(0.66, 0.3, -2.62);
  g.add(exhaust);
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.09, 0.44), paint);
  spoiler.position.set(0, 1.18, -2.42);
  spoiler.rotation.x = 0.14;
  g.add(spoiler);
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
  // festival racing kit: twin centre stripes, big rear wing, neon
  // underglow and a white roof roundel, kart-style and readable at speed
  for (const sx of [-0.34, 0.34]) {
    const stripeTop = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 4.9), std(0xffffff, { roughness: 0.35 }));
    stripeTop.position.set(sx, 1.06, 0.35);
    g.add(stripeTop);
    const stripeRoof = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 1.95), std(0xffffff, { roughness: 0.35 }));
    stripeRoof.position.set(sx, 1.83, -0.24);
    g.add(stripeRoof);
  }
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.12, 0.72), paint);
  wing.position.set(0, 1.62, -2.55); wing.rotation.x = 0.22; wing.castShadow = true;
  g.add(wing);
  for (const sx of [-0.85, 0.85]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.62, 0.3), std(0x14141c, { roughness: 0.6 }));
    strut.position.set(sx, 1.3, -2.5);
    g.add(strut);
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.55, 0.8), std(0xffd23f, { roughness: 0.45 }));
    endplate.position.set(sx * 1.47, 1.62, -2.55);
    g.add(endplate);
  }
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 5.8),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.06;
  g.add(glow);
  const roundel = new THREE.Mesh(new THREE.CircleGeometry(0.52, 20), std(0xffffff, { roughness: 0.4 }));
  roundel.rotation.x = -Math.PI / 2; roundel.position.set(0, 1.845, -0.24);
  g.add(roundel);
  const wheels = [];
  const tyre = std(0x17191d, { roughness: 0.96 });
  const hub = std(0xd8dce2, { metalness: 0.85, roughness: 0.24, envMapIntensity: 1.4 });
  for (const [wx, wz] of [[-1.02, 1.55], [1.02, 1.55], [-1.02, -1.55], [1.02, -1.55]]) {
    const wheel = new THREE.Group();
    const tyreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.36, 22), tyre);
    tyreMesh.rotation.z = Math.PI / 2;
    tyreMesh.castShadow = true;
    wheel.add(tyreMesh);
    // tread blocks around the circumference
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2;
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.07, 0.16), tyre);
      block.position.set(0, Math.cos(a) * 0.44, Math.sin(a) * 0.44);
      block.rotation.x = -a;
      wheel.add(block);
    }
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.38, 18), hub);
    rim.rotation.z = Math.PI / 2;
    wheel.add(rim);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.42, 0.11), hub);
      spoke.position.set(0, Math.cos(a) * 0.13, Math.sin(a) * 0.13);
      spoke.rotation.x = -a + Math.PI / 2;
      wheel.add(spoke);
    }
    const capHub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.42, 10), std(0x8a9098, { metalness: 0.8, roughness: 0.3 }));
    capHub.rotation.z = Math.PI / 2;
    wheel.add(capHub);
    wheel.position.set(wx, 0.44, wz);
    g.add(wheel);
    wheels.push(wheel);
  }
  return { group: g, wheels };
}

const NPC_LOOKS = [
  { shirt: 0xff1744, trousers: 0x1a237e, skin: 0xc98a5e, cap: 0xffd23f },
  { shirt: 0x00bfa5, trousers: 0xff6a00, skin: 0x8a5a3a, cap: null },
  { shirt: 0xffd23f, trousers: 0x7a4aeb, skin: 0xe0aa7a, cap: 0xff1744 },
  { shirt: 0x7a4aeb, trousers: 0x00e5ff, skin: 0xa86a44, cap: null },
  { shirt: 0x00b0ff, trousers: 0xffffff, skin: 0xc98a5e, cap: 0x2ee66b },
  { shirt: 0xff2e88, trousers: 0x1a237e, skin: 0x6e4630, cap: 0xffd23f },
  { shirt: 0x2ee66b, trousers: 0xff1744, skin: 0xe0aa7a, cap: null },
  { shirt: 0xff6a00, trousers: 0x00b0ff, skin: 0x8a5a3a, cap: 0xffffff },
];

// Neighbours strolling the pavements, turning at corners, in no hurry.
export function makePedestrians(scene, count = 44) {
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
export function makeTraffic(scene, count = 24) {
  const colors = [0xff1744, 0x00b0ff, 0xffd23f, 0x2ee66b, 0xff2e88, 0x7a4aeb, 0xff6a00, 0x00e5ff, 0xaeea00, 0xff5252, 0x651fff, 0x00bfa5];
  const cars = [];
  for (let i = 0; i < count; i++) {
    const { group, wheels } = makeCar(colors[i % colors.length], { taxi: i % 7 === 3 });
    scene.add(group);
    // a rectangle around one city block
    const bx = ROADS_X[i % 3], bz = ROADS_Z[i % 4];
    const loop = [
      [bx + 3.6, bz + 3.6], [bx + 56.4, bz + 3.6],
      [bx + 56.4, bz + 56.4], [bx + 3.6, bz + 56.4],
    ];
    cars.push({ group, wheels, loop, seg: i % 4, t: (i * 0.37) % 1, speed: 9.5 + (i % 5) * 1.9 });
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
