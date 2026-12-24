// The evening's work: six parcels, each leg teaching a new corner of the
// bay, with a beacon, a dotted route and shells for a job done quickly.
import * as THREE from '../vendor/three.module.min.js';
import { LANDMARKS, heightAt } from './world.js';

export const DELIVERIES = [
  { from: 'Pasar Senja Market', to: 'Clock Tower', note: 'A birthday cake for the clock keeper — keep it level!' },
  { from: 'Clock Tower', to: 'Ferris Wheel', note: 'Spare bulbs for the wheel before the night rides.' },
  { from: 'Ferris Wheel', to: 'Palm Beach', note: 'Coconuts for the beach kiosk, still cold.' },
  { from: 'Palm Beach', to: 'Lighthouse Point', note: 'Lamp oil and a letter for the keeper.' },
  { from: 'Lighthouse Point', to: 'Harbour Pier', note: 'Charts for the last boat out.' },
  { from: 'Harbour Pier', to: 'Volcano Viewpoint', note: 'A telescope part for the sunset watchers. Final run!' },
];

const at = (name) => LANDMARKS.find((l) => l.name === name);

export function makeMissions(scene) {
  // Beacon: a soft column of light and a bouncing ring at the target.
  const beacon = new THREE.Group();
  const column = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 3.4, 46, 18, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffc46a, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  column.position.y = 23;
  beacon.add(column);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(3.1, 0.22, 8, 36),
    new THREE.MeshBasicMaterial({ color: 0xffd98a }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.5;
  beacon.add(ring);
  const parcelIcon = new THREE.Group();
  const pbox = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 1.15),
    new THREE.MeshStandardMaterial({ color: 0xe07b39, roughness: 0.6, emissive: 0x5a2c08, emissiveIntensity: 0.5 }));
  pbox.castShadow = true;
  parcelIcon.add(pbox);
  const ptape = new THREE.Mesh(new THREE.BoxGeometry(1.17, 0.24, 1.17),
    new THREE.MeshStandardMaterial({ color: 0xf7e3ae }));
  parcelIcon.add(ptape);
  parcelIcon.position.y = 4.6;
  beacon.add(parcelIcon);
  scene.add(beacon);

  // Dotted golden route on the ground from courier to target.
  const routeDots = [];
  const dotGeo = new THREE.CircleGeometry(0.55, 12);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.85, depthWrite: false });
  for (let i = 0; i < 42; i++) {
    const dot = new THREE.Mesh(dotGeo, dotMat);
    dot.rotation.x = -Math.PI / 2;
    scene.add(dot);
    routeDots.push(dot);
  }

  // Golden shells hidden around the bay for explorers.
  const shells = [];
  const shellGeo = new THREE.TorusGeometry(0.55, 0.24, 8, 18);
  const shellMat = new THREE.MeshStandardMaterial({ color: 0xffc94a, emissive: 0x9a6200, emissiveIntensity: 0.75, metalness: 0.65, roughness: 0.3 });
  const shellSpots = [
    [0, 0], [60, -60], [-60, 120], [30, -30], [-90, 60], [120, -34], [178, -10],
    [196, 66], [152, 140], [-60, 196], [-30, 90], [-30, -78], [14, 30], [92, 92],
    [-120, -120], [60, 120], [0, -120], [-168, -150], [128, -34], [106, 120],
  ];
  for (const [x, z] of shellSpots) {
    const shell = new THREE.Mesh(shellGeo, shellMat);
    shell.position.set(x, heightAt(x, z) + 1.25, z);
    shell.castShadow = true;
    scene.add(shell);
    shells.push({ mesh: shell, taken: false });
  }

  let index = 0;
  let phase = 'pickup';           // 'pickup' then 'deliver', per parcel
  let legStart = 0;
  let finished = false;

  function target() {
    if (finished) return null;
    const leg = DELIVERIES[index];
    return at(phase === 'pickup' ? leg.from : leg.to);
  }
  function brief() {
    if (finished) return { kicker: 'All six delivered', text: 'The lighthouse lamp is lit and Senja Bay is yours. Free roam!' };
    const leg = DELIVERIES[index];
    return phase === 'pickup'
      ? { kicker: `Delivery ${index + 1} of 6 · pickup`, text: `Collect the parcel at ${leg.from}. ${leg.note}` }
      : { kicker: `Delivery ${index + 1} of 6 · drop-off`, text: `Take it to ${leg.to}. ${leg.note}` };
  }

  // Returns an event string when the courier reaches the beacon.
  function update(t, playerPos, elapsed) {
    const goal = target();
    if (!goal) { beacon.visible = false; routeDots.forEach((d) => { d.visible = false; }); return null; }
    beacon.visible = true;
    beacon.position.set(goal.x, heightAt(goal.x, goal.z), goal.z);
    ring.scale.setScalar(1 + Math.sin(t * 3.2) * 0.09);
    parcelIcon.rotation.y = t * 1.6;
    parcelIcon.position.y = 4.6 + Math.sin(t * 2.4) * 0.45;
    column.material.opacity = 0.16 + Math.sin(t * 2.1) * 0.05;
    // route dots, gently marching toward the goal
    const dx = goal.x - playerPos.x, dz = goal.z - playerPos.z;
    const dist = Math.hypot(dx, dz);
    routeDots.forEach((dot, i) => {
      const f = ((i + (t * 1.4) % 1) / routeDots.length);
      const x = playerPos.x + dx * f, z = playerPos.z + dz * f;
      dot.visible = dist > 14 && f * dist > 5;
      dot.position.set(x, heightAt(x, z) + 0.22, z);
      dot.scale.setScalar(0.7 + f * 0.7);
    });
    for (const shell of shells) {
      if (!shell.taken) {
        shell.mesh.rotation.y = t * 2.2;
        shell.mesh.position.y = heightAt(shell.mesh.position.x, shell.mesh.position.z) + 1.25 + Math.sin(t * 2.6 + shell.mesh.position.x) * 0.22;
      }
    }
    if (dist < 5.2) {
      if (phase === 'pickup') {
        phase = 'deliver';
        legStart = elapsed;
        return 'pickup';
      }
      const seconds = elapsed - legStart;
      index += 1;
      phase = 'pickup';
      if (index >= DELIVERIES.length) { finished = true; return 'finished'; }
      return seconds < 75 ? 'delivered-fast' : 'delivered';
    }
    return null;
  }

  function collectShell(playerPos) {
    for (const shell of shells) {
      if (!shell.taken && Math.hypot(shell.mesh.position.x - playerPos.x, shell.mesh.position.z - playerPos.z) < 2.6) {
        shell.taken = true;
        shell.mesh.visible = false;
        return true;
      }
    }
    return false;
  }

  return {
    update, target, brief, collectShell,
    get index() { return index; },
    get phase() { return phase; },
    get finished() { return finished; },
    shellsLeft: () => shells.filter((s) => !s.taken).length,
  };
}
