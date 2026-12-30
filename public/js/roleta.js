// Roleta Royale: gasta fichas ganhas jogando (não existe compra) e sorteia skins, pinturas, fichas e XP.
// As chances aparecem na tela. Garantia: em até 10 giros sai um item épico ou lendário; item repetido vira fichas.
import { PROG, saveProg, addXp, ganha, unlocked, RARITY } from './progression.js';
import { SKINS, CAMOS, colecaoDe } from '../shared/weapons.js';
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

// ---------- Tela: mesa de cassino. Aro de madeira e pista fixos; o miolo com as casas gira para um lado e a bolinha corre para o outro,
// cai, quica nas divisórias e para na casa do prêmio (que já foi sorteado acima). Lâmpadas em volta correm, aceleram e piscam no prêmio.
const CASAS = [...RODA, ...RODA], casa = Math.PI * 2 / CASAS.length, calmo = matchMedia('(prefers-reduced-motion: reduce)');
const N_LUZ = 36, FRASE = { lendaria: 'LENDÁRIA!', epica: 'ÉPICA!', rara: 'RARA!', comum: 'COMUM', fichas: 'FICHAS!', xp: 'XP' };
let ang = 0, bola = { a: -Math.PI / 2, r: 0.8 }, girando = false, ultimo = null, aoEquipar = () => {}, aoMudar = () => {};
export const ocupada = () => girando;
let aro = null, miolo = null;
function desenhaAro() {   // parte fixa: madeira, filete dourado, pista da bolinha e os losangos que desviam a bola
  if (aro) return aro;
  const c = aro = document.createElement('canvas'), N = c.width = c.height = 900, g = c.getContext('2d'), R = N / 2; g.translate(R, R);
  let gr = g.createRadialGradient(0, 0, R * 0.7, 0, 0, R);
  gr.addColorStop(0, '#2a140a'); gr.addColorStop(0.35, '#7a3b1c'); gr.addColorStop(0.7, '#a95a2c'); gr.addColorStop(0.9, '#5c2a12'); gr.addColorStop(1, '#2a1208');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R - 2, 0, 7); g.fill();
  for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(30,12,4,${0.08 + Math.random() * 0.1})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); g.arc(0, 0, R * (0.88 + Math.random() * 0.11), Math.random() * 7, Math.random() * 7 + 1.5); g.stroke(); }   // veio da madeira
  const anel = (r, w, cor) => { g.strokeStyle = cor; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); };
  gr = g.createLinearGradient(-R, -R, R, R); gr.addColorStop(0, '#fff1b0'); gr.addColorStop(0.45, '#d9a21c'); gr.addColorStop(0.55, '#8a5a08'); gr.addColorStop(1, '#ffe07a');
  anel(R * 0.865, 10, gr);
  gr = g.createRadialGradient(0, 0, R * 0.62, 0, 0, R * 0.86); gr.addColorStop(0, '#0c0b10'); gr.addColorStop(0.6, '#26222c'); gr.addColorStop(0.92, '#4a4250'); gr.addColorStop(1, '#141218');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R * 0.86, 0, 7); g.arc(0, 0, R * 0.7, 0, 7, true); g.fill();
  g.globalAlpha = 0.18; g.strokeStyle = '#fff'; g.lineWidth = 14; g.beginPath(); g.arc(0, 0, R * 0.8, -2.6, -1.2); g.stroke(); g.globalAlpha = 1;   // reflexo da pista
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + 0.2, r = R * 0.75; g.save(); g.translate(Math.cos(a) * r, Math.sin(a) * r); g.rotate(a); g.fillStyle = gr; const d = g.createLinearGradient(-14, 0, 14, 0); d.addColorStop(0, '#8a5a08'); d.addColorStop(0.5, '#fff1b0'); d.addColorStop(1, '#b07a10'); g.fillStyle = d; g.beginPath(); g.moveTo(0, -22); g.lineTo(9, 0); g.lineTo(0, 22); g.lineTo(-9, 0); g.fill(); g.restore(); }
  return c;
}
function desenhaMiolo() {   // parte que gira: casas com a arte de um prêmio de verdade, divisórias douradas e o cone de madeira
  if (miolo) return miolo;
  const c = miolo = document.createElement('canvas'), N = c.width = c.height = 900, g = c.getContext('2d'), R = N / 2; g.translate(R, R);
  const R1 = R * 0.7, R0 = R * 0.47;
  CASAS.forEach((id, i) => {
    const G = GRUPOS.find(x => x.id === id), a0 = i * casa - casa / 2 - Math.PI / 2, amostra = itens(id);
    g.save(); g.beginPath(); g.arc(0, 0, R1, a0, a0 + casa); g.arc(0, 0, R0, a0 + casa, a0, true); g.closePath(); g.clip();
    g.fillStyle = hex(G.cor); g.fillRect(-R, -R, N, N);
    if (amostra.length) { g.globalAlpha = 0.55; g.fillStyle = g.createPattern(estampa(amostra.filter(x => x.item.royale)[i % 3]?.item || amostra[(i * 5) % amostra.length].item).image, 'repeat'); g.fillRect(-R, -R, N, N); g.globalAlpha = 1; }
    const sh = g.createRadialGradient(0, 0, R0, 0, 0, R1); sh.addColorStop(0, 'rgba(0,0,0,.45)'); sh.addColorStop(0.35, 'rgba(0,0,0,0)'); sh.addColorStop(0.85, 'rgba(255,255,255,.12)'); sh.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = sh; g.fillRect(-R, -R, N, N);
    g.restore();
    g.save(); g.rotate(i * casa); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 23px "Sofia Sans"'; g.lineWidth = 5; g.strokeStyle = 'rgba(10,8,14,.75)'; g.fillStyle = '#fff';
    g.translate(0, -(R0 + R1) / 2); g.rotate(-Math.PI / 2); g.strokeText(G.nome, 0, 0); g.fillText(G.nome, 0, 0); g.restore();
  });
  const ouro = g.createLinearGradient(-R, -R, R, R); ouro.addColorStop(0, '#fff1b0'); ouro.addColorStop(0.5, '#d9a21c'); ouro.addColorStop(1, '#ffe07a');
  g.strokeStyle = ouro; g.lineWidth = 5;
  CASAS.forEach((_, i) => { const a = i * casa - casa / 2 - Math.PI / 2; g.beginPath(); g.moveTo(Math.cos(a) * R0, Math.sin(a) * R0); g.lineTo(Math.cos(a) * R1, Math.sin(a) * R1); g.stroke(); });
  g.lineWidth = 7; g.beginPath(); g.arc(0, 0, R1, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, R0, 0, 7); g.stroke();
  const cone = g.createRadialGradient(-R0 * 0.3, -R0 * 0.3, 10, 0, 0, R0); cone.addColorStop(0, '#c77a3c'); cone.addColorStop(0.6, '#7a3b1c'); cone.addColorStop(1, '#3a1a0a');
  g.fillStyle = cone; g.beginPath(); g.arc(0, 0, R0 - 4, 0, 7); g.fill();
  g.strokeStyle = ouro; g.lineWidth = 9; g.lineCap = 'round';   // a cruz dourada do miolo, que mostra o giro
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.beginPath(); g.moveTo(Math.cos(a) * R0 * 0.3, Math.sin(a) * R0 * 0.3); g.lineTo(Math.cos(a) * R0 * 0.88, Math.sin(a) * R0 * 0.88); g.stroke(); g.fillStyle = ouro; g.beginPath(); g.arc(Math.cos(a) * R0 * 0.88, Math.sin(a) * R0 * 0.88, 11, 0, 7); g.fill(); }
  return c;
}
export function telaRoleta(root, { equipar, mudou }) {
  aoEquipar = equipar; aoMudar = mudou;
  root.innerHTML = `<div class="royale"><div class="mesa"><div class="palco" id="palco">
      <div class="luzes" id="luzes">${Array.from({ length: N_LUZ }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>
      <div class="aro" id="aro"></div><div class="roda" id="roda"></div><i class="bola" id="bola"></i>
      <button id="girar"><b></b><span></span></button><div class="faixa" id="faixa" aria-hidden="true"></div></div></div>
    <div class="lado"><h2 class="letreiro">Roleta Royale</h2><p class="fichas" id="fichas"></p><div id="premio" role="status"></div>
      <ul class="chances">${GRUPOS.map(g => `<li><i style="--c:${hex(g.cor)}"></i>${g.nome}<b>${g.peso}%</b></li>`).join('')}</ul>
      <p class="note" id="garantia"></p>
      <p class="note">Ganhe fichas jogando: 2 por partida, mais 2 se vencer, 2 por nível e 1 a cada 8 abates. Um giro grátis por dia. Item repetido vira ficha.</p></div></div>`;
  root.querySelector('#aro').append(desenhaAro());
  root.querySelector('#roda').append(desenhaMiolo());
  pinta();
  root.querySelector('#girar').onclick = gira;
  if (!girando) ultimo && mostra(ultimo);
  estado();
}
function pinta() {   // aplica giro do miolo e posição da bolinha (fração do raio do palco)
  const r = document.getElementById('roda'), b = document.getElementById('bola'); if (!r) return;
  r.style.transform = `rotate(${ang}rad)`;
  b.style.transform = `translate(${(Math.cos(bola.a) * bola.r * 50).toFixed(3)}cqw, ${(Math.sin(bola.a) * bola.r * 50).toFixed(3)}cqw)`;
}
function estado() {
  const b = document.getElementById('girar'); if (!b) return;
  const livre = temGratis(), pode = livre || PROG.fichas >= CUSTO;
  b.disabled = girando; b.classList.toggle('sem', !pode);
  b.firstElementChild.textContent = girando ? '' : 'GIRAR'; b.lastElementChild.textContent = girando ? '' : livre ? 'grátis hoje' : `${CUSTO} fichas`;
  if (!girando) document.getElementById('fichas').innerHTML = `<span class="pilha">${Array.from({ length: Math.min(6, Math.ceil(PROG.fichas / 3)) }, () => '<i></i>').join('')}</span><b>${PROG.fichas}</b> ${PROG.fichas === 1 ? 'ficha' : 'fichas'}`;
  document.getElementById('garantia').textContent = `Épica ou lendária garantida em até ${GARANTIA - (PROG.semSorte | 0)} ${GARANTIA - (PROG.semSorte | 0) === 1 ? 'giro' : 'giros'}.`;
}
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function gira() {
  if (girando) return;
  const p = sorteia();
  if (!p) { uiSfx('nega'); document.getElementById('premio').innerHTML = `<p class="falta">Faltam ${CUSTO - PROG.fichas} fichas. Jogue uma partida e volte.</p>`; return; }
  girando = true; estado(); document.getElementById('premio').innerHTML = '';
  const palco = document.getElementById('palco'); palco.classList.remove('ganha', ...GRUPOS.map(g => 'r-' + g.id)); palco.classList.add('gira');
  const casas = CASAS.map((g, i) => (g === p.grupo ? i : -1)).filter(i => i >= 0), alvo = casas[Math.floor(Math.random() * casas.length)];
  const volta = Math.PI * 2, de = ang, para = de + volta * (calmo.matches ? 0.5 : 3) + Math.random() * volta;
  const fim = alvo * casa - Math.PI / 2 + para + (Math.random() - 0.5) * casa * 0.4;   // onde a bolinha para, na tela
  const b0 = bola.a, V = calmo.matches ? volta : volta * 7 + ((b0 - fim) % volta + volta) % volta;   // a bolinha anda ao contrário e chega exatamente em "fim"
  const dur = calmo.matches ? 900 : 6200, t0 = performance.now(); let pino = Math.floor(de / casa), quique = 0;
  const passo = () => {
    const k = Math.min(1, (performance.now() - t0) / dur);
    ang = de + (para - de) * (1 - Math.pow(1 - k, 3));
    const solta = fim + V * Math.pow(1 - k, 2.2), presa = ang + alvo * casa - Math.PI / 2 + (fim - (alvo * casa - Math.PI / 2 + para)) + Math.sin(k * 50) * casa * 0.35 * Math.max(0, 0.9 - k);
    const s = suave(0.58, 0.86, k);
    bola.a = solta * (1 - s) + presa * s;
    const pulo = k > 0.6 && k < 0.9 ? Math.abs(Math.sin((k - 0.6) * 62)) * (0.9 - k) * 0.28 : 0;
    bola.r = 0.8 * (1 - suave(0.5, 0.76, k)) + 0.585 * suave(0.5, 0.76, k) + pulo;
    const n = Math.floor(ang / casa);
    if (n !== pino) { pino = n; if (k < 0.6 || Math.random() < 0.5) uiSfx('roleta', 0.85 + Math.random() * 0.3); }
    if (pulo > 0.05 && !quique) { quique = 1; uiSfx('roleta', 1.6); } else if (pulo < 0.02) quique = 0;
    pinta();
    if (k < 1) { requestAnimationFrame(passo); return; }
    bola.a = ((fim % volta) + volta) % volta; ang %= volta; pinta();
    girando = false; ultimo = p; aoMudar();   // o menu refaz a tela: a festa vai nos elementos novos
    const novo = document.getElementById('palco'); novo?.classList.remove('gira'); festa(p, novo); if (document.getElementById('premio')) mostra(p); estado();
  };
  requestAnimationFrame(passo);
}
function mostra(p) {
  const box = document.getElementById('premio'), veste = p.item && !p.repetido;
  box.innerHTML = `<div class="ganhou r-${p.grupo}">${p.item ? '<canvas width="420" height="120"></canvas>' : ''}<small>${p.item ? `${colecaoDe(p.item) ? 'Coleção de pintura' : p.kind}, ${RARITY[p.grupo].toLowerCase()}${p.item.royale ? ', exclusivo da Roleta' : ''}` : 'Você ganhou'}</small><h3>${esc(colecaoDe(p.item)?.name || p.nome)}</h3>${p.repetido ? `<p>Repetido: virou ${TROCO[p.grupo]} fichas.</p>` : ''}${veste ? `<button class="btn">${icon('certo')} Equipar</button>` : ''}</div>`;
  if (p.item) { const g = box.querySelector('canvas').getContext('2d'); g.fillStyle = g.createPattern(estampa(p.item).image, 'repeat'); g.fillRect(0, 0, 420, 120); }
  const b = box.querySelector('button'); if (b) { if (p.equipado) { b.disabled = true; b.textContent = 'Equipado'; } else b.onclick = () => { p.equipado = true; b.disabled = true; b.textContent = 'Equipado'; aoEquipar(p); }; }
}
function festa(p, palco) {
  uiSfx(p.grupo === 'fichas' ? 'moedas' : 'chime');
  const f = document.getElementById('faixa');
  if (palco) { palco.classList.add('ganha', 'r-' + p.grupo); setTimeout(() => palco.classList.remove('ganha'), 2600); }
  if (f) { f.textContent = p.grupo === 'xp' || p.grupo === 'fichas' ? `+${p.nome}` : FRASE[p.grupo]; f.className = 'faixa mostra r-' + p.grupo; setTimeout(() => { f.className = 'faixa'; }, 2400); }
  if (calmo.matches) return;
  const box = palco?.getBoundingClientRect(), origin = box ? { x: (box.left + box.width / 2) / innerWidth, y: (box.top + box.height / 2) / innerHeight } : { x: 0.3, y: 0.5 };
  if (p.grupo === 'fichas' || p.grupo === 'lendaria') {   // chuva de moedas
    confetti({ particleCount: p.grupo === 'lendaria' ? 140 : 70, spread: 100, startVelocity: 42, gravity: 1.3, scalar: 1.3, shapes: ['circle'], colors: ['#ffd34d', '#ffb21f', '#fff1b0', '#d9a21c'], origin, zIndex: 60, disableForReducedMotion: true });
  }
  if (!['rara', 'epica', 'lendaria'].includes(p.grupo)) return;
  const colors = p.item.cols.map(hex), n = { rara: 70, epica: 140, lendaria: 240 }[p.grupo];
  confetti({ particleCount: n, spread: 90, startVelocity: 48, origin, colors, zIndex: 60, disableForReducedMotion: true });
  if (p.grupo !== 'rara') for (const x of [0.04, 0.96]) setTimeout(() => confetti({ particleCount: p.grupo === 'lendaria' ? 110 : 60, angle: x < 0.5 ? 60 : 120, spread: 60, startVelocity: 62, origin: { x, y: 0.85 }, colors, zIndex: 60 }), 260);
}
