// Soldado low-poly gerado por código: capacete, balaclava, colete com bolsos, joelheiras, botas e luvas.
// Cada peça fica 100% presa a um osso do rig, e tudo vira UMA malha com cor por vértice (1 draw call por soldado).
// Coordenadas: pose de repouso do rig em metros (T-pose, frente = +Z, esquerda do soldado = +X). Altura total: 1,86 m.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

class Builder {
  constructor(boneIndex, palette) { this.bi = boneIndex; this.pal = palette; this.pos = []; this.col = []; this.idx = []; }
  tri(a, b, c, bone, zone) {
    const p = this.pal[zone], i = this.bi[bone];
    // camuflagem facetada: o tom de cada face depende da posição dela
    let color = p;
    if (Array.isArray(p)) {
      const q = 11, h = hash(Math.round((a.x + b.x + c.x) / 3 * q), Math.round((a.y + b.y + c.y) / 3 * q), Math.round((a.z + b.z + c.z) / 3 * q));
      color = p[h < 0.5 ? 0 : h < 0.78 ? 1 : 2];
    }
    for (const v of [a, b, c]) { this.pos.push(v.x, v.y, v.z); this.col.push(color.r, color.g, color.b); this.idx.push(i); }
  }
  quad(a, b, c, d, bone, zone) { this.tri(a, b, c, bone, zone); this.tri(a, c, d, bone, zone); }
  // tubo por anéis: rings = [[centro, raioLado, raioFrente], ...]; o eixo sai do primeiro para o último anel
  tube(bone, zone, rings, sides = 7, caps = 3) {
    const axis = rings[rings.length - 1][0].clone().sub(rings[0][0]).normalize();
    const u = Math.abs(axis.y) > 0.7 ? V(1, 0, 0) : V(0, 1, 0);   // "lado" em pernas/tronco, "cima" em braços
    const w = new THREE.Vector3().crossVectors(u, axis).normalize(), side = new THREE.Vector3().crossVectors(axis, w).normalize();
    const pts = rings.map(([c, r1, r2 = r1]) => Array.from({ length: sides }, (_, i) => {
      const a = (i + 0.5) / sides * Math.PI * 2;
      return c.clone().addScaledVector(side, Math.cos(a) * r1).addScaledVector(w, Math.sin(a) * r2);
    }));
    for (let k = 0; k < pts.length - 1; k++) for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      this.quad(pts[k][i], pts[k + 1][i], pts[k + 1][j], pts[k][j], bone, zone);
    }
    const first = pts[0], last = pts[pts.length - 1];
    for (let i = 1; i < sides - 1; i++) {
      if (caps & 1) this.tri(first[0], first[i], first[i + 1], bone, zone);
      if (caps & 2) this.tri(last[0], last[i + 1], last[i], bone, zone);
    }
  }
  // caixa com topo afunilado (tx, tz) e rotação em X
  box(bone, zone, c, s, { tx = 1, tz = 1, rx = 0, rz = 0 } = {}) {
    const e = new THREE.Euler(rx, 0, rz), P = (x, y, z) => V(x * s[0] / 2 * (y > 0 ? tx : 1), y * s[1] / 2, z * s[2] / 2 * (y > 0 ? tz : 1)).applyEuler(e).add(V(...c));
    const p = [P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), P(-1, -1, -1), P(1, -1, -1), P(1, 1, -1), P(-1, 1, -1)];
    for (const [a, b, d, f] of [[0, 1, 2, 3], [5, 4, 7, 6], [1, 5, 6, 2], [4, 0, 3, 7], [3, 2, 6, 7], [4, 5, 1, 0]]) this.quad(p[a], p[b], p[d], p[f], bone, zone);
  }
  geometry() {
    const g = new THREE.BufferGeometry(), n = this.idx.length;
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { si[i * 4] = this.idx[i]; sw[i * 4] = 1; }
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    g.computeVertexNormals();
    return g;
  }
}

// look: { main, joints, accent } em hexadecimal
function palette(look) {
  const C = h => new THREE.Color(h), mix = (a, b, k) => C(a).lerp(C(b), k);
  const { main, joints, accent } = look;
  return {
    U: [C(main), mix(main, 0x1c1f18, 0.28), mix(main, 0xe8dfc2, 0.22)],   // uniforme camuflado
    H: [mix(main, 0x1c1f18, 0.12), mix(main, 0x1c1f18, 0.3), mix(main, 0xe8dfc2, 0.12)],   // capacete
    V: mix(joints, accent, 0.5),                 // colete: leva a cor do jogador/time
    J: mix(joints, 0x8b7d5e, 0.25),              // bolsos, joelheiras, mochila
    A: C(accent), B: C(0x4a3a2b), K: C(0x2f3338), G: mix(joints, 0x8d7f61, 0.55), S: C(0xd9a582), E: C(0x1a1512), L: C(0x9fd4e6),
  };
}

function arm(b, B, s, fingers) {
  const S = s > 0 ? '_l' : '_r', y = 1.441, z = -0.067, P = (x, dy = 0, dz = 0) => V(x * s, y + dy, z + dz);
  b.tube('upperarm' + S, 'U', [[P(0.15), 0.066, 0.07], [P(0.22), 0.078, 0.078], [P(0.46), 0.056, 0.058]], 7);
  b.tube('upperarm' + S, 'V', [[P(0.17, 0.012), 0.084, 0.086], [P(0.27, 0.008), 0.08, 0.08]], 7);          // ombreira
  b.tube('upperarm' + S, 'A', [[P(0.315), 0.0735, 0.0735], [P(0.36), 0.07, 0.07]], 7);                       // braçadeira
  b.tube('lowerarm' + S, 'U', [[P(0.445), 0.057, 0.058], [P(0.53), 0.058, 0.057], [P(0.69), 0.042, 0.042]], 7);
  b.box('lowerarm' + S, 'J', [0.47 * s, y, z - 0.058], [0.11, 0.095, 0.035]);                                // cotoveleira
  b.tube('lowerarm' + S, 'K', [[P(0.665), 0.047, 0.046], [P(0.705), 0.046, 0.045]], 7);                      // punho da luva
  b.tube('hand' + S, 'G', [[P(0.7), 0.036, 0.042], [P(0.76), 0.034, 0.054], [P(0.87), 0.029, 0.057]], 7);
  b.box('hand' + S, 'K', [0.825 * s, y + 0.024, z], [0.05, 0.016, 0.092], { tx: 0.8, tz: 0.9 });             // proteção dos dedos
  for (const f of ['index', 'middle', 'ring', 'pinky', 'thumb']) {
    const J = [1, 2, 3].map(i => B[`${f}_0${i}${S}`]); J.push(B[`${f}_04_leaf${S}`] || J[2].clone().add(J[2].clone().sub(J[1])));
    const r = (f === 'thumb' ? 0.0165 : f === 'pinky' ? 0.0125 : 0.0145) * (fingers > 4 ? 1.25 : 1);
    for (let i = 0; i < 3; i++) b.tube(`${f}_0${i + 1}${S}`, i === 2 && f !== 'thumb' ? 'K' : 'G', [[J[i], r * (1 - i * 0.07)], [J[i + 1], r * (0.95 - i * 0.07)]], fingers);
  }
}
function leg(b, s) {
  const S = s > 0 ? '_l' : '_r', x = 0.092 * s;
  b.tube('thigh' + S, 'U', [[V(x * 1.05, 0.95, -0.005), 0.098, 0.11], [V(x * 1.08, 0.8, 0), 0.094, 0.1], [V(x, 0.53, 0), 0.07, 0.077]].reverse(), 7);
  b.box('thigh' + S, 'U', [0.19 * s, 0.73, 0], [0.045, 0.15, 0.13], { tx: 0.8 });                              // bolso da calça
  b.tube('calf' + S, 'U', [[V(x, 0.56, 0), 0.071, 0.076], [V(x, 0.42, -0.014), 0.073, 0.08], [V(0.089 * s, 0.2, -0.032), 0.058, 0.062]].reverse(), 7);
  b.box('calf' + S, 'J', [x, 0.535, 0.068], [0.125, 0.15, 0.045], { tx: 0.8, rx: 0.08 });                     // joelheira
  b.box('calf' + S, 'K', [x, 0.535, 0.093], [0.085, 0.085, 0.02], { tx: 0.75, rx: 0.08 });
  b.tube('foot' + S, 'B', [[V(0.089 * s, 0.07, -0.03), 0.062, 0.07], [V(0.089 * s, 0.27, -0.034), 0.067, 0.071]], 7);
  b.box('foot' + S, 'B', [0.089 * s, 0.065, 0.035], [0.118, 0.09, 0.21], { tz: 0.75, tx: 0.85 });
  b.box('ball' + S, 'B', [0.089 * s, 0.055, 0.15], [0.118, 0.07, 0.11], { tz: 0.75, tx: 0.85 });
  b.box('foot' + S, 'K', [0.089 * s, 0.012, 0.0], [0.128, 0.026, 0.21]);
  b.box('ball' + S, 'K', [0.089 * s, 0.012, 0.155], [0.128, 0.026, 0.12], { tz: 0.95 });
}
function torso(b) {
  b.tube('pelvis', 'U', [[V(0, 0.84, -0.01), 0.13, 0.105], [V(0, 0.92, -0.01), 0.175, 0.125], [V(0, 1.05, 0), 0.158, 0.112]], 8);
  b.tube('pelvis', 'K', [[V(0, 1.0, 0), 0.172, 0.125], [V(0, 1.05, 0), 0.17, 0.124]], 8);                     // cinto
  b.box('pelvis', 'A', [0, 1.025, 0.122], [0.06, 0.04, 0.02]);
  for (const [x, z, w] of [[0.165, 0.03, 0.06], [-0.165, 0.03, 0.06], [0.09, -0.125, 0.1], [-0.07, -0.125, 0.08]]) b.box('pelvis', 'J', [x, 0.99, z], [w, 0.11, 0.07], { tx: 0.9 });
  b.box('thigh_r', 'K', [-0.205, 0.79, 0.015], [0.05, 0.17, 0.09], { rz: 0.04 });                             // coldre
  b.tube('spine_01', 'U', [[V(0, 1.03, 0), 0.155, 0.11], [V(0, 1.2, 0), 0.172, 0.116]], 8);
  b.tube('spine_03', 'U', [[V(0, 1.18, 0), 0.172, 0.116], [V(0, 1.4, -0.015), 0.19, 0.118], [V(0, 1.49, -0.02), 0.085, 0.075]], 8);
  // colete: corpo, placas, alças, bolsos de carregador, rádio e mochila
  b.tube('spine_03', 'V', [[V(0, 1.1, 0.002), 0.186, 0.134], [V(0, 1.24, 0), 0.196, 0.142], [V(0, 1.4, -0.01), 0.182, 0.134]], 8);
  b.box('spine_03', 'V', [0, 1.315, 0.14], [0.25, 0.2, 0.05], { tx: 0.82 });
  b.box('spine_03', 'V', [0, 1.28, -0.145], [0.27, 0.3, 0.05], { tx: 0.8 });
  for (const s of [1, -1]) {
    b.box('spine_03', 'J', [0.1 * s, 1.43, 0.055], [0.055, 0.06, 0.17], { rx: 0.35 });
    b.box('spine_03', 'J', [0.1 * s, 1.425, -0.085], [0.055, 0.06, 0.14], { rx: -0.35 });
  }
  for (const x of [-0.092, 0, 0.092]) {
    b.box('spine_03', 'J', [x, 1.165, 0.168], [0.08, 0.135, 0.055], { tx: 0.94 });
    b.box('spine_03', 'K', [x, 1.225, 0.172], [0.082, 0.028, 0.062]);
  }
  b.box('spine_03', 'A', [0.07, 1.365, 0.168], [0.07, 0.035, 0.012]);                                        // identificação
  b.box('spine_03', 'K', [-0.115, 1.36, 0.16], [0.05, 0.095, 0.04]);                                          // rádio
  b.tube('spine_03', 'K', [[V(-0.13, 1.4, 0.15), 0.006], [V(-0.135, 1.53, 0.14), 0.004]], 4);
  b.box('spine_03', 'J', [0, 1.28, -0.22], [0.27, 0.27, 0.12], { tx: 0.88, tz: 0.8 });
  b.box('spine_03', 'K', [0, 1.24, -0.288], [0.18, 0.12, 0.035]);
  b.tube('spine_03', 'U', [[V(-0.15, 1.44, -0.2), 0.045], [V(0.15, 1.44, -0.2), 0.045]], 6);                  // manta enrolada
}
function head(b) {
  b.tube('neck_01', 'K', [[V(0, 1.45, -0.015), 0.068, 0.07], [V(0, 1.57, 0), 0.066, 0.07]], 7);
  b.tube('Head', 'K', [[V(0, 1.535, 0.015), 0.06, 0.07], [V(0, 1.58, 0.012), 0.092, 0.104], [V(0, 1.68, 0.006), 0.104, 0.118], [V(0, 1.76, 0), 0.1, 0.11]], 8);
  b.box('Head', 'K', [0, 1.61, 0.112], [0.075, 0.06, 0.035], { tx: 0.75 });                                   // nariz/boca da balaclava
  b.box('Head', 'S', [0, 1.672, 0.104], [0.148, 0.046, 0.034]);                                               // abertura dos olhos
  for (const s of [1, -1]) { b.box('Head', 'E', [0.036 * s, 1.672, 0.122], [0.024, 0.02, 0.006]); b.box('Head', 'E', [0.037 * s, 1.692, 0.122], [0.042, 0.009, 0.01], { rz: 0.12 * s }); }
  b.tube('Head', 'H', [[V(0, 1.7, -0.008), 0.138, 0.156], [V(0, 1.765, -0.008), 0.138, 0.154], [V(0, 1.825, -0.008), 0.116, 0.13], [V(0, 1.86, -0.008), 0.066, 0.076]], 9);
  b.tube('Head', 'A', [[V(0, 1.725, -0.008), 0.1415, 0.159], [V(0, 1.752, -0.008), 0.1415, 0.158]], 9);       // faixa do capacete
  b.box('Head', 'K', [0, 1.79, 0.128], [0.17, 0.05, 0.045], { tx: 0.92, rx: -0.3 });                          // óculos sobre o capacete
  b.box('Head', 'L', [0, 1.792, 0.15], [0.14, 0.032, 0.01], { rx: -0.3 });
  for (const s of [1, -1]) b.box('Head', 'K', [0.132 * s, 1.665, -0.005], [0.04, 0.1, 0.085], { tx: 0.8, tz: 0.75 });   // abafadores
  b.tube('Head', 'K', [[V(0.13, 1.63, 0.03), 0.006], [V(0.06, 1.59, 0.135), 0.006]], 4);                      // microfone
}

const geoCache = new Map();
// skeleton: do rig clonado (todas as cópias têm a mesma ordem de ossos). part: 'corpo' | 'bracos' (1ª pessoa)
export function soldierGeometry(skeleton, look, part = 'corpo') {
  const key = `${part}|${look.main}|${look.joints}|${look.accent}`;
  if (geoCache.has(key)) return geoCache.get(key);
  const index = {}, rest = {}, m = new THREE.Matrix4();
  skeleton.bones.forEach((bone, i) => { index[bone.name] = i; rest[bone.name] = new THREE.Vector3().setFromMatrixPosition(m.copy(skeleton.boneInverses[i]).invert()); });
  const b = new Builder(index, palette(look));
  for (const s of [1, -1]) arm(b, rest, s, part === 'bracos' ? 6 : 4);
  if (part === 'corpo') { for (const s of [1, -1]) leg(b, s); torso(b); head(b); }
  const g = b.geometry();
  geoCache.set(key, g);
  return g;
}
const mk = () => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0.02 });
export const soldierMaterial = mk(), armsMaterial = mk();   // os braços da 1ª pessoa ficam fora das sombras em cascata
