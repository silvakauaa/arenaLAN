// Destaques: narrador em português, câmera lenta no abate final e a jogada da partida.
// Tudo barato: a voz é a do próprio navegador (speechSynthesis) e a câmera lenta só escala o dt dos efeitos e dos tombos.
import { G, on, $, esc, playerName } from './state.js';
import { S } from './settings.js';
import { WEAPONS } from '../shared/weapons.js';
import { vozSfx } from './audio.js';

// ---------- Narrador
const FALAS = {
  'Primeiro sangue': 'Primeiro sangue!', 'Abate duplo': 'Abate duplo!', 'Abate triplo': 'Abate triplo!', 'Fúria': 'Fúria total!',
  'Vingança': 'Vingança!', 'Sequência de 5': 'Em chamas!', 'Imparável': 'Imparável!', 'Longa distância': 'Que tiro!',
  'Estocada': 'Na faca!', 'Rebaixou': 'Rebaixado!', 'Infectou': 'Mais um zumbi!', 'MVP da partida': 'Craque da partida!',
};
let voz = null, falouEm = 0;
const escolheVoz = () => {
  const vs = speechSynthesis.getVoices();
  voz = vs.find(v => /pt-BR/i.test(v.lang) && /Francisca|Antonio|Google/i.test(v.name)) || vs.find(v => /pt-BR/i.test(v.lang)) || vs.find(v => /^pt/i.test(v.lang)) || null;
};
if ('speechSynthesis' in window) { escolheVoz(); speechSynthesis.addEventListener?.('voiceschanged', escolheVoz); }
export function narra(txt, urgente = false) {
  if (S.narrador === false || !('speechSynthesis' in window) || G.test) return;
  const t = performance.now();
  if (!urgente && (speechSynthesis.speaking || t - falouEm < 700)) return;   // não empilha falas: a próxima espera
  if (urgente) speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(txt);
  u.lang = 'pt-BR'; if (voz) u.voice = voz;
  u.rate = 1.12; u.pitch = 0.8; u.volume = Math.min(1, (S.vol ?? 0.8) * 1.1);
  falouEm = t; speechSynthesis.speak(u);
}
// Locutor gravado (em inglês, estilo arena): medalha -> [fala, prioridade]. Várias medalhas no mesmo abate: fala só a maior.
const GRAVADAS = {
  'Imparável': ['imparavel', 9], 'Fúria': ['furia', 8], 'Abate triplo': ['triplo', 7], 'Sequência de 5': ['sequencia', 6], 'Abate duplo': ['duplo', 5],
  'Primeiro sangue': ['primeiro', 5], 'Vingança': ['vinganca', 4], 'Longa distância': ['longe', 3], 'Estocada': ['estocada', 3], 'Tiro na cabeça': ['cabeca', 1],
  'MVP da partida': ['mvp', 2],
};
let fila = null;
export function locutor(k, txt, urgente = false) {
  if (S.narrador === false || G.test) return;
  if (!vozSfx(k, urgente) && txt) narra(txt, urgente);
}
on('xp', m => {
  if (!m.md || G.endInfo) return;
  const g = GRAVADAS[m.r] || (/^Capturou/.test(m.r) ? ['bandeira', 2] : null);
  if (!g) { if (FALAS[m.r]) narra(FALAS[m.r]); return; }
  if (!fila) { fila = { k: g[0], p: g[1], txt: FALAS[m.r] }; setTimeout(() => { const f = fila; fila = null; locutor(f.k, f.txt, f.p >= 5); }, 60); }
  else if (g[1] > fila.p) Object.assign(fila, { k: g[0], p: g[1], txt: FALAS[m.r] });
});
on('mapready', () => { if (G.joined) locutor('inicio', G.modeName || 'Valendo!'); });

// ---------- Jogada da partida: a maior sequência de abates em poucos segundos (e, no empate, a mais vistosa)
const cadeia = new Map();   // killer -> { n, t, armas:Set, hs }
let melhor = null, ultimo = null;
const NOME_SERIE = ['', 'Abate', 'Abate duplo', 'Abate triplo', 'Fúria', 'Fúria', 'Massacre'];
on('kill', m => {
  if (m.pz || m.k === m.v) return;
  const t = G.nowS, c = cadeia.get(m.k);
  const s = c && t - c.t < 4 ? c : { n: 0, hs: 0, armas: new Set(), t0: t };
  s.n++; s.t = t; s.hs += m.hd ? 1 : 0; s.armas.add(m.w); cadeia.set(m.k, s);
  const pontos = s.n * 10 + s.hs * 3 + (m.fo ? 4 : 0) + (WEAPONS[m.w]?.id === 'sniper' ? 2 : 0);
  if (!melhor || pontos > melhor.pontos) melhor = { pontos, k: m.k, nome: playerName(m.k), n: s.n, hs: s.hs, w: m.w, fo: !!m.fo, dur: t - s.t0 };
  ultimo = { k: m.k, v: m.v, t, w: m.w, hd: m.hd };
});
on('mapready', () => { cadeia.clear(); melhor = null; ultimo = null; lentoAte = 0; });
export function jogadaDaPartida() {
  if (!melhor) return '';
  const j = melhor, arma = j.fo ? 'na faca' : WEAPONS[j.w] ? `com ${WEAPONS[j.w].name}` : '';
  const serie = NOME_SERIE[Math.min(j.n, 6)], eu = j.k === G.myId;
  const det = [j.n > 1 ? `${j.n} abates em ${Math.max(0.1, j.dur).toFixed(1)} s` : 'o abate mais bonito', j.hs ? `${j.hs} na cabeça` : '', arma].filter(Boolean).join(', ');
  return `<aside class="jogada${eu ? ' eu' : ''}"><small>Jogada da partida</small><b>${esc(j.nome)}</b><span>${esc(serie)}: ${esc(det)}</span></aside>`;
}

// ---------- Câmera lenta no abate final. O fim chega logo depois do último abate; a tela de fim espera a cena acabar.
const LENTO = 1.9;
let lentoAte = 0, fimVisto = null;
export const escalaTempo = () => (G.nowS < lentoAte ? 0.22 + 0.78 * Math.max(0, 1 - (lentoAte - G.nowS) / LENTO) ** 3 : 1);
export const emCameraLenta = () => G.nowS < lentoAte;
function comecaLento(m) {
  if (fimVisto === m) return; fimVisto = m;
  if (!ultimo || G.nowS - ultimo.t > 0.8 || S.camLenta === false) return;
  lentoAte = G.nowS + LENTO;
  const b = $('abateFinal');
  b.innerHTML = `<small>Abate final</small><b>${esc(playerName(ultimo.k))}</b><span>${ultimo.hd ? 'na cabeça, ' : ''}${esc(playerName(ultimo.v))} caiu</span>`;
  b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  $('hud').classList.add('lento');
  setTimeout(() => { $('hud').classList.remove('lento'); b.classList.remove('show'); }, LENTO * 1000);
  locutor('final', ultimo.k === G.myId ? 'Abate final! É seu!' : 'Abate final!', true);
}
// quem desenha a tela de fim chama por aqui: roda já ou depois da câmera lenta
export function depoisDoLento(m, fn) {
  comecaLento(m);
  const falta = lentoAte - G.nowS;
  if (falta > 0) setTimeout(() => { if (G.endInfo === m || !G.endInfo) fn(); }, falta * 1000); else fn();
}
