// Senja Bay — Open Roads. One golden hour, six parcels, a whole bay to cross
// on foot or by car. This file wires the world, actors, missions, map and
// sound together and runs the game loop with a damped, steady camera.
import * as THREE from '../vendor/three.module.min.js';
import { buildWorld, heightAt, LANDMARKS } from './world.js';
import { makePerson, makeCar, makePedestrians, makeTraffic } from './actors.js';
import { makeMissions } from './missions.js';
import { makeHud } from './hud.js';
import { makeAudio } from './audio.js';

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.24;
renderer.outputColorSpace = THREE.SRGBColorSpace;
let pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(pixelRatio);

const scene = new THREE.Scene();
scene.userData.renderer = renderer;
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 2600);

const { colliders, animated, sun } = buildWorld(scene);
const pedestrians = makePedestrians(scene);
const traffic = makeTraffic(scene);
const missions = makeMissions(scene);
const hud = makeHud();
const audio = makeAudio();

const courier = makePerson({ shirt: 0xe07b39, trousers: 0x33506e, skin: 0xc98a5e, cap: 0x2e8b7a, backpack: true });
scene.add(courier.group);
const playerCar = makeCar(0xe8762e);
scene.add(playerCar.group);
// dusk headlights: one real spotlight plus a visible beam cone
const headlight = new THREE.SpotLight(0xffd9a0, 0, 46, 0.62, 0.55, 1.4);
headlight.position.set(0, 0.85, 2.7);
playerCar.group.add(headlight);
headlight.target.position.set(0, 0.1, 30);
playerCar.group.add(headlight.target);
const beamCone = new THREE.Mesh(
  new THREE.ConeGeometry(3.4, 17, 18, 1, true),
  new THREE.MeshBasicMaterial({
    color: 0xffd9a0, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  }),
);
beamCone.rotation.x = -Math.PI / 2 - 0.045;
beamCone.position.set(0, 0.8, 11);
playerCar.group.add(beamCone);

// boost flames that stretch with speed, kart-style
const boostFlames = [];
for (const sx of [-0.66, 0.66]) {
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 3.4, 12),
    new THREE.MeshBasicMaterial({ color: 0x00c8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  flame.rotation.x = -Math.PI / 2;
  flame.position.set(sx, 0.42, -4.1);
  playerCar.group.add(flame);
  boostFlames.push(flame);
  const core = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 2.2, 10),
    new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  core.rotation.x = -Math.PI / 2;
  core.position.set(sx, 0.42, -3.6);
  playerCar.group.add(core);
  boostFlames.push(core);
}

// ---- state ---------------------------------------------------------------
const player = {
  pos: new THREE.Vector3(16, 0, 54),
  vel: new THREE.Vector3(),
  heading: Math.PI,          // facing north, toward the market
  vy: 0,
  grounded: true,
};
const car = {
  pos: new THREE.Vector3(25, 0, 60),
  heading: Math.PI + 0.35,
  speed: 0,
  steer: 0,
};
let driving = false;
let started = false;
let coins = 0;
let elapsed = 0;
let clockMinutes = 16 * 60 + 20;
let mapOpen = false;
let paused = false;
let won = false;
let helpOpen = false;

const cam = { yaw: Math.PI, pitch: 0.26, dist: 13.5, pos: new THREE.Vector3(16, 8, 70), look: new THREE.Vector3() };

// ---- input ---------------------------------------------------------------
const keys = new Set();
let dragging = false;
let lastMouse = null;
window.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if (!started) return;
  if (e.code === 'KeyE') toggleCar();
  if (e.code === 'KeyM') {
    mapOpen = !mapOpen;
    document.getElementById('fullmap').style.display = mapOpen ? 'flex' : 'none';
  }
  if (e.code === 'KeyH') {
    helpOpen = !helpOpen;
    document.getElementById('help').style.display = helpOpen ? 'block' : 'none';
  }
  if (e.code === 'KeyR') resetToSpawn();
  if (e.code === 'KeyN') hud.toast(audio.toggleMute() ? 'Sound off' : 'Sound on', elapsed);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
canvas.addEventListener('pointerdown', (e) => { dragging = true; lastMouse = [e.clientX, e.clientY]; });
window.addEventListener('pointerup', () => { dragging = false; });
window.addEventListener('pointermove', (e) => {
  if (!dragging || !lastMouse) return;
  cam.yaw -= (e.clientX - lastMouse[0]) * 0.0052;
  cam.pitch = THREE.MathUtils.clamp(cam.pitch + (e.clientY - lastMouse[1]) * 0.0038, 0.06, 1.15);
  lastMouse = [e.clientX, e.clientY];
});
window.addEventListener('wheel', (e) => {
  cam.dist = THREE.MathUtils.clamp(cam.dist + Math.sign(e.deltaY) * 1.6, 8, 32);
}, { passive: true });

function resetToSpawn() {
  player.pos.set(16, 0, 54);
  car.pos.set(25, 0, 60);
  car.heading = Math.PI + 0.35;
  car.speed = 0;
  driving = false;
  courier.group.visible = true;
  hud.toast('Back at Pasar Senja', elapsed);
}

function toggleCar() {
  if (driving) {
    driving = false;
    const side = new THREE.Vector3(Math.cos(car.heading), 0, -Math.sin(car.heading));
    player.pos.copy(car.pos).addScaledVector(side, 2.6);
    player.pos.y = heightAt(player.pos.x, player.pos.z);
    courier.group.visible = true;
    audio.chime('door');
    audio.engine(false);
  } else if (player.pos.distanceTo(car.pos) < 5) {
    driving = true;
    courier.group.visible = false;
    audio.chime('door');
    hud.toast('The little orange car — WASD to drive, E to step out', elapsed);
  }
}

function collide(pos, radius) {
  for (const c of colliders) {
    const dx = pos.x - c.x, dz = pos.z - c.z;
    const d2 = dx * dx + dz * dz;
    const min = c.r + radius;
    if (d2 < min * min && d2 > 0.0001) {
      const d = Math.sqrt(d2);
      pos.x = c.x + (dx / d) * min;
      pos.z = c.z + (dz / d) * min;
    }
  }
  const r = Math.hypot(pos.x, pos.z);
  if (r > 254) { pos.x *= 254 / r; pos.z *= 254 / r; }
}

// ---- movement --------------------------------------------------------------
const forwardVec = new THREE.Vector3();
const rightVec = new THREE.Vector3();
const wish = new THREE.Vector3();
let stepTimer = 0;

function updateOnFoot(dt) {
  forwardVec.set(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw));
  rightVec.set(-forwardVec.z, 0, forwardVec.x);
  wish.set(0, 0, 0);
  if (keys.has('KeyW') || keys.has('ArrowUp')) wish.add(forwardVec);
  if (keys.has('KeyS') || keys.has('ArrowDown')) wish.sub(forwardVec);
  if (keys.has('KeyD') || keys.has('ArrowRight')) wish.add(rightVec);
  if (keys.has('KeyA') || keys.has('ArrowLeft')) wish.sub(rightVec);
  const running = keys.has('ShiftLeft') || keys.has('ShiftRight');
  const maxSpeed = running ? 9.2 : 5.4;
  if (wish.lengthSq() > 0) {
    wish.normalize();
    const targetHeading = Math.atan2(wish.x, wish.z);
    let turn = targetHeading - player.heading;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    player.heading += turn * Math.min(1, dt * 11);
    player.vel.x += wish.x * 34 * dt;
    player.vel.z += wish.z * 34 * dt;
  }
  const groundY = heightAt(player.pos.x, player.pos.z);
  const wading = groundY < -0.35;
  const drag = Math.exp(-dt * (wish.lengthSq() > 0 ? 2.2 : 7));
  player.vel.x *= drag;
  player.vel.z *= drag;
  const speed2d = Math.hypot(player.vel.x, player.vel.z);
  const cap = maxSpeed * (wading ? 0.45 : 1);
  if (speed2d > cap) { player.vel.x *= cap / speed2d; player.vel.z *= cap / speed2d; }
  player.pos.x += player.vel.x * dt;
  player.pos.z += player.vel.z * dt;
  collide(player.pos, 0.55);
  if (keys.has('Space') && player.grounded) { player.vy = 6.4; player.grounded = false; }
  player.vy -= 17 * dt;
  player.pos.y += player.vy * dt;
  const floor = heightAt(player.pos.x, player.pos.z);
  if (player.pos.y <= floor) { player.pos.y = floor; player.vy = 0; player.grounded = true; }
  courier.group.position.copy(player.pos);
  courier.group.rotation.y = player.heading;
  courier.animate(dt, Math.hypot(player.vel.x, player.vel.z), !player.grounded);
  if (player.grounded && speed2d > 2) {
    stepTimer -= dt * speed2d;
    if (stepTimer <= 0) { stepTimer = 3.4; audio.chime('step'); }
  }
  return speed2d;
}

function updateDriving(dt) {
  const throttle = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0)
    - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
  const steerInput = (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0)
    - (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0);
  const handbrake = keys.has('Space');
  car.steer += (steerInput * 0.52 - car.steer) * Math.min(1, dt * 7);
  if (throttle > 0) car.speed += (car.speed < 0 ? 26 : 15) * dt;
  else if (throttle < 0) car.speed -= (car.speed > 0.5 ? 30 : 9) * dt;
  car.speed -= car.speed * dt * (handbrake ? 1.9 : 0.32);
  car.speed = THREE.MathUtils.clamp(car.speed, -11, 31);
  if (Math.abs(car.speed) < 0.04 && throttle === 0) car.speed = 0;
  const grip = handbrake ? 1.5 : 1;
  car.heading += car.steer * grip * THREE.MathUtils.clamp(car.speed / 7, -1.6, 1.6) * dt * 1.15;
  car.pos.x += Math.sin(car.heading) * car.speed * dt;
  car.pos.z += Math.cos(car.heading) * car.speed * dt;
  const beforeX = car.pos.x, beforeZ = car.pos.z;
  collide(car.pos, 1.7);
  if (Math.hypot(car.pos.x - beforeX, car.pos.z - beforeZ) > 0.35) car.speed *= 0.45;
  car.pos.y = heightAt(car.pos.x, car.pos.z);
  player.pos.copy(car.pos);
  // ease the camera in behind the car at speed, without ever snapping
  if (Math.abs(car.speed) > 6 && !dragging) {
    let diff = (car.heading + Math.PI) - cam.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    cam.yaw += diff * Math.min(1, dt * 1.5);
  }
  audio.engine(true, car.speed * 3.6);
  return Math.abs(car.speed);
}

function placeCar(dt) {
  playerCar.group.position.copy(car.pos);
  playerCar.group.rotation.y = car.heading;
  const ahead = heightAt(car.pos.x + Math.sin(car.heading) * 2.4, car.pos.z + Math.cos(car.heading) * 2.4);
  const behind = heightAt(car.pos.x - Math.sin(car.heading) * 2.4, car.pos.z - Math.cos(car.heading) * 2.4);
  playerCar.group.rotation.x = THREE.MathUtils.clamp(Math.atan2(behind - ahead, 4.8), -0.3, 0.3);
  playerCar.group.rotation.z = -car.steer * Math.min(1, Math.abs(car.speed) / 24) * 0.06;
  for (const wheel of playerCar.wheels) wheel.rotation.x += (driving ? car.speed : 0) * dt * 2.3;
  if (driving) {
    playerCar.wheels[0].rotation.y = car.steer * 0.8;
    playerCar.wheels[1].rotation.y = car.steer * 0.8;
  }
}

// Damped chase camera: position and look target both ease toward their
// goals, so fast driving never tears or judders the picture.
const camGoal = new THREE.Vector3();
const lookGoal = new THREE.Vector3();
function updateCamera(dt, speed) {
  const focus = driving ? car.pos : player.pos;
  const dist = cam.dist + (driving ? Math.min(7, Math.abs(car.speed) * 0.22) : 0);
  camGoal.set(
    focus.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * dist,
    focus.y + Math.sin(cam.pitch) * dist + 2.1,
    focus.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * dist,
  );
  const minY = heightAt(camGoal.x, camGoal.z) + 1.7;
  if (camGoal.y < minY) camGoal.y = minY;
  const ease = 1 - Math.exp(-dt * 4.6);
  cam.pos.lerp(camGoal, ease);
  camera.position.copy(cam.pos);
  lookGoal.set(focus.x, focus.y + 2.4, focus.z);
  cam.look.lerp(lookGoal, 1 - Math.exp(-dt * 7));
  camera.lookAt(cam.look);
  const targetFov = 62 + (driving ? Math.min(14, Math.abs(car.speed) * 0.45) : 0);
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 2.4);
    camera.updateProjectionMatrix();
  }
  // keep the shadow frustum centred on the action
  sun.position.set(focus.x - 280, 340, focus.z + 180);
  sun.target.position.copy(focus);
}

// ---- start, shots, loop ----------------------------------------------------
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

function begin() {
  if (started) return;
  started = true;
  document.getElementById('title').style.display = 'none';
  audio.start();
  hud.toast('Collect the parcel at Pasar Senja market 🧺', elapsed);
}
document.getElementById('start').addEventListener('click', begin);

// pause / victory / restart / touch: the full game loop UI
function setPaused(value) {
  paused = value;
  document.getElementById('pause').style.display = paused ? 'flex' : 'none';
}
document.getElementById('pausebtn').addEventListener('click', () => { if (started) setPaused(!paused); });
document.getElementById('resume').addEventListener('click', () => setPaused(false));
document.getElementById('restart').addEventListener('click', () => location.reload());
document.getElementById('again').addEventListener('click', () => location.reload());
document.getElementById('sound').addEventListener('click', () => hud.toast(audio.toggleMute() ? 'Sound off' : 'Sound on', elapsed));
window.addEventListener('keydown', (e) => {
  if ((e.code === 'KeyP' || e.code === 'Escape') && started && !won) setPaused(!paused);
});
for (const btn of document.querySelectorAll('#touch button')) {
  const code = btn.dataset.key;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!started) begin();
    if (code === 'KeyE') toggleCar(); else keys.add(code);
  });
  const release = () => keys.delete(code);
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointerleave', release);
  btn.addEventListener('pointercancel', release);
}


function poseShot(name) {
  started = true;
  elapsed = 125;
  coins = 85;
  // pack the festival avenue with rival cars and crowds for every shot,
  // exactly the density the player drives through in the real game
  const rivalSpots = [
    [30, 56.4, Math.PI / 2], [42, 63.6, Math.PI / 2], [74, 56.4, Math.PI / 2],
    [86, 63.6, -Math.PI / 2], [6, 63.6, -Math.PI / 2], [-18, 56.4, Math.PI / 2],
    [63.6, 30, 0], [56.4, 86, Math.PI], [63.6, -6, 0], [56.4, -42, Math.PI],
    [102, 56.4, Math.PI / 2], [-42, 63.6, -Math.PI / 2], [63.6, 102, 0],
    [18, 56.4, Math.PI / 2], [56.4, 18, Math.PI], [-66, 56.4, Math.PI / 2],
  ];
  traffic.cars.forEach((rival, i) => {
    const spot = rivalSpots[i % rivalSpots.length];
    rival.group.position.set(spot[0] + (i >= rivalSpots.length ? 7 : 0), 0, spot[1]);
    rival.group.rotation.y = spot[2];
  });
  pedestrians.people.forEach((walker, i) => {
    const along = -120 + (i * 29) % 240;
    const onAvenue = i % 3 !== 2;
    const x = onAvenue ? along : 60 + (i % 2 ? 10.6 : -10.6);
    const z = onAvenue ? 60 + (i % 2 ? 10.6 : -10.6) : along;
    walker.person.group.position.set(x, 0, z);
    walker.person.group.rotation.y = (i * 1.7) % (Math.PI * 2);
    walker.person.animate(0.016, 2.4);
  });
  if (name === 'cover') {
    started = false;
    player.pos.set(33, 0, 51.5); player.heading = Math.PI / 2;
    car.pos.set(39, 0, 56.4); car.heading = Math.PI / 2;
    cam.yaw = -1.42; cam.pitch = 0.17; cam.dist = 23;
  } else if (name === 'drive') {
    document.getElementById('title').style.display = 'none';
    driving = true; courier.group.visible = false;
    car.pos.set(30, 0, 56.4); car.heading = Math.PI / 2; car.speed = 27.5;
    player.pos.copy(car.pos);
    cam.yaw = -1.38; cam.pitch = 0.15; cam.dist = 15.5;
  } else if (name === 'map') {
    document.getElementById('title').style.display = 'none';
    driving = true; courier.group.visible = false;
    car.pos.set(44, 0, 56.4); car.heading = Math.PI / 2; car.speed = 18;
    player.pos.copy(car.pos);
    cam.yaw = -1.25; cam.pitch = 0.22; cam.dist = 17;
    mapOpen = true;
    document.getElementById('fullmap').style.display = 'flex';
  } else if (name === 'lighthouse') {
    document.getElementById('title').style.display = 'none';
    driving = true; courier.group.visible = false;
    car.pos.set(120, heightAt(120, 140), 140); car.heading = 0.82; car.speed = 21;
    player.pos.copy(car.pos);
    cam.yaw = -2.32; cam.pitch = 0.13; cam.dist = 26;
  }
  courier.group.position.copy(player.pos);
  courier.group.rotation.y = player.heading;
  placeCar(0);
  const focus = driving ? car.pos : player.pos;
  cam.pos.set(
    focus.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist,
    focus.y + Math.sin(cam.pitch) * cam.dist + 2.1,
    focus.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist,
  );
  cam.look.set(focus.x, focus.y + 2.4, focus.z);
}
if (shot) poseShot(shot);

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
let fpsFrames = 0;
let fpsTime = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = THREE.MathUtils.clamp((now - last) / 1000, 0, 0.05);
  last = now;
  const t = now / 1000;
  if (started && !shot && !paused && !won) elapsed += dt;
  clockMinutes = 16 * 60 + 20 + elapsed / 2.5;

  // adaptive resolution: trade pixels before ever trading smoothness
  fpsFrames += 1; fpsTime += dt;
  if (fpsTime > 2.5) {
    const fps = fpsFrames / fpsTime;
    if (fps < 42 && pixelRatio > 0.85) { pixelRatio = Math.max(0.85, pixelRatio - 0.3); renderer.setPixelRatio(pixelRatio); resize(); }
    fpsFrames = 0; fpsTime = 0;
  }

  let speed = 0;
  if (started && !mapOpen && !shot && !paused && !won) speed = driving ? updateDriving(dt) : updateOnFoot(dt);
  else if (shot && driving) speed = Math.abs(car.speed);
  else if (!started) courier.animate(dt, 0);
  placeCar(dt);
  const dusk = THREE.MathUtils.clamp((clockMinutes - (17 * 60 + 50)) / 55, 0, 1);
  headlight.intensity = driving || shot ? 90 + dusk * 160 : 0;
  beamCone.material.opacity = driving || shot ? 0.05 + dusk * 0.07 : 0;
  const boost = driving || shot ? THREE.MathUtils.clamp((Math.abs(car.speed) - 9) / 20, 0, 1) : 0;
  boostFlames.forEach((flame, i) => {
    flame.material.opacity = boost * (i % 2 ? 0.95 : 0.75);
    flame.scale.set(1, 0.6 + boost * 1.15 + Math.sin(t * 31 + i * 2) * 0.12, 1);
  });
  if (!shot) { pedestrians.update(dt); traffic.update(dt); }
  for (const fn of animated) fn(t);

  const focusPos = driving ? car.pos : player.pos;
  const event = started ? missions.update(t, focusPos, elapsed) : null;
  if (event === 'pickup') { audio.chime('pickup'); hud.toast('Parcel on board — follow the golden route ➤', elapsed); }
  if (event === 'delivered' || event === 'delivered-fast') {
    const reward = event === 'delivered-fast' ? 40 : 25;
    coins += reward;
    audio.chime('delivered');
    hud.toast(`Delivered! +${reward} shells 🪙`, elapsed);
  }
  if (event === 'finished' && !won) {
    coins += 60;
    won = true;
    audio.chime('delivered');
    const mins = Math.floor(elapsed / 60);
    const secs = String(Math.floor(elapsed % 60)).padStart(2, '0');
    document.getElementById('victory-score').textContent =
      `All six parcels delivered! Score ${coins} shells · Time ${mins}:${secs} · ${missions.shellsLeft()} golden shells still hidden`;
    document.getElementById('victory').style.display = 'flex';
  }
  if (started && missions.collectShell(focusPos)) {
    coins += 5;
    audio.chime('shell');
    hud.toast(`Golden shell +5 · ${missions.shellsLeft()} still hidden`, elapsed);
  }

  const goal = missions.target();
  const metres = goal ? Math.hypot(goal.x - focusPos.x, goal.z - focusPos.z) : 0;
  hud.setMission(missions.brief(), goal ? goal.name : null, metres, missions.index);
  const hh = Math.floor(clockMinutes / 60) % 24;
  const mm = Math.floor(clockMinutes % 60);
  hud.setStats(coins, `${hh}:${String(mm).padStart(2, '0')}`,
    `${Math.floor(elapsed / 60)}:${String(Math.floor(elapsed % 60)).padStart(2, '0')}`);
  hud.setSpeed(driving ? car.speed * 3.6 : null);
  hud.setPrompt(!driving && started && player.pos.distanceTo(car.pos) < 5 ? 'E — take the little orange car 🚗' : '');
  hud.tick(elapsed);
  hud.drawMaps(focusPos, goal, Math.atan2(
    Math.sin(driving ? car.heading : player.heading),
    -Math.cos(driving ? car.heading : player.heading)), mapOpen);

  updateCamera(dt, speed);
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);

// Landmark names, for anyone reading the dossier outline.
export const BAY_LANDMARKS = LANDMARKS.map((l) => l.name);
// A small handle for play-testing in the browser console.
window.__senjaBay = { player, car, cam, missions, get driving() { return driving; } };
