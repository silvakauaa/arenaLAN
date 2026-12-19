// Partida escolhida no menu: sozinho troca na hora; com mais gente só entra na votação; valor inválido é ignorado.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, Client } = require('./apoio.js');

test('sozinho na sala, a escolha troca mapa e modo na hora', async t => {
  const { port } = await startServer(t, '--modo=tdm', '--mapa=arena');
  const a = new Client(port, 'A'); await a.ready();
  a.send({ t: 'sala', map: 'nao-existe', mode: 'constructor', bots: '__proto__' });   // nada disso vale: a partida segue
  a.send({ t: 'sala', map: 'laje', mode: 'dom', bots: 'dificil' });
  const m = await a.got('map', undefined, 8000);
  assert.deepEqual([m.map, m.mode, m.bots], ['laje', 'dom', 'dificil']);
});

test('com outro jogador na sala, ninguém troca a partida dos demais', async t => {
  const { port } = await startServer(t, '--modo=tdm', '--mapa=arena');
  const a = new Client(port, 'A'), b = new Client(port, 'B'); await a.ready(); await b.ready();
  const antes = b.msgs.filter(m => m.t === 'map').length;
  a.send({ t: 'sala', map: 'vila', mode: 'gg', bots: 'facil' });
  await b.got('msg', m => /na próxima/.test(m.m));
  assert.equal(b.msgs.filter(m => m.t === 'map').length, antes);
});

test('ao entrar, vale a escolha do menu, menos no que o servidor fixou', async t => {
  const sala = { map: 'arena', mode: 'tdm', bots: 'normal' };
  const fixo = await startServer(t, '--modo=ffa', '--mapa=vila'), livre = await startServer(t, '--modo=ffa');
  const a = new Client(fixo.port, 'A', { sala }), b = new Client(livre.port, 'B', { sala: { ...sala, map: 'laje' } });
  await a.ready(); await b.ready();
  assert.deepEqual([a.welcome.map, a.welcome.mode], ['vila', 'ffa']);
  assert.deepEqual([b.welcome.map, b.welcome.mode], ['laje', 'ffa']);
});
