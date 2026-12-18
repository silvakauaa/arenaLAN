// Conexão WebSocket, relógio do servidor e distribuição das mensagens como eventos.
import { G, emit } from './state.js';
import { PROTO, INTERP_DELAY } from '../shared/map.js';

let ws = null, clockOff = null, room = location.host, retry = null, onOpen = null;
const localNow = () => performance.now() / 1000;
export const serverNow = () => localNow() + (clockOff ?? 0);
export const renderTime = () => serverNow() - INTERP_DELAY;
export function send(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }
export function connected() { return ws && ws.readyState === 1; }

export const roomHost = () => room;
export const atHome = () => room === location.host;
// Conecta na sala e fica ligado enquanto a página estiver aberta (o lobby usa a mesma conexão da partida).
// hello(): primeira mensagem; é guardada para as reconexões automáticas.
export function connect(hello, host = room) {
  clearTimeout(retry); onOpen = hello; room = host;
  if (ws) { const old = ws; ws = null; old.onclose = old.onmessage = null; old.close(); }
  clockOff = null;
  const sock = ws = new WebSocket(`ws://${host}`);
  const giveUp = setTimeout(() => sock.close(), 6000);   // endereço que não responde
  let opened = false;
  sock.onopen = () => { opened = true; clearTimeout(giveUp); onOpen(); emit('conn'); };
  sock.onmessage = e => {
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
  sock.onclose = () => {
    clearTimeout(giveUp);
    if (ws !== sock) return;
    ws = null; clockOff = null;
    const failed = room;
    if (!opened) room = location.host;   // a outra sala não respondeu: volta para a do próprio endereço
    emit('disconnect', { opened, room: failed });
    retry = setTimeout(() => connect(onOpen, room), opened ? 1500 : 3000);
  };
}
export const version = PROTO;
setInterval(() => { if (G.joined) send({ t: 'pi', c: performance.now() }); }, 2000);
