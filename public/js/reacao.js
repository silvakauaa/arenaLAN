// O cenário reage: cada bala e cada explosão passa por aqui antes do efeito comum de parede. Só visual e som; o caixote que cai vem do servidor.
import * as FX from './fx.js';
import * as AU from './audio.js';
import { WORLD } from '../shared/map.js';
import { scene, refazSombra } from './world.js';
import { S } from './settings.js';
import { G } from './state.js';
import { TEMPO } from './skins.js';
import { geografia } from './cenario.js';
import { arrumaCenario, cai, atravessa, emVolta, vidroEm, vidrosEmVolta, barrilEm } from './quebra.js';
import { bateNaAgua, fonteEm, NIVEL_FONTE } from './agua.js';
import { assusta } from './ar.js';
import { criaVidros } from './vidraca.js';

const vidros = criaVidros(scene), RICO = S.preset !== 'baixo'; let vazando = [], geo = null, geoDe = '';
export const malhaVidros = vidros.malha;
const mar = () => { if (geoDe !== WORLD.id) { geoDe = WORLD.id; geo = geografia(WORLD); } return geo.mar ? geo : null; };
export function comecaMapa(caidos) { vidros.limpa(); vazando = []; if (arrumaCenario(caidos)) refazSombra(); }

function solta(o, d) {
  if (o.t === 'fruta') { FX.polpa(o.p, o.cor, d); AU.quebraSfx('fruta', o.p); } else { FX.estilhaco(o.p, [0, -1, 0], 7, 0.02); FX.faiscas(o.p, 9); AU.quebraSfx('lampada', o.p); }
}
function racha(v, em, d, forte) {
  v.e = forte ? 2 : v.e + 1; vidros.poe(v, em); FX.estilhaco(v.e > 1 ? v.p : em, v.n, v.e > 1 ? 26 : 6, v.e > 1 ? 0.05 : 0.022, v.e > 1 ? [v.w, v.h] : null); AU.quebraSfx(v.e > 1 ? 'vidro' : 'trinca', em);
}
// bala de o até e, batendo em mat com normal n. Devolve true quando o efeito comum de parede não deve aparecer
export function bala(o, e, n, mat, principal = true) {
  for (const x of atravessa(o, e)) solta(x, [e[0] - o[0], e[1] - o[1], e[2] - o[2]]);
  if (principal) { assusta(o[0], o[2], 9); assusta(e[0], e[2], 13); }
  if (!mat || mat === 'carne') return false;
  const m = mar();
  if (m && (mat === 'ar' || e[2] > m.costa) && e[1] < o[1] - 0.02) {   // passou da beira: cai no mar
    const k = (m.nivel - o[1]) / (e[1] - o[1]), x = o[0] + (e[0] - o[0]) * k, z = o[2] + (e[2] - o[2]) * k, L = Math.hypot(x - o[0], z - o[2]);
    if (z > m.costa + 0.2 && L < 130) { FX.respingo([x, m.nivel, z], 1.5); if (RICO) bateNaAgua(x, z, TEMPO.value, 1.2); if (principal) AU.quebraSfx('agua', [x, m.nivel, z]); return true; }
  }
  if (mat === 'ar') return false;
  const f = fonteEm(e); if (f) { FX.respingo([e[0], NIVEL_FONTE, e[2]], 1); bateNaAgua(e[0], e[2], TEMPO.value, 1); if (principal) AU.quebraSfx('agua', e); return true; }
  const v = principal || Math.random() < 0.3 ? vidroEm(e, n) : null;
  if (v) { if (v.e < 2) racha(v, e, n); else FX.estilhaco(e, n, 3, 0.02); return true; }
  if (mat === 'metal' && n && Math.abs(n[1]) < 0.5) { const b = barrilEm(e); if (b) { if (vazando.length > 5) vazando.shift(); vazando.push({ p: [e[0] - n[0] * 0.03, e[1], e[2] - n[2] * 0.03], n, t: 2.6, acc: 0, topo: (b.y || 0) + 1.15 - e[1] }); } }
  return false;
}
export function explodiu(p) {
  for (const o of emVolta(p, 4.2).slice(0, 14)) solta(o, [o.p[0] - p[0], o.p[1] - p[1] + 1, o.p[2] - p[2]]);
  vidrosEmVolta(p, 6.5).slice(0, 8).forEach(v => racha(v, v.p, null, true)); assusta(p[0], p[2], 30);
}
export function caixoteCaiu(m) {
  const c = cai(m.i); if (!c) return; const b = c.b, meio = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2];
  FX.tabuas(b, c.cor, m.d); FX.tiraMarcas(b); AU.quebraSfx('caixote', meio); for (const f of c.frutas.slice(0, 10)) FX.rola(f.p, f.cor, m.d, b[1]); refazSombra();
}
let passoAgua = 0;
export function passa(dt) {
  for (let i = vazando.length - 1; i >= 0; i--) { const v = vazando[i]; v.t -= dt; v.acc += dt * 95; const f = Math.sqrt(Math.max(0.15, v.topo)) * Math.min(1, v.t * 0.9); while (v.acc > 1) { v.acc--; FX.pingo(v.p, v.n, 2.3 * f); } if (v.t <= 0) vazando.splice(i, 1); }
  const p = G.me.pos, v = G.me.vel; if (RICO && G.me.alive && p && v && fonteEm([p.x, p.y + 0.05, p.z]) && (passoAgua -= dt * Math.hypot(v.x, v.z)) < 0) { passoAgua = 1.1; bateNaAgua(p.x, p.z, TEMPO.value, 0.9); FX.respingo([p.x, NIVEL_FONTE, p.z], 0.5); }
}
