// Facas modeladas por código: Piranha, Karambit, Butterfly e Presas Gêmeas (uma em cada mão). Cada uma tem peças móveis e a própria manobra.
// Referencial da mão: origem na empunhadura, frente -Z, cabo de pé em +Y. O servidor só sabe que é "a faca": o modelo não muda dano nem alcance.
import * as THREE from 'three';
import { Peca, caixa, perfil, torno } from './forma.js';
import { matPintado } from './skins.js';
import { CAMOS } from '../shared/weapons.js';

// Zonas: 0 lâmina (recebe a pintura) | 1 cabo | 2 detalhe vivo | 3 metal | 4 borracha | 6 fio
const PAL = [[0x3f5166, 0.6], [0xffb52e, 0.5], [0x8793a1, 0.34, 0.55], [0x27313d, 0.85], [0xff3b30, 0.4, 0, 2.2], [0xf1f5f7, 0.2, 0.45], [0x2b4a5e, 0.12, 0.3]];
const roda = (r, cx = 0, cy = 0, n = 22) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
const curva = (pts, n = 9) => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0))).getPoints(n).map(p => [p.x, p.y]);
const pino = (r, e = 0.003) => torno([[0, e], [r * 0.75, e], [r, e * 0.5], [r, 0]], 12).rotateZ(-Math.PI / 2);
const pinos = (p, r, x, f, y, zona = 3) => { for (const s of [1, -1]) p.add(s > 0 ? pino(r) : pino(r).rotateZ(Math.PI), zona, [s * x, y, -f]); };
const geos = {}, geo = (k, fn) => (geos[k] ||= fn());

// ---------- Piranha: lâmina reta com dentes no dorso
function piranha() {
  const p = new Peca(0.1);
  p.add(perfil([[0.03, -0.012], [0.16, -0.012], [0.205, 0.004], [0.225, 0.024], [0.17, 0.021], [0.03, 0.021]], 0.0022, 0.0008), 6);
  p.add(perfil([[0.03, -0.0055], [0.155, -0.0055], [0.192, 0.008], [0.212, 0.022], [0.17, 0.0205], [0.03, 0.0205]], 0.0052, 0.0016), 0);
  for (let i = 0; i < 4; i++) p.add(perfil([[0.05 + i * 0.016, 0.019], [0.062 + i * 0.016, 0.019], [0.05 + i * 0.016, 0.028]], 0.0044, 0.001), 0);
  p.add(caixa(0.018, 0.06, 0.014, 0.004), 2, [0, 0.003, -0.026]);
  p.add(perfil([[0.02, -0.014], [0.02, 0.018], [-0.085, 0.016], [-0.1, 0.006], [-0.098, -0.02], [-0.08, -0.016], [-0.04, -0.019]], 0.024, 0.007), 1);
  for (const f of [0.0, -0.045]) p.add(perfil([[f, -0.02], [f + 0.012, -0.02], [f + 0.012, 0.021], [f, 0.021]], 0.0262, 0.003), 4);
  pinos(p, 0.005, 0.0115, -0.02, 0); pinos(p, 0.005, 0.0115, -0.065, 0);
  return p.junta();
}
// ---------- Karambit: garra com argola no fim do cabo
const ARGOLA = [0.006, -0.1];
function karambit() {
  const p = new Peca(0.1);
  const dorso = curva([[-0.013, 0.018], [-0.013, 0.05], [0.0, 0.088], [0.032, 0.117], [0.078, 0.122]]), fio = curva([[0.078, 0.122], [0.046, 0.098], [0.026, 0.07], [0.018, 0.042], [0.017, 0.018]]);
  p.add(perfil([...dorso, ...fio.slice(1)], 0.0022, 0.0007), 6);
  const fio2 = curva([[0.064, 0.1195], [0.034, 0.099], [0.0155, 0.071], [0.0085, 0.043], [0.0085, 0.018]]);
  p.add(perfil([...dorso.slice(0, -1), ...fio2], 0.0056, 0.0016, [roda(0.0036, -0.002, 0.046, 12), roda(0.0028, 0.004, 0.065, 12)]), 0);
  p.add(perfil([[-0.018, 0.012], [0.022, 0.012], [0.026, 0.017], [0.02, 0.023], [-0.016, 0.023]], 0.021, 0.004), 2);   // guarda
  p.add(perfil([...curva([[-0.015, 0.014], [-0.012, -0.02], [-0.015, -0.055], [-0.01, -0.084]], 7), ...curva([[0.016, -0.084], [0.011, -0.062], [0.016, -0.045], [0.011, -0.028], [0.0165, -0.01], [0.014, 0.014]], 11)], 0.021, 0.006), 1);
  for (const y of [-0.005, -0.03, -0.055]) p.add(perfil([[-0.013, y], [0.011, y + 0.003], [0.011, y + 0.009], [-0.013, y + 0.006]], 0.0228, 0.0025), 4);
  p.add(perfil(roda(0.0225, ...ARGOLA), 0.0095, 0.0026, [roda(0.0142, ...ARGOLA)]), 3);
  pinos(p, 0.0042, 0.0102, 0, -0.018, 2); pinos(p, 0.0042, 0.0102, 0, -0.068, 2);
  return p.junta();
}
// ---------- Butterfly: lâmina e dois cabos, cada um no seu pino
const PINO = 0.0086;
function laminaB() {
  const p = new Peca(0.1);
  p.add(perfil([[-0.0115, 0.012], [-0.0115, 0.085], [-0.002, 0.124], [0.0115, 0.1], [0.0115, 0.012]], 0.0022, 0.0007), 6);
  p.add(perfil([[-0.011, -0.006], [-0.011, 0.084], [-0.003, 0.114], [0.0045, 0.092], [0.0045, 0.02], [0.011, 0.012], [0.011, -0.006]], 0.0052, 0.0014, [0.03, 0.048, 0.066].map((y, i) => roda(0.0034 - i * 0.0005, -0.003, y, 12))), 0);
  return p.junta();
}
// cabo em canal (duas talas), pendurado do pino em y = 0
function caboB(lado) {
  const p = new Peca(0.1), w = 0.0076;
  const tala = () => perfil([[-w, 0.0065], [w, 0.0065], [w * 0.86, -0.03], [w, -0.06], [w * 0.95, -0.11], [w * 0.4, -0.118], [-w, -0.118]].map(([a, b]) => [a * lado, b]), 0.0048, 0.0016, [-0.026, -0.05, -0.074, -0.096].map((y, i) => roda(0.0041 - i * 0.0004, 0, y, 12)));
  for (const s of [1, -1]) p.add(tala(), 1, [s * 0.0056, 0, 0]);
  p.add(caixa(0.013, 0.008, 0.013, 0.002), 2, [0, -0.1135, 0]); p.add(caixa(0.0066, 0.092, 0.003, 0.001), 3, [0, -0.06, lado * 0.0052]);
  pinos(p, 0.0046, 0.0076, 0, 0, 3);
  if (lado > 0) p.add(caixa(0.004, 0.015, 0.0045, 0.0012), 2, [0, -0.124, 0]);   // trava
  return p.junta();
}

// ---------- Presas Gêmeas: lâmina em forma de presa, vazada, com guarda de soco protegendo os dedos
function presa() {
  const p = new Peca(0.1);
  const dorso = curva([[-0.015, 0.012], [-0.019, 0.05], [-0.013, 0.092], [0.006, 0.128], [0.036, 0.158]], 12), fio = curva([[0.036, 0.158], [0.027, 0.124], [0.0165, 0.094], [0.0135, 0.066], [0.02, 0.044]], 12);
  p.add(perfil([...dorso, ...fio.slice(1), [0.0115, 0.036], [0.0165, 0.012]], 0.0022, 0.0007, [roda(0.0052, -0.0035, 0.05, 14), roda(0.0042, -0.001, 0.071, 14), roda(0.0032, 0.005, 0.0895, 12)]), 6);
  const fio2 = curva([[0.0245, 0.146], [0.0165, 0.121], [0.0075, 0.094], [0.0045, 0.067], [0.009, 0.044]], 12);
  p.add(perfil([...dorso.slice(0, -1), ...fio2, [0.004, 0.036], [0.01, 0.012]], 0.0062, 0.0018, [roda(0.0058, -0.0035, 0.05, 14), roda(0.0048, -0.001, 0.071, 14)]), 0);
  for (let i = 0; i < 3; i++) p.add(perfil([[-0.0165 - i * 0.0004, 0.03 + i * 0.012], [-0.024, 0.036 + i * 0.012], [-0.0165 - i * 0.0002, 0.039 + i * 0.012]], 0.005, 0.0012), 0);   // dentes do dorso
  p.add(perfil([[-0.021, 0.007], [0.047, 0.004], [0.051, 0.0125], [0.026, 0.0185], [-0.018, 0.019]], 0.02, 0.0045), 3);   // guarda
  // arco de soco: três gomos com ponta, por fora dos dedos
  p.add(perfil([[0.0415, 0.009], [0.0505, 0.009], [0.0535, -0.008], [0.0585, -0.019], [0.0535, -0.03], [0.0585, -0.043], [0.053, -0.056], [0.0555, -0.069], [0.044, -0.0865], [0.012, -0.0965], [0.012, -0.0875], [0.037, -0.0785], [0.0435, -0.064], [0.0435, -0.012]], 0.0125, 0.0036), 1);
  p.add(perfil([[0.0515, -0.004], [0.0535, -0.008], [0.0545, -0.062], [0.0515, -0.066]], 0.0036, 0.0008), 5);   // filete de luz no arco
  p.add(perfil([...curva([[-0.0145, 0.012], [-0.012, -0.018], [-0.0155, -0.05], [-0.0105, -0.09]], 8), ...curva([[0.0145, -0.09], [0.0115, -0.064], [0.016, -0.046], [0.0115, -0.028], [0.0165, -0.01], [0.014, 0.012]], 11)], 0.0215, 0.0062), 4);
  for (const s of [1, -1]) { p.add(perfil([[-0.0085, 0.002], [0.0075, 0.002], [0.0055, -0.034], [0.008, -0.052], [0.004, -0.076], [-0.007, -0.076], [-0.009, -0.045]], 0.003, 0.001), 1, [s * 0.0106, 0, 0]); p.add(perfil([[-0.0012, -0.008], [0.0012, -0.008], [0.0012, -0.066], [-0.0012, -0.066]], 0.0012, 0.0002), 5, [s * 0.0124, 0, 0]); }
  p.add(perfil([[-0.013, -0.084], [0.014, -0.084], [0.011, -0.099], [0.0, -0.118], [-0.0095, -0.099]], 0.019, 0.005), 3);   // pomo em ponta
  pinos(p, 0.0036, 0.0118, 0, -0.002, 2); pinos(p, 0.0036, 0.0118, 0, -0.072, 2);
  return p.junta();
}

const suave = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
const trilho = (tr, t) => { let i = 0; while (i < tr.length - 2 && t >= tr[i + 1][0]) i++; const a = tr[i], b = tr[i + 1]; return a[1] + (b[1] - a[1]) * suave((t - a[0]) / (b[0] - a[0])); };
// a mesma trilha sem parar em cada quadro-chave: a velocidade é contínua e o gesto toma impulso antes e passa um pouco depois
const embala = (tr, t) => { const n = tr.length; let i = 0; while (i < n - 2 && t >= tr[i + 1][0]) i++; const a = tr[i], b = tr[i + 1], z = tr[i - 1], c = tr[i + 2], h = b[0] - a[0], k = Math.max(0, Math.min(1, (t - a[0]) / h)), k2 = k * k, k3 = k2 * k, ma = z ? (b[1] - z[1]) / (b[0] - z[0]) * h * 0.8 : 0, mb = c ? (c[1] - a[1]) / (c[0] - a[0]) * h * 0.8 : 0; return (2 * k3 - 3 * k2 + 1) * a[1] + (k3 - 2 * k2 + k) * ma + (3 * k2 - 2 * k3) * b[1] + (k3 - k2) * mb; };
const VOLTA = Math.PI * 2;
// manobras: solta = faca fora do punho (0 a 1); giro = voltas; abre = butterfly aberta (1) ou fechada (0)
const MANOBRA = {
  piranha: { saca: { solta: [[0, 0.6], [0.45, 0], [1, 0]], giro: [[0, -1], [0.5, 0], [1, 0]] }, mostra: { solta: [[0, 0], [0.3, 0], [0.38, 1], [0.62, 1], [0.7, 0], [1, 0]], giro: [[0, 0], [0.34, 0], [0.68, 2], [1, 2]] } },
  karambit: { saca: { solta: [[0, 1], [0.62, 1], [0.85, 0], [1, 0]], giro: [[0, -2.5], [0.8, 0], [1, 0]] }, mostra: { solta: [[0, 0], [0.12, 0], [0.22, 1], [0.8, 1], [0.92, 0], [1, 0]], giro: [[0, 0], [0.14, 0], [0.42, 3], [0.5, 2.85], [0.84, -1], [1, -1]] } },
  butterfly: { saca: { solta: [[0, 1], [0.6, 1], [0.85, 0], [1, 0]], giro: [[0, 0], [1, 0]], abre: [[0, 0], [0.3, 1], [0.5, 0.25], [0.74, 1], [1, 1]] },
    mostra: { solta: [[0, 0], [0.1, 1], [0.86, 1], [0.96, 0], [1, 0]], giro: [[0, 0], [0.36, 0], [0.58, 1], [1, 1]], abre: [[0, 1], [0.1, 1], [0.24, 0], [0.36, 1], [0.58, 1], [0.7, 0], [0.82, 1], [1, 1]] } },
};
MANOBRA.gemeas = { saca: { solta: [[0, 0.9], [0.5, 0.7], [0.8, 0], [1, 0]], giro: [[0, -1.5], [0.74, 0], [1, 0]] }, mostra: { solta: [[0, 0], [0.3, 0], [0.37, 1], [0.7, 1], [0.79, 0], [1, 0]], giro: [[0, 0], [0.32, 0], [0.54, 2], [0.76, 3], [1, 3]] } };
const IDS = ['piranha', 'karambit', 'butterfly', 'gemeas'], EX = new THREE.Vector3(1, 0, 0), EZ = new THREE.Vector3(0, 0, 1), EY = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Quaternion(), _b = new THREE.Quaternion();

export function montaFaca(cm = 0, f = 0) {
  const id = IDS[f] || IDS[0], camo = CAMOS[cm] || CAMOS[0];
  const m = matPintado(camo.color != null ? camo : { pat: 'solido', cols: [0xb7c5cf], metal: 0.5 }, PAL, { aspereza: 0.4, vfx: true });
  const raiz = new THREE.Group(), eixo = new THREE.Group(), conj = new THREE.Group(); raiz.add(eixo); eixo.add(conj);
  let lam = null, cabo2 = null, base = new THREE.Quaternion(), pSegura = new THREE.Vector3(), pSolta = new THREE.Vector3(), qSolta = new THREE.Quaternion(), eixoGiro = EZ;
  if (id === 'piranha') {
    const o = new THREE.Mesh(geo('piranha', piranha), m); conj.add(o);
    pSegura.set(0.003, 0.012, 0); pSolta.set(0.004, 0.1, -0.02); base.setFromAxisAngle(EX, 1.42);   // cabo de pé dentro do punho, lâmina para cima
    qSolta.copy(base); eixoGiro = EX;
  } else if (id === 'karambit') {   // gira em volta da argola, com o indicador passando por dentro dela
    const o = new THREE.Mesh(geo('karambit', karambit), m); conj.add(o); o.position.set(0, -ARGOLA[1], ARGOLA[0]);
    pSegura.set(0.002, ARGOLA[1] + 0.012, -ARGOLA[0] + 0.004); pSolta.set(0.03, 0.012, -0.074); base.setFromAxisAngle(EX, -0.14); qSolta.setFromAxisAngle(EY, Math.PI / 2);
  } else if (id === 'gemeas') {
    conj.add(new THREE.Mesh(geo('presa', presa), m)); pSegura.set(0.003, 0.03, -0.004); pSolta.set(0.002, 0.05, -0.036); base.setFromAxisAngle(EX, -0.2); qSolta.setFromAxisAngle(EY, 0.2); eixoGiro = EX;
  } else {
    const c1 = new THREE.Mesh(geo('cabo1', () => caboB(-1)), m), c2 = new THREE.Mesh(geo('cabo2', () => caboB(1)), m), l = new THREE.Mesh(geo('laminaB', laminaB), m);
    lam = new THREE.Group(); cabo2 = new THREE.Group(); c1.position.z = PINO; lam.position.z = PINO; l.position.z = -PINO; cabo2.position.z = -2 * PINO;
    cabo2.add(c2); lam.add(l, cabo2); conj.add(c1, lam);
    pSegura.set(0.003, 0.026, -0.006); pSolta.set(-0.006, 0.066, -0.026); base.setFromAxisAngle(EX, -0.14); qSolta.setFromAxisAngle(EY, 0.55);
  }
  const u = raiz.userData;
  // a segunda lâmina é uma cópia com eixo próprio: na 1ª pessoa vai na mão esquerda (viewmodel.js), na 3ª segue o osso dela (rig.js)
  const par = id === 'gemeas' ? new THREE.Group() : null, eixo2 = par && new THREE.Group(); if (par) { par.add(eixo2); eixo2.add(new THREE.Mesh(geo('presa', presa), m)); par.userData.posa = () => {}; }
  // k de 0 a 1 percorre a manobra; tipo: 'saca' ou 'mostra'. Fora disso (k = 1) a faca fica firme no punho.
  u.posa = (k, tipo = 'mostra') => {
    const mn = MANOBRA[id][tipo], s = k >= 1 ? 0 : trilho(mn.solta, k), g = k >= 1 ? 0 : embala(mn.giro, k) * VOLTA, ab = k >= 1 || !mn.abre ? 1 : Math.max(-0.02, Math.min(1.02, embala(mn.abre, k)));
    eixo.position.lerpVectors(pSegura, pSolta, s);
    eixo.quaternion.slerpQuaternions(base, qSolta, s); _a.setFromAxisAngle(eixoGiro, g); eixo.quaternion.premultiply(_a);
    if (u.inclina) eixo.quaternion.premultiply(_b.setFromAxisAngle(EX, u.inclina * (1 - s)));
    if (lam) lam.rotation.x = cabo2.rotation.x = (1 - ab) * Math.PI;
    if (par) {   // a esquerda faz a mesma manobra um tempo depois
      const k2 = k >= 1 ? 1 : Math.max(0, k - (tipo === 'saca' ? 0.06 : 0.045)), s2 = k2 >= 1 ? 0 : trilho(mn.solta, k2), g2 = k2 >= 1 ? 0 : embala(mn.giro, k2) * VOLTA;
      eixo2.position.lerpVectors(pSegura, pSolta, s2); eixo2.quaternion.slerpQuaternions(base, qSolta, s2).premultiply(_a.setFromAxisAngle(EX, g2)); if (u.inclina) eixo2.quaternion.premultiply(_b.setFromAxisAngle(EX, u.inclina * (1 - s2))); u.solta2 = s2;
    }
    u.solta = s; u.giro = g;
  };
  u.pts = { fore: [0, -0.05, 0.03], muzzle: [0, 0.08, -0.12], sight: [0, 0.03, 0], mag: [0, 0, 0], port: [0, 0, 0] };
  Object.assign(u, { mats: [m], len: 0.32, pistola: true, faca: IDS.indexOf(id), inclina: 0, eixo, eixo2, par, noDedo: id === 'karambit' });   // karambit: a 1ª pessoa prende a argola no indicador
  u.posa(1);
  return raiz;
}
