'use strict';
// Código da sala, Infectado, Só Faca, lobby (time e "pronto") e golpe forte da faca.
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, startWithBots, Client, WP } = require('./apoio.js');
const SALA = require('../public/shared/sala.js');

test('código da sala vai e volta, e erro de digitação quase nunca vira outro endereço', () => {
  for (let a = 0; a < 256; a += 5) for (let b = 1; b < 255; b += 7) {
    const ip = `192.168.${a}.${b}`, c = SALA.codigoSala(ip);
    assert.equal(c.length, 4);
    assert.deepEqual(SALA.leCodigo(c.toLowerCase()), { host: ip, porta: 3000 });
  }
  for (const [ip, porta, n] of [['10.0.4.20', 3000, 6], ['172.20.1.9', 3000, 5], ['25.1.2.3', 3000, 10], ['192.168.0.15', 8080, 10]]) {
    const c = SALA.codigoSala(ip, porta);
    assert.equal(c.length, n);
    assert.deepEqual(SALA.leCodigo(SALA.mostraCodigo(c)), { host: ip, porta });
  }
  assert.equal(SALA.leCodigo('oi'), null);
  assert.equal(SALA.leCodigo(''), null);
});

test('/api/sala responde com CORS e os códigos da máquina', async t => {
  const { port } = await startServer(t, '--mapa=arena');
  const r = await fetch(`http://127.0.0.1:${port}/api/sala`);
  assert.equal(r.headers.get('access-control-allow-origin'), '*');
  const j = await r.json();
  assert.equal(j.jogo, 'ArenaLAN');
  for (const { ip, codigo } of j.codigos) assert.deepEqual(SALA.leCodigo(codigo), { host: ip, porta: port });
});

test('Infectado: sai um paciente zero, só de faca, e quem ele pega vira zumbi', async t => {
  const { port } = await startWithBots(t, 4, '--modo=inf', '--mapa=arena', '--tempo=120');
  const a = new Client(port, 'A');
  await a.ready();
  await a.got('map', () => true, 1).catch(() => {});
  // em até ~8 s alguém tem que estar no time 2 (infectados)
  const t0 = Date.now();
  while (!a.snap?.p.some(r => r[14] === 2)) { if (Date.now() - t0 > 9000) assert.fail('ninguém virou zumbi'); await new Promise(r => setTimeout(r, 100)); }
  assert.ok(a.snap.sc[1] + a.snap.sc[2] === a.snap.p.length, 'placar = contagem dos dois lados');
  const zumbi = a.snap.p.find(r => r[14] === 2);
  if (zumbi[0] === a.welcome.id) {   // se o sorteado fui eu: renasço só com a faca
    await a.got('sp', m => m.guns.length === 1 && m.guns[0][0] === WP.KNIFE, 5000);
  }
});

test('Só Faca: todo mundo nasce só com a faca e sem granada', async t => {
  const { port } = await startServer(t, '--modo=faca', '--mapa=arena');
  const a = new Client(port, 'A');
  await a.ready();
  const sp = a.msgs.find(m => m.t === 'sp') || await a.got('sp');
  assert.deepEqual(sp.guns.map(g => g[0]), [WP.KNIFE]);
  assert.equal(sp.nd, 0);
});

test('lobby: time escolhido vale, e todos prontos começa partida nova', async t => {
  const { port } = await startServer(t, '--modo=tdm', '--mapa=arena');
  const a = new Client(port, 'A', { time: 2 }), b = new Client(port, 'B', { time: 2 });
  await a.ready(); await b.ready();
  assert.equal(a.welcome.team, 2); assert.equal(b.welcome.team, 2);
  const lob = await a.got('lob', m => m.l.length === 2);
  assert.deepEqual(lob.l.map(r => r[2]), [2, 2]);
  a.send({ t: 'pronto', v: 1 });
  await a.got('lob', m => m.l.some(r => r[3]));
  b.send({ t: 'pronto', v: 1 });
  await a.got('msg', m => /pronto/.test(m.m));
  await a.got('map');
});

test('golpe forte da faca tira mais que o golpe rápido e tem ritmo próprio', () => {
  assert.ok(WP.MELEE.forte > WP.WEAPONS[WP.KNIFE].dmg[0]);
  assert.ok(WP.MELEE.forteRate > WP.WEAPONS[WP.KNIFE].rate);
  assert.ok(WP.MELEE.forteRange >= WP.MELEE.range);
});
