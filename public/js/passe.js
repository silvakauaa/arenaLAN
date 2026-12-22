// Passe da Temporada (grátis, 50 níveis), contratos semanais e o histórico do perfil. Tudo salvo no navegador, junto do PROG.
import { G, on, emit } from './state.js';
import { PROG, saveProg, RUN, addXp, ganha, iWon } from './progression.js';
import { WORLD } from '../shared/map.js';
import { WEAPONS, KNIFE, CARTOES, TITULOS, SPRAYS, CAMOS, COLECOES, indiceColecao } from '../shared/weapons.js';

export const NIVEIS_PASSE = 50, XP_NIVEL = 1200;
PROG.passe = { xp: 0, ...PROG.passe };
PROG.hist = Array.isArray(PROG.hist) ? PROG.hist : [];
PROG.wh = { ...PROG.wh };   // tiros na cabeça que mataram, por arma
PROG.melhorSeq = PROG.melhorSeq | 0;

export const nivelPasse = (xp = PROG.passe.xp) => Math.min(NIVEIS_PASSE, Math.floor(xp / XP_NIVEL));
export const progressoPasse = () => { const n = nivelPasse(); return { n, k: n >= NIVEIS_PASSE ? 1 : (PROG.passe.xp % XP_NIVEL) / XP_NIVEL }; };

// recompensas de cada nível: itens de perfil marcados com "passe", coleções nos múltiplos de 10 e fichas no resto
const COL_NIVEL = { 10: 'marajo', 20: 'bloco', 30: 'obsidiana', 40: 'abissal', 50: 'reliquia' };
export const RECOMPENSAS = Array.from({ length: NIVEIS_PASSE + 1 }, (_, n) => {
  const r = [];
  CARTOES.forEach((c, i) => { if (c.passe === n && n) r.push({ tipo: 'Cartão', nome: c.name, i, rar: c.rar }); });
  TITULOS.forEach((t, i) => { if (t.passe === n && n) r.push({ tipo: 'Título', nome: t.name, i }); });
  SPRAYS.forEach((s, i) => { if (s.passe === n && n) r.push({ tipo: 'Spray', nome: s.name, i }); });
  if (COL_NIVEL[n]) { const c = COLECOES.find(x => x.id === COL_NIVEL[n]); r.push({ tipo: 'Coleção', nome: c.name, col: c.id, rar: 'lendaria' }); }
  if (n && !r.length) r.push({ tipo: 'Fichas', nome: `${n % 5 ? 3 : 6} fichas`, fichas: n % 5 ? 3 : 6 });
  return r;
});
export const liberadoPasse = item => (item?.passe ?? 0) <= nivelPasse();
function entrega(n) {
  for (const r of RECOMPENSAS[n]) {
    if (r.fichas) PROG.fichas += r.fichas;
    if (r.col) ganha(CAMOS[indiceColecao(r.col)]);
  }
}
function somaPasse(xp) {
  const antes = nivelPasse(); PROG.passe.xp += xp; const agora = nivelPasse();
  for (let n = antes + 1; n <= agora; n++) {
    entrega(n);
    const nomes = RECOMPENSAS[n].map(r => `${r.tipo} ${r.nome}`);
    RUN.goals.push(`Passe ${n}: ${nomes.join(', ')}`);
    emit('passe', { n, nomes });
  }
}
on('xp', m => somaPasse(m.a));

// ---------- Contratos da semana: três, sorteados pela semana do ano, iguais para todo mundo
const POOL = [
  { id: 'abates', name: 'Elimine 120 inimigos', n: 120, on: 'kill' },
  { id: 'cabeca', name: 'Acerte 40 abates na cabeça', n: 40, on: 'kill', test: m => !!m.hd },
  { id: 'vitorias', name: 'Vença 6 partidas', n: 6, on: 'end', test: m => iWon(m) },
  { id: 'escopeta', name: 'Elimine 25 com escopeta', n: 25, on: 'kill', test: m => WEAPONS[m.w]?.id === 'escopeta' },
  { id: 'sniper', name: 'Elimine 20 com sniper ou DMR', n: 20, on: 'kill', test: m => ['sniper', 'dmr'].includes(WEAPONS[m.w]?.id) },
  { id: 'faca', name: 'Elimine 15 na faca', n: 15, on: 'kill', test: m => m.w === KNIFE || m.w === 102 },
  { id: 'multi', name: 'Faça 10 abates duplos ou melhores', n: 10, on: 'xp', test: m => ['Abate duplo', 'Abate triplo', 'Fúria'].includes(m.r) },
  { id: 'partidas', name: 'Termine 10 partidas', n: 10, on: 'end' },
  { id: 'seq', name: 'Chegue a 5 abates seguidos 5 vezes', n: 5, on: 'xp', test: m => m.r === 'Sequência de 5' },
];
export const PREMIO_CONTRATO = { xp: 2500, fichas: 6 };
export function semana(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), dia = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dia);
  const ini = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return `${t.getUTCFullYear()}-S${Math.ceil(((t - ini) / 864e5 + 1) / 7)}`;
}
function sorteia(chave) {
  let h = 2166136261; for (const c of chave) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const lista = [...POOL], out = [];
  while (out.length < 3) { h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; out.push(lista.splice(h % lista.length, 1)[0]); }
  return out;
}
export function contratos() {
  const wk = semana(), lista = sorteia(wk);
  if (PROG.semana?.wk !== wk || !Array.isArray(PROG.semana.got)) PROG.semana = { wk, got: [0, 0, 0] };
  return lista.map((c, i) => ({ ...c, got: Math.min(c.n, PROG.semana.got[i] | 0), done: (PROG.semana.got[i] | 0) >= c.n }));
}
function avanca(tipo, ev) {
  for (const [i, c] of contratos().entries()) {
    if (c.done || c.on !== tipo || (c.test && !c.test(ev))) continue;
    if (++PROG.semana.got[i] < c.n) continue;
    PROG.fichas += PREMIO_CONTRATO.fichas;
    RUN.goals.push(`Contrato: ${c.name}`);
    emit('missao', { name: `Contrato da semana: ${c.name}`, xp: PREMIO_CONTRATO.xp });
    addXp(PREMIO_CONTRATO.xp);
  }
}

// ---------- Perfil: sequência, histórico e números por arma
let seq = 0, mortes = 0;
on('kill', m => {
  if (m.k === G.myId && m.v !== G.myId) {
    seq++; if (seq > PROG.melhorSeq) PROG.melhorSeq = seq;
    const W = WEAPONS[m.w]; if (W && m.hd) PROG.wh[W.id] = (PROG.wh[W.id] || 0) + 1;
    avanca('kill', m);
  }
  if (m.v === G.myId) { seq = 0; mortes++; }
  saveProg();
});
on('xp', m => { avanca('xp', m); });
on('end', m => {
  avanca('end', m);
  PROG.hist.unshift({ t: Date.now(), modo: G.modeName || '', mapa: WORLD.name || '', k: RUN.kills, d: mortes, v: iWon(m) ? 1 : 0, xp: RUN.xp });
  PROG.hist.length = Math.min(PROG.hist.length, 12);
  saveProg();
});
on('mapready', () => { seq = 0; mortes = 0; });
