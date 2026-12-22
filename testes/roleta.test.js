// Roleta Royale: o sorteio respeita as chances mostradas, cobra certo, cumpre a garantia e o prêmio fica com o jogador.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { registerHooks } = require('node:module');
// desenho, som e confete não existem fora do navegador
const vazio = { 'skins.js': 'export const estampa=()=>({});', 'audio.js': 'export const uiSfx=()=>{};', 'confetti.js': 'export default ()=>{};' };
registerHooks({ resolve(s, c, n) { const b = s.split('/').pop(); return vazio[b] ? { url: 'data:text/javascript,' + encodeURIComponent(vazio[b]), shortCircuit: true } : n(s, c); } });
const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
globalThis.location = { search: '' };
globalThis.matchMedia = () => ({ matches: false });
const carrega = async () => [await import('../public/js/progression.js'), await import('../public/js/roleta.js')];

test('um giro grátis por dia; depois custa fichas; sem fichas não gira', async () => {
  const [P, R] = await carrega();
  P.PROG.fichas = 0;
  assert.equal(R.sorteia(() => 0)?.grupo, 'xp', 'o grátis não saiu');
  P.PROG.fichas = R.CUSTO - 1;
  assert.equal(R.sorteia(() => 0), null); assert.equal(P.PROG.fichas, R.CUSTO - 1);
});

test('as chances somam 100 e saem como anunciado, com garantia', async () => {
  const [P, R] = await carrega();
  assert.equal(R.GRUPOS.reduce((s, g) => s + g.peso, 0), 100);
  P.PROG.fichas = 1e7; P.PROG.semSorte = 0;
  const n = {}, N = 4000; let seca = 0, pior = 0;
  for (let i = 0; i < N; i++) { const p = R.sorteia(); n[p.grupo] = (n[p.grupo] || 0) + 1; seca = /epica|lendaria/.test(p.grupo) ? 0 : seca + 1; pior = Math.max(pior, seca); }
  assert.ok(pior < R.GARANTIA, `seca de ${pior}`);
  for (const g of R.GRUPOS.slice(0, 4)) assert.ok(Math.abs(n[g.id] / N * 100 - g.peso) < 4, `${g.id}: ${n[g.id] / N * 100}%`);
  assert.ok(n.lendaria / N > 0.04);
});

test('exclusivo da roleta só abre ganhando, nunca por nível, e continua salvo', async () => {
  const [P] = await carrega(), W = await import('../public/shared/weapons.js');
  const salvo = JSON.parse(store.get('arena-prog-v1'));
  for (const s of W.SKINS.filter(x => x.royale)) assert.ok(P.unlocked(s), s.id);
  assert.ok(Object.keys(salvo.own).length >= 5);
  P.PROG.own = Array.isArray(P.PROG.own) ? [] : {}; P.PROG.xp = 1e9;
  for (const s of [...W.SKINS, ...W.CAMOS].filter(x => x.royale)) assert.ok(!P.unlocked(s), s.id);
});

test('coleção: nível sobe com abates, variantes só no nível 4, e nada de coleção na roleta nem na trilha de níveis', async () => {
  const [P] = await carrega();
  const W = await import('../public/shared/weapons.js');
  const idx = (v, n) => W.indiceColecao('marajo', v, n);
  P.PROG.xp = 0; P.PROG.col = {};
  assert.equal(P.camoUnlocked(idx(0, 1), 'ar'), false, 'Marajó é do nível 8');
  P.PROG.xp = 1e6;   // nível alto: a coleção vem com o nível 1
  assert.equal(P.nivelColecao('marajo'), 1);
  assert.ok(P.camoUnlocked(idx(0, 1), 'ar')); assert.ok(!P.camoUnlocked(idx(0, 2), 'ar')); assert.ok(!P.camoUnlocked(idx(1, 1), 'ar'));
  let subiu = []; for (let i = 0; i < 50; i++) { const n = P.abateComColecao('marajo'); if (n) subiu.push(n); }
  assert.deepEqual(subiu, [2, 3, 4]);
  assert.ok(P.camoUnlocked(idx(2, 4), 'ar'), 'completa: variantes liberadas');
  assert.equal(P.abateComColecao('reliquia'), null, 'Relíquia só pela Roleta');
  assert.ok(!P.UNLOCKS.some(u => u.item.sub));
  const c = W.CAMOS[idx(0, 4)];
  assert.ok(c.fx && c.tiro && c.anim); assert.ok(!W.CAMOS[idx(0, 1)].fx && !W.CAMOS[idx(0, 1)].tiro);
});
