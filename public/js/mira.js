// Mira personalizada: cor, tamanho, espessura, abertura, ponto e contorno. Só variáveis CSS: custo zero no quadro.
import { S } from './settings.js';
export const CORES_MIRA = ['#ffffff', '#7dff6a', '#ffe14a', '#36e2ff', '#ff4dd2', '#ff4d5a', '#ff9a3c'];
export const MIRA_PADRAO = { cor: '#ffffff', tam: 8, esp: 2, gap: 6, ponto: true, contorno: true, linhas: true };
export const mira = () => ({ ...MIRA_PADRAO, ...(S.mira || {}) });
export function aplicaMira(el, m = mira()) {
  const s = el.style;
  s.setProperty('--cc', m.cor); s.setProperty('--cl', `${m.tam}px`); s.setProperty('--cw', `${m.esp}px`);
  s.setProperty('--co', m.contorno ? 'rgba(0,0,0,.7)' : 'transparent');
  el.classList.toggle('semPonto', !m.ponto); el.classList.toggle('semLinhas', !m.linhas);
}
