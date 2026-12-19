'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const { startServer, Client, M } = require('./apoio.js');

test('chat da equipe não chega ao adversário', async t => {
  const { port } = await startServer(t, '--modo=tdm', '--mapa=arena');
  const c = [];
  for (const n of ['A', 'B', 'C']) { const k = new Client(port, n); await k.ready(); c.push(k); }
  const [a, b, d] = c;
  assert.equal(a.welcome.team, d.welcome.team); assert.notEqual(a.welcome.team, b.welcome.team);
  d.send({ t: 'ch', m: 'segredo', eq: 1 }); d.send({ t: 'ch', m: 'publico' });
  await Promise.all([a.got('ch', m => m.m === 'segredo'), b.got('ch', m => m.m === 'publico')]);
  assert.ok(!b.msgs.some(m => m.m === 'segredo'));
});

test('votação escolhe a próxima partida', async t => {
  const { port } = await startServer(t, '--modo=tdm,dom', '--mapa=vila,arena', '--tempo=2');
  const a = new Client(port, 'A');
  await a.ready();
  const end = await a.got('end');
  assert.equal(end.vote.length, 3);
  a.send({ t: 'vt', i: 99 }); a.send({ t: 'vt', i: 2 });
  assert.deepEqual((await a.got('vts')).n, [0, 0, 1]);
  const next = await a.got('map', undefined, 16000);
  assert.equal(next.modeName, end.vote[2].mode);
  assert.equal(M.MAP_LIST.find(m => m.id === next.map).name, end.vote[2].map);
});

test('conexão morta é removida; a viva continua', async t => {
  const { port } = await startServer(t, '--modo=ffa', '--mapa=arena');
  const a = new Client(port, 'A');
  await a.ready();
  // cliente que entra e nunca mais manda nada (nem responde ao ping), como um notebook que saiu do Wi-Fi
  const s = net.connect(port, '127.0.0.1');
  t.after(() => s.destroy());
  s.on('error', () => {});
  s.write('GET / HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n');
  await new Promise(ok => s.once('data', ok));
  s.resume();
  const body = Buffer.from(JSON.stringify({ t: 'join', v: M.PROTO, name: 'Fantasma' }));
  s.write(Buffer.concat([Buffer.from([0x81, 0x80 | body.length, 0, 0, 0, 0]), body]));   // máscara zero
  const ghost = () => a.snap.p.some(r => r[1] === 'Fantasma');
  await a.until(ghost, 'fantasma entrar');
  await a.until(() => !ghost(), 'fantasma sair', 13000);
  assert.ok(a.row(), 'o jogador vivo foi derrubado');
});

test('a partida seguinte começa na hora, mesmo em outro mapa: o servidor não trava na troca', { timeout: 40000 }, async t => {
  const { port } = await startServer(t, '--modo=ffa', '--mapa=vila,arena', '--tempo=2');
  const a = new Client(port, 'A');
  await a.ready();
  await a.got('end');
  let last = performance.now(), gap = 0;
  const t0 = last, sp = a.msgs.filter(m => m.t === 'sp').length;
  a.ws.addEventListener('message', () => { const n = performance.now(); gap = Math.max(gap, n - last); last = n; });
  await a.until(() => a.msgs.filter(m => m.t === 'sp').length > sp, 'nascer na partida seguinte', 20000);
  const wait = performance.now() - t0;
  t.diagnostic(`nasceu ${(wait / 1000).toFixed(2)} s depois do fim; maior silêncio do servidor: ${gap.toFixed(0)} ms`);
  assert.equal(a.msgs.filter(m => m.t === 'map').at(-1).map, 'arena');
  assert.ok(wait < 12700, 'a próxima partida atrasou'); assert.ok(gap < 400, 'o servidor travou');
});
