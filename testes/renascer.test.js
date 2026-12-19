// Renascer: volta rápida de quem pede, proteção curta e troca de classe durante a espera.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, Client, duel, approach, sleep, M } = require('./apoio.js');

const opts = ['--modo=ffa', '--mapa=arena'];
// golpes de faca até eliminar
async function stab(a, v, yaw) {
  const died = v.msgs.filter(m => m.t === 'kill' && m.v === v.welcome.id).length;
  a.state(yaw, 0, 10); await sleep(60);
  for (let i = 0; i < 12 && v.msgs.filter(m => m.t === 'kill' && m.v === v.welcome.id).length === died; i++) { a.state(yaw, 0, 10); a.send({ t: 'ml' }); await sleep(520); }
  return performance.now();
}
const sps = c => c.msgs.filter(m => m.t === 'sp').length;

test('quem pede volta antes, mas nunca no mesmo instante, e já com a classe nova', { timeout: 40000 }, async t => {
  const { a, v, yaw } = await duel(t, opts);
  let n = sps(v), t0 = await stab(a, v, yaw);
  v.send({ t: 'rs' }); v.send({ t: 'lo', lo: { p: 1, f: 1, fm: 2 } });
  await v.until(() => sps(v) > n, 'renascer a pedido', 4000);
  const quick = performance.now() - t0;
  assert.ok(quick > 900 && quick < 2400, `voltou em ${quick.toFixed(0)} ms`);
  const sp = v.msgs.filter(m => m.t === 'sp').at(-1);
  assert.deepEqual([sp.guns[0][0], sp.lo.f, sp.lo.fm], [1, 1, 2]);
  v.send({ t: 'rs' }); await sleep(150);
  assert.equal(sps(v), n + 1, 'pedido de quem está vivo não faz nada');
  // sem pedir, vale a espera inteira
  const q = await approach(a, v);
  n = sps(v); t0 = await stab(a, v, q.yaw);
  await v.until(() => sps(v) > n, 'renascer normal', 8000);
  assert.ok(performance.now() - t0 > 3500);
});

test('proteção ao renascer: segura o dano, aparece no placar e acaba se a pessoa atacar', { timeout: 40000 }, async t => {
  const { a, v, yaw } = await duel(t, [...opts, '--protecao=60']);
  const safe = c => !!(v.row(c.welcome.id)[18] & 8);
  assert.ok(safe(a) && safe(v));
  a.state(yaw, 0, 10); await sleep(60); a.send({ t: 'ml' }); await sleep(400);
  assert.equal(v.msgs.filter(m => m.t === 'dmg').length, 0, 'protegido não leva dano');
  assert.ok(!safe(a), 'quem ataca perde a proteção');
  v.state(0, 0, 10); v.send({ t: 'ml' }); await v.until(() => !safe(v), 'fim da proteção');
  a.state(yaw, 0, 10); await sleep(300); a.send({ t: 'ml' });
  await v.got('dmg');
});

test('ninguém nasce de cara para a parede, em nenhum mapa', { timeout: 60000 }, async t => {
  for (const { id } of M.MAP_LIST) {
    const { port } = await startServer(t, '--modo=ffa', '--mapa=' + id);
    const list = await Promise.all(Array.from({ length: 10 }, async (_, i) => { const c = new Client(port, 'J' + i); await c.ready(); return c.msgs.find(m => m.t === 'sp'); }));
    M.setMap(id);
    for (const s of list) {
      const d = M.rayWorld([s.x, s.y + 1.6, s.z], [-Math.sin(s.yaw), 0, -Math.cos(s.yaw)], 30);
      assert.ok(d > 4, `${id}: parede a ${d.toFixed(1)} m de (${s.x}, ${s.z})`);
    }
  }
});
