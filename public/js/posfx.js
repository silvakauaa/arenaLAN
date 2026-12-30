// Pós-processamento próprio, feito para caber em vídeo integrado: tudo que dá é calculado em meia resolução ou menos.
// Ordem: cenário (cor + profundidade) → oclusão ambiental → raios de sol → reflexos do chão → vapor → [junta tudo + borrão de movimento]
// → arma → brilho e risco anamórfico → lente e cor.
// A arma em 1ª pessoa entra depois do borrão, então continua nítida quando a câmera gira.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { GLSL_CEU } from './ceu.js';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const RUIDO = 'float ruido(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }';
const T = v => ({ value: v });
const passe = (uniforms, fragmentShader, extra = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
const NIVEIS = 5;
const alvo = (o = {}) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, ...o });

export function criaPos({ renderer, scene, camera, vmScene, vmCamera, sol, ceu, sombra, amostras = 4, toques = 9 }) {
  // cor sem alfa em 32 bits por ponto (R11G11B10): metade da memória do meio-float
  const HDR = { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type, samples: amostras, depthBuffer: true };
  const cena = alvo(HDR), junto = alvo({ ...HDR, samples: 2 });
  cena.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
  const ao = alvo({ format: THREE.RGFormat }), aoLiso = alvo({ format: THREE.RGFormat }), raios = alvo(), raiosLiso = alvo(), refl = alvo(), vapor = alvo(), vaporLiso = alvo(), risco = [alvo(), alvo()];
  const nivel = Array.from({ length: NIVEIS }, () => alvo());

  const matAO = passe({ prof: T(cena.depthTexture), proj: T(new THREE.Vector4()), px: T(new THREE.Vector2()), pn: T(new THREE.Vector2()) }, `
    uniform sampler2D prof; uniform vec4 proj; uniform vec2 px, pn; varying vec2 vUv; ${RUIDO}
    float z(vec2 u){ return pn.x * pn.y / (pn.y - textureLod(prof, u, 0.0).r * (pn.y - pn.x)); }
    vec3 P(vec2 u){ float d = z(u); return vec3((u * 2.0 - 1.0) * proj.xy * d, -d); }
    void main(){
      vec3 p = P(vUv); float d = -p.z;
      if (d > 70.0) { gl_FragColor = vec4(1.0, d, 0.0, 1.0); return; }
      vec3 e = P(vUv - vec2(px.x, 0.0)), r = P(vUv + vec2(px.x, 0.0)), b = P(vUv - vec2(0.0, px.y)), c = P(vUv + vec2(0.0, px.y));
      vec3 dx = abs(e.z - p.z) < abs(r.z - p.z) ? p - e : r - p, dy = abs(b.z - p.z) < abs(c.z - p.z) ? p - b : c - p;
      vec3 n = normalize(cross(dx, dy));
      const float R = 0.5; float raio = min(R / d, 0.35), giro = ruido(gl_FragCoord.xy) * 6.2832, soma = 0.0;
      for (int i = 0; i < ${toques}; i++) {
        float a = (float(i) + 0.5) / float(${toques}), g = a * 6.2832 * 4.0 + giro;
        vec3 v = P(vUv + vec2(cos(g), sin(g)) * a * raio * 0.5 / proj.xy) - p;
        float vv = dot(v, v), f = max(R * R - vv, 0.0);
        soma += f * f * f * max((dot(v, n) - 0.012 - d * 0.0015) / (0.01 + vv), 0.0);
      }
      float q = max(0.0, 1.0 - soma * 5.0 * 0.42 / (pow(R, 6.0) * float(${toques})));
      gl_FragColor = vec4(mix(q, 1.0, smoothstep(35.0, 70.0, d)), d, 0.0, 1.0);
    }`);
  // média 4x4 que respeita as bordas: some com o granulado sem vazar sombra de um objeto para outro
  const matLiso = passe({ t: T(ao.texture), px: T(new THREE.Vector2()) }, `
    uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
    void main(){ vec2 c = texture2D(t, vUv).rg; float s = 0.0, w = 0.0;
      for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec2 q = texture2D(t, vUv + (vec2(x, y) - 1.5) * px).rg; float k = max(0.001, 1.0 - abs(q.g - c.g) / (0.05 + c.g * 0.03)); s += q.r * k; w += k; }
      gl_FragColor = vec4(s / w, c.g, 0.0, 1.0); }`);
  const matRaios = passe({ cor: T(cena.texture), prof: T(cena.depthTexture), centro: T(new THREE.Vector2()), prop: T(1) }, `
    uniform sampler2D cor, prof; uniform vec2 centro; uniform float prop; varying vec2 vUv; ${RUIDO}
    void main(){ vec2 passo = (centro - vUv) / 22.0 * 0.9, u = vUv + passo * ruido(gl_FragCoord.xy); float s = 0.0, k = 1.0, w = 0.0;
      for (int i = 0; i < 22; i++) {
        vec2 v = clamp(u, 0.0, 1.0); float ceu = step(0.99999, textureLod(prof, v, 0.0).r), l = length((v - centro) * vec2(prop, 1.0));
        s += ceu * k * smoothstep(0.55, 0.0, l); w += k; k *= 0.955; u += passo; }
      gl_FragColor = vec4(vec3(1.0, 0.80, 0.52) * s / w, 1.0); }`);
  const matMacio = passe({ t: T(raios.texture), px: T(new THREE.Vector2()) }, `
    uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
    void main(){ vec4 s = vec4(0.0); for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) s += texture2D(t, vUv + (vec2(x, y) * 1.5 - 2.25) * px); gl_FragColor = s / 16.0; }`);
  const MUNDO = 'vec3 mundo(vec2 u, float d){ vec4 h = invVP * vec4(vec3(u, d) * 2.0 - 1.0, 1.0); return h.xyz / h.w; }';
  const BOLHA = `float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float r3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
  // reflexo por traçado de raio na tela: só no chão (altura zero), mais forte nas poças. O raio que sai da tela reflete o céu
  const matRefl = passe({ ...ceu, cor: T(cena.texture), prof: T(cena.depthTexture), invVP: T(new THREE.Matrix4()), VP: T(new THREE.Matrix4()), olho: T(new THREE.Vector3()), pn: T(new THREE.Vector2()), tempo: T(0), px: T(new THREE.Vector2()) }, `
    ${GLSL_CEU} uniform sampler2D cor, prof; uniform mat4 invVP, VP; uniform vec3 olho; uniform vec2 pn, px; uniform float tempo; varying vec2 vUv; ${RUIDO} ${MUNDO} ${BOLHA}
    float lin(vec2 u){ return pn.x * pn.y / (pn.y - textureLod(prof, u, 0.0).r * (pn.y - pn.x)); }
    void main(){
      gl_FragColor = vec4(0.0); float d = textureLod(prof, vUv, 0.0).r; if (d > 0.99999) return;
      vec3 p = mundo(vUv, d); float dist = distance(p, olho); if (abs(p.y) > 0.03 || dist > 55.0) return;
      if (abs(mundo(vUv + vec2(px.x, 0.0), textureLod(prof, vUv + vec2(px.x, 0.0), 0.0).r).y) > 0.05 || abs(mundo(vUv + vec2(0.0, px.y), textureLod(prof, vUv + vec2(0.0, px.y), 0.0).r).y) > 0.05) return;
      vec3 V = (p - olho) / dist; float c = -V.y; if (c < 0.01) return;
      float m = r3(vec3(p.xz * 0.33, 1.7)) * 0.6 + r3(vec3(p.xz * 0.9, 4.2)) * 0.28 + r3(vec3(p.xz * 3.7, 9.1)) * 0.12, poca = smoothstep(0.585, 0.625, m), umido = smoothstep(0.46, 0.60, m);
      float w = poca * (0.16 + 0.80 * pow(1.0 - c, 3.0)) + umido * (1.0 - poca) * 0.30 * pow(1.0 - c, 4.0); if (w < 0.01) return;
      vec2 o = (vec2(r3(vec3(p.xz * 5.0, tempo * 0.7)), r3(vec3(p.zx * 5.0, tempo * 0.7 + 9.0))) - 0.5) * 0.035;
      vec3 R = normalize(reflect(V, normalize(vec3(o.x, 1.0, o.y)))); R.y = max(R.y, 0.01);
      float s = 0.0, passo = 0.10, j = ruido(gl_FragCoord.xy); bool bate = false; vec2 u = vUv;
      for (int i = 0; i < 24; i++) {
        float ant = s; s += passo * (i == 0 ? 0.5 + j : 1.0); vec4 h = VP * vec4(p + R * s, 1.0); if (h.w < 0.05) break; u = h.xy / h.w * 0.5 + 0.5;
        if (u.x < 0.0 || u.x > 1.0 || u.y > 1.0 || u.y < 0.0) break;
        float z = lin(u), dz = h.w - z;
        if (dz > 0.0 && dz < passo * 1.6 + 0.25) { float a = ant, b = s; for (int k = 0; k < 5; k++) { float q = (a + b) * 0.5; h = VP * vec4(p + R * q, 1.0); u = h.xy / h.w * 0.5 + 0.5; if (h.w > lin(u)) b = q; else a = q; } bate = true; break; }
        passo *= 1.24;
      }
      vec3 longe = corCeu(R, 0.0); vec3 rc = longe;
      if (bate) { vec2 e = smoothstep(vec2(0.0), vec2(0.08), u) * smoothstep(vec2(0.0), vec2(0.08), 1.0 - u); rc = mix(longe, textureLod(cor, u, 0.0).rgb, e.x * e.y); }
      w *= smoothstep(55.0, 35.0, dist); gl_FragColor = vec4(min(rc, vec3(6.0)) * w, w);
    }`);
  // vapor: névoa rala perto do chão, iluminada só onde o mapa de sombra diz que o sol chega (daí os feixes entre os prédios)
  const matVapor = passe({ prof: T(cena.depthTexture), invVP: T(new THREE.Matrix4()), olho: T(new THREE.Vector3()), sol: T(sol), tempo: T(0), mapa: T(null), matriz: T(new THREE.Matrix4()) }, `
    #include <packing>
    uniform sampler2D prof, mapa; uniform mat4 invVP, matriz; uniform vec3 olho, sol; uniform float tempo; varying vec2 vUv; ${RUIDO} ${MUNDO} ${BOLHA}
    void main(){
      vec3 v = mundo(vUv, min(textureLod(prof, vUv, 0.0).r, 0.99995)) - olho; float L = length(v); v /= L; L = min(L, 46.0);
      float mu = dot(v, sol), fase = 0.30 + 1.5 * pow(max(mu, 0.0), 6.0) + 0.35 * max(mu, 0.0), Tr = 1.0, j = ruido(gl_FragCoord.xy), a0 = 0.0; vec3 s = vec3(0.0);
      for (int i = 0; i < 16; i++) {
        float f = (float(i) + 1.0) / 16.0, a1 = f * f * L, dl = a1 - a0; vec3 q = olho + v * (a0 + dl * j); a0 = a1;
        float n = r3(q * vec3(0.32, 0.55, 0.32) + vec3(tempo * 0.16, -tempo * 0.09, tempo * 0.07)), de = exp(-max(q.y, 0.0) * 0.30) * (0.25 + 1.5 * smoothstep(0.35, 0.8, n)) * 0.0095;
        vec3 l = (matriz * vec4(q, 1.0)).xyz; float luz = 1.0;
        if (l.x > 0.0 && l.x < 1.0 && l.y > 0.0 && l.y < 1.0) luz = step(l.z - 0.002, unpackRGBAToDepth(textureLod(mapa, l.xy, 0.0)));
        float t = exp(-de * dl); s += Tr * (1.0 - t) * (vec3(1.0, 0.80, 0.54) * fase * luz * 1.9 + vec3(0.62, 0.70, 0.82) * 0.22); Tr *= t;
      }
      gl_FragColor = vec4(s, Tr);
    }`);
  // risco anamórfico: só o que é muito claro, espalhado na horizontal em três passadas cada vez mais largas
  const matRisco = passe({ t: T(null), passoX: T(0), corte: T(0) }, `
    uniform sampler2D t; uniform float passoX, corte; varying vec2 vUv;
    void main(){ vec3 s = vec3(0.0); float w = 0.0; for (int i = -5; i <= 5; i++) { float k = exp(-abs(float(i)) * 0.32); vec3 c = min(textureLod(t, vUv + vec2(float(i) * passoX, 0.0), 0.0).rgb, vec3(12.0)); if (corte > 0.0) { float l = max(c.r, max(c.g, c.b)); c *= max(l - corte, 0.0) / max(l, 1e-4); } s += c * k; w += k; } gl_FragColor = vec4(s / w, 1.0); }`);
  const matJunta = passe({ cor: T(cena.texture), prof: T(cena.depthTexture), ao: T(aoLiso.texture), raios: T(raiosLiso.texture), refl: T(refl.texture), vapor: T(vaporLiso.texture), usaRefl: T(0), usaVapor: T(0), usaAO: T(1), forcaRaios: T(0), volta: T(new THREE.Matrix4()), borrao: T(0) }, `
    uniform sampler2D cor, prof, ao, raios, refl, vapor; uniform float usaAO, usaRefl, usaVapor, forcaRaios, borrao; uniform mat4 volta; varying vec2 vUv; ${RUIDO}
    void main(){
      vec3 c;
      if (borrao > 0.0) {   // de onde este ponto veio no quadro anterior
        vec4 h = volta * vec4(vec3(vUv, texture2D(prof, vUv).r) * 2.0 - 1.0, 1.0);
        vec2 v = (vUv - (h.xy / h.w * 0.5 + 0.5)) * borrao; float L = length(v); v *= min(1.0, 0.045 / max(L, 1e-5));
        if (L > 0.0012) { float j = ruido(gl_FragCoord.xy) - 0.5; c = vec3(0.0); for (int i = 0; i < 8; i++) c += textureLod(cor, vUv + v * ((float(i) + 0.5 + j) / 8.0 - 0.5), 0.0).rgb; c /= 8.0; }
        else c = texture2D(cor, vUv).rgb;
      } else c = texture2D(cor, vUv).rgb;
      if (usaAO > 0.5) { float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c *= mix(mix(vec3(0.30, 0.28, 0.38), vec3(1.0), texture2D(ao, vUv).r), vec3(1.0), smoothstep(1.0, 2.5, l)); }
      if (usaRefl > 0.5) { vec4 r = texture2D(refl, vUv); c = c * (1.0 - r.a) * (1.0 - 0.25 * r.a) + r.rgb; }
      if (usaVapor > 0.5) { vec4 v = texture2D(vapor, vUv); c = c * v.a + v.rgb; }
      c += texture2D(raios, vUv).rgb * forcaRaios;
      gl_FragColor = vec4(c, 1.0);
    }`);
  const matDesce = passe({ t: T(null), px: T(new THREE.Vector2()), corte: T(0) }, `
    uniform sampler2D t; uniform vec2 px; uniform float corte; varying vec2 vUv;
    vec3 pega(vec2 o){ vec3 c = min(texture2D(t, vUv + o * px).rgb, vec3(24.0)); if (corte <= 0.0) return c;
      float l = max(c.r, max(c.g, c.b)), s = clamp(l - corte + 0.25, 0.0, 0.5); s = s * s * 2.0; return c * max(s, l - corte) / max(l, 1e-4); }
    void main(){ vec3 a = pega(vec2(-1.0)), b = pega(vec2(1.0, -1.0)), c = pega(vec2(-1.0, 1.0)), d = pega(vec2(1.0));
      if (corte > 0.0) { vec4 w = 1.0 / (1.0 + vec4(max(a.r, max(a.g, a.b)), max(b.r, max(b.g, b.b)), max(c.r, max(c.g, c.b)), max(d.r, max(d.g, d.b)))); gl_FragColor = vec4((a * w.x + b * w.y + c * w.z + d * w.w) / dot(w, vec4(1.0)), 1.0); }
      else gl_FragColor = vec4((a + b + c + d) * 0.25, 1.0); }`);
  const matSobe = passe({ t: T(null), px: T(new THREE.Vector2()) }, `
    uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
    void main(){ vec3 c = texture2D(t, vUv).rgb * 4.0;
      c += (texture2D(t, vUv + vec2(px.x, 0.0)).rgb + texture2D(t, vUv - vec2(px.x, 0.0)).rgb + texture2D(t, vUv + vec2(0.0, px.y)).rgb + texture2D(t, vUv - vec2(0.0, px.y)).rgb) * 2.0;
      c += texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + vec2(px.x, -px.y)).rgb + texture2D(t, vUv + vec2(-px.x, px.y)).rgb;
      gl_FragColor = vec4(c / 16.0, 1.0); }`, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
  // último passe: usa o tone mapping do renderer, então os filtros de imagem (filtro.js) continuam valendo
  const matFim = passe({ cor: T(junto.texture), brilho: T(nivel[0].texture), risco: T(risco[1].texture), usaRisco: T(0), forca: T(0), lente: T(0), semente: T(0) }, `
    uniform sampler2D cor, brilho, risco; uniform float usaRisco, forca, lente, semente; varying vec2 vUv; ${RUIDO}
    void main(){
      vec2 m = vUv - 0.5; vec3 c = texture2D(cor, vUv).rgb;
      if (lente > 0.0) { vec2 o = m * dot(m, m) * lente; c.r = texture2D(cor, vUv - o).r; c.b = texture2D(cor, vUv + o).b; }
      if (forca > 0.0) c += texture2D(brilho, vUv).rgb * forca;
      if (usaRisco > 0.0) c += texture2D(risco, vUv).rgb * vec3(0.35, 0.60, 1.0) * usaRisco;
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      if (lente > 0.0) gl_FragColor.rgb += (ruido(gl_FragCoord.xy + semente) - 0.5) * 0.022;
    }`, { toneMapped: true });

  const quad = new FullScreenQuad(), tam = new THREE.Vector2(), cor0 = new THREE.Color();
  const desenha = (mat, destino) => { quad.material = mat; renderer.setRenderTarget(destino); quad.render(renderer); };
  const vp = new THREE.Matrix4(), vpAntes = new THREE.Matrix4(), posAntes = new THREE.Vector3(1e9), dir = new THREE.Vector3(), dirAntes = new THREE.Vector3(), sp = new THREE.Vector3();
  const inv = new THREE.Matrix4(), olho = new THREE.Vector3();
  let temAntes = false, fovAntes = 0;

  function mede() {
    renderer.getDrawingBufferSize(tam);
    const w = Math.max(2, tam.x), h = Math.max(2, tam.y), p = k => [Math.max(1, Math.ceil(w / k)), Math.max(1, Math.ceil(h / k))];
    if (cena.width === w && cena.height === h) return;
    cena.setSize(w, h); junto.setSize(w, h); ao.setSize(...p(2)); aoLiso.setSize(...p(2)); raios.setSize(...p(4)); raiosLiso.setSize(...p(4)); refl.setSize(...p(2)); vapor.setSize(...p(4)); vaporLiso.setSize(...p(4)); for (const x of risco) x.setSize(Math.ceil(w / 8), Math.ceil(h / 4)); matRefl.uniforms.px.value.set(1.5 / w, 1.5 / h); matMacio.uniforms.px.value.set(1 / raios.width, 1 / raios.height);
    nivel.forEach((n, i) => n.setSize(...p(2 ** (i + 1))));
    matAO.uniforms.px.value.set(1 / w, 1 / h); matLiso.uniforms.px.value.set(1 / ao.width, 1 / ao.height);
  }

  return {
    material: matFim,
    esquece() { temAntes = false; },   // corte de câmera: o próximo quadro não borra
    render(dt, on, dano = 0) {
      mede();
      const fundo = renderer.getClearColor(cor0).clone(), alfa = renderer.getClearAlpha();
      renderer.autoClear = true; renderer.setRenderTarget(cena); renderer.render(scene, camera);
      renderer.autoClear = false;
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      camera.getWorldDirection(dir);

      const U = matJunta.uniforms;
      U.usaAO.value = on.ao ? 1 : 0;
      if (on.ao) {
        matAO.uniforms.proj.value.set(camera.projectionMatrixInverse.elements[0], camera.projectionMatrixInverse.elements[5], 0, 0);
        matAO.uniforms.pn.value.set(camera.near, camera.far);
        desenha(matAO, ao); desenha(matLiso, aoLiso);
      }
      U.forcaRaios.value = 0;
      if (on.raios) {
        const frente = dir.dot(sol);
        if (frente > 0.25) {
          sp.copy(camera.position).setFromMatrixPosition(camera.matrixWorld).addScaledVector(sol, 500).project(camera);
          matRaios.uniforms.centro.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5); matRaios.uniforms.prop.value = camera.aspect;
          U.forcaRaios.value = 0.55 * THREE.MathUtils.smoothstep(frente, 0.25, 0.7);
          desenha(matRaios, raios); matMacio.uniforms.t.value = raios.texture; desenha(matMacio, raiosLiso);
        }
      }
      U.usaRefl.value = on.reflexo ? 1 : 0;
      const luz = on.vapor ? sombra() : null; U.usaVapor.value = luz ? 1 : 0;
      if (on.reflexo || luz) { inv.copy(vp).invert(); olho.setFromMatrixPosition(camera.matrixWorld); }
      const seg = performance.now() / 1000 % 1000;
      if (on.reflexo) { const u = matRefl.uniforms; u.invVP.value.copy(inv); u.VP.value.copy(vp); u.olho.value.copy(olho); u.pn.value.set(camera.near, camera.far); u.tempo.value = seg; desenha(matRefl, refl); }
      if (luz) { const u = matVapor.uniforms; u.invVP.value.copy(inv); u.olho.value.copy(olho); u.tempo.value = seg; u.mapa.value = luz.mapa; u.matriz.value.copy(luz.matriz); desenha(matVapor, vapor); matMacio.uniforms.t.value = vapor.texture; desenha(matMacio, vaporLiso); }
      // borrão: compara a câmera de agora com a do quadro anterior. Salto grande (renascer, killcam) não borra
      const salto = !temAntes || posAntes.distanceTo(sp.setFromMatrixPosition(camera.matrixWorld)) > 2 || dirAntes.dot(dir) < 0.6 || Math.abs(fovAntes - camera.fov) > 12;
      U.borrao.value = on.borrao && !salto && dt > 0 ? Math.min(1.2, 0.5 / 60 / dt) : 0;
      if (U.borrao.value) U.volta.value.copy(vp).invert().premultiply(vpAntes);
      vpAntes.copy(vp); posAntes.setFromMatrixPosition(camera.matrixWorld); dirAntes.copy(dir); fovAntes = camera.fov; temAntes = true;

      renderer.setRenderTarget(junto); renderer.clear(true, true, false);
      desenha(matJunta, junto);
      renderer.render(vmScene, vmCamera);

      matFim.uniforms.forca.value = 0; matFim.uniforms.usaRisco.value = on.brilho && on.anam ? 0.55 : 0;
      if (on.brilho) {
        let de = junto;
        for (const n of nivel) { matDesce.uniforms.t.value = de.texture; matDesce.uniforms.px.value.set(0.5 / de.width, 0.5 / de.height); matDesce.uniforms.corte.value = de === junto ? 1.0 : 0; desenha(matDesce, n); de = n; }
        if (on.anam) { const x = matRisco.uniforms, W = risco[0].width; let f = nivel[1]; for (const [k, larg] of [[1, 1.2], [0, 5], [1, 16]]) { x.t.value = f.texture; x.passoX.value = larg / W; x.corte.value = f === nivel[1] ? 1.1 : 0; desenha(matRisco, risco[k]); f = risco[k]; } }
        for (let i = NIVEIS - 1; i > 0; i--) { const n = nivel[i]; matSobe.uniforms.t.value = n.texture; matSobe.uniforms.px.value.set(1 / n.width, 1 / n.height); desenha(matSobe, nivel[i - 1]); }
        matFim.uniforms.forca.value = 0.32;
      }
      matFim.uniforms.lente.value = on.lente ? 0.0035 + dano * 0.03 : 0;
      matFim.uniforms.semente.value = (performance.now() * 0.06 | 0) % 64 * 5.588;
      desenha(matFim, null);
      renderer.setClearColor(fundo, alfa); renderer.autoClear = true;
    },
    dispose() { for (const a of [cena, junto, ao, aoLiso, raios, raiosLiso, refl, vapor, vaporLiso, ...risco, ...nivel]) a.dispose(); cena.depthTexture.dispose(); for (const m of [matAO, matLiso, matRaios, matMacio, matRefl, matVapor, matRisco, matJunta, matDesce, matSobe, matFim]) m.dispose(); quad.dispose(); },
  };
}
