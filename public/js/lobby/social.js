// Lado social do lobby: pessoas na sala, grupo de até 3, convites, modo da partida e salas da rede.
import { on, emit, esc, $ } from '../state.js';
import { S, saveSettings } from '../settings.js';
import { connect, send, roomHost, atHome, version } from '../net.js';
import { WEAPONS, PRIMARIES } from '../../shared/weapons.js';
import { level } from '../progression.js';

// última mensagem "lob" do servidor (null enquanto não conectou)
export let L = null;
let getLoadout = () => ({});
export const profile = () => ({ name: S.name, color: S.color, lv: level(), lo: getLoadout() });
export function startSocial(loadout) { getLoadout = loadout; connect(hello); }
function hello() { send({ t: 'lobby', v: version, ...profile() }); }
export function sendProfile() { send({ t: 'lobby', v: version, ...profile() }); }
export function joinMatch() { send({ t: 'join', v: version, ...profile() }); }
on('lob', m => {
  const before = L?.inv.length || 0;
  L = { me: m.eu, host: !!m.dono, room: m.sala, group: m.g, inv: m.inv, people: m.p.map(([id, name, lv, sk, w, cm, playing, grouped]) => ({ id, name, lv, sk, w, cm, playing, grouped })) };
  emit('lobby', L);
  if (L.inv.length > before) { const p = person(L.inv[L.inv.length - 1]); if (p) toast(`<b>${esc(p.name)}</b> convidou você para o grupo`, p.id); }
});
on('disconnect', () => { L = null; emit('lobby', null); });
export const person = id => L?.people.find(p => p.id === id);
// companheiros de grupo (sem mim), na ordem de entrada
export const mates = () => (L?.group ? L.group.m.filter(id => id !== L.me).map(person).filter(Boolean) : []);

// ---------- Avisos rápidos (com botões quando é convite)
export function toast(html, invite = 0, ms = 4500) {
  const d = document.createElement('div');
  d.className = 'toast';
  d.innerHTML = `<span>${html}</span>` + (invite ? '<button class="yes">Aceitar</button><button class="no">Recusar</button>' : '');
  if (invite) {
    d.querySelector('.yes').onclick = () => { send({ t: 'ga', id: invite }); d.remove(); };
    d.querySelector('.no').onclick = () => { send({ t: 'gn', id: invite }); d.remove(); };
  }
  $('toasts').prepend(d);
  while ($('toasts').children.length > 4) $('toasts').lastChild.remove();
  setTimeout(() => d.remove(), invite ? 20000 : ms);
}
on('av', m => toast(esc(m.m)));

// ---------- Painel de amigos
export function friendsPage(el) {
  if (!L) { el.innerHTML = '<h2>Amigos</h2><p class="muted">Sem conexão com a sala. Tentando de novo…</p>'; return; }
  const inGroup = new Set(L.group?.m || [L.me]), full = inGroup.size >= 3;
  const others = L.people.filter(p => p.id !== L.me);
  const row = p => {
    const asked = L.inv.includes(p.id);
    const act = inGroup.has(p.id) ? '<em>No seu grupo</em>' : asked ? `<button class="btn go" data-ok="${p.id}">Aceitar</button><button class="btn" data-no="${p.id}">Recusar</button>`
      : `<button class="btn go" data-inv="${p.id}" ${full ? 'disabled' : ''}>Convidar</button>`;
    return `<li><span class="lv">${p.lv}</span><b>${esc(p.name)}</b><small>${p.playing ? 'Na partida' : 'No lobby'} · ${esc(WEAPONS[p.w]?.name || '')}</small><span class="acts">${act}</span></li>`;
  };
  el.innerHTML = `<h2>Amigos</h2>
    <p>Quem abrir o jogo nesta sala aparece aqui. O código da sala é <b class="code">${esc(L.room.cod)}</b>.</p>
    <ul class="people">${others.length ? others.map(row).join('') : '<li class="empty">Ninguém mais conectado nesta sala ainda.</li>'}</ul>
    ${L.group ? '<button class="btn" id="outGroup">Sair do grupo</button>' : ''}`;
  for (const b of el.querySelectorAll('[data-inv]')) b.onclick = () => { send({ t: 'gi', id: +b.dataset.inv }); b.disabled = true; b.textContent = 'Convidado'; };
  for (const b of el.querySelectorAll('[data-ok]')) b.onclick = () => send({ t: 'ga', id: +b.dataset.ok });
  for (const b of el.querySelectorAll('[data-no]')) b.onclick = () => send({ t: 'gn', id: +b.dataset.no });
  if ($('outGroup')) $('outGroup').onclick = () => send({ t: 'gs' });
}

// ---------- Entrar por ID (código da sala ou endereço)
let idTimer = null;
const rooms = async () => (await fetch('/api/servidores', { cache: 'no-store' })).json();
export function idPage(el, isOpen) {
  clearTimeout(idTimer);
  el.innerHTML = `<h2>Entrar por ID</h2>
    <p>Digite o código de 5 letras que aparece no lobby do seu amigo. O endereço também serve, por exemplo <span class="code">192.168.0.10:3000</span>.</p>
    <form id="idForm"><input id="roomId" maxlength="40" autocomplete="off" spellcheck="false" placeholder="Código da sala" aria-label="Código ou endereço da sala"><button class="btn go">Entrar</button></form>
    <p id="idMsg" class="bad" role="alert"></p>
    ${atHome() ? '' : '<button class="btn" id="goHome">Voltar para a minha sala</button>'}
    <h3>Salas na rede</h3><ul class="people" id="rooms"><li class="empty">Procurando…</li></ul>`;
  $('roomId').focus();
  $('idForm').onsubmit = async e => {
    e.preventDefault();
    const v = $('roomId').value.trim(), code = v.toUpperCase();
    if (!v) return;
    if (code === L?.room.cod) { $('idMsg').textContent = 'Você já está nesta sala.'; return; }
    if (/^[\w.-]+:\d{2,5}$/.test(v) || /^\d+\.\d+\.\d+\.\d+$/.test(v)) return enterRoom(v.includes(':') ? v : `${v}:3000`);
    let r = null;
    try { r = (await rooms()).find(s => s.cod === code); } catch { /* sem resposta do servidor */ }
    if (r) enterRoom(`${r.host}:${r.porta}`); else $('idMsg').textContent = 'Nenhuma sala com esse código na rede. Confira as letras ou use o endereço.';
  };
  if ($('goHome')) $('goHome').onclick = () => enterRoom(location.host);
  const refresh = async () => {
    const box = $('rooms');
    if (!box || !isOpen()) return;
    try {
      const list = await rooms();
      box.innerHTML = list.length ? list.map(s => `<li><span class="lv">${s.jogadores | 0}</span><b>${esc(s.nome)}</b><small>${esc(s.cod)} · ${esc(s.mapa)} · ${esc(s.modo)}</small><span class="acts"><button class="btn go" data-h="${esc(s.host)}:${s.porta | 0}">Entrar</button></span></li>`).join('')
        : '<li class="empty">Nenhuma outra sala encontrada.</li>';
      for (const b of box.querySelectorAll('[data-h]')) b.onclick = () => enterRoom(b.dataset.h);
    } catch { box.innerHTML = '<li class="empty">Não foi possível procurar salas.</li>'; }
    idTimer = setTimeout(refresh, 3000);
  };
  refresh();
}
function enterRoom(host) {
  if (host === roomHost()) return emit('home');
  $('err').textContent = '';
  toast(`Entrando na sala ${esc(host)}…`);
  L = null; emit('lobby', null);
  connect(hello, host);
  emit('home');
}

// ---------- Modo da partida
const MODE_INFO = { ffa: 'Cada um por si. Vence quem tiver mais abates.', tdm: 'Dois times. Cada abate vale um ponto.', dom: 'Segure as bandeiras A, B e C para pontuar.', kc: 'Recolha a placa de quem caiu para o abate valer.' };
let pick = null;
const guns = () => PRIMARIES.map(w => [w, WEAPONS[w].name.replace(/"/g, '')]);
// regras iniciais do Personalizado: as últimas usadas neste navegador ou o padrão do modo
const startRules = (R, m) => { const d = R.modos.find(x => x[0] === m); return { min: Math.min(30, Math.max(1, d[3])), lim: d[2], bots: R.bots, armas: [...PRIMARIES] }; };
export function modePage(el, redraw) {
  if (!L) { el.innerHTML = '<h2>Selecionar modo</h2><p class="muted">Sem conexão com a sala. Tentando de novo…</p>'; return; }
  const R = L.room;
  pick ||= { m: R.esc?.[0] || R.m, map: R.esc?.[1] || R.mapa, r: R.esc?.[2] ? { ...R.esc[2], armas: [...R.esc[2].armas] } : null };
  const dis = L.host ? '' : 'disabled', r = pick.r;
  const range = (id, label, min, max, step, unit) => `<label class="field"><span>${label}<output id="${id}Out">${r[id]}${unit}</output></span><input type="range" data-r="${id}" data-u="${unit}" min="${min}" max="${max}" step="${step}" value="${r[id]}" ${dis}></label>`;
  const custom = r ? `<section class="custom"><h3>Tipo de partida</h3><div class="opts">${R.modos.map(([id, n]) => `<button class="opt" data-base="${id}" aria-pressed="${pick.m === id}" ${dis}>${esc(n)}</button>`).join('')}</div>
      <div class="cols"><div>${range('min', 'Tempo', 1, 30, 1, ' min')}${range('lim', pick.m === 'dom' ? 'Pontos para vencer' : pick.m === 'kc' ? 'Placas para vencer' : 'Abates para vencer', 5, 300, 5, '')}${range('bots', 'Bots', 0, 15, 1, '')}</div>
      <div><h3>Armas permitidas</h3><div class="opts">${guns().map(([w, n]) => `<button class="opt tog" data-gun="${w}" aria-pressed="${r.armas.includes(w)}" ${dis}>${esc(n)}</button>`).join('')}</div><p class="muted">A pistola vale sempre. Quem estiver com uma arma proibida recebe a primeira liberada.</p></div></div></section>` : '';
  el.innerHTML = `<h2>Selecionar modo</h2>
    ${L.host ? '' : '<p class="tip">Só quem abriu o servidor escolhe o modo. Você pode ver o que está jogando ou entrar em outra sala.</p>'}
    <div class="modes">${R.modos.map(([id, n]) => `<button class="mode" data-m="${id}" aria-pressed="${!r && pick.m === id}" ${dis}><b>${esc(n)}</b><span>${esc(MODE_INFO[id] || '')}</span>${R.m === id && !R.pers ? '<i>Jogando agora</i>' : ''}</button>`).join('')}
      <button class="mode full" id="custom" aria-pressed="${!!r}" ${dis}><b>Personalizado</b><span>Você escolhe tempo, limite, bots e armas.</span>${R.pers ? '<i>Jogando agora</i>' : ''}</button></div>${custom}
    <h3>Mapa</h3><div class="opts">${R.mapas.map(([id, n]) => `<button class="opt" data-map="${id}" aria-pressed="${pick.map === id}" ${dis}>${esc(n)}</button>`).join('')}</div>
    ${L.host ? `<div class="foot"><button class="btn go big" id="useMode">Usar este modo</button><button class="btn" id="rotate" ${R.esc ? '' : 'disabled'}>Voltar ao rodízio</button></div>` : ''}`;
  for (const b of el.querySelectorAll('[data-m]')) b.onclick = () => { pick.m = b.dataset.m; pick.r = null; redraw(); };
  $('custom').onclick = () => { pick.r ||= S.custom ? { ...S.custom, armas: [...S.custom.armas] } : startRules(R, pick.m); redraw(); };
  for (const b of el.querySelectorAll('[data-base]')) b.onclick = () => { pick.m = b.dataset.base; const d = startRules(R, pick.m); r.lim = d.lim; redraw(); };
  for (const i of el.querySelectorAll('[data-r]')) i.oninput = () => { r[i.dataset.r] = +i.value; $(i.dataset.r + 'Out').textContent = i.value + i.dataset.u; };
  for (const b of el.querySelectorAll('[data-gun]')) b.onclick = () => {
    const w = +b.dataset.gun, on = r.armas.includes(w);
    if (on && r.armas.length === 1) { toast('Deixe pelo menos uma arma liberada'); return; }
    r.armas = on ? r.armas.filter(x => x !== w) : [...r.armas, w]; redraw();
  };
  for (const b of el.querySelectorAll('[data-map]')) b.onclick = () => { pick.map = b.dataset.map; redraw(); };
  if ($('useMode')) $('useMode').onclick = () => {
    send({ t: 'modo', m: pick.m, mapa: pick.map, ...(r ? { r } : {}) });
    if (r) { S.custom = r; saveSettings(); }
    pick = null; emit('home');
  };
  if ($('rotate')) $('rotate').onclick = () => { send({ t: 'modo' }); pick = null; emit('home'); };
}
