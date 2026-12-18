// Pontos medidos em cada modelo de arma (coordenadas do modelo: cano para +X, cima +Y; origem = empunhadura).
// len = comprimento real em metros. fore = onde vai a mão esquerda; sight = ponto de mira (ADS); mag = carregador.
export const GUN_SPECS = {
  fuzil:    { file: 'fuzil',    len: 0.86, grip: [0, 0, 0], fore: [1.8, 0.5, 0],     muzzle: [3.65, 0.65, 0], sight: [0.3, 1.03, 0],   mag: [0.96, -0.36, 0] },
  smg:      { file: 'smg',      len: 0.62, grip: [0, 0, 0], fore: [1.53, -0.12, 0],  muzzle: [2.13, 0.48, 0], sight: [0.3, 0.88, 0],   mag: [0.78, -0.35, 0] },
  escopeta: { file: 'escopeta', len: 0.95, grip: [0, 0, 0], fore: [2.24, 0.0, 0],    muzzle: [3.8, 0.25, 0],  sight: [0.3, 0.49, 0],  mag: [0.6, -0.05, 0] },
  dmr:      { file: 'dmr',      len: 1.05, grip: [0, 0, 0], fore: [2.0, -0.05, 0],   muzzle: [4.97, 0.21, 0], sight: [0.0, 0.5, 0],   mag: [0.67, -0.13, 0] },
  sniper:   { file: 'sniper',   len: 1.15, grip: [0, 0, 0], fore: [2.71, 0.08, 0],   muzzle: [5.54, 0.29, 0], sight: [0.0, 0.61, 0],  mag: [1.57, -0.07, 0] },
  pistola:  { file: 'pistola',  len: 0.21, pistol: true, grip: [0, 0, 0], fore: [0.02, -0.12, -0.08], muzzle: [1.49, 0.63, 0], sight: [0.1, 0.81, 0], mag: [0, -0.3, 0] },
};
// PROVISÓRIO: armas novas usam o modelo de uma antiga até ganharem o seu.
for (const [id, like] of [['metralhadora', 'fuzil'], ['rajada', 'dmr'], ['compacta', 'smg'], ['revolver', 'pistola'], ['faca', 'pistola']]) GUN_SPECS[id] = { ...GUN_SPECS[like] };
