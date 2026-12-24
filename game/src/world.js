// Senja Bay itself: terrain, ocean, roads, buildings, landmarks and props.
// Everything is procedural — no downloaded art — and built once at load.
import * as THREE from '../vendor/three.module.min.js';

export const ROADS_X = [-120, -60, 0, 60];          // streets running north-south
export const ROADS_Z = [-120, -60, 0, 60, 120];    // streets running east-west
export const ROAD_W = 15;
export const WORLD_R = 260;

export const LANDMARKS = [
  { name: 'Pasar Senja Market', x: 30, z: 30, icon: '🧺' },
  { name: 'Clock Tower', x: -30, z: -92, icon: '🕰' },
  { name: 'Ferris Wheel', x: 178, z: -34, icon: '🎡' },
  { name: 'Lighthouse Point', x: 152, z: 158, icon: '🗼' },
  { name: 'Harbour Pier', x: -60, z: 196, icon: '⛵' },
  { name: 'Volcano Viewpoint', x: -168, z: -150, icon: '🌋' },
  { name: 'Palm Beach', x: 196, z: 66, icon: '🏖' },
  { name: 'Old Town Park', x: -30, z: 90, icon: '🌳' },
];

// Deterministic random so the city is the same on every visit.
let seed = 20261224;
export function rand() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

// Gentle terrain: flat city bowl, volcano shoulder in the north-west,
// beach falling into the sea at the rim.
export function heightAt(x, z) {
  const dCity = Math.max(Math.abs(x + 10) - 165, Math.abs(z) - 175, 0);
  const bowl = Math.min(1, dCity / 90);
  const volcano = 58 * Math.exp(-(((x + 225) ** 2) + ((z + 225) ** 2)) / (2 * 95 ** 2));
  const hills = 7 * Math.exp(-(((x - 215) ** 2) + ((z + 190) ** 2)) / (2 * 80 ** 2))
    + 5 * Math.exp(-(((x + 215) ** 2) + ((z - 60) ** 2)) / (2 * 70 ** 2));
  const r = Math.hypot(x, z);
  const shore = r > 238 ? -(r - 238) * 0.09 : 0;
  return (volcano + hills) * bowl + shore;
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// A building facade: warm plaster, a grid of windows, some already lit
// for the evening, shutters and a shopfront stripe at street level.
function facadeTexture(base, trim, floors, cols) {
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(0,0,0,${rand() * 0.05})`;
      g.fillRect(rand() * w, rand() * h, 3, 3);
    }
    const cw = w / cols, ch = (h * 0.86) / floors;
    for (let f = 0; f < floors; f++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cw + cw * 0.24, y = f * ch + ch * 0.2;
        const lit = rand() < 0.42;
        g.fillStyle = trim;
        g.fillRect(x - 3, y - 3, cw * 0.52 + 6, ch * 0.58 + 6);
        g.fillStyle = lit ? pick(['#ffd98a', '#ffca6a', '#ffe9b0']) : pick(['#33506e', '#2b435f', '#46617e']);
        g.fillRect(x, y, cw * 0.52, ch * 0.58);
        g.fillStyle = 'rgba(255,255,255,.35)';
        g.fillRect(x, y, cw * 0.52, 3);
      }
    }
    g.fillStyle = trim; g.fillRect(0, h * 0.9, w, h * 0.1);
  });
}

const asphaltTex = () => canvasTexture(128, 128, (g, w, h) => {
  g.fillStyle = '#3d3f46'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1600; i++) {
    g.fillStyle = `rgba(${140 + rand() * 80},${140 + rand() * 80},${150 + rand() * 80},${rand() * 0.16})`;
    g.fillRect(rand() * w, rand() * h, 2, 2);
  }
});

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
const std = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.02, ...opts });

export function buildWorld(scene) {
  const world = new THREE.Group();
  scene.add(world);
  const colliders = [];   // {x,z,r} circles the player and car cannot enter
  const animated = [];    // functions of elapsed seconds

  // ---- sky, sun, fog -------------------------------------------------
  scene.fog = new THREE.Fog(0xf2b183, 260, 1150);
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1400, 24, 14),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { sunDir: { value: new THREE.Vector3(-0.82, 0.16, 0.34).normalize() } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `varying vec3 vDir; uniform vec3 sunDir;
        void main(){
          float h = clamp(vDir.y, -0.08, 1.0);
          vec3 horizon = vec3(1.0, 0.62, 0.36);
          vec3 mid = vec3(0.98, 0.72, 0.55);
          vec3 zenith = vec3(0.30, 0.45, 0.72);
          vec3 col = mix(horizon, mid, smoothstep(0.0, 0.18, h));
          col = mix(col, zenith, smoothstep(0.14, 0.62, h));
          float s = max(dot(normalize(vDir), sunDir), 0.0);
          col += vec3(1.0, 0.55, 0.22) * pow(s, 90.0) * 1.15;
          col += vec3(1.0, 0.72, 0.4) * pow(s, 7.0) * 0.34;
          gl_FragColor = vec4(col, 1.0);
        }`,
    }),
  );
  world.add(sky);

  const hemi = new THREE.HemisphereLight(0xffd9b0, 0x5a6a72, 1.05);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffa95e, 2.6);
  sun.position.set(-330, 120, 140);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -190; sun.shadow.camera.right = 190;
  sun.shadow.camera.top = 190; sun.shadow.camera.bottom = -190;
  sun.shadow.camera.near = 40; sun.shadow.camera.far = 900;
  sun.shadow.bias = -0.0006;
  scene.add(sun); scene.add(sun.target);
  const fill = new THREE.DirectionalLight(0x8fb6e8, 0.35);
  fill.position.set(240, 200, -180);
  scene.add(fill);

  // Clouds: flattened pink-lit puffs drifting slowly east.
  const cloudMat = std(0xfff1e2, { roughness: 1, emissive: 0xcf7a52, emissiveIntensity: 0.24 });
  const clouds = new THREE.Group();
  for (let i = 0; i < 26; i++) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(rand() * 4);
    for (let p = 0; p < puffs; p++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(9 + rand() * 15, 10, 8), cloudMat);
      s.position.set(p * 13 - puffs * 6, rand() * 4, rand() * 9 - 4);
      s.scale.y = 0.36;
      cloud.add(s);
    }
    cloud.position.set(rand() * 1300 - 650, 165 + rand() * 90, rand() * 1100 - 550);
    clouds.add(cloud);
  }
  world.add(clouds);
  animated.push((t) => { clouds.position.x = (t * 1.6) % 180; });

  // ---- ocean ----------------------------------------------------------
  const oceanTex = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#1d6f83'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      g.strokeStyle = `rgba(190,235,240,${0.05 + rand() * 0.16})`;
      g.lineWidth = 1 + rand() * 2;
      const y = rand() * h, x = rand() * w, len = 14 + rand() * 46;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y + rand() * 3 - 1.5); g.stroke();
    }
  });
  oceanTex.wrapS = oceanTex.wrapT = THREE.RepeatWrapping;
  oceanTex.repeat.set(46, 46);
  const ocean = new THREE.Mesh(
    new THREE.PlaneGeometry(2600, 2600),
    new THREE.MeshPhongMaterial({ map: oceanTex, color: 0x9fd4dd, shininess: 190, specular: 0xffc98a, transparent: true, opacity: 0.96 }),
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -1.15;
  world.add(ocean);
  animated.push((t) => { oceanTex.offset.set(t * 0.004, t * 0.0026); });
  // Sun glitter path on the water, west of the island.
  const glitter = new THREE.Mesh(
    new THREE.PlaneGeometry(560, 130),
    new THREE.MeshBasicMaterial({ color: 0xffb066, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  glitter.rotation.x = -Math.PI / 2; glitter.rotation.z = -0.4;
  glitter.position.set(-470, -1.0, 190);
  world.add(glitter);

  // ---- terrain --------------------------------------------------------
  const groundGeo = new THREE.PlaneGeometry(560, 560, 150, 150);
  groundGeo.rotateX(-Math.PI / 2);
  const pos = groundGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cSand = new THREE.Color(0xe8cf9e), cGrass = new THREE.Color(0x6fae5a),
    cGrassDry = new THREE.Color(0x9ab464), cCity = new THREE.Color(0xb8a88e),
    cRock = new THREE.Color(0x7a6a5e), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    const r = Math.hypot(x, z);
    if (h > 20) c.copy(cRock).lerp(cGrass, Math.max(0, 1 - (h - 20) / 26));
    else if (r > 222 || h < 0.4 && r > 205) c.copy(cSand);
    else if (Math.abs(x + 10) < 168 && Math.abs(z) < 178) c.copy(cCity);
    else c.copy(cGrass).lerp(cGrassDry, 0.5 + 0.5 * Math.sin(x * 0.05 + z * 0.037));
    const jitter = 0.96 + rand() * 0.08;
    colors[i * 3] = c.r * jitter; colors[i * 3 + 1] = c.g * jitter; colors[i * 3 + 2] = c.b * jitter;
  }
  groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  groundGeo.computeVertexNormals();
  const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  ground.receiveShadow = true;
  world.add(ground);

  // ---- roads, pavements, crossings ------------------------------------
  const roadTex = asphaltTex();
  roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.94 });
  const paveMat = std(0xcdbb9c, { roughness: 1 });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf7e3ae });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf4f1e6 });

  function roadStrip(x, z, len, vertical) {
    const pave = new THREE.Mesh(new THREE.PlaneGeometry(vertical ? ROAD_W + 5 : len, vertical ? len : ROAD_W + 5), paveMat);
    pave.rotation.x = -Math.PI / 2; pave.position.set(x, 0.03, z); pave.receiveShadow = true;
    world.add(pave);
    const tex = roadTex.clone();
    tex.needsUpdate = true;
    tex.repeat.set(vertical ? 1.6 : len / 9, vertical ? len / 9 : 1.6);
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(vertical ? ROAD_W : len, vertical ? len : ROAD_W),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.94 }),
    );
    road.rotation.x = -Math.PI / 2; road.position.set(x, 0.07, z); road.receiveShadow = true;
    world.add(road);
    // dashed centre line
    const dashGeo = new THREE.PlaneGeometry(vertical ? 0.42 : 3.4, vertical ? 3.4 : 0.42);
    for (let d = -len / 2 + 4; d < len / 2 - 3; d += 8) {
      const dash = new THREE.Mesh(dashGeo, lineMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(vertical ? x : x + d, 0.1, vertical ? z + d : z);
      world.add(dash);
    }
  }
  for (const x of ROADS_X) roadStrip(x, 0, 330, true);
  for (const z of ROADS_Z) roadStrip(-15, z, 330, false);
  // Coast road east to the beach and ferris wheel, and the lighthouse lane.
  roadStrip(128, -34, 150, false);
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(11, 150), roadMat);
  lane.rotation.x = -Math.PI / 2; lane.rotation.z = Math.PI / 4;
  lane.position.set(106, 0.06, 152); lane.receiveShadow = true;
  world.add(lane);
  // Zebra crossings at the busiest junctions.
  for (const [jx, jz] of [[0, 0], [0, 60], [60, 0], [-60, 60], [60, 60]]) {
    for (let s = -2; s <= 2; s++) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(1.1, ROAD_W - 2), whiteMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(jx + s * 2.4, 0.11, jz + ROAD_W / 2 + 2.6);
      world.add(stripe);
    }
  }

  // ---- buildings --------------------------------------------------------
  const palettes = [
    ['#e8d8b8', '#9a6a44'], ['#dfb49a', '#7c4a3a'], ['#cfe0d8', '#4f7268'],
    ['#e9e2d0', '#8a7a52'], ['#d9c6e2', '#6a5680'], ['#f0d9a8', '#a8763e'],
    ['#c8d8e8', '#546a84'], ['#eac9c0', '#96604f'],
  ];
  const roofMat = std(0x8a5a44, { roughness: 1 });
  const roofMat2 = std(0x6e6a72, { roughness: 1 });
  function building(x, z, w, d, h, shop = false) {
    const [base, trim] = pick(palettes);
    const floors = Math.max(2, Math.round(h / 3.4));
    const cols = Math.max(3, Math.round(w / 3.6));
    const facade = new THREE.MeshStandardMaterial({ map: facadeTexture(base, trim, floors, cols), roughness: 0.9 });
    const side = new THREE.MeshStandardMaterial({ map: facadeTexture(base, trim, floors, Math.max(3, Math.round(d / 3.6))), roughness: 0.9 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, roofMat2, roofMat2, facade, facade]);
    b.position.set(x, h / 2, z);
    b.castShadow = true; b.receiveShadow = true;
    world.add(b);
    // parapet, roof clutter, water tank
    const parapet = box(w + 0.5, 0.7, d + 0.5, std(new THREE.Color(trim).getHex()), x, h + 0.3, z);
    world.add(parapet);
    if (rand() < 0.75) world.add(box(2.4, 1.4, 2.4, std(0xb9bcc2), x + (rand() - 0.5) * w * 0.5, h + 1.2, z + (rand() - 0.5) * d * 0.5));
    if (rand() < 0.4) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 2.6, 10), std(0x9a6a4a));
      tank.position.set(x - w * 0.28, h + 1.9, z - d * 0.26);
      tank.castShadow = true;
      world.add(tank);
    }
    if (shop) {
      // striped awning and a bright sign board facing the street
      const awnTex = canvasTexture(128, 32, (g, gw, gh) => {
        for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f4ead2' : pick(['#d95f43', '#2e8b7a', '#e0a33e', '#4a6fa5']); g.fillRect(i * gw / 8, 0, gw / 8, gh); }
      });
      const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.18, 3.2),
        new THREE.MeshStandardMaterial({ map: awnTex, roughness: 0.9 }));
      awning.position.set(x, 3.4, z + d / 2 + 1.5);
      awning.rotation.x = 0.32; awning.castShadow = true;
      world.add(awning);
      const sign = box(w * 0.7, 1.15, 0.24, std(pick([0xd95f43, 0x2e8b7a, 0xe0a33e, 0x7a4a8b]), { emissive: 0x442200, emissiveIntensity: 0.35 }),
        x, 4.6, z + d / 2 + 0.15);
      world.add(sign);
    }
    colliders.push({ x, z, r: Math.max(w, d) * 0.62 });
    return b;
  }

  const blockCentersX = [-90, -30, 30, 92];
  const blockCentersZ = [-90, -30, 30, 90];
  for (const bx of blockCentersX) {
    for (const bz of blockCentersZ) {
      if (bx === 30 && bz === 30) continue;    // market square
      if (bx === -30 && bz === 90) continue;   // old town park
      if (bx === -30 && bz === -90) continue;  // clock tower plaza
      const towerBlock = (bx === -90 && bz === -30) || (bx === 30 && bz === -90) || (bx === -90 && bz === 30);
      if (towerBlock) {
        building(bx, bz, 26, 26, 44 + rand() * 30);
        building(bx + 17, bz + 16, 13, 13, 9 + rand() * 6, true);
      } else {
        building(bx - 11, bz - 11, 19, 19, 11 + rand() * 17, rand() < 0.6);
        building(bx + 12, bz - 10, 16, 20, 9 + rand() * 13, rand() < 0.5);
        building(bx - 10, bz + 12, 20, 16, 8 + rand() * 10, true);
        if (rand() < 0.8) building(bx + 12, bz + 12, 15, 15, 12 + rand() * 16);
      }
    }
  }
  // South harbour warehouses and north-edge houses.
  for (let i = 0; i < 5; i++) building(-130 + i * 34, 158, 24, 17, 9 + rand() * 4, false);
  for (let i = 0; i < 6; i++) building(-140 + i * 42, -158, 17, 15, 7 + rand() * 6, rand() < 0.4);

  // ---- trees and palms --------------------------------------------------
  const trunkMat = std(0x7a5a3e, { roughness: 1 });
  const leafMats = [std(0x4e8f4a, { roughness: 1 }), std(0x5da354, { roughness: 1 }), std(0x3f7d46, { roughness: 1 })];
  function tree(x, z, s = 1) {
    const y = heightAt(x, z);
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * s, 0.5 * s, 3.4 * s, 7), trunkMat);
    trunk.position.y = 1.7 * s; trunk.castShadow = true;
    g.add(trunk);
    for (let i = 0; i < 3; i++) {
      const blob = new THREE.Mesh(new THREE.IcosahedronGeometry((2.5 - i * 0.55) * s, 1), pick(leafMats));
      blob.position.set((rand() - 0.5) * 1.6 * s, (4.1 + i * 1.35) * s, (rand() - 0.5) * 1.6 * s);
      blob.castShadow = true;
      g.add(blob);
    }
    g.position.set(x, y, z);
    g.rotation.y = rand() * Math.PI * 2;
    world.add(g);
    colliders.push({ x, z, r: 0.9 * s });
  }
  const frondMat = std(0x3e9a5c, { roughness: 1, side: THREE.DoubleSide });
  function palm(x, z, s = 1) {
    const y = heightAt(x, z);
    const g = new THREE.Group();
    const lean = (rand() - 0.5) * 0.24;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26 * s, 0.44 * s, 7.5 * s, 7), std(0x9a7a56, { roughness: 1 }));
    trunk.position.y = 3.75 * s; trunk.rotation.z = lean; trunk.castShadow = true;
    g.add(trunk);
    const topX = -Math.sin(lean) * 7.5 * s;
    for (let i = 0; i < 8; i++) {
      const pivot = new THREE.Group();
      pivot.position.set(topX, 7.55 * s, 0);
      pivot.rotation.y = (i / 8) * Math.PI * 2 + rand() * 0.3;
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.62 * s, 5.0 * s, 5), frondMat);
      frond.position.set(2.15 * s, 0.55 * s, 0);
      frond.rotation.z = -Math.PI / 2 + 0.42;
      frond.scale.z = 0.14;
      frond.castShadow = true;
      pivot.add(frond);
      g.add(pivot);
    }
    for (let i = 0; i < 3; i++) {
      const nut = new THREE.Mesh(new THREE.SphereGeometry(0.34 * s, 8, 6), std(0x6e4f2a));
      nut.position.set(topX + (rand() - 0.5), 7.35 * s, (rand() - 0.5));
      g.add(nut);
    }
    g.position.set(x, y, z);
    world.add(g);
    colliders.push({ x, z, r: 0.8 });
  }
  // street trees along pavements, palms on the beach and coast road
  for (const x of ROADS_X) for (let z = -150; z <= 150; z += 30) if (rand() < 0.72) tree(x + ROAD_W / 2 + 3.4, z + rand() * 8, 0.85 + rand() * 0.4);
  for (const z of ROADS_Z) for (let x = -150; x <= 105; x += 34) if (rand() < 0.55) tree(x + rand() * 8, z - ROAD_W / 2 - 3.4, 0.8 + rand() * 0.45);
  for (let i = 0; i < 46; i++) {
    const a = rand() * Math.PI * 2, r = 205 + rand() * 30;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (x < 120 && Math.abs(z) < 185) continue;
    palm(x, z, 0.9 + rand() * 0.5);
  }
  for (let i = 0; i < 60; i++) {
    const x = rand() * 470 - 235, z = rand() * 470 - 235;
    if (Math.abs(x + 10) < 172 && Math.abs(z) < 182) continue;
    if (Math.hypot(x, z) > 242) continue;
    tree(x, z, 0.9 + rand() * 0.9);
  }

  // ---- street lamps ------------------------------------------------------
  const lampPole = std(0x3c4652, { metalness: 0.5, roughness: 0.5 });
  const lampGlow = std(0xffd9a0, { emissive: 0xffb35e, emissiveIntensity: 2.2 });
  function lamp(x, z) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 6.4, 6), lampPole);
    pole.position.set(x, 3.2, z); pole.castShadow = true;
    world.add(pole);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), lampGlow);
    head.position.set(x, 6.55, z);
    world.add(head);
  }
  for (const x of ROADS_X) for (let z = -140; z <= 140; z += 40) lamp(x - ROAD_W / 2 - 1.6, z);
  for (const z of ROADS_Z) for (let x = -140; x <= 100; x += 40) lamp(x, z + ROAD_W / 2 + 1.6);

  // ---- Pasar Senja market (30,30) ---------------------------------------
  const stallColors = [0xd95f43, 0x2e8b7a, 0xe0a33e, 0x7a4a8b, 0x4a6fa5, 0xc94f7c];
  function stall(x, z, rotY) {
    const g = new THREE.Group();
    const counter = box(4.6, 1.15, 2.2, std(0x9a6f46, { roughness: 1 }), 0, 0.58, 0);
    g.add(counter);
    for (const [px, pz] of [[-2.1, -1], [2.1, -1], [-2.1, 1], [2.1, 1]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.1, 6), trunkMat);
      post.position.set(px, 1.55, pz);
      g.add(post);
    }
    const canopyTex = canvasTexture(128, 64, (ctx, w, h) => {
      const col = '#' + pick(stallColors).toString(16).padStart(6, '0');
      for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#f6ecd6' : col; ctx.fillRect(i * w / 8, 0, w / 8, h); }
    });
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(3.6, 1.5, 4),
      new THREE.MeshStandardMaterial({ map: canopyTex, roughness: 0.95 }));
    canopy.position.y = 3.85; canopy.rotation.y = Math.PI / 4; canopy.scale.z = 0.62;
    canopy.castShadow = true;
    g.add(canopy);
    // crates of fruit and cloth bolts on the counter
    for (let i = 0; i < 4; i++) {
      const crate = box(0.95, 0.5, 0.95, std(pick([0xe07b39, 0xd94f4f, 0x7ab648, 0xe8c84a, 0x9a5fc0])), -1.7 + i * 1.12, 1.42, (rand() - 0.5) * 0.8);
      g.add(crate);
    }
    g.position.set(x, 0, z); g.rotation.y = rotY;
    world.add(g);
    colliders.push({ x, z, r: 2.9 });
  }
  for (let i = 0; i < 4; i++) { stall(14 + i * 10.5, 16, 0); stall(14 + i * 10.5, 45, Math.PI); }
  for (let i = 0; i < 3; i++) { stall(13, 24 + i * 9, Math.PI / 2); stall(48, 24 + i * 9, -Math.PI / 2); }
  // bunting over the market square
  const buntMats = stallColors.map((c) => std(c, { side: THREE.DoubleSide }));
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 16; i++) {
      const t = i / 15;
      const flag = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.15, 3), buntMats[i % buntMats.length]);
      flag.position.set(12 + t * 38, 6.4 - Math.sin(t * Math.PI) * 1.1, 20 + row * 11);
      flag.rotation.x = Math.PI;
      world.add(flag);
    }
  }

  // ---- old town park (-30,90) -------------------------------------------
  const pond = new THREE.Mesh(new THREE.CircleGeometry(11, 26),
    new THREE.MeshPhongMaterial({ color: 0x3f8fa8, shininess: 220, specular: 0xffc98a }));
  pond.rotation.x = -Math.PI / 2; pond.position.set(-30, 0.09, 90);
  world.add(pond);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    tree(-30 + Math.cos(a) * (16 + rand() * 7), 90 + Math.sin(a) * (16 + rand() * 7), 1.05 + rand() * 0.5);
  }
  for (let i = 0; i < 6; i++) {
    const bench = box(2.6, 0.16, 0.8, std(0x8a5f3a), -30 + Math.cos(i * 1.05) * 13.4, 0.62, 90 + Math.sin(i * 1.05) * 13.4);
    bench.rotation.y = -i * 1.05;
    world.add(bench);
  }

  // ---- clock tower plaza (-30,-92) --------------------------------------
  {
    const g = new THREE.Group();
    const shaft = box(8, 34, 8, std(0xe6d3ac, { roughness: 0.95 }), 0, 17, 0);
    g.add(shaft);
    const clockTex = canvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#f7efda'; ctx.beginPath(); ctx.arc(128, 128, 118, 0, 7); ctx.fill();
      ctx.strokeStyle = '#7a4a2e'; ctx.lineWidth = 10; ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2;
        ctx.fillStyle = '#4a3220';
        ctx.fillRect(128 + Math.cos(a) * 96 - 4, 128 + Math.sin(a) * 96 - 4, 8, 8);
      }
      ctx.strokeStyle = '#33241a'; ctx.lineCap = 'round';
      ctx.lineWidth = 13; ctx.beginPath(); ctx.moveTo(128, 128);
      ctx.lineTo(128 + Math.cos(-0.42) * 58, 128 + Math.sin(-0.42) * 58); ctx.stroke();
      ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(128, 128);
      ctx.lineTo(128 + Math.cos(1.92) * 88, 128 + Math.sin(1.92) * 88); ctx.stroke();
    });
    for (let s = 0; s < 4; s++) {
      const face = new THREE.Mesh(new THREE.CircleGeometry(3.1, 28),
        new THREE.MeshStandardMaterial({ map: clockTex, emissive: 0xffe2b0, emissiveIntensity: 0.32, emissiveMap: clockTex }));
      const a = s * Math.PI / 2;
      face.position.set(Math.sin(a) * 4.06, 29.5, Math.cos(a) * 4.06);
      face.rotation.y = a;
      g.add(face);
    }
    const spire = new THREE.Mesh(new THREE.ConeGeometry(6.4, 10, 4), std(0x9a4a38, { roughness: 0.9 }));
    spire.position.y = 39.4; spire.rotation.y = Math.PI / 4; spire.castShadow = true;
    g.add(spire);
    const arch = box(4.4, 6.5, 0.6, std(0x5a4030), 0, 3.25, 4.05);
    g.add(arch);
    g.position.set(-30, 0, -92);
    world.add(g);
    colliders.push({ x: -30, z: -92, r: 6.4 });
    for (let i = 0; i < 6; i++) palm(-30 + Math.cos(i * 1.05) * 15, -92 + Math.sin(i * 1.05) * 15, 1);
  }

  // ---- ferris wheel (178,-34) --------------------------------------------
  {
    const g = new THREE.Group();
    const steel = std(0xe8e2d4, { metalness: 0.55, roughness: 0.4 });
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 34, 8), steel);
      leg.position.set(sx * 8.5, 15, 0); leg.rotation.z = sx * 0.5; leg.castShadow = true;
      g.add(leg);
    }
    const wheel = new THREE.Group();
    wheel.position.y = 30;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(24, 0.42, 8, 56), std(0xff8c5a, { emissive: 0x903c14, emissiveIntensity: 0.55, metalness: 0.3, roughness: 0.45 }));
    rim.castShadow = true;
    wheel.add(rim);
    const rim2 = rim.clone(); rim2.scale.setScalar(0.72);
    wheel.add(rim2);
    const cabins = [];
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 24, 5), steel);
      spoke.position.set(Math.cos(a) * 12, Math.sin(a) * 12, 0);
      spoke.rotation.z = a + Math.PI / 2;
      wheel.add(spoke);
      const cabin = new THREE.Group();
      const body = box(3.4, 3, 3.2, std(pick(stallColors), { roughness: 0.6 }), 0, -2.4, 0);
      const roofC = new THREE.Mesh(new THREE.ConeGeometry(2.7, 1.3, 4), std(0xf4ead2));
      roofC.position.y = -0.35; roofC.rotation.y = Math.PI / 4;
      cabin.add(body, roofC);
      cabin.position.set(Math.cos(a) * 24, Math.sin(a) * 24, 0);
      wheel.add(cabin);
      cabins.push(cabin);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), lampGlow);
      bulb.position.set(Math.cos(a + 0.22) * 24, Math.sin(a + 0.22) * 24, 0.5);
      wheel.add(bulb);
    }
    g.add(wheel);
    const booth = box(7, 4.2, 5, std(0xf0d9a8), 0, 2.1, 9);
    g.add(booth);
    g.position.set(178, heightAt(178, -34), -34);
    g.rotation.y = -0.5;
    world.add(g);
    colliders.push({ x: 178, z: -34, r: 9 });
    animated.push((t) => {
      wheel.rotation.z = t * 0.055;
      for (const cabin of cabins) cabin.rotation.z = -t * 0.055;
    });
  }

  // ---- lighthouse point (152,158) ----------------------------------------
  {
    const g = new THREE.Group();
    const stripeTex = canvasTexture(128, 256, (ctx, w, h) => {
      for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#f4ead2' : '#c94f43'; ctx.fillRect(0, i * h / 6, w, h / 6); }
    });
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 5.2, 30, 18),
      new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.85 }));
    tower.position.y = 15; tower.castShadow = true;
    g.add(tower);
    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.8, 18), std(0x3c4652, { metalness: 0.5, roughness: 0.5 }));
    gallery.position.y = 30.4;
    g.add(gallery);
    const lampRoom = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 3.6, 12),
      std(0xffe6b0, { emissive: 0xffc46a, emissiveIntensity: 2.6, transparent: true, opacity: 0.92 }));
    lampRoom.position.y = 32.6;
    g.add(lampRoom);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(3.6, 3.4, 12), std(0x8a3a30));
    cap.position.y = 36; cap.castShadow = true;
    g.add(cap);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(9, 120, 18, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffe0a8, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.rotation.z = Math.PI / 2 - 0.06;
    beam.position.set(-58, 32.6, 0);
    const beamPivot = new THREE.Group();
    beamPivot.add(beam);
    g.add(beamPivot);
    const cottage = box(11, 5.5, 8, std(0xf0e2c8), 11, 2.75, 4);
    const cottageRoof = new THREE.Mesh(new THREE.ConeGeometry(8.4, 3.6, 4), std(0x9a4a38));
    cottageRoof.position.set(11, 7.3, 4); cottageRoof.rotation.y = Math.PI / 4; cottageRoof.scale.z = 0.72;
    cottageRoof.castShadow = true;
    g.add(cottage, cottageRoof);
    g.position.set(152, heightAt(152, 158), 158);
    world.add(g);
    colliders.push({ x: 152, z: 158, r: 6.2 }, { x: 163, z: 162, r: 7 });
    animated.push((t) => { beamPivot.rotation.y = t * 0.32; });
    for (let i = 0; i < 7; i++) palm(132 + rand() * 34, 138 + rand() * 30, 0.9 + rand() * 0.4);
  }

  // ---- harbour pier, boats and cranes (south) -----------------------------
  {
    const plankMat = std(0x8a6a48, { roughness: 1 });
    const pier = box(9, 1, 74, plankMat, -60, 0.7, 196);
    world.add(pier);
    for (let i = 0; i < 9; i++) {
      for (const sx of [-4, 4]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 3.4, 6), trunkMat);
        post.position.set(-60 + sx, -0.4, 164 + i * 8.4);
        world.add(post);
      }
      lamp(-64.6, 166 + i * 8.4);
    }
    const boats = [];
    for (let i = 0; i < 7; i++) {
      const boat = new THREE.Group();
      const hull = box(3.2, 1.5, 9, std(pick([0xc94f43, 0x2e7a8b, 0xe0a33e, 0x4a6fa5, 0xf0ead8]), { roughness: 0.6 }), 0, 0.4, 0);
      const bow = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3.4, 4), hull.material);
      bow.rotation.x = Math.PI / 2; bow.rotation.y = Math.PI / 4; bow.scale.y = 1; bow.position.set(0, 0.4, 6);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 8.5, 6), trunkMat);
      mast.position.y = 4.6;
      const sail = new THREE.Mesh(new THREE.ConeGeometry(2.1, 6.8, 3), std(0xf7efda, { side: THREE.DoubleSide }));
      sail.position.set(0, 4.4, -0.7); sail.scale.z = 0.14;
      boat.add(hull, bow, mast, sail);
      const side = i % 2 ? 1 : -1;
      boat.position.set(-60 + side * (11 + rand() * 9), -0.75, 172 + i * 9.5);
      boat.rotation.y = side * 0.16 + (rand() - 0.5) * 0.3;
      world.add(boat);
      boats.push({ boat, phase: rand() * 7 });
    }
    animated.push((t) => {
      for (const { boat, phase } of boats) {
        boat.position.y = -0.75 + Math.sin(t * 0.9 + phase) * 0.22;
        boat.rotation.z = Math.sin(t * 0.7 + phase) * 0.045;
      }
    });
    for (const cx of [-108, 8]) {
      const crane = new THREE.Group();
      const steel = std(0xd97b3f, { metalness: 0.45, roughness: 0.5 });
      for (const [px, pz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) {
        const leg = box(0.9, 24, 0.9, steel, px, 12, pz);
        crane.add(leg);
      }
      crane.add(box(11, 1.4, 11, steel, 0, 24.5, 0));
      const jib = box(34, 1.1, 1.4, steel, 9, 27.5, 0);
      crane.add(jib);
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 15, 4), std(0x333333));
      cable.position.set(22, 19.5, 0);
      crane.add(cable);
      crane.add(box(6, 2.6, 2.6, std(pick([0x2e7a8b, 0xc94f43, 0x4a7a4f])), 22, 10.6, 0));
      crane.position.set(cx, 0, 172);
      world.add(crane);
      colliders.push({ x: cx, z: 172, r: 7 });
    }
    // stacked shipping containers
    for (let i = 0; i < 14; i++) {
      const x = -140 + (i % 7) * 15, z = 178 + Math.floor(i / 7) * 8;
      world.add(box(12, 3, 3.4, std(pick([0x2e7a8b, 0xc94f43, 0xe0a33e, 0x4a7a4f, 0x7a4a8b]), { roughness: 0.7 }), x, 1.5 + (i % 3 === 0 ? 3 : 0), z));
      colliders.push({ x, z, r: 6.5 });
    }
  }

  // ---- volcano, viewpoint and beach dressing ------------------------------
  {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(105, 74, 28), std(0x6e5a52, { roughness: 1, flatShading: true }));
    cone.position.set(-228, 30, -228);
    cone.castShadow = true;
    world.add(cone);
    const capSnow = new THREE.Mesh(new THREE.ConeGeometry(26, 19, 28), std(0xf4e9dc, { roughness: 0.9, flatShading: true }));
    capSnow.position.set(-228, 57.5, -228);
    world.add(capSnow);
    const smokeMat = std(0xf2e4d8, { transparent: true, opacity: 0.55, roughness: 1 });
    const smokes = [];
    for (let i = 0; i < 7; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(5 + i * 1.7, 10, 8), smokeMat);
      puff.position.set(-228 + i * 4.5, 70 + i * 6, -228 - i * 2);
      puff.scale.y = 0.62;
      world.add(puff);
      smokes.push(puff);
    }
    animated.push((t) => {
      smokes.forEach((puff, i) => {
        puff.position.x = -228 + i * 4.5 + Math.sin(t * 0.22 + i) * 3.2;
        puff.material.opacity = 0.5 - i * 0.045;
      });
    });
    // viewpoint deck on the shoulder, looking over the city
    const deck = box(16, 1, 12, std(0x9a6f46, { roughness: 1 }), -168, heightAt(-168, -150) + 0.6, -150);
    world.add(deck);
    for (let i = 0; i < 5; i++) lamp(-174 + i * 3.4, -144.6);
  }
  // beach umbrellas and towels on Palm Beach
  for (let i = 0; i < 12; i++) {
    const x = 188 + rand() * 34, z = 34 + rand() * 66;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.4, 5), std(0xf0ead8));
    pole.position.set(x, heightAt(x, z) + 1.7, z);
    pole.rotation.z = 0.16;
    world.add(pole);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1, 9), std(pick(stallColors), { roughness: 0.9 }));
    shade.position.set(x - 0.5, heightAt(x, z) + 3.5, z);
    shade.castShadow = true;
    world.add(shade);
    const towel = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3), std(pick(stallColors)));
    towel.rotation.x = -Math.PI / 2; towel.rotation.z = rand() * 3;
    towel.position.set(x + 1.8, heightAt(x, z) + 0.08, z + 1);
    world.add(towel);
  }
  // birds circling the harbour
  const birds = new THREE.Group();
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x2e3444, side: THREE.DoubleSide });
  for (let i = 0; i < 14; i++) {
    const bird = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.2, 3), birdMat);
    bird.scale.z = 0.18;
    birds.add(bird);
  }
  world.add(birds);
  animated.push((t) => {
    birds.children.forEach((bird, i) => {
      const a = t * 0.11 + i * 0.45;
      const r = 60 + (i % 5) * 13;
      bird.position.set(-40 + Math.cos(a) * r, 52 + Math.sin(t * 0.7 + i) * 4 + (i % 4) * 3, 150 + Math.sin(a) * r);
      bird.rotation.set(Math.PI / 2, 0, -a);
      bird.scale.x = 1 + Math.sin(t * 9 + i * 2) * 0.35;
    });
  });

  return { colliders, animated, sun };
}
