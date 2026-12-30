// Caixotes que quebram: escolha das caixas, conserto e o mesmo estado para todos os jogadores.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../public/shared/map.js');
const { startServer, Client, sleep } = require('./apoio.js');

test('todo mapa tem caixotes que quebram, sem degrau de subida nem caminho de bot em cima', () => {
  for (const { id } of M.MAP_LIST) {
    M.setMap(id); const W = M.WORLD, antes = W.boxes.length, ids = JSON.stringify(W.quebra.map(b => b.slice(0, 6)));
    assert.ok(W.quebra.length >= 8, `${id}: só ${W.quebra.length}`);
    W.quebra.forEach((b, i) => assert.equal(b.q, i));
    const b = W.quebra[0], meio = [(b[0] + b[3]) / 2, b[1] + 0.02, (b[2] + b[5]) / 2];
    assert.equal(M.free(...meio, 0.3), false);
    assert.equal(M.quebraCaixa(0), b); assert.equal(M.quebraCaixa(0), null, 'não quebra duas vezes'); assert.equal(M.quebraCaixa(9999), null);
    assert.equal(W.boxes.length, antes - 1); assert.equal(M.free(...meio, 0.3), true, `${id}: continua barrando a passagem`);
    M.consertaCaixas(); assert.equal(W.boxes.length, antes); assert.equal(M.free(...meio, 0.3), false);
    M.setMap(id); assert.equal(JSON.stringify(M.WORLD.quebra.map(q => q.slice(0, 6))), ids, 'a numeração é a mesma no servidor e no navegador');
  }
});

test('tiro quebra o caixote para todos, e quem entra depois já o encontra quebrado', { timeout: 30000 }, async t => {
  const { port } = await startServer(t, '--mapa=patio', '--modo=dm');
  const a = new Client(port, 'A', { lo: { p: 6, s: 5, g: 0, k: 0 } }), c = new Client(port, 'C'); await Promise.all([a.ready(), c.ready()]);
  M.setMap(a.welcome.map); assert.deepEqual(a.welcome.qb, []);
  // um caixote que dá para acertar dali mesmo, sem andar
  const o = [a.pos.x, a.pos.y + 1.62, a.pos.z], alvo = M.WORLD.quebra.map(b => { const p = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], v = p.map((x, i) => x - o[i]), L = Math.hypot(...v), d = v.map(x => x / L); return { b, d, h: M.rayWorldHit(o, d, 80) }; }).filter(x => x.h.b === x.b).sort((x, y) => x.h.t - y.h.t)[0];
  if (!alvo) return t.skip('nenhum caixote à vista deste ponto de nascimento');
  for (let i = 0; i < 40 && !a.msgs.some(m => m.t === 'qb'); i++) { a.state(Math.atan2(-alvo.d[0], -alvo.d[2]), Math.asin(alvo.d[1])); a.send({ t: 'sh', w: a.guns[0].w ?? a.guns[0][0], o, d: [alvo.d], rt: a.snap.s ?? 1e12 }); await sleep(130); }
  const q = await a.got('qb'); assert.equal(q.i, alvo.b.q); assert.equal((await c.got('qb')).i, alvo.b.q);
  const n = new Client(port, 'Novo'); await n.ready(); assert.deepEqual(n.welcome.qb, [alvo.b.q]);
});
