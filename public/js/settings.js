// Configurações do jogador (salvas no navegador) e presets gráficos.
const KEY = 'arena-cfg-v3';

export const PRESETS = {
  baixo:  { label: 'Baixo',  pixelRatio: 0.75, shadows: 0, shadowSize: 0,    post: false, ao: false, bloom: false, smaa: false, grain: false, aa: false, particles: 0.4, decals: 40,  drawDist: 120, csm: false },
  medio:  { label: 'Médio',  pixelRatio: 1,    shadows: 1, shadowSize: 2048, post: true,  ao: false, bloom: true,  smaa: true,  grain: true,  aa: false, particles: 0.7, decals: 90,  drawDist: 170, csm: false },
  alto:   { label: 'Alto',   pixelRatio: 1,    shadows: 2, shadowSize: 2048, post: true,  ao: true,  bloom: true,  smaa: true,  grain: true,  aa: false, particles: 1,   decals: 150, drawDist: 220, csm: true },
  ultra:  { label: 'Ultra',  pixelRatio: 1.5,  shadows: 2, shadowSize: 4096, post: true,  ao: true,  bloom: true,  smaa: true,  grain: true,  aa: false, particles: 1,   decals: 250, drawDist: 300, csm: true },
};

export const DEFAULT_KEYS = {
  frente: 'KeyW', tras: 'KeyS', esquerda: 'KeyA', direita: 'KeyD', pular: 'Space', correr: 'ShiftLeft',
  agachar: 'KeyC', deitar: 'KeyZ', recarregar: 'KeyR', granada: 'KeyG', coronhada: 'KeyV', inclinarE: 'KeyQ', inclinarD: 'KeyE',
  inspecionar: 'KeyI', impulso: 'KeyF', placar: 'Tab', chat: 'KeyT', chatEquipe: 'KeyY', radar: 'Digit4', morteiro: 'Digit5', drone: 'Digit6', spray: 'KeyX', atalhos: 'KeyH',
};
export const KEY_LABELS = {
  frente: 'Andar para frente', tras: 'Andar para trás', esquerda: 'Andar para a esquerda', direita: 'Andar para a direita',
  pular: 'Pular / escalar', impulso: 'Impulso (recarrega em 3,5 s)', correr: 'Correr (2x: corrida tática)', agachar: 'Agachar (correndo: deslizar)', deitar: 'Deitar',
  recarregar: 'Recarregar', granada: 'Arremessar granada', coronhada: 'Coronhada / facada', inclinarE: 'Inclinar à esquerda', inclinarD: 'Inclinar à direita',
  inspecionar: 'Inspecionar arma', placar: 'Placar', chat: 'Chat geral', chatEquipe: 'Chat da equipe',
  radar: 'Sequência: radar', morteiro: 'Sequência: morteiro', drone: 'Sequência: drone', spray: 'Pintar spray', atalhos: 'Mostrar ou esconder os atalhos',
};

const DEFAULTS = {
  name: '', color: Math.floor(Math.random() * 8), sens: 1, adsSens: 0.8, fov: 88, preset: 'medio',
  volMaster: 0.8, volFx: 1, volUi: 0.7, volAmb: 0.5, invertY: false, showFps: false, atalhos: true, dmgNumbers: true, tremor: 1, resAuto: true, narrador: true, camLenta: true, filtro: 'vivo', fx: null, mira: null, sala: { map: 'arena', mode: 'tdm', bots: 'normal' },
  keys: { ...DEFAULT_KEYS }, classes: null, classIdx: 0, skin: 0, skinV: 4, camo: 0, camos: {}, knife: 0,   // camos: pintura por arma (id) e por faca ('faca:' + id)
};

export const S = (() => {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { saved = {}; }
  const s = { ...DEFAULTS, ...saved, keys: { ...DEFAULT_KEYS, ...(saved.keys || {}) }, camos: { ...(saved.camos || {}) } };
  if (!(s.tremor >= 0 && s.tremor <= 1)) s.tremor = 1;
  if (saved.skinV !== 4) s.skin = 0;   // a lista de personagens foi trocada inteira: o número guardado apontaria para outro
  s.skinV = 4;
  if (!PRESETS[s.preset]) s.preset = 'medio';
  return s;
})();
export function saveSettings() { localStorage.setItem(KEY, JSON.stringify(S)); }
export const preset = () => PRESETS[S.preset];
// efeitos de imagem: cada qualidade tem o seu padrão, e o que o jogador ligar ou desligar vale por cima
export const EFEITOS = {
  ao: ['Oclusão ambiental', 'Sombra suave nos cantos e no contato com o chão'], brilho: ['Bloom', 'Tiros, sol e skins com brilho'],
  borrao: ['Motion blur', 'Borra o cenário ao girar rápido'], raios: ['Raios de sol', 'Feixes de luz ao olhar para o sol'], lente: ['Lente de câmera', 'Leve granulado e cor nas bordas'],
  nuvens: ['Nuvens volumétricas', 'Nuvens de verdade, que andam e deixam a luz passar'], reflexo: ['Reflexos', 'Poças que refletem a rua e o céu'],
  vapor: ['Vapor volumétrico', 'Névoa baixa cortada pela luz do sol'], anam: ['Lente anamórfica', 'Risco de luz horizontal, como no cinema (precisa do Bloom)'],
  gi: ['Iluminação global', 'Luz que rebate nas paredes e colore o que está perto'], contato: ['Sombra de contato', 'Prende pés e objetos no chão'],
  relevo: ['Relevo (displacement)', 'Tijolo, pedra, telha e contêiner com fundura de verdade'], fumo: ['Fumaça volumétrica', 'Fumaça em 3D, com luz por dentro; a bala abre um furo'], grad: ['Gradação de cor', 'Tom de cinema próprio de cada mapa'],
  foco: ['Desfoque ao mirar', 'Borra as beiradas e a traseira da arma; o meio da tela fica nítido'], vida: ['Vida no ar', 'Folhas, papéis, poeira na luz e pombos que voam com os tiros'],
};
const PADRAO_FX = { baixo: 'gi', medio: 'brilho gi contato relevo fumo grad raios foco vida', alto: 'ao brilho borrao raios lente nuvens reflexo vapor anam gi contato relevo fumo grad foco vida', ultra: 'ao brilho borrao raios lente nuvens reflexo vapor anam gi contato relevo fumo grad foco vida' };
export function efeitos() {
  const base = PADRAO_FX[S.preset].split(' '), o = {};
  for (const k in EFEITOS) o[k] = S.fx?.[k] ?? base.includes(k);
  return o;
}
// nome legível de uma tecla
export function keyName(code) {
  if (!code) return '—';
  return code.replace(/^Key/, '').replace(/^Digit/, '').replace('ShiftLeft', 'Shift').replace('ControlLeft', 'Ctrl')
    .replace('Space', 'Espaço').replace('AltLeft', 'Alt');
}
