// Configurações do jogador (salvas no navegador) e presets gráficos.
const KEY = 'arena-cfg-v3';

// Baixo e Médio desenham direto na tela (sem pós-processamento): é o que garante 60 FPS em vídeo integrado.
export const PRESETS = {
  baixo:  { label: 'Baixo',  pixelRatio: 0.75, shadows: 0, shadowSize: 0,    post: false, ao: false, bloom: false, smaa: false, grain: false, aa: false, particles: 0.4, decals: 40,  drawDist: 300, csm: false },
  medio:  { label: 'Médio',  pixelRatio: 1,    shadows: 1, shadowSize: 1536, post: false, ao: false, bloom: false, smaa: false, grain: false, aa: true,  particles: 0.7, decals: 90,  drawDist: 300, csm: false },
  alto:   { label: 'Alto',   pixelRatio: 1,    shadows: 2, shadowSize: 2048, post: true,  ao: false, bloom: true,  smaa: true,  grain: false, aa: false, particles: 1,   decals: 150, drawDist: 300, csm: true },
  ultra:  { label: 'Ultra',  pixelRatio: 1.5,  shadows: 2, shadowSize: 4096, post: true,  ao: true,  bloom: true,  smaa: true,  grain: false, aa: false, particles: 1,   decals: 250, drawDist: 300, csm: true },
};

export const DEFAULT_KEYS = {
  frente: 'KeyW', tras: 'KeyS', esquerda: 'KeyA', direita: 'KeyD', pular: 'Space', correr: 'ShiftLeft',
  agachar: 'KeyC', deitar: 'KeyZ', recarregar: 'KeyR', granada: 'KeyG', inclinarE: 'KeyQ', inclinarD: 'KeyE',
  inspecionar: 'KeyI', placar: 'Tab', chat: 'KeyT', chatEquipe: 'KeyY', radar: 'Digit4', morteiro: 'Digit5', drone: 'Digit6',
};
export const KEY_LABELS = {
  frente: 'Andar para frente', tras: 'Andar para trás', esquerda: 'Andar para a esquerda', direita: 'Andar para a direita',
  pular: 'Pular / escalar', correr: 'Correr (2x: corrida tática)', agachar: 'Agachar (correndo: deslizar)', deitar: 'Deitar',
  recarregar: 'Recarregar', granada: 'Arremessar granada', inclinarE: 'Inclinar à esquerda', inclinarD: 'Inclinar à direita',
  inspecionar: 'Inspecionar arma', placar: 'Placar', chat: 'Chat geral', chatEquipe: 'Chat da equipe',
  radar: 'Sequência: radar', morteiro: 'Sequência: morteiro', drone: 'Sequência: drone',
};

const DEFAULTS = {
  name: '', color: Math.floor(Math.random() * 8), sens: 1, adsSens: 0.8, fov: 80, preset: 'medio',
  volMaster: 0.8, volFx: 1, volUi: 0.7, volAmb: 0.5, invertY: false, showFps: false, dmgNumbers: true,
  shake: 1, lessFlash: false, autoRes: true,   // tremor da câmera (0 a 1), reduzir clarões, resolução automática
  keys: { ...DEFAULT_KEYS }, classes: null, classIdx: 0,
};

export const S = (() => {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { saved = {}; }
  const s = { ...DEFAULTS, ...saved, keys: { ...DEFAULT_KEYS, ...(saved.keys || {}) } };
  if (!PRESETS[s.preset]) s.preset = 'medio';
  return s;
})();
export function saveSettings() { localStorage.setItem(KEY, JSON.stringify(S)); }
export const preset = () => PRESETS[S.preset];
// nome legível de uma tecla
export function keyName(code) {
  if (!code) return '—';
  return code.replace(/^Key/, '').replace(/^Digit/, '').replace('ShiftLeft', 'Shift').replace('ControlLeft', 'Ctrl')
    .replace('Space', 'Espaço').replace('AltLeft', 'Alt');
}
