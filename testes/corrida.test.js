// Corrida Armada: cada abate troca a arma, morrer na faca rebaixa, e eliminar com a última vence.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, startWithBots, Client, sleep, WP, duel, approach } = require('./apoio.js');
const { GUNGAME, KNIFE, WEAPONS } = WP;
const gg = ['--modo=gg', '--mapa=arena'];

test('a corrida inteira: avança a cada abate, rebaixa na faca e termina na última arma', { timeout: 240000 }, async t => {
  const { a, v, yaw } = await duel(t, gg, { p: 4, g: 0, a: [1, 1, 1] });
  assert.equal(a.welcome.mode, 'gg'); assert.equal(a.welcome.teams, false); assert.equal(a.welcome.lim, GUNGAME.length);
  assert.deepEqual(a.guns, [[GUNGAME[0], WEAPONS[GUNGAME[0]].mag, WEAPONS[GUNGAME[0]].reserve], [KNIFE, 0, 0]], 'começa na 1ª arma, sem acessórios');
  assert.equal(a.msgs.find(m => m.t === 'sp').nd, 0, 'sem granadas');
  const kills = who => a.msgs.filter(m => m.t === 'kill' && m.k === who.welcome.id);
  // elimina pelas costas (coronhada ou faca, conforme a arma na mão)
  const killBy = async (atk, vic, w, yw) => {
    const n = kills(atk).length;
    vic.state(yw); atk.state(yw, 0, w);
    const t0 = performance.now();
    while (kills(atk).length === n) {
      if (performance.now() - t0 > 5000) throw new Error(`sem abate com a arma ${w}`);
      atk.state(yw, 0, w); vic.state(yw); await sleep(40); atk.send({ t: 'ml' }); await sleep(40);
    }
  };
  const respawn = async vic => { const n = vic.msgs.filter(m => m.t === 'sp').length; await vic.until(() => vic.msgs.filter(m => m.t === 'sp').length > n, 'renascer', 8000); };

  let back = respawn(v);
  await killBy(a, v, GUNGAME[0], yaw);
  const gun = await a.got('gun');
  assert.deepEqual(gun.guns[0].slice(0, 2), [GUNGAME[1], WEAPONS[GUNGAME[1]].mag]);
  await a.until(() => a.row()[22] === 1, 'passo 1 no snapshot');
  assert.equal(kills(a)[0].w, 102);
  await back;

  // V vai até A e o elimina com a faca: A volta para a 1ª arma e V avança
  const p = await approach(v, a);
  back = respawn(a);
  await killBy(v, a, KNIFE, p.yaw);
  assert.equal(kills(v)[0].w, KNIFE);
  await v.until(() => v.row(a.welcome.id)[22] === 0 && v.row()[22] === 1, 'A rebaixado e V no passo 1');
  await back;
  assert.equal(a.guns[0][0], GUNGAME[0], 'renasce com a arma do passo');

  // A corre a lista até o fim; V nunca reage
  for (let s = 0; s < GUNGAME.length; s++) {
    const q = await approach(a, v);
    assert.equal(a.guns[0][0], GUNGAME[s]);
    if (s < GUNGAME.length - 1) { back = respawn(v); await killBy(a, v, GUNGAME[s], q.yaw); await back; }
    else await killBy(a, v, KNIFE, q.yaw);
  }
  const end = await v.got('end');
  assert.equal(end.win, 'A'); assert.equal(end.wid, a.welcome.id);
  const eu = end.snap.p.find(r => r[0] === a.welcome.id);
  assert.deepEqual([end.snap.st, eu[10], eu[17]], ['end', end.mvp.k, end.mvp.s], 'o placar do fim já conta o último abate');
});

test('bots jogam a Corrida Armada e avançam', { timeout: 90000 }, async t => {
  const { port } = await startWithBots(t, 8, ...gg);
  const a = new Client(port, 'A');
  await a.ready();
  await a.until(() => a.snap.p.some(r => r[12] && r[22] >= 3), 'um bot chegar ao passo 3', 80000);
  for (const r of a.snap.p) if (r[12] && r[8]) assert.ok([GUNGAME[r[22]], KNIFE].includes(r[9]), `bot no passo ${r[22]} com a arma ${r[9]}`);
});
