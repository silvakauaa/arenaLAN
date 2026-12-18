// Armas estilizadas: junta cada modelo em 1 ou 2 malhas (peças fixas + área que recebe skin) e pinta as skins em canvas.
// A área de skin ganha UV por projeção de caixa: u corre da coronha ao cano, então degradês atravessam a arma inteira.
import * as THREE from 'three';
import { A } from './assets.js';
import { CAMOS } from '../shared/weapons.js';
import { rng, blot } from './textures.js';
import { registerMaterial } from './world.js';

// ---------- Quais triângulos recebem skin e quais são carregador (n = material do modelo, x/y = centro do triângulo)
const ZONES = {
  fuzil:    { base: 0x5d6650, skin: (n, x, y) => x < 2.33 && y > 0.16 && n !== 'MainDark', mag: (n, x, y) => x > 0.6 && x < 1.3 && y < 0.2 },
  smg:      { base: 0x56606a, skin: (n, x, y) => x > -0.35 && x < 1.87 && ((n === 'DarkMetal' && y > 0.3) || (n === 'Metal' && y > 0.02)), mag: (n, x, y) => x > 0.55 && x < 1 && y < 0.06 },
  escopeta: { base: 0x8a5a38, skin: (n, x, y) => n === 'LightMetal' || (n === 'Black' && x > 1.5 && y < 0.25) || (n === 'Metal' && x > 0.2 && y > 0) },
  dmr:      { base: 0x8b7d5c, skin: (n, x, y) => (n === 'Black' && y < 0.32 && y > -0.75) || (n === 'DarkMetal' && x > 1.1 && x < 2.75 && y < 0.18) },
  sniper:   { base: 0x55684a, skin: n => n === 'LightMetal', mag: (n, x, y) => n === 'Black' && x > 1.25 && x < 1.9 && y < 0.15 },
  pistola:  { base: 0x5a6068, skin: (n, x, y) => n === 'Black' && y > 0.35 },
};
const TONE = [[/glass/i, 0x7fc4dd], [/wood/i, 0x6b452c], [/light|grey/i, 0x757d84], [/dark|black/i, 0x2c3136], [/./, 0x454c53]];
const toneOf = n => new THREE.Color(TONE.find(([re]) => re.test(n))[1]);

const parts = new Map();
// separa os triângulos do modelo em listas por zona, já no espaço do modelo
function split(id) {
  if (parts.has(id)) return parts.get(id);
  const src = A.guns[id], Z = ZONES[id], tris = [];
  src.updateMatrixWorld(true);
  const inv = src.matrixWorld.clone().invert(), m = new THREE.Matrix4();
  let x0 = 1e9, x1 = -1e9;
  src.traverse(o => {
    if (!o.isMesh) return;
    const name = [].concat(o.material)[0].name || '', g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, p = g.attributes.position;
    m.multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < p.count; i += 3) {
      const v = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(p, i + k).applyMatrix4(m));
      const cx = (v[0].x + v[1].x + v[2].x) / 3, cy = (v[0].y + v[1].y + v[2].y) / 3;
      const n = new THREE.Vector3().crossVectors(v[1].clone().sub(v[0]), v[2].clone().sub(v[0])).normalize();
      for (const q of v) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); }
      tris.push({ v, n, name, zone: Z.mag?.(name, cx, cy) ? 'mag' : Z.skin(name, cx, cy) ? 'skin' : 'fixo' });
    }
  });
  const r = { tris, x0, len: x1 - x0 };
  parts.set(id, r);
  return r;
}
const geos = new Map();
function geometry(id, key, zones, skinTone) {
  const k = `${id}|${key}`;
  if (geos.has(k)) return geos.get(k);
  const { tris, x0, len } = split(id), pos = [], nor = [], col = [], uv = [];
  for (const t of tris) {
    if (!zones.includes(t.zone)) continue;
    const c = t.zone === 'skin' ? new THREE.Color(skinTone) : toneOf(t.name);
    const shade = t.n.y > 0.5 ? 1.12 : t.n.y < -0.5 ? 0.72 : 1;   // volume pintado: topo claro, baixo escuro
    for (const p of t.v) {
      pos.push(p.x, p.y, p.z); nor.push(t.n.x, t.n.y, t.n.z); col.push(c.r * shade, c.g * shade, c.b * shade);
      const ax = Math.abs(t.n.x), ay = Math.abs(t.n.y), az = Math.abs(t.n.z);
      const u = (p.x - x0) / len, v = p.y / len, w = p.z / len;
      if (ax > ay && ax > az) uv.push(u + w, v); else if (ay > az) uv.push(u, v + w); else uv.push(u, v);
    }
  }
  if (!pos.length) { geos.set(k, null); return null; }
  const g = new THREE.BufferGeometry();
  for (const [n, a, s] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
  geos.set(k, g);
  return g;
}

// ---------- Pintura das skins
const css = c => '#' + c.toString(16).padStart(6, '0');
const PATTERN = {
  solido(g, r, c) {
    g.fillStyle = css(c[0]); g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 26; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.1)'; g.fillRect(r() * 256, r() * 256, 10 + r() * 40, 3 + r() * 9); }
  },
  camo(g, r, c) {
    g.fillStyle = css(c[0]); g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 66; i++) blot(g, r, r() * 256, r() * 256, 10 + r() * 17, css(c[1 + i % (c.length - 1)]));
  },
  pixel(g, r, c) {
    const n = 48, s = 256 / n;
    g.fillStyle = css(c[0]); g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 190; i++) {
      g.fillStyle = css(c[i % c.length]);
      const x = Math.floor(r() * n), y = Math.floor(r() * n);
      for (let k = 0; k < 6; k++) g.fillRect(((x + Math.floor(r() * 5)) % n) * s, ((y + Math.floor(r() * 4)) % n) * s, s * (1 + Math.floor(r() * 2)), s);
    }
  },
  tigre(g, r, c) {
    g.fillStyle = css(c[0]); g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 24; i++) {
      const x = i * 256 / 24, w = 3 + r() * 4;
      for (const dy of [0, 256]) {
        g.fillStyle = css(c[1 + i % (c.length - 1)]); g.beginPath(); g.moveTo(x, -256 + dy);
        const z = i % 2 ? 1 : -1;
        for (let y = 0; y <= 8; y++) g.lineTo(x + (y % 2 ? 7 : -5) * z, -256 + dy + y * 32);
        for (let y = 8; y >= 0; y--) g.lineTo(x + (y % 2 ? 7 : -5) * z + w * (y % 4 ? 1.5 : 0.4), -256 + dy + y * 32 + 6);
        g.fill();
      }
    }
  },
  obra(g, r, c) {
    g.fillStyle = css(c[0]); g.fillRect(0, 0, 256, 256);
    g.fillStyle = css(c[1]);
    for (let i = -8; i < 8; i++) { g.beginPath(); const x = i * 32; g.moveTo(x, 256); g.lineTo(x + 16, 256); g.lineTo(x + 272, 0); g.lineTo(x + 256, 0); g.fill(); }
    for (let i = 0; i < 46; i++) { g.fillStyle = 'rgba(60,50,40,.35)'; g.fillRect(r() * 256, r() * 256, 1 + r() * 5, 1 + r() * 2); }
  },
  degrade(g, r, c) {
    const d = g.createLinearGradient(0, 0, 256, 0);
    c.forEach((h, i) => d.addColorStop(i / (c.length - 1), css(h)));
    g.fillStyle = d; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) { const x = r() * 256, s = 2 + r() * 5; g.fillStyle = `rgba(255,255,255,${0.1 + r() * 0.2})`; g.save(); g.translate(x, r() * 256); g.rotate(0.785); g.fillRect(0, 0, s, s); g.restore(); }
  },
  ondas(g, r, c) {
    const n = 14;
    for (let i = 0; i <= n + 1; i++) {
      g.fillStyle = css(c[i % c.length]); g.beginPath(); g.moveTo(0, 256);
      for (let x = 0; x <= 256; x += 4) g.lineTo(x, i * 256 / n - 10 + Math.sin(x / 256 * Math.PI * 8 + i * 1.7) * 5);
      g.lineTo(256, 256); g.fill();
    }
  },
  prisma(g, r, c) {
    const s = 256 / 14;
    for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) for (const t of [0, 1]) {
      g.fillStyle = css(c[Math.floor(r() * c.length)]); g.beginPath();
      const a = x * s, b = y * s, e = s + 0.6;
      if ((x + y) % 2) { g.moveTo(a, b); g.lineTo(a + e, t ? b : b + e); g.lineTo(t ? a + e : a, b + e); }
      else { g.moveTo(a + e, b); g.lineTo(a, t ? b : b + e); g.lineTo(t ? a : a + e, b + e); }
      g.fill();
    }
  },
  circuito(g, r, c) {
    g.fillStyle = css(c[0]); g.fillRect(0, 0, 256, 256);
    g.lineWidth = 2;
    for (let i = 0; i < 130; i++) {
      let x = Math.round(r() * 32) * 8, y = Math.round(r() * 32) * 8;
      g.strokeStyle = g.fillStyle = css(c[1 + i % (c.length - 1)]); g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { if (k % 2) x += (r() < 0.5 ? -1 : 1) * 16; else y += (r() < 0.5 ? -1 : 1) * 8; g.lineTo(x, y); }
      g.stroke(); g.fillRect(x - 2.5, y - 2.5, 5, 5);
    }
  },
  magma(g, r, c) {
    g.fillStyle = css(c[2]); g.fillRect(0, 0, 256, 256);
    const s = 256 / 11;   // placas escuras separadas por fendas acesas
    for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) {
      const a = x * s + (y % 2) * s / 2, b = y * s;
      blot(g, r, a + s / 2, b + s / 2, s * 0.8, css(c[1]));
      blot(g, r, a + s / 2, b + s / 2, s * 0.7, css(c[0]));
    }
  },
};
const canvases = new Map();
export function skinCanvas(i) {
  if (canvases.has(i)) return canvases.get(i);
  const camo = CAMOS[i], c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'); g.scale(2, 2);
  PATTERN[camo.pattern]?.(g, rng(i * 7919 + 13), camo.colors);
  canvases.set(i, c);
  return c;
}
// materiais compartilhados: um conjunto para o mundo (recebe sombras em cascata) e outro para a 1ª pessoa
const mats = new Map();
function material(i, fp) {
  const k = `${i}|${fp}`;
  if (mats.has(k)) return mats.get(k);
  const camo = CAMOS[i];
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.62, metalness: 0.12 });
  if (i > 0) {
    const t = new THREE.CanvasTexture(skinCanvas(i));
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    m.map = t; m.roughness = 0.5;
    if (camo.metal) { m.metalness = 0.45; m.roughness = 0.28; }
    if (camo.glow) { m.emissiveMap = t; m.emissive.set(0xffffff); m.emissiveIntensity = camo.glow; }
  }
  if (!fp) registerMaterial(m);
  mats.set(k, m);
  return m;
}
// Monta a arma `id` com a skin `i` (índice em CAMOS). fp = 1ª pessoa: carregador em malha separada para animar a recarga.
export function buildGun(id, i = 0, fp = false) {
  if (!A.guns[id]) return null;
  const g = new THREE.Group(), camo = CAMOS[i] ? i : 0, hasMag = fp && !!ZONES[id].mag;
  const add = (key, zones, tone, mat) => {
    const geo = geometry(id, key, zones, tone);
    if (!geo) return null;
    const mesh = new THREE.Mesh(geo, material(mat, fp)); mesh.castShadow = !fp; g.add(mesh);
    return mesh;
  };
  const rest = hasMag ? ['fixo'] : ['fixo', 'mag'];
  if (camo) { add(hasMag ? 'fixo' : 'fixo+mag', rest, 0, 0); add('skin', ['skin'], 0xffffff, camo); }
  else add(hasMag ? 'base' : 'base+mag', [...rest, 'skin'], ZONES[id].base, 0);
  if (hasMag) g.userData.magMesh = add('mag', ['mag'], 0, 0);
  return g;
}
