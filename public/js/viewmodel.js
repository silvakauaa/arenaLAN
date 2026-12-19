// Arma em 1ª pessoa: arma e luvas modeladas por código, animadas com molas (recuo, peso) e quadros-chave (recarga, inspeção).
// Tudo vive no espaço da câmera da arma (vmScene). Ponto importante: o recuo nunca tira a mira do centro da tela.
import * as THREE from 'three';
import { vmScene, vmCamera, camera } from './world.js';
import { WEAPONS, SKINS, CAMOS } from '../shared/weapons.js';
import { clamp, damp, lerp, rand } from './state.js';
import { Peca, caixa, osso, tubo, torno } from './forma.js';
import { matPintado } from './skins.js';
import { efeitoArma, arruma } from './efeitos.js';
import { montaArma } from './armas3d.js';

export const VM = { root: new THREE.Group(), guns: new Map(), cur: -1, flash: null, flashT: 0 };
vmScene.add(VM.root);
export const FP = { holder: null, dir: null, esq: null, bracoD: null, bracoE: null, skin: 0, camo: 0, faca: 0, facaCm: 0, at: [0, 0, 0], arma: null };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- Luvas e mangas. Zonas: 0 manga (estampa) | 1 luva | 2 detalhe vivo | 3 punho | 4 palma
function dedo(p, zona, pts, r0, r1) { for (let i = 0; i < pts.length - 1; i++) { const n = pts.length - 1; p.add(osso(pts[i], pts[i + 1], lerp(r0, r1, i / n), lerp(r0, r1, (i + 1) / n), 12), zona); } }
// mão direita fechada na empunhadura (origem = empunhadura da arma)
function maoDireita() {
  const p = new Peca(0.2);
  p.add(tubo([
    { c: [0.02, 0.012, 0.052], rx: 0.013, rz: 0.018, ex: 2.6 }, { c: [0.0265, 0.0, 0.056], rx: 0.0165, rz: 0.029, ex: 2.8 }, { c: [0.0285, -0.035, 0.062], rx: 0.0165, rz: 0.032, ex: 2.8 },
    { c: [0.028, -0.066, 0.07], rx: 0.0155, rz: 0.029, ex: 2.8 }, { c: [0.026, -0.082, 0.077], rx: 0.012, rz: 0.02, ex: 2.4 }], 12), 1);
  dedo(p, 1, [[0.034, 0.0, 0.036], [0.0325, 0.004, -0.002], [0.017, -0.002, -0.0265], [0.004, -0.004, -0.0335]], 0.0108, 0.0084);   // indicador no gatilho
  for (const [y, z, r] of [[-0.0245, 0, 0.0108], [-0.046, 0.004, 0.0105], [-0.0665, 0.011, 0.0096]])
    dedo(p, 1, [[0.034, y + 0.004, 0.038 + z], [0.0285, y, 0.0 + z], [0.005, y - 0.001, -0.0085 + z], [-0.0215, y, 0.002 + z], [-0.0255, y + 0.001, 0.021 + z]], r, r * 0.86);
  dedo(p, 1, [[0.016, 0.004, 0.072], [-0.012, 0.0115, 0.069], [-0.0265, 0.0095, 0.042], [-0.0285, 0.005, 0.015]], 0.0135, 0.0095);   // polegar
  // placa no dorso e proteção nos nós: o detalhe vivo da luva
  p.add(caixa(0.007, 0.05, 0.034, 0.003), 3, [0.0455, -0.032, 0.066], [0.2, 0, 0]);
  p.add(caixa(0.006, 0.012, 0.022, 0.0025), 2, [0.0492, -0.02, 0.0645], [0.2, 0, 0]);
  for (const [y, z] of [[0.003, 0.032], [-0.021, 0.034], [-0.043, 0.038], [-0.063, 0.045]]) p.add(caixa(0.008, 0.0135, 0.016, 0.0035), 3, [0.0425, y, z], [0.2, 0, 0]);
  return p.junta();
}
// punho fechado no cabo da faca: os quatro dedos dão a volta, encostam na palma, e o polegar trava por cima do indicador
function maoFaca() {
  const p = new Peca(0.2);
  p.add(tubo([
    { c: [0.016, 0.016, 0.046], rx: 0.015, rz: 0.019, ex: 2.5 }, { c: [0.021, 0.002, 0.047], rx: 0.0205, rz: 0.028, ex: 2.8 }, { c: [0.0225, -0.03, 0.05], rx: 0.0215, rz: 0.031, ex: 2.8 },
    { c: [0.021, -0.058, 0.056], rx: 0.02, rz: 0.029, ex: 2.8 }, { c: [0.02, -0.077, 0.064], rx: 0.015, rz: 0.021, ex: 2.4 }], 18), 1);
  p.add(osso([0.004, 0.0, 0.05], [0.006, -0.05, 0.055], 0.0185, 0.0165, 12), 4);   // almofada da palma, atrás do cabo
  for (const [y, r, k] of [[0.0015, 0.0116, 0], [-0.0205, 0.0119, 0.0012], [-0.0423, 0.0115, 0.0005], [-0.0625, 0.0104, -0.002]]) {
    const pts = [[0.0355, y + 0.002, 0.03], [0.0345, y + 0.001, -0.004 - k], [0.019, y, -0.0255 - k], [-0.006, y - 0.0005, -0.0285 - k], [-0.0235, y - 0.001, -0.0125], [-0.0245, y - 0.001, 0.009], [-0.0135, y, 0.0235]];
    dedo(p, 1, pts, r, r * 0.88);
    p.add(osso([0.0375, y + 0.002, 0.0285], [0.0365, y + 0.0015, 0.004], r * 0.82, r * 0.74, 10), 3);   // reforço de couro no primeiro osso do dedo
  }
  dedo(p, 1, [[0.012, 0.013, 0.058], [-0.012, 0.0175, 0.046], [-0.0285, 0.0165, 0.024], [-0.0345, 0.0105, 0.001], [-0.0285, 0.0055, -0.0165]], 0.0142, 0.0102);
  p.add(osso([0.0395, -0.012, 0.052], [0.0395, -0.044, 0.056], 0.0055, 0.005, 10), 3); p.add(osso([0.0425, -0.02, 0.0525], [0.0425, -0.034, 0.0545], 0.0035, 0.0035, 8), 2);
  return p.junta();
}
// mão da manobra: indicador esticado para a frente (a argola do karambit gira nele), os outros dedos recolhidos
function maoGira() {
  const p = new Peca(0.2);
  p.add(tubo([
    { c: [0.02, 0.012, 0.052], rx: 0.013, rz: 0.018, ex: 2.6 }, { c: [0.0265, 0.0, 0.056], rx: 0.0165, rz: 0.029, ex: 2.8 }, { c: [0.0285, -0.035, 0.062], rx: 0.0165, rz: 0.032, ex: 2.8 },
    { c: [0.028, -0.066, 0.07], rx: 0.0155, rz: 0.029, ex: 2.8 }, { c: [0.026, -0.082, 0.077], rx: 0.012, rz: 0.02, ex: 2.4 }], 12), 1);
  dedo(p, 1, [[0.034, 0.002, 0.036], [0.034, 0.01, -0.006], [0.0315, 0.0125, -0.046], [0.03, 0.01, -0.085]], 0.0112, 0.0084);
  for (const [y, z, r] of [[-0.0245, 0.004, 0.0108], [-0.046, 0.008, 0.0105], [-0.0665, 0.015, 0.0096]])
    dedo(p, 1, [[0.034, y + 0.004, 0.038 + z], [0.027, y, 0.004 + z], [0.008, y - 0.001, 0.0 + z], [-0.004, y, 0.018 + z], [0.003, y + 0.001, 0.034 + z]], r, r * 0.86);
  dedo(p, 1, [[0.016, 0.004, 0.072], [-0.008, 0.018, 0.064], [-0.014, 0.026, 0.038], [-0.008, 0.03, 0.014]], 0.0135, 0.0095);
  p.add(caixa(0.007, 0.05, 0.034, 0.003), 3, [0.0455, -0.032, 0.066], [0.2, 0, 0]); p.add(caixa(0.006, 0.012, 0.022, 0.0025), 2, [0.0492, -0.02, 0.0645], [0.2, 0, 0]);
  for (const [y, z] of [[0.003, 0.032], [-0.021, 0.034], [-0.043, 0.038], [-0.063, 0.045]]) p.add(caixa(0.008, 0.0135, 0.016, 0.0035), 3, [0.0425, y, z], [0.2, 0, 0]);
  return p.junta();
}
// mão esquerda em concha sob o guarda-mão (origem = face de baixo do guarda-mão)
function maoEsquerda() {
  const p = new Peca(0.2);
  p.add(tubo([
    { c: [-0.012, -0.015, -0.046], rx: 0.02, rz: 0.011, u: [0.94, -0.34, 0], w: [0.34, 0.94, 0], ex: 2.6 }, { c: [-0.0145, -0.0165, -0.03], rx: 0.027, rz: 0.0145, u: [0.94, -0.34, 0], w: [0.34, 0.94, 0], ex: 2.8 },
    { c: [-0.018, -0.0165, 0.005], rx: 0.028, rz: 0.0165, u: [0.92, -0.4, 0], w: [0.4, 0.92, 0], ex: 2.8 }, { c: [-0.024, -0.0185, 0.036], rx: 0.026, rz: 0.0165, u: [0.9, -0.44, 0], w: [0.44, 0.9, 0], ex: 2.6 },
    { c: [-0.03, -0.023, 0.054], rx: 0.021, rz: 0.0155, u: [0.88, -0.47, 0], w: [0.47, 0.88, 0], ex: 2.3 }], 12), 1);
  for (const [z, r, k] of [[-0.0365, 0.0102, 0], [-0.0145, 0.0108, 0.004], [0.0075, 0.0104, 0.002], [0.028, 0.0093, -0.005]])
    dedo(p, 1, [[0.0, -0.0135, z], [0.026, -0.0095, z - 0.002], [0.038, 0.0115, z - 0.005], [0.0365, 0.035 + k, z - 0.008]], r, r * 0.86);
  dedo(p, 1, [[-0.032, -0.012, 0.032], [-0.0405, 0.009, 0.008], [-0.0385, 0.027, -0.014], [-0.036, 0.035, -0.034]], 0.0135, 0.0092);
  p.add(caixa(0.036, 0.007, 0.046, 0.003), 3, [-0.022, -0.0325, 0.006], [0, 0, -0.41]);
  p.add(caixa(0.013, 0.006, 0.024, 0.0025), 2, [-0.0235, -0.0365, 0.004], [0, 0, -0.41]);
  p.add(caixa(0.011, 0.01, 0.016, 0.0035), 3, [-0.046, 0.012, 0.004], [0.3, 0, 0.2]);
  return p.junta();
}
// antebraço ao longo de +Z, do punho (z=0) ao cotovelo, fora da tela
function antebraco() {
  const p = new Peca(0.26), an = (z, r, e = 1) => ({ c: [0, 0, z], rx: r, rz: r * e, u: [1, 0, 0], w: [0, 1, 0] });
  p.add(tubo([an(-0.026, 0.0215, 0.85), an(-0.008, 0.0245, 0.88), an(0.012, 0.0265, 0.9), an(0.04, 0.0305, 0.93)], 16, false), 1);
  p.add(tubo([an(0.006, 0.0305, 0.92), an(0.01, 0.0325, 0.92), an(0.03, 0.0345, 0.93), an(0.034, 0.0325, 0.93)], 16), 3);
  p.add(tubo([an(0.0165, 0.0338, 0.925), an(0.018, 0.0348, 0.925), an(0.0225, 0.0353, 0.925), an(0.024, 0.0343, 0.925)], 16), 2);
  p.add(tubo([an(0.04, 0.034, 0.95), an(0.046, 0.0395, 0.95), an(0.058, 0.0405, 0.95), an(0.064, 0.038, 0.95), an(0.1, 0.0405), an(0.19, 0.047), an(0.3, 0.053), an(0.46, 0.058)], 16), 0);
  return p.junta();
}
const geos = {};
const geo = (k, fn) => (geos[k] ||= fn());

// clarão: estrela desenhada por código
const texClarao = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.translate(64, 64);
  for (let i = 0; i < 6; i++) {
    const L = i % 2 ? 34 : 60, w = i % 2 ? 9 : 12; g.save(); g.rotate(i / 6 * 6.283 + (i % 2 ? 0.2 : 0));
    const gr = g.createLinearGradient(0, 0, L, 0); gr.addColorStop(0, 'rgba(255,214,120,1)'); gr.addColorStop(0.6, 'rgba(255,150,50,.75)'); gr.addColorStop(1, 'rgba(255,110,30,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, -w); g.quadraticCurveTo(L * 0.5, -w * 0.5, L, 0); g.quadraticCurveTo(L * 0.5, w * 0.5, 0, w); g.fill(); g.restore();
  }
  const r = g.createRadialGradient(0, 0, 0, 0, 0, 30); r.addColorStop(0, '#fff'); r.addColorStop(0.4, 'rgba(255,240,190,.95)'); r.addColorStop(1, 'rgba(255,170,60,0)'); g.fillStyle = r; g.fillRect(-64, -64, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
VM.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: texClarao, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
VM.flash.visible = false; VM.flash.scale.setScalar(0.2);

// ---------- Montagem
function vesteBracos(sk) {
  const skin = SKINS[sk] || SKINS[0], vivo = skin.cols[1] ?? 0xffb52e, luva = new THREE.Color(skin.joints).lerp(new THREE.Color(0x7d8ca0), 0.62);
  const m = matPintado(skin, [[luva, 0.72], [vivo === skin.cols[0] ? 0xffb52e : vivo, 0.5], [luva.clone().multiplyScalar(0.55), 0.6], [0x2c343e, 0.85]], { aspereza: 0.82 });
  FP.matBraco?.dispose(); FP.matBraco = m; FP.skin = sk;
  for (const k of ['dir', 'esq', 'bracoD', 'bracoE']) if (FP[k]) FP[k].material = m;
}
const malha = g => { const m = new THREE.Mesh(g); m.frustumCulled = false; return m; };
export function buildViewmodels() {
  FP.holder = new THREE.Group(); VM.root.add(FP.holder);
  FP.dir = malha(geo('dir', maoDireita)); FP.esq = malha(geo('esq', maoEsquerda)); FP.holder.add(FP.dir, FP.esq);
  FP.bracoD = malha(geo('braco', antebraco)); FP.bracoE = malha(geo('braco', antebraco)); VM.root.add(FP.bracoD, FP.bracoE);
  vesteBracos(0);
}
export function setFirstPersonLook(skin, camo, at = [0, 0, 0], faca = 0, facaCm = 0) {
  if (skin !== FP.skin) vesteBracos(skin);
  if (camo !== FP.camo || faca !== FP.faca || facaCm !== FP.facaCm || String(at) !== String(FP.at)) {
    for (const g of VM.guns.values()) { g.parent?.remove(g); g.userData.mats.forEach(m => m.dispose()); }
    VM.guns.clear(); FP.camo = camo; FP.faca = faca; FP.facaCm = facaCm; FP.at = [...at]; FP.arma = null;
  }
  if (VM.cur >= 0) showWeapon(VM.cur);
}
// rotação da mão esquerda nas pistolas: palma no lado esquerdo, por cima da direita
const qPistola = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, -1), V(1, 0, 0), V(0, -1, 0)));
export function showWeapon(i) {
  const W = WEAPONS[i]; VM.cur = i;
  let g = VM.guns.get(i);
  if (!g) {
    g = montaArma(W.id, W.id === 'faca' ? FP.facaCm : FP.camo, W.slot === 0 ? FP.at : null, FP.faca);
    g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = false; o.frustumCulled = false; } });
    VM.guns.set(i, g);
  }
  for (const o of VM.guns.values()) if (o !== g) o.parent?.remove(o);
  FP.holder.add(g); FP.arma = g;
  const u = g.userData;
  u.muzzle.add(VM.flash); VM.flash.position.set(0, 0, -0.03);
  FP.baseE = u.pistola ? V(-0.018, -0.052, 0.028) : V(...u.pts.fore); if (!u.pistola) FP.baseE.y -= u.vertical ? 0.012 : 0.004;
  FP.esq.visible = FP.bracoE.visible = W.id !== 'faca'; E.saque = 0;
  pente.o && (VM.root.remove(pente.o), pente.o = null);
}

// ---------- Molas: x = valor, v = velocidade; k = rigidez, c = amortecimento
class Mola { constructor(k, c) { this.k = k; this.c = c; this.x = this.v = 0; }
  passo(dt) { const n = Math.ceil(dt / 0.006), h = dt / n; for (let i = 0; i < n; i++) { this.v += (-this.k * this.x - this.c * this.v) * h; this.x += this.v * h; } return this.x; } }
const M = { z: new Mola(420, 26), rx: new Mola(300, 20), ry: new Mola(260, 19), rz: new Mola(210, 15), y: new Mola(240, 20), chao: new Mola(170, 17) };
const E = { sx: 0, sy: 0, bob: 0, corre: 0, inc: 0, baixa: 0, desliza: 0, bomba: 0, bombaT: 0.5, k: 0, fer: 0, ultimaR: -1 };
// personalidade do coice por arma: [para trás, sobe o cano, torce, solavanco]
const COICE = { fuzil: [1, 1, 1], smg: [0.65, 0.6, 1.3], compacta: [0.5, 0.5, 1.5], metralhadora: [1.25, 0.8, 1.2], rajada: [0.9, 0.9, 0.6], escopeta: [2.6, 2.6, 1.6], dmr: [1.8, 1.7, 0.8], sniper: [2.9, 2.4, 1], pistola: [0.9, 2.2, 0.8], revolver: [1.5, 4, 1.2], faca: [0, 0, 0] };
export function vmKick(W) {
  const [a, b, c] = COICE[W.id] || COICE.fuzil, r = () => rand(0.82, 1.18);
  M.z.v += 1.05 * a * r(); M.rx.v += 0.95 * b * r(); M.ry.v += rand(-0.5, 0.5) * c; M.rz.v += (rand(-1, 1) + 0.35) * 0.85 * c; M.y.v += 0.1 * b;
  E.fer = 0.07;
  if (W.id === 'escopeta') E.bomba = E.bombaT = 0.5; if (W.id === 'sniper') E.bomba = E.bombaT = 0.8; if (W.id === 'revolver') E.tambA = (E.tambA || 0) + 1.0472;
}
export function muzzleFlash() {
  const abafa = FP.arma?.userData.abafado;
  VM.flashT = abafa ? 0.022 : 0.042; VM.flash.visible = true; VM.flash.material.rotation = rand(0, 6.28); VM.flash.scale.setScalar(abafa ? 0.07 : rand(0.17, 0.27)); VM.flash.material.opacity = abafa ? 0.5 : 1;
}

// ---------- Quadros-chave: [[t, valores...], ...] com transição suave
const suave = k => k * k * (3 - 2 * k);
function chave(tr, t, out) {
  let i = 0; while (i < tr.length - 2 && t >= tr[i + 1][0]) i++;
  const a = tr[i], b = tr[i + 1], k = suave(clamp((t - a[0]) / (b[0] - a[0]), 0, 1));
  for (let j = 1; j < a.length; j++) out[j - 1] = a[j] + (b[j] - a[j]) * k;
  return out;
}
// pose da arma na recarga: [x, y, z, rx, ry, rz]. Sons em player.js: 0.12 pente sai, 0.6 encaixa, 0.85 ferrolho.
const POSE_TATICA = [[0, 0, 0, 0, 0, 0, 0], [0.09, -0.02, 0.028, 0.02, 0.2, 0.1, -0.42], [0.13, -0.02, 0.012, 0.02, 0.15, 0.1, -0.46], [0.2, -0.02, 0.026, 0.02, 0.23, 0.12, -0.4], [0.5, -0.022, 0.03, 0.02, 0.25, 0.13, -0.42],
  [0.575, -0.022, 0.022, 0.02, 0.2, 0.12, -0.4], [0.61, -0.02, 0.048, 0.02, 0.3, 0.1, -0.36], [0.7, -0.012, 0.022, 0.015, 0.15, 0.06, -0.22], [0.86, 0.002, -0.006, -0.004, -0.03, -0.01, 0.03], [1, 0, 0, 0, 0, 0, 0]];
const POSE_VAZIA = [...POSE_TATICA.slice(0, 7), [0.72, -0.02, 0.02, 0.03, 0.12, 0.14, 0.16], [0.8, -0.02, 0.016, 0.035, 0.1, 0.16, 0.2], [0.85, -0.018, 0.012, 0.052, 0.06, 0.14, 0.22], [0.885, -0.012, 0.014, 0.012, 0.13, 0.08, 0.12], [1, 0, 0, 0, 0, 0, 0]];
// mão esquerda: [quanto vai ao pente, desce, quanto vai à alavanca, puxada da alavanca]
const MAO_TATICA = [[0, 0, 0, 0, 0], [0.085, 1, 0, 0, 0], [0.13, 1, 0.06, 0, 0], [0.28, 1, 1, 0, 0], [0.4, 1, 1, 0, 0], [0.56, 1, 0.12, 0, 0], [0.6, 1, 0, 0, 0], [0.66, 1, 0, 0, 0], [0.84, 0, 0, 0, 0], [1, 0, 0, 0, 0]];
const MAO_VAZIA = [...MAO_TATICA.slice(0, 8), [0.79, 0, 0, 1, 0], [0.81, 0, 0, 1, 0], [0.85, 0, 0, 1, 1], [0.88, 0, 0, 0.9, 0.9], [0.98, 0, 0, 0, 0], [1, 0, 0, 0, 0]];
const INSPECAO = [[0, 0, 0, 0, 0, 0, 0], [0.16, -0.03, 0.03, 0.02, 0.12, 0.62, -0.42], [0.42, -0.03, 0.035, 0.02, 0.16, 0.74, -0.5], [0.58, -0.07, 0.04, 0.01, 0.25, -0.62, 0.5], [0.84, -0.07, 0.045, 0.01, 0.3, -0.72, 0.56], [1, 0, 0, 0, 0, 0, 0]];
// recargas próprias. Escopeta: três idas ao bolso, um cartucho por vez. Revólver: abre o tambor, despeja e fecha no tranco.
const POSE_CART = [[0, 0, 0, 0, 0, 0, 0], [0.08, -0.05, 0.05, 0.03, 0.26, 0.3, -0.62], [0.14, -0.05, 0.062, 0.03, 0.3, 0.3, -0.66], [0.36, -0.05, 0.05, 0.03, 0.26, 0.3, -0.64], [0.41, -0.05, 0.064, 0.03, 0.3, 0.3, -0.68], [0.6, -0.05, 0.05, 0.03, 0.26, 0.3, -0.64], [0.65, -0.05, 0.064, 0.03, 0.3, 0.3, -0.68], [0.84, -0.01, 0.01, 0, 0.04, 0.04, -0.1], [1, 0, 0, 0, 0, 0, 0]];
const MAO_CART = [[0, 0, 0, 0, 0], [0.08, 1, 1, 0, 0], [0.14, 1, 0.02, 0, 0], [0.18, 1, 0.1, 0, 0], [0.29, 1, 1, 0, 0], [0.41, 1, 0.02, 0, 0], [0.45, 1, 0.1, 0, 0], [0.54, 1, 1, 0, 0], [0.65, 1, 0.02, 0, 0], [0.7, 1, 0.08, 0, 0], [0.82, 0, 0, 0, 0], [1, 0, 0, 0, 0]];
const POSE_REV = [[0, 0, 0, 0, 0, 0, 0], [0.08, -0.03, 0.03, 0.02, 0.1, 0.2, 0.5], [0.16, -0.05, 0.0, 0.05, 0.6, 0.3, 0.3], [0.27, -0.05, 0.02, 0.05, 0.68, 0.3, 0.27], [0.4, -0.05, 0.03, 0.02, -0.28, 0.25, 0.5], [0.62, -0.05, 0.024, 0.02, -0.34, 0.25, 0.52], [0.7, -0.03, 0.03, 0.02, -0.1, 0.2, 0.75], [0.76, -0.01, 0.02, 0.01, 0.16, 0.02, -0.3], [1, 0, 0, 0, 0, 0, 0]];
const MAO_REV = [[0, 0, 0, 0, 0], [0.14, 0.4, 0, 0, 0], [0.22, 1, 1, 0, 0], [0.4, 1, 0.9, 0, 0], [0.56, 1, 0, 0, 0], [0.64, 1, 0.05, 0, 0], [0.76, 0.2, 0, 0, 0], [0.84, 0, 0, 0, 0], [1, 0, 0, 0, 0]];
const POSE_PIST = [[0, 0, 0, 0, 0, 0, 0], [0.1, -0.03, 0.045, 0.03, 0.34, 0.22, -0.5], [0.14, -0.03, 0.035, 0.03, 0.28, 0.22, -0.56], [0.5, -0.032, 0.05, 0.03, 0.38, 0.24, -0.52], [0.6, -0.03, 0.072, 0.03, 0.46, 0.2, -0.44], [0.72, -0.015, 0.03, 0.02, 0.16, 0.1, -0.2], [0.86, 0, 0.008, 0.02, 0.1, 0, 0.05], [1, 0, 0, 0, 0, 0, 0]];
const POSE_PESADA = [[0, 0, 0, 0, 0, 0, 0], [0.08, -0.04, 0.0, 0.03, 0.1, 0.18, -0.16], [0.15, -0.05, -0.02, 0.04, 0.02, 0.24, -0.3], [0.3, -0.05, -0.01, 0.04, 0.06, 0.24, -0.32], [0.56, -0.05, -0.02, 0.04, 0.02, 0.24, -0.3], [0.61, -0.05, 0.012, 0.04, 0.1, 0.24, -0.26], [0.78, -0.04, -0.01, 0.04, 0.0, 0.2, -0.14], [0.83, -0.03, -0.03, 0.04, -0.08, 0.14, -0.06], [1, 0, 0, 0, 0, 0, 0]];
const RECARGA = { escopeta: [POSE_CART, MAO_CART], revolver: [POSE_REV, MAO_REV], pistola: [POSE_PIST, null], metralhadora: [POSE_PESADA, null] };
const faixa = (t, a, b) => clamp((t - a) / (b - a), 0, 1), onda = (t, a, b) => Math.sin(faixa(t, a, b) * Math.PI);
const pose = [0, 0, 0, 0, 0, 0], mao = [0, 0, 0, 0];

// pente vazio que cai (no espaço da câmera)
const pente = { o: null, v: V(), w: V(), t: 0 };
function soltaPente(p) {
  if (pente.o) VM.root.remove(pente.o);
  const o = pente.o = p.clone(); VM.root.updateMatrixWorld(true); p.matrixWorld.decompose(o.position, o.quaternion, o.scale);
  VM.root.add(o); pente.v.set(rand(-0.25, 0.05), -0.5, rand(-0.1, 0.1)); pente.w.set(rand(-3, 3), rand(-1, 1), rand(-4, 4)); pente.t = 0.7;
}

// munição solta que a mão esquerda traz: cartucho ou carregador rápido do revólver
function municao(tipo) {
  const p = new Peca(0.2), um = (x, y, r, l) => { p.add(torno([[0, l], [r * 0.7, l], [r, l * 0.6], [r, -l]], 10).rotateX(-Math.PI / 2), 2, [x, y, 0]); p.add(torno([[0, -l * 0.5], [r * 1.08, -l * 0.5], [r * 1.08, -l], [0, -l]], 10).rotateX(-Math.PI / 2), 6, [x, y, 0]); };
  if (tipo === 'cart') um(0, 0, 0.0095, 0.026); else { for (let i = 0; i < 6; i++) um(Math.cos(i * 1.0472) * 0.0158, Math.sin(i * 1.0472) * 0.0158, 0.0066, 0.018); p.add(torno([[0, 0.006], [0.021, 0.006], [0.021, -0.006], [0, -0.006]], 14).rotateX(Math.PI / 2), 1, [0, 0, 0.022]); }
  return p.junta();
}
// peças móveis: telha, ferrolho manual, tambor, cão e tampa. r = recarga (0 a 1 ou -1), sw = saque, ins = inspeção
function movePecas(u, s, dt) {
  const r = s.reload, sw = s.switching > 0 ? s.switching : -1, ins = s.inspect, cic = E.bomba > 0 ? clamp(1 - E.bomba / E.bombaT, 0, 1) : -1;
  let k = cic >= 0 ? onda(cic, 0.12, 0.95) : 0;
  if (r >= 0 && s.reloadEmpty) k = Math.max(k, onda(r, 0.85, 0.97)); if (sw > 0) k = Math.max(k, onda(sw, 0.35, 0.95)); if (ins >= 0) k = Math.max(k, onda(ins, 0.36, 0.52));
  E.k = u.telha || u.trinco ? k : 0;
  if (u.telha) u.telha.position.z = u.telha.userData.p0[2] + k * 0.085;
  if (u.trinco) { const g = clamp(k * 2.4, 0, 1), p = clamp((k - 0.4) / 0.6, 0, 1); u.trinco.rotation.z = g * 0.95; u.trinco.position.z = u.trinco.userData.p0[2] + p * 0.075; }
  if (u.tambor) {
    const p0 = u.tambor.userData.p0, ab = Math.max(r >= 0 ? suave(faixa(r, 0.06, 0.13)) * (1 - suave(faixa(r, 0.69, 0.75))) : 0, ins >= 0 ? suave(faixa(ins, 0.5, 0.57)) * (1 - suave(faixa(ins, 0.82, 0.88))) : 0);
    E.tamb = damp(E.tamb || 0, E.tambA || 0, 22, dt); const gira = ins >= 0 ? suave(faixa(ins, 0.58, 0.8)) * 18.85 : 0;
    u.tambor.position.set(p0[0] - ab * 0.036, p0[1] - ab * 0.014, p0[2]); u.tambor.rotation.z = E.tamb + gira;
    u.cao.rotation.x = Math.max(onda(E.fer / 0.07, 0, 1) * 0.2, sw > 0 ? onda(sw, 0.6, 1) * 0.6 : 0);
  }
  if (u.tampa) u.tampa.rotation.x = -1.15 * Math.max(r >= 0 ? suave(faixa(r, 0.08, 0.15)) * (1 - suave(faixa(r, 0.79, 0.83))) : 0, ins >= 0 ? suave(faixa(ins, 0.3, 0.38)) * (1 - suave(faixa(ins, 0.52, 0.57))) : 0);
  // giro da arma na mão: o revólver roda no dedo, as leves chegam de lado
  const g = FP.arma; g.rotation.set(0, 0, 0); g.position.set(0, 0, 0);
  if (u.tambor) g.rotation.x = (sw > 0 ? (1 - suave(faixa(sw, 0, 0.8))) * 6.2832 : 0) + (ins >= 0 ? suave(faixa(ins, 0.1, 0.36)) * 12.566 : 0);
  else if (sw > 0 && SAQUE[VMid]) { const [a, b, c] = SAQUE[VMid], q = (1 - suave(sw)); FP.sx = a * q; FP.sy = b * q; FP.sz = c * q; return; }
  FP.sx = FP.sy = FP.sz = 0;
}
const SAQUE = { smg: [0.3, 0.5, 1.1], compacta: [0.7, -0.3, -1.2], metralhadora: [-0.5, 0.35, 0.25], rajada: [0.1, 0.9, 0.3], dmr: [-0.3, 0.6, 0.5], sniper: [-0.4, 0.95, 0.35], escopeta: [0.5, -0.5, -0.4], pistola: [0.9, 0, 0] };
let VMid = '';

// ---------- Quadro a quadro
const QUADRIL = { pistola: [0.125, -0.145, -0.5], revolver: [0.125, -0.15, -0.52], smg: [0.155, -0.178, -0.43], compacta: [0.15, -0.172, -0.43], fuzil: [0.172, -0.203, -0.44], escopeta: [0.162, -0.183, -0.44], faca: [0.155, -0.14, -0.48] };
// facas: pose de guarda [rx, ry, rz], pose da inspeção [x, y, z] e o golpe de cada uma
const GUARDA = [[-0.62, 0.42, 0.34], [-0.42, 0.5, 0.3], [-0.5, 0.42, 0.26]], SACA = [0.45, 0.8, 0.85];
const golpe = k => (k < 0.28 ? Math.sin(k / 0.28 * Math.PI / 2) : Math.cos((k - 0.28) / 0.72 * Math.PI / 2));
const _p = V(), _m = V(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _pu = V(), _co = V(), _eu = new THREE.Matrix4(), UP = V(0, 1, 0);
// punho preso à mão e cotovelo ancorado fora da tela
function poeBraco(braco, maoM, punho, cx, cy, cz) {
  _pu.copy(punho).applyMatrix4(maoM.matrixWorld); _co.set(cx, cy, cz);
  braco.position.copy(_pu); braco.quaternion.setFromRotationMatrix(_eu.lookAt(_co, _pu, UP));
}
const PUNHO_D = V(0.03, -0.05, 0.1), PUNHO_E = V(-0.037, -0.031, 0.082);
// s: { ads, sprint, speed, ground, lookDX, lookDY, reload (0..1 ou -1), reloadEmpty, switching (0..1 ou 0), baixa (0/1), inspect, land, lean, crouch, slide, melee, scoped, visible }
export function updateViewmodel(dt, s, time) {
  const g = FP.arma; if (!g) return;
  const u = g.userData, W = WEAPONS[VM.cur], ads = suave(clamp(s.ads, 0, 1)), hip = 1 - ads;
  VM.root.visible = s.visible && !s.scoped;
  if (VM.flashT > 0) { VM.flashT -= dt; if (VM.flashT <= 0) VM.flash.visible = false; }
  const luz = VM.flashT > 0 && !u.abafado ? 0.16 : 0; FP.matBraco.userData.u.clarao.value = luz * 0.8; for (const m of u.mats) if (m.userData.u) m.userData.u.clarao.value = luz * 0.6;
  // atraso em relação ao mouse, passo, corrida
  E.sx = damp(E.sx, clamp(-s.lookDX * 0.0018, -0.06, 0.06), 11, dt); E.sy = damp(E.sy, clamp(s.lookDY * 0.0018, -0.06, 0.06), 11, dt);
  if (s.ground && !s.slide) E.bob += dt * (s.speed > 0.4 ? 3.4 + s.speed * 1.15 : 0);
  const amp = (s.ground && !s.slide ? Math.min(1, s.speed / 5.4) : 0) * (0.08 + 0.92 * hip); E.amp = damp(E.amp || 0, amp, 9, dt);
  E.corre = damp(E.corre, s.sprint, 13, dt); E.inc = damp(E.inc, s.lean, 10, dt); E.desliza = damp(E.desliza, s.slide ? 1 : 0, 11, dt); E.baixa = damp(E.baixa, s.baixa ? 1 : 0, 14, dt);
  if (s.land) M.chao.v -= s.land * 9;
  const kz = M.z.passo(dt), krx = M.rx.passo(dt), kry = M.ry.passo(dt), krz = M.rz.passo(dt), ky = M.y.passo(dt), ch = M.chao.passo(dt);
  const rec = s.reload >= 0; const propria = RECARGA[W.id]; VMid = W.id; chave(rec ? (propria ? propria[0] : s.reloadEmpty ? POSE_VAZIA : POSE_TATICA) : s.inspect >= 0 ? INSPECAO : POSE_TATICA, rec ? s.reload : s.inspect >= 0 ? s.inspect : 0, pose);
  const rk = rec ? 1 - ads * 0.5 : hip;
  // saque: a arma nova sobe de baixo com um leve estalo
  const sq = s.switching > 0 ? 1 - Math.min(1, s.switching) : 0, baixo = Math.max(sq * sq * sq, E.baixa), estalo = s.switching > 0 ? Math.sin(Math.min(1, s.switching) * Math.PI) * 0.09 : 0;
  const ml = s.melee > 0 ? golpe(s.melee) : 0, faca = W.id === 'faca', c = E.corre * hip, b1 = Math.sin(E.bob), b2 = Math.cos(E.bob * 2);
  let rx = krx * (0.2 + 0.8 * hip) - E.sy * 1.1 * hip - c * 0.34 + pose[3] * rk - baixo * 0.95 + estalo + (b2 * 0.008 + 0.0) * E.amp;
  let ry = kry * (0.15 + 0.85 * hip) + E.sx * 1.5 * hip + c * 0.5 + pose[4] * rk + 0.035 * hip + b1 * 0.012 * E.amp;
  let rz = krz * (0.3 + 0.7 * hip) + c * 0.3 + pose[5] * rk - E.inc * 0.12 * hip + E.desliza * 0.3 * hip + E.sx * 0.9 * hip + baixo * 0.35 + b1 * 0.02 * E.amp;
  if (ml) { if (faca) { ry += ml * 1.15 - 0.35 * (s.melee < 0.1 ? 1 : 0); rx += ml * 0.15; rz += ml * 0.9; } else { ry += ml * 1.0; rx += ml * 0.3; rz -= ml * 0.5; } }
  let gx = 0, gz = 0, mostra = 0;
  if (faca) {
    if (ml && !E.ml0) { E.lado = -(E.lado || -1); E.saque = 1; } E.ml0 = ml;
    E.saque = Math.min(1, E.saque + dt / SACA[u.faca]);
    const insp = s.inspect >= 0 && !ml; u.posa(insp ? s.inspect : E.saque, insp ? 'mostra' : 'saca');
    const firme = 1 - u.solta, G = GUARDA[u.faca]; mostra = insp ? Math.sin(clamp(s.inspect * 1.02, 0, 1) * Math.PI) ** 0.35 : 0;
    rx += G[0] * firme; ry += G[1] * firme; rz += G[2] * firme;
    if (u.faca && mostra) { rx -= pose[3]; ry -= pose[4]; rz -= pose[5]; }
    if (ml && u.faca === 1) { ry += ml * (E.lado > 0 ? -0.1 : -0.9); rz += ml * (E.lado > 0 ? 0.5 : -1.5); gx = ml * (E.lado > 0 ? -0.02 : 0.12); }
    if (ml && u.faca === 2) { ry -= ml * 1.1; rx -= ml * 0.35; rz += ml * (E.lado > 0 ? -0.7 : 0.5); gz = -ml * 0.1; }
    const gm = u.faca === 1 && u.solta > 0.5 ? geo('gira', maoGira) : geo('punho', maoFaca); if (FP.dir.geometry !== gm) FP.dir.geometry = gm;
  } else if (FP.dir.geometry !== geos.dir) FP.dir.geometry = geos.dir;
  if (E.bomba > 0) E.bomba -= dt;
  if (!faca) { movePecas(u, s, dt); rx += FP.sx + E.k * 0.1 * hip; ry += FP.sy; rz += FP.sz - E.k * 0.14 * (0.3 + hip * 0.7); }
  FP.holder.quaternion.copy(_q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')));
  // quadril -> mira: mirando, o ponto de mira fica sempre no eixo da câmera, qualquer que seja a rotação
  const h = QUADRIL[W.id] || QUADRIL.fuzil, si = u.pts.sight;
  _m.set(si[0], si[1], si[2]).applyQuaternion(_q); _m.set(-_m.x, -_m.y, -(u.luneta ? 0.1 : u.pistola ? 0.34 : W.scope ? 0.2 : 0.185) - _m.z);
  _p.set(h[0], h[1], h[2]).lerp(_m, ads);
  _p.x += (b1 * 0.0085 + E.sx * 0.35 * hip) * (E.amp + (E.sx ? hip * 0.6 : 0)) + c * 0.02 + pose[0] * rk - ml * 0.12 + E.desliza * -0.02 * hip;
  _p.y += (b2 * 0.0065 * E.amp + Math.sin(time * 1.5) * 0.0016) * (0.1 + 0.9 * hip) + ky * hip * 0.5 + ch * 0.09 * (0.25 + hip * 0.75) - c * 0.06 + pose[1] * rk - baixo * 0.26 - (s.crouch ? 0.006 : 0) * hip;
  _p.z += kz * (0.55 + 0.45 * hip) + pose[2] * rk - ml * (faca ? 0.26 : 0.2) + c * 0.02;
  if (faca) { _p.x += gx - mostra * 0.055; _p.y += mostra * 0.045; _p.z += gz; }
  FP.holder.position.copy(_p);

  // peças móveis: ferrolho recua no tiro e na alavanca, fica aberto com o pente vazio na recarga
  chave(propria?.[1] || (s.reloadEmpty ? MAO_VAZIA : MAO_TATICA), rec ? s.reload : 0, mao);
  E.fer = Math.max(0, E.fer - dt);
  const aberto = rec && s.reloadEmpty ? (s.reload < 0.79 ? 1 : mao[3]) : Math.sin(clamp(E.fer / 0.07, 0, 1) * Math.PI);
  if (u.ferrolho) u.ferrolho.position.z = Math.max(aberto, u.pistola && s.switching > 0 ? onda(s.switching, 0.4, 0.95) : 0, s.inspect >= 0 ? onda(s.inspect, 0.6, 0.72) : 0) * (u.curso || 0.052);
  // sniper: a mão direita larga o punho e puxa o ferrolho
  const km = u.trinco ? suave(clamp(E.k * 2.2, 0, 1)) : 0; FP.dir.position.set(0.034 * km, 0.066 * km, 0.0 + km * (0.0 + clamp((E.k - 0.4) / 0.6, 0, 1) * 0.07)); FP.dir.rotation.z = -0.5 * km;
  // mão esquerda: guarda-mão -> pente -> bolso -> pente -> (alavanca) -> guarda-mão
  const esq = FP.esq, bx = FP.baseE; esq.position.copy(bx); let giro = 0;
  if (rec) {
    const mg = u.pts.mag, yP = u.pente ? mg[1] - 0.115 : mg[1] - 0.05;
    esq.position.x += (mg[0] - 0.004 - bx.x) * mao[0]; esq.position.y += (yP - bx.y) * mao[0]; esq.position.z += (mg[2] - 0.012 - bx.z) * mao[0];
    esq.position.y -= mao[1] * 0.3; esq.position.x -= mao[1] * 0.07; esq.position.z += mao[1] * 0.06;
    esq.position.lerp(_m.set(-0.012, 0.085, 0.085 + mao[3] * 0.055), mao[2]); giro = mao[2];
  }
  if (u.telha) esq.position.z += E.k * 0.085 * (1 - mao[0]);
  const mt = rec && mao[0] > 0.5 ? (u.cartucho ? 'cart' : u.tambor && s.reload > 0.38 && s.reload < 0.64 ? 'rapido' : null) : null;
  if (mt || FP.mun?.visible) { if (!FP.mun) { FP.mun = malha(geo('mun' + mt, () => municao(mt))); esq.add(FP.mun); } if (mt) { FP.mun.geometry = geo('mun' + mt, () => municao(mt)); FP.mun.material = u.mats[0]; FP.mun.position.set(0.0, 0.026, -0.03); FP.mun.rotation.set(u.cartucho ? 0 : 0.2, 0, 0); } FP.mun.visible = !!mt && (!u.cartucho || mao[1] > 0.04); }
  if (u.pistola && mao[0] < 0.5) esq.quaternion.copy(qPistola); else esq.quaternion.setFromEuler(_e.set(0.1 * mao[0] + giro * 0.5, -giro * 0.5, -giro * 1.15, 'YXZ'));
  // pente: preso -> cai -> novo vem na mão -> encaixa
  if (u.pente) {
    const r = s.reload, pt = u.pente;
    pt.visible = !rec || r < 0.12 || r > 0.34; pt.position.set(u.penteBase[0], u.penteBase[1], u.penteBase[2]); if (s.inspect >= 0 && !u.tampa) pt.position.y -= onda(s.inspect, 0.18, 0.46) * 0.045;   // inspeção: confere o pente
    if (rec && E.ultimaR < 0.12 && r >= 0.12 && r < 0.4) { pt.updateMatrixWorld(true); soltaPente(pt); }
    if (rec && r > 0.34 && r < 0.6) { pt.position.y -= mao[1] * 0.3; pt.position.x -= mao[1] * 0.07; pt.position.z += mao[1] * 0.06; }
  }
  E.ultimaR = rec ? s.reload : -1;
  if (pente.o) {
    pente.t -= dt; pente.v.y -= 9 * dt; pente.o.position.addScaledVector(pente.v, dt); pente.o.rotation.x += pente.w.x * dt; pente.o.rotation.z += pente.w.z * dt;
    if (pente.t <= 0) { VM.root.remove(pente.o); pente.o = null; }
  }
  VM.root.updateMatrixWorld(true);
  arruma(); if (VM.root.visible) efeitoArma(vmScene, g, CAMOS[faca ? FP.facaCm : FP.camo], dt, ads);
  poeBraco(FP.bracoD, FP.dir, PUNHO_D, _p.x + 0.12 + c * 0.05, _p.y - 0.2, _p.z + 0.46);
  if (FP.esq.visible) poeBraco(FP.bracoE, FP.esq, PUNHO_E, -0.24 + _p.x * 0.4, -0.42 + ads * 0.02, -0.06);
  vmCamera.fov = lerp(61, W.scope ? 38 : u.luneta ? 46 : 45, ads);
  vmCamera.updateProjectionMatrix();
}
// posição da boca do cano / janela de ejeção no mundo, corrigida para a diferença de campo de visão entre as duas câmeras
function ponto(k, out) {
  const o = FP.arma?.userData[k]; if (!o) return out.copy(camera.position);
  o.updateWorldMatrix(true, false); out.setFromMatrixPosition(o.matrixWorld);
  const f = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / Math.tan(THREE.MathUtils.degToRad(vmCamera.fov) / 2);
  out.x *= f; out.y *= f;
  return out.applyMatrix4(camera.matrixWorld);
}
export const muzzleWorld = out => ponto('muzzle', out);
export const portWorld = out => ponto('port', out);
