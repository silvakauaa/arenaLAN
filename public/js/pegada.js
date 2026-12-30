// Pegada calculada: em vez de uma pose igual para tudo, a mão se ajusta ao objeto que está segurando.
// A palma encosta no cabo e cada dedo fecha junta por junta até a pele tocar a superfície; o polegar procura onde descansar.
// Roda uma vez por arma (poucos milissegundos) e devolve a posição da mão e os ângulos no formato das POSES de maos.js.
import * as THREE from 'three';

const D = Math.PI / 180, CEL = 0.008;
const chave = (x, y, z) => ((x + 512) << 20) | ((y + 512) << 10) | (z + 512);
// nuvem de pontos da superfície numa grade, no referencial da mão
export class Nuvem {
  constructor() { this.g = new Map(); this.pts = []; }
  ponto(x, y, z) { const k = chave(Math.floor(x / CEL), Math.floor(y / CEL), Math.floor(z / CEL)); let l = this.g.get(k); if (!l) this.g.set(k, l = []); l.push(x, y, z); this.pts.push([x, y, z]); }
  // malhas do objeto; m: matriz do mundo para a mão; fica: filtro (ponto na mão) opcional
  objeto(raiz, m, fica = null, raio = 0.15) {
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), t = new THREE.Matrix4(), passo = 0.0021;
    raiz.updateMatrixWorld(true);
    raiz.traverse(o => {
      if (!o.isMesh || !o.visible || o.userData.fx || !o.geometry?.attributes.position) return;
      const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count; t.multiplyMatrices(m, o.matrixWorld);
      for (let i = 0; i < n; i += 3) {
        a.fromBufferAttribute(P, I ? I.getX(i) : i).applyMatrix4(t); b.fromBufferAttribute(P, I ? I.getX(i + 1) : i + 1).applyMatrix4(t); c.fromBufferAttribute(P, I ? I.getX(i + 2) : i + 2).applyMatrix4(t);
        if (Math.min(a.x, b.x, c.x) > raio || Math.max(a.x, b.x, c.x) < -raio || Math.min(a.y, b.y, c.y) > raio || Math.max(a.y, b.y, c.y) < -raio || Math.min(a.z, b.z, c.z) > raio + 0.03 || Math.max(a.z, b.z, c.z) < -raio) continue;
        const q = Math.min(160, Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / passo)));
        for (let u = 0; u <= q; u++) for (let v = 0; v <= q - u; v++) { const k = u / q, l = v / q, w = 1 - k - l, x = a.x * w + b.x * k + c.x * l, y = a.y * w + b.y * k + c.y * l, z = a.z * w + b.z * k + c.z * l; if (Math.abs(x) < raio && Math.abs(y) < raio && Math.abs(z) < raio + 0.03 && (!fica || fica(x, y, z))) this.ponto(x, y, z); }
      }
    });
    return this;
  }
  capsula(a, b, r) { const e = b.clone().sub(a), L = e.length(), z = e.clone().normalize(), x = new THREE.Vector3(z.y, -z.x, 0.01).cross(z).normalize(), y = z.clone().cross(x); for (let s = -r; s <= L + r; s += 0.0028) { const c = Math.max(0, Math.min(L, s)), f = Math.sqrt(Math.max(0, r * r - (s - c) ** 2)); for (let i = 0; i < 16; i++) { const g = i / 16 * 6.2832, p = a.clone().addScaledVector(z, s).addScaledVector(x, Math.cos(g) * f).addScaledVector(y, Math.sin(g) * f); this.ponto(p.x, p.y, p.z); } } }
  // distância ao ponto mais próximo, até o limite r
  dist(x, y, z, r) {
    let m = r * r; const n = Math.ceil(r / CEL), X = Math.floor(x / CEL), Y = Math.floor(y / CEL), Z = Math.floor(z / CEL);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (let k = -n; k <= n; k++) { const l = this.g.get(chave(X + i, Y + j, Z + k)); if (l) for (let q = 0; q < l.length; q += 3) { const d = (l[q] - x) ** 2 + (l[q + 1] - y) ** 2 + (l[q + 2] - z) ** 2; if (d < m) m = d; } }
    return Math.sqrt(m);
  }
}

const _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _Q = new THREE.Quaternion(), qPol = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 90 * D, 0));
export class Pegada {
  // cadeias: { p, L, r } de maos.js; palma: vértices da pele da palma [x, y, z]
  constructor(cadeias, palma) { this.C = cadeias; this.palma = palma; }
  // pontos do meio das falanges para um conjunto de ângulos em graus: [{ k, p, r, polpa }]
  falanges(i, a, off) {
    const { p, L, r } = this.C[i], sai = [], o = p[0].clone().add(off), q = i === 4 ? _Q.copy(qPol).multiply(_q.setFromEuler(_e.set(a[1] * D, a[0] * D, 0))).clone() : new THREE.Quaternion().setFromEuler(_e.set(a[1] * D, a[0] * D, 0));
    for (let k = 0; k < 3; k++) {
      if (k) q.multiply(_q.setFromEuler(_e.set(0, a[1 + k] * D, 0)));
      const f = new THREE.Vector3(0, 0, -1).applyQuaternion(q), d = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
      for (const s of k === 2 ? [0.3, 0.65, 1] : [0.3, 0.6, 0.9]) sai.push({ k, s, p: o.clone().addScaledVector(f, L[k] * s), r: r[k] + (r[k + 1] - r[k]) * s, d, f });
      o.addScaledVector(f, L[k]);
    }
    return sai;
  }
  // desliza a mão numa direção até a palma encostar. ini/fim em metros ao longo do eixo
  encosta(N, off, eixo, ini, fim, folga = 0.0012) {
    const v = off.clone(), s = Math.sign(fim - ini); let a = ini;
    for (; (fim - a) * s > 0; a += s * 0.001) { v.copy(off); v[eixo] += a; let bate = false; for (const p of this.palma) if (N.dist(p[0] + v.x, p[1] + v.y, p[2] + v.z, folga + 0.0011) < folga + 0.001) { bate = true; break; } if (bate) break; }
    v.copy(off); v[eixo] += a - s * 0.0004; return v;
  }
  // meio do objeto no eixo z da mão, só na altura da palma
  meio(N, y0 = -0.05, y1 = 0.0) { let a = 9, b = -9; for (const p of N.pts) if (p[1] > y0 && p[1] < y1) { a = Math.min(a, p[2]); b = Math.max(b, p[2]); } return a > b ? 0 : (a + b) / 2; }
  // borda do objeto do lado do pulso, na altura do polegar e do indicador
  borda(N, y0, y1) { let b = -9; for (const p of N.pts) if (p[1] > y0 && p[1] < y1 && p[0] > -0.06) b = Math.max(b, p[2]); return b < -1 ? 0.02 : b; }
  // fecha um dedo: as três juntas dobram juntas; quando uma falange encosta, ela e as de trás param e as da frente continuam
  fecha(N, i, off, { abre = 0, ini = [-12, 2, 2], max = [86, 100, 72], ritmo = [1, 1.2, 0.85], aperta = 2, folga = 0.0002 } = {}) {
    const a = [ini[0], abre, ini[1], ini[2]]; let livre = 0;
    for (let t = 0; t < 140 && livre < 3; t++) {
      const n = [...a]; for (let j = livre; j < 3; j++) { const q = j ? j + 1 : 0; n[q] = Math.min(max[j], a[q] + ritmo[j] * 1.3); }
      let bate = -1; for (const f of this.falanges(i, n, off)) if (f.k >= livre && N.dist(f.p.x, f.p.y, f.p.z, f.r + folga) < f.r + folga - 1e-5) bate = Math.max(bate, f.k);
      if (bate >= 0) { livre = bate + 1; continue; }
      let mexeu = false; for (let q = 0; q < 4; q++) { if (n[q] !== a[q]) mexeu = true; a[q] = n[q]; } if (!mexeu) break;
    }
    if (livre) { a[2] += aperta; a[3] += aperta; }
    return a;
  }
  // indicador no gatilho: procura os ângulos que põem a polpa no ponto pedido sem atravessar nada
  alcanca(N, i, off, alvo, { a = [-20, 60], s = [-8, 10], b = [0, 90], c = [0, 60], passo = 6, fundo = 0.0022 } = {}) {
    let bom = null, m = 9; const v = new THREE.Vector3();
    const tenta = (x, y, z, w) => { const F = this.falanges(i, [x, y, z, w], off), t = F[7]; v.copy(t.p).addScaledVector(t.d, -t.r * (i === 4 ? -1 : 1)); let e = v.distanceTo(alvo); if (e > m) return; e += Math.max(0, w - z * 0.85) * 0.0001; for (const f of F) { const d = N.dist(f.p.x, f.p.y, f.p.z, f.r); if (d < f.r - fundo) e += (f.r - fundo - d) * 3; if (e > m) return; } if (e < m) { m = e; bom = [x, y, z, w]; } };
    for (let x = a[0]; x <= a[1]; x += passo) for (let y = s[0]; y <= s[1]; y += 6) for (let z = b[0]; z <= b[1]; z += passo) for (let w = c[0]; w <= c[1]; w += passo) tenta(x, y, z, w);
    for (const q of [2.5, 1]) { const o = [...bom]; for (let x = -2; x <= 2; x++) for (let y = -1; y <= 1; y++) for (let z = -2; z <= 2; z++) for (let w = -2; w <= 2; w++) tenta(o[0] + x * q, o[1] + y * q * 1.5, Math.max(0, o[2] + z * q), Math.max(0, o[3] + w * q)); }
    return bom;
  }
  // polegar: experimenta direções da base, fecha até encostar e fica com a que mais apoia perto da pose de referência
  polegar(N, off, ref, { gira = 26, levanta = 20, aperta = -2 } = {}) {
    let bom = null, m = 1e9;
    for (let g = ref[0] - gira; g <= ref[0] + gira; g += 6.5) for (let l = ref[1] - levanta; l <= ref[1] + levanta; l += 5) {
      const a = [g, l, 4, 4]; let toca = 0, livre = 1, ruim = 0;
      for (const f of this.falanges(4, a, off)) if (f.k && N.dist(f.p.x, f.p.y, f.p.z, f.r) < f.r - 0.001) ruim = 1; if (ruim) continue;
      for (let t = 0; t < 60 && livre < 3; t++) {
        const n = [...a]; if (livre < 2) n[2] -= 1.6; n[3] -= 1.5; if (n[2] < -58) n[2] = -58; if (n[3] < -62) n[3] = -62;
        let bate = -1; for (const f of this.falanges(4, n, off)) if (f.k >= livre && N.dist(f.p.x, f.p.y, f.p.z, f.r) < f.r - 1e-5) bate = Math.max(bate, f.k);
        if (bate >= 0) { toca += bate === 2 ? 2 : 1; livre = bate + 1; continue; } if (n[2] === a[2] && n[3] === a[3]) break; a[2] = n[2]; a[3] = n[3];
      }
      const e = Math.abs(g - ref[0]) * 0.5 + Math.abs(l - ref[1]) * 0.6 + Math.abs(a[2] - ref[2]) * 0.4 + Math.abs(a[3] - ref[3]) * 0.4 + (toca ? 0 : 60) - toca * 6;
      if (e < m) { m = e; bom = a; }
    }
    if (!bom) return ref; bom = [...bom]; bom[2] += aperta; bom[3] += aperta; return bom;
  }
  // pele dos dedos já fechados, para o polegar e a outra mão desviarem deles
  soma(N, dedos, off, pol = null) {
    const poe = (i, a) => { const { p, r } = this.C[i], F = this.falanges(i, a, off); let o = p[0].clone().add(off); for (let k = 0; k < 3; k++) { const f = F.filter(x => x.k === k).pop(), fim = k === 2 ? f.p.clone() : o.clone().addScaledVector(f.f, this.C[i].L[k]); N.capsula(o, fim, r[k + 1]); o = fim; } };
    dedos.forEach((a, i) => a && poe(i, a)); if (pol) poe(4, pol); return N;
  }
}
export const emPose = (dedos, pol) => ({ d: dedos.map(f => f.map(a => a * D)), t: pol.map(a => a * D) });
