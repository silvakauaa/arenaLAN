// Enfeites do cenário, deduzidos das caixas de colisão (WORLD.boxes): molduras, sacos de areia, rodas, prateleiras, placas…
// Nada aqui tem colisão. Regra: o enfeite nunca passa de ~12 cm para fora da caixa, para o que se vê bater com o que para bala.
// Tudo é instanciado: caixas, cilindros, cones e sacos são 1 draw call cada (as caixas são 2: com e sem sombra).
import * as THREE from 'three';
import { WORLD, free } from '../shared/map.js';
import { rng } from './textures.js';

const HAZ = 0xf0b323, INK = 0x2a2c2e, STEEL = 0x6c757a, WOOD = 0xa9865a, SAND = 0xbfa878, LEAF = [0x6f8a4a, 0x87994f, 0x5c7a45];
const tint = (c, k) => new THREE.Color(c).multiplyScalar(k);

// ---------- Placas: um atlas só, pintado em canvas
const SIGNS = [
  ['SAÍDA', '#1f8a4c', '#f4fff4'], ['PERIGO', '#f0b323', '#1b1a14'], ['GALPÃO 3', '#3d5360', '#f2ead2'], ['DOCAS', '#3d5360', '#f2ead2'],
  ['ESCRITÓRIO', '#3d5360', '#f2ead2'], ['SETOR A', '#8a4636', '#f2ead2'], ['SETOR B', '#4a6238', '#f2ead2'], ['INFLAMÁVEL', '#b3392b', '#fff1d6'],
];
let signMat = null;
function signMaterial() {
  if (signMat) return signMat;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  SIGNS.forEach(([text, bg, fg], i) => {
    const x = (i % 2) * 512, y = Math.floor(i / 2) * 128;
    g.fillStyle = bg; g.fillRect(x, y, 512, 128);
    g.strokeStyle = fg; g.lineWidth = 7; g.strokeRect(x + 11, y + 11, 490, 106);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 ${text.length > 9 ? 62 : 74}px Bahnschrift, "Segoe UI", sans-serif`;
    g.fillText(text, x + 256, y + 68, 460);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (signMat = new THREE.MeshBasicMaterial({ map: t, color: 0xdcdcdc }));
}

const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10), cone: new THREE.ConeGeometry(0.5, 1, 6),
  bag: new THREE.SphereGeometry(0.5, 7, 5),
};
let decorMat = null;

// Cria os enfeites no grupo do mapa e devolve as caixas que não devem ser desenhadas (foram substituídas).
export function buildDecor(group, registerMaterial) {
  decorMat ||= registerMaterial(new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.05, flatShading: true }));
  const list = { big: [], fine: [], cyl: [], cone: [], bag: [] }, signs = [], skip = new Set(), rnd = rng(WORLD.id.length * 977 + 5);
  const put = (k, x, y, z, sx, sy, sz, c, rx = 0, ry = 0, rz = 0) => list[k].push({ x, y, z, sx, sy, sz, c, rx, ry, rz });
  // caixa pelos cantos
  const span = (k, x0, y0, z0, x1, y1, z1, c) => put(k, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, c);
  const sign = (id, x, y, z, ry, w, h = w / 4) => signs.push({ id, x, y, z, ry, w, h });

  // armação nas arestas de uma caixa (t = espessura, o = quanto sai para fora)
  const frame = (b, t, o, c, k = 'fine') => {
    const [x0, y0, z0, x1, y1, z1] = b;
    for (const x of [x0 - o, x1 + o - t]) for (const z of [z0 - o, z1 + o - t]) span(k, x, y0, z, x + t, y1 + o, z + t, c);
    for (const y of [y0 + 0.01, y1 + o - t]) {
      for (const z of [z0 - o, z1 + o - t]) span(k, x0 - o + t, y, z, x1 + o - t, y + t, z + t, c);
      for (const x of [x0 - o, x1 + o - t]) span(k, x, y, z0 - o + t, x + t, y + t, z1 + o - t, c);
    }
  };
  const boxes = WORLD.boxes;
  let barriers = 0;
  boxes.forEach((b, i) => {
    const [x0, y0, z0, x1, y1, z1, color, mat, flag] = b;
    if (flag === 'oculta') return;
    const w = x1 - x0, h = y1 - y0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, alongX = w > d, L = Math.max(w, d), W = Math.min(w, d);
    const near = (a, v) => Math.abs(a - v) < 0.02;
    if (mat === 'madeira' && color === 0x8a6a45) {                              // caixote: armação e travessas
      frame(b, 0.13, 0.035, WOOD);
      const tilt = Math.atan2(h, w), len = Math.hypot(w, h) * 0.86;
      for (const z of [z0 - 0.012, z1 + 0.012]) put('fine', cx, y0 + h / 2, z, len, 0.12, 0.035, tint(WOOD, 0.9), 0, 0, tilt);
      for (const x of [x0 - 0.012, x1 + 0.012]) put('fine', x, y0 + h / 2, cz, 0.035, 0.12, Math.hypot(d, h) * 0.86, tint(WOOD, 0.9), Math.atan2(h, d), 0, 0);
    } else if (mat === 'madeira' && near(h, 3) && L > 8) {                      // prateleira do galpão
      skip.add(b);
      for (let x = x0; x <= x1 + 0.01; x += 3) for (const z of [z0 + 0.06, z1 - 0.06]) put('big', x, 1.5, z, 0.12, 3, 0.12, 0x3f6286);
      for (const y of [0.12, 1.1, 2.08]) span('big', x0, y, z0, x1, y + 0.08, z1, 0xc57a32);
      span('big', x0, 2.94, z0, x1, 3, z1, 0xc57a32);
      for (const y of [0.2, 1.18, 2.16]) for (let x = x0 + 0.1; x < x1 - 0.6;) {
        const s = Math.min(x1 - x - 0.08, 0.7 + rnd() * 0.75), hh = 0.55 + rnd() * 0.2;
        span('big', x, y, z0 + 0.05, x + s, y + hh, z1 - 0.05, [0xb9925f, 0x8f9a72, 0xc9b183, 0x7c8d99][Math.floor(rnd() * 4)]);
        x += s + 0.04;
      }
    } else if (mat === 'metal' && near(h, 2.6) && near(L, 6)) {                 // contêiner: cantoneiras e portas
      frame(b, 0.16, 0.03, tint(color, 0.62));
      for (const s of [-1, 1]) {
        const u = s * W / 4, y = y0 + h / 2, at = (alongX ? x1 : z1) + 0.01;
        const P = (off, sx, sy, sz, c, yy = y) => (alongX ? put('fine', at, yy, cz + off, sx, sy, sz, c) : put('fine', cx + off, yy, at, sz, sy, sx, c));
        P(u, 0.05, h - 0.36, W / 2 - 0.2, tint(color, 1.12));
        for (const k of [-0.28, 0.28]) P(u + k, 0.1, h - 0.3, 0.05, 0xb5babd);
        P(u, 0.12, 0.08, 0.4, 0xb5babd, y0 + 1.1);
      }
    } else if (mat === 'concreto' && near(h, 0.95) && near(L, 3)) {             // barreira: sacos de areia ou faixa de perigo
      if (barriers++ % 2) {
        skip.add(b);
        span('big', x0 + 0.1, 0, z0 + 0.1, x1 - 0.1, 0.8, z1 - 0.1, tint(SAND, 0.6));
        for (let r = 0; r < 4; r++) for (let k = 0; k < 5 - (r % 2); k++) {
          const u = -1.2 + k * 0.6 + (r % 2) * 0.3, c = tint(SAND, 0.88 + rnd() * 0.22), y = 0.13 + r * 0.23, ry = (rnd() - 0.5) * 0.15;
          if (alongX) put('bag', cx + u, y, cz, 0.7, 0.32, 0.74, c, 0, ry); else put('bag', cx, y, cz + u, 0.74, 0.32, 0.7, c, 0, ry);
        }
      } else for (let k = 0; k < 10; k++) {
        const u = -1.35 + k * 0.3, c = k % 2 ? INK : HAZ;
        if (alongX) put('fine', cx + u, 0.68, cz, 0.3, 0.26, W + 0.03, c); else put('fine', cx, 0.68, cz + u, W + 0.03, 0.26, 0.3, c);
      }
    } else if (mat === 'metal' && near(h, 1.15) && near(L, 4.4)) {              // carro (a cabine é a caixa seguinte)
      skip.add(b); skip.add(boxes[i + 1]);
      const P = (k, u, y, v, su, sy, sv, c) => (alongX ? put(k, cx + u, y, cz + v, su, sy, sv, c) : put(k, cx + v, y, cz + u, sv, sy, su, c));
      P('big', 0, 0.72, 0, 4.36, 0.5, 1.88, color); P('big', 0, 0.4, 0, 3.9, 0.35, 1.6, INK);
      P('big', 0.2, 1.02, 0, 3.4, 0.2, 1.74, tint(color, 1.1));
      P('big', -0.15, 1.36, 0, 2.2, 0.52, 1.6, 0x27343c); P('big', -0.15, 1.65, 0, 2, 0.1, 1.64, tint(color, 1.1));
      for (const u of [-1.18, -0.15, 0.9]) for (const v of [-0.79, 0.79]) P('fine', u, 1.36, v, 0.1, 0.54, 0.08, color);
      for (const s of [-1, 1]) {
        P('fine', s * 2.17, 0.5, 0, 0.12, 0.2, 1.84, STEEL);
        for (const v of [-0.65, 0.65]) P('fine', s * 2.18, 0.8, v, 0.05, 0.16, 0.34, s > 0 ? 0xfff1c0 : 0xc23a2c);
        for (const v of [-0.83, 0.83]) {
          const x = alongX ? cx + s * 1.35 : cx + v, z = alongX ? cz + v : cz + s * 1.35, rx = alongX ? Math.PI / 2 : 0, rz = alongX ? 0 : Math.PI / 2;
          put('cyl', x, 0.36, z, 0.72, 0.24, 0.72, 0x26282a, rx, 0, rz);
          put('cyl', x, 0.36, z, 0.36, 0.27, 0.36, 0xaeb4b6, rx, 0, rz);
        }
      }
    } else if (mat === 'metal' && near(h, 1.4) && near(L, 2.2)) {               // caçamba
      frame(b, 0.1, 0.04, tint(color, 1.35));
      span('fine', x0 - 0.06, y1 - 0.02, z0 - 0.06, x1 + 0.06, y1 + 0.06, z1 + 0.06, tint(color, 0.7));
    } else if (near(h, 0.9) && mat === 'madeira' && L < 4) {                    // mesa do escritório: tampo e gavetas
      span('fine', x0 - 0.06, y1 - 0.06, z0 - 0.06, x1 + 0.06, y1 + 0.02, z1 + 0.06, 0xc2a274);
      for (const x of [x0 + 0.4, x1 - 0.4]) for (const y of [0.25, 0.6]) for (const z of [z0 - 0.01, z1 + 0.01]) put('fine', x, y0 + y, z, 0.6, 0.28, 0.04, 0x8a6d4a);
    } else if (mat === 'concreto' && L > 70) {                                  // muro externo: pilares, faixa e listras
      const inner = alongX ? (cz > 0 ? z0 : z1) : (cx > 0 ? x0 : x1), s = (alongX ? cz : cx) > 0 ? -1 : 1, half = L / 2 - 1;
      const P = (k, u, y, su, sy, t, c) => (alongX ? put(k, cx + u, y, inner + s * t / 2, su, sy, t, c) : put(k, inner + s * t / 2, y, cz + u, t, sy, su, c));
      P('fine', 0, 0.45, L - 2, 0.9, 0.03, 0x5f6f74); P('fine', 0, 0.96, L - 2, 0.12, 0.035, HAZ);
      P('fine', 0, y1 - 0.12, L - 2, 0.24, 0.1, 0x6f716c);
      for (let u = -half + 4; u < half; u += 9) {
        P('big', u, h / 2, 0.7, h, 0.11, 0xa5a196);
        for (let k = 0; k < 6; k++) P('fine', u, 0.2 + k * 0.28, 0.72, 0.28, 0.12, k % 2 ? INK : HAZ);
      }
      const ry = alongX ? (s > 0 ? 0 : Math.PI) : (s > 0 ? Math.PI / 2 : -Math.PI / 2);
      [5, 6, 1, 5].forEach((id, k) => { const u = -half + 8.5 + 9 * Math.round((k + 0.5) * (half * 2 - 8) / 36); sign(id, alongX ? cx + u : inner + s * 0.05, 2.6, alongX ? inner + s * 0.05 : cz + u, ry, 3.2); });
    } else if (mat === 'tijolo' && w > 8 && d > 8) {                            // prédio maciço da Arena: portas e janelas falsas
      for (const s of [-1, 1]) {
        const z = s > 0 ? z1 : z0;
        put('fine', cx, 1.15, z, 1.3, 2.3, 0.08, 0x4a5a60); put('fine', cx, 2.36, z, 1.6, 0.14, 0.14, STEEL);
        for (const k of [-0.74, 0.74]) put('fine', cx + k, 1.15, z, 0.16, 2.36, 0.14, STEEL);
        put('fine', cx + 0.42, 1.1, z + s * 0.05, 0.16, 0.06, 0.06, 0xd6d9da);
        for (const k of [-3.2, 3.2]) {
          put('fine', cx + k, 3.1, z, 1.9, 1.3, 0.05, 0x2d3f49); put('fine', cx + k, 2.4, z, 2.2, 0.14, 0.18, 0xb9b2a2);
          put('fine', cx + k, 3.1, z, 0.1, 1.3, 0.1, 0xb9b2a2); put('fine', cx + k, 3.1, z, 1.9, 0.1, 0.1, 0xb9b2a2);
        }
        sign(cx > 0 ? 6 : 5, cx, 2.85, z + s * 0.05, s > 0 ? 0 : Math.PI, 1.8);
      }
      frame([x0, y1 - 0.35, z0, x1, y1, z1], 0.35, 0.06, 0x8f8a7e);
    } else if (mat === 'metal' && near(h, 4) && near(w, 1.5)) {                 // pilar metálico da Arena
      for (const y of [0.15, 2, 3.85]) put('fine', cx, y, cz, w + 0.14, 0.2, d + 0.14, STEEL);
      for (let k = 0; k < 4; k++) put('fine', cx, 0.45 + k * 0.22, cz, w + 0.03, 0.22, d + 0.03, k % 2 ? INK : HAZ);
    } else if (mat === 'concreto' && near(h, 2.5) && near(W, 2)) {              // cobertura longa da Arena
      put('fine', cx, 2.42, cz, w + 0.1, 0.18, d + 0.1, 0x7b8388); put('fine', cx, 0.4, cz, w + 0.04, 0.8, d + 0.04, 0x66747a);
      put('fine', cx, 0.86, cz, w + 0.05, 0.1, d + 0.05, HAZ);
    } else if (mat === 'concreto' && near(w, 12) && near(d, 12)) {              // plataforma central
      frame([x0, 2.86, z0, x1, y1 - 0.02, z1], 0.14, 0.04, HAZ);
      for (const x of [x0, x1]) for (const z of [z0, z1]) put('big', x, 1.5, z, 0.24, 3, 0.24, 0x8d8270);
    }
  });

  // vãos de porta e janela (gerados junto com as paredes em map.js) e aros dos barris
  for (const v of WORLD.detail) {
    if (v.t === 'barril') {
      for (const y of [0.08, 0.6, 1.14]) put('cyl', v.x, v.y + y, v.z, 0.96, 0.07, 0.96, tint(v.c, 1.5));
      put('cyl', v.x, v.y + 0.86, v.z, 0.925, 0.2, 0.925, HAZ);
    }
    if (v.t !== 'vao') continue;
    const door = v.y0 < 0.1, wide = v.b - v.a > 3.5, c = wide ? HAZ : door ? 0x56646b : 0xc4bda9, t = wide ? 0.22 : 0.1, e = v.e + 0.1;
    const P = (u, y, su, sy, ee, col) => (v.ax === 'x' ? put('fine', u, y, v.c, su, sy, ee, col) : put('fine', v.c, y, u, ee, sy, su, col));
    const mid = (v.a + v.b) / 2, hh = v.y1 - v.y0;
    P(v.a, v.y0 + hh / 2, t, hh, e, c); P(v.b, v.y0 + hh / 2, t, hh, e, c); P(mid, v.y1, v.b - v.a + t, t, e, c);
    if (!door) P(mid, v.y0, v.b - v.a + 0.3, 0.1, v.e + 0.24, c);
    if (door && !wide) for (const s of [-1, 1]) {
      const at = v.c + s * (v.e / 2 + 0.03);
      if (v.ax === 'x') sign(0, mid, v.y1 + 0.3, at, s > 0 ? 0 : Math.PI, 1.1, 0.32); else sign(0, at, v.y1 + 0.3, mid, s * Math.PI / 2, 1.1, 0.32);
    }
  }
  if (WORLD.id === 'vila') {
    sign(2, -23.96, 5.3, 0, Math.PI / 2, 6); sign(4, 25.96, 3.15, -8, -Math.PI / 2, 3, 0.7); sign(3, -13, 0.5, -29.96, 0, 2.6, 0.65); sign(7, -23.96, 2.2, -8, Math.PI / 2, 2.2);
    // ruas: faixa de asfalto mais escura com meio-fio pintado
    for (const z of [18, -22]) { put('fine', 0, 0.004, z, 108, 0.016, 7, 0x6b7275); for (const s of [-1, 1]) put('fine', 0, 0.008, z + s * 3.4, 108, 0.018, 0.14, 0xe4e0d2); }
  }
  // mato rente ao chão e árvores do lado de fora (só horizonte)
  const H = WORLD.half;
  for (let i = 0; i < (WORLD.ground === 'terra' ? 130 : 90); i++) {
    let x = (rnd() * 2 - 1) * (H - 1), z = (rnd() * 2 - 1) * (H - 1);
    if (WORLD.ground !== 'terra') { if (rnd() < 0.5) x = Math.sign(x) * (H - 0.6 - rnd()); else z = Math.sign(z) * (H - 0.6 - rnd()); }
    if (!free(x, 0, z, 0.5)) continue;
    for (let k = 0; k < 3; k++) { const s = 0.2 + rnd() * 0.22; put('cone', x + rnd() * 0.4, s / 2, z + rnd() * 0.4, 0.16, s, 0.16, LEAF[k], (rnd() - 0.5) * 0.5, 0, (rnd() - 0.5) * 0.5); }
  }
  for (let i = 0; i < 120; i++) {
    const a = rnd() * Math.PI * 2, r = H * 1.5 + 8 + rnd() * 60, x = Math.cos(a) * r, z = Math.sin(a) * r, s = 0.8 + rnd() * 0.8, c = LEAF[i % 3];
    put('cyl', x, s, z, 0.6 * s, 2 * s, 0.6 * s, 0x6b4f38);
    for (let k = 0; k < 3; k++) put('cone', x, (2.4 + k * 1.6) * s, z, (4.4 - k * 1.1) * s, 2.6 * s, (4.4 - k * 1.1) * s, tint(c, 0.72 + k * 0.12));
  }

  // ---------- malhas
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
  for (const [k, arr] of Object.entries(list)) {
    if (!arr.length) continue;
    const mesh = new THREE.InstancedMesh(GEO[k] || GEO.box, decorMat, arr.length);
    arr.forEach((o, i) => {
      m.compose(p.set(o.x, o.y, o.z), q.setFromEuler(e.set(o.rx, o.ry, o.rz)), s.set(o.sx, o.sy, o.sz));
      mesh.setMatrixAt(i, m); mesh.setColorAt(i, col.set(o.c));
    });
    mesh.castShadow = k === 'big' || k === 'bag'; mesh.receiveShadow = true; mesh.userData.shared = true;   // geometria compartilhada entre mapas
    group.add(mesh);
  }
  const pos = [], uv = [], idx = [];
  signs.forEach((g, i) => {
    const ux = Math.cos(g.ry), uz = -Math.sin(g.ry), u0 = (g.id % 2) / 2, v0 = 1 - (Math.floor(g.id / 2) + 1) / 4;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(g.x + ux * a * g.w / 2, g.y + b * g.h / 2, g.z + uz * a * g.w / 2);
      uv.push(u0 + (a + 1) / 4, v0 + (b + 1) / 8);
    }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); sg.setIndex(idx);
  group.add(new THREE.Mesh(sg, signMaterial()));
  return skip;
}
