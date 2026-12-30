// Cenário que quebra. Caixote: quem decide é o servidor (tira a caixa da física de todo mundo). Vidro, fruta, lâmpada e vazamento
// são só enfeite: cada jogador calcula o seu a partir dos mesmos tiros. O que some é tirado da malha pronta, sem refazer o mapa.
import { WORLD, quebraCaixa, consertaCaixas } from '../shared/map.js';
import { QUEBRA } from './cenario.js';

const LADO = 4; let grade = new Map(), caixotes = new Map(), dono = null;
const chave = (x, z) => Math.floor(x / LADO) * 4096 + Math.floor(z / LADO);
function prepara() {   // índice por região, refeito a cada mapa montado
  if (dono === QUEBRA.soltos) return; dono = QUEBRA.soltos; grade = new Map(); caixotes = new Map();
  for (const o of QUEBRA.soltos) if (o.t === 'caixote') caixotes.set(o.q, o); else { const k = chave(o.p[0], o.p[2]); let l = grade.get(k); if (!l) grade.set(k, l = []); l.push(o); }
}
function some(o) {   // triângulos do objeto viram pontos; guarda os índices para poder voltar
  if (o.fora) return false; o.fora = true; o.guarda = [];
  for (const [c, ini, n] of o.faixas) { const i = c.malha?.geometry.index; if (!i) continue; o.guarda.push([i, ini, i.array.slice(ini, ini + n)]); i.array.fill(i.array[ini], ini, ini + n); i.addUpdateRange(ini, n); i.needsUpdate = true; }
  return true;
}
function volta(o) { if (!o.fora) return; o.fora = false; for (const [i, ini, v] of o.guarda || []) { i.array.set(v, ini); i.addUpdateRange(ini, v.length); i.needsUpdate = true; } o.guarda = null; }

// começo de partida (ou entrada no meio dela): tudo inteiro, menos os caixotes que o servidor diz que já caíram
export function arrumaCenario(caidos = []) {
  prepara(); consertaCaixas(); let mudou = false; const fora = new Set(caidos);
  for (const o of QUEBRA.soltos) if (o.t !== 'caixote' || !fora.has(o.q)) { if (o.fora) { volta(o); mudou ||= o.t === 'caixote'; } }
  for (const v of QUEBRA.vidros) v.e = 0;
  for (const i of caidos) { quebraCaixa(i); const o = caixotes.get(i); if (o && some(o)) mudou = true; for (const f of emCima(o?.b)) some(f); }
  return mudou;
}
const emCima = b => (b ? QUEBRA.soltos.filter(f => f.t === 'fruta' && !f.fora && f.p[0] > b[0] && f.p[0] < b[3] && f.p[2] > b[2] && f.p[2] < b[5] && f.p[1] > b[4] - 0.05 && f.p[1] < b[4] + 0.6) : []);
// caixote i quebrou: devolve o que mostrar
export function cai(i) { prepara(); quebraCaixa(i); const o = caixotes.get(i); if (!o || !some(o)) return null; const fr = emCima(o.b); fr.forEach(some); return { b: o.b, cor: o.cor, frutas: fr }; }

// frutas e lâmpadas atravessadas pela bala entre a e b (só as 3 primeiras)
export function atravessa(a, b) {
  prepara(); const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; if (L2 < 1e-4) return []; const L = Math.min(Math.sqrt(L2), 90), out = [], visto = new Set(), n = Math.ceil(L / (LADO * 0.5)), kL = L / Math.sqrt(L2);
  for (let s = 0; s <= n && out.length < 3; s++) {
    const t = s / n * kL, x = a[0] + d[0] * t, z = a[2] + d[2] * t;
    for (const [ox, oz] of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) { const k = chave(x + ox, z + oz); if (visto.has(k)) continue; visto.add(k);
      for (const o of grade.get(k) || []) { if (o.fora) continue; const u = Math.max(0, Math.min(1, ((o.p[0] - a[0]) * d[0] + (o.p[1] - a[1]) * d[1] + (o.p[2] - a[2]) * d[2]) / L2)), r = o.r + 0.03;
        if ((a[0] + d[0] * u - o.p[0]) ** 2 + (a[1] + d[1] * u - o.p[1]) ** 2 + (a[2] + d[2] * u - o.p[2]) ** 2 < r * r && some(o)) out.push(o); } }
  }
  return out;
}
export function emVolta(p, raio) { prepara(); const out = []; for (const o of QUEBRA.soltos) if (o.t !== 'caixote' && !o.fora && Math.hypot(o.p[0] - p[0], o.p[1] - p[1], o.p[2] - p[2]) < raio && some(o)) out.push(o); return out; }
// vidraça onde a bala bateu; a colisão é a parede, o vidro fica alguns centímetros na frente dela
export function vidroEm(p, n) {
  if (!n || Math.abs(n[1]) > 0.5) return null;
  for (const v of QUEBRA.vidros) { if (Math.abs(p[1] - v.p[1]) > v.h / 2 || v.n[0] * n[0] + v.n[2] * n[2] < 0.9) continue; const dx = p[0] - v.p[0], dz = p[2] - v.p[2]; if (Math.abs(dx * v.n[0] + dz * v.n[2]) < 0.3 && Math.abs(dx * v.n[2] - dz * v.n[0]) < v.w / 2) return v; }
  return null;
}
export const vidrosEmVolta = (p, raio) => QUEBRA.vidros.filter(v => v.e < 2 && Math.hypot(v.p[0] - p[0], v.p[1] - p[1], v.p[2] - p[2]) < raio && (p[0] - v.p[0]) * v.n[0] + (p[2] - v.p[2]) * v.n[2] > -0.05);
export const barrilEm = p => WORLD.detail.find(d => d.t === 'barril' && Math.abs(p[0] - d.x) < 0.46 && Math.abs(p[2] - d.z) < 0.46 && p[1] - (d.y || 0) > 0.08 && p[1] - (d.y || 0) < 1.16);
