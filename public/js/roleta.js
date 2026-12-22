// Roleta Royale: gasta fichas ganhas jogando (não existe compra) e sorteia skins, pinturas, fichas e XP.
// As chances aparecem na tela. Garantia: em até 10 giros sai um item épico ou lendário; item repetido vira fichas.
import { PROG, saveProg, addXp, ganha, unlocked, RARITY } from './progression.js';
import { SKINS, CAMOS } from '../shared/weapons.js';
import { estampa } from './skins.js';
import { dayKey } from './missoes.js';
import { uiSfx } from './audio.js';
import { esc, hex } from './state.js';
import { icon } from './icones.js';
import confetti from './lib/confetti.js';

export const CUSTO = 3, GARANTIA = 10;
// peso = chance em % de cada grupo; as casas da roda seguem este desenho
export const GRUPOS = [
  { id: 'xp', nome: 'XP', peso: 27, cor: 0xb9c4c8 }, { id: 'fichas', nome: 'Fichas', peso: 20, cor: 0xffb03b },
  { id: 'comum', nome: 'Comum', peso: 16, cor: 0xdfe6e8 }, { id: 'rara', nome: 'Rara', peso: 20, cor: 0x4aa3ff },
  { id: 'epica', nome: 'Épica', peso: 12, cor: 0xb066ff }, { id: 'lendaria', nome: 'Lendária', peso: 5, cor: 0xffc21f },
];
const RODA = ['lendaria', 'xp', 'rara', 'fichas', 'epica', 'comum', 'rara', 'xp', 'epica', 'fichas', 'rara', 'comum'];
const TROCO = { comum: 1, rara: 2, epica: 4, lendaria: 8 };   // fichas por item repetido
const itens = g => [...SKINS.map(item => ({ kind: 'Uniforme', item })), ...CAMOS.map(item => ({ kind: 'Pintura', item }))].filter(x => x.item.rar === g && x.item.cols.length && x.item.unlock > 1 && !x.item.sub);
const temGratis = () => PROG.giroGratis !== dayKey();

// Sorteio puro: devolve o prêmio e já grava. A animação só conta a história depois, então fechar a página não perde nada.
export function sorteia(r = Math.random) {
  if (temGratis()) PROG.giroGratis = dayKey(); else if (PROG.fichas >= CUSTO) PROG.fichas -= CUSTO; else return null;
  PROG.semSorte = (PROG.semSorte | 0) + 1;
  let lista = GRUPOS;
  if (PROG.semSorte >= GARANTIA) lista = GRUPOS.filter(g => g.id === 'epica' || g.id === 'lendaria');
  let k = r() * lista.reduce((s, g) => s + g.peso, 0);
  const g = lista.find(x => (k -= x.peso) < 0) || lista.at(-1);
  if (g.id === 'epica' || g.id === 'lendaria') PROG.semSorte = 0;
  let p;
  if (g.id === 'xp') { const n = [200, 350, 600][Math.floor(r() * 3)]; addXp(n); p = { grupo: 'xp', nome: `${n} XP` }; }
  else if (g.id === 'fichas') { const n = [2, 4, 6][Math.floor(r() * 3)]; PROG.fichas += n; p = { grupo: 'fichas', nome: `${n} fichas` }; }
  else {
    const todos = itens(g.id), faltam = todos.filter(x => !unlocked(x.item)), de = faltam.length ? faltam : todos;   // primeiro o que você ainda não tem
    const x = de[Math.floor(r() * de.length)];
    p = { grupo: g.id, nome: x.item.name, ...x, repetido: !faltam.length };
    if (p.repetido) PROG.fichas += TROCO[g.id]; else ganha(x.item);
  }
  saveProg();
  return p;
}

// ---------- Tela
const casa = Math.PI * 2 / RODA.length, calmo = matchMedia('(prefers-reduced-motion: reduce)');
let ang = 0, girando = false, ultimo = null, aoEquipar = () => {}, aoMudar = () => {};
export const ocupada = () => girando;
let figura = null;
function desenhaRoda() {   // a roda é desenhada uma vez; girar só muda a rotação do elemento
  if (figura) return figura;
  const c = figura = document.createElement('canvas'), N = c.width = c.height = 900, g = c.getContext('2d'); g.translate(N / 2, N / 2);
  const R = N / 2 - 8;
  g.fillStyle = '#23262b'; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
  RODA.forEach((id, i) => {
    const G = GRUPOS.find(x => x.id === id), a0 = i * casa - casa / 2 - Math.PI / 2, amostra = itens(id);
    g.save(); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R - 34, a0, a0 + casa); g.closePath(); g.fillStyle = hex(G.cor); g.fill(); g.clip();
    if (amostra.length) {   // anel com a estampa de um prêmio de verdade daquele grupo
      const t = estampa(amostra.filter(x => x.item.royale)[i % 3]?.item || amostra[(i * 5) % amostra.length].item).image;
      g.beginPath(); g.arc(0, 0, R - 34, a0, a0 + casa); g.arc(0, 0, R * 0.62, a0 + casa, a0, true); g.closePath(); g.fillStyle = g.createPattern(t, 'repeat'); g.fill();
    }
    g.restore();
    g.strokeStyle = '#f7f0dc'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a0) * (R - 34), Math.sin(a0) * (R - 34)); g.stroke();
    g.save(); g.rotate(i * casa); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#23262b'; g.font = '900 28px "Sofia Sans"'; g.fillText(G.nome, 0, -R * 0.52); g.restore();
    g.fillStyle = '#ffc21f'; g.beginPath(); g.arc(Math.cos(a0) * (R - 16), Math.sin(a0) * (R - 16), 10, 0, 7); g.fill();
  });
  g.fillStyle = '#f7f0dc'; g.beginPath(); g.arc(0, 0, R * 0.26, 0, 7); g.fill();
  return c;
}
export function telaRoleta(root, { equipar, mudou }) {
  aoEquipar = equipar; aoMudar = mudou;
  root.innerHTML = `<div class="royale"><div class="palco"><div class="roda" id="roda"></div><i class="ponteiro" id="ponteiro"></i>
      <button id="girar"><b></b><span></span></button></div>
    <div class="lado"><h2>Roleta Royale</h2><p class="fichas" id="fichas"></p><div id="premio" role="status"></div>
      <ul class="chances">${GRUPOS.map(g => `<li><i style="background:${hex(g.cor)}"></i>${g.nome}<b>${g.peso}%</b></li>`).join('')}</ul>
      <p class="note" id="garantia"></p>
      <p class="note">Ganhe fichas jogando: 2 por partida, mais 2 se vencer, 2 por nível e 1 a cada 8 abates. Um giro grátis por dia. Item repetido vira ficha.</p></div></div>`;
  root.querySelector('#roda').append(desenhaRoda());
  root.querySelector('#roda').style.transform = `rotate(${ang}rad)`;
  root.querySelector('#girar').onclick = gira;
  if (!girando) ultimo && mostra(ultimo);
  estado();
}
function estado() {
  const b = document.getElementById('girar'); if (!b) return;
  const livre = temGratis(), pode = livre || PROG.fichas >= CUSTO;
  b.disabled = girando; b.classList.toggle('sem', !pode);
  b.firstElementChild.textContent = girando ? '' : 'GIRAR'; b.lastElementChild.textContent = girando ? '' : livre ? 'grátis hoje' : `${CUSTO} fichas`;
  if (!girando) document.getElementById('fichas').innerHTML = `<b>${PROG.fichas}</b> ${PROG.fichas === 1 ? 'ficha' : 'fichas'}`;
  document.getElementById('garantia').textContent = `Épica ou lendária garantida em até ${GARANTIA - (PROG.semSorte | 0)} ${GARANTIA - (PROG.semSorte | 0) === 1 ? 'giro' : 'giros'}.`;
}
function gira() {
  if (girando) return;
  const p = sorteia();
  if (!p) { uiSfx('nega'); document.getElementById('premio').innerHTML = `<p>Faltam ${CUSTO - PROG.fichas} fichas. Jogue uma partida e volte.</p>`; return; }
  girando = true; estado(); document.getElementById('premio').innerHTML = '';
  const casas = RODA.map((g, i) => (g === p.grupo ? i : -1)).filter(i => i >= 0), alvo = casas[Math.floor(Math.random() * casas.length)];
  const de = ang, volta = Math.PI * 2, para = de - (de % volta) + volta * (calmo.matches ? 1 : 6) - alvo * casa + (Math.random() - 0.5) * casa * 0.7;
  const dur = calmo.matches ? 500 : 4600, t0 = performance.now(); let pino = Math.floor(de / casa + 0.5), bate = 0;
  const passo = () => {
    const k = Math.min(1, (performance.now() - t0) / dur); ang = de + (para - de) * (1 - Math.pow(1 - k, 3.6));
    const n = Math.floor(ang / casa + 0.5);
    if (n !== pino) { pino = n; bate = 1; uiSfx('roleta', 0.9 + Math.random() * 0.2); }
    bate *= 0.82;
    const r = document.getElementById('roda'); if (r) { r.style.transform = `rotate(${ang}rad)`; document.getElementById('ponteiro').style.transform = `rotate(${-bate * 22}deg)`; }
    if (k < 1) { requestAnimationFrame(passo); return; }
    girando = false; ultimo = p; festa(p); if (document.getElementById('premio')) mostra(p); estado(); aoMudar();
  };
  requestAnimationFrame(passo);
}
function mostra(p) {
  const box = document.getElementById('premio'), veste = p.item && !p.repetido;
  box.innerHTML = `<div class="ganhou r-${p.grupo}">${p.item ? '<canvas width="420" height="120"></canvas>' : ''}<small>${p.item ? `${p.kind} · ${RARITY[p.grupo]}${p.item.royale ? ' · exclusivo' : ''}` : 'Você ganhou'}</small><h3>${esc(p.nome)}</h3>${p.repetido ? `<p>Repetido: virou ${TROCO[p.grupo]} fichas.</p>` : ''}${veste ? `<button class="btn">${icon('certo')} Equipar</button>` : ''}</div>`;
  if (p.item) { const g = box.querySelector('canvas').getContext('2d'); g.fillStyle = g.createPattern(estampa(p.item).image, 'repeat'); g.fillRect(0, 0, 420, 120); }
  const b = box.querySelector('button'); if (b) b.onclick = () => { aoEquipar(p); b.disabled = true; b.textContent = 'Equipado'; };
}
function festa(p) {
  uiSfx(p.grupo === 'fichas' ? 'moedas' : 'chime');
  if (calmo.matches || !['rara', 'epica', 'lendaria'].includes(p.grupo)) return;
  const colors = p.item.cols.map(hex), n = { rara: 60, epica: 120, lendaria: 220 }[p.grupo];
  confetti({ particleCount: n, spread: 80, startVelocity: 45, origin: { x: 0.36, y: 0.55 }, colors, zIndex: 60, disableForReducedMotion: true });
  if (p.grupo === 'lendaria') for (const x of [0.05, 0.95]) setTimeout(() => confetti({ particleCount: 90, angle: x < 0.5 ? 60 : 120, spread: 60, startVelocity: 60, origin: { x, y: 0.8 }, colors, zIndex: 60 }), 250);
}
