// Filtro de imagem (gradação de cor) de custo quase zero: entra no próprio tone mapping que cada material já faz
// (THREE.CustomToneMapping), sem passada extra de tela. A vinheta é um degradê em CSS por cima do canvas.
// Ideia do fórum do three.js: o tone mapping custa só umas contas por pixel; a gradação vai junto, na mesma função.
import * as THREE from 'three';

// [saturação, contraste, sombras (rgb somado), luzes (rgb somado), levanta o preto, vinheta 0..1]
export const FILTROS = {
  nenhum: { nome: 'Nenhum', g: null, vin: 0 },
  vivo: { nome: 'Vivo', g: [1.45, 1.12, [0, 0, 0.01], [0.015, 0.008, 0], 0], vin: 0.22 },
  cinema: { nome: 'Cinema', g: [0.95, 1.22, [-0.05, 0.02, 0.07], [0.08, 0.03, -0.05], 0.015], vin: 0.55 },
  anime: { nome: 'Anime', g: [1.6, 1.0, [0.02, 0.03, 0.09], [0.04, 0.02, 0.05], 0.05], vin: 0.14 },
  retro: { nome: 'Retrô', g: [0.6, 0.88, [0.06, 0.03, -0.04], [0.08, 0.05, -0.03], 0.1], vin: 0.62 },
  noite: { nome: 'Neon', g: [1.35, 1.18, [0.05, -0.04, 0.12], [0.06, -0.02, 0.09], 0.0], vin: 0.48 },
};
const BASE = THREE.ShaderChunk.tonemapping_pars_fragment;
const f = n => n.toFixed(4), v3 = a => `vec3(${a.map(f).join(', ')})`;
function chunk(g) {
  const [sat, con, sombra, luz, preto] = g;
  return BASE.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) {
    vec3 c = NeutralToneMapping( color );
    vec3 p = pow( max( c, 0.0 ), vec3( 0.4545 ) );                      // gradua em espaço perceptual
    float l = dot( p, vec3( 0.2126, 0.7152, 0.0722 ) );
    p = mix( vec3( l ), p, ${f(sat)} );                                // saturação
    p = ( p - 0.5 ) * ${f(con)} + 0.5;                                 // contraste
    p += ${v3(sombra)} * ( 1.0 - l ) + ${v3(luz)} * l;                 // tons divididos: sombras e luzes
    p = mix( vec3( ${f(preto)} ), vec3( 1.0 ), clamp( p, 0.0, 1.0 ) ); // preto levantado (filme)
    return pow( p, vec3( 2.2 ) );
  }`);
}
let vinheta = null;
// renderer, cenas e materiais extras (OutputPass) para recompilar quando o filtro muda no meio do jogo
export function aplicaFiltro(nome, renderer, cenas = [], extras = []) {
  const F = FILTROS[nome] || FILTROS.nenhum;
  THREE.ShaderChunk.tonemapping_pars_fragment = F.g ? chunk(F.g) : BASE;
  renderer.toneMapping = F.g ? THREE.CustomToneMapping : THREE.NeutralToneMapping;
  for (const c of cenas) c.traverse(o => { const ms = o.material ? [].concat(o.material) : []; for (const m of ms) m.needsUpdate = true; });
  for (const m of extras) if (m) m.needsUpdate = true;
  if (!vinheta) {
    vinheta = document.createElement('div'); vinheta.id = 'vinheta';
    vinheta.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:1;transition:opacity .3s';
    renderer.domElement.after(vinheta);
  }
  vinheta.style.background = `radial-gradient(ellipse at center, transparent 55%, rgba(8,6,14,${F.vin}) 100%)`;
  vinheta.style.opacity = F.vin ? 1 : 0;
}
