// Página de configurações: mira, vídeo, conforto, som e teclas.
import { $, emit } from '../state.js';
import { S, saveSettings, PRESETS, KEY_LABELS, keyName, DEFAULT_KEYS } from '../settings.js';
import { setVolumes } from '../audio.js';

const num = (v, step) => v.toFixed(step < 1 ? 2 : 0).replace('.', ',');
const slider = (id, label, min, max, step) => `<label class="field"><span>${label}<output id="${id}V">${num(+S[id], step)}</output></span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${S[id]}"></label>`;
const check = (id, label) => `<label class="chk"><input type="checkbox" id="${id}" ${S[id] ? 'checked' : ''}><span>${label}</span></label>`;

export function configPage(el, redraw) {
  el.innerHTML = `<h2>Configurações</h2>
    <div class="cols">
      <div><h3>Mira</h3>${slider('sens', 'Sensibilidade', 0.1, 4, 0.05)}${slider('adsSens', 'Sensibilidade mirando', 0.2, 2, 0.05)}${slider('fov', 'Campo de visão', 70, 110, 1)}${check('invertY', 'Inverter eixo Y')}
        <h3>Som</h3>${slider('volMaster', 'Volume geral', 0, 1, 0.05)}${slider('volFx', 'Efeitos', 0, 1, 0.05)}${slider('volUi', 'Interface', 0, 1, 0.05)}${slider('volAmb', 'Ambiente', 0, 1, 0.05)}</div>
      <div><h3>Vídeo</h3><label class="field"><span>Qualidade gráfica</span><select id="preset">${Object.entries(PRESETS).map(([k, p]) => `<option value="${k}" ${k === S.preset ? 'selected' : ''}>${p.label}</option>`).join('')}</select></label>
        <p class="muted">Mudar a qualidade recarrega a página.</p>${check('autoRes', 'Baixar a resolução quando o jogo ficar lento')}${check('showFps', 'Mostrar desempenho (F3)')}
        <h3>Conforto</h3>${slider('shake', 'Tremor da câmera', 0, 1, 0.05)}${check('lessFlash', 'Reduzir clarões')}${check('dmgNumbers', 'Números de dano')}</div>
    </div>
    <h3>Teclas</h3><div class="keyGrid">${Object.keys(KEY_LABELS).map(k => `<div><span>${KEY_LABELS[k]}</span><button class="keyBtn" data-k="${k}">${keyName(S.keys[k])}</button></div>`).join('')}</div>
    <button id="resetKeys" class="btn">Restaurar teclas padrão</button>`;
  for (const i of el.querySelectorAll('input[type=range]')) i.oninput = () => {
    S[i.id] = +i.value; $(i.id + 'V').textContent = num(S[i.id], +i.step);
    setVolumes(); emit('settings'); saveSettings();
  };
  for (const i of el.querySelectorAll('input[type=checkbox]')) i.onchange = () => { S[i.id] = i.checked; saveSettings(); };
  $('preset').onchange = e => { S.preset = e.target.value; saveSettings(); location.reload(); };
  $('resetKeys').onclick = () => { S.keys = { ...DEFAULT_KEYS }; saveSettings(); redraw(); };
  for (const b of el.querySelectorAll('.keyBtn')) b.onclick = () => {
    b.textContent = 'Pressione…'; b.classList.add('wait');
    addEventListener('keydown', e => { e.preventDefault(); e.stopPropagation(); if (e.code !== 'Escape') S.keys[b.dataset.k] = e.code; saveSettings(); redraw(); }, { capture: true, once: true });
  };
}
