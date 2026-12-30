// Estado global do cliente + utilidades + barramento de eventos simples.
export const $ = id => document.getElementById(id);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const hex = c => '#' + (c >>> 0).toString(16).padStart(6, '0');
export const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
export const angDiff = (a, b) => ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
export const rand = (a, b) => a + Math.random() * (b - a);

const handlers = new Map();
export function on(type, fn) { if (!handlers.has(type)) handlers.set(type, []); handlers.get(type).push(fn); }
export function emit(type, data) { for (const fn of handlers.get(type) || []) { try { fn(data); } catch (e) { console.error(`[${type}]`, e); } } }

export const G = {
  // conexão / partida
  myId: 0, joined: false, locked: false, team: 0, mode: 'tdm', modeName: '', teams: true, lim: 75, mapId: '',
  matchState: 'play', timeLeft: 0, teamScore: [0, 0, 0], flags: [], tags: [], reveals: [], smokes: [], roster: [],
  endInfo: null, ping: 0,
  // lobby: linhas [id, nome, time, pronto, equipe, cartão, título, skin, pintura, arma, jogando, dono]; quem sou eu, quem é o dono e a partida dele
  lobby: [], lobbyEu: 0, lobbyDono: 0, lobbySala: null, lobbyJogando: 0,
  // tempo
  nowS: 0, dt: 0,
  // jogador local
  me: {
    pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, ground: true, alive: false, hp: 100,
    ps: 0, psSmooth: 0, lean: 0, sprint: false, tac: 0, tacCool: 0, slide: 0, mantle: null, landKick: 0, stepDist: 0,
    lo: { p: 0, s: 5, g: 0, k: 0 }, deadAt: 0, deathBy: '', streak: 0,
  },
  // outros jogadores: id -> { model, buf, c, alive, team, ... }
  others: new Map(),
  // modo de teste (?teste=1): entra sozinho e não exige pointer lock
  test: new URLSearchParams(location.search).has('teste'),
};
export function rosterEntry(id) { return G.roster.find(r => r[0] === id); }
// Ordem do placar: quem venceu vem primeiro. Corrida Armada por passo; todos contra todos por abates; times por pontos.
export function ranking(roster, mode, wid = 0) {
  return [...roster].sort((a, b) => (b[0] === wid) - (a[0] === wid) || (mode === 'gg' ? b[22] - a[22] || b[10] - a[10] : 0) || (mode === 'ffa' ? b[10] - a[10] : 0) || b[17] - a[17] || b[10] - a[10] || a[11] - b[11]);
}
export function playerName(id) { const r = rosterEntry(id); return r ? r[1] : '?'; }
export function isEnemyId(id) {
  if (id === G.myId) return false;
  if (!G.teams) return true;
  const r = rosterEntry(id);
  return r ? r[14] !== G.team : true;
}
