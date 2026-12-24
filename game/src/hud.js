// The map that matches the world: streets, shore, landmarks, your route.
// Drawn on canvas from the same numbers the 3D city is built from.
import { ROADS_X, ROADS_Z, ROAD_W, LANDMARKS } from './world.js';

const EXTENT = 270;   // world metres shown edge to edge on the big map

function drawMap(ctx, size, player, target, heading, labels) {
  const scale = size / (EXTENT * 2);
  const px = (x) => size / 2 + x * scale;
  const pz = (z) => size / 2 + z * scale;
  // sea, then the island
  ctx.fillStyle = '#1d6f83';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#e8cf9e';
  ctx.beginPath(); ctx.arc(size / 2, size / 2, 246 * scale, 0, 7); ctx.fill();
  ctx.fillStyle = '#7fae62';
  ctx.beginPath(); ctx.arc(size / 2, size / 2, 232 * scale, 0, 7); ctx.fill();
  // city ground
  ctx.fillStyle = '#c9b894';
  ctx.fillRect(px(-178), pz(-178), 356 * scale, 356 * scale);
  // volcano shoulder
  const grad = ctx.createRadialGradient(px(-215), pz(-215), 4, px(-215), pz(-215), 95 * scale);
  grad.addColorStop(0, '#8a7466'); grad.addColorStop(1, 'rgba(138,116,102,0)');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(px(-215), pz(-215), 95 * scale, 0, 7); ctx.fill();
  // park pond
  ctx.fillStyle = '#5fa8c0';
  ctx.beginPath(); ctx.arc(px(-30), pz(90), 12 * scale, 0, 7); ctx.fill();
  // streets
  ctx.strokeStyle = '#45484f';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(2, ROAD_W * scale);
  for (const x of ROADS_X) { ctx.beginPath(); ctx.moveTo(px(x), pz(-165)); ctx.lineTo(px(x), pz(165)); ctx.stroke(); }
  for (const z of ROADS_Z) { ctx.beginPath(); ctx.moveTo(px(-165), pz(z)); ctx.lineTo(px(112), pz(z)); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(px(60), pz(-34)); ctx.lineTo(px(196), pz(-34)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(px(60), pz(120)); ctx.lineTo(px(152), pz(158)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(px(-60), pz(150)); ctx.lineTo(px(-60), pz(228)); ctx.stroke();
  // centre lines
  ctx.strokeStyle = 'rgba(247,227,174,.75)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 5]);
  for (const x of ROADS_X) { ctx.beginPath(); ctx.moveTo(px(x), pz(-165)); ctx.lineTo(px(x), pz(165)); ctx.stroke(); }
  for (const z of ROADS_Z) { ctx.beginPath(); ctx.moveTo(px(-165), pz(z)); ctx.lineTo(px(112), pz(z)); ctx.stroke(); }
  ctx.setLineDash([]);
  // route to the target
  if (target) {
    ctx.strokeStyle = '#ffb45e';
    ctx.lineWidth = Math.max(2, size / 130);
    ctx.setLineDash([7, 6]);
    ctx.beginPath(); ctx.moveTo(px(player.x), pz(player.z)); ctx.lineTo(px(target.x), pz(target.z)); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffb45e';
    ctx.beginPath(); ctx.arc(px(target.x), pz(target.z), Math.max(4, size / 62), 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff3da'; ctx.lineWidth = 2; ctx.stroke();
  }
  // landmarks
  ctx.textAlign = 'center';
  for (const mark of LANDMARKS) {
    ctx.font = `${Math.max(11, size / 30)}px serif`;
    ctx.fillText(mark.icon, px(mark.x), pz(mark.z) + size / 95);
    if (labels) {
      ctx.font = `600 ${Math.max(10, size / 46)}px Georgia, serif`;
      ctx.fillStyle = 'rgba(30,24,18,.92)';
      ctx.fillText(mark.name, px(mark.x), pz(mark.z) + size / 95 + Math.max(16, size / 26));
    }
  }
  // the courier, as an arrow that turns with the camera heading
  ctx.save();
  ctx.translate(px(player.x), pz(player.z));
  ctx.rotate(heading);
  ctx.fillStyle = '#fff8ec';
  ctx.strokeStyle = '#c95f2e';
  ctx.lineWidth = 2;
  const s = Math.max(7, size / 46);
  ctx.beginPath();
  ctx.moveTo(0, -s); ctx.lineTo(s * 0.72, s * 0.8); ctx.lineTo(0, s * 0.38); ctx.lineTo(-s * 0.72, s * 0.8);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  // compass
  ctx.fillStyle = 'rgba(255,248,236,.95)';
  ctx.font = `700 ${Math.max(11, size / 34)}px Georgia, serif`;
  ctx.fillText('N', size - 16, 20);
}

export function makeHud() {
  const mini = document.getElementById('minimap');
  const big = document.getElementById('bigmap');
  const els = {
    kicker: document.getElementById('mission-kicker'),
    text: document.getElementById('mission-text'),
    dist: document.getElementById('mission-dist'),
    coins: document.getElementById('coins'),
    clock: document.getElementById('clock'),
    timer: document.getElementById('timer'),
    speed: document.getElementById('speed'),
    speedNum: document.getElementById('speed-num'),
    prompt: document.getElementById('prompt'),
    toast: document.getElementById('toast'),
  };
  let toastUntil = 0;
  return {
    setMission(brief, targetName, metres) {
      els.kicker.textContent = brief.kicker;
      els.text.textContent = brief.text;
      els.dist.textContent = targetName ? `➤ ${targetName} · ${Math.round(metres)} m` : '';
    },
    setStats(coins, clockText, timerText) {
      els.coins.textContent = coins;
      els.clock.textContent = clockText;
      els.timer.textContent = timerText;
    },
    setSpeed(kmh) {
      els.speed.style.display = kmh === null ? 'none' : 'block';
      if (kmh !== null) els.speedNum.textContent = Math.round(Math.abs(kmh));
    },
    setPrompt(text) {
      els.prompt.style.display = text ? 'block' : 'none';
      if (text) els.prompt.textContent = text;
    },
    toast(text, now) {
      els.toast.textContent = text;
      els.toast.style.display = 'block';
      toastUntil = now + 3.4;
    },
    tick(now) {
      if (toastUntil && now > toastUntil) { els.toast.style.display = 'none'; toastUntil = 0; }
    },
    drawMaps(player, target, heading, bigOpen) {
      drawMap(mini.getContext('2d'), mini.width, player, target, heading, false);
      if (bigOpen) drawMap(big.getContext('2d'), big.width, player, target, heading, true);
    },
  };
}
