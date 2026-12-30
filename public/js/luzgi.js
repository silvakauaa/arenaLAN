// Iluminação global: a luz que rebate nas paredes e no chão já vem calculada por mapa (npm run luz) numa grade 3D.
// Aqui ela vira textura e entra em qualquer material com GLSL_GI: parede vermelha avermelha o chão e quem passa, e embaixo de laje fica mais escuro.
import * as THREE from 'three';

const textura = (d, x, y, z) => { const t = new THREE.Data3DTexture(d, x, y, z); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
const nada = textura(new Uint8Array([0, 0, 0, 255]), 1, 1, 1);
export const GI = { giTex: { value: nada }, giMin: { value: new THREE.Vector3() }, giInv: { value: new THREE.Vector3(1, 1, 1) }, giOn: { value: 0 } };
export const liga = v => { GI.giOn.value = v && G ? 1 : 0; };
export const GLSL_GI = `uniform highp sampler3D giTex; uniform vec3 giMin, giInv; uniform float giOn;
  vec4 giLuz(vec3 p, vec3 n){ if (giOn < 0.5) return vec4(0.0, 0.0, 0.0, 1.0); vec3 u = (p + n * 0.75 - giMin) * giInv; vec4 g = textureLod(giTex, u, 0.0);
    vec2 f = smoothstep(vec2(1.0), vec2(0.94), abs(u.xz * 2.0 - 1.0)); return mix(vec4(0.0, 0.0, 0.0, 1.0), vec4(g.rgb * g.rgb * 2.0, g.a), f.x * f.y); }
  // indireta que o material já tinha (céu) + rebatida; d = cor da superfície
  vec3 giSoma(vec3 ind, vec3 d, vec3 p, vec3 n){ vec4 g = giLuz(p, n); return ind * mix(giOn < 0.5 ? 1.0 : 0.50, giOn < 0.5 ? 1.0 : 0.88, smoothstep(0.0, 0.85, g.a)) + d * g.rgb * 0.95; }`;
// para materiais do three sem posição no mundo: no fragmento, a partir da vista
export const GLSL_MUNDO = 'vec3 giP = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz, giN = (vec4(normal, 0.0) * viewMatrix).xyz;';

let G = null, pedido = 0;
export async function carregaLuz(id) {
  const n = ++pedido; G = null; GI.giOn.value = 0;
  try {
    const r = await fetch(`/assets/luz/${id}.luz`); if (!r.ok) return; const b = await r.arrayBuffer(); if (n !== pedido) return;   // já trocou de mapa
    const v = new DataView(b), x = v.getUint32(8, true), y = v.getUint32(12, true), z = v.getUint32(16, true), p = v.getFloat32(32, true), py = v.getFloat32(36, true), d = new Uint8Array(b, 40);
    if (GI.giTex.value !== nada) GI.giTex.value.dispose(); GI.giTex.value = textura(d, x, y, z);
    // o centro do primeiro texel é o primeiro ponto da grade
    GI.giMin.value.set(v.getFloat32(20, true) - p / 2, v.getFloat32(24, true) - py / 2, v.getFloat32(28, true) - p / 2); GI.giInv.value.set(1 / (x * p), 1 / (y * py), 1 / (z * p));
    G = { d, x, y, z, p, py, m: GI.giMin.value };
  } catch { /* sem a grade, a luz fica como era */ }
}
// a mesma leitura no processador, para iluminar a arma em primeira pessoa: devolve [r, g, b, céu]
const saida = [0, 0, 0, 1];
export function luzEm(px, py, pz) {
  if (!G || GI.giOn.value < 0.5) { saida[0] = saida[1] = saida[2] = 0; saida[3] = 1; return saida; }
  const c = (v, m, p, n) => Math.max(0, Math.min(n - 1.001, (v - m) / p - 0.5)), a = c(px, G.m.x, G.p, G.x), b = c(py, G.m.y, G.py, G.y), e = c(pz, G.m.z, G.p, G.z), i = a | 0, j = b | 0, k = e | 0, s = [0, 0, 0, 0];
  for (let q = 0; q < 8; q++) { const X = q & 1, Y = q >> 1 & 1, Z = q >> 2, w = (X ? a - i : 1 - a + i) * (Y ? b - j : 1 - b + j) * (Z ? e - k : 1 - e + k), o = (((k + Z) * G.y + j + Y) * G.x + i + X) * 4; for (let h = 0; h < 4; h++) s[h] += (G.d[o + h] || 0) * w; }
  for (let h = 0; h < 3; h++) saida[h] = (s[h] / 255) ** 2 * 2; saida[3] = s[3] / 255; return saida;
}
