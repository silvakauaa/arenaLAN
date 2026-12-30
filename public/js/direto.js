// Conexão direta entre dois PCs pela internet (WebRTC), sem túnel, VPN, conta nem porta aberta no roteador.
// O anfitrião gera um convite, o amigo cola no jogo dele e devolve a resposta. A página do anfitrião faz a ponte até o servidor local,
// que continua autoritativo. Os servidores STUN só dizem a cada lado qual é o endereço dele na internet; o jogo não passa por eles.
import { PROTO } from '../shared/map.js';

const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }], ABRE = '\u0001abre', FECHA = '\u0001fecha', ABERTO = '\u0001aberto';
const convites = new Map(), amigos = new Set(), ouvintes = new Set();   // lado do anfitrião
let cliente = null;                                                     // lado do amigo: { pc, dc, nome, soquete }
const avisa = () => { for (const f of ouvintes) f(); };
export const aoMudar = f => ouvintes.add(f);
export const amigosDiretos = () => [...amigos].map(a => a.nome);
export const ligadoDireto = () => cliente?.dc?.readyState === 'open';
export const nomeDireto = () => cliente?.nome || '';

// ---------- o código: só o essencial da oferta (senha da sessão, impressão digital e endereços), em base64 para caber numa mensagem
const b64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const de64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
function encolhe(tipo, id, nome, sdp) {
  const um = r => (sdp.match(r) || [])[1] || '', cand = [...sdp.matchAll(/^a=candidate:\S+ 1 udp (\d+) (\S+) (\d+) typ (\w+)/gim)].map(m => [m[2], +m[3], m[4][0], +m[1]]);
  return `ARENA${tipo}.${b64(JSON.stringify([PROTO, id, nome, um(/^a=ice-ufrag:(\S+)/m), um(/^a=ice-pwd:(\S+)/m), um(/^a=fingerprint:sha-256 (\S+)/m).replace(/:/g, ''), cand]))}`;
}
export function leConvite(txt) {   // { tipo: 'C' convite | 'R' resposta, ... } ou null; o texto vem de fora, então cada campo é conferido
  const m = String(txt).replace(/\s+/g, '').match(/ARENA([CR])\.([\w-]{40,6000})/); if (!m) return null;
  try {
    const [v, id, nome, u, p, f, cand] = JSON.parse(de64(m[2]));
    if (!/^[a-z0-9]{4,12}$/.test(id) || !/^[\w+/]{4,64}$/.test(u) || !/^[\w+/]{16,256}$/.test(p) || !/^[0-9A-F]{64}$/i.test(f) || !Array.isArray(cand)) return null;
    const ok = cand.slice(0, 24).filter(c => /^[\w.:-]{3,80}$/.test(c[0]) && c[1] > 0 && c[1] < 65536 && 'hsp'.includes(c[2]) && Number.isFinite(c[3]));
    return { tipo: m[1], v, id, nome: String(nome).slice(0, 16), u, p, f, cand: ok };
  } catch { return null; }
}
const TIPO = { h: 'host', s: 'srflx', p: 'prflx' };
const estica = c => ['v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', 'a=mid:0', `a=ice-ufrag:${c.u}`, `a=ice-pwd:${c.p}`,
  `a=fingerprint:sha-256 ${c.f.toUpperCase().match(/../g).join(':')}`, `a=setup:${c.tipo === 'C' ? 'actpass' : 'active'}`, 'a=sctp-port:5000', 'a=max-message-size:262144',
  ...c.cand.map((k, i) => `a=candidate:${i + 1} 1 udp ${k[3] >>> 0} ${k[0]} ${k[1]} typ ${TIPO[k[2]]}${k[2] === 'h' ? '' : ' raddr 0.0.0.0 rport 0'}`), 'a=end-of-candidates', ''].join('\r\n');
const juntou = pc => new Promise(ok => { const t = setTimeout(ok, 5000); const v = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }; pc.addEventListener('icegatheringstatechange', v); v(); });

// ---------- anfitrião
export async function criaConvite(nome) {
  const pc = new RTCPeerConnection({ iceServers: ICE }), id = Math.random().toString(36).slice(2, 10).padEnd(6, '0'), dc = pc.createDataChannel('jogo');
  await pc.setLocalDescription(await pc.createOffer()); await juntou(pc);
  const c = { pc, dc, id, nome: 'Amigo', ws: null }; convites.set(id, c); ponte(c);
  return encolhe('C', id, nome, pc.localDescription.sdp);
}
function ponte(c) {
  const { dc, pc } = c, fecha = () => { try { c.ws?.close(); } catch { /* */ } c.ws = null; };
  const acabou = () => { fecha(); try { pc.close(); } catch { /* */ } if (amigos.delete(c)) avisa(); };
  dc.onopen = () => { convites.delete(c.id); amigos.add(c); avisa(); };
  dc.onclose = acabou; pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') acabou(); };
  dc.onmessage = e => {
    if (e.data === FECHA) return fecha();
    if (e.data !== ABRE) { if (c.ws?.readyState === 1) c.ws.send(e.data); return; }
    fecha(); const ws = c.ws = new WebSocket(`ws://${location.host}/amigo`);
    ws.onopen = () => { if (c.ws === ws && dc.readyState === 'open') dc.send(ABERTO); };
    ws.onmessage = m => { if (c.ws === ws && dc.readyState === 'open' && dc.bufferedAmount < 262144) dc.send(m.data); };
    ws.onclose = () => { if (c.ws === ws) { c.ws = null; if (dc.readyState === 'open') dc.send(FECHA); } };
  };
}
export async function recebeResposta(r) {
  const c = convites.get(r.id); if (!c) return 'Essa resposta é de outro convite. Gere um convite novo.';
  c.nome = r.nome || 'Amigo';
  try { if (c.pc.signalingState !== 'stable') await c.pc.setRemoteDescription({ type: 'answer', sdp: estica(r) }); } catch { return 'Resposta inválida. Copie o código inteiro.'; }
  return await abriu(c.pc, c.dc) ? '' : 'Os dois provedores bloquearam a conexão direta. Tente pelo link ou com um dos dois no 4G do celular.';
}
const abriu = (pc, dc) => new Promise(ok => { let n = 0; const t = setInterval(() => { if (dc?.readyState === 'open' || pc.connectionState === 'failed' || ++n > 100) { clearInterval(t); ok(dc?.readyState === 'open'); } }, 200); });

// quem entrou pelo link pede para se ligar direto; a página do anfitrião responde sozinha, sem ninguém copiar código
let atendendo = false;
const ponteApi = o => fetch('/api/ponte', { cache: 'no-store', headers: { 'x-arena': '1' }, ...(o ? { method: 'POST', body: JSON.stringify(o) } : {}) }).then(r => r.json());
export async function atendePonte(nome, viva) {
  if (atendendo) return; atendendo = true;
  while (viva()) {
    try { for (const m of await ponteApi()) { if (!m.c) ponteApi({ para: m.de, c: await criaConvite(nome()) }); else { const r = leConvite(m.c); if (r?.tipo === 'R') recebeResposta({ ...r, nome: m.nome }).then(e => { if (e) { convites.get(r.id)?.pc.close(); convites.delete(r.id); } }); } } } catch { /* tenta na próxima volta */ }
    await new Promise(ok => setTimeout(ok, 1500));
  }
  atendendo = false;
}

// ---------- amigo
export async function aceitaConvite(c, nome) {   // devolve o código de resposta
  if (c.v !== PROTO) throw new Error('A sala do amigo está com outra versão do jogo. Atualizem os dois.');
  desligaDireto();
  const pc = new RTCPeerConnection({ iceServers: ICE }), eu = cliente = { pc, dc: null, nome: c.nome || 'Amigo', soquete: null };
  pc.ondatachannel = e => {
    const dc = eu.dc = e.channel; dc.onopen = avisa; if (dc.readyState === 'open') avisa();
    dc.onclose = () => { eu.soquete?.cai(); if (cliente === eu) { cliente = null; avisa(); } };
    dc.onmessage = m => { const s = eu.soquete; if (!s) return; if (m.data === ABERTO) s.abre(); else if (m.data === FECHA) s.cai(); else if (s.readyState === 1) s.onmessage?.(m); };
  };
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') { eu.soquete?.cai(); if (cliente === eu) { cliente = null; avisa(); } } };
  await pc.setRemoteDescription({ type: 'offer', sdp: estica(c) }); await pc.setLocalDescription(await pc.createAnswer()); await juntou(pc);
  return encolhe('R', c.id, nome, pc.localDescription.sdp);
}
export function desligaDireto() { const c = cliente; cliente = null; try { c?.pc.close(); } catch { /* */ } }
// mesma cara de um WebSocket, para o net.js não precisar saber por onde passa
export function soqueteDireto() {
  const { dc } = cliente, s = { direto: true, readyState: 0, onopen: null, onmessage: null, onclose: null,
    send: t => { if (s.readyState === 1 && dc.readyState === 'open') dc.send(t); },
    abre: () => { if (s.readyState === 0) { s.readyState = 1; s.onopen?.(); } }, cai: () => { if (s.readyState !== 3) { s.readyState = 3; s.onclose?.(); } },
    close: () => { if (s.readyState !== 3 && dc.readyState === 'open') dc.send(FECHA); s.cai(); } };
  cliente.soquete = s; dc.send(ABRE); return s;
}
