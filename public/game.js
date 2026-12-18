// Cliente do Arena LAN (Three.js). Movimento local; o tiro é enviado ao servidor, que decide o acerto
// rebobinando as posições (lag compensation). Os outros jogadores são interpolados INTERP_DELAY no passado.
import * as THREE from 'three';
import { BOXES, WEAPONS, PLAYER_COLORS, EYE, GRAVITY, ARENA, move, rayWorld, rayBox, playerBoxes,
         PROTO, INTERP_DELAY } from './shared/map.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hex = c => '#' + c.toString(16).padStart(6, '0');
const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

// ---------- Menu / configurações
const cfg = JSON.parse(localStorage.getItem('arena-cfg') || '{}');
let sens = cfg.sens ?? 1;
let colorIdx = cfg.color ?? Math.floor(Math.random() * PLAYER_COLORS.length);
$('name').value = cfg.name || 'Jogador' + Math.floor(Math.random() * 900 + 100);
PLAYER_COLORS.forEach((c, i) => {
  const d = document.createElement('div');
  d.className = 'sw' + (i === colorIdx ? ' on' : '');
  d.style.background = hex(c);
  d.onclick = () => { colorIdx = i; document.querySelectorAll('.sw').forEach((e, j) => e.classList.toggle('on', j === i)); };
  $('swatches').appendChild(d);
});
$('sens').value = sens; $('sensv').textContent = sens.toFixed(2);
$('sens').oninput = e => { sens = +e.target.value; $('sensv').textContent = sens.toFixed(2); };

// ---------- Renderização
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fd3ff);
scene.fog = new THREE.Fog(0x8fd3ff, 70, 170);
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.03, 400);
camera.rotation.order = 'YXZ';
scene.add(camera);
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

scene.add(new THREE.HemisphereLight(0xffffff, 0x6d8f5a, 1.4));
const sun = new THREE.DirectionalLight(0xfff4e0, 2.2);
sun.position.set(30, 60, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, far: 160 });
sun.shadow.bias = -0.0005;
scene.add(sun);

// chão quadriculado
{
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#7cc46a'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#74bb62'; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(ARENA / 2, ARENA / 2);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(ARENA * 2, ARENA * 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  scene.add(ground);
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ color: 0x5f9e52 }));
  outside.rotation.x = -Math.PI / 2; outside.position.y = -0.05;
  scene.add(outside);
}
// caixas do mapa
{
  const mats = new Map();
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22 });
  for (const b of BOXES) {
    if (!mats.has(b[6])) mats.set(b[6], new THREE.MeshStandardMaterial({ color: b[6], roughness: 0.85 }));
    const geo = new THREE.BoxGeometry(b[3] - b[0], b[4] - b[1], b[5] - b[2]);
    const m = new THREE.Mesh(geo, mats.get(b[6]));
    m.position.set((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
    e.position.copy(m.position);
    scene.add(e);
  }
}
// nuvens decorativas
{
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  for (let i = 0; i < 18; i++) {
    const g = new THREE.Group();
    for (let j = 0; j < 4; j++) {
      const s = 4 + Math.random() * 5;
      const m = new THREE.Mesh(new THREE.BoxGeometry(s * 1.6, s * 0.6, s), mat);
      m.position.set(j * 4 - 6, Math.random(), Math.random() * 3);
      g.add(m);
    }
    const a = Math.random() * Math.PI * 2, r = 90 + Math.random() * 60;
    g.position.set(Math.cos(a) * r, 35 + Math.random() * 20, Math.sin(a) * r);
    scene.add(g);
  }
}

// ---------- Arma em primeira pessoa
const gunMat = new THREE.MeshStandardMaterial({ color: 0x2b2d31, roughness: 0.45, metalness: 0.4 });
const accMat = new THREE.MeshStandardMaterial({ color: 0xf4a261, roughness: 0.6 });
function part(g, w, h, d, x, y, z, m) {
  const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  me.position.set(x, y, z); g.add(me); return me;
}
const vm = new THREE.Group();
camera.add(vm);
const VM_BASE = new THREE.Vector3(0.22, -0.2, -0.38), VM_AIM = new THREE.Vector3(0, -0.135, -0.3);
vm.position.copy(VM_BASE);
const guns = [
  g => { part(g, 0.08, 0.1, 0.6, 0, 0, -0.2, gunMat); part(g, 0.06, 0.16, 0.08, 0, -0.11, -0.12, accMat);
         part(g, 0.07, 0.09, 0.22, 0, -0.02, 0.18, accMat); part(g, 0.03, 0.03, 0.22, 0, 0.02, -0.6, gunMat);
         part(g, 0.02, 0.04, 0.04, 0, 0.07, -0.05, gunMat); return -0.72; },
  g => { part(g, 0.12, 0.12, 0.5, 0, 0, -0.18, gunMat); part(g, 0.05, 0.05, 0.4, 0, 0.03, -0.6, gunMat);
         part(g, 0.1, 0.08, 0.2, 0, -0.06, -0.48, accMat); part(g, 0.09, 0.12, 0.2, 0, -0.04, 0.16, accMat); return -0.8; },
  g => { part(g, 0.07, 0.09, 0.75, 0, 0, -0.25, gunMat); part(g, 0.025, 0.025, 0.45, 0, 0.01, -0.84, gunMat);
         part(g, 0.06, 0.06, 0.28, 0, 0.09, -0.2, accMat); part(g, 0.07, 0.11, 0.24, 0, -0.03, 0.2, accMat); return -1.06; },
].map(build => {
  const g = new THREE.Group();
  const tip = build(g);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.02, tip); g.add(muzzle);
  g.traverse(o => { if (o.isMesh) o.renderOrder = 10; });
  g.visible = false; vm.add(g);
  return { g, muzzle };
});
const flash = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd166 }));
flash.visible = false;
scene.add(flash);
const flashLight = new THREE.PointLight(0xffc060, 0, 8);
scene.add(flashLight);

// ---------- Modelos dos outros jogadores
function nameSprite(text, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 30px Segoe UI, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.7)'; g.strokeText(text, 128, 32);
  g.fillStyle = hex(color); g.fillText(text, 128, 32);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  s.scale.set(2, 0.5, 1); s.position.y = 2.25;
  return s;
}
const skinMat = new THREE.MeshStandardMaterial({ color: 0xffd2a6, roughness: 0.8 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x2f3440, roughness: 0.8 });
function makeModel(name, colorIdx) {
  const color = PLAYER_COLORS[colorIdx] ?? 0xffffff;
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
  const g = new THREE.Group();
  const legL = new THREE.Group(), legR = new THREE.Group();
  legL.position.set(-0.15, 0.8, 0); legR.position.set(0.15, 0.8, 0);
  part(legL, 0.25, 0.8, 0.3, 0, -0.4, 0, darkMat); part(legR, 0.25, 0.8, 0.3, 0, -0.4, 0, darkMat);
  g.add(legL, legR);
  part(g, 0.72, 0.66, 0.42, 0, 1.13, 0, mat);
  const head = new THREE.Group(); head.position.y = 1.46; g.add(head);
  part(head, 0.46, 0.46, 0.46, 0, 0.2, 0, skinMat);
  part(head, 0.38, 0.12, 0.05, 0, 0.24, -0.24, darkMat);           // visor
  part(head, 0.5, 0.14, 0.5, 0, 0.45, 0, mat);                     // boné
  const arm = new THREE.Group(); arm.position.set(0.25, 1.3, -0.1); g.add(arm);
  part(arm, 0.14, 0.14, 0.5, 0, -0.05, -0.2, mat);
  part(arm, 0.1, 0.14, 0.7, 0.05, 0, -0.45, darkMat);              // arma
  const tip = new THREE.Object3D(); tip.position.set(0.05, 0, -0.85); arm.add(tip);
  g.add(nameSprite(name, color));
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  scene.add(g);
  return { g, legL, legR, head, arm, tip };
}

// ---------- Efeitos
const fx = [];
const impactGeo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
function tracer(a, b, color = 0xfff3b0) {
  const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
  const l = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 }));
  scene.add(l); fx.push({ o: l, life: 0.08, max: 0.08, own: true });
}
function impact(p) {
  const m = new THREE.Mesh(impactGeo, new THREE.MeshBasicMaterial({ color: 0x3a3a3a, transparent: true }));
  m.position.copy(p); scene.add(m); fx.push({ o: m, life: 1.2, max: 1.2, own: false });
}
function updateFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i];
    f.life -= dt;
    f.o.material.opacity = Math.max(0, f.life / f.max);
    if (f.life <= 0) {
      scene.remove(f.o); f.o.material.dispose(); if (f.own) f.o.geometry.dispose();
      fx.splice(i, 1);
    }
  }
}

// ---------- Áudio sintetizado
let actx = null;
const noiseBufs = [];
function audio() { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); return actx; }
function shotSound(w, vol = 1) {
  if (!actx || vol < 0.02) return;
  const a = actx;
  if (!noiseBufs[w]) {
    const dur = [0.14, 0.32, 0.45][w], pw = [3.5, 2, 2.4][w];
    const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, pw);
    noiseBufs[w] = buf;
  }
  const src = a.createBufferSource(); src.buffer = noiseBufs[w];
  const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = [2600, 1400, 3200][w] * (0.4 + 0.6 * vol);
  const g = a.createGain(); g.gain.value = 0.4 * vol;
  src.connect(f).connect(g).connect(a.destination); src.start();
}
function blip(freq, dur = 0.06, vol = 0.15) {
  if (!actx) return;
  const o = actx.createOscillator(), g = actx.createGain();
  o.frequency.value = freq; o.type = 'square';
  g.gain.setValueAtTime(vol, actx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + dur);
  o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + dur);
}

// ---------- Estado local
const me = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, ground: true, alive: false, hp: 100 };
const others = new Map();
let myId = 0, joined = false, locked = false, ws = null, scoreLimit = 25;
let roster = [], matchState = 'play', timeLeft = 300, endInfo = null;
let deathAt = 0, deathBy = '';
const keys = {};
const ammo = WEAPONS.map(w => w.mag);
let cur = 0, nextShot = 0, reloadEnd = 0, reloadWeapon = 0, switchEnd = 0, trigger = false, aiming = false;
let recoil = 0, kick = 0, bobT = 0, lastSend = 0, nowS = 0;
guns[0].g.visible = true;

// ---------- Rede
function send(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }
function connect() {
  const name = $('name').value.trim() || 'Jogador';
  localStorage.setItem('arena-cfg', JSON.stringify({ name, color: colorIdx, sens }));
  ws = new WebSocket(`ws://${location.host}`);
  ws.onopen = () => send({ t: 'join', v: PROTO, name, color: colorIdx });
  ws.onmessage = e => { try { onMsg(JSON.parse(e.data)); } catch (err) { console.error(err); } };
  ws.onclose = () => {
    joined = false; clockOff = null;
    document.exitPointerLock?.();
    $('menu').classList.remove('hide'); $('hud').classList.add('hide');
    if (!$('err').textContent)
      $('err').textContent = 'Conexão com o servidor perdida. Verifique se o servidor está aberto e clique em JOGAR.';
  };
}
// Relógio do servidor estimado a partir dos snapshots (ts = instante do servidor em que o estado valia).
// Sobe na hora quando chega um snapshot "mais rápido" e desce devagar, absorvendo o jitter da rede.
let clockOff = null, ping = 0;
const localNow = () => performance.now() / 1000;
const serverNow = () => localNow() + (clockOff ?? 0);
const renderTime = () => serverNow() - INTERP_DELAY;
setInterval(() => { if (joined) send({ t: 'pi', c: performance.now() }); }, 2000);
function playerName(id) { const p = roster.find(r => r[0] === id); return p ? p[1] : '?'; }
function playerColor(id) { const p = roster.find(r => r[0] === id); return p ? hex(PLAYER_COLORS[p[2]]) : '#fff'; }

function onMsg(m) {
  switch (m.t) {
    case 'w':
      myId = m.id; joined = true; scoreLimit = m.lim || 25;
      $('menu').classList.add('hide'); $('hud').classList.remove('hide'); $('err').textContent = '';
      break;
    case 's': onSnapshot(m); break;
    case 'po': ping = Math.round(performance.now() - m.c); break;
    case 'cor':   // o servidor recusou nosso movimento (anti-speedhack): volta para a posição dele
      Object.assign(me.pos, { x: m.x, y: m.y, z: m.z }); Object.assign(me.vel, { x: 0, y: 0, z: 0 });
      break;
    case 'err':
      $('err').textContent = m.m;
      ws.close();
      break;
    case 'sp':
      Object.assign(me.pos, { x: m.x, y: m.y, z: m.z }); Object.assign(me.vel, { x: 0, y: 0, z: 0 });
      me.yaw = m.yaw; me.pitch = 0; me.alive = true; me.hp = 100;
      WEAPONS.forEach((w, i) => { ammo[i] = w.mag; });
      reloadEnd = 0; $('death').classList.add('hide');
      break;
    case 'fx': {
      const o = others.get(m.i);
      const from = new THREE.Vector3(...m.o);
      if (o && o.alive) o.model.tip.getWorldPosition(from);
      for (const e of m.e) tracer(from, new THREE.Vector3(...e), 0xffe0a0);
      const d = Math.hypot(m.o[0] - me.pos.x, m.o[2] - me.pos.z);
      shotSound(m.w, clamp(1 - d / 90, 0, 0.8));
      break;
    }
    case 'dmg': {
      me.hp = m.hp;
      $('vig').style.transition = 'none'; $('vig').style.opacity = 1;
      requestAnimationFrame(() => { $('vig').style.transition = 'opacity .6s'; $('vig').style.opacity = 0; });
      const rel = Math.atan2(-(m.fx - me.pos.x), -(m.fz - me.pos.z)) - me.yaw;
      const dd = $('dmgdir');
      dd.style.transform = `rotate(${-rel}rad)`;
      dd.style.transition = 'none'; dd.style.opacity = 1;
      requestAnimationFrame(() => { dd.style.transition = 'opacity 1s'; dd.style.opacity = 0; });
      blip(140, 0.08, 0.12);
      break;
    }
    case 'hm': {
      const h = $('hit');
      h.classList.toggle('head', !!m.hd || !!m.k);
      h.classList.add('show');
      setTimeout(() => h.classList.remove('show'), 90);
      blip(m.k ? 1200 : m.hd ? 1500 : 900, m.k ? 0.15 : 0.05, 0.08);
      break;
    }
    case 'kill': {
      const w = WEAPONS[m.w]?.name || '';
      feed(`<span style="color:${playerColor(m.k)}">${esc(playerName(m.k))}</span><span class="w">[${w}${m.hd ? ' · HS' : ''}]</span>` +
           `<span style="color:${playerColor(m.v)}">${esc(playerName(m.v))}</span>`, m.k === myId || m.v === myId);
      if (m.v === myId) {
        me.alive = false; deathAt = nowS; deathBy = playerName(m.k); trigger = false; aiming = false;
        $('death').classList.remove('hide');
        $('deathby').innerHTML = `Eliminado por <b style="color:${playerColor(m.k)}">${esc(deathBy)}</b>`;
      }
      break;
    }
    case 'msg': feed(esc(m.m), false); break;
    case 'end':
      endInfo = m; me.alive = false; $('death').classList.add('hide');
      break;
    case 'start': endInfo = null; break;
  }
}
function feed(html, mine) {
  const d = document.createElement('div');
  d.innerHTML = html; if (mine) d.className = 'me';
  $('feed').prepend(d);
  while ($('feed').children.length > 6) $('feed').lastChild.remove();
  setTimeout(() => d.remove(), 6000);
}
function onSnapshot(m) {
  roster = m.p; matchState = m.st; timeLeft = m.tl;
  const off = m.ts - localNow();
  if (clockOff === null || off > clockOff) clockOff = off; else clockOff += (off - clockOff) * 0.01;
  const seen = new Set();
  for (const a of m.p) {
    const [id, name, color, x, y, z, yaw, pitch, alive, w] = a;
    seen.add(id);
    if (id === myId) continue;
    let o = others.get(id);
    if (!o) {
      o = { model: makeModel(name, color), buf: [], c: { x, y, z, yaw, pitch }, alive: false, phase: 0 };
      others.set(id, o);
    }
    o.buf.push({ t: m.ts, x, y, z, yaw, pitch, alive: !!alive });
    if (o.buf.length > 40) o.buf.shift();
    o.w = w;
  }
  for (const [id, o] of others) if (!seen.has(id)) { scene.remove(o.model.g); others.delete(id); }
}
// Estado de um jogador remoto no instante rt, interpolado entre os dois snapshots que o cercam.
const angLerp = (a, b, f) => a + ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI) * f;
function sampleAt(buf, rt) {
  if (!buf.length) return null;
  if (rt <= buf[0].t) return buf[0];
  const last = buf[buf.length - 1];
  if (rt >= last.t) return last;   // sem extrapolar: segura o último estado conhecido
  for (let i = buf.length - 2; i >= 0; i--) {
    const a = buf[i], b = buf[i + 1];
    if (a.t > rt) continue;
    // morreu/renasceu ou teletransporte: não interpola
    if (a.alive !== b.alive || Math.hypot(b.x - a.x, b.z - a.z) > 6) return rt - a.t < (b.t - a.t) / 2 ? a : b;
    const f = (rt - a.t) / Math.max(1e-6, b.t - a.t);
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f,
             yaw: angLerp(a.yaw, b.yaw, f), pitch: a.pitch + (b.pitch - a.pitch) * f, alive: b.alive };
  }
  return last;
}

// ---------- Entrada
$('play').onclick = () => {
  audio();
  renderer.domElement.requestPointerLock();
  if (!ws || ws.readyState > 1) connect();
};
$('pause').onclick = () => renderer.domElement.requestPointerLock();
renderer.domElement.addEventListener('click', () => { if (joined && !locked) renderer.domElement.requestPointerLock(); });
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === renderer.domElement;
  $('pause').classList.toggle('hide', locked || !joined);
  if (!locked) { trigger = false; aiming = false; for (const k in keys) keys[k] = false; }
});
document.addEventListener('mousemove', e => {
  if (!locked || !me.alive) return;
  const z = camera.fov / 75;
  me.yaw -= e.movementX * 0.0022 * sens * z;
  me.pitch = clamp(me.pitch - e.movementY * 0.0022 * sens * z, -1.54, 1.54);
});
document.addEventListener('mousedown', e => {
  if (!locked) return;
  if (e.button === 0) { trigger = true; shoot(); }
  if (e.button === 2) aiming = true;
});
document.addEventListener('mouseup', e => { if (e.button === 0) trigger = false; if (e.button === 2) aiming = false; });
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('wheel', e => { if (locked) switchTo((cur + (e.deltaY > 0 ? 1 : 2)) % 3); });
document.addEventListener('keydown', e => {
  if (!joined) return;
  if (e.code === 'Tab') e.preventDefault();
  keys[e.code] = true;
  if (!locked) return;
  if (e.code === 'Digit1') switchTo(0);
  if (e.code === 'Digit2') switchTo(1);
  if (e.code === 'Digit3') switchTo(2);
  if (e.code === 'KeyR') startReload();
});
document.addEventListener('keyup', e => { keys[e.code] = false; });

// ---------- Armas
function switchTo(i) {
  if (i === cur || !WEAPONS[i]) return;
  cur = i; reloadEnd = 0; switchEnd = nowS + 0.35;
  guns.forEach((g, j) => { g.g.visible = j === i; });
}
function startReload() {
  if (!me.alive || reloadEnd || ammo[cur] === WEAPONS[cur].mag) return;
  reloadEnd = nowS + WEAPONS[cur].reload; reloadWeapon = cur;
  send({ t: 'rl', w: cur });
  blip(300, 0.05, 0.05);
}
const _dir = new THREE.Vector3(), _right = new THREE.Vector3(), _up = new THREE.Vector3(), _v = new THREE.Vector3();
function shoot() {
  const W = WEAPONS[cur];
  if (!me.alive || matchState !== 'play' || nowS < nextShot || reloadEnd || nowS < switchEnd) return;
  if (ammo[cur] <= 0) { startReload(); return; }
  ammo[cur]--; nextShot = nowS + W.rate;
  const pitch = me.pitch + recoil;
  _dir.set(-Math.sin(me.yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(me.yaw) * Math.cos(pitch)).normalize();
  _right.set(Math.cos(me.yaw), 0, -Math.sin(me.yaw));
  _up.crossVectors(_right, _dir).normalize();
  let spread = W.spread;
  if (aiming) spread = cur === 2 ? 0 : spread * 0.45;
  const hs = Math.hypot(me.vel.x, me.vel.z);
  if (hs > 1) spread += cur === 2 ? 0.04 : 0.012;
  if (!me.ground) spread += 0.035;
  const o = [me.pos.x, me.pos.y + EYE, me.pos.z];
  camera.updateMatrixWorld(true);
  const muzzle = new THREE.Vector3();
  if (cur === 2 && aiming) muzzle.set(o[0], o[1] - 0.1, o[2]); else guns[cur].muzzle.getWorldPosition(muzzle);
  // As direções vão para o servidor, que decide o acerto. Aqui só desenhamos o efeito (tracer/impacto),
  // parando o tracer no jogador que estamos vendo — a confirmação vem pelo hitmarker do servidor.
  const dirs = [];
  for (let p = 0; p < W.pellets; p++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread;
    _v.copy(_dir).addScaledVector(_right, Math.cos(a) * r).addScaledVector(_up, Math.sin(a) * r).normalize();
    const d = [_v.x, _v.y, _v.z];
    dirs.push(d.map(v => Math.round(v * 1e5) / 1e5));
    const wall = rayWorld(o, d, W.range);
    let best = wall, hitPlayer = false;
    for (const other of others.values()) {
      if (!other.alive) continue;
      for (const hb of playerBoxes(other.c.x, other.c.y, other.c.z)) {
        const t = rayBox(o, d, hb.b);
        if (t !== null && t < best) { best = t; hitPlayer = true; }
      }
    }
    const end = new THREE.Vector3(o[0] + d[0] * best, o[1] + d[1] * best, o[2] + d[2] * best);
    if (!hitPlayer && wall < W.range) impact(end);
    tracer(muzzle, end);
  }
  send({ t: 'sh', w: cur, o: o.map(v => Math.round(v * 1000) / 1000), d: dirs, rt: +renderTime().toFixed(4) });
  recoil += W.kick; kick = 1;
  flash.position.copy(muzzle); flash.visible = !(cur === 2 && aiming);
  flashLight.position.copy(muzzle); flashLight.intensity = 3;
  setTimeout(() => { flash.visible = false; flashLight.intensity = 0; }, 45);
  shotSound(cur, 1);
  if (ammo[cur] === 0) setTimeout(startReload, 150);
}

// ---------- Loop
function updateLocal(dt) {
  if (reloadEnd && nowS >= reloadEnd) { ammo[reloadWeapon] = WEAPONS[reloadWeapon].mag; reloadEnd = 0; }
  if (trigger && WEAPONS[cur].auto) shoot();
  const active = me.alive && locked && matchState === 'play';
  const f = active ? (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) : 0;
  const s = active ? (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) : 0;
  const sy = Math.sin(me.yaw), cy = Math.cos(me.yaw);
  let wx = -sy * f + cy * s, wz = -cy * f - sy * s;
  const L = Math.hypot(wx, wz);
  if (L > 0) { wx /= L; wz /= L; }
  let speed = keys.ShiftLeft && f > 0 && !aiming ? 10 : 6.5;
  if (aiming) speed *= 0.55;
  const k = 1 - Math.exp(-dt * (me.ground ? 14 : 2.5));
  me.vel.x += (wx * speed - me.vel.x) * k;
  me.vel.z += (wz * speed - me.vel.z) * k;
  if (active && keys.Space && me.ground) { me.vel.y = 8.2; me.ground = false; }
  if (!me.alive) { me.vel.x = me.vel.z = 0; }
  const steps = 2;
  for (let i = 0; i < steps; i++) {
    me.vel.y -= GRAVITY * dt / steps;
    me.ground = move(me.pos, me.vel, dt / steps);
  }
  if (me.alive && nowS - lastSend > 0.05) {
    lastSend = nowS;
    send({ t: 'st', x: +me.pos.x.toFixed(3), y: +me.pos.y.toFixed(3), z: +me.pos.z.toFixed(3),
           yw: +me.yaw.toFixed(3), pt: +me.pitch.toFixed(3), w: cur });
  }
  // câmera, zoom e arma
  recoil *= Math.exp(-dt * 9);
  kick *= Math.exp(-dt * 18);
  const targetFov = aiming && me.alive ? WEAPONS[cur].zoom : 75;
  camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-dt * 16));
  camera.updateProjectionMatrix();
  const hs = Math.hypot(me.vel.x, me.vel.z);
  if (me.ground) bobT += dt * hs * 1.6;
  const base = aiming ? VM_AIM : VM_BASE;
  const bob = aiming ? 0.15 : 1;
  vm.position.set(base.x + Math.sin(bobT) * 0.012 * bob, base.y + Math.abs(Math.cos(bobT)) * 0.014 * bob, base.z + kick * 0.07);
  let rx = kick * 0.12;
  if (reloadEnd) rx -= Math.sin(clamp(1 - (reloadEnd - nowS) / WEAPONS[reloadWeapon].reload, 0, 1) * Math.PI) * 0.7;
  if (nowS < switchEnd) rx -= (switchEnd - nowS) * 2;
  vm.rotation.x = rx;
  const scoped = aiming && cur === 2 && me.alive && camera.fov < 35;
  vm.visible = me.alive && !scoped;
  $('scope').classList.toggle('hide', !scoped);
  $('cross').classList.toggle('hide', scoped);
  camera.position.set(me.pos.x, me.pos.y + EYE, me.pos.z);
  camera.rotation.set(me.pitch + recoil, me.yaw, 0);
}
function updateOthers(dt) {
  const rt = renderTime();
  for (const o of others.values()) {
    while (o.buf.length > 2 && o.buf[1].t < rt - 0.5) o.buf.shift();   // descarta o que ficou velho
    const s = sampleAt(o.buf, rt);
    if (!s) continue;
    const px = o.c.x, pz = o.c.z;
    o.c = { x: s.x, y: s.y, z: s.z, yaw: s.yaw, pitch: s.pitch };
    o.alive = s.alive;
    const m = o.model;
    m.g.visible = o.alive;
    m.g.position.set(o.c.x, o.c.y, o.c.z);
    m.g.rotation.y = o.c.yaw;
    const sp = Math.min(12, Math.hypot(o.c.x - px, o.c.z - pz) / Math.max(dt, 1e-3));
    o.phase += dt * sp * 1.8;
    const sw = Math.sin(o.phase) * 0.7 * Math.min(1, sp / 4);
    m.legL.rotation.x = sw; m.legR.rotation.x = -sw;
    m.head.rotation.x = clamp(o.c.pitch, -0.6, 0.6);
    m.arm.rotation.x = clamp(o.c.pitch, -1.2, 1.2);
  }
}

const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
function renderBoard(title) {
  $('boardtitle').textContent = title;
  const rows = [...roster].sort((a, b) => b[10] - a[10] || a[11] - b[11]);
  $('boardbody').innerHTML = rows.map(r =>
    `<tr class="${r[0] === myId ? 'me' : ''}"><td><span class="dot" style="background:${hex(PLAYER_COLORS[r[2]])}"></span>${esc(r[1])}${r[12] ? ' <small style="opacity:.5">BOT</small>' : ''}</td>` +
    `<td class="n">${r[10]}</td><td class="n">${r[11]}</td></tr>`).join('');
}
function updateHud() {
  if (!joined) return;
  $('hpnum').textContent = Math.max(0, Math.round(me.hp));
  $('hpfill').style.width = clamp(me.hp, 0, 100) + '%';
  $('hpfill').style.background = me.hp > 50 ? 'linear-gradient(90deg,#06d6a0,#8ac926)' : me.hp > 25 ? '#ffd166' : '#ef476f';
  $('ammo').innerHTML = `${ammo[cur]} <small>/ ${WEAPONS[cur].mag}</small>`;
  $('wname').textContent = WEAPONS[cur].name;
  [...$('slots').children].forEach((s, i) => s.classList.toggle('on', i === cur));
  $('reload').classList.toggle('hide', !reloadEnd);
  $('timer').textContent = matchState === 'play' ? fmt(timeLeft) : 'FIM';
  const lead = [...roster].sort((a, b) => b[10] - a[10])[0];
  const mine = roster.find(r => r[0] === myId);
  $('lead').textContent = `Líder: ${lead ? lead[1] + ' (' + lead[10] + ')' : '-'}  ·  Você: ${mine ? mine[10] : 0}/${scoreLimit}  ·  ${ping} ms`;
  if (!me.alive && !endInfo) $('deatht').textContent = `Renascendo em ${Math.max(0, Math.ceil(3 - (nowS - deathAt)))}s`;
  if (endInfo) { $('board').classList.remove('hide'); renderBoard(`🏆 Vencedor: ${endInfo.win} — nova partida em ${timeLeft}s`); }
  else if (keys.Tab) { $('board').classList.remove('hide'); renderBoard('Placar'); }
  else $('board').classList.add('hide');
}

let lastT = performance.now();
function frame() {
  requestAnimationFrame(frame);
  const t = performance.now();
  const dt = Math.min(0.05, (t - lastT) / 1000);
  lastT = t; nowS = t / 1000;
  if (joined) { updateLocal(dt); updateOthers(dt); }
  else { vm.visible = false; const a = nowS * 0.05; camera.position.set(Math.sin(a) * 45, 22, Math.cos(a) * 45); camera.lookAt(0, 0, 0); }
  updateFx(dt);
  updateHud();
  renderer.render(scene, camera);
}
frame();
