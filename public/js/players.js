// Jogadores remotos: buffer de snapshots, interpolação no passado, animação, passos e marcações.
import { G, on } from './state.js';
import { sampleAt, mostra } from './interpola.js';
import { renderTime } from './net.js';
import { makeSoldier, setGun, setAttachments, animateSoldier, removeSoldier, atinge, atira, recarrega, golpeia, setKnife, preparaTombo } from './characters.js';
import { WEAPONS, CAMOS, colecaoDe } from '../shared/weapons.js';
import { groundMaterial } from '../shared/map.js';
import { footstep } from './audio.js';
import { abate, finalizador } from './fx.js';
import { ligado } from './efeitos.js';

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
    o.w = r[9]; o.silent = !!(r[18] & 1); o.model.protegido = !!(r[18] & 8); o.firing = !!(r[18] & 2); const rec = !!(r[18] & 16); if (rec && !o.rec && o.w === r[9]) recarrega(o.model, WEAPONS[r[9]]?.reload || 2); o.rec = rec; o.bot = !!r[12];
    const at = r[23] | 0; setAttachments(o.model, [at % 10, (at / 10 | 0) % 10, (at / 100 | 0) % 10]); setKnife(o.model, r[24], r[25]); setGun(o.model, o.w);
  }
  for (const [id, o] of G.others) if (!seen.has(id)) { removeSoldier(o.model); G.others.delete(id); }
});
on('mapready', () => { for (const o of G.others.values()) removeSoldier(o.model); G.others.clear(); });

// ---------- Reação aos tiros (só visual)
on('fx', m => {
  const dono = G.others.get(m.i); if (dono?.alive && m.m) atira(dono.model, WEAPONS[m.w]?.id);
  m.m?.forEach((mat, i) => {
    if (mat !== 'carne') return;
    const e = m.e[i], d = [e[0] - m.o[0], e[1] - m.o[1], e[2] - m.o[2]], L = Math.hypot(...d) || 1;
    let perto = null, pd = 1.6;
    for (const o of G.others.values()) if (o.alive && o.c && o.id !== m.i) { const k = Math.hypot(o.c.x - e[0], o.c.y + 1 - e[1], o.c.z - e[2]); if (k < pd) { pd = k; perto = o; } }
    if (perto) atinge(perto.model, d.map(v => v / L), 0.8);
  });
});
// coleção no nível 4: o abate sai com o finalizador dela (o meu vem da arma usada; o dos outros, da pintura da principal)
function finalDaColecao(m) {
  if (m.k === m.v || !ligado()) return;
  const W = WEAPONS[m.w]; if (!W) return;
  const p = posDe(m.v); if (!p) return;
  const eu = m.k === G.myId, lo = eu ? G.me.lo : null, cm = eu ? (W.melee ? lo?.fm : lo?.cm) : W.melee ? -1 : G.others.get(m.k)?.cm;
  const c = CAMOS[cm], col = colecaoDe(c);
  if (!col || c.nivel < 4) return;
  finalizador([p.x, p.y + 1.05, p.z], col.id, c.cols, eu || m.v === G.myId);
}
// força do tombo por arma, em m/s
const FORCA = { escopeta: 13, sniper: 11, dmr: 5.5, revolver: 6, faca: 4, fuzil: 4, metralhadora: 4.6 };
const posDe = id => (id === G.myId ? G.me.pos : G.others.get(id)?.c);
on('kill', m => {
  finalDaColecao(m);
  const v = G.others.get(m.v); if (!v?.c) return;
  const k = posDe(m.k), W = WEAPONS[m.w];
  let d = k && m.k !== m.v ? [v.c.x - k.x, 0, v.c.z - k.z] : [Math.random() - 0.5, 0, Math.random() - 0.5];
  const L = Math.hypot(...d) || 1;
  if (G.others.get(m.v).ally === false) abate([v.c.x, v.c.y + (m.hd ? 1.6 : 1.1), v.c.z], m.k === G.myId);
  // escopeta e faca pesada arremessam; tiro na cabeça empurra mais
  const voa = W?.id === 'escopeta' ? 0.6 : m.fo ? 0.75 : W ? 0.12 : 0.9;
  preparaTombo(v.model, [d[0] / L, voa, d[2] / L], (W ? FORCA[W.id] || 3.4 : m.fo ? 14 : 7) * (m.hd ? 1.25 : 1), !!m.hd);
});

// inimigos marcados pelo drone (meu time ou eu)
function droneActive() {
  return G.reveals.some(r => r[0] === 1 && (r[1] === G.myId || (G.teams && r[2] === G.team)));
}
export function updatePlayers(dt) {
  const rt = renderTime(), drone = droneActive();
  for (const o of G.others.values()) {
    while (o.buf.length > 2 && o.buf[1].t < rt - 0.5) o.buf.shift();
    const bruto = sampleAt(o.buf, rt);
    if (!bruto) continue;
    const s = mostra(o, bruto, dt), prev = o.c;
    o.c = s; o.alive = s.alive;
    const sp = prev && s.alive ? Math.min(12, Math.hypot(s.x - prev.x, s.z - prev.z) / Math.max(dt, 1e-3)) : 0;
    if (o.meleeAt !== o.meleeVisto) { o.meleeVisto = o.meleeAt; golpeia(o.model); }
    s.atira = o.firing;
    animateSoldier(o.model, s, sp, dt);
    o.model.marker.visible = drone && s.alive && !o.ally;
    // passos dos outros (o perk "Passos Leves" silencia)
    if (s.alive && sp > 1 && s.ps < 2 && !o.silent && Math.abs(s.y - (prev?.y ?? s.y)) < 0.3) {
      o.step += sp * dt;
      const len = sp > 6.5 ? 2.1 : 1.7;
      if (o.step > len) { o.step = 0; footstep(groundMaterial(s.x, s.y, s.z), [s.x, s.y + 0.1, s.z], (sp > 6.5 ? 1 : 0.6) * (s.ps === 1 ? 0.4 : 1), false); }
    }
  }
}
