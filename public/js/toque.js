// Controle por toque (celular e tablet): joystick à esquerda, arrastar à direita para mirar, botões de ação.
// Só liga em tela de toque sem mouse; no PC nada disso existe.
import { G } from './state.js';
import { S } from './settings.js';
import { toque, olhaToque, acao } from './player.js';

export const ehToque = /[?&]toque=1/.test(location.search) || (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches);

export function iniciaToque({ abreMenu }) {
  if (!ehToque) return;
  document.documentElement.classList.add('toque');
  if (!localStorage.getItem('arena-toque-preset')) { S.preset = 'baixo'; localStorage.setItem('arena-toque-preset', '1'); }

  const raiz = document.createElement('div');
  raiz.id = 'toque';
  raiz.innerHTML = `
    <div class="zona-olhar"></div>
    <div class="stick"><div class="base"></div><div class="pino"></div></div>
    <button data-a="menu" class="b-menu" aria-label="Menu">☰</button>
    <button data-a="atira" class="b-tiro b-tiro2" aria-label="Atirar">●</button>
    <button data-a="atira" class="b-tiro" aria-label="Atirar">●</button>
    <button data-a="mira" class="b-mira" aria-label="Mirar">◎</button>
    <button data-a="pula" class="b-pula" aria-label="Pular">⤒</button>
    <button data-a="agacha" class="b-agacha" aria-label="Agachar">⤓</button>
    <button data-a="recarrega" class="b-rec" aria-label="Recarregar">R</button>
    <button data-a="granada" class="b-gra" aria-label="Granada">G</button>
    <button data-a="troca" class="b-troca" aria-label="Trocar arma">⇄</button>
    <button data-a="golpe" class="b-golpe" aria-label="Golpe">V</button>
    <button data-a="inspeciona" class="b-insp" aria-label="Inspecionar arma">I</button>`;
  document.body.appendChild(raiz);

  // joystick: aparece onde o dedo tocar na metade esquerda; empurrar até o fim corre
  const stick = raiz.querySelector('.stick'), pino = stick.querySelector('.pino');
  let idStick = null, cx = 0, cy = 0;
  const R = 56;
  // arrastar para olhar: qualquer dedo na metade direita que não caiu num botão
  const olhar = new Map();

  raiz.addEventListener('touchstart', e => {
    for (const tc of e.changedTouches) {
      const b = tc.target.closest?.('button');
      if (b) { aperta(b, tc); continue; }
      if (tc.clientX < innerWidth * 0.42 && idStick === null) {
        idStick = tc.identifier; cx = tc.clientX; cy = tc.clientY;
        stick.style.left = cx + 'px'; stick.style.top = cy + 'px'; stick.classList.add('on');
      } else olhar.set(tc.identifier, [tc.clientX, tc.clientY]);
    }
    e.preventDefault();
  }, { passive: false });
  raiz.addEventListener('touchmove', e => {
    for (const tc of e.changedTouches) {
      if (tc.identifier === idStick) {
        let dx = tc.clientX - cx, dy = tc.clientY - cy; const L = Math.hypot(dx, dy);
        if (L > R) { dx *= R / L; dy *= R / L; }
        pino.style.transform = `translate(${dx}px, ${dy}px)`;
        const k = v => (Math.abs(v) < 0.18 ? 0 : v);
        toque.s = k(dx / R); toque.f = k(-dy / R);
        acao.corre(L > R * 1.35 && -dy > Math.abs(dx));
      } else if (olhar.has(tc.identifier) || dedoMira.has(tc.identifier)) {
        const m = olhar.get(tc.identifier) || dedoMira.get(tc.identifier);
        olhaToque(tc.clientX - m[0], tc.clientY - m[1]); m[0] = tc.clientX; m[1] = tc.clientY;
      }
    }
    e.preventDefault();
  }, { passive: false });
  const solta = e => {
    for (const tc of e.changedTouches) {
      if (tc.identifier === idStick) { idStick = null; toque.f = toque.s = 0; acao.corre(false); pino.style.transform = ''; stick.classList.remove('on'); }
      olhar.delete(tc.identifier);
      if (dedoMira.has(tc.identifier)) { dedoMira.delete(tc.identifier); if (!dedoMira.size) acao.atira(false); }
      for (const b of raiz.querySelectorAll('button.on')) if (b.dataset.dedo == tc.identifier) b.classList.remove('on');
    }
  };
  raiz.addEventListener('touchend', solta); raiz.addEventListener('touchcancel', solta);

  // o botão de tiro também mira: arrastar o dedo sobre ele vira a câmera, como nos FPS de celular
  const dedoMira = new Map();
  function aperta(b, tc) {
    const a = b.dataset.a, id = tc.identifier; b.dataset.dedo = id; b.classList.add('on');
    if (navigator.vibrate && a === 'atira') navigator.vibrate(8);
    if (a === 'menu') { abreMenu(); return; }
    if (a === 'atira') { dedoMira.set(id, [tc.clientX, tc.clientY]); acao.atira(true); return; }
    acao[a]?.();
  }

  // só mostra durante a partida
  const vis = () => { raiz.classList.toggle('hide', !(G.joined && G.locked)); requestAnimationFrame(vis); };
  vis();
}
