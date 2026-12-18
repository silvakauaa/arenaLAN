// Loja: ofertas do dia, sorteadas no próprio navegador a partir da data. Só aceita moedas ganhas jogando.
import { $, esc, hex } from '../state.js';
import { S } from '../settings.js';
import { WEAPONS, SKINS, CAMOS, RARITIES, priceOf } from '../../shared/weapons.js';
import { PROG, owns, buy } from '../progression.js';
import { rng } from '../textures.js';
import { thumb, showGun } from './vitrine.js';
import { rarity } from './inventario.js';

// número do dia no fuso do jogador: muda à meia-noite local
export const dayNumber = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
// 1 destaque com desconto, 5 skins de arma e 2 uniformes, sem repetir; o mesmo dia dá sempre a mesma lista
export function offers(day = dayNumber()) {
  const r = rng(day * 2654435761 % 4294967291 + 7);
  for (let i = 0; i < 5; i++) r();
  const take = list => list.splice(Math.floor(r() * list.length), 1)[0];
  const guns = [];
  WEAPONS.forEach((w, wi) => CAMOS.forEach((c, ci) => { if (ci) guns.push({ key: `${w.id}:${c.id}`, w: wi, c: ci, item: c, price: priceOf(c) }); }));
  const unis = SKINS.map((s, i) => ({ key: `uni:${s.id}`, s: i, item: s, price: priceOf(s) })).filter(o => !o.item.unlock || o.item.unlock > 5);
  const best = guns.filter(o => o.item.rar === 'epica' || o.item.rar === 'lendaria'), star = take(best);
  guns.splice(guns.indexOf(star), 1);
  const out = [{ ...star, price: Math.round(star.price * 0.75 / 10) * 10, off: star.price }];
  const used = new Set([star.c]);
  while (out.length < 6) { const o = take(guns); if (!used.has(o.c)) { used.add(o.c); out.push(o); } }   // sem repetir a mesma estampa
  out.push(take(unis), take(unis));
  return out;
}
const money = n => n.toLocaleString('pt-BR');
let sel = 0, asking = null, timer = null;
export function shopPage(el, ui) {
  clearTimeout(timer);
  const list = offers(), o = list[sel] || list[0], left = 86400 - ((Date.now() - new Date().getTimezoneOffset() * 60000) / 1000) % 86400;
  const where = x => (x.s !== undefined ? 'Uniforme' : WEAPONS[x.w].name.replace(/"/g, ''));
  const has = owns(o.key), poor = !has && PROG.coins < o.price;
  const worn = o.s !== undefined ? (S.skin | 0) === o.s : S.gunSkin[WEAPONS[o.w].id] === o.c;
  el.innerHTML = `<h2>Loja</h2><p>Ofertas novas em ${Math.floor(left / 3600)} h ${String(Math.floor(left % 3600 / 60)).padStart(2, '0')} min. As moedas vêm das partidas.</p>
    <div class="show ${o.s !== undefined ? 'uni' : ''}" id="show"><div><b>${esc(o.item.name)}</b>${rarity(o.item)}<span>${esc(where(o))}</span>
      ${has ? `<button class="btn go big" id="wear" ${worn ? 'disabled' : ''}>${worn ? 'Em uso' : 'Equipar'}</button>`
        : `<button class="btn go big" id="buy" ${poor ? 'disabled' : ''}>${asking === o.key ? 'Confirmar compra' : 'Comprar'} <span class="coin">${money(o.price)}</span></button>${poor ? `<em>Faltam ${money(o.price - PROG.coins)} moedas</em>` : ''}`}</div></div>
    <div class="skins">${list.map((x, i) => `<button class="skin" data-i="${i}" aria-pressed="${x === o}" style="--r:${hex(RARITIES[x.item.rar].color)}">${x.off ? '<i class="tagOff">25% a menos</i>' : ''}<img alt=""><b>${esc(x.item.name)}</b><small>${esc(where(x))}</small><span>${owns(x.key) ? 'Comprada' : `${x.off ? `<s>${money(x.off)}</s> ` : ''}<span class="coin">${money(x.price)}</span>`}</span></button>`).join('')}</div>`;
  el.querySelectorAll('.skin').forEach((b, i) => {
    const x = list[i], img = b.querySelector('img');
    if (x.s !== undefined) thumb(img, 'uni', x.s); else thumb(img, 'arma', x.w, x.c);
    b.onclick = () => { sel = i; asking = null; ui.redraw(); };
  });
  if (o.s === undefined) showGun($('show'), o.w, o.c);
  ui.tryOn(o.s !== undefined ? { sk: o.s } : { w: o.w, cm: o.c });
  if ($('buy')) $('buy').onclick = () => {
    if (asking !== o.key) { asking = o.key; ui.redraw(); $('buy').focus(); return; }   // pede confirmação no próprio botão
    asking = null;
    if (buy(o.key, o.price)) ui.bought(o.item.name);
    ui.redraw();
  };
  if ($('wear')) $('wear').onclick = () => { if (o.s !== undefined) S.skin = o.s; else S.gunSkin[WEAPONS[o.w].id] = o.c; ui.changed(); ui.redraw(); };
  timer = setTimeout(() => { if (el.isConnected && $('show') && ui.isOpen()) ui.redraw(); }, Math.min(60000, left * 1000 + 500));
}
export function resetShop() { asking = null; }
