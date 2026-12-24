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

// A building facade with plaster grain, weather streaks, framed windows
// with curtains and sky reflections, some already lit for the evening.
// Returns the colour map plus an emissive map so lit windows truly glow.
function facadeTexture(base, trim, floors, cols) {
  const litWindows = [];
  const map = canvasTexture(384, 384, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, base); grad.addColorStop(1, shade(base, -26));
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    // plaster grain and sun-bleached patches
    for (let i = 0; i < 5200; i++) {
      g.fillStyle = rand() < 0.5 ? `rgba(60,40,24,${rand() * 0.09})` : `rgba(255,246,228,${rand() * 0.1})`;
      g.fillRect(rand() * w, rand() * h, 2.2, 2.2);
    }
    for (let i = 0; i < 26; i++) { // rain streaks running down the wall
      const x = rand() * w;
      const sg = g.createLinearGradient(0, 0, 0, h);
      sg.addColorStop(0, 'rgba(70,52,36,.14)'); sg.addColorStop(1, 'rgba(70,52,36,0)');
      g.fillStyle = sg; g.fillRect(x, rand() * h * 0.4, 2 + rand() * 5, h * (0.3 + rand() * 0.6));
    }
    const cw = w / cols, ch = (h * 0.88) / floors;
    for (let f = 0; f < floors; f++) {
      // floor slab shadow line
      g.fillStyle = 'rgba(60,40,24,.28)'; g.fillRect(0, (f + 1) * ch - 2, w, 3);
      g.fillStyle = 'rgba(255,246,228,.35)'; g.fillRect(0, (f + 1) * ch + 1, w, 2);
      for (let c = 0; c < cols; c++) {
        const ww = cw * 0.5, wh = ch * 0.6;
        const x = c * cw + (cw - ww) / 2, y = f * ch + ch * 0.18;
        const lit = rand() < 0.46;
        // recessed reveal: dark top edge, pale sill
        g.fillStyle = 'rgba(40,26,16,.55)'; g.fillRect(x - 4, y - 5, ww + 8, wh + 9);
        g.fillStyle = trim; g.fillRect(x - 3, y - 3, ww + 6, wh + 6);
        if (lit) {
          const lg = g.createLinearGradient(x, y, x, y + wh);
          lg.addColorStop(0, '#ffe9b0'); lg.addColorStop(1, pick(['#ffb45e', '#ffca6a', '#ffd98a']));
          g.fillStyle = lg; g.fillRect(x, y, ww, wh);
          litWindows.push([x, y, ww, wh]);
          // curtain edge and a hint of someone home
          g.fillStyle = 'rgba(160,84,44,.5)';
          g.fillRect(x, y, ww * (0.16 + rand() * 0.2), wh);
          if (rand() < 0.4) { g.fillStyle = 'rgba(90,48,28,.55)'; g.beginPath(); g.arc(x + ww * 0.62, y + wh * 0.72, ww * 0.16, 0, 7); g.fill(); }
        } else {
          // dusk glass: sky gradient with a diagonal sun glint
          const gg = g.createLinearGradient(x, y, x + ww, y + wh);
          gg.addColorStop(0, '#7d9cbd'); gg.addColorStop(0.45, '#3c5a7c'); gg.addColorStop(1, '#24384f');
          g.fillStyle = gg; g.fillRect(x, y, ww, wh);
          g.fillStyle = 'rgba(255,190,120,.4)';
          g.beginPath(); g.moveTo(x + ww * 0.1, y + wh); g.lineTo(x + ww * 0.55, y); g.lineTo(x + ww * 0.8, y); g.lineTo(x + ww * 0.35, y + wh); g.fill();
        }
        // mullions
        g.fillStyle = 'rgba(30,22,16,.8)';
        g.fillRect(x + ww / 2 - 1.5, y, 3, wh);
        g.fillRect(x, y + wh * 0.42, ww, 2.5);
        // sill with shadow beneath
        g.fillStyle = '#f2e6ce'; g.fillRect(x - 5, y + wh + 3, ww + 10, 4);
        g.fillStyle = 'rgba(60,40,24,.3)'; g.fillRect(x - 5, y + wh + 7, ww + 10, 5);
        // occasional wall AC unit under the window
        if (rand() < 0.3) {
          g.fillStyle = '#c9ccd2'; g.fillRect(x + ww * 0.55, y + wh + 12, ww * 0.42, ch * 0.2);
          g.fillStyle = 'rgba(40,44,52,.6)';
          for (let s = 0; s < 3; s++) g.fillRect(x + ww * 0.58, y + wh + 15 + s * 4, ww * 0.36, 2);
        }
      }
    }
    // ground-floor band: darker stone, scuffed at street level
    g.fillStyle = shade(trim, -18); g.fillRect(0, h * 0.9, w, h * 0.1);
    for (let i = 0; i < 500; i++) {
      g.fillStyle = `rgba(30,20,12,${rand() * 0.22})`;
      g.fillRect(rand() * w, h * 0.9 + rand() * h * 0.1, 3, 2);
    }
  });
  const emissiveMap = canvasTexture(384, 384, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (const [x, y, ww, wh] of litWindows) {
      const lg = g.createLinearGradient(x, y, x, y + wh);
      lg.addColorStop(0, '#ffd98a'); lg.addColorStop(1, '#ff9a3e');
      g.fillStyle = lg; g.fillRect(x, y, ww, wh);
    }
  });
  return { map, emissiveMap };
}

// Shift a #rrggbb colour lighter or darker for painted variation.
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const cl = (v) => Math.max(0, Math.min(255, v + amt));
  return `rgb(${cl(n >> 16)},${cl((n >> 8) & 255)},${cl(n & 255)})`;
}

const asphaltTex = () => canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = '#3d4470'; g.fillRect(0, 0, w, h);
  // aggregate speckle at several scales
  for (let i = 0; i < 9000; i++) {
    const v = 90 + rand() * 130;
    g.fillStyle = `rgba(${v},${v},${v + 12},${0.08 + rand() * 0.22})`;
    g.fillRect(rand() * w, rand() * h, 1.6, 1.6);
  }
  // tar patches and repaired seams
  for (let i = 0; i < 7; i++) {
    g.fillStyle = `rgba(18,19,24,${0.25 + rand() * 0.3})`;
    g.fillRect(rand() * w, rand() * h, 30 + rand() * 70, 14 + rand() * 34);
  }
  // cracks wandering across the surface
  g.strokeStyle = 'rgba(16,17,20,.65)'; g.lineWidth = 1.4;
  for (let i = 0; i < 9; i++) {
    let x = rand() * w, y = rand() * h;
    g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < 7; s++) { x += (rand() - 0.5) * 46; y += (rand() - 0.5) * 46; g.lineTo(x, y); }
    g.stroke();
  }
  // faint tyre-polish bands
  for (const bx of [0.28, 0.72]) {
    const tg = g.createLinearGradient(w * (bx - 0.13), 0, w * (bx + 0.13), 0);
    tg.addColorStop(0, 'rgba(0,0,0,0)'); tg.addColorStop(0.5, 'rgba(0,0,0,.22)'); tg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = tg; g.fillRect(w * (bx - 0.13), 0, w * 0.26, h);
  }
});

// Paving slabs with grout lines, worn corners and dust in the joints.
const pavementTex = () => canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = '#c4b294'; g.fillRect(0, 0, w, h);
  const slab = 64;
  for (let y = 0; y < h; y += slab) {
    for (let x = 0; x < w; x += slab) {
      const tone = 0.92 + rand() * 0.16;
      g.fillStyle = `rgb(${196 * tone | 0},${178 * tone | 0},${148 * tone | 0})`;
      g.fillRect(x + 2, y + 2, slab - 4, slab - 4);
      for (let i = 0; i < 260; i++) {
        g.fillStyle = rand() < 0.5 ? `rgba(90,70,44,${rand() * 0.14})` : `rgba(255,248,230,${rand() * 0.12})`;
        g.fillRect(x + rand() * slab, y + rand() * slab, 2, 2);
      }
    }
  }
  g.strokeStyle = 'rgba(84,66,42,.75)'; g.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    g.beginPath(); g.moveTo(i * slab, 0); g.lineTo(i * slab, h); g.stroke();
    g.beginPath(); g.moveTo(0, i * slab); g.lineTo(w, i * slab); g.stroke();
  }
});

// Fine neutral detail multiplied over terrain vertex colours.
const groundDetailTex = () => canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = '#d8d2c8'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 12000; i++) {
    const v = 150 + rand() * 105;
    g.fillStyle = `rgba(${v},${v - 6},${v - 22},${0.16 + rand() * 0.3})`;
    g.fillRect(rand() * w, rand() * h, 1.8, 2.6);
  }
  for (let i = 0; i < 300; i++) { // pebbles and dry tufts
    g.fillStyle = `rgba(105,92,70,${0.25 + rand() * 0.35})`;
    g.beginPath(); g.arc(rand() * w, rand() * h, 1 + rand() * 2.6, 0, 7); g.fill();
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
  // Warm aerial haze: the far shore and volcano melt into the sunset.
  scene.fog = new THREE.Fog(0xa8dcf2, 300, 1250);
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1400, 24, 14),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { sunDir: { value: new THREE.Vector3(-0.55, 0.52, 0.34).normalize() } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `varying vec3 vDir; uniform vec3 sunDir;
        float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
        void main(){
          vec3 d = normalize(vDir);
          float h = clamp(d.y, -0.08, 1.0);
          vec3 horizon = vec3(1.02, 0.78, 0.48);
          vec3 low = vec3(0.62, 0.86, 0.98);
          vec3 mid = vec3(0.25, 0.68, 0.98);
          vec3 zenith = vec3(0.05, 0.42, 0.95);
          vec3 col = mix(horizon, low, smoothstep(0.0, 0.10, h));
          col = mix(col, mid, smoothstep(0.08, 0.34, h));
          col = mix(col, zenith, smoothstep(0.30, 0.78, h));
          float s = max(dot(d, sunDir), 0.0);
          // sun disc, tight corona and broad warm scatter
          col += vec3(1.0, 0.62, 0.30) * smoothstep(0.9993, 0.99985, s) * 3.4;
          col += vec3(1.0, 0.52, 0.20) * pow(s, 240.0) * 1.5;
          col += vec3(1.0, 0.58, 0.26) * pow(s, 22.0) * 0.55;
          col += vec3(0.98, 0.66, 0.40) * pow(s, 4.0) * 0.26;
          // thin horizontal cloud bands catching the last light
          float band = sin(d.y * 64.0 + sin(atan(d.z, d.x) * 3.0) * 1.6) * 0.5 + 0.5;
          float bandMask = smoothstep(0.03, 0.16, h) * (1.0 - smoothstep(0.30, 0.55, h));
          col = mix(col, vec3(1.0, 0.72, 0.52), band * bandMask * (0.10 + 0.22 * pow(s, 3.0)));
          // first faint stars overhead
          float star = step(0.9985, hash(floor(d * 220.0))) * smoothstep(0.45, 0.85, h);
          col += vec3(0.9, 0.94, 1.0) * star * 0.55;
          gl_FragColor = vec4(col, 1.0);
        }`,
    }),
  );
  world.add(sky);

  // Image-based light baked from the sunset sky itself, so car paint,
  // glass and wet stone pick up real sky reflections.
  {
    const pmrem = new THREE.PMREMGenerator(scene.userData.renderer || undefined);
    const envScene = new THREE.Scene();
    envScene.add(new THREE.Mesh(sky.geometry, sky.material));
    const envGround = new THREE.Mesh(
      new THREE.CircleGeometry(900, 24),
      new THREE.MeshBasicMaterial({ color: 0x8a6a52 }),
    );
    envGround.rotation.x = -Math.PI / 2; envGround.position.y = -60;
    envScene.add(envGround);
    scene.environment = pmrem.fromScene(envScene, 0.04).texture;
    pmrem.dispose();
  }

  const hemi = new THREE.HemisphereLight(0xbfe8ff, 0x5e8f4e, 1.25);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d0, 3.6);
  sun.position.set(-280, 340, 180);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -190; sun.shadow.camera.right = 190;
  sun.shadow.camera.top = 190; sun.shadow.camera.bottom = -190;
  sun.shadow.camera.near = 40; sun.shadow.camera.far = 900;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.6;
  sun.shadow.radius = 4;
  scene.add(sun); scene.add(sun.target);
  const fill = new THREE.DirectionalLight(0x8fd8ff, 0.75);
  fill.position.set(240, 200, -180);
  scene.add(fill);
  // low warm bounce off the sea from the west
  const bounce = new THREE.DirectionalLight(0xffc490, 0.5);
  bounce.position.set(-300, 26, -60);
  scene.add(bounce);

  // Clouds: soft billboard puffs painted on canvas, pink underneath and
  // gold on top, drifting slowly east — no solid geometry to look toy-like.
  const cloudTex = canvasTexture(256, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) {
      const x = w * 0.5 + (rand() - 0.5) * w * 0.72;
      const y = h * 0.58 + (rand() - 0.5) * h * 0.42;
      const r = 16 + rand() * 40;
      const rg = g.createRadialGradient(x, y - r * 0.3, 0, x, y, r);
      rg.addColorStop(0, 'rgba(255,236,220,.55)');
      rg.addColorStop(0.55, 'rgba(252,196,168,.30)');
      rg.addColorStop(1, 'rgba(240,160,140,0)');
      g.fillStyle = rg;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
  });
  const clouds = new THREE.Group();
  for (let i = 0; i < 30; i++) {
    const mat = new THREE.SpriteMaterial({
      map: cloudTex, transparent: true, depthWrite: false, fog: false,
      opacity: 0.5 + rand() * 0.4, color: pick([0xffffff, 0xffe2cc, 0xffc9ae]),
    });
    const cloud = new THREE.Sprite(mat);
    const cw = 150 + rand() * 230;
    cloud.scale.set(cw, cw * (0.3 + rand() * 0.14), 1);
    cloud.position.set(rand() * 1500 - 750, 150 + rand() * 130, rand() * 1200 - 600);
    clouds.add(cloud);
  }
  world.add(clouds);
  animated.push((t) => { clouds.position.x = (t * 1.6) % 220; });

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
    new THREE.MeshStandardMaterial({
      map: oceanTex, bumpMap: oceanTex, bumpScale: 1.6, color: 0x7fb8c8,
      roughness: 0.12, metalness: 0.05, envMapIntensity: 1.5,
      transparent: true, opacity: 0.97,
    }),
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -1.15;
  world.add(ocean);
  animated.push((t) => { oceanTex.offset.set(t * 0.004, t * 0.0026); });
  // Foam lace where the swell meets the sand, breathing in and out.
  const foamTex = canvasTexture(256, 32, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      g.fillStyle = `rgba(255,250,240,${0.12 + rand() * 0.5})`;
      g.beginPath(); g.arc(rand() * w, h * 0.5 + (rand() - 0.5) * h * 0.8, 1 + rand() * 4.5, 0, 7); g.fill();
    }
  });
  foamTex.wrapS = THREE.RepeatWrapping; foamTex.repeat.set(40, 1);
  const foam = new THREE.Mesh(
    new THREE.RingGeometry(231, 247, 96),
    new THREE.MeshBasicMaterial({ map: foamTex, transparent: true, opacity: 0.75, depthWrite: false }),
  );
  foam.rotation.x = -Math.PI / 2;
  foam.position.y = -0.82;
  world.add(foam);
  animated.push((t) => {
    foamTex.offset.x = t * 0.008;
    foam.material.opacity = 0.55 + Math.sin(t * 0.55) * 0.22;
    const s = 1 + Math.sin(t * 0.55) * 0.006;
    foam.scale.set(s, s, 1);
  });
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
  const cSand = new THREE.Color(0xffe08a), cGrass = new THREE.Color(0x2ec94e),
    cGrassDry = new THREE.Color(0x7ee83a), cCity = new THREE.Color(0xffd9a0),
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
  const detailTex = groundDetailTex();
  detailTex.wrapS = detailTex.wrapT = THREE.RepeatWrapping;
  detailTex.repeat.set(90, 90);
  const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({
    vertexColors: true, map: detailTex, bumpMap: detailTex, bumpScale: 0.35, roughness: 1,
  }));
  ground.receiveShadow = true;
  world.add(ground);

  // ---- roads, pavements, crossings ------------------------------------
  const roadTex = asphaltTex();
  roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.94 });
  const paveTex = pavementTex();
  paveTex.wrapS = paveTex.wrapT = THREE.RepeatWrapping;
  const paveMat = new THREE.MeshStandardMaterial({ map: paveTex, bumpMap: paveTex, bumpScale: 0.25, roughness: 0.96 });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf7e3ae });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf4f1e6 });

  function roadStrip(x, z, len, vertical) {
    const pTex = paveTex.clone();
    pTex.needsUpdate = true;
    pTex.repeat.set(vertical ? 2.4 : len / 7, vertical ? len / 7 : 2.4);
    const pave = new THREE.Mesh(
      new THREE.PlaneGeometry(vertical ? ROAD_W + 5 : len, vertical ? len : ROAD_W + 5),
      new THREE.MeshStandardMaterial({ map: pTex, bumpMap: pTex, bumpScale: 0.25, roughness: 0.96 }),
    );
    pave.rotation.x = -Math.PI / 2; pave.position.set(x, 0.05, z); pave.receiveShadow = true;
    world.add(pave);
    // raised kerbs catching the low sun along both edges
    const kerbMat = std(0xb7a888, { roughness: 0.95 });
    for (const side of [-1, 1]) {
      const kerb = new THREE.Mesh(
        new THREE.BoxGeometry(vertical ? 0.55 : len, 0.22, vertical ? len : 0.55), kerbMat);
      kerb.position.set(vertical ? x + side * (ROAD_W / 2 + 0.28) : x, 0.1,
        vertical ? z : z + side * (ROAD_W / 2 + 0.28));
      kerb.receiveShadow = true;
      world.add(kerb);
    }
    const tex = roadTex.clone();
    tex.needsUpdate = true;
    tex.repeat.set(vertical ? 1.6 : len / 9, vertical ? len / 9 : 1.6);
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(vertical ? ROAD_W : len, vertical ? len : ROAD_W),
      new THREE.MeshStandardMaterial({
        map: tex, bumpMap: tex, bumpScale: 0.3, roughness: 0.82, envMapIntensity: 0.5,
      }),
    );
    road.rotation.x = -Math.PI / 2; road.position.set(x, 0.07, z); road.receiveShadow = true;
    world.add(road);
    // worn white edge lines
    for (const side of [-1, 1]) {
      const edge = new THREE.Mesh(
        new THREE.PlaneGeometry(vertical ? 0.3 : len, vertical ? len : 0.3),
        new THREE.MeshBasicMaterial({ color: side < 0 ? 0x00e5ff : 0xff2e88, transparent: true, opacity: 0.9 }));
      edge.rotation.x = -Math.PI / 2;
      edge.position.set(vertical ? x + side * (ROAD_W / 2 - 0.7) : x, 0.09,
        vertical ? z : z + side * (ROAD_W / 2 - 0.7));
      world.add(edge);
    }
    // dashed centre line
    const dashGeo = new THREE.PlaneGeometry(vertical ? 0.65 : 3.8, vertical ? 3.8 : 0.65);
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
    ['#ffd23f', '#e63a2e'], ['#ff8ac2', '#7a1fa2'], ['#2ee6c8', '#00695c'],
    ['#fff3d6', '#ff6a00'], ['#b388ff', '#4527a0'], ['#ffe082', '#d84315'],
    ['#4fc3f7', '#01579b'], ['#ffab91', '#bf360c'], ['#aeea00', '#33691e'],
    ['#ff5252', '#880e4f'],
  ];
  const leafMatsEarly = [std(0x4e8f4a, { roughness: 1, flatShading: true }), std(0x5da354, { roughness: 1, flatShading: true })];
  const roofMat = std(0x8a5a44, { roughness: 1 });
  const roofMat2 = std(0x6e6a72, { roughness: 1 });
  function building(x, z, w, d, h, shop = false) {
    const [base, trim] = pick(palettes);
    const floors = Math.max(2, Math.round(h / 3.4));
    const cols = Math.max(3, Math.round(w / 3.6));
    const fTex = facadeTexture(base, trim, floors, cols);
    const sTex = facadeTexture(base, trim, floors, Math.max(3, Math.round(d / 3.6)));
    const facade = new THREE.MeshStandardMaterial({
      map: fTex.map, emissiveMap: fTex.emissiveMap, emissive: 0xffb45e, emissiveIntensity: 0.85,
      bumpMap: fTex.map, bumpScale: 0.6, roughness: 0.88,
    });
    const side = new THREE.MeshStandardMaterial({
      map: sTex.map, emissiveMap: sTex.emissiveMap, emissive: 0xffb45e, emissiveIntensity: 0.85,
      bumpMap: sTex.map, bumpScale: 0.6, roughness: 0.88,
    });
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
    // balconies with railings and laundry colour on the street face
    if (h > 13 && rand() < 0.8) {
      const railMat = std(0x3c4652, { metalness: 0.55, roughness: 0.45 });
      const slabMat = std(0xd8c8a8, { roughness: 0.95 });
      for (let f = 1; f < floors; f++) {
        for (let cix = 0; cix < cols; cix++) {
          if (rand() < 0.45) continue;
          const bx = x - w / 2 + (cix + 0.5) * (w / cols);
          const by = f * (h / floors) + 0.4;
          const slab = box(w / cols * 0.72, 0.22, 1.7, slabMat, bx, by, z + d / 2 + 0.85);
          world.add(slab);
          const rail = box(w / cols * 0.72, 0.85, 0.08, railMat, bx, by + 0.55, z + d / 2 + 1.66);
          world.add(rail);
          if (rand() < 0.35) { // plant pots softening the rail
            const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.45, 7), std(0xa85f3f));
            pot.position.set(bx + (rand() - 0.5), by + 0.35, z + d / 2 + 1.3);
            world.add(pot);
            const shrub = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), pick(leafMatsEarly));
            shrub.position.copy(pot.position); shrub.position.y += 0.55;
            shrub.castShadow = true;
            world.add(shrub);
          }
        }
      }
    }
    // rooftop antenna and a rim of warm light along the parapet
    if (rand() < 0.55) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 5.5, 5), std(0x4a5058, { metalness: 0.6, roughness: 0.4 }));
      mast.position.set(x + w * 0.3, h + 3.2, z + d * 0.28);
      world.add(mast);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6),
        std(0xff5a4a, { emissive: 0xd92c1c, emissiveIntensity: 2.4 }));
      beacon.position.set(x + w * 0.3, h + 6, z + d * 0.28);
      world.add(beacon);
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
  const trunkMat = std(0x6e4f34, { roughness: 1 });
  const leafMats = [
    std(0x3f7d3c, { roughness: 1, flatShading: true }),
    std(0x4e9046, { roughness: 1, flatShading: true }),
    std(0x5da354, { roughness: 1, flatShading: true }),
    std(0x6fae4e, { roughness: 1, flatShading: true }),
    std(0x2f6b3a, { roughness: 1, flatShading: true }),
  ];
  function tree(x, z, s = 1) {
    const y = heightAt(x, z);
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3 * s, 0.55 * s, 3.6 * s, 8), trunkMat);
    trunk.position.y = 1.8 * s; trunk.rotation.z = (rand() - 0.5) * 0.09; trunk.castShadow = true;
    g.add(trunk);
    // two or three limbs reaching into the canopy
    for (let i = 0; i < 3; i++) {
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s, 0.2 * s, 2.2 * s, 6), trunkMat);
      const a = rand() * Math.PI * 2;
      limb.position.set(Math.cos(a) * 0.7 * s, 3.9 * s, Math.sin(a) * 0.7 * s);
      limb.rotation.set(Math.sin(a) * 0.65, 0, Math.cos(a) * 0.65);
      limb.castShadow = true;
      g.add(limb);
    }
    // layered canopy: many small faceted clusters, sunlit on top,
    // deep shadow green underneath — reads as foliage, not a ball
    const clusters = 9 + Math.floor(rand() * 5);
    for (let i = 0; i < clusters; i++) {
      const a = rand() * Math.PI * 2;
      const rr = rand() * 1.9 * s;
      const cy = (4.6 + rand() * 2.6) * s;
      const blob = new THREE.Mesh(
        new THREE.IcosahedronGeometry((1.05 + rand() * 0.95) * s, 1),
        leafMats[Math.min(leafMats.length - 1, Math.floor((cy / s - 4.4) / 0.75) + (rand() < 0.4 ? 1 : 0))],
      );
      blob.position.set(Math.cos(a) * rr, cy, Math.sin(a) * rr);
      blob.scale.y = 0.82;
      blob.rotation.set(rand() * 3, rand() * 3, rand() * 3);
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
    // ringed trunk segments so the palm reads as bark, not a pole
    for (let i = 0; i < 6; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4 * s, 0.07 * s, 5, 10), std(0x7d6244, { roughness: 1 }));
      ring.position.set(-Math.sin(lean) * (1.2 + i * 1.15) * s, (1.2 + i * 1.15) * s, 0);
      ring.rotation.x = Math.PI / 2;
      g.add(ring);
    }
    for (let i = 0; i < 13; i++) {
      const pivot = new THREE.Group();
      pivot.position.set(topX, 7.55 * s, 0);
      pivot.rotation.y = (i / 13) * Math.PI * 2 + rand() * 0.35;
      const droop = 0.18 + (i % 3) * 0.22 + rand() * 0.12;
      // each frond is two tapered blades, the tip folding down
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.5 * s, 3.4 * s, 5), frondMat);
      blade.position.set(1.55 * s, 0.62 * s, 0);
      blade.rotation.z = -Math.PI / 2 + 0.5 - droop * 0.4;
      blade.scale.z = 0.16;
      blade.castShadow = true;
      pivot.add(blade);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.34 * s, 2.6 * s, 5), frondMat);
      tip.position.set(3.35 * s, (0.95 - droop) * s, 0);
      tip.rotation.z = -Math.PI / 2 - droop;
      tip.scale.z = 0.14;
      tip.castShadow = true;
      pivot.add(tip);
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
  const glowTex = canvasTexture(128, 128, (g, w, h) => {
    const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    rg.addColorStop(0, 'rgba(255,226,170,.95)');
    rg.addColorStop(0.25, 'rgba(255,190,110,.45)');
    rg.addColorStop(1, 'rgba(255,160,80,0)');
    g.fillStyle = rg; g.fillRect(0, 0, w, h);
  });
  function lamp(x, z) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.19, 6.4, 7), lampPole);
    pole.position.set(x, 3.2, z); pole.castShadow = true;
    world.add(pole);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.7, 8), lampPole);
    base.position.set(x, 0.35, z);
    world.add(base);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 10), lampGlow);
    head.position.set(x, 6.55, z);
    world.add(head);
    const capLamp = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.5, 8), lampPole);
    capLamp.position.set(x, 7.05, z);
    world.add(capLamp);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, opacity: 0.85,
    }));
    glow.scale.set(4.6, 4.6, 1);
    glow.position.set(x, 6.55, z);
    world.add(glow);
    // warm pool of light painted on the pavement below
    const pool = new THREE.Mesh(new THREE.CircleGeometry(4.4, 20),
      new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x, 0.13, z);
    world.add(pool);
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
      const crate = box(0.95, 0.5, 0.95, std(0x9a6f46, { roughness: 1 }), -1.7 + i * 1.12, 1.42, (rand() - 0.5) * 0.8);
      g.add(crate);
      const fruitMat = std(pick([0xe07b39, 0xd94f4f, 0x7ab648, 0xe8c84a, 0x9a5fc0]), { roughness: 0.45 });
      for (let f = 0; f < 7; f++) {
        const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.17, 9, 7), fruitMat);
        fruit.position.set(-1.7 + i * 1.12 + (rand() - 0.5) * 0.55, 1.78 + (f > 4 ? 0.22 : 0), (rand() - 0.5) * 0.55);
        fruit.castShadow = true;
        g.add(fruit);
      }
    }
    // string of warm bulbs under the canopy edge
    for (let i = 0; i < 7; i++) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), lampGlow);
      bulb.position.set(-2.1 + i * 0.7, 2.95 - Math.sin(i / 6 * Math.PI) * 0.22, 1.25);
      g.add(bulb);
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

  // ---- street dressing: billboards, power lines, planters -------------
  function billboard(x, z, rotY, title, sub, bg, fg) {
    const tex = canvasTexture(512, 256, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, bg); grad.addColorStop(1, shade(bg, -34));
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,.14)';
      g.beginPath(); g.arc(w * 0.82, h * 0.3, 90, 0, 7); g.fill();
      g.fillStyle = fg;
      g.font = 'bold 64px Georgia, serif'; g.textAlign = 'center';
      g.fillText(title, w / 2, h * 0.48);
      g.font = '34px Georgia, serif';
      g.fillText(sub, w / 2, h * 0.72);
    });
    const g2 = new THREE.Group();
    for (const sx of [-4.4, 4.4]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 9, 7), lampPole);
      post.position.set(sx, 4.5, 0); post.castShadow = true;
      g2.add(post);
    }
    const board = new THREE.Mesh(new THREE.BoxGeometry(13, 6.2, 0.4),
      [lampPole, lampPole, lampPole, lampPole,
        new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.34, roughness: 0.7 }),
        lampPole]);
    board.position.y = 10.6; board.castShadow = true;
    g2.add(board);
    g2.position.set(x, 0, z); g2.rotation.y = rotY;
    world.add(g2);
    colliders.push({ x, z, r: 2.2 });
  }
  billboard(74, 44, -Math.PI / 2, 'SENJA BAY', 'six parcels before dark', '#b84a2e', '#ffe9c8');
  billboard(-74, -44, Math.PI / 2, 'PASAR SENJA', 'fresh catch · fruit · cloth', '#1f6a5c', '#eafff4');
  billboard(14, -134, 0, 'FERRIS WHEEL', 'sunset rides daily', '#7a4a8b', '#ffe9ff');
  billboard(-134, 104, Math.PI / 2, 'HARBOUR', 'boats at golden hour', '#2e5a8b', '#e4f2ff');

  // power poles with sagging cables along the east-west streets
  const cableMat = new THREE.LineBasicMaterial({ color: 0x2c2620, transparent: true, opacity: 0.75 });
  for (const z of [-60, 60]) {
    let prevTop = null;
    for (let x = -150; x <= 105; x += 42) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 10.5, 6), trunkMat);
      pole.position.set(x, 5.25, z + ROAD_W / 2 + 4.6);
      pole.castShadow = true;
      world.add(pole);
      const cross = box(3.4, 0.24, 0.24, trunkMat, x, 9.9, z + ROAD_W / 2 + 4.6);
      world.add(cross);
      const top = new THREE.Vector3(x, 10.1, z + ROAD_W / 2 + 4.6);
      if (prevTop) {
        for (const off of [-1.5, 0, 1.5]) {
          const pts = [];
          for (let s = 0; s <= 12; s++) {
            const t = s / 12;
            pts.push(new THREE.Vector3(
              prevTop.x + (top.x - prevTop.x) * t + off,
              prevTop.y - Math.sin(t * Math.PI) * 1.5,
              prevTop.z));
          }
          world.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), cableMat));
        }
      }
      prevTop = top;
    }
  }
  // planters with shrubs and flowers along the market streets
  for (let i = 0; i < 26; i++) {
    const x = pick(ROADS_X) + (rand() < 0.5 ? -1 : 1) * (ROAD_W / 2 + 2.6);
    const z = -140 + rand() * 280;
    const planter = box(2.2, 0.85, 1.1, std(0xa85f3f, { roughness: 1 }), x, 0.42, z);
    world.add(planter);
    for (let s = 0; s < 3; s++) {
      const shrub = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55 + rand() * 0.3, 1), pick(leafMats));
      shrub.position.set(x - 0.7 + s * 0.7, 1.15, z);
      shrub.castShadow = true;
      world.add(shrub);
      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.13, 7, 6),
        std(pick([0xe86a8a, 0xf2c84a, 0xffffff, 0xd94f6a]), { roughness: 0.6 }));
      flower.position.set(x - 0.7 + s * 0.7 + (rand() - 0.5) * 0.6, 1.55, z + (rand() - 0.5) * 0.6);
      world.add(flower);
    }
  }
  // distant headlands fading into the haze across the water
  for (const [hx, hz, hs, hh] of [[-720, -420, 340, 95], [640, -560, 420, 120], [820, 260, 380, 85], [-560, 640, 460, 105]]) {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(hs, hh, 9),
      std(0x7a6a72, { roughness: 1, flatShading: true }));
    hill.position.set(hx, hh / 2 - 6, hz);
    world.add(hill);
  }
  // golden dust motes drifting through the low light over the city
  {
    const count = 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = rand() * 420 - 210;
      positions[i * 3 + 1] = 1 + rand() * 26;
      positions[i * 3 + 2] = rand() * 420 - 210;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const dust = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0xffd9a0, size: 0.55, transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
    }));
    world.add(dust);
    animated.push((t) => {
      dust.position.x = Math.sin(t * 0.05) * 6;
      dust.position.y = Math.sin(t * 0.11) * 1.4;
    });
  }

  // ---- festival density: bunting, direction signs, balloons ----------
  // Triangle bunting strung across the main streets, one merged mesh with
  // vertex colours so the whole festival costs a single draw call.
  {
    const cols = [0xff2e88, 0xffd23f, 0x2ee66b, 0x0aa6c8, 0xff7a1a, 0x7a4aeb].map((c) => new THREE.Color(c));
    const pos = [], col = [];
    const strings = [];
    for (const x of ROADS_X) for (let z = -135; z <= 135; z += 45) strings.push([x - 11, z, x + 11, z]);
    for (const z of ROADS_Z) for (let x = -135; x <= 90; x += 45) strings.push([x, z - 11, x, z + 11]);
    let n = 0;
    for (const [x1, z1, x2, z2] of strings) {
      for (let i = 0; i < 13; i++) {
        const f = i / 12, sag = Math.sin(f * Math.PI) * 1.6;
        const cx = x1 + (x2 - x1) * f, cz = z1 + (z2 - z1) * f, cy = 8.6 - sag;
        const dx = (x2 - x1) / 22, dz = (z2 - z1) / 22;
        pos.push(cx - dx * 0.8, cy, cz - dz * 0.8, cx + dx * 0.8, cy, cz + dz * 0.8, cx, cy - 1.7, cz);
        const c = cols[n++ % cols.length];
        for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const flags = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
      vertexColors: true, side: THREE.DoubleSide, roughness: 0.8,
      emissive: 0x331a08, emissiveIntensity: 0.6,
    }));
    world.add(flags);
    animated.push((t) => { flags.position.y = Math.sin(t * 1.7) * 0.14; });
  }
  // Big readable direction signs at the busiest corners.
  function signPost(x, z, rotY, lines) {
    const tex = canvasTexture(512, 320, (g, w, h) => {
      g.fillStyle = '#14204d'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ffd23f'; g.lineWidth = 14; g.strokeRect(8, 8, w - 16, h - 16);
      g.textAlign = 'left';
      lines.forEach(([txt, color], i) => {
        g.fillStyle = color; g.font = 'bold 52px Arial, sans-serif';
        g.fillText(txt, 34, 88 + i * 78);
      });
    });
    const grp = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 7.4, 7), lampPole);
    pole.position.y = 3.7; pole.castShadow = true; grp.add(pole);
    const board = new THREE.Mesh(new THREE.BoxGeometry(7.6, 4.7, 0.3),
      [lampPole, lampPole, lampPole, lampPole,
        new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 0.6 }),
        lampPole]);
    board.position.y = 6.4; board.castShadow = true; grp.add(board);
    grp.position.set(x, 0, z); grp.rotation.y = rotY;
    world.add(grp);
    colliders.push({ x, z, r: 1.1 });
  }
  signPost(11, 49, Math.PI, [['MARKET ↑', '#ffd23f'], ['CLOCK TOWER →', '#5ff2ff'], ['BEACH ↓', '#2ee66b']]);
  signPost(71, -49, -Math.PI / 2, [['LIGHTHOUSE →', '#ffd23f'], ['HARBOUR ↓', '#5ff2ff'], ['FERRIS ↑', '#ff8ac2']]);
  signPost(-49, -71, Math.PI / 2, [['FERRIS ↑', '#ff8ac2'], ['MARKET →', '#ffd23f'], ['VOLCANO ←', '#ffb45e']]);
  signPost(-11, 131, 0, [['BEACH →', '#2ee66b'], ['HARBOUR ↑', '#5ff2ff'], ['MARKET ↓', '#ffd23f']]);
  // Balloon clusters bobbing over the market and beach kiosks.
  {
    const balloons = new THREE.Group();
    const spots = [[24, 38], [44, 62], [-28, -96], [96, 104], [128, -18], [-96, 44]];
    for (const [bx, bz] of spots) {
      for (let i = 0; i < 7; i++) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 10),
          std([0xff2e88, 0xffd23f, 0x0aa6c8, 0x2ee66b, 0xff7a1a][i % 5], { roughness: 0.35 }));
        b.scale.y = 1.18;
        b.position.set(bx + (rand() - 0.5) * 3.4, 6.4 + rand() * 2.6, bz + (rand() - 0.5) * 3.4);
        b.castShadow = true;
        balloons.add(b);
      }
    }
    world.add(balloons);
    animated.push((t) => { balloons.position.y = Math.sin(t * 0.9) * 0.55; balloons.rotation.y = Math.sin(t * 0.22) * 0.03; });
  }

  // ---- FESTIVAL CIRCUIT: the whole main street becomes a kart-festival ----
  // Red/white kerbs, start gantry, crowd barriers, grandstand crowd, item
  // boxes, boost pads, cones, tyre stacks, banners, confetti and fireworks.
  // Original procedural dressing; instanced where it repeats a lot.
  {
    const FEST = [0xff2e88, 0xffd23f, 0x00e5ff, 0x2ee66b, 0xff6a00, 0x7a4aeb, 0xff1744, 0x00b0ff];
    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();

    // red/white kerb blocks lining both festival avenues (z=60 and x=60)
    const kerbGeo = new THREE.BoxGeometry(3.2, 0.55, 1.1);
    const kerbMat = new THREE.MeshStandardMaterial({ roughness: 0.6 });
    const kerbSpots = [];
    for (let x = -150; x <= 150; x += 3.25) { kerbSpots.push([x, 60 - 8.6, 0]); kerbSpots.push([x, 60 + 8.6, 0]); }
    for (let z = -150; z <= 150; z += 3.25) { kerbSpots.push([60 - 8.6, z, 1]); kerbSpots.push([60 + 8.6, z, 1]); }
    const kerbs = new THREE.InstancedMesh(kerbGeo, kerbMat, kerbSpots.length);
    kerbSpots.forEach(([x, z, rot], i) => {
      dummy.position.set(x, 0.28, z); dummy.rotation.set(0, rot ? Math.PI / 2 : 0, 0); dummy.scale.setScalar(1);
      dummy.updateMatrix(); kerbs.setMatrixAt(i, dummy.matrix);
      kerbs.setColorAt(i, tmpColor.setHex(i % 2 ? 0xffffff : 0xe62117));
    });
    kerbs.receiveShadow = true;
    world.add(kerbs);

    // checkered start/finish lines across both avenues
    const checkTex = canvasTexture(256, 64, (g, w, h) => {
      for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) {
        g.fillStyle = (x + y) % 2 ? '#14141c' : '#ffffff';
        g.fillRect(x * w / 16, y * h / 4, w / 16, h / 4);
      }
    });
    for (const [x, z, rot] of [[60, 60, 0], [0, 60, 0], [60, 0, 1], [60, 120, 1], [-60, 60, 0]]) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(15, 3.6),
        new THREE.MeshBasicMaterial({ map: checkTex }));
      line.rotation.x = -Math.PI / 2; line.rotation.z = rot ? Math.PI / 2 : 0;
      line.position.set(x, 0.14, z);
      world.add(line);
    }

    // inflatable start gantry with a huge readable banner
    function gantry(x, z, rotY, title, bg) {
      const grp = new THREE.Group();
      const tubeMat = std(bg, { roughness: 0.35, emissive: bg, emissiveIntensity: 0.18 });
      for (const sx of [-9.5, 9.5]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 11, 12), tubeMat);
        leg.position.set(sx, 5.5, 0); leg.castShadow = true; grp.add(leg);
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, 1.1, 12), std(0xffffff, { roughness: 0.5 }));
        foot.position.set(sx, 0.55, 0); grp.add(foot);
        const ball = new THREE.Mesh(new THREE.SphereGeometry(1.5, 14, 10), std(0xffd23f, { roughness: 0.3, emissive: 0xcc8800, emissiveIntensity: 0.5 }));
        ball.position.set(sx, 11.4, 0); ball.castShadow = true; grp.add(ball);
      }
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 21, 12), tubeMat);
      beam.rotation.z = Math.PI / 2; beam.position.y = 11; beam.castShadow = true; grp.add(beam);
      const tex = canvasTexture(1024, 192, (g, w, h) => {
        g.fillStyle = '#141452'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 32; i++) { g.fillStyle = i % 2 ? '#fff' : '#14141c'; g.fillRect(i * w / 32, 0, w / 32, 26); g.fillRect(i * w / 32, h - 26, w / 32, 26); }
        g.fillStyle = '#ffd23f'; g.font = '900 92px Arial, sans-serif'; g.textAlign = 'center';
        g.strokeStyle = '#ff2e88'; g.lineWidth = 10;
        g.strokeText(title, w / 2, h / 2 + 34); g.fillText(title, w / 2, h / 2 + 34);
      });
      const banner = new THREE.Mesh(new THREE.BoxGeometry(18.5, 3.4, 0.35),
        [tubeMat, tubeMat, tubeMat, tubeMat,
          new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.55 }),
          new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.55 })]);
      banner.position.y = 8.6; banner.castShadow = true; grp.add(banner);
      grp.position.set(x, 0, z); grp.rotation.y = rotY;
      world.add(grp);
      colliders.push({ x: x - Math.cos(rotY) * 9.5, z: z + Math.sin(rotY) * 9.5, r: 2 });
      colliders.push({ x: x + Math.cos(rotY) * 9.5, z: z - Math.sin(rotY) * 9.5, r: 2 });
    }
    gantry(60, 60, 0, 'SENJA BAY FESTIVAL', 0xff2e88);
    gantry(0, 60, 0, 'DELIVER FAST!', 0x00b0ff);
    gantry(60, 0, Math.PI / 2, '6 PARCELS · GO!', 0xff6a00);
    gantry(-60, 60, 0, 'OPEN WORLD GP', 0x7a4aeb);

    // crowd barriers with sponsor-colour panels along the avenues
    const barrierGeo = new THREE.BoxGeometry(4.4, 1.25, 0.28);
    const barrierMat = new THREE.MeshStandardMaterial({ roughness: 0.55, emissive: 0x222222, emissiveIntensity: 0.35 });
    const barrierSpots = [];
    for (let x = -145; x <= 145; x += 9) { barrierSpots.push([x, 60 - 11.4, 0]); barrierSpots.push([x + 4.5, 60 + 11.4, 0]); }
    for (let z = -145; z <= 145; z += 9) { barrierSpots.push([60 - 11.4, z + 4.5, 1]); barrierSpots.push([60 + 11.4, z, 1]); }
    const barriers = new THREE.InstancedMesh(barrierGeo, barrierMat, barrierSpots.length);
    barrierSpots.forEach(([x, z, rot], i) => {
      dummy.position.set(x, 0.75, z); dummy.rotation.set(0, rot ? Math.PI / 2 : 0, 0); dummy.scale.setScalar(1);
      dummy.updateMatrix(); barriers.setMatrixAt(i, dummy.matrix);
      barriers.setColorAt(i, tmpColor.setHex(FEST[i % FEST.length]));
    });
    barriers.receiveShadow = true;
    world.add(barriers);

    // grandstands packed with a colourful crowd (instanced heads + bodies)
    function grandstand(x, z, rotY) {
      const grp = new THREE.Group();
      for (let row = 0; row < 5; row++) {
        const bench = box(34, 0.9, 2.2, std(FEST[row % FEST.length], { roughness: 0.7 }), 0, 1 + row * 1.35, -row * 2.1);
        grp.add(bench);
      }
      const roof = box(36, 0.5, 13, std(0xff2e88, { roughness: 0.5, emissive: 0x880044, emissiveIntensity: 0.4 }), 0, 10.6, -4.5);
      roof.rotation.x = 0.18; grp.add(roof);
      for (const sx of [-16.5, 16.5]) grp.add(box(0.7, 10.5, 0.7, lampPole, sx, 5.2, -8.5));
      grp.position.set(x, 0, z); grp.rotation.y = rotY;
      world.add(grp);
      const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 8, 6),
        new THREE.MeshStandardMaterial({ roughness: 0.7 }), 5 * 26);
      const bodies = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.34, 0.55, 3, 8),
        new THREE.MeshStandardMaterial({ roughness: 0.85 }), 5 * 26);
      let n = 0;
      for (let row = 0; row < 5; row++) for (let i = 0; i < 26; i++) {
        const lx = -15.5 + i * 1.24 + (rand() - 0.5) * 0.3;
        const ly = 1.9 + row * 1.35, lz = -row * 2.1;
        const wx = x + Math.cos(rotY) * lx + Math.sin(rotY) * lz;
        const wz = z - Math.sin(rotY) * lx + Math.cos(rotY) * lz;
        dummy.rotation.set(0, rotY, 0); dummy.scale.setScalar(0.92 + rand() * 0.2);
        dummy.position.set(wx, ly + 0.75, wz); dummy.updateMatrix();
        heads.setMatrixAt(n, dummy.matrix);
        heads.setColorAt(n, tmpColor.setHex(pick([0xc98a5e, 0x8a5a3a, 0xe0aa7a, 0x6e4630, 0xffd23f, 0xff2e88])));
        dummy.position.set(wx, ly, wz); dummy.updateMatrix();
        bodies.setMatrixAt(n, dummy.matrix);
        bodies.setColorAt(n, tmpColor.setHex(FEST[Math.floor(rand() * FEST.length)]));
        n++;
      }
      
      world.add(heads, bodies);
      colliders.push({ x, z, r: 10 });
    }
    grandstand(30, 82, Math.PI);
    grandstand(82, 30, -Math.PI / 2);
    grandstand(-30, 38, 0);

    // glowing item boxes floating over the road, spinning and bobbing
    const itemBoxes = [];
    const itemTex = canvasTexture(128, 128, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#00e5ff'); grad.addColorStop(0.5, '#7a4aeb'); grad.addColorStop(1, '#ff2e88');
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = '#fff'; g.font = '900 84px Arial'; g.textAlign = 'center';
      g.fillText('?', w / 2, h / 2 + 30);
    });
    const itemMat = new THREE.MeshStandardMaterial({
      map: itemTex, emissiveMap: itemTex, emissive: 0xffffff, emissiveIntensity: 0.85,
      transparent: true, opacity: 0.94, roughness: 0.25,
    });
    const itemSpots = [];
    for (let x = -120; x <= 135; x += 34) itemSpots.push([x, 60 + ((x / 34) % 2 ? -3.4 : 3.4)]);
    for (let z = -120; z <= 135; z += 34) itemSpots.push([60 + ((z / 34) % 2 ? 3.4 : -3.4), z]);
    for (const [x, z] of itemSpots) {
      const cube = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.9, 1.9), itemMat);
      cube.position.set(x, 2.1, z); cube.castShadow = true;
      world.add(cube); itemBoxes.push(cube);
    }
    animated.push((t) => {
      itemBoxes.forEach((cube, i) => {
        cube.rotation.y = t * 1.8 + i;
        cube.rotation.x = Math.sin(t * 1.3 + i) * 0.35;
        cube.position.y = 2.1 + Math.sin(t * 2.2 + i * 1.7) * 0.45;
      });
    });

    // boost pads: glowing chevrons painted on the asphalt
    const boostTex = canvasTexture(128, 128, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      for (let i = 0; i < 3; i++) {
        g.fillStyle = ['#00e5ff', '#2ee66b', '#ffd23f'][i];
        g.beginPath();
        g.moveTo(14, h - 18 - i * 34); g.lineTo(w / 2, h - 52 - i * 34); g.lineTo(w - 14, h - 18 - i * 34);
        g.lineTo(w - 14, h - 2 - i * 34); g.lineTo(w / 2, h - 36 - i * 34); g.lineTo(14, h - 2 - i * 34);
        g.closePath(); g.fill();
      }
    });
    for (const [x, z, rot] of [[30, 60, -Math.PI / 2], [95, 60, -Math.PI / 2], [-95, 60, -Math.PI / 2],
      [60, 95, Math.PI], [60, -35, Math.PI], [60, -95, 0], [-30, 60, Math.PI / 2]]) {
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 8),
        new THREE.MeshBasicMaterial({ map: boostTex, transparent: true, opacity: 0.95, depthWrite: false }));
      pad.rotation.x = -Math.PI / 2; pad.rotation.z = rot;
      pad.position.set(x, 0.16, z);
      world.add(pad);
    }

    // traffic cones and tyre stacks (instanced)
    const cones = new THREE.InstancedMesh(new THREE.ConeGeometry(0.55, 1.35, 10),
      new THREE.MeshStandardMaterial({ color: 0xff6a00, roughness: 0.6, emissive: 0x662200, emissiveIntensity: 0.5 }), 90);
    for (let i = 0; i < 90; i++) {
      const onZ = i % 2 === 0;
      const along = -140 + (i * 37) % 280;
      const side = (i % 4 < 2 ? -1 : 1) * (6.4 + (i % 3));
      dummy.position.set(onZ ? along : 60 + side, 0.68, onZ ? 60 + side : along);
      dummy.rotation.set(0, rand() * 3, 0); dummy.scale.setScalar(1);
      dummy.updateMatrix(); cones.setMatrixAt(i, dummy.matrix);
    }
    world.add(cones);
    const tyres = new THREE.InstancedMesh(new THREE.TorusGeometry(0.85, 0.38, 8, 16),
      new THREE.MeshStandardMaterial({ roughness: 0.85 }), 72);
    for (let i = 0; i < 72; i++) {
      const stack = Math.floor(i / 3), level = i % 3;
      const onZ = stack % 2 === 0;
      const along = -135 + (stack * 53) % 270;
      const side = (stack % 4 < 2 ? -1 : 1) * 10.2;
      dummy.position.set(onZ ? along : 60 + side, 0.42 + level * 0.78, onZ ? 60 + side : along);
      dummy.rotation.set(Math.PI / 2, 0, 0); dummy.scale.setScalar(1);
      dummy.updateMatrix(); tyres.setMatrixAt(i, dummy.matrix);
      tyres.setColorAt(i, tmpColor.setHex(level === 1 ? 0xffffff : FEST[stack % FEST.length]));
    }
    world.add(tyres);

    // tall festival flag poles with big waving banners
    const flagPoles = [];
    for (let i = 0; i < 26; i++) {
      const onZ = i % 2 === 0;
      const along = -140 + i * 11.5;
      const side = (i % 4 < 2 ? -1 : 1) * 12.6;
      const x = onZ ? along : 60 + side, z = onZ ? 60 + side : along;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 13, 7), lampPole);
      pole.position.set(x, 6.5, z); pole.castShadow = true; world.add(pole);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.6, 8, 1),
        std(FEST[i % FEST.length], { side: THREE.DoubleSide, roughness: 0.7, emissive: FEST[i % FEST.length], emissiveIntensity: 0.22 }));
      flag.position.set(x + 2.35, 11.4, z);
      flag.castShadow = true; world.add(flag); flagPoles.push(flag);
    }
    animated.push((t) => {
      flagPoles.forEach((flag, i) => {
        flag.rotation.y = Math.sin(t * 1.6 + i * 0.8) * 0.38;
        flag.scale.x = 1 + Math.sin(t * 3.1 + i) * 0.07;
      });
    });

    // giant festival balloons + a blimp over the bay
    const bigBalloons = new THREE.Group();
    for (let i = 0; i < 16; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(2.6 + rand() * 1.6, 16, 12),
        std(FEST[i % FEST.length], { roughness: 0.28, emissive: FEST[i % FEST.length], emissiveIntensity: 0.25 }));
      b.scale.y = 1.16;
      const a = rand() * Math.PI * 2, r = 40 + rand() * 150;
      b.position.set(Math.cos(a) * r, 30 + rand() * 26, Math.sin(a) * r);
      b.castShadow = true; bigBalloons.add(b);
    }
    const blimp = new THREE.Group();
    const blimpBody = new THREE.Mesh(new THREE.SphereGeometry(9, 20, 14),
      std(0xffd23f, { roughness: 0.35, emissive: 0x886600, emissiveIntensity: 0.35 }));
    blimpBody.scale.set(2.5, 1, 1); blimp.add(blimpBody);
    const blimpStripe = new THREE.Mesh(new THREE.SphereGeometry(9.15, 20, 14),
      std(0xff2e88, { roughness: 0.4 }));
    blimpStripe.scale.set(0.55, 1.01, 1.01); blimp.add(blimpStripe);
    const gondola = box(9, 2.4, 3.4, std(0x141452), 0, -9.2, 0); blimp.add(gondola);
    blimp.position.set(-70, 86, -60); blimp.rotation.y = 0.6;
    bigBalloons.add(blimp);
    world.add(bigBalloons);
    animated.push((t) => {
      bigBalloons.position.y = Math.sin(t * 0.35) * 2.2;
      blimp.position.x = -70 + Math.sin(t * 0.045) * 55;
      blimp.rotation.y = 0.6 + Math.cos(t * 0.045) * 0.35;
    });

    // falling confetti over the festival avenues (colourful points)
    {
      const count = 1400;
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const onZ = rand() < 0.55;
        positions[i * 3] = onZ ? rand() * 300 - 150 : 60 + (rand() - 0.5) * 46;
        positions[i * 3 + 1] = rand() * 30;
        positions[i * 3 + 2] = onZ ? 60 + (rand() - 0.5) * 46 : rand() * 300 - 150;
        tmpColor.setHex(FEST[i % FEST.length]);
        colors[i * 3] = tmpColor.r; colors[i * 3 + 1] = tmpColor.g; colors[i * 3 + 2] = tmpColor.b;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const confetti = new THREE.Points(geo, new THREE.PointsMaterial({
        size: 0.42, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false,
      }));
      world.add(confetti);
      animated.push((t) => {
        confetti.position.y = -((t * 2.4) % 30);
        confetti.rotation.y = Math.sin(t * 0.12) * 0.02;
      });
    }

    // fireworks bursts over the ferris wheel and harbour
    {
      const bursts = [];
      for (let b = 0; b < 6; b++) {
        const count = 130;
        const positions = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
          const th = rand() * Math.PI * 2, ph = Math.acos(2 * rand() - 1), r = 9 + rand() * 8;
          positions[i * 3] = Math.sin(ph) * Math.cos(th) * r;
          positions[i * 3 + 1] = Math.cos(ph) * r;
          positions[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const pts = new THREE.Points(geo, new THREE.PointsMaterial({
          color: FEST[b % FEST.length], size: 1.15, transparent: true, opacity: 0.95,
          blending: THREE.AdditiveBlending, depthWrite: false,
        }));
        pts.position.set([-90, 150, 30, -150, 90, -30][b], 78 + (b % 3) * 16, [-90, -60, 150, 90, 120, -150][b]);
        world.add(pts); bursts.push(pts);
      }
      animated.push((t) => {
        bursts.forEach((pts, i) => {
          const cycle = ((t * 0.24 + i * 0.37) % 1);
          const s = 0.25 + cycle * 1.5;
          pts.scale.set(s, s, s);
          pts.material.opacity = Math.max(0, 0.95 - cycle * 0.95);
        });
      });
    }
  }

  return { colliders, animated, sun };
}
