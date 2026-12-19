// Apoio dos testes: sobe o servidor de verdade numa porta livre e joga com clientes simulados.
'use strict';
const { spawn } = require('node:child_process');
const net = require('node:net');
const path = require('node:path');
const M = require('../public/shared/map.js');
const WP = require('../public/shared/weapons.js');

const freePort = () => new Promise((ok, no) => {
  const s = net.createServer().once('error', no).listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); });
});
const startServer = (t, ...extra) => startWithBots(t, 0, ...extra);
async function startWithBots(t, bots, ...extra) {
  const port = await freePort();
  const p = spawn(process.execPath, [path.join(__dirname, '..', 'server.js'), String(port), String(bots), 'normal', '--sem-navegador', '--sem-anuncio', ...(extra.some(x => x.startsWith('--protecao')) ? [] : ['--protecao=0']), ...extra]);   // sem proteção ao renascer, para os testes de dano não esperarem
  let log = '';
  t.after(() => p.kill());
  await new Promise((ok, no) => {
    const see = d => { log += d; if (log.includes('Neste PC')) ok(); };
    p.stdout.on('data', see); p.stderr.on('data', see);
    p.once('exit', c => no(new Error(`servidor saiu (${c}): ${log}`)));
  });
  return { port, log: () => log };
}
class Client {
  constructor(port, name, extra = {}) {
    this.msgs = []; this.waiters = new Set(); this.name = name;
    this.ws = new WebSocket(`ws://127.0.0.1:${port}`);
    this.ws.onopen = () => this.send({ t: 'join', v: M.PROTO, name, color: 0, lo: { p: 0, s: 5, g: 0, k: 0 }, ...extra });
    this.closed = new Promise(ok => { this.ws.onclose = ok; });
    this.ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.t === 's') this.snap = m; else { if (m.t === 'end') m.snap = this.snap; this.msgs.push(m); }   // end.snap: o placar que o jogador vê no fim
      if (m.t === 'w') this.welcome = m;
      if (m.t === 'sp' || m.t === 'cor') this.pos = { x: m.x, y: m.y, z: m.z };
      if (m.t === 'sp' || m.t === 'gun') this.guns = m.guns;
      for (const w of [...this.waiters]) w();
    };
  }
  send(o) { this.ws.send(JSON.stringify(o)); }
  // espera a condição ser verdadeira (reavaliada a cada mensagem)
  until(fn, what, ms = 5000) {
    return new Promise((ok, no) => {
      const check = () => { const v = fn(); if (v) { clearTimeout(timer); this.waiters.delete(check); ok(v); } };
      const timer = setTimeout(() => { this.waiters.delete(check); no(new Error(`${this.name}: tempo esgotado esperando ${what}`)); }, ms);
      this.waiters.add(check); check();
    });
  }
  got(type, fn = () => true, ms) { return this.until(() => this.msgs.find(m => m.t === type && fn(m)), type, ms); }
  ready() { return this.until(() => this.welcome && this.pos && this.row(), 'entrar na partida'); }
  row(id = this.welcome?.id) { return this.snap?.p.find(r => r[0] === id); }
  state(yaw = 0, pitch = 0, w = 0) { this.send({ t: 'st', ...this.pos, yw: yaw, pt: pitch, w, ps: 0, ln: 0, sp: 0 }); }
  // anda em linha reta dentro do limite de velocidade que o servidor aceita
  async walkTo(x, z) {
    for (let last = performance.now(); ;) {
      const n = performance.now(), step = Math.min(1, (n - last) / 1000 * 12 + 0.05); last = n;
      const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz), k = Math.min(1, step / (d || 1));
      this.pos.x += dx * k; this.pos.z += dz * k; this.state();
      if (d < 0.3) return;
      await sleep(30);
    }
  }
}
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
// Dois jogadores frente a frente: o atacante anda até um lado livre da vítima, que fica parada.
async function duel(t, opts, loA = {}, loV = {}) {
  const { port } = await startServer(t, ...opts);
  const a = new Client(port, 'A', { lo: loA }), v = new Client(port, 'V', { lo: loV });
  await Promise.all([a.ready(), v.ready()]);
  M.setMap(a.welcome.map);
  return { port, a, v, ...(await approach(a, v)) };
}
async function approach(a, v, gap = 1.4) {
  const { x, y, z } = v.pos;
  const [ox, oz] = [[0, gap], [gap, 0], [0, -gap], [-gap, 0]].find(([i, j]) => M.free(x + i, y + 0.05, z + j) && M.los([x, y + 1.2, z], [x + i, y + 1.6, z + j]));
  a.pos.y = y;
  await a.walkTo(x + ox, z + oz);
  return { yaw: Math.atan2(ox, oz), back: Math.atan2(-ox, -oz) };   // yaw de A para V; o de V para A
}
module.exports = { startServer, startWithBots, Client, sleep, M, WP, duel, approach };
