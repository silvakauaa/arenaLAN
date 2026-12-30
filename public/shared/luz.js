// Grade da iluminação global: medidas e impressão digital do mapa, iguais na ferramenta que calcula, no jogo e no teste. Sem imports.
export const PASSO = 1.4, PASSO_Y = 1.3, ALTURA = 9.1;
export function digital(mundo) {
  let h = 2166136261; const mais = v => { h = Math.imul(h ^ (Math.round(v * 100) | 0), 16777619); h ^= h >>> 13; };
  mais(mundo.half); for (const c of mundo.ground) mais(c.charCodeAt(0)); for (const b of mundo.boxes) { for (let i = 0; i < 7; i++) mais(b[i]); mais(b[7] === 'ar' ? 1 : 0); }
  return h >>> 0;
}
