// Água das fontes: fundo de azulejo visto por refração, luz dançando no fundo (cáustica), reflexo do céu por Fresnel, ondas que saem
// de onde a cortina cai e de onde a bala bate. Recebe a sombra da cidade porque é um material Lambert com o miolo trocado.
import * as THREE from 'three';
import { GLSL_CEU } from './ceu.js';

const MAX = 6; let vez = 0;
export const BATIDAS = { value: Array.from({ length: MAX }, () => new THREE.Vector4(0, 0, -99, 0)) };   // x, z, instante, força
export const NIVEL_FONTE = 0.955;
let fontes = [];
export function bateNaAgua(x, z, t, forca = 1) { BATIDAS.value[vez].set(x, z, t, forca); vez = (vez + 1) % MAX; }
export const fonteEm = p => fontes.find(f => p[1] > 0.6 && p[1] < 1.3 && Math.hypot(p[0] - f.x, p[2] - f.z) < f.r - 0.18);
export const GLSL_BATIDAS = `uniform vec4 batidas[${MAX}];
  float anel(vec2 p, float agora){ float h = 0.0; for (int i = 0; i < ${MAX}; i++) { float t = mod(agora - batidas[i].z + 1000.0, 1000.0); if (t > 2.6) continue; float d = distance(p, batidas[i].xy), f = t * 1.5; h += sin((d - f) * 26.0) * exp(-t * 1.9 - d * 0.9) * smoothstep(f + 0.12, f - 0.05, d) * batidas[i].w; } return h; }`;

export function montaFontes(lista, U, ceu) {
  fontes = lista; if (!lista.length) return [];
  const tudo = [], mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, ceu, { agora: U.tempo, batidas: BATIDAS });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz; vC = vec3(modelMatrix[3].x, modelMatrix[3].z, length(modelMatrix[0].xyz));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${GLSL_CEU} ${GLSL_BATIDAS} uniform float agora; varying vec3 vW, vC; vec3 aN, aCeu; float aF, aEsp;
      float onda(vec2 p){ float k = length(p - vC.xy); return anel(p, agora) * 0.9 + sin(abs(k - 0.74) * 34.0 - agora * 9.0) * exp(-abs(k - 0.74) * 5.0) * 0.32 + (sin(p.x * 7.0 + agora * 1.7) + sin(p.y * 8.3 - agora * 1.3) + sin((p.x + p.y) * 5.1 + agora * 2.1)) * 0.07; }
      float caustica(vec2 p){ vec2 q = p * 5.0, i = q; float c = 1.0; for (int n = 0; n < 3; n++) { float t = agora * 0.9 * (1.0 - 0.32 * float(n + 1)); i = q + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x)); c += 1.0 / length(vec2(q.x / (sin(i.x + t) * 180.0), q.y / (cos(i.y + t) * 180.0)) + 1e-4); } c = 1.17 - pow(c / 3.0 * 0.012, 1.4); return pow(abs(c), 8.0); }`)
      .replace('#include <map_fragment>', `{ vec3 V = normalize(vW - cameraPosition); vec2 p = vW.xz; float e = 0.012, h = onda(p); aN = normalize(vec3((h - onda(p + vec2(e, 0.0))) * 0.010 / e, 1.0, (h - onda(p + vec2(0.0, e))) * 0.010 / e));
        vec3 R = refract(V, aN, 0.75); float fundo = 0.42 / max(-R.y, 0.2); vec2 q = p + R.xz * fundo, a = q / 0.17, c = abs(fract(a) - 0.5); float k = length(q - vC.xy);
        vec3 az = mix(vec3(0.17, 0.33, 0.36), vec3(0.60, 0.62, 0.54), smoothstep(0.045, 0.030, abs(length(c) - 0.24)) * 0.55 + 0.10 * step(0.5, fract((floor(a.x) + floor(a.y)) * 0.5)));
        az *= smoothstep(0.5, 0.46, max(c.x, c.y)) * 0.35 + 0.65; az = mix(az, vec3(0.20, 0.42, 0.44), smoothstep(vC.z - 0.03, vC.z + 0.02, k));
        diffuseColor.rgb = az * exp(-vec3(0.95, 0.38, 0.36) * fundo) * (0.62 + 0.95 * clamp(caustica(q * 0.8), 0.0, 1.5)) + vec3(0.012, 0.030, 0.032);
        aF = 0.02 + 0.98 * pow(1.0 - max(dot(-V, aN), 0.0), 5.0); vec3 E = reflect(V, aN); E.y = abs(E.y) + 0.01; E = normalize(E); aCeu = corCeu(E, 0.0) + corSol * pow(max(dot(E, sol), 0.0), 500.0) * 6.0;
        float r = length(p - vC.xy); aEsp = smoothstep(0.10, 0.0, abs(r - 0.74)) * (0.30 + 0.40 * sin(atan(p.y - vC.y, p.x - vC.x) * 23.0 + sin(agora * 7.0 + r * 40.0) * 2.0)) + smoothstep(0.35, 0.9, anel(p, agora)) * 0.7; }`)
      .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, aCeu, min(aF, 0.8)); outgoingLight = mix(outgoingLight, vec3(0.92, 0.97, 0.98), clamp(aEsp, 0.0, 0.8));\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'fonte';
  // cortina que cai da taça e o esguicho do alto: riscos que descem por uma superfície de revolução
  const perfil = []; for (let i = 0; i <= 7; i++) { const t = i / 7; perfil.push(new THREE.Vector2(0.51 + 0.24 * t, 1.565 - 0.61 * t * t)); }
  const jato = []; for (let i = 0; i <= 8; i++) { const t = i / 8; jato.push(new THREE.Vector2(0.02 + 0.30 * t, 1.98 + 1.35 * t - 1.72 * t * t)); }
  const matC = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { agora: U.tempo }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float agora; varying vec2 vU; float h(float n){ return fract(sin(n * 91.7) * 4375.5); }
      void main(){ float x = vU.x * 46.0, i = floor(x), f = abs(fract(x) - 0.5) * 2.0, v = sqrt(vU.y), a = smoothstep(1.0, 0.2, f) * (0.35 + 0.65 * smoothstep(0.35, 0.75, sin((v * 5.0 - agora * (2.2 + h(i))) * 6.283 + h(i + 7.0) * 40.0) * 0.5 + 0.5)) * (0.4 + 0.6 * h(i + 3.0));
        gl_FragColor = vec4(mix(vec3(0.50, 0.72, 0.78), vec3(0.92, 0.97, 0.98), a), a * 0.55 * smoothstep(0.0, 0.06, vU.y)); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` });
  const gA = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), gC = new THREE.LatheGeometry(perfil, 40), gJ = new THREE.LatheGeometry(jato, 20);
  for (const f of lista) {
    const a = new THREE.Mesh(gA, mat); a.position.set(f.x, NIVEL_FONTE, f.z); a.scale.set(f.r - 0.2, 1, f.r - 0.2); a.receiveShadow = true; tudo.push(a);
    for (const g of [gC, gJ]) { const c = new THREE.Mesh(g, matC); c.position.set(f.x, 0, f.z); c.renderOrder = 2; tudo.push(c); }
  }
  for (const m of tudo) { m.updateMatrix(); m.matrixAutoUpdate = false; } return tudo;
}
