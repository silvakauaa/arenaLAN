// Votação da próxima partida na tela de fim: teclas 1/2/3 (o mouse está preso ao jogo) ou clique, se estiver solto.
import { G, on, $, esc } from './state.js';
import { send } from './net.js';
import { depoisDoLento } from './destaques.js';

let opts = null, counts = [], mine = -1;

function render() {
  $('vote').classList.toggle('hide', !opts);
  if (!opts) return;
  $('vote').innerHTML = `<h3>Próxima partida: vote com ${opts.map((_, i) => i + 1).join(', ').replace(/, (?=\d$)/, ' ou ')}</h3><div class="ballot">${opts.map((o, i) =>
    `<button data-i="${i}" class="${i === mine ? 'on' : ''}"><kbd>${i + 1}</kbd><b>${esc(o.mode)}</b><small>${esc(o.map)}</small>${counts[i] ? `<strong title="votos">${counts[i]}</strong>` : ''}</button>`).join('')}</div>`;
  for (const b of $('vote').querySelectorAll('button')) b.onclick = () => choose(+b.dataset.i);
}
function choose(i) {
  if (!opts?.[i]) return;
  mine = i;
  send({ t: 'vt', i });
  render();
}
function close() { opts = null; mine = -1; counts = []; render(); }

on('end', m => { opts = m.vote || null; mine = -1; counts = []; depoisDoLento(m, render); });
on('vts', m => { counts = m.n; render(); });
on('mapready', close);
on('reconnecting', close); on('saiu', close);
addEventListener('keydown', e => {
  if (!opts || G.typing || !G.joined) return;
  const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
  if (i >= 0) choose(i);
});
