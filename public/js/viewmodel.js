// Arma em 1ª pessoa: arma e luvas modeladas por código, animadas com molas (recuo, peso) e quadros-chave (recarga, inspeção).
// Tudo vive no espaço da câmera da arma (vmScene). Ponto importante: o recuo nunca tira a mira do centro da tela.
import * as THREE from 'three';
import { vmScene, vmCamera, camera } from './world.js';
import { WEAPONS, KNIVES, SKINS, CAMOS } from '../shared/weapons.js';
import { clamp, damp, lerp, rand } from './state.js';
import { Peca, caixa, osso, tubo, torno, normaisSuaves } from './forma.js';
import { matPintado, matAura } from './skins.js';
import { preset } from './settings.js';
import { G } from './state.js';
import { efeitoArma, arruma } from './efeitos.js';
import { montaArma } from './armas3d.js';
import { Mao, POSES, pegada } from './maos.js';
import { Nuvem, emPose } from './pegada.js';
import { PEGADAS } from './pegadas.js';
import { monotona } from './facas.js';
import { corteFaca, passoVfx, rastroGiro } from './vfx.js';
import { montaGranada } from './granada.js';

export const VM = { root: new THREE.Group(), guns: new Map(), cur: -1, flash: null, flashT: 0, cabeca: { x: 0, y: 0, z: 0 } };   // cabeca: giro que as animações pedem à câmera
// arremesso da granada, em segundos desde a tecla: pino, saída da mão, arma de volta e fim da animação
export const ARREMESSO = { pino: 0.235, solta: 0.44, arma: 0.74, fim: 0.92 };
vmScene.add(VM.root);
export const FP = { holder: null, dir: null, esq: null, bracoD: null, bracoE: null, skin: 0, camo: 0, faca: 0, facaCm: 0, at: [0, 0, 0], arma: null };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- Luvas: mãos com esqueleto (maos.js). Zonas: 0 manga (estampa) | 1 malha da luva | 2 detalhe vivo | 3 tiras | 4 couro | 5 tela | 6 metal | 7 pele | 8 unha | 9 luz
export const maoD = new Mao(false), maoE = new Mao(true);
// antebraço ao longo de +Z, do punho (z=0) ao cotovelo, fora da tela. Manga com dobras de tecido, punho de elástico, fivela
// e, no braço esquerdo, um painel de pulso com tela acesa. Zonas: 0 estampa | 1 luva | 2 detalhe | 3 correias | 5 tela | 6 metal
function manga() {
  const NA = 44, NZ = 66, L = 0.46, pos = [], nor = [], zon = [], uvs = [], P = [], O = [];
  const raio = z => { const k = clamp((z - 0.03) / 0.4, 0, 1); return 0.0335 + 0.0265 * Math.pow(k, 0.8); };
  const dobra = (a, z) => {   // vincos em arco, mais fortes perto do punho e do cotovelo, mais fundos do lado de dentro
    const f = Math.exp(-(((z - 0.075) / 0.045) ** 2)) + 0.8 * Math.exp(-(((z - 0.3) / 0.09) ** 2)) + 0.28, dentro = 0.65 + 0.35 * Math.cos(a - 0.6);
    const w = Math.sin(z * 210 + 1.7 * Math.sin(a + z * 14) + 1.1 * Math.sin(a * 2 - z * 31)) + 0.5 * Math.sin(z * 395 - 2.3 * Math.sin(a * 2 + 1 + z * 9));
    return (Math.pow(Math.abs(w / 1.5), 0.7) * Math.sign(w)) * f * dentro;
  };
  for (let i = 0; i <= NZ; i++) { const z = 0.034 + (L - 0.034) * Math.pow(i / NZ, 1.25), ab = 1 + 0.12 * Math.exp(-(((z - 0.046) / 0.012) ** 2));
    for (let j = 0; j <= NA; j++) { const a = j / NA * 6.2832, d = dobra(a, z), k = raio(z) * ab + d * 0.0019; P.push(new THREE.Vector3(Math.cos(a) * k, Math.sin(a) * k * 0.94, z)); O.push(clamp(0.18 - d * 0.42, 0, 0.8)); } }
  const N = P.map((_, q) => { const i = q / (NA + 1) | 0, j = q % (NA + 1), at = (x, y) => P[clamp(x, 0, NZ) * (NA + 1) + (y + NA) % NA]; return V().subVectors(at(i, j + 1), at(i, j - 1)).cross(V().subVectors(at(i + 1, j), at(i - 1, j))).normalize(); });
  const poe = q => { pos.push(...P[q].toArray()); nor.push(...N[q].toArray()); zon.push(O[q] * 0.45); uvs.push(P[q].z / 0.26, (q % (NA + 1)) / NA * 1.0); };
  for (let i = 0; i < NZ; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + 1, c = a + NA + 1, d = c + 1; for (const q of [a, b, d, a, d, c]) poe(q); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setAttribute('zona', new THREE.Float32BufferAttribute(zon, 1));
  return g;
}
function antebraco(esq) {
  const p = new Peca(0.26), an = (z, r, e = 1) => ({ c: [0, 0, z], rx: r, rz: r * e, u: [1, 0, 0], w: [0, 1, 0] });
  p.add(tubo([an(-0.03, 0.021, 0.86), an(-0.012, 0.0262, 0.9), an(0.004, 0.0292, 0.93), an(0.022, 0.0302, 0.94), an(0.05, 0.031, 0.94)], 32, false), 1);
  for (let i = 0; i < 4; i++) { const z = 0.004 + i * 0.0062; p.add(tubo([an(z, 0.0288 + i * 0.0004, 0.93), an(z + 0.0015, 0.0312 + i * 0.0004, 0.93), an(z + 0.004, 0.0312 + i * 0.0004, 0.93), an(z + 0.0055, 0.0288 + i * 0.0004, 0.93)], 32, false), i === 1 ? 2 : 3); }   // elástico do punho
  // correia da manga com fivela
  const zc = esq ? 0.205 : 0.13, rc = esq ? 0.0525 : 0.0468;
  p.add(tubo([an(zc - 0.011, rc - 0.002, 0.95), an(zc - 0.009, rc + 0.0012, 0.95), an(zc + 0.009, rc + 0.0022, 0.95), an(zc + 0.011, rc - 0.001, 0.95)], 32, false), 3);
  p.add(caixa(0.02, 0.006, 0.026, 0.0018), 6, [-rc * 0.45, rc * 0.86, zc], [0, 0, 0.48]); p.add(caixa(0.012, 0.007, 0.007, 0.001), 3, [-rc * 0.455, rc * 0.865, zc], [0, 0, 0.48]);
  if (esq) {   // painel de pulso
    const y = 0.041, c = [0.012, y, 0.118], g = [0, 0, -0.3];
    p.add(caixa(0.05, 0.012, 0.07, 0.004), 3, c, g); p.add(caixa(0.041, 0.004, 0.05, 0.0012), 6, [0.0145, y + 0.0062, 0.113], g); p.add(caixa(0.037, 0.0035, 0.044, 0.001), 5, [0.0151, y + 0.0078, 0.113], g);
    for (let i = 0; i < 3; i++) p.add(caixa(0.007, 0.004, 0.005, 0.001), i ? 6 : 2, [0.0025 + i * 0.0125, y + 0.0098 - i * 0.0038, 0.145], g);
    for (const z of [0.092, 0.145]) p.add(tubo([an(z - 0.005, 0.0405 + (z - 0.092) * 0.07, 0.95), an(z - 0.0035, 0.0432 + (z - 0.092) * 0.07, 0.95), an(z + 0.0035, 0.0436 + (z - 0.092) * 0.07, 0.95), an(z + 0.005, 0.0408 + (z - 0.092) * 0.07, 0.95)], 32, false), 3);
  } else { p.add(caixa(0.017, 0.004, 0.034, 0.0015), 2, [0.014, 0.0555, 0.24], [0, 0, -0.25]); p.add(caixa(0.022, 0.003, 0.04, 0.0014), 3, [0.0135, 0.0535, 0.24], [0, 0, -0.25]); }   // divisa costurada
  const m = manga(); p.l.push({ g: m, zona: 0, o: 0 });
  const G = p.junta(), z = G.attributes.zona, mz = m.attributes.zona, ini = z.count - mz.count; for (let i = 0; i < mz.count; i++) z.setX(ini + i, mz.getX(i));
  const uv = G.attributes.uv, mu = m.attributes.uv; for (let i = 0; i < mu.count; i++) uv.setXY(ini + i, mu.getX(i), mu.getY(i));
  return normaisSuaves(G);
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
// o que aparece fora da luva: pele, ou o pelo, a casca e o metal de quem não é gente
const PELE = 0xb08a72, COURO_BICHO = { p_tigre: 0xe08a34, p_lobo: 0x8496a4, p_sentinela: 0x3a3d46, p_coelho: 0xb9c3d8, p_cyber: 0x30403f, p_naja: 0xb9c4ce, p_mecha: 0xd09a2a, p_robopirata: 0x9a9aa8, p_abissal: 0x7a6ad0, p_cosmico: 0x5a5ab0, p_toxico: 0x7a8a40, p_agua: 0x9aa2d8, p_kiba: 0xdcd2c4, aiko: 0xe8b89a, sakura: 0xeec4a8, yuki: 0xeec4a8, kaze: 0xdba886 }, ROBO = /^p_(sentinela|coelho|cyber|mecha|robopirata)$/;
function vesteBracos(sk) {
  const skin = SKINS[sk] || SKINS[0], vivo = skin.cols[1] ?? 0xffb52e, luva = new THREE.Color(skin.joints).lerp(new THREE.Color(0x2b3038), 0.55), pele = COURO_BICHO[skin.id] || PELE, robo = ROBO.test(skin.id);
  const m = matPintado(skin, [[luva, 0.72], [vivo === skin.cols[0] ? 0xffb52e : vivo, 0.5], [luva.clone().multiplyScalar(0.5), 0.5], [luva.clone().multiplyScalar(0.3).lerp(new THREE.Color(0x2a2f37), 0.6), 0.62], [vivo === skin.cols[0] ? 0x7fe3ff : vivo, 0.2, 0, 0.9], [0x9aa3aa, 0.28, 0.85], [pele, robo ? 0.34 : 0.56, robo ? 0.7 : 0], [new THREE.Color(pele).lerp(new THREE.Color(robo ? 0x20242a : 0xffd9cc), 0.45), 0.28, robo ? 0.7 : 0], [vivo === skin.cols[0] ? 0x7fe3ff : vivo, 0.35, 0, 1.5]], { aspereza: 0.86, trama: 1 });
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
  FP.bracoD = malha(geo('bracoD', () => antebraco(false))); FP.bracoE = malha(geo('bracoE', () => antebraco(true))); VM.root.add(FP.bracoD, FP.bracoE);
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
// ---------- Pegada: a palma encosta e os dedos fecham até tocar esta arma (pegada.js). Calculada uma vez por arma e guardada nela
const graus = p => ({ d: p.d.map(f => f.map(a => a * 57.29578)), t: p.t.map(a => a * 57.29578) }), ABRE = [2, 0, -2, -4];
const INCLINA = -0.5;   // a lâmina se inclina dentro do punho; a mão e o antebraço ficam retos
// calcular leva meio segundo por arma: o jogo usa o resultado pronto de pegadas.js e só calcula o que faltar lá
const chavePega = W => (W.id === 'faca' ? `faca${FP.faca | 0}` : W.id);
function pegaPronta(g, u, W) {
  const P = PEGADAS[chavePega(W)]; if (!P) return calculaPega(g, u, W);
  if (W.id === 'faca') u.inclina = u.noDedo ? 0 : INCLINA; if (P.anel != null) AJUSTE.anel[3] = P.anel;
  const abre = l => Object.fromEntries(Object.entries(l).map(([k, a]) => [k, emPose([a.slice(0, 4), a.slice(4, 8), a.slice(8, 12), a.slice(12, 16)], a.slice(16))]));
  return { d: abre(P.d), e: abre(P.e), offD: V(...P.offD), baseE: V(...P.baseE) };
}
// devolve o texto de pegadas.js, com todas as armas e facas calculadas de novo
export function assaPegadas() {
  for (const k in PEGADAS) delete PEGADAS[k]; const S = {}, n = v => +v.toFixed(5), fecha = l => Object.fromEntries(Object.entries(l).map(([k, p]) => { const q = graus(p); return [k, [...q.d.flat(), ...q.t].map(v => +v.toFixed(1))]; }));
  const guarda = (i) => { const W = WEAPONS[i]; showWeapon(i); const u = VM.guns.get(i).userData, p = u.pega; S[chavePega(W)] = { offD: p.offD.toArray().map(n), baseE: p.baseE.toArray().map(n), d: fecha(p.d), e: fecha(p.e), ...(u.noDedo ? { anel: n(AJUSTE.anel[3]) } : {}) }; };
  WEAPONS.forEach((W, i) => { if (W.id !== 'faca') guarda(i); else for (let f = 0; f < KNIVES.length; f++) { setFirstPersonLook(FP.skin, FP.camo, [0, 0, 0], f, 0); guarda(i); } });
  return Object.entries(S).map(([k, v]) => `  ${k}: ${JSON.stringify(v)},`).join('\n');
}
function calculaPega(g, u, W) {
  const H = pegada(), pai = g.parent, m = new THREE.Matrix4(), nv = () => new Nuvem(), I = new THREE.Matrix4(); pai?.remove(g); g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); const aura = u.auraFx?.visible; if (u.auraFx) u.auraFx.visible = false;
  const e = {}, d = {}; let offD, baseE = V(...AJUSTE.pistola);
  if (W.id === 'faca') {
    u.inclina = u.noDedo ? 0 : INCLINA; u.posa?.(1);
    if (u.noDedo) {   // karambit: o indicador passa pela argola; o cabo segue o osso e os outros três fecham nele
      const osso = maoD.ossos, pol = graus(POSES.anel).t; offD = V(); let bom = null, m0 = -99;
      for (const a of [[34, 2, 66, 36], [46, 2, 72, 40], [56, 2, 78, 44], [64, 2, 86, 48]]) {
        maoD.poeJa(emPose([a, a, a, a], pol));
        for (let ang = -0.5; ang <= 1.1; ang += 0.1) {
          AJUSTE.anel[3] = ang; prendeSolto(g, u, osso[2]); const N = nv().objeto(g, I), ds = [1, 2, 3].map(i => H.fecha(N, i, offD, { abre: ABRE[i] })); let nota = a[0] * 0.02;
          ds.forEach((x, i) => { for (const f of H.falanges(i + 1, x, offD)) if (N.dist(f.p.x, f.p.y, f.p.z, f.r + 0.003) < f.r + 0.0022) nota += f.k ? 1 : 0.6; });
          for (const p of H.palma) { const q = N.dist(p[0], p[1], p[2], 0.004); if (q < 0.0014) nota -= 0.5; else if (q < 0.0036) nota += 0.04; } if (nota > m0) { m0 = nota; bom = { ang, N, ds, a }; }
        }
      }
      AJUSTE.anel[3] = bom.ang; H.soma(bom.N, [bom.a, ...bom.ds], offD); d.anel = emPose([bom.a, ...bom.ds], H.polegar(bom.N, offD, pol));
    } else {
      const arco = u.faca === 3 ? (x, y, z) => z > -0.034 : null, N = nv().objeto(g, I, arco && ((x, y, z) => { _m.set(x, y, z); u.eixo.worldToLocal(_m); return Math.abs(_m.z) < 0.0215; }));   // Presas: os dedos passam por dentro do arco
      offD = V(0, 0, H.meio(N, -0.05, 0.0) - 0.0455); offD = H.encosta(N, offD, 'x', 0.05, -0.05);
      const ds = [0, 1, 2, 3].map(i => H.fecha(N, i, offD, { abre: ABRE[i] })); d.punho = emPose(ds, H.polegar(H.soma(N, ds, offD), offD, graus(POSES.punho).t)); e.punho = d.punho;
    }
  } else {
    const N = nv().objeto(g, I), gat = V(0, -0.007, -0.031);
    offD = V(0, -0.025, 0.03); offD = H.encosta(N, offD, 'x', 0.045, -0.03); offD.x += 0.0008; offD = H.encosta(N, offD, 'z', 0, -0.05, 0.0004);
    const K = nv().objeto(g, I, (x, y, z) => !(z < 0.004 && Math.abs(x) < 0.0095 && y > -0.047)), tres = [1, 2, 3].map(i => H.fecha(K, i, offD, { abre: ABRE[i] })), g1 = H.alcanca(N, 0, offD, gat), g2 = H.alcanca(N, 0, offD, gat.clone().add(V(0, 0, 0.006))), g3 = H.fecha(N, 0, offD, { abre: 7, ini: [-24, 6, 4], ritmo: [1, 0, 0] });
    const M = H.soma(nv().objeto(g, I), [null, ...tres], offD), pol = H.polegar(M, offD, graus(POSES.gatilho).t);
    d.gatilho = emPose([g1, ...tres], pol); d.puxa = emPose([g2, ...tres], pol); d.seguro = emPose([g3, ...tres], pol);
    // esquerda: no guarda-mão (por baixo) ou por fora da direita, na pistola
    const q = u.pistola ? AJUSTE.qPistola : AJUSTE.qApoio, p0 = u.pistola ? V(...AJUSTE.pistola) : V(...u.pts.fore), S = V(-1, 1, 1);
    m.compose(p0, q, S).invert(); const L = nv().objeto(g, m, null, 0.13); let o;
    if (u.pistola) { const R = nv(); H.soma(R, [g1, ...tres], offD, pol); for (const a of R.pts) { _m.set(...a).applyMatrix4(m); L.ponto(_m.x, _m.y, _m.z); } for (const a of H.palma) { _m.set(a[0], a[1], a[2]).add(offD).applyMatrix4(m); L.ponto(_m.x, _m.y, _m.z); } o = V(0, 0, 0.004); }
    else o = V(0, 0.01, H.borda(L, -0.05, 0.03) - 0.067);
    o = H.encosta(L, o, 'x', 0.075, -0.05);
    const nome = u.pistola ? 'apoioPistola' : 'apoio', ds = [0, 1, 2, 3].map(i => H.fecha(L, i, o, { abre: ABRE[i] + 1, aperta: 1 }));
    e[nome] = emPose(ds, H.polegar(H.soma(L, ds, o), o, graus(POSES[nome]).t)); baseE = o.multiply(S).applyQuaternion(q).add(p0);
  }
  if (u.auraFx) u.auraFx.visible = aura; pai?.add(g); return { d, e, offD, baseE };
}
// ---------- Costura: quando uma ação começa, é interrompida ou emenda em outra, a pose nova parte de onde a antiga estava e
// a diferença some aos poucos. É o que tira o teleporte de cancelar recarga, inspeção ou golpe no meio.
class Costura {
  constructor() { this.p = V(); this.q = new THREE.Quaternion(); this.dp = V(); this.dq = new THREE.Quaternion(); this.t = 9; this.w = 20; this.viva = false; }
  // o: objeto já na pose nova; corta: a ação mudou neste quadro; w: pressa (por segundo); k: peso (0 = mirando, sem desvio)
  passo(o, dt, corta, w = 20, k = 1) {
    if (corta && this.viva) { this.dp.copy(this.p).sub(o.position); this.dq.copy(this.q).multiply(_cq.copy(o.quaternion).invert()); if (this.dq.w < 0) this.dq.set(-this.dq.x, -this.dq.y, -this.dq.z, -this.dq.w); this.t = 0; this.w = w; }
    if (this.t * this.w < 9) { this.t += dt; const x = this.t * this.w, f = (1 + x) * Math.exp(-x) * k; o.position.addScaledVector(this.dp, f); o.quaternion.premultiply(_cq.identity().slerp(this.dq, f)); }
    this.p.copy(o.position); this.q.copy(o.quaternion); this.viva = true;
  }
  solta() { this.viva = false; this.t = 9; }
}
const _cq = new THREE.Quaternion(), COST = { arma: new Costura(), esq: new Costura(), faca: new Costura(), par: new Costura() };
const antes = { reload: -1, inspect: -1, nade: -1, melee: 0, escala: -1, w: -1 };
// houve corte? alguma ação começou, acabou ou recomeçou do início neste quadro
function houveCorte(s) {
  let c = false; for (const k of ['reload', 'inspect', 'nade', 'melee', 'escala']) { const a = antes[k], b = s[k] || 0, on = k === 'melee' ? v => v > 0 : v => v >= 0; if (on(a) !== on(b) || (on(b) && b < a - 1e-4)) c = true; antes[k] = b; }
  return c;
}
// troca de arma: a antiga desce com a mão antes de a nova subir
const DESCE = 0.1; let troca = null;
export function trocaArma(i) { if (VM.cur === i && !troca) return showWeapon(i); troca = { i, t: 0, de: 1 }; }
export function showWeapon(i) {
  troca = null; for (const c of Object.values(COST)) c.solta();
  const W = WEAPONS[i]; VM.cur = i;
  let g = VM.guns.get(i);
  if (!g) {
    g = montaArma(W.id, W.id === 'faca' ? FP.facaCm : FP.camo, W.slot === 0 ? FP.at : null, FP.faca);
    g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = false; o.frustumCulled = false; } });
    VM.guns.set(i, g);
  }
  for (const o of VM.guns.values()) if (o !== g) o.parent?.remove(o);
  FP.holder.add(g); FP.arma = g;
  if (FP.par) FP.par.parent?.remove(FP.par); FP.par = g.userData.par || null; if (FP.par) FP.esq.add(FP.par);   // Presas Gêmeas: a segunda lâmina mora na mão esquerda
  const u = g.userData;
  u.muzzle.add(VM.flash); VM.flash.position.set(0, 0, -0.03);
  const pg = u.pega ||= pegaPronta(g, u, W); maoD.pegas = pg.d; maoE.pegas = pg.e; FP.offD = pg.offD; FP.baseE = pg.baseE.clone(); if (FP.par) FP.par.position.copy(pg.offD).negate();
  g.userData.eixo && COST.faca.solta(); FP.esq.visible = FP.bracoE.visible = W.id !== 'faca' || !!FP.par; E.saque = 0; E.bateu = -1; E.temPa = false;
  pente.o && (VM.root.remove(pente.o), pente.o = null);
}

// ---------- Molas: x = valor, v = velocidade; k = rigidez, c = amortecimento
class Mola { constructor(k, c) { this.k = k; this.c = c; this.x = this.v = 0; }
  passo(dt, alvo = 0) { const n = Math.ceil(dt / 0.006), h = dt / n; for (let i = 0; i < n; i++) { this.v += (-this.k * (this.x - alvo) - this.c * this.v) * h; this.x += this.v * h; } return this.x; } }
// balanço do mouse e do passo lateral: molas um pouco abaixo do amortecimento crítico (passam do ponto e voltam, dá peso)
const MS = { x: new Mola(150, 15), y: new Mola(150, 15), lado: new Mola(90, 13), ar: new Mola(70, 11) };
// cotovelos e pulso: chegam depois da arma e balançam; é o que separa a mão do antebraço em vez de tudo andar num bloco só
const CO = { x: new Mola(120, 11), y: new Mola(110, 10), z: new Mola(150, 14) }, PU = { x: new Mola(190, 15), y: new Mola(170, 14), z: new Mola(180, 14) }, _pa = V(), _va = V(), _hq = new THREE.Quaternion(), _h0 = new THREE.Matrix4(), _h1 = new THREE.Matrix4(), _um = V(1, 1, 1);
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
  for (let j = 1; j < tr[0].length; j++) out[j - 1] = monotona(tr, i, t, j);
  return out;
}
// a mesma trilha com velocidade contínua (Catmull-Rom): não para em cada quadro-chave e passa um pouco do ponto, como um gesto de verdade
function curva(tr, t, out) {
  const n = tr.length; let i = 0; while (i < n - 2 && t >= tr[i + 1][0]) i++;
  const a = tr[i], b = tr[i + 1], z = tr[Math.max(0, i - 1)], c = tr[Math.min(n - 1, i + 2)], h = b[0] - a[0], k = clamp((t - a[0]) / h, 0, 1), k2 = k * k, k3 = k2 * k;
  for (let j = 1; j < a.length; j++) {
    const ma = i > 0 ? (b[j] - z[j]) / (b[0] - z[0]) * h * 0.85 : 0, mb = i < n - 2 ? (c[j] - a[j]) / (c[0] - a[0]) * h * 0.85 : 0;
    out[j - 1] = (2 * k3 - 3 * k2 + 1) * a[j] + (k3 - 2 * k2 + k) * ma + (3 * k2 - 2 * k3) * b[j] + (k3 - k2) * mb;
  }
  return out;
}
// mão esquerda livre, no espaço da câmera: [t, x, y, z, rx, ry, rz]
// granada: busca no colete, mostra e puxa o pino, arma o braço ao lado da cabeça, arremessa e acompanha o movimento
const MAO_GRANADA = [[0, -0.12, -0.3, -0.34, 0.2, 0.1, 0.2], [0.09, -0.15, -0.36, -0.3, 0.25, -0.1, 0.25], [0.18, -0.085, -0.12, -0.4, 0.42, -0.62, 0.3], [0.235, -0.078, -0.105, -0.405, 0.46, -0.66, 0.34], [0.275, -0.1, -0.095, -0.39, 0.55, -0.5, 0.5],
  [0.365, -0.225, 0.035, -0.265, 1.5, -0.1, 0.42], [0.44, -0.045, 0.075, -0.5, 0.75, -0.2, 0.12], [0.5, 0.035, -0.03, -0.57, -0.25, -0.35, -0.1], [0.6, 0.055, -0.22, -0.46, -1.0, -0.5, -0.25], [0.74, -0.05, -0.36, -0.34, -0.5, -0.2, 0], [0.92, -0.12, -0.38, -0.3, 0, 0, 0]];
// arma enquanto a esquerda arremessa: [t, x, y, z, rx, ry, rz], somado à pose
const ARMA_GRANADA = [[0, 0, 0, 0, 0, 0, 0], [0.12, 0.035, -0.035, 0.03, 0.16, 0.12, -0.42], [0.25, 0.04, -0.03, 0.035, 0.2, 0.18, -0.5], [0.365, 0.075, -0.05, 0.06, 0.28, 0.02, -0.62], [0.46, 0.03, -0.095, -0.01, 0.02, 0.34, -0.3], [0.6, 0.03, -0.08, 0.01, 0.08, 0.2, -0.2], [0.74, 0.005, -0.01, 0.005, 0.05, 0.02, 0.03], [0.84, 0, 0.002, 0, -0.01, 0, 0.01], [0.92, 0, 0, 0, 0, 0, 0]];
const CABECA_GRANADA = [[0, 0, 0, 0], [0.2, -0.004, 0.004, 0.006], [0.365, 0.02, 0.022, 0.03], [0.46, -0.028, -0.02, -0.03], [0.6, -0.008, -0.004, -0.008], [0.8, 0, 0, 0], [0.92, 0, 0, 0]];
// escalar: a palma chega na beirada e empurra o corpo para cima
const MAO_BEIRA = [[0, -0.2, -0.3, -0.3, 0.5, -0.2, 0.2], [0.24, -0.13, 0.0, -0.46, 0.95, -0.35, 0.9], [0.45, -0.12, -0.09, -0.45, 0.6, -0.4, 1.1], [0.75, -0.12, -0.25, -0.36, 0.15, -0.35, 1.0], [1, -0.16, -0.4, -0.3, 0, -0.2, 0.6]];
const livre = [0, 0, 0, 0, 0, 0], gran = [0, 0, 0, 0, 0, 0], cab = [0, 0, 0];
const _ml = new THREE.Matrix4(), _mh = new THREE.Matrix4(), _pl = V(), _ql = new THREE.Quaternion();
// objetos pequenos que caem na frente da câmera (pino, alavanca)
const soltos = [];
function solta(o, vx, vy, vz) { VM.root.updateMatrixWorld(true); const c = o.clone(); o.matrixWorld.decompose(c.position, c.quaternion, c.scale); VM.root.add(c); soltos.push({ o: c, v: V(vx, vy, vz), w: V(rand(-14, 14), rand(-9, 9), rand(-14, 14)), t: 0.7 }); }
function passoSoltos(dt) { for (let i = soltos.length - 1; i >= 0; i--) { const s = soltos[i]; s.t -= dt; s.v.y -= 7 * dt; s.o.position.addScaledVector(s.v, dt); s.o.rotation.x += s.w.x * dt; s.o.rotation.z += s.w.z * dt; if (s.t <= 0) { VM.root.remove(s.o); soltos.splice(i, 1); } } }
const gra = { k: -1, m: null };
function granadaNaMao(k) {
  if (gra.k !== k) { if (gra.m) maoE.malha.remove(gra.m.g); gra.k = k; gra.m = montaGranada(k); gra.m.g.position.set(-0.011, -0.026, 0.028); gra.m.g.rotation.set(0.1, 0.6, 0.12); maoE.malha.add(gra.m.g); }
  return gra.m;
}
// leva a mão esquerda para a trilha livre (peso 0 a 1), qualquer que seja a posição da arma
function maoLivre(p, peso) {
  if (peso <= 0) return; const esq = FP.esq;
  FP.holder.updateMatrix(); _mh.copy(FP.holder.matrix).invert(); _ml.compose(_pl.set(p[0], p[1], p[2]), _ql.setFromEuler(_e.set(p[3], p[4], p[5], 'YXZ')), _sc.set(1, 1, 1)).premultiply(_mh); _ml.decompose(_pl, _ql, _sc);
  esq.position.lerp(_pl, peso); esq.quaternion.slerp(_ql, peso);
}
// pose da arma na recarga: [x, y, z, rx, ry, rz]. Sons em player.js: 0.12 pente sai, 0.6 encaixa, 0.85 ferrolho.
const POSE_TATICA = [[0, 0, 0, 0, 0, 0, 0], [0.055, -0.014, 0.012, 0.008, 0.06, 0.05, -0.16], [0.105, -0.044, 0.07, 0.028, 0.23, 0.2, -0.5], [0.135, -0.046, 0.046, 0.03, 0.12, 0.2, -0.57], [0.2, -0.052, 0.078, 0.03, 0.29, 0.24, -0.4],
  [0.34, -0.044, 0.056, 0.032, 0.19, 0.28, -0.34], [0.48, -0.052, 0.074, 0.026, 0.28, 0.22, -0.5], [0.575, -0.05, 0.058, 0.024, 0.19, 0.2, -0.53], [0.61, -0.045, 0.1, 0.03, 0.36, 0.15, -0.4], [0.64, -0.042, 0.072, 0.026, 0.22, 0.15, -0.37], [0.665, -0.038, 0.094, 0.022, 0.31, 0.12, -0.31],
  [0.77, -0.012, 0.022, 0.01, 0.09, 0.04, -0.1], [0.88, 0.003, -0.009, -0.005, -0.04, -0.012, 0.04], [1, 0, 0, 0, 0, 0, 0]];
const POSE_VAZIA = [...POSE_TATICA.slice(0, 11), [0.75, -0.036, 0.05, 0.03, 0.17, 0.15, 0.08], [0.81, -0.03, 0.034, 0.036, 0.11, 0.18, 0.2], [0.85, -0.024, 0.022, 0.062, 0.04, 0.16, 0.24], [0.885, -0.016, 0.03, 0.004, 0.17, 0.07, 0.1], [0.94, -0.002, -0.004, -0.003, -0.03, 0, -0.03], [1, 0, 0, 0, 0, 0, 0]];
// mão esquerda com carregador. PESO: [quanto vai ao pente, (livre), quanto vai à alavanca, puxada]. GESTO: desvio em volta do pente [x, y, z] e giro do
// pulso [rx, ry, rz]: larga o guarda-mão, arranca o pente e joga de lado, busca outro no colete, traz inclinado, alinha, encaixa e bate com a palma.
const MAO_TATICA = [[0, 0, 0, 0, 0], [0.095, 1, 0, 0, 0], [0.67, 1, 0, 0, 0], [0.85, 0, 0, 0, 0], [1, 0, 0, 0, 0]];
const MAO_VAZIA = [[0, 0, 0, 0, 0], [0.095, 1, 0, 0, 0], [0.67, 1, 0, 0, 0], [0.785, 0.2, 0, 1, 0], [0.81, 0, 0, 1, 0], [0.85, 0, 0, 1, 1], [0.875, 0, 0, 0.92, 0.95], [0.965, 0, 0, 0, 0], [1, 0, 0, 0, 0]];
const GESTO_INI = [[0, 0, 0, 0, 0, 0, 0], [0.05, -0.05, -0.022, 0.006, 0.12, -0.12, 0.38], [0.095, -0.016, -0.006, 0, 0.06, 0, 0.12], [0.12, 0, 0, 0, 0, 0, 0], [0.15, -0.012, -0.055, 0.008, 0.14, 0, 0.1], [0.2, -0.12, -0.12, 0.04, 0.4, 0.25, 0.75], [0.255, -0.12, -0.2, 0.075, 0.55, 0.1, 0.5],
  [0.3, -0.1, -0.2, 0.08, 0.55, 0, 0.4], [0.395, -0.062, -0.112, 0.04, 0.4, 0.1, 0.5], [0.49, -0.018, -0.066, 0.014, 0.18, 0.02, 0.2], [0.54, -0.003, -0.046, 0.002, 0.03, 0, 0.02], [0.597, 0, 0, 0, 0, 0, 0], [0.628, -0.008, -0.058, 0.004, 0.2, 0, 0.06], [0.656, 0, -0.008, 0, -0.08, 0, 0]];
const GESTO_TATICA = [...GESTO_INI, [0.74, -0.06, -0.035, 0.006, 0.12, -0.1, 0.4], [0.84, -0.018, -0.014, 0, 0.04, -0.03, 0.12], [0.9, 0.001, 0.002, 0, 0, 0, -0.02], [1, 0, 0, 0, 0, 0, 0]];
const GESTO_VAZIA = [...GESTO_INI, [0.73, -0.07, 0.0, 0.03, 0.1, -0.1, 0.35], [0.8, -0.004, 0.004, 0, 0, 0, 0], [0.86, 0, 0, 0, 0, 0, 0], [0.905, -0.075, 0.03, 0.02, 0.25, -0.2, 0.5], [0.96, -0.02, -0.01, 0, 0.05, 0, 0.12], [1, 0, 0, 0, 0, 0, 0]];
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
const POSE_PIST = [[0, 0, 0, 0, 0, 0, 0], [0.05, -0.01, 0.02, 0.01, 0.12, 0.05, -0.1], [0.1, -0.035, 0.09, 0.03, 0.42, 0.24, -0.5], [0.14, -0.036, 0.066, 0.034, 0.27, 0.25, -0.6], [0.2, -0.04, 0.096, 0.03, 0.46, 0.28, -0.44], [0.34, -0.034, 0.076, 0.034, 0.36, 0.32, -0.38], [0.5, -0.04, 0.094, 0.03, 0.44, 0.25, -0.54], [0.575, -0.038, 0.08, 0.03, 0.34, 0.24, -0.55], [0.61, -0.034, 0.122, 0.034, 0.56, 0.18, -0.4], [0.67, -0.026, 0.088, 0.026, 0.36, 0.14, -0.3], [0.77, -0.008, 0.03, 0.016, 0.16, 0.05, -0.08], [0.86, 0, 0.016, 0.022, 0.14, 0, 0.05], [0.92, 0.001, -0.006, -0.004, -0.04, 0, -0.01], [1, 0, 0, 0, 0, 0, 0]];
const POSE_PESADA = [[0, 0, 0, 0, 0, 0, 0], [0.05, -0.03, 0.012, 0.02, 0.08, 0.1, -0.1], [0.1, -0.05, 0.05, 0.035, 0.16, 0.22, -0.3], [0.135, -0.05, 0.03, 0.04, 0.08, 0.24, -0.38], [0.2, -0.054, 0.056, 0.038, 0.18, 0.26, -0.3], [0.34, -0.048, 0.04, 0.04, 0.12, 0.28, -0.26], [0.5, -0.054, 0.05, 0.038, 0.17, 0.25, -0.34], [0.58, -0.05, 0.036, 0.04, 0.1, 0.24, -0.36], [0.61, -0.05, 0.07, 0.04, 0.22, 0.22, -0.28], [0.67, -0.046, 0.05, 0.036, 0.15, 0.2, -0.22], [0.78, -0.035, 0.01, 0.036, 0.04, 0.16, -0.12], [0.83, -0.026, -0.016, 0.034, -0.05, 0.1, -0.05], [0.92, 0.002, -0.006, -0.002, -0.02, 0, 0.02], [1, 0, 0, 0, 0, 0, 0]];
const RECARGA = { escopeta: [POSE_CART, MAO_CART], revolver: [POSE_REV, MAO_REV], pistola: [POSE_PIST, null], metralhadora: [POSE_PESADA, null] };
const faixa = (t, a, b) => clamp((t - a) / (b - a), 0, 1), onda = (t, a, b) => { const k = Math.sin(faixa(t, a, b) * Math.PI); return k * k * (1.5 - 0.5 * k); };   // sobe e desce sem quina
const pose = [0, 0, 0, 0, 0, 0], mao = [0, 0, 0, 0], gesto = [0, 0, 0, 0, 0, 0];

// pente vazio que cai (no espaço da câmera)
const pente = { o: null, v: V(), w: V(), t: 0 };
function soltaPente(p, joga = 0) {   // joga: quanto a mão arremessou de lado
  if (pente.o) VM.root.remove(pente.o);
  const o = pente.o = p.clone(); VM.root.updateMatrixWorld(true); p.matrixWorld.decompose(o.position, o.quaternion, o.scale);
  VM.root.add(o); pente.v.set(rand(-0.25, 0.05) - joga * 0.9, -0.5 - joga * 0.2, rand(-0.1, 0.1)); pente.w.set(rand(-3, 3), rand(-1, 1), rand(-4, 4) + joga * 7); pente.t = 0.7;
}

// munição solta que a mão esquerda traz: cartucho ou carregador rápido do revólver
function municao(tipo) {
  const p = new Peca(0.2), um = (x, y, r, l) => { p.add(torno([[0, l], [r * 0.7, l], [r, l * 0.6], [r, -l]], 10).rotateX(-Math.PI / 2), tipo === 'cart' ? 0 : 2, [x, y, 0]); p.add(torno([[0, -l * 0.5], [r * 1.08, -l * 0.5], [r * 1.08, -l], [0, -l]], 10).rotateX(-Math.PI / 2), 6, [x, y, 0]); };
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
const GUARDA = [[0.2, 0.16, 0.16], [0.24, 0.2, 0.14], [0.2, 0.16, 0.14], [0.22, 0.14, 0.2], [0.2, 0.3, 0.1]], SACA = [0.45, 0.8, 0.85, 0.8, 0.9];
// Cata-vento, inspeção: a mão sobe, vira o lado do giro para os olhos, a faca roda para um lado, volta para o outro e cai no punho
const INSP_CATA = [[0, 0, 0, 0, 0, 0, 0], [0.12, -0.05, 0.06, 0.02, 0.15, 0.55, 0.1], [0.3, -0.075, 0.09, 0.0, 0.1, 0.95, 0.22], [0.48, -0.06, 0.1, 0.0, 0.22, 1.05, -0.12], [0.66, -0.09, 0.08, 0.01, 0.0, 0.85, 0.3], [0.84, -0.045, 0.05, 0.01, 0.12, 0.45, 0.05], [1, 0, 0, 0, 0, 0, 0]], cata = [0, 0, 0, 0, 0, 0];
// Presas Gêmeas, inspeção: as lâminas se cruzam e batem, cada mão gira a sua e elas abrem mostrando os dois lados. [t, x, y, z, rx, ry, rz] da direita; a esquerda é o espelho, um tempo depois
const INSP_GEMEAS = [[0, 0, 0, 0, 0, 0, 0], [0.1, 0.035, 0.0, 0.05, 0.12, -0.25, -0.35], [0.19, -0.075, 0.062, -0.03, 0.05, 0.42, 0.62], [0.27, -0.07, 0.066, -0.03, 0.08, 0.38, 0.56], [0.4, -0.01, 0.06, 0, 0.0, 0.1, 0.0], [0.66, 0.0, 0.066, 0, 0.05, 0.05, 0.05], [0.8, -0.03, 0.055, -0.02, 0.1, 0.95, -0.25], [0.9, -0.028, 0.045, -0.02, 0.06, 0.8, -0.15], [1, 0, 0, 0, 0, 0, 0]];
const gd = [0, 0, 0, 0, 0, 0], ge = [0, 0, 0, 0, 0, 0], MD = [0, 0, 0, 0, 0, 0], ME = [0, 0, 0, 0, 0, 0];
// golpe de uma das mãos: corte de fora para dentro (m) e estocada (arma o braço, a; estoca, e). Devolve o deslocamento e o giro da direita
function golpeGemea(m, a, e, o) { o[0] = -0.17 * m + 0.045 * a - 0.075 * e; o[1] = -0.025 * m + 0.05 * a - 0.005 * e; o[2] = -0.24 * m + 0.09 * a - 0.27 * e; o[3] = 0.12 * m + 0.5 * a - 0.5 * e; o[4] = 0.95 * m + 0.2 * a - 0.12 * e; o[5] = 0.85 * m + 0.35 * a + 0.3 * e; return o; }
const SOCO = [[0, 0], [0.1, -0.12], [0.3, 1], [0.4, 1.05], [0.72, 0.3], [1, 0]], golpe = k => curva(SOCO, k, _gk)[0];
// faca: arma um pouco para trás, corta rápido passando do ponto e volta com um leve balanço (antecipação e continuidade)
const GOLPE = [[0, 0], [0.11, -0.24], [0.29, 1.0], [0.39, 1.16], [0.62, 0.5], [0.85, 0.02], [1, 0]], _gk = [0], golpeFaca = k => curva(GOLPE, k, _gk)[0];
const livreG = [0, 0, 0, 0, 0, 0];
const _p = V(), _m = V(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _pu = V(), _co = V(), _eu = new THREE.Matrix4(), UP = V(0, 1, 0);
// punho preso à mão e cotovelo ancorado fora da tela
// torce: quanto o pulso pode dobrar, em radianos; passou disso, é o cotovelo que acompanha a mão
function poeBraco(braco, maoM, punho, cx, cy, cz, torce = 0.3) {
  _pu.copy(punho).applyMatrix4(maoM.matrixWorld); _co.set(cx, cy, cz).sub(_pu); const L = _co.length(); _co.divideScalar(L || 1);
  _ex.set(0, 0, 1).transformDirection(maoM.matrixWorld); const a = _ex.angleTo(_co); if (a > torce) _co.lerpVectors(_ex, _co, torce / a).normalize(); _co.multiplyScalar(L).add(_pu);
  braco.position.copy(_pu); braco.quaternion.setFromRotationMatrix(_eu.lookAt(_co, _pu, UP));
}
// karambit: a argola abraça a falange do meio do indicador; a manobra gira a faca em volta do próprio dedo
const R_ANEL = new THREE.Matrix4().makeBasis(V(0, 0, -1), V(0, -1, 0), V(-1, 0, 0)), _mI = new THREE.Matrix4(), _mF = new THREE.Matrix4(), _mR = new THREE.Matrix4(), _sc = V(), _q2 = new THREE.Quaternion();
AJUSTE.pente = [0.026, -0.112, 0.008]; const PENTE = { pistola: [0.026, -0.094, 0.012], metralhadora: [0.008, -0.142, 0.004] }, SEM_PENTE = [-0.004, -0.05, -0.012];   // onde a palma fica em relação ao encaixe do pente
AJUSTE.cart = [0.05, 0.027, 0.014];
AJUSTE.mun = [0.012, -0.03, 0.0];
AJUSTE.anel = [0, 0, -0.012, 0.35];   // deslocamento no osso (x, y, z) e inclinação do cabo em volta do dedo
// o mesmo encaixe com a mão na origem, para calcular a pegada antes de a arma entrar em cena
function prendeSolto(g, u, osso) { maoD.malha.updateMatrixWorld(true); _mI.copy(maoD.malha.matrixWorld).invert(); const A = AJUSTE.anel; _mF.multiplyMatrices(_mI, osso.matrixWorld).multiply(_mR.makeTranslation(A[0], A[1], A[2])).multiply(R_ANEL).multiply(_mR.makeRotationX(A[3])); _mF.decompose(u.eixo.position, u.eixo.quaternion, _sc); g.updateMatrixWorld(true); }
function prendeNoDedo(g, u) {
  const b = maoD.indicador(2), A = AJUSTE.anel;
  _mI.copy(g.matrixWorld).invert();
  _mF.multiplyMatrices(_mI, b.matrixWorld).multiply(_mR.makeTranslation(A[0], A[1], A[2])).multiply(R_ANEL).multiply(_mR.makeRotationX(A[3] + (u.giro || 0)));
  _mF.decompose(u.eixo.position, u.eixo.quaternion, _sc);
  u.eixo.updateMatrixWorld(true);
}
const _ex = V();
const PUNHO_D = V(0.0262, -0.0235, 0.133), PUNHO_E = PUNHO_D;   // a esquerda usa o mesmo ponto: a malha dela já é espelhada
// s: { ads, sprint, speed, ground, lookDX, lookDY, reload (0..1 ou -1), reloadEmpty, switching (0..1 ou 0), baixa (0/1), inspect, land, lean, crouch, slide, melee, scoped, visible }
export function updateViewmodel(dt, s, time) {
  if (troca) { troca.t += dt; if (troca.t >= DESCE) { const i = troca.i; showWeapon(i); E.sobe = 0; } }
  const g = FP.arma; if (!g) return;
  if ((G.mode === 'inf' && G.team === 2) !== !!FP.zumbi) veAura(SKINS[FP.skin] || SKINS[0]);   // virou zumbi (ou a partida mudou)
  if (globalThis.__arena?.forca) Object.assign(s, globalThis.__arena.forca);   // modo de teste: congela estados para as fotos
  if (s.switching > 0 && E.sobe != null) { E.sobe0 ??= s.switching; s.switching = clamp((s.switching - E.sobe0) / Math.max(0.05, 1 - E.sobe0), 0.001, 1); } else if (!(s.switching > 0)) E.sobe = E.sobe0 = null;
  const desce = troca ? suave(clamp(troca.t / DESCE, 0, 1)) : 0; if (troca) { s.switching = 0; s.reload = s.inspect = -1; s.melee = 0; }
  const corte = houveCorte(s);
  const u = g.userData, W = WEAPONS[VM.cur], ads = suave(clamp(s.ads, 0, 1)), hip = 1 - ads;
  VM.root.visible = s.visible && !s.scoped;
  if (VM.flashT > 0) { VM.flashT -= dt; if (VM.flashT <= 0) VM.flash.visible = false; }
  const luz = VM.flashT > 0 && !u.abafado ? 0.16 : 0; FP.matBraco.userData.u.clarao.value = luz * 0.8; for (const m of u.mats) if (m.userData.u) m.userData.u.clarao.value = luz * 0.6;
  // atraso em relação ao mouse, passo, corrida
  const pesoArma = W.id === 'faca' ? 0.7 : W.slot === 0 ? 1 : 0.8;   // fuzil arrasta mais que pistola e faca
  E.sx = MS.x.passo(dt, clamp(-s.lookDX * 0.0033 * pesoArma, -0.115, 0.115)); E.sy = MS.y.passo(dt, clamp(s.lookDY * 0.003 * pesoArma, -0.1, 0.1));
  const lado = MS.lado.passo(dt, clamp((s.strafe || 0) / 6, -1, 1)), noAr = MS.ar.passo(dt, s.ground ? 0 : clamp(-(s.vy || 0) / 8, -1, 1));
  if (s.ground && !s.slide) E.bob += dt * (s.speed > 0.4 ? 3.4 + s.speed * 1.15 : 0);
  const amp = (s.ground && !s.slide ? Math.min(1, s.speed / 5.4) : 0) * (0.08 + 0.92 * hip); E.amp = damp(E.amp || 0, amp, 9, dt);
  E.corre = damp(E.corre, s.sprint, 13, dt); E.inc = damp(E.inc, s.lean, 10, dt); E.desliza = damp(E.desliza, s.slide ? 1 : 0, 11, dt); E.baixa = damp(E.baixa, s.baixa ? 1 : 0, 14, dt);
  if (s.land) M.chao.v -= s.land * 9;
  const kz = M.z.passo(dt), krx = M.rx.passo(dt), kry = M.ry.passo(dt), krz = M.rz.passo(dt), ky = M.y.passo(dt), ch = M.chao.passo(dt);
  const rec = s.reload >= 0; const propria = RECARGA[W.id]; VMid = W.id; curva(rec ? (propria ? propria[0] : s.reloadEmpty ? POSE_VAZIA : POSE_TATICA) : s.inspect >= 0 ? INSPECOES[W.id] || INSPECAO : POSE_TATICA, rec ? s.reload : s.inspect >= 0 ? s.inspect : 0, pose);
  const rk = rec ? 1 - ads * 0.5 : hip;
  if (rec && u.pente) {   // a arma sente a mão: o pente saindo, encaixando, o tapa e o ferrolho
    const cruza = t => E.ultimaR >= 0 && E.ultimaR < t && s.reload >= t;
    if (cruza(0.125)) { M.rx.v -= 0.9; M.y.v -= 0.5; } if (cruza(0.597)) { M.rx.v += 1.5; M.y.v += 0.9; M.rz.v += 0.8; } if (cruza(0.656)) { M.rx.v += 1; M.y.v += 0.55; } if (s.reloadEmpty && cruza(0.872)) { M.z.v -= 1; M.rx.v += 0.9; }
  }
  // arremesso: s.nade = segundos desde a tecla (ou -1)
  const nd = s.nade >= 0 && s.nade < ARREMESSO.fim ? s.nade : -1; if (nd >= 0) { curva(ARMA_GRANADA, nd, gran); curva(CABECA_GRANADA, nd, cab); } else { gran.fill(0); cab.fill(0); }
  // corrida tática: arma erguida ao lado do rosto, cano para cima
  E.tat = damp(E.tat || 0, s.tatica && W.id !== 'faca' ? E.corre : 0, 9, dt); const tt = E.tat * hip;
  // mirar: a arma chega num arco curto, com um leve giro
  E.arco = Math.sin(clamp(s.ads, 0, 1) * Math.PI) ** 2;
  // calma: parado e sem atirar os dedos relaxam; qualquer ação firma a mão na hora
  { const agindo = s.melee > 0 || s.reload >= 0 || E.fer > 0 || s.switching > 0 || s.inspect >= 0 || nd >= 0 || s.ads > 0.15 || s.sprint || s.escala >= 0; E.quieto = agindo ? 0 : (E.quieto || 0) + dt; E.calma = damp(E.calma || 0, E.quieto > 0.7 ? 1 - Math.min(0.6, s.speed * 0.12) : 0, agindo ? 16 : 2.5, dt); }
  // saque: a arma nova sobe de baixo com um leve estalo
  const sq = s.switching > 0 ? 1 - Math.min(1, s.switching) : 0, baixo = Math.max(sq * sq * (1 + 2 * (1 - sq)), E.baixa, desce), estalo = s.switching > 0 ? Math.sin(Math.min(1, s.switching) * Math.PI) ** 2 * 0.08 : 0;
  const gemeas = u.faca === 3, mlG = s.melee > 0 && !s.forte ? (W.id === 'faca' ? golpeFaca(s.melee) : golpe(s.melee)) : 0, ml = gemeas ? 0 : mlG,
    // golpe forte: arma o braço para trás e para cima, estoca para a frente e volta
    armaG = s.forte && s.melee > 0 ? suave(faixa(s.melee, 0, 0.4)) * (1 - suave(faixa(s.melee, 0.4, 0.52))) : 0, armaF = gemeas ? 0 : armaG,
    estocaG = s.forte && s.melee > 0 ? suave(faixa(s.melee, 0.4, 0.52)) * (1 - suave(faixa(s.melee, 0.66, 1))) : 0, estoca = gemeas ? 0 : estocaG, faca = W.id === 'faca', c = E.corre * hip, b1 = Math.sin(E.bob), b2 = Math.cos(E.bob * 2);
  let rx = krx * (0.2 + 0.8 * hip) - E.sy * 1.1 * hip - c * 0.34 + pose[3] * rk - baixo * 0.95 + estalo + (b2 * (0.013 + 0.045 * c) + 0.0) * E.amp + gran[3] + tt * 1.12 + E.arco * 0.03 + (Math.sin(time * 1.15 + 0.6) * 0.007 + Math.sin(time * 0.53) * 0.005) * hip;
  let ry = kry * (0.15 + 0.85 * hip) + E.sx * 1.5 * hip + c * 0.5 + pose[4] * rk + 0.035 * hip + b1 * (0.02 + 0.13 * c) * E.amp + gran[4] - tt * 0.28;
  rx += noAr * 0.07 * (0.3 + 0.7 * hip);   // subindo: a arma fica para trás; caindo: levanta o cano
  let rz = krz * (0.3 + 0.7 * hip) - lado * 0.09 * (0.25 + 0.75 * hip) + c * 0.3 + pose[5] * rk - E.inc * 0.12 * hip + E.desliza * 0.3 * hip + E.sx * 0.9 * hip + baixo * 0.35 + b1 * (0.032 + 0.12 * c) * E.amp + gran[5] + tt * 0.1 - E.arco * 0.07;
  if (ml) {
    if (faca && E.combo === 2) { rx -= ml * 0.3; ry += ml * 0.15; rz += ml * 1.5; }   // terceiro golpe: estocada curta girando o punho
    else if (faca) { ry += ml * 1.15 * (E.combo === 1 ? -0.85 : 1); rx += ml * (E.combo === 1 ? -0.3 : 0.15); rz += ml * (E.combo === 1 ? -0.7 : 0.9); }
    else { ry += ml * 1.0; rx += ml * 0.3; rz -= ml * 0.5; }
  }
  rx += armaF * 0.55 - estoca * 0.4; ry += armaF * 0.3 - estoca * 0.25; rz += armaF * 0.7 - estoca * 0.2;
  let gx = 0, gz = 0, mostra = 0;
  if (faca) {
    if (mlG && !E.ml0) {
      // combo de três: corte, contragolpe e estocada; parado por mais de 1,2 s, recomeça do primeiro
      E.combo = time - (E.ultGolpe || 0) > 1.2 ? 0 : ((E.combo ?? -1) + 1) % 3; E.ultGolpe = time;
      E.lado = E.combo === 1 ? -1 : 1; E.saque = 1;
      const d = E.combo === 1 ? -1 : 1; M.rz.v += d * 3.4; M.ry.v += d * 2.2; M.z.v -= E.combo === 2 ? 2.6 : 1.2; M.rx.v += 0.8;
      corteFaca(vmScene, E.combo, corFaca()); if (gemeas && E.combo === 2) corteFaca(vmScene, 1, corFaca());
    }
    E.ml0 = mlG;
    if (estocaG > 0 && !E.es0) { corteFaca(vmScene, 3, corFaca()); M.z.v -= 3.5; M.rx.v -= 1.2; }
    E.es0 = estocaG > 0;
    E.saque = Math.min(1, E.saque + dt / SACA[u.faca]);
    const insp = s.inspect >= 0 && !mlG; u.posa(insp ? s.inspect : E.saque, insp ? 'mostra' : 'saca');
    const firme = 1 - u.solta, G = GUARDA[u.faca]; mostra = insp ? suave(faixa(s.inspect, 0, 0.16)) * (1 - suave(faixa(s.inspect, 0.8, 1))) : 0;
    rx += G[0] * firme; ry += G[1] * firme; rz += G[2] * firme;
    // parado, a lâmina balança de leve entre os dedos, junto com o tamborilar da mão
    { const q = E.calma || 0, w = (time % 8.4) - 2, r = w > 0 && w < 1.1 ? Math.sin(w / 1.1 * Math.PI) ** 2 * Math.sin(w * 11) : 0; if (firme > 0.99 && q > 0.01) { u.eixo.rotateX((Math.sin(time * 0.9) * 0.02 + r * 0.09) * q); u.eixo2?.rotateX((Math.sin(time * 0.9 + 1.4) * 0.02 + r * 0.07) * q); } rx += Math.sin(time * 0.8) * 0.018 * q; ry += Math.sin(time * 0.55 + 1) * 0.03 * q; rz += Math.sin(time * 0.67 + 2) * 0.035 * q; }
    if (!u.noDedo) COST.faca.passo(u.eixo, dt, corte, 20); if (u.eixo2) COST.par.passo(u.eixo2, dt, corte, 20);
    else if (u.noDedo) { if (corte) { const v = (E.giroA || 0) - u.giro; E.giroD = v - Math.round(v / 6.28318) * 6.28318; E.giroT = 0; } E.giroT = (E.giroT ?? 9) + dt; const x = E.giroT * 20; u.giro += (E.giroD || 0) * (1 + x) * Math.exp(-x); E.giroA = u.giro; }
    if (gemeas) {
      if (insp) { curva(INSP_GEMEAS, s.inspect, gd); curva(INSP_GEMEAS, Math.max(0, s.inspect - 0.03), ge); if (s.inspect > 0.185 && E.bateu < 0) { E.bateu = 1; M.rz.v += 1.4; M.z.v -= 0.7; } } else { gd.fill(0); ge.fill(0); if (s.inspect < 0) E.bateu = -1; }
      const cb = E.combo, d = golpeGemea(cb === 1 ? mlG * 0.12 : mlG, armaG, estocaG, MD), e = golpeGemea(cb === 0 ? mlG * 0.12 : mlG * (cb === 2 ? 0.96 : 1), armaG * 0.92, estocaG * 0.97, ME), b0 = mostra;
      rx -= pose[3]; ry -= pose[4]; rz -= pose[5];
      for (let i = 0; i < 6; i++) { gd[i] += d[i]; ge[i] += e[i]; }
      // esquerda: espelho da pose da direita, com o próprio golpe
      E.gx = -(QUADRIL.faca[0] + 0.03) - ge[0] + b1 * 0.006 * E.amp; E.gy = ge[1]; E.gz = ge[2]; E.grx = rx + ge[3]; E.gry = -(G[1] + ge[4]) + E.sx * 1.5 + b1 * 0.02 * E.amp; E.grz = -(G[2] + ge[5]) + E.sx * 0.9 - lado * 0.09;
      rx += gd[3]; ry += gd[4]; rz += gd[5]; mostra = 0; E.mostraG = b0;
    }
    if (u.faca && insp && (mostra || u.faca === 4)) { rx -= pose[3]; ry -= pose[4]; rz -= pose[5]; }
    if (u.faca === 4 && insp) { curva(INSP_CATA, s.inspect, cata); rx += cata[3]; ry += cata[4]; rz += cata[5]; mostra = 0; } else cata.fill(0);
    if (ml && u.faca === 1) { ry += ml * (E.lado > 0 ? -0.1 : -0.9); rz += ml * (E.lado > 0 ? 0.5 : -1.5); gx = ml * (E.lado > 0 ? -0.02 : 0.12); }
    if (ml && u.faca === 2) { ry -= ml * 1.1; rx -= ml * 0.35; rz += ml * (E.lado > 0 ? -0.7 : 0.5); gz = -ml * 0.1; }
    if (ml && E.combo === 2) gz -= ml * 0.14;
    // karambit: o indicador fica na argola e solta os outros dedos na manobra; as outras abrem a mão quando a faca sai do punho
    if (u.noDedo) { maoD.pose({ anel: 1 - u.solta, gira: u.solta }); for (let i = 1; i < 4; i++) { const f = Math.max(0, Math.cos(u.giro - i * 0.55)) * u.solta; maoD.extra(i, 0, -13 * f).extra(i, 2, -8 * f); } maoD.extra(4, 1, 9 * u.solta * Math.max(0, Math.cos(u.giro + 0.9))); }   // cada dedo sai da frente quando a lâmina passa por ele
    else maoD.pose({ punho: 1 - u.solta * 0.8, aberta: u.solta * 0.8 });
    maoD.vida(time, (0.4 + 0.6 * (E.calma || 0)) * firme, u.noDedo ? 1 : 0); if (u.solta > 0.02) maoD.onda((insp ? s.inspect * 4.5 : E.saque * 2.2), 15 * u.solta);   // na manobra os dedos passam a faca de um para o outro
    if (mlG || estocaG) for (let i = 0; i < 4; i++) maoD.extra(i, 2, (Math.abs(mlG) + estocaG) * 7);   // aperta o cabo no golpe
  } else {
    const puxa = clamp(E.fer / 0.07, 0, 1), dedoFora = Math.max(E.corre * hip, rec ? 0.85 : 0, s.inspect >= 0 ? 1 : 0, s.switching > 0 ? 0.6 : 0);
    maoD.pose({ gatilho: (1 - puxa) * (1 - dedoFora), puxa: puxa * (1 - dedoFora), seguro: dedoFora });
    for (let i = 1; i < 4; i++) maoD.extra(i, 2, puxa * 6).extra(i, 0, puxa * 2.5);   // aperta no coice
    maoD.vida(time, (0.4 + 0.6 * (E.calma || 0)) * (1 - puxa), 1);   // e respira, tamborilando no punho
  }
  if (E.bomba > 0) E.bomba -= dt;
  if (!faca) { movePecas(u, s, dt); rx += FP.sx + E.k * 0.1 * hip; ry += FP.sy; rz += FP.sz - E.k * 0.14 * (0.3 + hip * 0.7); }
  FP.holder.quaternion.copy(_q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')));
  // quadril -> mira: mirando, o ponto de mira fica sempre no eixo da câmera, qualquer que seja a rotação
  const h = QUADRIL[W.id] || QUADRIL.fuzil, si = u.pts.sight;
  _m.set(si[0], si[1], si[2]).applyQuaternion(_q); _m.set(-_m.x, -_m.y, -(u.luneta ? 0.1 : u.pistola ? 0.34 : W.scope ? 0.2 : 0.185) - _m.z);
  _p.set(h[0], h[1], h[2]).lerp(_m, ads);
  _p.x += (b1 * 0.0125 + E.sx * 0.35 * hip) * (E.amp + (E.sx ? hip * 0.6 : 0)) + c * 0.02 + pose[0] * rk - ml * 0.12 + E.desliza * -0.02 * hip;
  _p.x -= lado * 0.012 * (0.3 + 0.7 * hip);
  _p.x += gran[0] + b1 * 0.034 * c * E.amp - tt * 0.045; _p.y += gran[1] - b1 * b1 * 0.032 * c * E.amp + tt * 0.055 - E.arco * 0.008; _p.z += gran[2] + tt * 0.09;
  _p.y += noAr * 0.018 * (0.2 + 0.8 * hip);
  _p.y += (b2 * 0.0095 * E.amp + Math.sin(time * 1.5) * 0.0026) * (0.1 + 0.9 * hip) + ky * hip * 0.5 + ch * 0.09 * (0.25 + hip * 0.75) - c * 0.028 + pose[1] * rk - baixo * 0.26 - (s.crouch ? 0.006 : 0) * hip;
  _p.z += kz * (0.55 + 0.45 * hip) + pose[2] * rk - ml * (faca ? 0.26 : 0.2) + c * 0.02;
  if (gemeas) { _p.x += gd[0] + 0.03 - pose[0] * rk; _p.y += gd[1] - pose[1] * rk; _p.z += gd[2] - pose[2] * rk; }
  if (faca) { _p.x += cata[0]; _p.y += cata[1]; _p.z += cata[2]; if (u.faca === 4 && s.inspect >= 0) { _p.x -= pose[0] * rk; _p.y -= pose[1] * rk; _p.z -= pose[2] * rk; } _p.x += gx - mostra * 0.055 - estoca * 0.06 + armaF * 0.02; _p.y += mostra * 0.045 + armaF * 0.06 - estoca * 0.02; _p.z += gz + armaF * 0.08 - estoca * 0.24; }
  FP.holder.position.copy(_p);
  COST.arma.passo(FP.holder, dt, corte, s.melee > 0 ? 34 : 17, hip); _p.copy(FP.holder.position);

  // peças móveis: ferrolho recua no tiro e na alavanca, fica aberto com o pente vazio na recarga
  chave(propria?.[1] || (s.reloadEmpty ? MAO_VAZIA : MAO_TATICA), rec ? s.reload : 0, mao);
  E.fer = Math.max(0, E.fer - dt);
  const aberto = rec && s.reloadEmpty ? (s.reload < 0.79 ? 1 : mao[3]) : Math.sin(clamp(E.fer / 0.07, 0, 1) * Math.PI);
  if (u.ferrolho) u.ferrolho.position.z = Math.max(aberto, u.pistola && s.switching > 0 ? onda(s.switching, 0.4, 0.95) : 0, s.inspect >= 0 ? onda(s.inspect, 0.6, 0.72) : 0) * (u.curso || 0.052);
  // sniper: a mão direita larga o punho e puxa o ferrolho
  const km = u.trinco ? suave(clamp(E.k * 2.2, 0, 1)) : 0; FP.dir.position.set(FP.offD.x + 0.034 * km, FP.offD.y + 0.066 * km, FP.offD.z + km * (0.0 + clamp((E.k - 0.4) / 0.6, 0, 1) * 0.07)); FP.dir.rotation.z = -0.5 * km;
  // mão esquerda: guarda-mão -> pente -> bolso -> pente -> (alavanca) -> guarda-mão
  const esq = FP.esq, bx = FP.baseE; esq.position.copy(bx); let giro = 0; const novo = rec && !!u.pente && !propria?.[1], mg = u.pts.mag;
  if (novo) curva(s.reloadEmpty && !u.pistola && W.id !== 'metralhadora' ? GESTO_VAZIA : GESTO_TATICA, s.reload, gesto); else gesto.fill(0);
  if (rec) {
    const pg = u.pente ? PENTE[W.id] || AJUSTE.pente : u.cartucho ? AJUSTE.cart : SEM_PENTE;
    esq.position.x += (mg[0] + pg[0] - bx.x) * mao[0]; esq.position.y += (mg[1] + pg[1] - bx.y) * mao[0]; esq.position.z += (mg[2] + pg[2] - bx.z) * mao[0];
    if (!novo) { esq.position.y -= mao[1] * 0.3; esq.position.x -= mao[1] * 0.07 + 0.05 * Math.sin(mao[1] * Math.PI); esq.position.z += mao[1] * 0.06; gesto[3] = mao[1] * 0.6; gesto[5] = 0.55 * Math.sin(Math.min(1, mao[1]) * Math.PI); }
    esq.position.lerp(_m.set(-0.012, 0.085, 0.085 + mao[3] * 0.055), mao[2]); giro = mao[2];
    if (novo) { esq.position.x += gesto[0]; esq.position.y += gesto[1]; esq.position.z += gesto[2]; }
  }
  // parado há um tempo, a esquerda solta um pouco, desliza e segura de novo (e a arma sente)
  let ajeita = 0; { const w = (time % 11.3) - 4; if (w > 0 && w < 1.15 && !rec && !faca) ajeita = Math.sin(w / 1.15 * Math.PI) ** 2 * (E.calma || 0); if (ajeita) { esq.position.x -= ajeita * 0.013; esq.position.y -= ajeita * (u.pistola ? 0.01 : 0.016); esq.position.z += Math.sin(w / 1.15 * Math.PI * 2) * 0.014 * (E.calma || 0); } }
  if (u.telha) esq.position.z += E.k * 0.085 * (1 - mao[0]);
  const mt = rec && mao[0] > 0.5 ? (u.cartucho ? 'cart' : u.tambor && s.reload > 0.38 && s.reload < 0.64 ? 'rapido' : null) : null;
  if (mt || FP.mun?.visible) { if (!FP.mun) { FP.mun = malha(geo('mun' + mt, () => municao(mt))); esq.add(FP.mun); } if (mt) { FP.mun.geometry = geo('mun' + mt, () => municao(mt)); FP.mun.material = u.mats[0]; FP.mun.position.set(...AJUSTE.mun); FP.mun.rotation.set(u.cartucho ? 0 : 0.2, 0, 0); if (u.cartucho) { maoE.pinca(FP.mun.position); FP.mun.quaternion.copy(esq.quaternion).invert(); } } FP.mun.visible = !!mt && (!u.cartucho || mao[1] > 0.04); }
  esq.quaternion.copy(u.pistola ? AJUSTE.qPistola : AJUSTE.qApoio); if (u.pistola && mao[0] > 0) esq.quaternion.slerp(AJUSTE.qApoio, suave(clamp(mao[0], 0, 1)));
  // o pulso chega depois da mão: velocidade da mão na tela vira inclinação, com mola
  _va.copy(esq.position).applyQuaternion(FP.holder.quaternion).add(_p); if (E.temPa) _pa.subVectors(_va, _pa).divideScalar(Math.max(dt, 0.004)); else _pa.set(0, 0, 0);
  const solto = Math.min(1, mao[0] + mao[2]) * clamp(Math.hypot(gesto[0], gesto[1]) / 0.05 + mao[1] + (mao[0] < 0.98 ? 1 : 0), 0, 1), px = PU.x.passo(dt, clamp(-_pa.y * 0.32, -0.45, 0.45) * solto), py = PU.y.passo(dt, clamp(_pa.z * 0.25, -0.3, 0.3) * solto), pz = PU.z.passo(dt, clamp(_pa.x * 0.42, -0.5, 0.5) * solto);
  _pa.copy(_va); E.temPa = true;
  esq.quaternion.premultiply(_q2.setFromEuler(_e.set(0.1 * mao[0] + giro * 0.5 + gesto[3] + px - ajeita * 0.05, -giro * 0.5 + gesto[4] + py, -giro * 0.6 + gesto[5] + pz + ajeita * 0.1, 'YXZ')));
  if (novo) { _h1.compose(esq.position, esq.quaternion, _um); }
  // mão esquerda solta da arma: granada ou beirada
  const beira = s.escala >= 0 && nd < 0 ? s.escala : -1; let pl = 0;
  if (nd >= 0) { curva(MAO_GRANADA, nd, livre); pl = faca ? 1 : suave(faixa(nd, 0, 0.09)) * (1 - suave(faixa(nd, 0.62, 0.84))); }
  else if (beira >= 0) { curva(MAO_BEIRA, beira, livre); pl = faca ? 1 : suave(faixa(beira, 0, 0.2)) * (1 - suave(faixa(beira, 0.78, 1))); }
  if (gemeas) { livreG[0] = E.gx; livreG[1] = _p.y - gd[1] + E.gy + b2 * 0.003 * E.amp; livreG[2] = _p.z - gd[2] + E.gz + 0.015; livreG[3] = E.grx; livreG[4] = E.gry; livreG[5] = E.grz; maoLivre(livreG, 1); pl = nd >= 0 ? suave(faixa(nd, 0, 0.09)) * (1 - suave(faixa(nd, 0.62, 0.9))) : beira >= 0 ? suave(faixa(beira, 0, 0.2)) * (1 - suave(faixa(beira, 0.78, 1))) : 0; FP.par.visible = pl < 0.05; }
  maoLivre(livre, pl); COST.esq.passo(FP.esq, dt, corte && (!faca || gemeas), 17); FP.esq.visible = FP.bracoE.visible = !faca || gemeas || pl > 0;
  const naMao = nd >= 0.06 && nd < ARREMESSO.solta;
  if (naMao || gra.m?.g.visible) {
    const m = granadaNaMao(naMao ? s.nadeK | 0 : gra.k);
    if (naMao && !m.g.visible) m.argola.visible = m.g.visible = true;
    if (naMao && m.argola.visible && nd >= ARREMESSO.pino) { solta(m.argola, 0.5, 0.35, 0.1); m.argola.visible = false; }
    if (!naMao) { if (nd >= 0) solta(m.alavanca, -0.7, 0.9, -0.5); m.g.visible = false; }
  }
  passoSoltos(dt);
  // dedos da esquerda: apoio -> abre indo ao pente -> fecha no pente novo -> pinça na alavanca
  if (pl > 0.35) { const ab = nd >= 0 ? suave(faixa(nd, ARREMESSO.solta - 0.02, ARREMESSO.solta + 0.05)) * (1 - suave(faixa(nd, 0.6, 0.78))) : 0; maoE.pose(nd < 0 ? { empurra: 1 } : nd > 0.6 ? { solta: ab, aberta: 1 - ab } : { granada: 1 - ab, solta: ab }); if (nd > 0.2 && nd < 0.27) maoE.extra(4, 2, -14); }
  else if (novo) {
    const t = s.reload, ap = u.pistola ? 'apoioPistola' : 'apoio', abre = onda(t, 0.02, 0.11) + onda(t, 0.185, 0.31) + onda(t, 0.6, 0.76) * 0.8 + (s.reloadEmpty ? onda(t, 0.86, 0.96) : 0), pega = faixa(t, 0.07, 0.11) * (1 - faixa(t, 0.6, 0.63)), tapa = onda(t, 0.605, 0.7);
    maoE.pose({ [ap]: (1 - suave(faixa(t, 0, 0.06))) + suave(faixa(t, s.reloadEmpty ? 0.9 : 0.74, s.reloadEmpty ? 0.985 : 0.88)), aberta: abre, pega: pega * (1 - Math.min(1, abre)), empurra: tapa * 1.6, pinca: mao[2] * 1.4 });
    if (abre > 0.05) maoE.onda(t * 5, 9 * Math.min(1, abre));
  }
  else if (rec && u.cartucho) maoE.pose({ apoio: (1 - mao[0]) ** 2, aberta: 1.6 * mao[0] * (1 - mao[0]), cartucho: mao[0] * mao[0] });
  else if (rec) maoE.pose({ [u.pistola ? 'apoioPistola' : 'apoio']: (1 - mao[0]) * (1 - mao[2]), aberta: 2.2 * mao[0] * (1 - mao[0]) + 0.6 * onda(mao[2], 0, 0.5), pega: mao[0] * mao[0] * (1 - mao[2]), pinca: mao[2] });
  else if (gemeas) { const q = u.solta2 || 0; maoE.pose({ punho: 1 - q * 0.8, aberta: q * 0.8 }).vida(time, (0.4 + 0.6 * (E.calma || 0)) * (1 - q), 0, 1); if (q > 0.02) maoE.onda((s.inspect >= 0 ? s.inspect * 4.5 : E.saque * 2.2) - 0.2, 15 * q); }
  else { maoE.pose({ [u.pistola ? 'apoioPistola' : 'apoio']: 1 - ajeita * 0.55, aberta: ajeita * 0.55 }).vida(time, 0.4 + 0.6 * (E.calma || 0), 0, 1); if (ajeita > 0.02) maoE.onda(time * 1.4, 8 * ajeita); }
  if (novo) maoD.extra(4, 2, -20 * onda(s.reload, 0.07, 0.15)).extra(4, 1, 8 * onda(s.reload, 0.07, 0.15));   // polegar solta o retém
  maoD.passo(dt, faca ? 24 : 28); if (FP.esq.visible) maoE.passo(dt, nd >= 0 ? 32 : novo ? 26 : 18);
  // pente: preso -> cai -> novo vem na mão -> encaixa
  if (u.pente) {
    const r = s.reload, pt = u.pente;
    u.penteQ ||= pt.quaternion.clone(); pt.quaternion.copy(u.penteQ);
    pt.visible = !rec || r < 0.19 || r > 0.275; pt.position.set(u.penteBase[0], u.penteBase[1], u.penteBase[2]); if (s.inspect >= 0 && !u.tampa) pt.position.y -= onda(s.inspect, 0.18, 0.46) * 0.045;   // inspeção: confere o pente
    if (novo && r > 0.12 && r < 0.597) {   // preso na mão: segue a palma, inclinado como ela
      const pg = PENTE[W.id] || AJUSTE.pente; _h0.compose(_m.set(mg[0] + pg[0], mg[1] + pg[1], mg[2] + pg[2]), _hq.copy(AJUSTE.qApoio).premultiply(_q2.setFromEuler(_e.set(0.1, 0, 0, 'YXZ'))), _um).invert(); _h1.multiply(_h0);
      pt.position.applyMatrix4(_h1); pt.quaternion.premultiply(_hq.setFromRotationMatrix(_h1));
    }
    if (rec && E.ultimaR < 0.19 && E.ultimaR >= 0 && r >= 0.19 && r < 0.4) { pt.updateMatrixWorld(true); soltaPente(pt, 1); }
  }
  E.ultimaR = rec ? s.reload : -1;
  if (pente.o) {
    pente.t -= dt; pente.v.y -= 9 * dt; pente.o.position.addScaledVector(pente.v, dt); pente.o.rotation.x += pente.w.x * dt; pente.o.rotation.z += pente.w.z * dt;
    if (pente.t <= 0) { VM.root.remove(pente.o); pente.o = null; }
  }
  VM.root.updateMatrixWorld(true);
  if (faca && u.noDedo) prendeNoDedo(g, u);
  if (u.rastro) rastroGiro(u, dt, corFaca());
  if (u.pingente) balanca(u.pingente, dt, kz, krz);
  arruma(); if (VM.root.visible) efeitoArma(vmScene, g, CAMOS[faca ? FP.facaCm : FP.camo], dt, ads);
  passoVfx(dt); if (u.auraFx) u.auraFx.visible = ads < 0.3;   // a aura some ao mirar (não atrapalha a visão)
  const cx = clamp((CO.x.passo(dt, _p.x) - _p.x) * 1.5, -0.12, 0.12), cy = clamp((CO.y.passo(dt, _p.y) - _p.y) * 1.5, -0.12, 0.12), cz = clamp((CO.z.passo(dt, _p.z) - _p.z) * 1.2, -0.1, 0.1), gira = E.sx * 0.5 * hip, vivo = 0.25 + 0.75 * hip;
  poeBraco(FP.bracoD, FP.dir, PUNHO_D, _p.x + 0.12 + c * 0.05 + (cx + gira + b1 * 0.03 * c * E.amp) * vivo, _p.y - 0.2 + (cy - b2 * 0.02 * E.amp) * vivo, _p.z + 0.46 + cz * vivo, faca ? 0.12 + 0.5 * Math.min(1, Math.abs(mlG) + armaG + estocaG) : 0.3); FP.bracoD.scale.z = FP.bracoE.scale.z = faca ? 1.3 : 1;
  if (FP.esq.visible) poeBraco(FP.bracoE, FP.esq, PUNHO_E, -0.24 + _p.x * 0.4 + (cx + gira + b1 * 0.04 * c * E.amp) * vivo, -0.42 + ads * 0.02 + (cy + b2 * 0.02 * E.amp) * vivo, -0.06 + cz * vivo, gemeas ? 0.12 + 0.5 * Math.min(1, Math.abs(mlG) + armaG + estocaG) : u.pistola && !rec && !pl ? 0.3 : 0.55 + 0.15 * (novo ? 1 : 0) + 0.65 * Math.max(pl, rec && !novo ? 1 : 0));
  // a cabeça acompanha o gesto: recarga, inspeção e arremesso mexem de leve a câmera
  const cb = VM.cabeca, kc = rec ? 0.05 : 0.03; cb.x = damp(cb.x, cab[0] + pose[3] * rk * kc * 0.6 + baixo * -0.012, 16, dt); cb.y = damp(cb.y, cab[1] + pose[4] * rk * kc * 0.4, 16, dt); cb.z = damp(cb.z, cab[2] + pose[5] * rk * kc, 16, dt);
  vmCamera.fov = lerp(61, W.scope ? 38 : u.luneta ? 46 : 45, ads);
  vmCamera.updateProjectionMatrix();
}
// pingente: pêndulo que procura o chão de verdade, com a arma em qualquer posição, e sente tranco, giro do mouse e passo
const PG = { x: new Mola(120, 5.5), z: new Mola(120, 5.5) }, _gr = V();
function balanca(o, dt, kz, krz) {
  _gr.set(0, -1, 0).applyQuaternion(_q2.copy(FP.holder.quaternion).invert()); const t = Math.min(dt, 0.05);
  const ax = Math.atan2(-_gr.z, -_gr.y) - E.sy * 2.2 - kz * 9, az = Math.atan2(_gr.x, -_gr.y) + E.sx * 5 + krz * 1.5 + Math.sin(E.bob) * 0.16 * E.amp;
  o.rotation.x = PG.x.passo(t, clamp(ax, -1.5, 1.5)); PG.z.passo(t, clamp(az, -1.3, 0.05)); if (PG.z.x > 0.08) { PG.z.x = 0.08; PG.z.v *= -0.4; }   // bate na arma e volta
  o.rotation.z = PG.z.x;
}
// posição da boca do cano / janela de ejeção no mundo, corrigida para a diferença de campo de visão entre as duas câmeras
const corFaca = () => { const c = CAMOS[FP.facaCm]; return c?.aura?.[1] ?? c?.tiro ?? c?.cols?.[1] ?? (FP.faca === 4 ? 0x7fe3ff : 0xdff6ff); };
function ponto(k, out) {
  const o = FP.arma?.userData[k]; if (!o) return out.copy(camera.position);
  o.updateWorldMatrix(true, false); out.setFromMatrixPosition(o.matrixWorld);
  const f = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / Math.tan(THREE.MathUtils.degToRad(vmCamera.fov) / 2);
  out.x *= f; out.y *= f;
  return out.applyMatrix4(camera.matrixWorld);
}
export const muzzleWorld = out => ponto('muzzle', out);
export const portWorld = out => ponto('port', out);
