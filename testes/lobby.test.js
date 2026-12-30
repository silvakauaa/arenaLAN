// Lobby: quem está no menu aparece para todos, e a sala segue o dono (a página aberta neste PC).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, sleep, M } = require('./apoio.js');

class Pessoa {   // página no menu, como o jogo faz: entra no lobby e só depois pede a partida
  constructor(port, name, { dono = 0, rota = '/', sala } = {}) {
    this.name = name; this.msgs = []; this.sala = sala; this.dono = dono;
    this.ws = new WebSocket(`ws://127.0.0.1:${port}${rota}`);
    this.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 's') this.snap = m; else this.msgs.push(m); if (m.t === 'lob') this.lob = m; if (m.t === 'w') { this.w = m; this.jogando = true; } if (m.t === 'map') this.mapa = m; if (m.t === 'sai') this.jogando = false; };
    this.abriu = new Promise(ok => { this.ws.onopen = () => { this.manda({ t: 'lobby', ...this.cara() }); ok(); }; });
  }
  cara() { return { v: M.PROTO, name: this.name, lo: { p: 0, s: 5, g: 0, k: 0 }, dono: this.dono, sala: this.sala }; }
  manda(o) { this.ws.send(JSON.stringify(o)); }
  joga() { this.manda({ t: 'join', ...this.cara() }); }
  async ate(f, que, ms = 6000) { const fim = Date.now() + ms; for (;;) { const v = f(); if (v) return v; if (Date.now() > fim) throw new Error(`${this.name}: esperando ${que}`); await sleep(20); } }
  nomes() { return (this.lob?.l || []).map(r => r[1]); }
  tem(t, f = () => true) { return this.msgs.find(m => m.t === t && f(m)); }
}
const SALA = { map: 'laje', mode: 'dom', bots: 'facil', dur: 'normal' };
async function turma(t) {
  const { port } = await startServer(t), dono = new Pessoa(port, 'Dono', { dono: 1, sala: SALA }); await dono.ate(() => dono.lob, 'lobby');
  const ami = new Pessoa(port, 'Amigo', { dono: 1, rota: '/amigo' }); await ami.ate(() => ami.lob?.l.length === 2, 'os dois no lobby');
  return { port, dono, ami };
}

test('quem abre o link aparece no lobby, e só a página deste PC é dona', async t => {
  const { dono, ami } = await turma(t);
  await dono.ate(() => dono.nomes().includes('Amigo'), 'o amigo'); assert.deepEqual(ami.nomes(), ['Dono', 'Amigo']);
  assert.ok(dono.tem('av', m => /Amigo entrou no lobby/.test(m.m)));
  assert.equal(dono.lob.dono, dono.lob.eu); assert.notEqual(ami.lob.dono, ami.lob.eu, 'pedir para ser dono pela ponte não vale');
  assert.deepEqual(ami.lob.sala, SALA, 'o convidado vê a escolha do dono');
  ami.manda({ t: 'sala', map: 'vila', mode: 'gg' }); await ami.ate(() => ami.tem('av', m => /Só quem abriu/.test(m.m)), 'a recusa'); assert.deepEqual(dono.lob.sala, SALA);
  dono.manda({ t: 'sala', ...SALA, map: 'vila', mode: '__proto__' }); await ami.ate(() => ami.lob.sala.map === 'vila', 'a troca'); assert.equal(ami.lob.sala.mode, 'dom');
});

test('convidado não começa sozinho; o dono começa e a turma entra junto', async t => {
  const { dono, ami } = await turma(t);
  ami.joga(); await ami.ate(() => ami.tem('espera'), 'a espera'); await dono.ate(() => dono.lob.l[1][3] === 1, 'o pronto'); assert.ok(!ami.w);
  dono.joga(); await ami.ate(() => ami.tem('vem'), 'o chamado'); ami.joga();
  await ami.ate(() => ami.w, 'entrar'); assert.deepEqual([dono.w.map, dono.w.mode, ami.w.map, ami.w.mode], ['laje', 'dom', 'laje', 'dom']);
  dono.manda({ t: 'sala', ...SALA, map: 'vila', mode: 'tdm' });
  await ami.ate(() => ami.mapa?.map === 'vila' && ami.mapa.mode === 'tdm', 'a troca do dono, na hora');
  ami.manda({ t: 'sala', ...SALA }); await sleep(300); assert.equal(dono.mapa.map, 'vila', 'convidado não troca');
});

test('dono encerra: todos voltam para o lobby e a próxima começa do zero', async t => {
  const { dono, ami } = await turma(t);
  dono.joga(); await ami.ate(() => ami.tem('vem'), 'o chamado'); ami.joga(); await ami.ate(() => ami.snap?.p.some(r => r[1] === 'Amigo'), 'jogar'); await sleep(1500);
  ami.manda({ t: 'encerra' }); await ami.ate(() => !ami.jogando, 'o convidado sair sozinho'); assert.ok(dono.jogando, 'convidado não encerra a dos outros');
  ami.joga(); await ami.ate(() => ami.jogando, 'voltar');
  dono.manda({ t: 'encerra' });
  await ami.ate(() => !ami.jogando && !dono.jogando, 'os dois saírem'); assert.ok(ami.tem('sai', m => /Dono encerrou/.test(m.m)));
  await dono.ate(() => dono.lob.l.length === 2 && dono.lob.l.every(r => !r[10]), 'os dois no lobby'); assert.equal(ami.ws.readyState, 1);
  const n = ami.msgs.filter(m => m.t === 'vem').length; dono.snap = null; dono.joga();
  await ami.ate(() => ami.msgs.filter(m => m.t === 'vem').length > n, 'outro chamado'); await dono.ate(() => dono.snap, 'a partida nova'); assert.ok(dono.snap.tl >= 477, `partida nova, faltando ${dono.snap.tl}s`);
});

test('nome novo vale na hora, no lobby e na partida; dono que sai libera a sala', async t => {
  const { dono, ami } = await turma(t);
  ami.manda({ t: 'nome', m: '  <Zé> da Mata  ' }); await dono.ate(() => dono.nomes().includes('Zé da Mata'), 'o nome limpo');
  dono.joga(); await ami.ate(() => ami.tem('vem'), 'o chamado'); ami.name = 'Zé da Mata'; ami.joga(); await ami.ate(() => ami.w, 'entrar');
  await sleep(550); ami.manda({ t: 'nome', m: 'Trovão' }); await dono.ate(() => dono.snap?.p.some(r => r[1] === 'Trovão'), 'o nome na partida');
  dono.ws.close(); await ami.ate(() => ami.lob.dono === 0 && ami.lob.l.length === 1, 'ficar sem dono'); assert.ok(ami.jogando, 'queda do dono não derruba ninguém');
});
