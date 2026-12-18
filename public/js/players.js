// Jogadores remotos: buffer de snapshots, interpolação no passado, animação, passos e marcações.
import { G, on, angDiff } from './state.js';
import { renderTime } from './net.js';
import { makeSoldier, setGun, animateSoldier, removeSoldier } from './characters.js';
import { groundMaterial } from '../shared/map.js';
import { footstep } from './audio.js';

function ensure(r) {
  const [id, name, color, , , , , , , , , , , , team] = r;
  const sk = r[19] | 0, cm = r[20] | 0;
  let o = G.others.get(id);
  const ally = G.teams && team === G.team;
  if (o && (o.team !== team || o.ally !== ally || o.sk !== sk || o.cm !== cm)) { removeSoldier(o.model); G.others.delete(id); o = null; }
  if (!o) {
    o = { id, name, team, ally, sk, cm, model: makeSoldier(name, color, team, ally, sk, cm), buf: [], c: null, alive: false, step: 0, lastPos: null, silent: false };
    G.others.set(id, o);
  }
  return o;
}
on('s', m => {
  const seen = new Set();
  for (const r of m.p) {
    const id = r[0];
    seen.add(id);
    if (id === G.myId) continue;
    const o = ensure(r);
    o.buf.push({ t: m.ts, x: r[3], y: r[4], z: r[5], yaw: r[6], pitch: r[7], alive: !!r[8], ps: r[15], lean: r[16] });
    if (o.buf.length > 40) o.buf.shift();
    o.w = r[9]; o.silent = !!(r[18] & 1); o.firing = !!(r[18] & 2); o.bot = !!r[12];
    setGun(o.model, o.w);
  }
  for (const [id, o] of G.others) if (!seen.has(id)) { removeSoldier(o.model); G.others.delete(id); }
});
on('mapready', () => { for (const o of G.others.values()) removeSoldier(o.model); G.others.clear(); });

function sampleAt(buf, rt) {
  if (!buf.length) return null;
  if (rt <= buf[0].t) return buf[0];
  const last = buf[buf.length - 1];
  if (rt >= last.t) return last;
  for (let i = buf.length - 2; i >= 0; i--) {
    const a = buf[i], b = buf[i + 1];
    if (a.t > rt) continue;
    if (a.alive !== b.alive || Math.hypot(b.x - a.x, b.z - a.z) > 6) return rt - a.t < (b.t - a.t) / 2 ? a : b;
    const f = (rt - a.t) / Math.max(1e-6, b.t - a.t);
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f, yaw: a.yaw + angDiff(a.yaw, b.yaw) * f,
             pitch: a.pitch + (b.pitch - a.pitch) * f, alive: b.alive, ps: f < 0.5 ? a.ps : b.ps, lean: a.lean + (b.lean - a.lean) * f };
  }
  return last;
}
// inimigos marcados pelo drone (meu time ou eu)
function droneActive() {
  return G.reveals.some(r => r[0] === 1 && (r[1] === G.myId || (G.teams && r[2] === G.team)));
}
export function updatePlayers(dt) {
  const rt = renderTime(), drone = droneActive();
  for (const o of G.others.values()) {
    while (o.buf.length > 2 && o.buf[1].t < rt - 0.5) o.buf.shift();
    const s = sampleAt(o.buf, rt);
    if (!s) continue;
    const prev = o.c;
    o.c = s; o.alive = s.alive;
    const sp = prev && s.alive ? Math.min(12, Math.hypot(s.x - prev.x, s.z - prev.z) / Math.max(dt, 1e-3)) : 0;
    // coronhada: o corpo se lança para a frente por um instante
    const ml = (G.nowS - (o.meleeAt ?? -9)) / 0.4;
    animateSoldier(o.model, ml < 1 ? { ...s, pitch: s.pitch - Math.sin(ml * Math.PI) * 0.6 } : s, sp, dt);
    o.model.marker.visible = drone && s.alive && !o.ally;
    // passos dos outros (o perk "Passos Leves" silencia)
    if (s.alive && sp > 1 && s.ps < 2 && !o.silent && Math.abs(s.y - (prev?.y ?? s.y)) < 0.3) {
      o.step += sp * dt;
      const len = sp > 6.5 ? 2.1 : 1.7;
      if (o.step > len) { o.step = 0; footstep(groundMaterial(s.x, s.y, s.z), [s.x, s.y + 0.1, s.z], (sp > 6.5 ? 1 : 0.6) * (s.ps === 1 ? 0.4 : 1), false); }
    }
  }
}
