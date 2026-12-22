// Sprays: tecla (padrão X) pinta o spray escolhido na parede ou no chão à frente. Um por jogador no mapa; o novo apaga o antigo.
import * as THREE from 'three';
import { G, on } from './state.js';
import { S } from './settings.js';
import { rayWorldHit } from '../shared/map.js';
import { scene, camera } from './world.js';
import { send } from './net.js';
import { sprayCanvas } from './perfil.js';
import { uiSfx } from './audio.js';

const geo = new THREE.PlaneGeometry(1.15, 1.15), tex = new Map(), pintados = new Map();
const texDe = i => { if (!tex.has(i)) { const t = new THREE.CanvasTexture(sprayCanvas(i)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; tex.set(i, t); } return tex.get(i); };
let podeEm = 0;
addEventListener('keydown', e => {
  if (e.code !== (S.keys.spray || 'KeyX') || e.repeat || !G.joined || G.typing || !G.me?.alive || G.killcam) return;
  if (performance.now() < podeEm) return;
  const o = camera.getWorldPosition(new THREE.Vector3()), d = camera.getWorldDirection(new THREE.Vector3());
  const h = rayWorldHit([o.x, o.y, o.z], [d.x, d.y, d.z], 4.5);
  if (!h.n || h.t >= 4.5 || h.mat === 'ar') return;
  podeEm = performance.now() + 4000;
  send({ t: 'spr', p: [o.x + d.x * h.t, o.y + d.y * h.t, o.z + d.z * h.t], n: h.n });
});
on('spr', m => {
  const velho = pintados.get(m.id); if (velho) { scene.remove(velho); velho.material.dispose(); }
  const mat = new THREE.MeshBasicMaterial({ map: texDe(m.i | 0), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, opacity: 0, toneMapped: false });
  const ms = new THREE.Mesh(geo, mat), n = new THREE.Vector3(...m.n), p = new THREE.Vector3(...m.p).addScaledVector(n, 0.015);
  ms.position.copy(p); ms.lookAt(p.clone().add(n));
  if (Math.abs(n.y) > 0.9) ms.rotation.z = Math.random() * 6.28;   // no chão gira à toa, na parede fica em pé
  ms.renderOrder = 2; ms.userData.nasce = performance.now();
  scene.add(ms); pintados.set(m.id, ms);
  if (m.id === G.myId) uiSfx('tick');
});
// aparece com um borrifo rápido
export function updateSprays() {
  const t = performance.now();
  for (const ms of pintados.values()) if (ms.material.opacity < 0.95) { const k = Math.min(1, (t - ms.userData.nasce) / 260); ms.material.opacity = 0.95 * k; ms.scale.setScalar(0.7 + 0.3 * k); }
}
on('mapready', () => { for (const ms of pintados.values()) { scene.remove(ms); ms.material.dispose(); } pintados.clear(); });
