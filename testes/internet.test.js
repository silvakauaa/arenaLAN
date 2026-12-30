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

test('quem entra pela ponte troca recados com o anfitrião, e só o anfitrião lê', async t => {
  const { port } = await startServer(t), PINGGY = 'abcde-203-0-113-9.free.pinggy.net', X = { 'x-arena': '1' };
  assert.deepEqual(JSON.parse((await pede(port, '/api/sala', { headers: { host: PINGGY } })).corpo).codigos, [], 'pelo Pinggy também não vaza o IP');
  assert.equal((await pede(port, '/api/ponte', { headers: { ...X, host: PINGGY } })).status, 403);
  assert.equal((await pede(port, '/api/ponte')).status, 403, 'sem o cabeçalho, outro site aberto no navegador não lê');
  const entra = host => new Promise((ok, no) => {
    const s = http.request({ host: '127.0.0.1', port, headers: { Host: host, Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==', 'Sec-WebSocket-Version': '13' } });
    s.on('error', no); s.on('upgrade', (_, k) => { let b = Buffer.alloc(0); k.on('data', d => { b = Buffer.concat([b, d]).subarray(-400000); }); t.after(() => k.destroy());
      ok({ manda: o => { const p = Buffer.from(JSON.stringify(o)), h = p.length < 126 ? Buffer.from([0x81, 0x80 | p.length, 0, 0, 0, 0]) : Buffer.from([0x81, 0xfe, p.length >> 8, p.length & 255, 0, 0, 0, 0]); k.write(Buffer.concat([h, p])); }, leu: () => b.toString() }); }); s.end();
  });
  const zzz = ms => new Promise(r => setTimeout(r, ms)), join = { t: 'join', v: M.PROTO, name: 'Amigo', color: 1, lo: {} }, le = async () => JSON.parse((await pede(port, '/api/ponte', { headers: X })).corpo);
  const fora = await entra(PINGGY), casa = await entra(`127.0.0.1:${port}`);
  fora.manda(join); casa.manda({ ...join, name: 'Local' }); await zzz(300);
  fora.manda({ t: 'dir', c: '' }); casa.manda({ t: 'dir', c: '' }); fora.manda({ t: 'dir', c: 'lixo' }); await zzz(300);
  const r = await le(); assert.equal(r.length, 1, 'só o pedido válido de quem veio de fora'); assert.equal(r[0].nome, 'Amigo'); assert.deepEqual(await le(), [], 'cada recado é lido uma vez');
  await new Promise((ok, no) => { const q = http.request({ host: '127.0.0.1', port, path: '/api/ponte', method: 'POST', headers: X }, x => { x.resume(); x.on('end', ok); }); q.on('error', no); q.end(JSON.stringify({ para: r[0].de, c: 'ARENAC.teste' })); });
  await zzz(200); assert.match(fora.leu(), /ARENAC\.teste/); assert.doesNotMatch(casa.leu(), /ARENAC\.teste/);
  for (let i = 0; i < 12; i++) fora.manda({ t: 'dir', c: '' }); await zzz(300); assert.ok((await le()).length <= 5, 'pedidos em excesso são ignorados');
});

test('pelo link o jogo vem em um pacote só, completo, e continua de onde parou', async t => {
  const zlib = require('node:zlib'), { port } = await startServer(t);
  const baixa = p => new Promise((ok, no) => http.get({ host: '127.0.0.1', port, path: p, headers: FORA }, r => { const b = []; r.on('data', d => b.push(d)); r.on('end', () => ok({ status: r.statusCode, d: Buffer.concat(b) })); }).on('error', no));
  assert.doesNotMatch((await pede(port, '/')).corpo, /PACOTES/, 'na rede local a página é a normal');
  const html = (await baixa('/')).d.toString(), P = JSON.parse(html.match(/window\.PACOTES = (\{.*?\}\});/)[1]);
  assert.doesNotMatch(html, /type="importmap">/, 'o mapa de módulos quem monta é a entrada');
  const a = await baixa(P.jogo.url + '?de=0'), meio = P.jogo.tam >> 1, b = await baixa(`${P.jogo.url}?de=${meio}`);
  assert.equal(a.d.length, P.jogo.tam); assert.ok(a.d.subarray(meio).equals(b.d), 'retomada devolve só o resto');
  assert.equal((await baixa('/pacote/jogo-errado?de=0')).status, 404); assert.equal((await baixa(`${P.jogo.url}?de=${P.jogo.tam}`)).status, 404);
  const d = zlib.gunzipSync(a.d), n = d.readUInt32BE(0), lista = JSON.parse(d.subarray(4, 4 + n)), tem = new Set(lista.map(x => x[0]));
  let i = 4 + n; for (const [rota, k] of lista) { if (rota.endsWith('.js')) for (const m of d.subarray(i, i + k).toString().matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)(['"])((?:\.|p\/|three)[^'"\n]*)\1/g)) assert.ok(m[2].startsWith('p/') && tem.has(m[2].slice(1)), `${rota} importa ${m[2]}, que não está no pacote`); i += k; }
  assert.equal(i, d.length); assert.ok(tem.has('/js/main.js') && tem.has('/assets/modelos/soldado.glb') && tem.has('/shaders/medio.json'));
  const sons = await baixa(P.sons.url + '?de=0'); assert.equal(sons.d.length, P.sons.tam);
});
