// Conexão WebSocket, relógio do servidor e distribuição das mensagens como eventos.
import { G, emit } from './state.js';
import { PROTO, INTERP_DELAY } from '../shared/map.js';

let ws = null, clockOff = null;
const localNow = () => performance.now() / 1000;
export const serverNow = () => localNow() + (clockOff ?? 0);
export const renderTime = () => serverNow() - INTERP_DELAY;
export function send(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }
export function connected() { return ws && ws.readyState === 1; }

export function connect(name, color, lo) {
  if (ws && ws.readyState <= 1) return;
  ws = new WebSocket(`ws://${location.host}`);
  ws.onopen = () => send({ t: 'join', v: PROTO, name, color, lo });
  ws.onmessage = e => {
    let m; try { m = JSON.parse(e.data); } catch { return; }
    if (m.t === 's') {
      // relógio: sobe na hora com um snapshot "mais rápido", desce devagar (absorve o jitter)
      const off = m.ts - localNow();
      if (clockOff === null || off > clockOff) clockOff = off; else clockOff += (off - clockOff) * 0.01;
      G.roster = m.p; G.matchState = m.st; G.timeLeft = m.tl; G.teamScore = m.sc || [0, 0, 0];
      G.flags = m.fl || []; G.tags = m.tg || []; G.reveals = m.rv || []; G.smokes = m.sm || [];
      const mine = m.p.find(r => r[0] === G.myId);
      if (mine) { G.team = mine[14]; G.me.serverHp = mine[13]; }
    } else if (m.t === 'po') G.ping = Math.round(performance.now() - m.c);
    else if (m.t === 'w') { G.myId = m.id; G.team = m.team; }
    emit(m.t, m);
  };
  ws.onclose = () => { clockOff = null; emit('disconnect'); };
}
export function disconnect() { try { ws?.close(); } catch { /* */ } }
setInterval(() => { if (G.joined) send({ t: 'pi', c: performance.now() }); }, 2000);
