// Killcam: repete os últimos ~3,5 s do ponto de vista de quem matou, com o histórico enviado pelo servidor.
import * as THREE from 'three';
import { G, on, $, esc, playerName, angDiff } from './state.js';
import { camera } from './world.js';
import { POSTURES } from '../shared/map.js';
import { makeSoldier, setGun, animateSoldier, removeSoldier } from './characters.js';
import { tracer } from './fx.js';
import { shot } from './audio.js';
import { keys } from './player.js';

let data = null, startAt = 0, temps = new Map(), shotIdx = 0;
const LEN = 3.5;
on('kc', m => { data = m; startAt = G.nowS + 0.7; shotIdx = 0; });
on('sp', stop);
on('mapready', stop);
addEventListener('keydown', e => { if (G.killcam && e.code === 'Space') stop(); });

function stop() {
  if (G.killcam) for (const m of temps.values()) removeSoldier(m);
  temps.clear();
  data = null; G.killcam = false;
}
function sample(arr, rt) {
  if (!arr?.length) return null;
  if (rt <= arr[0][0]) return arr[0];
  for (let i = arr.length - 2; i >= 0; i--) {
    const a = arr[i], b = arr[i + 1];
    if (a[0] > rt) continue;
    const f = Math.min(1, (rt - a[0]) / Math.max(1e-6, b[0] - a[0]));
    if (!a[4] || !b[4]) return f < 0.5 ? a : b;
    return [rt, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f, b[4], a[5] + angDiff(a[5], b[5]) * f, a[6] + (b[6] - a[6]) * f, f < 0.5 ? a[7] : b[7]];
  }
  return arr[arr.length - 1];
}
export function updateKillcam(dt) {
  if (!data || G.me.alive) { if (G.killcam) stop(); return; }
  if (G.nowS < startAt) return;
  if (!G.killcam) {
    G.killcam = true;
    $('kcName').innerHTML = esc(playerName(data.k));
    // modelos temporários para quem não tem modelo (inclusive eu)
    for (const id of Object.keys(data.pl).map(Number)) {
      if (id === data.k) continue;
      const r = G.roster.find(x => x[0] === id);
      const m = makeSoldier(r ? r[1] : '?', r ? r[2] : 0, r ? r[14] : 0, false, r ? r[19] | 0 : 0, r ? r[20] | 0 : 0);
      setGun(m, r ? r[9] : 0, r ? r[20] | 0 : 0);
      temps.set(id, m);
    }
    for (const o of G.others.values()) o.model.root.visible = false;
  }
  const rt = G.nowS - startAt - LEN;
  if (rt > 0.6) { stop(); for (const o of G.others.values()) o.model.root.visible = true; return; }
  for (const [id, arr] of Object.entries(data.pl)) {
    const s = sample(arr, rt);
    if (!s) continue;
    const pid = Number(id);
    if (pid === data.k) {
      camera.position.set(s[1], s[2] + (POSTURES[s[7]]?.eye ?? 1.6), s[3]);
      camera.rotation.set(s[6], s[5], 0);
      continue;
    }
    const m = temps.get(pid);
    if (m) animateSoldier(m, { x: s[1], y: s[2], z: s[3], yaw: s[5], pitch: s[6], ps: s[7], alive: !!s[4], lean: 0 }, 0, dt);
  }
  while (shotIdx < data.sh.length && data.sh[shotIdx][0] <= rt) {
    const [, o, ends] = data.sh[shotIdx++];
    const from = new THREE.Vector3(camera.position.x, camera.position.y - 0.15, camera.position.z);
    for (const e of ends) tracer(from, new THREE.Vector3(...e));
    shot(0, o, true);
  }
}
