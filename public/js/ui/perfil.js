// Perfil: nível, estatísticas, arma favorita, próximos desbloqueios e medalhas.
import { esc } from '../state.js';
import { S } from '../settings.js';
import { WEAPONS, GRENADES, PERKS, SKINS, CAMOS } from '../../shared/weapons.js';
import { PROG, levelInfo, accuracy, MAX_LEVEL } from '../progression.js';
import { weaponIcon } from '../hud.js';

const n = (v, t) => `<div><b>${v}</b>${t}</div>`;
const dec = v => v.toFixed(2).replace('.', ',');
export function profilePage(el) {
  const I = levelInfo(), medals = Object.entries(PROG.medals).sort((a, b) => b[1] - a[1]);
  const next = [...WEAPONS, ...GRENADES, ...PERKS, ...SKINS.map(s => ({ ...s, name: `Uniforme ${s.name}` })), ...CAMOS.map(c => ({ ...c, name: `Skin ${c.name} para todas as armas` }))]
    .filter(i => i.unlock > I.lvl).sort((a, b) => a.unlock - b.unlock).slice(0, 5);
  const fav = Object.entries(PROG.guns).sort((a, b) => b[1] - a[1])[0], W = fav && WEAPONS.find(w => w.id === fav[0]);
  const acc = accuracy(), h = Math.floor(PROG.secs / 3600), m = Math.floor(PROG.secs % 3600 / 60);
  el.innerHTML = `<h2>${esc(S.name)}</h2><p>Nível ${I.lvl}${I.lvl >= MAX_LEVEL ? ', o máximo.' : `. Faltam ${I.need - I.cur} XP para o próximo.`}</p><div class="xpbar wide"><i style="width:${(I.cur / I.need * 100).toFixed(1)}%"></i></div>
    <div class="nums">${n(PROG.kills, 'abates')}${n(PROG.deaths, 'mortes')}${n(dec(PROG.kills / Math.max(1, PROG.deaths)), 'A/M')}${n(acc === null ? 'Sem dados' : `${Math.round(acc * 100)}%`, 'precisão')}
      ${n(PROG.headshots, 'na cabeça')}${n(PROG.matches, 'partidas')}${n(PROG.wins, 'vitórias')}${n(h ? `${h} h ${m} min` : `${m} min`, 'de jogo')}</div>
    ${W ? `<h3>Arma favorita</h3><div class="fav"><img src="${weaponIcon(W.id, '#ffb21a')}" alt=""><b>${esc(W.name)}</b><span>${fav[1]} ${fav[1] === 1 ? 'abate' : 'abates'}</span></div>` : ''}
    <div class="cols"><div><h3>Próximos desbloqueios</h3>${next.length ? `<ul class="plain">${next.map(i => `<li>Nível ${i.unlock}: <b>${esc(i.name)}</b></li>`).join('')}</ul>` : '<p class="muted">Tudo desbloqueado.</p>'}</div>
    <div><h3>Medalhas</h3><div class="medals">${medals.length ? medals.map(([k, c]) => `<span>${esc(k)} <b>${c}</b></span>`).join('') : '<p class="muted">Nenhuma ainda.</p>'}</div></div></div>`;
}
