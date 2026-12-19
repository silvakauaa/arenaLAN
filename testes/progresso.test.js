// Progresso salvo no navegador: compatível com o antigo, maestria por arma e missões do dia.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const old = { xp: 5000, kills: 42, deaths: 7, headshots: 3, matches: 4, wins: 2, medals: { 'Vingança': 2 } };
const store = new Map([['arena-prog-v1', JSON.stringify(old)]]);
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
globalThis.location = { search: '' };

test('progresso antigo é mantido e as regras novas somam em cima', async () => {
  const st = await import('../public/js/state.js'), P = await import('../public/js/progression.js'), D = await import('../public/js/missoes.js');
  const saved = () => JSON.parse(store.get('arena-prog-v1'));
  for (const [k, v] of Object.entries(old)) assert.deepEqual(P.PROG[k], v, k);
  const lvl = P.level();
  st.G.myId = 1; st.G.teams = false;

  // maestria: 30 abates de fuzil dão o nível 2 e liberam a Colmeia só nele
  const got = []; st.on('maestria', m => got.push([m.lvl, m.camo?.id]));
  const colmeia = 3;
  const before = P.camoUnlocked(colmeia, 'smg');
  for (let i = 0; i < 30; i++) st.emit('kill', { k: 1, v: 2, w: 0 });
  st.emit('kill', { k: 2, v: 1, w: 0 }); st.emit('kill', { k: 1, v: 1, w: 100 });
  assert.deepEqual(got, [[1, undefined], [2, 'colmeia']]);
  assert.equal(P.masteryOf('fuzil').lvl, 2);
  assert.equal(saved().w.fuzil, 30); assert.equal(saved().kills, 72); assert.equal(saved().deaths, 9);
  assert.ok(P.camoUnlocked(colmeia, 'fuzil'));
  if (P.level() < 6) assert.equal(P.camoUnlocked(colmeia, 'smg'), before);
  assert.ok(P.level() >= lvl && saved().xp > old.xp);
});

test('missões: três por dia, iguais para a mesma data, e contam uma vez', async () => {
  const st = await import('../public/js/state.js'), P = await import('../public/js/progression.js'), D = await import('../public/js/missoes.js');
  assert.deepEqual(D.missionsFor('2026-12-18').map(m => m.id), D.missionsFor('2026-12-18').map(m => m.id));
  const days = Array.from({ length: 30 }, (_, i) => D.missionsFor(`2027-01-${i + 1}`).map(m => m.id).join());
  assert.ok(new Set(days).size > 15, 'os dias quase não variam');
  // completa tudo o que houver hoje; depois disso nada mais rende XP de missão
  const won = []; st.on('missao', m => won.push(m.name));
  const all = () => {
    for (const [w, hd] of [[0, 1], [1, 0], [5, 0], [10, 0], [100, 0]]) st.emit('kill', { k: 1, v: 2, w, hd });
    for (const r of ['Assistência', 'Abate duplo', 'Abate triplo', 'Vingança', 'Sequência de 5', 'Primeiro sangue']) st.emit('xp', { a: 1, r });
    st.emit('end', { team: 0, wid: 1 });
  };
  for (let i = 0; i < 40; i++) all();
  assert.ok(D.today().every(m => m.done));
  assert.equal(won.filter(n => n === 'Três missões do dia').length, 1);
  assert.equal(new Set(won).size, won.length, 'missão paga duas vezes');
  // ontem: ao virar o dia o andamento zera
  P.PROG.daily.day = '2020-01-01';
  assert.ok(D.today().every(m => m.got === 0 && !m.done));
});
