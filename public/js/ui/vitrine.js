// Vitrine 3D do inventário e da loja: arma girando e miniaturas das skins.
// Tem um renderer pequeno só dela, criado na primeira vez que uma dessas páginas abre.
import * as THREE from 'three';
import { buildGun } from '../gunskins.js';
import { makeFigure, setGun, animateSoldier, removeSoldier } from '../characters.js';
import { WEAPONS } from '../../shared/weapons.js';

let R = null, scene, cam, holder, gun = null, spinning = null;
function init() {
  if (R) return;
  R = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  R.toneMapping = THREE.NeutralToneMapping;
  R.domElement.className = 'gunView';
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(24, 2, 0.1, 30);
  scene.add(new THREE.HemisphereLight(0xeaf3f7, 0x8d8372, 2.6));
  const a = new THREE.DirectionalLight(0xfff0d8, 3), b = new THREE.DirectionalLight(0x9fd4ff, 1.8);
  a.position.set(-1, 2, 3); b.position.set(2, 1, -2); scene.add(a, b);
  holder = new THREE.Group(); scene.add(holder);
}
// põe a arma no centro, com comprimento ajustado para caber no quadro
function putGun(w, camo) {
  if (gun) holder.remove(gun);
  gun = buildGun(WEAPONS[w].id, camo, true);
  if (!gun) return 1;
  const box = new THREE.Box3().setFromObject(gun), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  const wrap = new THREE.Group(); gun.position.sub(c); wrap.add(gun); wrap.scale.setScalar(1 / s.x); gun = wrap;
  holder.add(wrap);
  return s.y / s.x;
}
function shoot(w, h, dist, y = 0) {
  R.setPixelRatio(1); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  cam.position.set(0, y, dist); cam.lookAt(0, y, 0);
  R.render(scene, cam);
  return R.domElement.toDataURL();
}

// ---------- Miniaturas: uma por quadro, para a página abrir sem travar
const cache = new Map(), queue = [];
let busy = false;
export function thumb(img, kind, a, b) {   // ('arma', índice da arma, skin) ou ('uni', uniforme)
  const key = `${kind}|${a}|${b}`;
  if (cache.has(key)) { img.src = cache.get(key); return; }
  queue.push({ img, kind, a, b, key });
  if (!busy) { busy = true; requestAnimationFrame(next); }
}
function next() {
  let q = queue.shift();
  while (q && !q.img.isConnected) q = queue.shift();   // a página já foi trocada
  if (!q) { busy = false; return; }
  init();
  if (!cache.has(q.key)) {
    const keep = spinning && { ...spinning }, rot = holder.rotation.y;
    let url;
    if (q.kind === 'arma') {
      const ratio = putGun(q.a, q.b); holder.rotation.set(0.12, -0.35, 0);
      url = shoot(320, 160, Math.max(1.35, ratio * 2.9));
    } else {
      if (gun) { holder.remove(gun); gun = null; }
      const m = makeFigure(scene, q.a); setGun(m, 0, 0);
      for (let i = 0; i < 12; i++) animateSoldier(m, { x: 0, y: 0, z: 0, yaw: Math.PI + 0.45, pitch: 0, ps: 0, lean: 0, alive: true }, 0, 0.1);
      m.marker.visible = false;
      url = shoot(320, 320, 3.1, 1.25);
      removeSoldier(m);
    }
    cache.set(q.key, url);
    if (keep) { putGun(keep.w, keep.camo); holder.rotation.set(0.1, rot, 0); draw(); }
  }
  q.img.src = cache.get(q.key);
  requestAnimationFrame(next);
}

// ---------- Prévia girando dentro de "el" (arrastar gira; solta e ela continua sozinha)
export function showGun(el, w, camo) {
  init();
  const rot = spinning ? holder.rotation.y : -0.5;
  spinning = { el, w, camo };
  el.prepend(R.domElement);
  putGun(w, camo); holder.rotation.set(0.1, rot, 0);
  if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); }
}
let running = false, last = 0, dragX = null;
function draw() {
  const el = spinning.el, w = el.clientWidth, h = el.clientHeight;
  if (!w || !h) return;
  R.setPixelRatio(Math.min(devicePixelRatio, 1.5)); R.setSize(w, h, false);
  cam.aspect = w / h; cam.updateProjectionMatrix();
  cam.position.set(0, 0, Math.max(1.5, 3.1 / cam.aspect * 1.5)); cam.lookAt(0, 0, 0);
  R.render(scene, cam);
}
function loop(now) {
  if (!spinning?.el.isConnected || !spinning.el.clientWidth) { running = false; spinning = null; return; }
  if (dragX === null) holder.rotation.y += Math.min(0.05, (now - last) / 1000) * 0.6;
  last = now;
  draw();
  requestAnimationFrame(loop);
}
addEventListener('pointerdown', e => { if (R && e.target === R.domElement) dragX = e.clientX; });
addEventListener('pointermove', e => { if (dragX !== null) { holder.rotation.y += (e.clientX - dragX) * 0.01; dragX = e.clientX; } });
addEventListener('pointerup', () => { dragX = null; });
