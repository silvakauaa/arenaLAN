// Converte a mão rigada "generic-hand" (WebXR Input Profiles, MIT, (c) 2019 Amazon) para o referencial do jogo e grava public/js/maomalha.js.
// Uso: node ferramentas/converte-mao.mjs
// Referencial de saída: frente -Z, dorso +X, polegar do lado +Y; 16 ossos: 0 palma, 1..12 dedos (3 cada), 13..15 polegar.
import fs from 'node:fs';
const b = fs.readFileSync(new URL('./mao-generica.glb', import.meta.url)), n = b.readUInt32LE(12), j = JSON.parse(b.slice(20, 20 + n)), bin = b.slice(28 + n);
const TIPO = { 5121: [Uint8Array, 1], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] }, COMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const le = i => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], [T, t] = TIPO[a.componentType], c = COMP[a.type], st = v.byteStride || t * c, o = (v.byteOffset || 0) + (a.byteOffset || 0), r = new Float64Array(a.count * c);
  for (let k = 0; k < a.count; k++) for (let m = 0; m < c; m++) { const p = o + k * st + m * t; r[k * c + m] = T === Float32Array ? bin.readFloatLE(p) : T === Uint32Array ? bin.readUInt32LE(p) : T === Uint16Array ? bin.readUInt16LE(p) : bin[p]; } return r; };
const pr = j.meshes[0].primitives[0], P = le(pr.attributes.POSITION), J = le(pr.attributes.JOINTS_0), W = le(pr.attributes.WEIGHTS_0), I = le(pr.indices), sk = j.skins[0];
const nome = sk.joints.map(i => j.nodes[i].name), pos = Object.fromEntries(sk.joints.map(i => [j.nodes[i].name, j.nodes[i].translation])), rot = Object.fromEntries(sk.joints.map(i => [j.nodes[i].name, j.nodes[i].rotation]));
const DES = [0, -0.0125, 0.072], T = p => [p[0] + DES[0], -p[2] + DES[1], p[1] + DES[2]], D = p => [p[0], -p[2], p[1]];
const DEDO = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
const osso = nm => { if (nm === 'wrist' || /finger-metacarpal/.test(nm)) return 0; const f = DEDO.findIndex(d => nm.startsWith(d)), k = f < 0 ? ['metacarpal', 'proximal', 'distal'].findIndex(x => nm.endsWith(x)) : ['proximal', 'intermediate', 'distal'].findIndex(x => nm.endsWith(x)); return (f < 0 ? 13 : 1 + f * 3) + (k < 0 ? 2 : k); };
const mapa = nome.map(osso);
// solda os vértices repetidos nas emendas de textura
const chave = new Map(), novo = [], vp = [], vw = [];
for (let i = 0; i < P.length / 3; i++) {
  const k = [0, 1, 2].map(m => Math.round(P[i * 3 + m] * 1e5)).join();
  if (!chave.has(k)) { chave.set(k, vp.length / 3); vp.push(...T([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]])); const w = new Float64Array(16); for (let m = 0; m < 4; m++) w[mapa[J[i * 4 + m]]] += W[i * 4 + m]; vw.push(w); }
  novo.push(chave.get(k));
}
const tri = []; for (let i = 0; i < I.length; i += 3) { const [a, c, d] = [novo[I[i]], novo[I[i + 1]], novo[I[i + 2]]]; if (a !== c && c !== d && a !== d) tri.push(a, c, d); }
const q = 1 / 0.00001, bp = Buffer.from(new Int16Array(vp.map(v => Math.round(v * q))).buffer), bi = Buffer.from(new Uint16Array(tri).buffer), si = [], sw = [];
for (const w of vw) { const o = [...w].map((v, i) => [v, i]).sort((x, y) => y[0] - x[0]).slice(0, 4), s = o.reduce((x, y) => x + y[0], 0); for (const [v, i] of o) { si.push(i); sw.push(Math.round(v / s * 255)); } }
const gira = (r, v) => { const [x, y, z, w] = r, t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };
const f5 = v => v.map(x => +x.toFixed(5)), cad = ns => ({ p: ns.map(x => f5(T(pos[x]))), d: ns.slice(0, 3).map(x => f5(D(gira(rot[x], [0, 1, 0])))) });
const juntas = [...DEDO.map(d => cad(['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map(x => d + '-' + x))), cad(['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip'].map(x => 'thumb-' + x))];
fs.writeFileSync(new URL('../public/js/maomalha.js', import.meta.url), `// Gerado por ferramentas/converte-mao.mjs: mão rigada "generic-hand" do WebXR Input Profiles (MIT, (c) 2019 Amazon; ver CREDITOS.txt).
// p: posições em centésimos de milímetro (Int16); t: triângulos; i/w: 4 ossos e pesos por vértice; J: juntas e dorso de cada cadeia em repouso.
export const MAO = { p: '${bp.toString('base64')}', t: '${bi.toString('base64')}', i: '${Buffer.from(si).toString('base64')}', w: '${Buffer.from(sw).toString('base64')}' };
export const J = ${JSON.stringify(juntas)};
`);
console.log('vertices', vp.length / 3, 'triangulos', tri.length / 3); console.log(JSON.stringify(juntas, null, 0));
for (const c of juntas) console.log(c.p.slice(1).map((p, i) => Math.hypot(...p.map((v, k) => v - c.p[i][k])).toFixed(4)).join(' '));
