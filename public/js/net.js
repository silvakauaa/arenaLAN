// Conexão WebSocket, relógio do servidor e distribuição das mensagens como eventos.
import { G, emit } from './state.js';
import { ligadoDireto, soqueteDireto, desligaDireto } from './direto.js';
import { PROTO, INTERP_DELAY } from '../shared/map.js';

let ws = null, clockOff = null;
// Uma conexão só, do menu ao fim: ao abrir o jogo ela entra no lobby da sala; JOGAR pede a partida por ela mesma.
let quem = null, querJogar = false, jaEstive = false, recusado = false, piEm = 0;   // quem: função que devolve { name, color, lo, sala, time }
let token = '', inGame = false, tries = 0, retryTimer = 0, lastRx = 0;
const MAX_TRIES = 12, SILENCE_MS = 6000;
const localNow = () => performance.now() / 1000;
export const serverNow = () => localNow() + (clockOff ?? 0);
export const renderTime = () => serverNow() - INTERP_DELAY;
export function send(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }
export function connected() { return ws && ws.readyState === 1; }
// sala de outro PC (entrou por código): a página continua vindo do próprio localhost, só o WebSocket vai para lá.
// Fica na sessão da aba, para sair e voltar ao menu não perder a sala do amigo.
let destino = ''; try { destino = sessionStorage.getItem('arenaDestino') || ''; } catch { /* */ }
export const servidor = () => destino || location.host;
// pela internet (túnel) tudo é cifrado: https e wss
export const ehPonte = h => /\.(trycloudflare\.com|pinggy\.net|pinggy-free\.link|pinggy\.link|pinggy\.online)$/i.test(h);
const cifrado = h => ehPonte(h) || (location.protocol === 'https:' && h === location.host);
export const urlServidor = (h = servidor()) => `${cifrado(h) ? 'https' : 'http'}://${h}`;
export const salaRemota = () => !!destino || ligadoDireto();
export function setServidor(h) { desligaDireto(); destino = h && h !== location.host ? h : ''; try { destino ? sessionStorage.setItem('arenaDestino', destino) : sessionStorage.removeItem('arenaDestino'); } catch { /* */ } }

const daqui = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const cara = () => ({ v: PROTO, ...quem(), dono: daqui && !salaRemota() ? 1 : undefined, volta: jaEstive ? 1 : undefined, tk: token || undefined });
export function entraLobby(f) { if (f) quem = f; recusado = false; abre(); }
export function connect() { querJogar = true; recusado = false; if (connected()) send({ t: 'join', ...cara() }); else abre(); }
function abre() {
  if (!quem || ws && ws.readyState <= 1) return;
  clearTimeout(retryTimer);
  const sock = ws = ligadoDireto() ? soqueteDireto() : new WebSocket(urlServidor().replace(/^http/, 'ws') + '/');
  lastRx = performance.now(); piEm = 0;
  ws.onopen = () => { if (ws === sock) send({ t: querJogar || inGame ? 'join' : 'lobby', ...cara() }); };
  ws.onmessage = e => {
    if (ws !== sock) return;
    lastRx = performance.now(); piEm = 0;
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
    else if (m.t === 'w') { G.myId = m.id; G.team = m.team; token = m.tk || ''; inGame = true; querJogar = false; jaEstive = true; tries = 0; }
    else if (m.t === 'lb') { jaEstive = true; tries = 0; }
    else if (m.t === 'sai' || m.t === 'espera') { inGame = querJogar = false; token = ''; clockOff = null; }   // de volta ao lobby, na mesma conexão
    else if (m.t === 'err') { inGame = querJogar = false; token = ''; recusado = true; }   // recusado: insistir não adianta
    emit(m.t, m);
  };
  ws.onclose = () => { if (ws === sock) dropped(); };
}
// Caiu: se estava em partida tenta voltar sozinho (0,5 s, 1 s, 2 s e depois a cada 4 s); o token devolve time e placar.
function dropped() {
  const old = ws;
  ws = null; clockOff = null;
  try { old?.close(); } catch { /* */ }
  // a direta emudeceu: quem veio pelo link volta por ele; quem veio por código não tem outro caminho (senão cairia na própria sala)
  if (old?.direto) { if (ehPonte(servidor())) { desligaDireto(); tries = 0; } else if (!ligadoDireto()) tries = MAX_TRIES; }
  if (inGame && tries < MAX_TRIES) {
    const wait = Math.min(4000, 500 * 2 ** tries++);
    emit('reconnecting', { n: tries, max: MAX_TRIES });
    retryTimer = setTimeout(abre, wait);
    return;
  }
  const was = inGame || querJogar;
  if (was) { inGame = querJogar = false; token = ''; tries = 0; }
  G.lobby = []; G.lobbyDono = 0; G.lobbySala = null;
  // no menu volta ao lobby sem alarde, para sempre: a sala pode abrir de novo a qualquer momento
  if (!recusado) retryTimer = setTimeout(abre, Math.min(8000, 700 * 2 ** Math.min(6, tries++)));
  emit('disconnect', { was });
}
// entrou pela ponte da internet e a conexão direta abriu: passa a partida para ela. O token devolve time e placar; se a direta
// cair depois, a volta automática usa a ponte de novo.
export function passaParaDireto() {
  if (!quem || !ligadoDireto() || ws?.direto) return; const velho = ws; ws = null; clockOff = null; abre(); if (!velho) return; velho.onclose = null; try { velho.close(); } catch { /* */ }
}
// larga esta sala de vez (vai para outra, ou o servidor não responde)
export function disconnect() { const v = ws; ws = null; clockOff = null; inGame = querJogar = jaEstive = false; token = ''; tries = 0; G.lobby = []; G.lobbyDono = 0; G.lobbySala = null; clearTimeout(retryTimer); if (v) { v.onclose = null; try { v.close(); } catch { /* */ } } }
setInterval(() => {
  // servidor mudo (cabo/Wi-Fi caiu): o navegador demoraria muito para avisar
  if (ws && inGame && performance.now() - lastRx > SILENCE_MS) { dropped(); return; }
  // no lobby só cai se uma pergunta ficou sem resposta: com a aba escondida o navegador quase para este relógio
  if (ws?.readyState === 0 && performance.now() - lastRx > 12000) { dropped(); return; }   // ficou pendurada ao abrir
  if (ws && !inGame && piEm && performance.now() - piEm > 10000) { dropped(); return; }
  if (connected()) { if (!piEm) piEm = performance.now(); send({ t: 'pi', c: performance.now(), p: ligadoDireto() ? G.ping | 0 : undefined }); }
}, 2000);
