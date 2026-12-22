// Fim de partida em três tempos: pódio, o que foi liberado e o placar. Espaço adianta; a votação fica na tela o tempo todo.
import { G, on, $, esc, ranking } from './state.js';
import { RUN, RARITY } from './progression.js';
import { currentLoadout, equipar, menuOpen } from './menu.js';
import { KNIFE, KNIVES, SKINS, CAMOS, WEAPONS, PRIMARIES } from '../shared/weapons.js';
import { depoisDoLento } from './destaques.js';
import { S } from './settings.js';
import { montaPodio, desmontaPodio, showLoadout, setView } from './vitrine.js';

const TEMPO = { podio: 4.2, novo: 3 };   // segundos; o servidor espera 12 no total
const PESO = ['comum', 'rara', 'epica', 'lendaria'];
let fase = '', ate = 0, pedido = null;
export const cenaFinal = () => fase;

// o item mais vistoso primeiro: primeiro o que se veste ou empunha, depois a raridade
const valor = u => (['Uniforme', 'Faca', 'Pintura'].includes(u.kind) ? 10 : u.kind === 'Arma' ? 8 : 0) + PESO.indexOf(u.item.rar);
function muda(f) {
  fase = f; ate = G.nowS + (TEMPO[f] || 0);
  const b = $('board');
  b.classList.toggle('cena', f === 'podio' || f === 'novo'); b.classList.toggle('novo', f === 'novo');
  $('hud').classList.toggle('final', !!f);
  if (f === 'novo') revela(); else pedido = null;
}
function avanca() {
  if (fase === 'podio' && RUN.items.length) muda('novo');
  else if (fase === 'podio' || fase === 'novo') muda('placar');
}
const curto = item => item.name.replace(/^.*"(.+)".*$/, '$1');
function revela() {
  const [u, ...resto] = [...RUN.items].sort((a, b) => valor(b) - valor(a)), lo = currentLoadout(), { kind, item } = u;
  let w = lo.p, view = 'skins';
  if (kind === 'Uniforme') lo.sk = SKINS.indexOf(item);
  else if (kind === 'Faca') { lo.f = KNIVES.indexOf(item); w = KNIFE; view = 'faca'; }
  else if (kind === 'Pintura') { view = 'arma'; if (u.gun === 'faca') { lo.fm = CAMOS.indexOf(item); w = KNIFE; view = 'faca'; } else { lo.cm = CAMOS.indexOf(item); const g = WEAPONS.findIndex(x => x.id === u.gun); if (g >= 0) w = g; } }
  else if (kind === 'Arma') { w = WEAPONS.indexOf(item); if (PRIMARIES.includes(w)) lo.p = w; view = 'arma'; }
  showLoadout(lo, w); setView(view);
  pedido = ['Uniforme', 'Faca', 'Pintura', 'Arma'].includes(kind) ? u : null;
  $('novo').innerHTML = `<p>${esc(kind)} ${['Faca', 'Pintura', 'Arma', 'Granada', 'Vantagem'].includes(kind) ? 'nova' : 'novo'}${item.rar ? ` <span class="rar r-${item.rar}">${RARITY[item.rar]}</span>` : ''}</p><h2>${esc(curto(item))}</h2>` +
    `${pedido ? '<p class="act"><kbd>E</kbd> equipar agora</p>' : ''}${resto.length ? `<p class="mais">Também liberou ${resto.slice(0, 3).map(r => esc(curto(r.item))).join(', ')}${resto.length > 3 ? ` e mais ${resto.length - 3}` : ''}.</p>` : ''}`;
}
on('end', m => depoisDoLento(m, () => {
  const top = ranking(G.roster, G.mode, m.wid).slice(0, 3);
  const feito = r => (G.mode === 'gg' ? `${r[22]} ${r[22] === 1 ? 'arma' : 'armas'}` : `${r[10]} ${r[10] === 1 ? 'abate' : 'abates'}`);
  montaPodio(top.map(r => ({ name: r[1], feito: feito(r), eu: r[0] === G.myId, sk: r[19] | 0, cm: r[20] | 0, a: r[23] | 0, f: r[24] | 0, fm: r[25] | 0, w: r[9] | 0, gesto: r[0] === G.myId && S.gesto ? S.gesto : null })));
  muda(top.length ? 'podio' : 'placar');
}));
on('mapready', () => { muda(''); desmontaPodio(); });
on('reconnecting', () => { muda(''); desmontaPodio(); });
on('disconnect', () => { muda(''); desmontaPodio(); });
export function updateFinal() { if ((fase === 'podio' || fase === 'novo') && !menuOpen() && G.nowS >= ate) avanca(); }
addEventListener('keydown', e => {
  if (!fase || G.typing || menuOpen() || e.repeat) return;
  if (e.code === 'Space') avanca();
  else if (e.code === 'KeyE' && pedido && equipar(pedido)) { $('novo').querySelector('.act').textContent = 'Equipado'; pedido = null; ate = Math.max(ate, G.nowS + 1); }
});
