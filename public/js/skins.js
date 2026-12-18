// Estampas geradas por código (uniformes e armas) e o material pintado que as usa.
// A malha diz a "zona" de cada peça: a zona 0 recebe a estampa, as outras uma cor lisa da paleta.
import * as THREE from 'three';

const TAM = 512;
const css = c => '#' + (c >>> 0).toString(16).padStart(6, '0');
// sorteio com semente: a mesma skin sai igual em todos os computadores
export function sorteio(txt) {
  let s = 2166136261; for (const ch of txt) s = Math.imul(s ^ ch.charCodeAt(0), 16777619);
  return () => { s = Math.imul(s ^ (s >>> 15), 2246822519); s = Math.imul(s ^ (s >>> 13), 3266489917); return ((s ^= s >>> 16) >>> 0) / 4294967296; };
}
// desenha repetindo nas bordas, para a textura fechar sem emenda
function emVolta(g, fn) { for (const dx of [-TAM, 0, TAM]) for (const dy of [-TAM, 0, TAM]) { g.save(); g.translate(dx, dy); fn(); g.restore(); } }

const DESENHO = {
  solido() {},
  faixas(g, c) {
    for (let i = -2; i < 3; i++) {
      const faixa = (d, w, cor) => { const x = i * TAM / 2 + d; g.strokeStyle = css(cor); g.lineWidth = w; g.beginPath(); g.moveTo(x - 20, TAM + 20); g.lineTo(x + TAM + 20, -20); g.stroke(); };
      faixa(0, 62, c[1]); faixa(52, 14, c[2] ?? c[1]);
    }
  },
  retalhos(g, c, r) {   // camuflagem de recortes angulosos
    for (let k = 0; k < 26; k++) {
      const raro = k % 5 === 4, x = r() * TAM, y = r() * TAM, R = (40 + r() * 70) * (raro ? 0.4 : 1), n = 5 + (r() * 3 | 0), a0 = r() * 6.28;
      const pts = Array.from({ length: n }, (_, i) => { const a = a0 + i / n * 6.28, q = R * (0.55 + r() * 0.6); return [x + Math.cos(a) * q * 1.4, y + Math.sin(a) * q * 0.8]; });
      g.fillStyle = css(c[raro ? 2 : k % 2 ? 1 : 0] ?? c[1]);
      emVolta(g, () => { g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.closePath(); g.fill(); });
    }
  },
  ondas(g, c) {
    const n = 4, h = TAM / n, per = Math.PI * 4 / TAM;
    const onda = (y, esp, cor, f) => {
      g.fillStyle = css(cor); g.beginPath();
      for (let x = 0; x <= TAM; x += 8) g.lineTo(x, y + Math.sin(x * per + f) * 26);
      for (let x = TAM; x >= 0; x -= 8) g.lineTo(x, y + esp * (0.7 + 0.3 * Math.sin(x * per / 2 + f)) + Math.sin(x * per + f + 0.4) * 26);
      g.fill();
    };
    for (let k = -1; k <= n; k++) { onda(k * h, h * 0.42, c[1], (k & 1) * 1.2); if (c[2] != null) onda(k * h + h * 0.62, h * 0.12, c[2], (k & 1) * 1.2); }
  },
  hexagonos(g, c) {
    const cols = 6, lin = 6, w = TAM / cols, h = TAM / lin, R = w / Math.sqrt(3);   // levemente achatado para fechar a emenda
    for (let j = -1; j <= lin; j++) for (let i = -1; i <= cols; i++) {
      const x = (i + (j & 1 ? 0.5 : 0) + 0.25) * w, y = (j + 0.5) * h;
      const s = Math.abs(Math.sin((((i + cols) % cols) * 7 + ((j + lin) % lin) * 13) * 12.9) * 43758) % 1;
      const hex = (k, cor) => { g.fillStyle = css(cor); g.beginPath(); for (let a = 0; a < 6; a++) g.lineTo(x + Math.sin(a * Math.PI / 3) * R * k, y + Math.cos(a * Math.PI / 3) * h * 0.667 * k); g.closePath(); g.fill(); };
      hex(1.03, c[1]); hex(0.85, s > 0.84 ? c[1] : s > 0.64 ? c[2] : c[0]);
    }
  },
  respingos(g, c, r) {
    for (let k = 0; k < 16; k++) {
      const x = r() * TAM, y = r() * TAM, R = 18 + r() * 34, n = 9, f = r() * 6.28;
      const gotas = Array.from({ length: 7 }, () => [r() * 6.28, R * (1.25 + r() * 0.9), 3 + r() * 8]);
      const raio = Array.from({ length: n }, () => 0.75 + r() * 0.5);
      emVolta(g, () => {
        g.fillStyle = css(c[1 + k % (c.length - 1)]); g.beginPath();
        for (let i = 0; i < 48; i++) { const j = i / 48 * n, u = j % 1, k0 = raio[j | 0], k1 = raio[((j | 0) + 1) % n], q = R * (k0 + (k1 - k0) * u * u * (3 - 2 * u)), a = i / 48 * 6.283 + f; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
        g.fill();
        for (const [a, d, s] of gotas) { g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, s, 0, 7); g.fill(); }
      });
    }
  },
  pixels(g, c, r) {
    const n = 16, s = TAM / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const v = Math.sin(i / n * 12.566 + Math.sin(j / n * 6.283) * 2) + Math.sin(j / n * 12.566 + 1) + (r() - 0.5) * 1.5;
      if (v > 1.05) { g.fillStyle = css(c[1]); g.fillRect(i * s, j * s, s + 1, s + 1); }
      else if (v < -1.25) { g.fillStyle = css(c[2]); g.fillRect(i * s, j * s, s + 1, s + 1); }
      else if (r() < 0.05) { g.fillStyle = css(c[2]); g.fillRect(i * s + s / 4, j * s + s / 4, s / 2, s / 2); }
    }
  },
  chamas(g, c) {
    const lingua = (n, alt, base, cor, f) => {
      const w = TAM / n; g.fillStyle = css(cor);
      for (let i = -1; i <= n; i++) {
        const x = (i + f) * w, a = alt * (0.7 + 0.3 * Math.abs(Math.sin((i + n) % n * 2.3 + f)));
        g.beginPath(); g.moveTo(x, base);
        g.bezierCurveTo(x + w * 0.05, base - a * 0.45, x + w * 0.62, base - a * 0.4, x + w * 0.42, base - a);
        g.bezierCurveTo(x + w * 0.95, base - a * 0.62, x + w * 1.05, base - a * 0.3, x + w, base);
        g.closePath(); g.fill();
      }
    };
    for (const base of [TAM * 1.5, TAM, TAM / 2]) { g.fillStyle = css(c[0]); g.fillRect(0, base - TAM / 2, TAM, TAM / 2); lingua(4, 215, base, c[1], 0.1); lingua(5, 120, base, c[2], 0.3); }
  },
  circuito(g, c, r) {
    const n = 16, s = TAM / n; g.lineJoin = g.lineCap = 'round';
    for (let k = 0; k < 30; k++) {
      let x = (r() * n | 0) * s, y = (r() * n | 0) * s, d = r() * 4 | 0;
      const pts = [[x, y]];
      for (let i = 0; i < 4; i++) { const L = (1 + (r() * 4 | 0)) * s; x += [L, 0, -L, 0][d]; y += [0, L, 0, -L][d]; pts.push([x, y]); d = (d + (r() < 0.5 ? 1 : 3)) % 4; }
      const ouro = k % 4 === 0;
      emVolta(g, () => {
        g.strokeStyle = css(ouro ? c[2] : c[1]); g.lineWidth = ouro ? 5 : 8; g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.stroke();
        for (const p of [pts[0], pts.at(-1)]) { g.fillStyle = css(c[2]); g.beginPath(); g.arc(p[0], p[1], 12, 0, 7); g.fill(); g.fillStyle = css(c[0]); g.beginPath(); g.arc(p[0], p[1], 5, 0, 7); g.fill(); }
      });
    }
  },
  azulejo(g, c) {
    const n = 4, s = TAM / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      g.save(); g.translate((i + 0.5) * s, (j + 0.5) * s);
      for (let q = 0; q < 4; q++) {
        g.rotate(Math.PI / 2);
        g.fillStyle = css(c[1]); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 0.26, s * 0.02, s * 0.3, s * 0.3); g.quadraticCurveTo(s * 0.02, s * 0.26, 0, 0); g.fill();
        g.fillStyle = css(c[2]); g.beginPath(); g.ellipse(s * 0.3, 0, s * 0.1, s * 0.045, 0, 0, 7); g.fill();
        g.fillStyle = css(c[1]); g.beginPath(); g.arc(s / 2, s / 2, s * 0.15, 0, 7); g.fill();
        g.fillStyle = css(c[0]); g.beginPath(); g.arc(s / 2, s / 2, s * 0.09, 0, 7); g.fill();
      }
      g.fillStyle = css(c[0]); g.beginPath(); g.arc(0, 0, s * 0.06, 0, 7); g.fill();
      g.strokeStyle = css(c[2]); g.lineWidth = 2.5; g.strokeRect(-s / 2, -s / 2, s, s);
      g.restore();
    }
  },
  raios(g, c, r) {
    g.lineJoin = 'miter'; g.miterLimit = 3;
    for (let k = 0; k < 5; k++) {
      const x0 = (k + 0.5) / 5 * TAM + (r() - 0.5) * 40, pts = [[x0, -10]], ramo = [];
      let x = x0;
      for (let y = 34; y < TAM - 30; y += 34 + r() * 22) { x += (x0 - x) * 0.3 + (r() - 0.5) * 80; pts.push([x, y]); if (r() < 0.35) ramo.push([[x, y], [x + (r() - 0.5) * 80, y + 34], [x + (r() - 0.5) * 120, y + 62]]); }
      pts.push([x0, TAM + 10]);
      emVolta(g, () => {
        const traco = (p, w, cor) => { g.strokeStyle = css(cor); g.lineWidth = w; g.beginPath(); p.forEach(q => g.lineTo(...q)); g.stroke(); };
        traco(pts, k % 2 ? 10 : 16, c[1]); for (const b of ramo) traco(b, 6, c[1]);
        traco(pts, k % 2 ? 3 : 6, c[2]);
      });
    }
  },
};
const cache = new Map();
export function estampa(def) {
  const cols = def.cols?.length ? def.cols : [def.main ?? def.color ?? 0xffffff];
  const k = def.pat + cols.join();
  if (cache.has(k)) return cache.get(k);
  const cv = document.createElement('canvas'); cv.width = cv.height = cols.length < 2 ? 4 : TAM;
  const g = cv.getContext('2d');
  g.fillStyle = css(cols[0]); g.fillRect(0, 0, TAM, TAM);
  if (cols.length > 1) (DESENHO[def.pat] || DESENHO.solido)(g, cols, sorteio(k));
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  cache.set(k, t);
  return t;
}

// ---------- Material pintado
export const TEMPO = { value: 0 };
const V4 = (c, e = 0) => { const k = new THREE.Color(c); return new THREE.Vector4(k.r, k.g, k.b, e); };
const ANIMA = { chamas: 1, raios: 2, circuito: 3 };
// def: estampa da zona 0 ({ pat, cols, brilho, metal, anim }); paleta: [[cor, aspereza, metal, emissivo], ...] das zonas 1 em diante
export function matPintado(def, paleta, { aro = 0, aroForca = 0, aspereza = 0.55 } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: estampa(def), roughness: aspereza });
  const metal = +def.metal || 0;
  const pal = [V4(0xffffff)], ma = [new THREE.Vector2(metal ? 0.26 : aspereza, metal ? 0.85 : 0.02)];
  for (const [c, r = 0.6, mt = 0, e = 0] of paleta) { pal.push(V4(c, e)); ma.push(new THREE.Vector2(r, mt)); }
  while (pal.length < 8) { pal.push(V4(0xff00ff)); ma.push(new THREE.Vector2(0.6, 0)); }
  const u = m.userData.u = {
    pal: { value: pal }, ma: { value: ma }, tempo: TEMPO, brilho: { value: def.brilho || 0 }, anima: { value: def.anim ? ANIMA[def.pat] || 3 : 0 },
    base: { value: new THREE.Color(def.cols?.[0] ?? def.color ?? def.main ?? 0xffffff) },
    aro: { value: new THREE.Color(aro) }, aroForca: { value: aroForca }, clarao: { value: 0 },
  };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float zona; varying float vZona;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvZona = zona;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vZona; uniform vec4 pal[8]; uniform vec2 ma[8]; uniform float tempo, brilho, anima, aroForca, clarao; uniform vec3 base, aro;
      vec3 luzPropria = vec3(0.0);`)
      .replace('#include <map_fragment>', `
      int zi = int(vZona + 0.5); vec4 pz = pal[zi];
      vec2 uvE = vMapUv;
      if (anima > 0.5 && anima < 1.5) { uvE.y -= tempo * 0.22; uvE.x += sin(vMapUv.y * 9.0 + tempo * 2.0) * 0.025; }
      vec3 tE = texture2D(map, uvE).rgb;
      if (zi == 0) {
        diffuseColor.rgb = tE;
        if (brilho > 0.0) {
          float k = smoothstep(0.05, 0.3, distance(tE, base)), pulso = 1.0;
          if (anima > 2.5) pulso = 0.45 + 0.75 * pow(0.5 + 0.5 * sin((vMapUv.x + vMapUv.y) * 5.0 - tempo * 3.5), 3.0);
          else if (anima > 1.5) pulso = 0.55 + 0.9 * step(0.82, fract(sin(floor(tempo * 9.0) + floor(vMapUv.x * 6.0) * 7.3) * 437.5));
          luzPropria = tE * k * brilho * pulso * 1.15;
        }
      } else { diffuseColor.rgb = pz.rgb; luzPropria = pz.rgb * pz.a; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = ma[zi].x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = ma[zi].y;')
      .replace('#include <opaque_fragment>', `
      outgoingLight += luzPropria;
      if (aroForca > 0.0) { float fr = 1.0 - saturate(dot(normal, normalize(vViewPosition))); outgoingLight = mix(outgoingLight, aro * 1.15, saturate(pow(fr, 2.2) * aroForca)); }
      outgoingLight = mix(outgoingLight, vec3(1.3, 1.25, 1.17), clarao);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'pintado';
  return m;
}
// Contorno por casco invertido: largura quase constante na tela; respeita a profundidade (não atravessa paredes).
const contornos = new Map();
export function matContorno(cor) {
  if (contornos.has(cor)) return contornos.get(cor);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, fog: false, toneMapped: false, uniforms: { cor: { value: new THREE.Color(cor) } },
    vertexShader: `attribute vec3 suave;
      #include <common>
      #include <skinning_pars_vertex>
      void main(){
        #include <skinbase_vertex>
        vec3 transformed = position; vec3 objectNormal = suave;
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
        mv.xyz += normalize(normalMatrix * objectNormal) * clamp(-mv.z * 0.0019, 0.006, 0.07);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 cor; void main(){ gl_FragColor = vec4(cor, 1.0);
      #include <colorspace_fragment>
    }`,
  });
  contornos.set(cor, m);
  return m;
}
