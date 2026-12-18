// Servidor do Arena LAN: HTTP estático + WebSocket (implementação própria, sem dependências) + lógica da partida.
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const os = require('node:os');
const { execFile, exec } = require('node:child_process');

/*MAP_INLINE*/ const M = require('./public/shared/map.js');
const { SPAWNS, WAYPOINTS, WEAPONS, EYE, GRAVITY, ARENA, move, rayWorld, rayBox, playerBoxes, los, falloff,
        PROTO, MAX_REWIND, MAX_SPEED } = M;

// ---------- Configuração (argumentos: porta bots dificuldade) ou arena-config.json ao lado do exe
let sea = null;
try { sea = require('node:sea'); if (!sea.isSea()) sea = null; } catch { sea = null; }
const BASE_DIR = sea ? path.dirname(process.execPath) : __dirname;
let cfg = {};
try { cfg = JSON.parse(fs.readFileSync(path.join(BASE_DIR, 'arena-config.json'), 'utf8')); } catch { /* opcional */ }
const rawArgs = sea && process.argv[1] !== process.execPath ? process.argv.slice(1) : process.argv.slice(2);
const args = rawArgs.filter(a => !a.startsWith('--'));
const PORT = Number(args[0] || cfg.porta || process.env.PORT || 3000) || 3000;
const NBOTS = Math.max(0, Math.min(12, Number(args[1] ?? cfg.bots ?? 4)));
const DIFF = String(args[2] || cfg.dificuldade || 'normal').toLowerCase();
const SKILL = { facil: 0.55, normal: 1, dificil: 1.45 }[DIFF] ?? 1;
const OPEN_BROWSER = !process.argv.includes('--sem-navegador') && cfg.abrirNavegador !== false;
const MATCH_TIME = Number(cfg.tempoPartida || 300), SCORE_LIMIT = Number(cfg.limiteAbates || 25);
const RESPAWN_TIME = 3;
const argVal = k => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').split('=')[1];
const TICK_HZ = Math.max(10, Math.min(60, Number(argVal('tick') || cfg.tickHz || 30)));
const TICK_MS = 1000 / TICK_HZ;
// --lag=ms simula latência (em cada sentido) para testar a compensação; --stats mostra o custo do tick
const LAG_MS = Math.max(0, Number((process.argv.find(a => a.startsWith('--lag=')) || '--lag=0').slice(6)) || 0);
const STATS = process.argv.includes('--stats');

// ---------- Arquivos estáticos (do disco em desenvolvimento, embutidos quando é .exe)
const FILES = {
  '/': ['index.html', 'public/index.html'],
  '/index.html': ['index.html', 'public/index.html'],
  '/game.js': ['game.js', 'public/game.js'],
  '/shared/map.js': ['map.js', 'public/shared/map.js'],
  '/lib/three.module.js': ['three.module.js', 'node_modules/three/build/three.module.js'],
  '/lib/three.core.js': ['three.core.js', 'node_modules/three/build/three.core.js'],
};
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const cache = new Map();
function loadFile(route) {
  const f = FILES[route];
  if (!f) return null;
  if (cache.has(route)) return cache.get(route);
  let data;
  try { data = sea ? Buffer.from(sea.getAsset(f[0])) : fs.readFileSync(path.join(__dirname, f[1])); }
  catch { return null; }
  if (sea) cache.set(route, data);   // em dev relê do disco para facilitar edição
  return data;
}
function serveStatic(req, res) {
  let route;
  try { route = new URL(req.url, 'http://localhost').pathname; } catch { res.writeHead(400); return res.end(); }
  const data = loadFile(route);
  if (!data) { res.writeHead(404); return res.end('404'); }
  const ext = path.extname(FILES[route][0]);
  res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  res.end(data);
}

// ---------- WebSocket mínimo (RFC 6455)
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
function frame(op, payload) {
  const len = payload.length;
  let h;
  if (len < 126) { h = Buffer.from([0x80 | op, len]); }
  else if (len < 65536) { h = Buffer.alloc(4); h[0] = 0x80 | op; h[1] = 126; h.writeUInt16BE(len, 2); }
  else { h = Buffer.alloc(10); h[0] = 0x80 | op; h[1] = 127; h.writeBigUInt64BE(BigInt(len), 2); }
  return Buffer.concat([h, payload]);
}
class Conn {
  constructor(socket) {
    this.s = socket; this.buf = Buffer.alloc(0); this.frag = []; this.open = true;
    this.onmsg = null; this.onclose = null;
    socket.setNoDelay(true);
    socket.on('data', c => this.data(c));
    socket.on('close', () => this.closed());
    socket.on('error', () => this.closed());
  }
  data(chunk) {
    this.buf = Buffer.concat([this.buf, chunk]);
    while (this.open) {
      const b = this.buf;
      if (b.length < 2) return;
      const fin = b[0] & 0x80, op = b[0] & 0x0f, masked = b[1] & 0x80;
      let len = b[1] & 0x7f, off = 2;
      if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (b.length < 10) return; len = Number(b.readBigUInt64BE(2)); off = 10; }
      if (len > 1 << 20) return this.s.destroy();
      const maskAt = off;
      if (masked) off += 4;
      if (b.length < off + len) return;
      const payload = Buffer.from(b.subarray(off, off + len));
      if (masked) for (let i = 0; i < len; i++) payload[i] ^= b[maskAt + (i & 3)];
      this.buf = b.subarray(off + len);
      if (op === 8) { try { this.s.end(frame(8, Buffer.alloc(0))); } catch { /* */ } return this.closed(); }
      if (op === 9) { this.s.write(frame(10, payload)); continue; }
      if (op === 10) continue;
      if (op === 1 || op === 0) {
        this.frag.push(payload);
        if (fin) {
          const text = Buffer.concat(this.frag).toString('utf8'); this.frag = [];
          let msg; try { msg = JSON.parse(text); } catch { continue; }
          try { this.onmsg?.(msg); } catch (e) { console.error('Erro ao tratar mensagem:', e); }
        }
      }
    }
  }
  send(obj) {
    if (!this.open) return;
    const s = typeof obj === 'string' ? obj : JSON.stringify(obj);
    this.s.write(frame(1, Buffer.from(s)));
  }
  closed() { if (!this.open) return; this.open = false; this.s.destroy(); this.onclose?.(); }
}

// ---------- Estado da partida
const players = new Map();
let nextId = 1;
const now = () => performance.now() / 1000;
let state = 'play', matchEnd = now() + MATCH_TIME, endAt = 0;
const BOT_NAMES = ['Bot Recapagem', 'Bot Alinhamento', 'Bot Balanceamento', 'Bot Calibragem', 'Bot Rodízio', 'Bot Válvula',
                   'Bot Banda', 'Bot Carcaça', 'Bot Aro', 'Bot Camber', 'Bot Caster', 'Bot Torque'];

function broadcast(obj, except) {
  const s = JSON.stringify(obj);
  for (const p of players.values()) if (p.conn && p !== except) p.conn.send(s);
}
function newPlayer(name, color, conn, bot) {
  const p = { id: nextId++, name, color, conn, bot, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0,
              hp: 100, alive: false, k: 0, d: 0, w: 0, respawnAt: 0,
              lastShot: WEAPONS.map(() => -1e9), ammo: WEAPONS.map(W => W.mag), reloadEnd: WEAPONS.map(() => 0),
              hist: [], lastSt: null, viol: 0,
              onGround: true, target: null, nextThink: 0, reactAt: 0, nextShot: 0, strafe: 1, wp: null,
              stuckAt: 0, sx: 0, sz: 0, wantsMove: false, jump: false };
  players.set(p.id, p);
  return p;
}
function spawn(p) {
  let best = SPAWNS[0], bs = -1;
  for (const s of SPAWNS) {
    let m = 1e9;
    for (const o of players.values()) if (o !== p && o.alive) m = Math.min(m, Math.hypot(o.x - s[0], o.z - s[1]));
    const sc = Math.min(m, 200) + Math.random() * 10;
    if (sc > bs) { bs = sc; best = s; }
  }
  Object.assign(p, { x: best[0], y: 0, z: best[1], vx: 0, vy: 0, vz: 0, hp: 100, alive: true, target: null, wp: null });
  p.yaw = Math.atan2(p.x, p.z);
  p.ammo = WEAPONS.map(W => W.mag); p.reloadEnd = WEAPONS.map(() => 0);
  p.lastSt = { t: now(), x: p.x, y: p.y, z: p.z };
  p.conn?.send({ t: 'sp', x: p.x, y: p.y, z: p.z, yaw: p.yaw });
}
function damage(v, a, dmg, w, head) {
  if (!v.alive || state !== 'play') return;
  v.hp = Math.max(0, v.hp - dmg);
  v.conn?.send({ t: 'dmg', hp: v.hp, fx: a.x, fz: a.z });
  const dead = v.hp <= 0;
  a.conn?.send({ t: 'hm', hd: head ? 1 : 0, k: dead ? 1 : 0 });
  if (!dead) return;
  v.alive = false; v.d++; v.respawnAt = now() + RESPAWN_TIME;
  if (a !== v) a.k++;
  broadcast({ t: 'kill', k: a.id, v: v.id, w, hd: head ? 1 : 0 });
  if (a.k >= SCORE_LIMIT) endMatch();
}
function endMatch() {
  if (state !== 'play') return;
  state = 'end'; endAt = now() + 10;
  const win = [...players.values()].sort((a, b) => b.k - a.k || a.d - b.d)[0];
  for (const p of players.values()) p.alive = false;
  broadcast({ t: 'end', win: win ? win.name : '-', wid: win ? win.id : 0 });
}
function startMatch() {
  state = 'play'; matchEnd = now() + MATCH_TIME;
  for (const p of players.values()) { p.k = 0; p.d = 0; p.alive = false; p.respawnAt = 0; }
  broadcast({ t: 'start' });
}

// ---------- Histórico de posições (lag compensation)
const HIST_KEEP = 1.0;   // s guardados (folga para o rebobinamento e para uma futura killcam)
function recordHistory(t) {
  for (const p of players.values()) {
    p.hist.push([t, p.x, p.y, p.z, p.alive ? 1 : 0]);
    while (p.hist.length && p.hist[0][0] < t - HIST_KEEP) p.hist.shift();
  }
}
// Posição do jogador no instante rt (interpolada no histórico); null se estava morto.
function posAt(p, rt) {
  const h = p.hist;
  if (!h.length || rt >= h[h.length - 1][0]) return p.alive ? [p.x, p.y, p.z] : null;
  if (rt <= h[0][0]) return h[0][4] ? [h[0][1], h[0][2], h[0][3]] : null;
  for (let i = h.length - 2; i >= 0; i--) {
    const a = h[i], b = h[i + 1];
    if (a[0] <= rt) {
      if (!a[4] || !b[4]) {   // morreu ou renasceu entre as amostras: usa a amostra mais próxima, sem interpolar
        const s = rt - a[0] < (b[0] - a[0]) / 2 ? a : b;
        return s[4] ? [s[1], s[2], s[3]] : null;
      }
      const f = (rt - a[0]) / Math.max(1e-6, b[0] - a[0]);
      return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f];
    }
  }
  return null;
}

const shotStats = { recebidos: 0, aceitos: 0, cadencia: 0, municao: 0, recarga: 0, invalidos: 0 };
// Tiro autoritativo: o cliente manda origem, direções e o instante que estava vendo (rt, relógio do servidor).
// O servidor rebobina os outros jogadores até rt (no máximo MAX_REWIND) e refaz o raycast.
function onShot(p, m) {
  shotStats.recebidos++;
  if (state !== 'play' || !p.alive) return;
  const w = m.w | 0, W = WEAPONS[w];
  if (!W || w < 0) { shotStats.invalidos++; return; }
  const t = now();
  // recarga concluída?
  if (p.reloadEnd[w] && t >= p.reloadEnd[w]) { p.ammo[w] = W.mag; p.reloadEnd[w] = 0; }
  if (p.reloadEnd[w]) { shotStats.recarga++; return; }
  if (t - p.lastShot[w] < W.rate * 0.8) { shotStats.cadencia++; return; }   // 20% de folga para jitter da rede
  if (p.ammo[w] <= 0) { shotStats.municao++; return; }
  const num = v => Number.isFinite(+v);
  if (!Array.isArray(m.d) || !m.d.length) { shotStats.invalidos++; return; }
  const dirs = [];
  for (const d of m.d.slice(0, W.pellets)) {
    if (!Array.isArray(d) || d.length !== 3 || !d.every(num)) continue;
    const L = Math.hypot(+d[0], +d[1], +d[2]);
    if (L < 0.98 || L > 1.02) continue;
    dirs.push([d[0] / L, d[1] / L, d[2] / L]);
  }
  if (!dirs.length) { shotStats.invalidos++; return; }
  p.lastShot[w] = t; p.ammo[w]--;
  shotStats.aceitos++;
  // origem: aceita a do cliente se estiver perto do que o servidor sabe; senão usa a do servidor
  const eye = [p.x, p.y + EYE, p.z];
  let o = eye;
  if (Array.isArray(m.o) && m.o.length === 3 && m.o.every(num)) {
    const c = m.o.map(Number);
    if (Math.hypot(c[0] - eye[0], c[1] - eye[1], c[2] - eye[2]) < 2.5) o = c;
  }
  const rt = Math.min(t, Math.max(t - MAX_REWIND, num(m.rt) ? +m.rt : t));
  const targets = [];
  for (const v of players.values()) {
    if (v === p || !v.alive) continue;
    const pos = posAt(v, rt);
    if (pos) targets.push({ v, boxes: playerBoxes(pos[0], pos[1], pos[2]), dist: Math.hypot(pos[0] - o[0], pos[2] - o[2]) });
  }
  const acc = new Map(), ends = [];
  for (const d of dirs) {
    let best = rayWorld(o, d, W.range), hit = null;
    for (const tg of targets) for (const hb of tg.boxes) {
      const tt = rayBox(o, d, hb.b);
      if (tt !== null && tt < best) { best = tt; hit = { tg, head: hb.head }; }
    }
    ends.push([r2(o[0] + d[0] * best), r2(o[1] + d[1] * best), r2(o[2] + d[2] * best)]);
    if (!hit) continue;
    const e = acc.get(hit.tg.v) || { d: 0, hd: false };
    e.d += W.dmg * (hit.head ? W.head : 1) * falloff(w, best);
    e.hd = e.hd || hit.head;
    acc.set(hit.tg.v, e);
  }
  broadcast({ t: 'fx', i: p.id, w, o: o.map(r2), e: ends }, p);
  for (const [v, e] of acc) damage(v, p, Math.round(e.d), w, e.hd);
}
function onReload(p, m) {
  const w = m.w | 0, W = WEAPONS[w];
  if (!W || !p.alive || p.reloadEnd[w] || p.ammo[w] >= W.mag) return;
  p.reloadEnd[w] = now() + W.reload * 0.85;   // folga para latência
}

// ---------- Bots
const BOT_SPEED = 5.5, BOT_DMG = 11;
const pick = a => a[Math.floor(Math.random() * a.length)];
function updateBot(b, dt, t) {
  if (!b.alive) return;
  if (t >= b.nextThink) {
    b.nextThink = t + 0.25 + Math.random() * 0.2;
    const eye = [b.x, b.y + EYE, b.z];
    let best = null, bd = 70;
    for (const o of players.values()) {
      if (o === b || !o.alive) continue;
      const d = Math.hypot(o.x - b.x, o.y - b.y, o.z - b.z);
      if (d < bd && los(eye, [o.x, o.y + 1.5, o.z])) { bd = d; best = o; }
    }
    if (!best && b.target && b.target.alive) b.wp = [b.target.x, b.target.z];   // vai até onde viu por último
    if (best !== b.target) { b.target = best; if (best) b.reactAt = t + (0.45 + Math.random() * 0.4) / SKILL; }
    if (Math.random() < 0.25) b.strafe = Math.random() < 0.5 ? -1 : 1;
    if (Math.random() < 0.04 && b.onGround) b.jump = true;
    if (!b.target && (!b.wp || Math.hypot(b.wp[0] - b.x, b.wp[1] - b.z) < 2.5)) b.wp = pick(WAYPOINTS);
  }
  if (t >= b.stuckAt) {
    if (b.wantsMove && Math.hypot(b.x - b.sx, b.z - b.sz) < 0.8) { b.wp = pick(WAYPOINTS); b.jump = true; b.strafe *= -1; }
    b.sx = b.x; b.sz = b.z; b.stuckAt = t + 1.2;
  }
  let mx = 0, mz = 0;
  const T = b.target;
  if (T && T.alive) {
    const dx = T.x - b.x, dz = T.z - b.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
    b.yaw = Math.atan2(-dx, -dz);
    b.pitch = Math.atan2((T.y + 1.4) - (b.y + EYE), d);
    const fwd = d > 20 ? 1 : d < 7 ? -0.6 : 0;
    mx = ux * fwd - uz * b.strafe * 0.8;
    mz = uz * fwd + ux * b.strafe * 0.8;
    if (t >= b.reactAt && t >= b.nextShot) botShoot(b, T, Math.hypot(dx, T.y - b.y, dz), t);
  } else if (b.wp) {
    const dx = b.wp[0] - b.x, dz = b.wp[1] - b.z, d = Math.hypot(dx, dz) || 1;
    mx = dx / d; mz = dz / d;
    b.yaw = Math.atan2(-dx, -dz); b.pitch = 0;
  }
  const L = Math.hypot(mx, mz);
  b.wantsMove = L > 0.1;
  b.vx = L > 0.1 ? mx / L * BOT_SPEED : 0;
  b.vz = L > 0.1 ? mz / L * BOT_SPEED : 0;
  if (b.jump && b.onGround) b.vy = 8.2;
  b.jump = false;
  b.vy -= GRAVITY * dt;
  const p = { x: b.x, y: b.y, z: b.z }, v = { x: b.vx, y: b.vy, z: b.vz };
  b.onGround = move(p, v, dt);
  b.x = p.x; b.y = p.y; b.z = p.z; b.vy = v.y;
}
function botShoot(b, T, d, t) {
  b.nextShot = t + 0.17 + Math.random() * 0.12;
  const eye = [b.x, b.y + EYE, b.z];
  const chance = Math.max(0.06, Math.min(0.62, 0.6 - d * 0.009)) * SKILL;
  let end;
  if (Math.random() < chance) {
    const head = Math.random() < 0.12 * SKILL;
    end = [T.x, T.y + (head ? 1.65 : 1.1), T.z];
    damage(T, b, Math.round(BOT_DMG * (head ? 1.6 : 1)), 0, head);
  } else {
    const aim = [T.x + (Math.random() - 0.5) * 3, T.y + 0.3 + Math.random() * 2, T.z + (Math.random() - 0.5) * 3];
    const dir = [aim[0] - eye[0], aim[1] - eye[1], aim[2] - eye[2]];
    const L = Math.hypot(...dir) || 1;
    for (let i = 0; i < 3; i++) dir[i] /= L;
    const dist = rayWorld(eye, dir, 120);
    end = [eye[0] + dir[0] * dist, eye[1] + dir[1] * dist, eye[2] + dir[2] * dist];
  }
  broadcast({ t: 'fx', i: b.id, w: 0, o: eye.map(v => +v.toFixed(2)), e: [end.map(v => +v.toFixed(2))] });
}

// ---------- Rede
const r2 = v => Math.round(v * 100) / 100;
function snapshot(t) {
  const tl = Math.max(0, Math.round(state === 'play' ? matchEnd - t : endAt - t));
  const p = [];
  for (const q of players.values())
    p.push([q.id, q.name, q.color, r2(q.x), r2(q.y), r2(q.z), r2(q.yaw), r2(q.pitch), q.alive ? 1 : 0, q.w, q.k, q.d, q.bot ? 1 : 0, q.hp]);
  return { t: 's', ts: +t.toFixed(4), st: state, tl, p };
}
// Anti-speedhack simples: compara o deslocamento com o tempo desde a última posição aceita.
const moveStats = { correcoes: 0 };
function acceptMove(me, x, y, z) {
  const t = now(), L = me.lastSt || { t, x: me.x, y: me.y, z: me.z };
  const dt = Math.min(1, t - L.t);
  const horiz = Math.hypot(x - L.x, z - L.z), up = y - L.y;
  const okH = horiz <= MAX_SPEED * 1.25 * dt + 1.0;   // folga para pacotes agrupados
  const okV = up <= 9 * dt + 1.0;                       // pulo + degraus; queda é livre
  if (okH && okV) {
    me.x = x; me.y = y; me.z = z; me.lastSt = { t, x, y, z };
    return;
  }
  me.viol++; moveStats.correcoes++;
  me.lastSt = { t, x: me.x, y: me.y, z: me.z };
  me.conn?.send({ t: 'cor', x: r2(me.x), y: r2(me.y), z: r2(me.z) });
}
function handleConn(rawConn) {
  // com --lag, atrasa envio e recebimento para simular uma rede ruim
  const conn = LAG_MS ? {
    get open() { return rawConn.open; },
    send: o => { const s = typeof o === 'string' ? o : JSON.stringify(o); setTimeout(() => rawConn.send(s), LAG_MS); },
  } : rawConn;
  let me = null;
  const onmsg = m => {
    if (!m || typeof m.t !== 'string') return;
    if (m.t === 'pi') { conn.send({ t: 'po', c: m.c }); return; }
    if (m.t === 'join' && !me) {
      if (m.v !== PROTO) {
        conn.send({ t: 'err', m: 'Versão do jogo diferente da do servidor. Recarregue a página (Ctrl+F5).' });
        return;
      }
      const name = String(m.name || '').replace(/[^\p{L}\p{N} _\-.]/gu, '').trim().slice(0, 16) || 'Jogador';
      const color = Math.abs(m.color | 0) % M.PLAYER_COLORS.length;
      me = newPlayer(name, color, conn, false);
      conn.send({ t: 'w', id: me.id, lim: SCORE_LIMIT });
      broadcast({ t: 'msg', m: `${name} entrou na partida` });
      console.log(`[+] ${name} entrou (${players.size} na sala)`);
      return;
    }
    if (!me) return;
    if (m.t === 'st' && me.alive) {
      const n = k => (Number.isFinite(+m[k]) ? +m[k] : null);
      const x = n('x'), y = n('y'), z = n('z');
      if (x !== null && z !== null && y !== null)
        acceptMove(me, Math.max(-ARENA, Math.min(ARENA, x)), Math.max(0, Math.min(20, y)), Math.max(-ARENA, Math.min(ARENA, z)));
      if (n('yw') !== null) me.yaw = +m.yw;
      if (n('pt') !== null) me.pitch = Math.max(-1.6, Math.min(1.6, +m.pt));
      me.w = Math.abs(m.w | 0) % WEAPONS.length;
    } else if (m.t === 'sh') onShot(me, m);
    else if (m.t === 'rl') onReload(me, m);
  };
  rawConn.onmsg = LAG_MS ? m => setTimeout(() => onmsg(m), LAG_MS) : onmsg;
  rawConn.onclose = () => {
    if (!me) return;
    players.delete(me.id);
    for (const p of players.values()) if (p.target === me) p.target = null;
    broadcast({ t: 'msg', m: `${me.name} saiu` });
    console.log(`[-] ${me.name} saiu (${players.size} na sala)`);
  };
}

const server = http.createServer(serveStatic);
server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key || (req.headers.upgrade || '').toLowerCase() !== 'websocket') return socket.destroy();
  const accept = crypto.createHash('sha1').update(key + WS_GUID).digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
               `Sec-WebSocket-Accept: ${accept}\r\n\r\n`);
  handleConn(new Conn(socket));
});

for (let i = 0; i < NBOTS; i++) newPlayer(BOT_NAMES[i % BOT_NAMES.length], i % M.PLAYER_COLORS.length, null, true);

let last = now();
const tickStats = { n: 0, soma: 0, max: 0, bytes: 0 };
// Agendador com acumulador: no Windows o setInterval arredonda para ~15,6 ms (33 ms viravam ~47 ms).
// Aqui cada tick roda quando "vence", mantendo a frequência média exata; o snapshot leva o ts real.
let nextTick = now();
(function scheduler() {
  const t = now();
  for (let n = 0; t >= nextTick && n < 4; n++) { tick(); nextTick += TICK_MS / 1000; }
  if (t - nextTick > 0.5) nextTick = t;   // ficou muito para trás (PC travou): não tenta recuperar tudo
  setTimeout(scheduler, Math.max(1, (nextTick - now()) * 1000 - 1));
})();
function tick() {
  const t = now(), dt = Math.min(0.1, t - last);
  last = t;
  if (state === 'play') {
    for (const p of players.values()) {
      if (!p.alive && t >= p.respawnAt) spawn(p);
      if (p.bot) updateBot(p, dt, t);
    }
    if (t >= matchEnd) endMatch();
  } else if (t >= endAt) startMatch();
  recordHistory(t);
  if ([...players.values()].some(p => p.conn)) {
    const snap = snapshot(t);
    tickStats.bytes += JSON.stringify(snap).length;
    broadcast(snap);
  }
  const cost = (now() - t) * 1000;
  tickStats.n++; tickStats.soma += cost; tickStats.max = Math.max(tickStats.max, cost);
}
if (STATS) setInterval(() => {
  const s = tickStats;
  console.log(`[stats] tick ${TICK_HZ} Hz: média ${(s.soma / Math.max(1, s.n)).toFixed(3)} ms, pico ${s.max.toFixed(3)} ms, ` +
              `snapshot ~${Math.round(s.bytes / Math.max(1, s.n))} B | tiros ${JSON.stringify(shotStats)} | correções ${moveStats.correcoes}`);
  s.n = 0; s.soma = 0; s.max = 0; s.bytes = 0;
}, 5000);

function lanIps() {
  const ips = [];
  for (const list of Object.values(os.networkInterfaces()))
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) ips.push(a.address);
  return ips;
}
function openBrowser(url) {
  // tenta abrir em janela de aplicativo (Edge/Chrome); senão usa o navegador padrão
  const cands = [
    path.join(process.env['ProgramFiles(x86)'] || '', 'Microsoft/Edge/Application/msedge.exe'),
    path.join(process.env.ProgramFiles || '', 'Microsoft/Edge/Application/msedge.exe'),
    path.join(process.env.ProgramFiles || '', 'Google/Chrome/Application/chrome.exe'),
    path.join(process.env.LOCALAPPDATA || '', 'Google/Chrome/Application/chrome.exe'),
  ];
  const exe = cands.find(c => { try { return fs.existsSync(c); } catch { return false; } });
  if (exe) execFile(exe, [`--app=${url}`, '--start-maximized'], () => {});
  else if (process.platform === 'win32') exec(`start "" "${url}"`);
}

server.on('error', e => {
  console.error(e.code === 'EADDRINUSE' ? `\nA porta ${PORT} já está em uso. O Arena LAN já está aberto?` : e);
  setTimeout(() => process.exit(1), 8000);
});
server.listen(PORT, '0.0.0.0', () => {
  console.log('\n  ==============================');
  console.log('        ARENA LAN - servidor');
  console.log('  ==============================\n');
  console.log(`  Bots: ${NBOTS}  |  Dificuldade: ${DIFF}  |  Partida: ${MATCH_TIME}s ou ${SCORE_LIMIT} abates\n`);
  console.log(`  Neste PC:      http://localhost:${PORT}`);
  for (const ip of lanIps()) console.log(`  Amigos na LAN: http://${ip}:${PORT}`);
  console.log('\n  Feche esta janela para encerrar o servidor.\n');
  if (OPEN_BROWSER) openBrowser(`http://localhost:${PORT}`);
});
