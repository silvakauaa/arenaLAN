// Objetivos no mundo: bandeiras (Dominação), plaquetas (Confirmação), alvo de morteiro e marcadores na tela.
import * as THREE from 'three';
import { G, on, $ } from './state.js';
import { scene, camera } from './world.js';
import { WORLD } from '../shared/map.js';
import { COR_ALIADO, COR_INIMIGO } from './characters.js';

const corDe = time => (time === G.team ? COR_ALIADO : COR_INIMIGO);   // azul = nosso, coral = deles

const group = new THREE.Group();
scene.add(group);
let flagObjs = [];
const tagObjs = new Map();
const marks = [];

function clear() {
  for (const c of [...group.children]) group.remove(c);
  flagObjs = []; tagObjs.clear();
  $('objMarkers').innerHTML = '';
}
function buildFlags() {
  clear();
  if (G.mode !== 'dom') return;
  for (const F of WORLD.flags) {
    const g = new THREE.Group(); g.position.set(F.x, F.y, F.z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 3.2, 8), new THREE.MeshStandardMaterial({ color: 0xf6ead6, roughness: 0.7 }));
    pole.position.y = 1.6; pole.castShadow = true; g.add(pole);
    const clothMat = new THREE.MeshStandardMaterial({ color: 0xdddddd, side: THREE.DoubleSide, roughness: 0.9 });
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.7, 8, 1), clothMat);
    cloth.position.set(0.55, 2.8, 0); g.add(cloth);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xdddddd, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.8, 4, 48), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; g.add(ring);
    const capMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false });
    const cap = new THREE.Mesh(new THREE.RingGeometry(0.2, 3.8, 48, 1, 0, 0.01), capMat); cap.rotation.x = -Math.PI / 2; cap.position.y = 0.03; g.add(cap);
    group.add(g);
    const el = document.createElement('div'); el.className = 'objMark'; el.textContent = F.name; $('objMarkers').appendChild(el);
    flagObjs.push({ F, g, cloth, clothMat, ringMat, cap, capMat, el, lastP: -1 });
  }
}
on('mapready', buildFlags);

const tagGeo = new THREE.BoxGeometry(0.22, 0.32, 0.03);
on('mort', m => {
  const ring = new THREE.Mesh(new THREE.RingGeometry(6, 6.5, 48), new THREE.MeshBasicMaterial({ color: COR_INIMIGO, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(m.x, Math.max(0, 40 - 40) + 0.08, m.z);
  group.add(ring);
  marks.push({ obj: ring, until: G.nowS + 4.8 });
});

const _p = new THREE.Vector3();
// O marcador não entra embaixo do HUD: placar em cima, vida e munição embaixo, minimapa no canto. Medidas em rem, como no CSS.
let rem = 16;
const medeRem = () => { rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; };
addEventListener('resize', medeRem); medeRem();
function screenMark(el, x, y, z, extra = '') {
  _p.set(x, y, z).project(camera);
  const behind = _p.z > 1;
  let sx = (_p.x * 0.5 + 0.5) * innerWidth, sy = (-_p.y * 0.5 + 0.5) * innerHeight;
  if (behind) { sx = innerWidth - sx; sy = innerHeight; }
  sx = Math.max(30, Math.min(innerWidth - 30, sx)); sy = Math.max(7 * rem, Math.min(innerHeight - (sx > innerWidth - 17 * rem ? 19 : 9) * rem, sy));
  if (sx < 17 * rem && sy < 17 * rem) { if (17 * rem - sx < 17 * rem - sy) sx = 17 * rem; else sy = 17 * rem; }
  el.style.transform = `translate(${sx}px, ${sy}px)`;
  const d = Math.hypot(x - camera.position.x, z - camera.position.z);
  el.dataset.d = `${d.toFixed(0)}m${extra}`;
}
export function updateObjectives(dt) {
  const t = G.nowS;
  flagObjs.forEach((o, i) => {
    const f = G.flags[i] || [0, 0, 0, 0];
    const col = f[0] ? corDe(f[0]) : 0xfff2e2;
    o.clothMat.color.set(col); o.ringMat.color.set(col);
    // tecido balançando
    const pos = o.cloth.geometry.attributes.position;
    for (let k = 0; k < pos.count; k++) { const x = pos.getX(k) + 0.55; pos.setZ(k, Math.sin(t * 4 + x * 5) * 0.08 * x); }
    pos.needsUpdate = true;
    if (Math.abs(f[2] - o.lastP) > 1) {
      o.lastP = f[2];
      o.cap.geometry.dispose();
      o.cap.geometry = new THREE.RingGeometry(0.2, 3.8, 48, 1, 0, Math.max(0.01, f[2] / 100 * Math.PI * 2));
    }
    o.capMat.color.set(f[1] ? corDe(f[1]) : 0xffffff);
    o.el.style.setProperty('--c', '#' + new THREE.Color(col).getHexString());
    o.el.classList.toggle('contest', !!f[3]);
    screenMark(o.el, o.F.x, o.F.y + 3.5, o.F.z);
  });
  // plaquetas da Confirmação
  if (G.mode === 'kc') {
    const seen = new Set();
    for (const tg of G.tags) {
      seen.add(tg[0]);
      let m = tagObjs.get(tg[0]);
      if (!m) {
        m = new THREE.Mesh(tagGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.8, roughness: 0.3, emissive: 0x000000 }));
        m.position.set(tg[1], tg[2], tg[3]); group.add(m); tagObjs.set(tg[0], m);
      }
      const ally = tg[4] === G.team;
      m.material.color.set(ally ? COR_ALIADO : COR_INIMIGO); m.material.emissive.set(ally ? 0x10306a : 0x6a1a10);
      m.rotation.y = t * 2.5; m.position.y = tg[2] + Math.sin(t * 3 + tg[0]) * 0.08;
    }
    for (const [id, m] of tagObjs) if (!seen.has(id)) { group.remove(m); tagObjs.delete(id); }
  }
  for (let i = marks.length - 1; i >= 0; i--) {
    const mk = marks[i];
    mk.obj.material.opacity = 0.5 + Math.sin(t * 10) * 0.3;
    if (t > mk.until) { group.remove(mk.obj); marks.splice(i, 1); }
  }
}
