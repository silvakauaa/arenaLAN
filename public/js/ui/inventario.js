// Inventário: skins por arma e uniformes, com prévia 3D. Clicar numa skin liberada já equipa.
import { $, esc, hex } from '../state.js';
import { S } from '../settings.js';
import { WEAPONS, SKINS, CAMOS, RARITIES } from '../../shared/weapons.js';
import { PLAYER_COLORS } from '../../shared/map.js';
import { ownsCamo, ownsSkin } from '../progression.js';
import { thumb, showGun } from './vitrine.js';

let cat = 'uni', seen = null;   // categoria aberta ('uni', 'cor' ou índice da arma) e item em prévia
export const rarity = it => `<i class="rar" style="--r:${hex(RARITIES[it.rar].color)}">${RARITIES[it.rar].name}</i>`;
const how = it => (it.unlock ? `Libera no nível ${it.unlock}` : 'Só na loja');

// ui: { redraw, changed(), tryOn(look) }
export function inventoryPage(el, ui) {
  const cats = [['uni', 'Uniforme'], ...WEAPONS.map((w, i) => [i, w.name.replace(/"/g, '')]), ['cor', 'Cor']];
  const isUni = cat === 'uni', items = isUni ? SKINS : CAMOS, w = isUni || cat === 'cor' ? null : WEAPONS[cat];
  const owned = i => (isUni ? ownsSkin(items[i]) : ownsCamo(w.id, items[i]));
  const equipped = isUni ? (ownsSkin(SKINS[S.skin | 0]) ? S.skin | 0 : 0) : w ? (ownsCamo(w.id, CAMOS[S.gunSkin[w.id] | 0]) ? S.gunSkin[w.id] | 0 : 0) : 0;
  const sel = seen ?? equipped, it = items[sel];
  const tabs = `<h2>Inventário</h2><div class="opts cats">${cats.map(([id, n]) => `<button class="opt" data-cat="${id}" aria-pressed="${cat === id}">${esc(n)}</button>`).join('')}</div>`;
  if (cat === 'cor') {
    el.innerHTML = `${tabs}<h3>Sua cor no todos contra todos</h3><p>Nos modos de equipe vale a cor do time.</p>
      <div class="opts">${PLAYER_COLORS.map((c, i) => `<button class="sw" data-c="${i}" aria-label="Cor ${i + 1}" aria-pressed="${i === S.color}" style="background:${hex(c)}"></button>`).join('')}</div>`;
    for (const b of el.querySelectorAll('[data-c]')) b.onclick = () => { S.color = +b.dataset.c; ui.changed(); ui.redraw(); };
  } else {
    const sorted = items.map((_, i) => i).sort((a, b) => owned(b) - owned(a) || a - b);
    el.innerHTML = `${tabs}<div class="show ${isUni ? 'uni' : ''}" id="show"><div><b>${esc(it.name)}</b>${rarity(it)}<span>${sel === equipped ? 'Em uso' : owned(sel) ? 'Disponível' : how(it)}</span></div></div>
      <div class="skins">${sorted.map(i => `<button class="skin ${owned(i) ? '' : 'locked'}" data-i="${i}" aria-pressed="${i === sel}" style="--r:${hex(RARITIES[items[i].rar].color)}"><img alt=""><b>${esc(items[i].name)}</b><span>${i === equipped ? 'Em uso' : owned(i) ? RARITIES[items[i].rar].name : how(items[i])}</span></button>`).join('')}</div>`;
    for (const b of el.querySelectorAll('.skin')) {
      const i = +b.dataset.i;
      if (isUni) thumb(b.firstChild, 'uni', i); else thumb(b.firstChild, 'arma', cat, i);
      b.onclick = () => {
        seen = i;
        if (owned(i)) { if (isUni) S.skin = i; else S.gunSkin[w.id] = i; seen = null; ui.changed(); }
        ui.redraw();
      };
    }
    if (!isUni) showGun($('show'), cat, sel);
    ui.tryOn(isUni ? { sk: sel } : { w: cat, cm: sel });
  }
  for (const b of el.querySelectorAll('[data-cat]')) b.onclick = () => { cat = isNaN(b.dataset.cat) ? b.dataset.cat : +b.dataset.cat; seen = null; ui.tryOn(null); ui.redraw(); };
}
export function resetInventory() { seen = null; }
