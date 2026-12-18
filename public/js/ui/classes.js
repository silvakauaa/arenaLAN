// Página de classes: armas, granada e vantagem de cada uma das cinco classes.
import { $, esc } from '../state.js';
import { S, saveSettings } from '../settings.js';
import { WEAPONS, PRIMARIES, SECONDARIES, GRENADES, PERKS } from '../../shared/weapons.js';
import { unlocked } from '../progression.js';

const pct = v => Math.round(Math.max(0.04, Math.min(1, v)) * 100);
const stat = (label, v) => `<div class="stat"><span>${label}</span><div class="bar"><i style="width:${pct(v)}%"></i></div></div>`;
export function weaponStats(W) {
  return stat('Dano', W.dmg[0] * W.pellets / 120) + stat('Cadência', 0.09 / W.rate) + stat('Alcance', W.range[1] / 160) +
         stat('Mobilidade', (W.mobility - 0.8) / 0.35) + stat('Controle', 1 - W.recoil.v[0] * W.recoil.scale / 0.07) + stat('Mira', 0.12 / W.ads);
}
const options = (ids, sel, item, label) => ids.map(i => `<option value="${i}" ${i === sel ? 'selected' : ''} ${unlocked(item(i)) ? '' : 'disabled'}>${esc(label(i))}${unlocked(item(i)) ? '' : ` (nível ${item(i).unlock})`}</option>`).join('');

export function classesPage(el, redraw, changed) {
  const c = S.classes[S.classIdx], W = WEAPONS[c.p], idx = l => l.map((_, i) => i);
  const sel = (k, label, opts) => `<label class="field"><span>${label}</span><select data-k="${k}">${opts}</select></label>`;
  el.innerHTML = `<h2>Classes</h2>
    <div class="opts">${S.classes.map((k, i) => `<button class="opt" data-i="${i}" aria-pressed="${i === S.classIdx}">${esc(k.name)}</button>`).join('')}</div>
    <div class="cols"><div>
      <label class="field"><span>Nome da classe</span><input id="cname" maxlength="14" value="${esc(c.name)}"></label>
      ${sel('p', 'Arma principal', options(PRIMARIES, c.p, i => WEAPONS[i], i => `${WEAPONS[i].name} · ${WEAPONS[i].cls}`))}
      ${sel('s', 'Arma secundária', options(SECONDARIES, c.s, i => WEAPONS[i], i => WEAPONS[i].name))}
      ${sel('g', 'Granada', options(idx(GRENADES), c.g, i => GRENADES[i], i => `${GRENADES[i].name} (${GRENADES[i].count})`))}
      ${sel('k', 'Vantagem', options(idx(PERKS), c.k, i => PERKS[i], i => `${PERKS[i].name}: ${PERKS[i].desc}`))}
    </div><div><h3>${esc(W.name)}</h3>${weaponStats(W)}
      <p class="muted">Dano ${W.dmg[0]} até ${W.range[0]} m e ${W.dmg[1]} depois de ${W.range[1]} m. Na cabeça vale ${String(W.head).replace('.', ',')} vezes. Pente de ${W.mag}.</p></div></div>
    <p class="muted">Durante a partida, a troca vale no próximo renascimento.</p>`;
  for (const b of el.querySelectorAll('[data-i]')) b.onclick = () => { S.classIdx = +b.dataset.i; changed(); redraw(); };
  $('cname').oninput = e => { c.name = e.target.value.trim() || 'Classe'; saveSettings(); };
  for (const s of el.querySelectorAll('[data-k]')) s.onchange = () => { c[s.dataset.k] = +s.value; changed(); redraw(); };
}
