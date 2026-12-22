// Arma em 1ª pessoa: arma e luvas modeladas por código, animadas com molas (recuo, peso) e quadros-chave (recarga, inspeção).
// Tudo vive no espaço da câmera da arma (vmScene). Ponto importante: o recuo nunca tira a mira do centro da tela.
import * as THREE from 'three';
import { vmScene, vmCamera, camera } from './world.js';
import { WEAPONS, SKINS, CAMOS } from '../shared/weapons.js';
import { clamp, damp, lerp, rand } from './state.js';
import { Peca, caixa, osso, tubo, torno, normaisSuaves } from './forma.js';
import { matPintado, matAura } from './skins.js';
import { preset } from './settings.js';
import { G } from './state.js';
import { efeitoArma, arruma } from './efeitos.js';
import { montaArma } from './armas3d.js';
import { Mao } from './maos.js';
import { corteFaca, passoVfx } from './vfx.js';

export const VM = { root: new THREE.Group(), guns: new Map(), cur: -1, flash: null, flashT: 0 };
vmScene.add(VM.root);
export const FP = { holder: null, dir: null, esq: null, bracoD: null, bracoE: null, skin: 0, camo: 0, faca: 0, facaCm: 0, at: [0, 0, 0], arma: null };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- Luvas: mãos com esqueleto (maos.js). Zonas: 0 manga (estampa) | 1 luva | 2 detalhe vivo | 3 punho | 4 palma
export const maoD = new Mao(false), maoE = new Mao(true);
// antebraço ao longo de +Z, do punho (z=0) ao cotovelo, fora da tela
function antebraco() {
  const p = new Peca(0.26), an = (z, r, e = 1) => ({ c: [0, 0, z], rx: r, rz: r * e, u: [1, 0, 0], w: [0, 1, 0] });
  p.add(tubo([an(-0.026, 0.0215, 0.85), an(-0.008, 0.0245, 0.88), an(0.012, 0.0265, 0.9), an(0.04, 0.0305, 0.93)], 16, false), 1);
  p.add(tubo([an(0.006, 0.0305, 0.92), an(0.01, 0.0325, 0.92), an(0.03, 0.0345, 0.93), an(0.034, 0.0325, 0.93)], 16), 3);
  p.add(tubo([an(0.0165, 0.0338, 0.925), an(0.018, 0.0348, 0.925), an(0.0225, 0.0353, 0.925), an(0.024, 0.0343, 0.925)], 16), 2);
  p.add(tubo([an(0.04, 0.034, 0.95), an(0.046, 0.0395, 0.95), an(0.058, 0.0405, 0.95), an(0.064, 0.038, 0.95), an(0.1, 0.0405), an(0.19, 0.047), an(0.3, 0.053), an(0.46, 0.058)], 16), 0);
  return normaisSuaves(p.junta());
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
  veAura(skin);
}
// aura da skin (ou de zumbi, no Infectado) também nas luvas e nas mangas: casca de milímetros com ruído fino
function veAura(skin) {
  for (const a of FP.auras || []) a.parent?.remove(a);
  FP.auras = []; FP.zumbi = G.mode === 'inf' && G.team === 2;
  const cor = FP.zumbi ? [0xe2ff8a, 0x2fd94f] : skin.aura, estilo = FP.zumbi ? 'gosma' : skin.estiloAura;
  if (!cor || !FP.dir || preset().particles <= 0.5) return;
  for (const mao of [maoD, maoE]) {
    const a = new THREE.SkinnedMesh(mao.malha.geometry, matAura(cor, estilo, 0.0045, 11));
    a.bind(mao.malha.skeleton, mao.malha.bindMatrix); a.frustumCulled = false; a.renderOrder = 5; mao.malha.add(a); FP.auras.push(a);
  }
  for (const b of [FP.bracoD, FP.bracoE]) { const a = new THREE.Mesh(b.geometry, matAura(cor, estilo, 0.006, 7)); a.frustumCulled = false; a.renderOrder = 5; b.add(a); FP.auras.push(a); }
}
const malha = g => { const m = new THREE.Mesh(g); m.frustumCulled = false; return m; };
export function buildViewmodels() {
  FP.holder = new THREE.Group(); VM.root.add(FP.holder);
  FP.dir = maoD.malha; FP.esq = maoE.malha; FP.holder.add(FP.dir, FP.esq);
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
// mão esquerda (espelhada): no guarda-mão os dedos sobem pela direita e a palma fica embaixo; na pistola ela abraça a direita por fora
const qApoio = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 1, 0), V(0, 0, -1), V(-1, 0, 0))).premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.7));
const qPistola = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.05, -0.32, 0.1));
export const AJUSTE = { apoio: [0, 0.02, -0.025], pistola: [-0.02, -0.012, 0.004], qApoio, qPistola };   // exposto para afinar pela bancada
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
  FP.baseE = u.pistola ? V(...AJUSTE.pistola) : V(...u.pts.fore).add(V(...AJUSTE.apoio)); if (!u.pistola && u.vertical) FP.baseE.y -= 0.01;
  FP.esq.visible = FP.bracoE.visible = W.id !== 'faca'; E.saque = 0;
  pente.o && (VM.root.remove(pente.o), pente.o = null);
}

// ---------- Molas: x = valor, v = velocidade; k = rigidez, c = amortecimento
class Mola { constructor(k, c) { this.k = k; this.c = c; this.x = this.v = 0; }
  passo(dt, alvo = 0) { const n = Math.ceil(dt / 0.006), h = dt / n; for (let i = 0; i < n; i++) { this.v += (-this.k * (this.x - alvo) - this.c * this.v) * h; this.x += this.v * h; } return this.x; } }
// balanço do mouse e do passo lateral: molas um pouco abaixo do amortecimento crítico (passam do ponto e voltam, dá peso)
const MS = { x: new Mola(150, 15), y: new Mola(150, 15), lado: new Mola(90, 13), ar: new Mola(70, 11) };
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
// inspeções por tipo: as leves giram de lado e dão um tranco para cima; as pesadas sobem para o ombro e mostram o cano
const INSP_LEVE = [[0, 0, 0, 0, 0, 0, 0], [0.12, -0.04, 0.035, 0.02, 0.1, 0.5, -0.9], [0.34, -0.045, 0.04, 0.01, 0.16, 0.6, -1.05], [0.42, -0.03, 0.07, 0.0, 0.55, 0.2, -0.5],
  [0.5, -0.03, 0.05, 0.0, 0.1, -0.1, 0.1], [0.62, -0.06, 0.035, 0.01, 0.2, -0.75, 0.8], [0.84, -0.06, 0.04, 0.01, 0.24, -0.8, 0.9], [1, 0, 0, 0, 0, 0, 0]];
const INSP_PESADA = [[0, 0, 0, 0, 0, 0, 0], [0.16, -0.02, 0.06, 0.04, 0.32, 0.25, -0.22], [0.45, -0.025, 0.07, 0.035, 0.36, 0.3, -0.3], [0.58, -0.05, 0.02, 0.02, -0.05, -0.45, 0.62],
  [0.84, -0.055, 0.025, 0.02, -0.02, -0.52, 0.7], [1, 0, 0, 0, 0, 0, 0]];
const INSPECOES = { pistola: INSP_LEVE, smg: INSP_LEVE, compacta: INSP_LEVE, escopeta: INSP_PESADA, metralhadora: INSP_PESADA, sniper: INSP_PESADA, dmr: INSP_PESADA };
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
// faca: arma um pouco para trás, corta rápido passando do ponto e volta com um leve balanço (antecipação e continuidade)
const golpeFaca = k => {
  if (k < 0.1) return -0.22 * Math.sin(k / 0.1 * Math.PI / 2);
  if (k < 0.3) { const t = (k - 0.1) / 0.2; return -0.22 + 1.37 * (1 - (1 - t) ** 3); }
  const t = (k - 0.3) / 0.7; return 1.15 * (1 - t * t * (3 - 2 * t)) + Math.sin(t * 15) * 0.05 * (1 - t);
};
const _p = V(), _m = V(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _pu = V(), _co = V(), _eu = new THREE.Matrix4(), UP = V(0, 1, 0);
// punho preso à mão e cotovelo ancorado fora da tela
function poeBraco(braco, maoM, punho, cx, cy, cz) {
  _pu.copy(punho).applyMatrix4(maoM.matrixWorld); _co.set(cx, cy, cz);
  braco.position.copy(_pu); braco.quaternion.setFromRotationMatrix(_eu.lookAt(_co, _pu, UP));
}
// karambit: a argola abraça a falange do meio do indicador; a manobra gira a faca em volta do próprio dedo
const R_ANEL = new THREE.Matrix4().makeBasis(V(0, 0, -1), V(0, -1, 0), V(-1, 0, 0)), _mI = new THREE.Matrix4(), _mF = new THREE.Matrix4(), _mR = new THREE.Matrix4(), _sc = V(), _q2 = new THREE.Quaternion();
AJUSTE.mun = [0.012, -0.03, 0.0];
AJUSTE.anel = [0, 0, -0.012, 0.35];   // deslocamento no osso (x, y, z) e inclinação do cabo em volta do dedo
function prendeNoDedo(g, u) {
  const b = maoD.indicador(2), A = AJUSTE.anel;
  _mI.copy(g.matrixWorld).invert();
  _mF.multiplyMatrices(_mI, b.matrixWorld).multiply(_mR.makeTranslation(A[0], A[1], A[2])).multiply(R_ANEL).multiply(_mR.makeRotationX(A[3] + (u.giro || 0)));
  _mF.decompose(u.eixo.position, u.eixo.quaternion, _sc);
  u.eixo.updateMatrixWorld(true);
}
const PUNHO_D = V(0.03, -0.05, 0.1), PUNHO_E = V(-0.037, -0.031, 0.082);
// s: { ads, sprint, speed, ground, lookDX, lookDY, reload (0..1 ou -1), reloadEmpty, switching (0..1 ou 0), baixa (0/1), inspect, land, lean, crouch, slide, melee, scoped, visible }
export function updateViewmodel(dt, s, time) {
  const g = FP.arma; if (!g) return;
  if ((G.mode === 'inf' && G.team === 2) !== !!FP.zumbi) veAura(SKINS[FP.skin] || SKINS[0]);   // virou zumbi (ou a partida mudou)
  if (globalThis.__arena?.forca) Object.assign(s, globalThis.__arena.forca);   // modo de teste: congela estados para as fotos
  const u = g.userData, W = WEAPONS[VM.cur], ads = suave(clamp(s.ads, 0, 1)), hip = 1 - ads;
  VM.root.visible = s.visible && !s.scoped;
  if (VM.flashT > 0) { VM.flashT -= dt; if (VM.flashT <= 0) VM.flash.visible = false; }
  const luz = VM.flashT > 0 && !u.abafado ? 0.16 : 0; FP.matBraco.userData.u.clarao.value = luz * 0.8; for (const m of u.mats) if (m.userData.u) m.userData.u.clarao.value = luz * 0.6;
  // atraso em relação ao mouse, passo, corrida
  const pesoArma = W.id === 'faca' ? 0.7 : W.slot === 0 ? 1 : 0.8;   // fuzil arrasta mais que pistola e faca
  E.sx = MS.x.passo(dt, clamp(-s.lookDX * 0.0021 * pesoArma, -0.075, 0.075)); E.sy = MS.y.passo(dt, clamp(s.lookDY * 0.0021 * pesoArma, -0.075, 0.075));
  const lado = MS.lado.passo(dt, clamp((s.strafe || 0) / 6, -1, 1)), noAr = MS.ar.passo(dt, s.ground ? 0 : clamp(-(s.vy || 0) / 8, -1, 1));
  if (s.ground && !s.slide) E.bob += dt * (s.speed > 0.4 ? 3.4 + s.speed * 1.15 : 0);
  const amp = (s.ground && !s.slide ? Math.min(1, s.speed / 5.4) : 0) * (0.08 + 0.92 * hip); E.amp = damp(E.amp || 0, amp, 9, dt);
  E.corre = damp(E.corre, s.sprint, 13, dt); E.inc = damp(E.inc, s.lean, 10, dt); E.desliza = damp(E.desliza, s.slide ? 1 : 0, 11, dt); E.baixa = damp(E.baixa, s.baixa ? 1 : 0, 14, dt);
  if (s.land) M.chao.v -= s.land * 9;
  const kz = M.z.passo(dt), krx = M.rx.passo(dt), kry = M.ry.passo(dt), krz = M.rz.passo(dt), ky = M.y.passo(dt), ch = M.chao.passo(dt);
  const rec = s.reload >= 0; const propria = RECARGA[W.id]; VMid = W.id; chave(rec ? (propria ? propria[0] : s.reloadEmpty ? POSE_VAZIA : POSE_TATICA) : s.inspect >= 0 ? INSPECOES[W.id] || INSPECAO : POSE_TATICA, rec ? s.reload : s.inspect >= 0 ? s.inspect : 0, pose);
  const rk = rec ? 1 - ads * 0.5 : hip;
  // saque: a arma nova sobe de baixo com um leve estalo
  const sq = s.switching > 0 ? 1 - Math.min(1, s.switching) : 0, baixo = Math.max(sq * sq * sq, E.baixa), estalo = s.switching > 0 ? Math.sin(Math.min(1, s.switching) * Math.PI) * 0.09 : 0;
  const ml = s.melee > 0 && !s.forte ? (W.id === 'faca' ? golpeFaca(s.melee) : golpe(s.melee)) : 0,
    // golpe forte: arma o braço para trás e para cima, estoca para a frente e volta
    armaF = s.forte && s.melee > 0 ? suave(faixa(s.melee, 0, 0.4)) * (1 - suave(faixa(s.melee, 0.4, 0.52))) : 0,
    estoca = s.forte && s.melee > 0 ? suave(faixa(s.melee, 0.4, 0.52)) * (1 - suave(faixa(s.melee, 0.66, 1))) : 0, faca = W.id === 'faca', c = E.corre * hip, b1 = Math.sin(E.bob), b2 = Math.cos(E.bob * 2);
  let rx = krx * (0.2 + 0.8 * hip) - E.sy * 1.1 * hip - c * 0.34 + pose[3] * rk - baixo * 0.95 + estalo + (b2 * 0.008 + 0.0) * E.amp;
  let ry = kry * (0.15 + 0.85 * hip) + E.sx * 1.5 * hip + c * 0.5 + pose[4] * rk + 0.035 * hip + b1 * 0.012 * E.amp;
  rx += noAr * 0.07 * (0.3 + 0.7 * hip);   // subindo: a arma fica para trás; caindo: levanta o cano
  let rz = krz * (0.3 + 0.7 * hip) - lado * 0.09 * (0.25 + 0.75 * hip) + c * 0.3 + pose[5] * rk - E.inc * 0.12 * hip + E.desliza * 0.3 * hip + E.sx * 0.9 * hip + baixo * 0.35 + b1 * 0.02 * E.amp;
  if (ml) {
    if (faca && E.combo === 2) { rx -= ml * 0.3; ry += ml * 0.15; rz += ml * 1.5; }   // terceiro golpe: estocada curta girando o punho
    else if (faca) { ry += ml * 1.15 * (E.combo === 1 ? -0.85 : 1); rx += ml * (E.combo === 1 ? -0.3 : 0.15); rz += ml * (E.combo === 1 ? -0.7 : 0.9); }
    else { ry += ml * 1.0; rx += ml * 0.3; rz -= ml * 0.5; }
  }
  rx += armaF * 0.55 - estoca * 0.4; ry += armaF * 0.3 - estoca * 0.25; rz += armaF * 0.7 - estoca * 0.2;
  let gx = 0, gz = 0, mostra = 0;
  if (faca) {
    if (ml && !E.ml0) {
      // combo de três: corte, contragolpe e estocada; parado por mais de 1,2 s, recomeça do primeiro
      E.combo = time - (E.ultGolpe || 0) > 1.2 ? 0 : ((E.combo ?? -1) + 1) % 3; E.ultGolpe = time;
      E.lado = E.combo === 1 ? -1 : 1; E.saque = 1;
      const d = E.combo === 1 ? -1 : 1; M.rz.v += d * 3.4; M.ry.v += d * 2.2; M.z.v -= E.combo === 2 ? 2.6 : 1.2; M.rx.v += 0.8;
      corteFaca(vmScene, E.combo, corFaca());
    }
    E.ml0 = ml;
    if (estoca > 0 && !E.es0) { corteFaca(vmScene, 3, corFaca()); M.z.v -= 3.5; M.rx.v -= 1.2; }
    E.es0 = estoca > 0;
    E.saque = Math.min(1, E.saque + dt / SACA[u.faca]);
    const insp = s.inspect >= 0 && !ml; u.posa(insp ? s.inspect : E.saque, insp ? 'mostra' : 'saca');
    const firme = 1 - u.solta, G = GUARDA[u.faca]; mostra = insp ? Math.sin(clamp(s.inspect * 1.02, 0, 1) * Math.PI) ** 0.35 : 0;
    rx += G[0] * firme; ry += G[1] * firme; rz += G[2] * firme;
    if (u.faca && mostra) { rx -= pose[3]; ry -= pose[4]; rz -= pose[5]; }
    if (ml && u.faca === 1) { ry += ml * (E.lado > 0 ? -0.1 : -0.9); rz += ml * (E.lado > 0 ? 0.5 : -1.5); gx = ml * (E.lado > 0 ? -0.02 : 0.12); }
    if (ml && u.faca === 2) { ry -= ml * 1.1; rx -= ml * 0.35; rz += ml * (E.lado > 0 ? -0.7 : 0.5); gz = -ml * 0.1; }
    if (ml && E.combo === 2) gz -= ml * 0.14;
    // karambit: o indicador fica na argola e solta os outros dedos na manobra; as outras abrem a mão quando a faca sai do punho
    if (u.faca === 1) maoD.pose({ anel: 1 - u.solta, gira: u.solta }); else maoD.pose({ punho: 1 - u.solta * 0.8, aberta: u.solta * 0.8 });
    if (ml || estoca) for (let i = 0; i < 4; i++) maoD.extra(i, 2, (Math.abs(ml) + estoca) * 7);   // aperta o cabo no golpe
  } else {
    const puxa = clamp(E.fer / 0.07, 0, 1), dedoFora = Math.max(E.corre * hip, rec ? 0.85 : 0, s.inspect >= 0 ? 1 : 0, s.switching > 0 ? 0.6 : 0);
    maoD.pose({ gatilho: (1 - puxa) * (1 - dedoFora), puxa: puxa * (1 - dedoFora), seguro: dedoFora });
    for (let i = 1; i < 4; i++) maoD.extra(i, 2, puxa * 5 + Math.sin(time * 0.9 + i * 1.7) * 1.2);   // aperta no coice e "respira" parado
  }
  if (E.bomba > 0) E.bomba -= dt;
  if (!faca) { movePecas(u, s, dt); rx += FP.sx + E.k * 0.1 * hip; ry += FP.sy; rz += FP.sz - E.k * 0.14 * (0.3 + hip * 0.7); }
  FP.holder.quaternion.copy(_q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')));
  // quadril -> mira: mirando, o ponto de mira fica sempre no eixo da câmera, qualquer que seja a rotação
  const h = QUADRIL[W.id] || QUADRIL.fuzil, si = u.pts.sight;
  _m.set(si[0], si[1], si[2]).applyQuaternion(_q); _m.set(-_m.x, -_m.y, -(u.luneta ? 0.1 : u.pistola ? 0.34 : W.scope ? 0.2 : 0.185) - _m.z);
  _p.set(h[0], h[1], h[2]).lerp(_m, ads);
  _p.x += (b1 * 0.0085 + E.sx * 0.35 * hip) * (E.amp + (E.sx ? hip * 0.6 : 0)) + c * 0.02 + pose[0] * rk - ml * 0.12 + E.desliza * -0.02 * hip;
  _p.x -= lado * 0.012 * (0.3 + 0.7 * hip);
  _p.y += noAr * 0.018 * (0.2 + 0.8 * hip);
  _p.y += (b2 * 0.0065 * E.amp + Math.sin(time * 1.5) * 0.0016) * (0.1 + 0.9 * hip) + ky * hip * 0.5 + ch * 0.09 * (0.25 + hip * 0.75) - c * 0.06 + pose[1] * rk - baixo * 0.26 - (s.crouch ? 0.006 : 0) * hip;
  _p.z += kz * (0.55 + 0.45 * hip) + pose[2] * rk - ml * (faca ? 0.26 : 0.2) + c * 0.02;
  if (faca) { _p.x += gx - mostra * 0.055 - estoca * 0.06 + armaF * 0.02; _p.y += mostra * 0.045 + armaF * 0.06 - estoca * 0.02; _p.z += gz + armaF * 0.08 - estoca * 0.24; }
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
  if (mt || FP.mun?.visible) { if (!FP.mun) { FP.mun = malha(geo('mun' + mt, () => municao(mt))); esq.add(FP.mun); } if (mt) { FP.mun.geometry = geo('mun' + mt, () => municao(mt)); FP.mun.material = u.mats[0]; FP.mun.position.set(...AJUSTE.mun); FP.mun.rotation.set(u.cartucho ? 0 : 0.2, 0, 0); } FP.mun.visible = !!mt && (!u.cartucho || mao[1] > 0.04); }
  const pist = u.pistola && mao[0] < 0.5;
  esq.quaternion.copy(pist ? AJUSTE.qPistola : AJUSTE.qApoio).premultiply(_q2.setFromEuler(_e.set(0.1 * mao[0] + giro * 0.5, -giro * 0.5, -giro * 0.6, 'YXZ')));
  // dedos da esquerda: apoio -> abre indo ao pente -> fecha no pente novo -> pinça na alavanca
  if (rec) maoE.pose({ [u.pistola ? 'apoioPistola' : 'apoio']: (1 - mao[0]) * (1 - mao[2]), aberta: 2.2 * mao[0] * (1 - mao[0]) + 0.6 * onda(mao[2], 0, 0.5), pega: mao[0] * mao[0] * (1 - mao[2]), pinca: mao[2] });
  else maoE.pose({ [u.pistola ? 'apoioPistola' : 'apoio']: 1 }).extra(0, 0, Math.sin(time * 0.8) * 1.5);
  maoD.passo(dt, faca ? 26 : 30); if (FP.esq.visible) maoE.passo(dt, 18);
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
  if (faca && u.noDedo) prendeNoDedo(g, u);
  arruma(); if (VM.root.visible) efeitoArma(vmScene, g, CAMOS[faca ? FP.facaCm : FP.camo], dt, ads);
  passoVfx(dt); if (u.auraFx) u.auraFx.visible = ads < 0.3;   // a aura some ao mirar (não atrapalha a visão)
  poeBraco(FP.bracoD, FP.dir, PUNHO_D, _p.x + 0.12 + c * 0.05, _p.y - 0.2, _p.z + 0.46);
  if (FP.esq.visible) poeBraco(FP.bracoE, FP.esq, PUNHO_E, -0.24 + _p.x * 0.4, -0.42 + ads * 0.02, -0.06);
  vmCamera.fov = lerp(61, W.scope ? 38 : u.luneta ? 46 : 45, ads);
  vmCamera.updateProjectionMatrix();
}
// posição da boca do cano / janela de ejeção no mundo, corrigida para a diferença de campo de visão entre as duas câmeras
const corFaca = () => { const c = CAMOS[FP.facaCm]; return c?.aura?.[1] ?? c?.cols?.[1] ?? 0xdff6ff; };
function ponto(k, out) {
  const o = FP.arma?.userData[k]; if (!o) return out.copy(camera.position);
  o.updateWorldMatrix(true, false); out.setFromMatrixPosition(o.matrixWorld);
  const f = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / Math.tan(THREE.MathUtils.degToRad(vmCamera.fov) / 2);
  out.x *= f; out.y *= f;
  return out.applyMatrix4(camera.matrixWorld);
}
export const muzzleWorld = out => ponto('muzzle', out);
export const portWorld = out => ponto('port', out);
