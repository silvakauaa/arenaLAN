'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, startWithBots, Client, sleep, M } = require('./apoio.js');

const shot = { t: 'sh', w: 0, d: [[0, 1, 0]] };   // para cima: não acerta ninguém

test('cadência: martelar o gatilho não passa da taxa da arma nem perde tiros', async t => {
  const { port } = await startServer(t, '--modo=ffa', '--mapa=arena');
  const a = new Client(port, 'A'), b = new Client(port, 'B');
  await Promise.all([a.ready(), b.ready()]);
  const t0 = performance.now();
  while (performance.now() - t0 < 2000) { a.send(shot); await sleep(8); }
  const dur = (performance.now() - t0) / 1000;
  await sleep(150);
  const n = b.msgs.filter(m => m.t === 'fx' && m.i === a.welcome.id).length, ideal = dur / 0.092;
  assert.ok(n >= ideal - 3 && n <= ideal + 2.5, `${n} tiros aceitos, ideal ${ideal.toFixed(1)}`);
});

test('recarga cancelada libera o tiro; recarga em andamento bloqueia', async t => {
  const { port } = await startServer(t, '--modo=ffa', '--mapa=arena');
  const a = new Client(port, 'A'), b = new Client(port, 'B');
  await Promise.all([a.ready(), b.ready()]);
  const shots = () => b.msgs.filter(m => m.t === 'fx').length;
  a.send(shot); await b.until(() => shots() === 1, '1º tiro');
  a.send({ t: 'rl', w: 0 }); await sleep(250);
  a.send(shot); await sleep(250);
  assert.equal(shots(), 1, 'atirou durante a recarga');
  a.send({ t: 'rc', w: 0 }); a.send(shot);
  await b.until(() => shots() === 2, 'tiro depois de cancelar');
});

test('coronhada: 55 de frente, elimina pelas costas, não alcança longe; reconexão devolve o placar', async t => {
  const { port } = await startServer(t, '--modo=ffa', '--mapa=arena');
  const a = new Client(port, 'A'), v = new Client(port, 'V');
  await Promise.all([a.ready(), v.ready()]);
  M.setMap('arena');
  // lado livre ao redor da vítima
  const { x, y, z } = v.pos;
  const [ox, oz] = [[0, 1.4], [1.4, 0], [0, -1.4], [-1.4, 0]].find(([i, j]) => M.free(x + i, y + 0.05, z + j) && M.los([x, y + 1.2, z], [x + i, y + 1.6, z + j]));
  const toVictim = Math.atan2(ox, oz), toAttacker = Math.atan2(-ox, -oz);
  v.state(toAttacker);
  const hits = () => a.msgs.filter(m => m.t === 'hm');

  a.state(toVictim); a.send({ t: 'ml' });
  await v.got('ml'); await sleep(100);
  if (Math.hypot(a.pos.x - x, a.pos.z - z) > 3) assert.equal(hits().length, 0, 'acertou de longe');

  a.pos.y = y; await a.walkTo(x + ox, z + oz); a.state(toVictim); await sleep(900);
  a.send({ t: 'ml' });
  await a.until(() => hits().length === 1, 'golpe de frente');
  assert.equal(hits()[0].d, 55); assert.equal(hits()[0].k, 0);
  a.send({ t: 'ml' }); await sleep(200);
  assert.equal(hits().length, 1, 'ignorou o intervalo entre golpes');

  v.state(toVictim); await sleep(800);          // agora de costas
  a.send({ t: 'ml' });
  const kill = await v.got('kill');
  assert.deepEqual([kill.k, kill.v, kill.w], [a.welcome.id, v.welcome.id, 102]);
  await a.until(() => a.row()?.[10] === 1, 'abate no placar');
  const score = a.row()[17];

  // cai e volta
  a.ws.close(); await a.closed;
  const a2 = new Client(port, 'A', { tk: a.welcome.tk });
  await a2.ready();
  assert.equal(a2.welcome.back, 1);
  assert.deepEqual([a2.row()[10], a2.row()[17]], [1, score]);

  // volta com a conexão antiga ainda aberta: a antiga é encerrada, sem duplicar o jogador
  const a3 = new Client(port, 'A', { tk: a2.welcome.tk });
  await Promise.all([a3.ready(), a2.closed]);
  await v.until(() => v.snap.p.filter(r => r[1] === 'A').length === 1 && v.row(a3.welcome.id), 'só um A na sala');
  assert.equal(a3.row()[10], 1);

  // token já usado não serve de novo
  const x1 = new Client(port, 'X', { tk: a.welcome.tk });
  await x1.ready();
  assert.equal(x1.welcome.back, 0); assert.equal(x1.row()[10], 0);
});

test('bot revida com coronhada em quem cola nele', async t => {
  const { port } = await startWithBots(t, 1, '--modo=ffa', '--mapa=arena');
  const a = new Client(port, 'A');
  await a.ready();
  const hit = () => a.msgs.some((m, i) => m.t === 'ml' && a.msgs.slice(i + 1, i + 3).some(d => d.t === 'dmg'));
  const t0 = performance.now();
  while (!hit() && performance.now() - t0 < 60000) {   // persegue; se morrer, renasce e continua
    const b = a.snap.p.find(r => r[12]);
    if (b[8] && a.row()?.[8]) {
      const dx = b[3] - a.pos.x, dz = b[5] - a.pos.z, d = Math.hypot(dx, dz), k = d > 1 ? Math.min(0.3, d - 0.9) / d : 0;
      a.pos.x += dx * k; a.pos.z += dz * k; a.pos.y = d < 4 ? b[4] : a.pos.y; a.state();
    }
    await sleep(30);
  }
  assert.ok(hit(), 'o bot não deu nenhuma coronhada em 60 s');
});
