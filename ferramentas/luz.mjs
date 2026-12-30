// Iluminação global: calcula, fora do jogo, a luz que rebate nas paredes e no chão de cada mapa e grava uma grade 3D em public/assets/luz/<mapa>.luz.
// Rode depois de mexer nas caixas ou nas cores de um mapa: npm run luz [mapa...]. O teste testes/luz.test.js acusa grade velha.
// Cada ponto da grade guarda a média da cor que chega das superfícies (dois rebatimentos do sol e do céu) e quanto céu ele enxerga.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { Worker, isMainThread, workerData } from 'node:worker_threads';
import { MAP_LIST, WORLD, setMap } from '../public/shared/map.js';
import { digital, PASSO, PASSO_Y, ALTURA } from '../public/shared/luz.js';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), SAI = path.join(RAIZ, 'public', 'assets', 'luz'), RAIOS = 160;
const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }, rgb = h => [lin(h >> 16 & 255), lin(h >> 8 & 255), lin(h & 255)];
const SOL = (() => { const v = [-0.42, 0.62, 0.56], l = Math.hypot(...v); return v.map(x => x / l); })(), I_SOL = rgb(0xffe0b4).map(x => x * 2.75), I_CEU = rgb(0xc6ddff).map(x => x * 2.75);   // as mesmas luzes de world.js
const CHAO = { asfalto: rgb(0xa9a79f), terra: rgb(0xcdb38a), concreto: rgb(0xd0c6b0) };

function assa(id) {
  setMap(id); const H = WORLD.half + 1, B = WORLD.boxes.filter(b => b[7] !== 'ar'), n = B.length, F = new Float64Array(n * 6), cor = B.map(b => (b[8] === 'oculta' && b[6] === 0xffffff ? [0.42, 0.38, 0.32] : rgb(b[6])));
  B.forEach((b, i) => F.set(b.slice(0, 6), i * 6));
  const nx = Math.ceil(2 * H / PASSO) + 1, nz = nx, ny = Math.ceil(ALTURA / PASSO_Y) + 1, N = nx * ny * nz, min = [-H, 0.3, -H], chao = CHAO[WORLD.ground] || CHAO.terra;
  // índice por colunas de 4 m: cada raio só testa as caixas das colunas que atravessa
  const C = 4, M = Math.ceil(2 * H / C) + 2, cel = Array.from({ length: M * M }, () => []), I = v => Math.max(0, Math.min(M - 1, Math.floor((v + H) / C) + 1));
  B.forEach((b, i) => { for (let x = I(b[0]); x <= I(b[3]); x++) for (let z = I(b[2]); z <= I(b[5]); z++) cel[z * M + x].push(i); });
  const visto = new Int32Array(n); let marca = 0, qual = -1, eixo = 0;
  const raio = (ox, oy, oz, dx, dy, dz, max) => {   // devolve a distância; qual = caixa (-2 = chão, -1 = nada)
    let best = max; qual = -1; marca++; if (dy < -1e-6) { const t = -oy / dy; if (t < best) { best = t; qual = -2; } }
    const ix = Math.abs(dx) < 1e-9 ? 1e12 : 1 / dx, iy = Math.abs(dy) < 1e-9 ? 1e12 : 1 / dy, iz = Math.abs(dz) < 1e-9 ? 1e12 : 1 / dz;
    let x = I(ox), z = I(oz); const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    let tx = ((x - 1 + (sx > 0 ? 1 : 0)) * C - H - ox) * ix, tz = ((z - 1 + (sz > 0 ? 1 : 0)) * C - H - oz) * iz; const ax = Math.abs(C * ix), az = Math.abs(C * iz); let t0 = 0;
    while (x >= 0 && z >= 0 && x < M && z < M && t0 <= best) {
      for (const i of cel[z * M + x]) {
        if (visto[i] === marca) continue; visto[i] = marca; const k = i * 6;
        let a = (F[k] - ox) * ix, b = (F[k + 3] - ox) * ix, lo = a < b ? a : b, hi = a < b ? b : a, e = 0;
        a = (F[k + 1] - oy) * iy; b = (F[k + 4] - oy) * iy; if (a > b) [a, b] = [b, a]; if (a > lo) { lo = a; e = 1; } if (b < hi) hi = b;
        a = (F[k + 2] - oz) * iz; b = (F[k + 5] - oz) * iz; if (a > b) [a, b] = [b, a]; if (a > lo) { lo = a; e = 2; } if (b < hi) hi = b;
        if (lo > 1e-4 && lo <= hi && lo < best) { best = lo; qual = i; eixo = e; }
      }
      if (tx < tz) { t0 = tx; tx += ax; x += sx; } else { t0 = tz; tz += az; z += sz; }
    }
    return best;
  };
  const dentro = (x, y, z) => cel[I(z) * M + I(x)].some(i => { const k = i * 6; return x > F[k] && x < F[k + 3] && y > F[k + 1] && y < F[k + 4] && z > F[k + 2] && z < F[k + 5]; });
  const D = Array.from({ length: RAIOS }, (_, i) => { const y = 1 - 2 * (i + 0.5) / RAIOS, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  let luz = new Float32Array(N * 4), ok = new Uint8Array(N);
  const le = (g, x, y, z, c) => { const i = Math.max(0, Math.min(nx - 1, Math.round((x - min[0]) / PASSO))), j = Math.max(0, Math.min(ny - 1, Math.round((y - min[1]) / PASSO_Y))), k = Math.max(0, Math.min(nz - 1, Math.round((z - min[2]) / PASSO))); return g[((k * ny + j) * nx + i) * 4 + c]; };
  for (let volta = 0; volta < 2; volta++) {
    const ant = luz; luz = new Float32Array(N * 4); let o = 0;
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, o++) {
      const x = min[0] + i * PASSO, y = min[1] + j * PASSO_Y, z = min[2] + k * PASSO; if (dentro(x, y, z)) continue; ok[o] = 1;
      let R = 0, G = 0, A = 0, ceu = 0;
      for (const [dx, dy, dz] of D) {
        const t = raio(x, y, z, dx, dy, dz, 60), q = qual, e = eixo; if (q === -1) { ceu += dy > 0 ? 1 : 0.35; continue; }
        const px = x + dx * t, py = y + dy * t, pz = z + dz * t; if (q === -2 && Math.max(Math.abs(px), Math.abs(pz)) > H + 6) { ceu += 0.35; continue; }
        const nrm = [0, 0, 0]; if (q === -2) nrm[1] = 1; else nrm[e] = -Math.sign([dx, dy, dz][e]); const al = q === -2 ? chao : cor[q];
        const ndl = nrm[0] * SOL[0] + nrm[1] * SOL[1] + nrm[2] * SOL[2], ex = px + nrm[0] * 0.03, ey = py + nrm[1] * 0.03, ez = pz + nrm[2] * 0.03;
        const sol = ndl > 0 && (raio(ex, ey, ez, ...SOL, 80), qual === -1) ? ndl : 0, abre = volta ? le(ant, ex + nrm[0] * 0.5, ey + nrm[1] * 0.5, ez + nrm[2] * 0.5, 3) : 0.35, sobe = 0.5 + 0.5 * nrm[1];
        const f = c => al[c] / Math.PI * (I_SOL[c] * sol + I_CEU[c] * abre * sobe * 0.55) + (volta ? al[c] * le(ant, ex + nrm[0] * 0.5, ey + nrm[1] * 0.5, ez + nrm[2] * 0.5, c) * 0.8 : 0);
        R += f(0); G += f(1); A += f(2);
      }
      luz[o * 4] = R / RAIOS; luz[o * 4 + 1] = G / RAIOS; luz[o * 4 + 2] = A / RAIOS; luz[o * 4 + 3] = Math.min(1, ceu / RAIOS / 0.62);
    }
    // pontos dentro de parede copiam a média dos vizinhos válidos, para a interpolação não puxar preto
    let falta = true; for (let r = 0; r < 12 && falta; r++) { falta = false; const era = ok.slice(); let q = 0;
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, q++) { if (era[q]) continue; let w = 0; const s = [0, 0, 0, 0];
        for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const I2 = i + a, J = j + b, K = k + c; if (I2 < 0 || J < 0 || K < 0 || I2 >= nx || J >= ny || K >= nz) continue; const p = (K * ny + J) * nx + I2; if (!era[p]) continue; w++; for (let h = 0; h < 4; h++) s[h] += luz[p * 4 + h]; }
        if (w) { for (let h = 0; h < 4; h++) luz[q * 4 + h] = s[h] / w; ok[q] = 1; } else falta = true; } }
  }
  const cab = Buffer.alloc(40); cab.write('LUZ1', 0); cab.writeUInt32LE(digital(WORLD), 4); [nx, ny, nz].forEach((v, i) => cab.writeUInt32LE(v, 8 + i * 4)); min.forEach((v, i) => cab.writeFloatLE(v, 20 + i * 4)); cab.writeFloatLE(PASSO, 32); cab.writeFloatLE(PASSO_Y, 36);
  const d = Buffer.alloc(N * 4); for (let i = 0; i < N; i++) { for (let c = 0; c < 3; c++) d[i * 4 + c] = Math.min(255, Math.round(Math.sqrt(luz[i * 4 + c] / 2) * 255)); d[i * 4 + 3] = Math.round(luz[i * 4 + 3] * 255); }
  fs.mkdirSync(SAI, { recursive: true }); fs.writeFileSync(path.join(SAI, id + '.luz'), Buffer.concat([cab, d]));
  const med = c => { let s = 0; for (let i = 0; i < N; i++) s += luz[i * 4 + c]; return (s / N).toFixed(3); }; console.log(id, `${nx}x${ny}x${nz}`, (d.length / 1024 | 0) + ' KB', 'média', med(0), med(1), med(2), 'céu', med(3));
}
if (isMainThread) { const l = process.argv.slice(2); await Promise.all((l.length ? l : MAP_LIST.map(m => m.id)).map(id => new Promise((r, x) => new Worker(new URL(import.meta.url), { workerData: id }).on('exit', c => (c ? x(new Error(id)) : r()))))); }
else assa(workerData);
