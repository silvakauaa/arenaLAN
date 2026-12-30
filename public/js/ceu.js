// Nuvens volumétricas: a luz atravessa uma camada de nuvem de verdade (marcha de raio), mas num panorama à parte.
// Só uma fatia do panorama é refeita por quadro; o céu mistura o panorama anterior com o novo, então o custo é baixo e constante.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const L = 896, A = 288, FATIAS = 48;
// direção <-> panorama: só a metade de cima; mais definição perto do horizonte (v = raiz da altura)
const GLSL_PANO = `vec2 panoUv(vec3 d){ return vec2(atan(d.z, d.x) * 0.15915494 + 0.5, sqrt(clamp(d.y, 0.0, 1.0))); }`;
// cor do céu numa direção, com o disco do sol (disco = 1) ou sem: usada pela abóbada, pelo mar e pelos reflexos do chão
export const GLSL_CEU = `uniform vec3 topo, meio, horizonte, chao, sol, corSol; uniform sampler2D nA, nB; uniform float nM, nOn; ${GLSL_PANO}
  vec3 corCeu(vec3 d, float disco){
    float h = d.y, s = max(dot(d, sol), 0.0);
    vec3 c = h > 0.0 ? mix(mix(horizonte, meio, smoothstep(0.0, 0.2, h)), topo, smoothstep(0.12, 0.75, h)) : mix(horizonte, chao, smoothstep(0.0, 0.3, -h));
    c = mix(c, corSol, pow(s, 6.0) * 0.3) + corSol * (smoothstep(0.9988, 0.9994, s) * 2.0 * disco + pow(s, 90.0) * 0.35);
    if (nOn > 0.5 && h > 0.0) { vec2 u = panoUv(d); vec4 n = mix(textureLod(nA, u, 0.0), textureLod(nB, u, 0.0), nM); c = c * n.a + n.rgb; }
    return c; }`;

// ceu: uniforms de GLSL_CEU, atualizados aqui a cada passo
export function criaNuvens(renderer, sol, ceu) {
  const novo = () => { const t = new THREE.WebGLRenderTarget(L, A, { type: THREE.HalfFloatType, depthBuffer: false }); t.texture.wrapS = THREE.RepeatWrapping; t.scissorTest = true; return t; };
  let antes = novo(), agora = novo(), fazendo = novo(), fatia = 0, tempo = 0;
  const mostra = () => { ceu.nA.value = antes.texture; ceu.nB.value = agora.texture; };
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false, uniforms: { sol: { value: sol.clone() }, tempo: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform vec3 sol; uniform float tempo; varying vec2 vUv;
      float h1(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float ruido(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h1(i), h1(i + vec3(1,0,0)), f.x), mix(h1(i + vec3(0,1,0)), h1(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h1(i + vec3(0,0,1)), h1(i + vec3(1,0,1)), f.x), mix(h1(i + vec3(0,1,1)), h1(i + vec3(1,1,1)), f.x), f.y), f.z); }
      const float BASE = 900.0, TOPO = 1750.0;
      float dens(vec3 p, bool fino){
        float a = clamp((p.y - BASE) / (TOPO - BASE), 0.0, 1.0);
        vec3 q = p * 0.00115 + vec3(tempo * 0.010, 0.0, tempo * 0.004);
        float n = ruido(q) * 0.56 + ruido(q * 2.03 + 7.1) * 0.27; n += (fino ? ruido(q * 4.1 + 3.7) * 0.12 + ruido(q * 9.3) * 0.06 : 0.09);
        float forma = smoothstep(0.0, 0.12, a) * (1.0 - smoothstep(0.35, 1.0, a));   // base reta, topo arredondado
        return clamp((n - 0.53 - (1.0 - forma) * 0.32) * 5.0, 0.0, 1.0);
      }
      void main(){
        float y = vUv.y * vUv.y, ang = (vUv.x - 0.5) * 6.2831853, r = sqrt(max(0.0, 1.0 - y * y)); vec3 d = vec3(cos(ang) * r, y, sin(ang) * r);
        if (y < 0.035) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
        float t0 = BASE / y, t1 = min(TOPO / y, t0 + 5200.0), passo = (t1 - t0) / 24.0, mu = dot(d, sol);
        float t = t0 + passo * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), T = 1.0; vec3 c = vec3(0.0);
        float fase = mix(0.62, 1.0, pow(max(mu, 0.0), 2.0)) + pow(max(mu, 0.0), 14.0) * 1.5;   // contorno aceso contra o sol
        for (int i = 0; i < 24; i++) {
          vec3 p = d * t; float s = dens(p, true);
          if (s > 0.01) {
            float o = 0.0; for (int k = 1; k <= 3; k++) o += dens(p + sol * float(k * k) * 52.0, false) * float(k);
            float luz = exp(-o * 0.62) * 0.8 + exp(-o * 0.14) * 0.2, alt = clamp((p.y - BASE) / (TOPO - BASE), 0.0, 1.0);
            vec3 cor = vec3(1.0, 0.86, 0.68) * luz * fase * 1.25 + mix(vec3(0.42, 0.50, 0.64), vec3(0.66, 0.76, 0.90), alt) * 0.62;
            float tr = exp(-s * passo * 0.0075); c += cor * T * (1.0 - tr); T *= tr; if (T < 0.02) break;
          }
          t += passo;
        }
        float some = smoothstep(0.035, 0.16, y);   // desmancha na bruma do horizonte
        gl_FragColor = vec4(c * some, mix(1.0, T, some));
      }`,
  });
  const quad = new FullScreenQuad(mat);
  function desenhaFatia(alvo, i) {
    const x = Math.floor(L * i / FATIAS); alvo.scissor.set(x, 0, Math.ceil(L * (i + 1) / FATIAS) - x, A);
    const v = renderer.getRenderTarget(), a = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(alvo); quad.render(renderer); renderer.setRenderTarget(v); renderer.autoClear = a;
  }
  let pronto = false;
  return {
    passo(dt) {
      tempo += dt;
      if (!pronto) { pronto = true; for (const t of [antes, agora]) for (let i = 0; i < FATIAS; i++) desenhaFatia(t, i); mostra(); }
      desenhaFatia(fazendo, fatia++);
      if (fatia === FATIAS) { fatia = 0; [antes, agora, fazendo] = [agora, fazendo, antes]; mostra(); mat.uniforms.tempo.value = tempo; }
      ceu.nM.value = fatia / FATIAS;
    },
  };
}
