'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { startServer, Client, M } = require('./apoio.js');

const pede = (port, path, { method = 'GET', headers = {} } = {}) => new Promise((ok, no) => {
  const q = http.request({ host: '127.0.0.1', port, path, method, headers }, r => { const p = []; r.on('data', d => p.push(d)); r.on('end', () => ok({ status: r.statusCode, h: r.headers, corpo: Buffer.concat(p).toString() })); });
  q.on('error', no); q.end();
});
const FORA = { host: 'abc-def-ghi.trycloudflare.com', 'cf-connecting-ip': '203.0.113.9' };

test('só quem abriu o jogo liga o link da internet', async t => {
  const { port } = await startServer(t);
  assert.equal((await pede(port, '/api/internet')).status, 200);
  assert.equal((await pede(port, '/api/internet', { headers: FORA })).status, 403);
  assert.equal((await pede(port, '/api/internet?v=1', { method: 'POST', headers: { ...FORA, 'x-arena': '1' } })).status, 403);
  assert.equal((await pede(port, '/api/internet?v=1', { method: 'POST', headers: { host: 'site-malvado.com', 'x-arena': '1' } })).status, 403);
  assert.equal((await pede(port, '/api/internet?v=1', { method: 'POST' })).status, 403, 'sem o cabeçalho, outro site aberto no navegador não liga');
  assert.equal(JSON.parse((await pede(port, '/api/internet')).corpo).estado, 'desligado');
});

test('visita da internet não vê o IP, o nome do PC nem as salas da rede', async t => {
  const { port } = await startServer(t);
  const i = JSON.parse((await pede(port, '/api/sala', { headers: FORA })).corpo);
  assert.deepEqual(i.codigos, []); assert.equal(i.nome, 'Sala do amigo'); assert.equal(i.v, M.PROTO);
  assert.equal((await pede(port, '/api/servidores', { headers: FORA })).corpo, '[]');
});

test('arquivo repetido não é baixado de novo, e pela internet vai comprimido', async t => {
  const { port } = await startServer(t);
  const a = await pede(port, '/js/main.js'); assert.equal(a.status, 200);
  assert.equal((await pede(port, '/js/main.js', { headers: { 'if-none-match': a.h.etag } })).status, 304);
  assert.equal((await pede(port, '/js/main.js', { headers: { ...FORA, 'accept-encoding': 'gzip' } })).h['content-encoding'], 'gzip');
});

test('convite direto recusa código adulterado', async () => {
  const { leConvite } = await import('../public/js/direto.js');
  const faz = o => 'ARENAC.' + Buffer.from(JSON.stringify(o)).toString('base64url'), f = 'AB'.repeat(32), bom = [M.PROTO, 'abc123', 'Mano', 'uFrg', 'p'.repeat(24), f, [['203.0.113.9', 5000, 's', 99], ['x\r\na=mal', 1, 'h', 1]]];
  assert.equal(leConvite(` ${faz(bom)} `).cand.length, 1, 'endereço com quebra de linha é descartado');
  assert.equal(leConvite(faz([...bom.slice(0, 3), 'u\r\na=x', ...bom.slice(4)])), null);
  assert.equal(leConvite('BSDF7-MGHAT'), null);
});

test('a sala tem limite de conexões', async t => {
  const { port } = await startServer(t);
  const a = new Client(port, 'A'); await a.ready();
  const l = []; for (let i = 0; i < 45; i++) l.push(new Promise(ok => { const w = new WebSocket(`ws://127.0.0.1:${port}`); w.onopen = () => ok(w); w.onerror = () => ok(null); }));
  const r = await Promise.all(l); assert.equal(r.filter(Boolean).length, 39); for (const w of r) w?.close();
});
