// Armas em 3D. Referencial único: metros, cano para -Z, cima +Y, origem na empunhadura (onde a mão direita segura).
// O fuzil e os acessórios estão aqui; as outras armas, em arsenal.js; as facas, em facas.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Peca, caixa, perfil, cano, torno } from './forma.js';
import { matPintado, estampa } from './skins.js';
import { ARSENAL } from './arsenal.js';
import { montaFaca } from './facas.js';
import { CAMOS } from '../shared/weapons.js';
import { vesteVfx } from './vfx.js';

// Zonas: 0 corpo (recebe a estampa) | 1 segunda cor | 2 detalhe vivo | 3 metal | 4 borracha | 5 ponto luminoso | 6 metal claro | 7 lente
// zonas: 1 polímero escuro | 2 detalhe (aço mais claro) | 3 aço oxidado | 4 borracha | 5 ponto | 6 aço claro | 7 lente
const PAL_PADRAO = [[0x2b2e33, 0.62, 0.05], [0x5f656d, 0.34, 0.7], [0x464b52, 0.32, 0.8], [0x1b1d20, 0.9], [0xff3b30, 0.4, 0, 2.2], [0xa9b1b9, 0.26, 0.85], [0x1d3a4a, 0.08, 0.3]];
const CORPO = { fuzil: 0xb39b74 };   // terra (FDE), como fuzil de verdade
const pino = (r, e = 0.004) => torno([[0, e], [r * 0.8, e], [r, e * 0.6], [r, 0]], 10).rotateZ(-Math.PI / 2);   // disco na lateral direita

// ---------- Fuzil AR-7 "Carcará"
function fuzil() {
  const p = new Peca(0.2);
  // caixa da culatra: corpo claro em cima, azul-ardósia embaixo
  p.add(perfil([[-0.088, 0.047], [0.17, 0.047], [0.17, 0.099], [0.158, 0.107], [-0.066, 0.107], [-0.088, 0.094]], 0.05, 0.006), 0);
  p.add(perfil([[-0.064, 0.05], [-0.064, 0.02], [-0.04, 0.008], [0.03, 0.004], [0.06, 0.01], [0.145, 0.01], [0.15, 0.05]], 0.045, 0.005), 1);
  p.add(perfil([[0.058, 0.02], [0.142, 0.02], [0.15, -0.026], [0.146, -0.033], [0.066, -0.033], [0.06, -0.026]], 0.05, 0.005), 1);
  p.add(perfil([[0.0, 0.012], [0.068, 0.012], [0.068, -0.036], [0.058, -0.043], [0.012, -0.04], [-0.006, -0.02]], 0.015, 0.003, [[[0.012, 0.004], [0.06, 0.004], [0.06, -0.032], [0.018, -0.031], [0.006, -0.018]]]), 3);
  p.add(perfil([[0.03, 0.008], [0.038, 0.008], [0.034, -0.014], [0.04, -0.026], [0.034, -0.026], [0.026, -0.012]], 0.008, 0.002), 2);   // gatilho
  p.add(perfil([[-0.05, 0.016], [0.002, 0.016], [-0.008, -0.03], [-0.016, -0.06], [-0.028, -0.104], [-0.04, -0.11], [-0.078, -0.102], [-0.07, -0.06], [-0.054, -0.02], [-0.062, 0.0]], 0.036, 0.009), 4);   // empunhadura
  p.add(perfil([[-0.03, -0.1], [-0.04, -0.112], [-0.08, -0.104], [-0.078, -0.094]], 0.039, 0.004), 2);
  // guarda-mão vazado, com miolo escuro
  const rasgo = a => [[a, 0.052], [a + 0.036, 0.052], [a + 0.048, 0.078], [a + 0.012, 0.078]];
  p.add(perfil([[0.168, 0.03], [0.395, 0.036], [0.42, 0.048], [0.42, 0.09], [0.405, 0.101], [0.168, 0.101]], 0.054, 0.007, [rasgo(0.19), rasgo(0.247), rasgo(0.304), rasgo(0.361 - 0.004)]), 0);
  p.add(perfil([[0.17, 0.044], [0.41, 0.05], [0.41, 0.09], [0.17, 0.09]], 0.034, 0.003), 4);
  p.add(perfil([[0.18, 0.023], [0.385, 0.029], [0.385, 0.037], [0.18, 0.031]], 0.032, 0.003), 1);
  p.add(perfil([[0.2, 0.0195], [0.31, 0.0225], [0.31, 0.0265], [0.2, 0.0235]], 0.022, 0.0015), 2);
  // trilho superior dentado
  p.add(perfil([[-0.062, 0.105], [0.402, 0.1], [0.402, 0.108], [-0.062, 0.113]], 0.02, 0.0015), 1);
  for (let i = 0; i < 19; i++) p.add(caixa(0.0225, 0.0052, 0.0125, 0.0015), 1, [0, 0.1135 - i * 0.00026, 0.05 - i * 0.0236]);
  // coronha esqueletizada
  p.add(cano(0.0155, 0.09, 12), 3, [0, 0.073, 0.12]);
  p.add(perfil([[-0.135, 0.1], [-0.128, 0.09], [-0.132, 0.054], [-0.175, 0.04], [-0.24, -0.026], [-0.284, -0.032], [-0.284, 0.104], [-0.15, 0.107]], 0.04, 0.007, [[[-0.185, 0.052], [-0.262, 0.052], [-0.262, -0.008], [-0.24, -0.004]]]), 0);
  p.add(perfil([[-0.282, -0.038], [-0.282, 0.108], [-0.297, 0.104], [-0.304, 0.07], [-0.304, 0.0], [-0.297, -0.034]], 0.042, 0.005), 4);
  p.add(perfil([[-0.15, 0.104], [-0.27, 0.104], [-0.262, 0.114], [-0.16, 0.114]], 0.03, 0.004), 1);
  // miudezas: janela de ejeção, retém, seletor, pinos, filete âmbar
  p.add(perfil([[0.028, 0.061], [0.112, 0.061], [0.112, 0.09], [0.028, 0.09]], 0.004, 0.001), 4, [0.0238, 0, 0]);
  p.add(perfil([[0.0, 0.066], [0.022, 0.061], [0.022, 0.09], [0.0, 0.084]], 0.009, 0.002), 1, [0.027, 0, 0]);
  p.add(caixa(0.01, 0.022, 0.016, 0.003), 3, [-0.0265, 0.058, -0.05]);
  for (const [a, b, r, z] of [[0.13, 0.03, 0.0055, 3], [-0.045, 0.034, 0.0055, 3], [-0.012, 0.03, 0.008, 2], [0.02, 0.022, 0.004, 3]]) for (const s of [1, -1]) p.add(s > 0 ? pino(r) : pino(r).rotateZ(Math.PI), z, [s * 0.0215, b, -a]);
  for (const s of [1, -1]) {   // asa de carcará na lateral
    for (let i = 0; i < 3; i++) p.add(perfil([[-0.062 + i * 0.016, 0.066], [-0.053 + i * 0.016, 0.066], [-0.04 + i * 0.016, 0.092 - i * 0.004], [-0.049 + i * 0.016, 0.092 - i * 0.004]], 0.0016, 0.0004), 2, [s * 0.0252, 0, 0]);
    p.add(perfil([[0.185, 0.043], [0.4, 0.0475], [0.4, 0.0495], [0.185, 0.045]], 0.002, 0.0005), 2, [s * 0.0268, 0, 0]);
  }
  p.add(caixa(0.037, 0.008, 0.014, 0.003), 3, [0, 0.0965, 0.092]);   // alavanca de manejo
  return p.junta();
}
function fuzilCano(tipo) {   // 0 original | 1 longo | 2 silenciador | 3 compensador
  const p = new Peca(0.2), y = 0.07, extra = tipo === 1 ? 0.1 : 0;
  p.add(cano(0.0095, 0.1 + extra, 12), 3, [0, y, -0.46 - extra / 2]);
  p.add(caixa(0.024, 0.03, 0.024, 0.004), 1, [0, y + 0.004, -0.432]);
  let boca = 0.51 + extra;
  if (tipo === 2) {
    p.add(cano(0.0215, 0.17, 18), 1, [0, y, -0.585]); p.add(cano(0.0225, 0.014, 18), 2, [0, y, -0.512]); p.add(cano(0.0225, 0.01, 18), 4, [0, y, -0.664]); boca = 0.672;
  } else if (tipo === 3) {
    p.add(caixa(0.034, 0.032, 0.075, 0.007), 1, [0, y, -0.54]); boca = 0.58;
    for (let i = 0; i < 3; i++) p.add(caixa(0.0355, 0.014, 0.0075, 0.002), 4, [0, y + 0.002, -0.522 - i * 0.019]);
    p.add(caixa(0.035, 0.033, 0.007, 0.002), 2, [0, y, -0.501]);
  } else {
    p.add(cano(0.0145, 0.056, 12), 1, [0, y, -boca - 0.022]); p.add(cano(0.0155, 0.008, 12), 2, [0, y, -boca + 0.008]);
    for (let i = 0; i < 2; i++) p.add(caixa(0.0305, 0.006, 0.011, 0.001), 4, [0, y, -boca - 0.02 - i * 0.017]);
    boca += 0.052;
  }
  return { g: p.junta(), boca: [0, y, -boca] };
}
function fuzilMira(tipo) {   // 0 ferro | 1 ponto vermelho | 2 luneta 3x
  const p = new Peca(0.2);
  if (tipo === 1) {
    const y = 0.145;
    p.add(caixa(0.03, 0.01, 0.052, 0.003), 4, [0, 0.12, -0.02]);
    const m = [[-0.022, -0.024], [0.022, -0.024], [0.022, 0.017], [0.015, 0.025], [-0.015, 0.025], [-0.022, 0.017]].map(q => new THREE.Vector2(...q)), f = [[-0.0175, -0.0185], [0.0175, -0.0185], [0.0175, 0.0145], [0.0125, 0.0205], [-0.0125, 0.0205], [-0.0175, 0.0145]].map(q => new THREE.Vector2(...q));
    const sh = new THREE.Shape(m); sh.holes.push(new THREE.Path(f));
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.026, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0015, bevelOffset: -0.0015, bevelSegments: 1 }); g.deleteAttribute('uv'); g.translate(0, y, -0.034);
    p.add(g, 1); p.add(pino(0.007, 0.006), 2, [0.0215, 0.128, -0.004]);
    return { g: p.junta(), mira: [0, y, -0.02], ponto: true };
  }
  if (tipo === 2) {
    const y = 0.153;
    p.add(caixa(0.026, 0.02, 0.07, 0.004), 4, [0, 0.122, -0.04]);
    const tubo = (r, r2, L, z, zona) => p.add(torno([[r * 0.84, L / 2], [r, L / 2], [r2, -L / 2], [r2 * 0.84, -L / 2], [r * 0.84, L / 2]], 22).rotateX(Math.PI / 2), zona, [0, y, z]);
    tubo(0.0245, 0.0245, 0.032, 0.012, 1); tubo(0.0245, 0.033, 0.034, -0.021, 1); tubo(0.033, 0.034, 0.03, -0.053, 1); tubo(0.0352, 0.0352, 0.007, -0.07, 2); tubo(0.0262, 0.0262, 0.012, 0.03, 4);   // curta e larga: sobra campo de visão
    p.add(torno([[0, 0.012], [0.011, 0.012], [0.0125, 0.0]], 12), 2, [0, y + 0.023, -0.012]);
    p.add(pino(0.011, 0.012), 4, [0.023, y, -0.012]);
    return { g: p.junta(), mira: [0, y, 0.03], luneta: true };
  }
  // alça e massa dobráveis
  p.add(caixa(0.022, 0.008, 0.03, 0.002), 4, [0, 0.12, 0.034]);
  for (const s of [-1, 1]) p.add(perfil([[-0.048, 0.118], [-0.028, 0.118], [-0.033, 0.163], [-0.043, 0.163]], 0.004, 0.0012), 1, [s * 0.0125, 0, 0]);   // vão livre: não esconde o alvo
  p.add(caixa(0.022, 0.008, 0.026, 0.002), 4, [0, 0.115, -0.372]);
  for (const s of [-1, 1]) p.add(perfil([[0.362, 0.114], [0.384, 0.114], [0.377, 0.163], [0.369, 0.163]], 0.003, 0.001), 1, [s * 0.0135, 0, 0]);
  p.add(caixa(0.0028, 0.04, 0.0035, 0.0006), 1, [0, 0.134, -0.373]); p.add(caixa(0.0042, 0.0042, 0.0046, 0.0008), 5, [0, 0.156, -0.3728]);
  return { g: p.junta(), mira: [0, 0.156, 0.038] };
}
function fuzilPente(tipo) {   // 0 original | 1 estendido | 2 rápido. Origem no encaixe.
  const p = new Peca(0.2), k = tipo === 1 ? 0.052 : tipo === 2 ? -0.03 : 0;
  const c = t => [t * t * 0.2 + t * 0.06, -t];   // curva do pente: avança conforme desce
  const L = 0.148 + k, frente = [], tras = [];
  for (let i = 0; i <= 5; i++) { const t = i / 5 * L, [a, b] = c(t); frente.push([a * 1.0 + 0.032, b]); tras.unshift([a * 1.0 - 0.032, b - t * 0.1]); }
  p.add(perfil([...frente, ...tras], 0.029, 0.005), 1);
  for (let i = 1; i < 4 + (tipo === 1 ? 1 : 0); i++) { const t = i * 0.034 + 0.012, [a, b] = c(t); if (t < L - 0.02) p.add(caixa(0.0312, 0.007, 0.046, 0.0015), 4, [0, b - t * 0.05, -a], [0.1 + t * 1.3, 0, 0]); }
  const [a, b] = c(L);
  p.add(caixa(0.034, 0.016, 0.073, 0.004), 2, [0, b - 0.01, -a], [0.1 + L * 1.0, 0, 0]);
  if (tipo === 2) p.add(perfil([[a - 0.02, b - 0.014], [a + 0.02, b - 0.018], [a + 0.015, b - 0.045], [a - 0.017, b - 0.042]], 0.014, 0.004, [[[a - 0.011, b - 0.021], [a + 0.011, b - 0.024], [a + 0.008, b - 0.037], [a - 0.009, b - 0.035]]]), 2);
  p.add(caixa(0.018, 0.01, 0.05, 0.003), 6, [0, 0.003, 0]);   // munição à mostra no topo
  return p.junta();
}
function ferrolho() { const p = new Peca(0.2); p.add(perfil([[0.032, 0.0645], [0.108, 0.0645], [0.108, 0.0865], [0.032, 0.0865]], 0.004, 0.0015), 6, [0.0252, 0, 0]); p.add(caixa(0.012, 0.007, 0.01, 0.002), 3, [0.03, 0.079, -0.095]); return p.junta(); }

const geos = new Map();
const geo = (k, fn) => { if (!geos.has(k)) geos.set(k, fn()); return geos.get(k); };
const pontoTex = (() => { let t; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 30); r.addColorStop(0, '#ff4a3c'); r.addColorStop(0.3, '#ff2a20'); r.addColorStop(0.42, 'rgba(255,40,30,.5)'); r.addColorStop(1, 'rgba(255,40,30,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return (t = new THREE.CanvasTexture(c)); }; })();

function poePonto(raiz, s, p) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: pontoTex(), transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
  sp.scale.setScalar(s.luneta ? 0.0046 : 0.0058); sp.position.set(p[0], p[1], p[2] - 0.012); sp.renderOrder = 9; raiz.add(sp); raiz.userData.ponto = sp;
}
function montaFuzil(camo, at) {
  const cor = { pat: 'solido', cols: [CORPO.fuzil] };
  const m = matPintado(camo?.color != null ? camo : cor, PAL_PADRAO, { aspereza: 0.5, vfx: true });
  const raiz = new THREE.Group(), [mi, ca, pe] = at;
  const por = (g, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(0, y, z); raiz.add(o); return o; };
  por(geo('fuzil', fuzil));
  const c = geo('cano' + ca, () => fuzilCano(ca)), s = geo('mira' + mi, () => fuzilMira(mi));
  por(c.g); por(s.g);
  const f = por(geo('ferrolho', ferrolho)), pente = por(geo('pente' + pe, () => fuzilPente(pe)), -0.028, -0.104);
  pente.rotation.x = -0.06;
  if (s.ponto || s.luneta) {
    poePonto(raiz, s, s.mira);
  }
  raiz.userData.pts = { fore: [0, 0.026, -0.285], muzzle: c.boca, sight: s.mira, mag: [0, -0.03, -0.104], port: [0.034, 0.076, -0.07] };
  Object.assign(raiz.userData, { ferrolho: f, pente, penteBase: [0, -0.028, -0.104], abafado: ca === 2, luneta: !!s.luneta, mats: [m], len: 0.86 });
  return raiz;
}

// ---------- As outras nove (arsenal.js), com as mesmas miras, canos e pentes encaixados no trilho de cada uma
function montaArsenal(id, camo, [mi, ca, pe]) {
  const D = ARSENAL[id], m = matPintado(camo?.color != null ? camo : { pat: 'solido', cols: [D.cor], metal: id === 'revolver' ? 0.6 : 0 }, PAL_PADRAO, { aspereza: 0.5, vfx: true });
  const raiz = new THREE.Group(), u = raiz.userData, por = (g, p = [0, 0, 0]) => { const o = new THREE.Mesh(g, m); o.position.set(...p); raiz.add(o); return o; };
  por(geo(id, D.corpo));
  const [yb, fb] = D.boca; let boca = [0, yb, -fb];
  if (!D.pistola) { const c = geo('cano' + ca, () => fuzilCano(ca)), d = [0, yb - 0.07, 0.51 - fb]; por(c.g, d); boca = c.boca.map((v, i) => v + d[i]); }
  const optica = mi > 0 && D.trilho, s = optica ? geo('mira' + mi, () => fuzilMira(mi)) : geo('mira_' + id, D.mira), dy = optica ? D.trilho - 0.113 : 0;
  if (s.g) por(s.g, [0, dy, 0]);
  const mira = [s.mira[0], s.mira[1] + dy, s.mira[2]];
  if (s.ponto || s.luneta) poePonto(raiz, s, mira);
  if (D.ferrolho) u.ferrolho = por(geo('fer_' + id, D.ferrolho)); u.curso = D.curso || 0.048;
  if (D.pente) { u.pente = por(geo('pente_' + id + pe, () => D.pente(pe)), D.pos); u.pente.rotation.x = D.incl || 0; u.penteBase = D.pos; }
  for (const k of ['telha', 'trinco', 'tampa', 'tambor', 'cao']) if (D[k]) { const p = D['pos' + k[0].toUpperCase() + k.slice(1)]; (u[k] = por(geo(k + '_' + id, D[k]), p)).userData.p0 = p; }
  u.pts = { fore: D.fore, muzzle: boca, sight: mira, mag: D.mag || D.pos || [0, 0, 0], port: D.port };
  Object.assign(u, { cartucho: !!D.cartucho, vertical: !!D.vertical, abafado: ca === 2 && !D.pistola, luneta: !!s.luneta, mats: [m], len: D.len, pistola: !!D.pistola });
  return raiz;
}
// id da arma, índice da skin (na faca, o da pintura da faca), acessórios [mira, cano, pente], modelo da faca
export function montaArma(id, cm = 0, at = [0, 0, 0], f = 0) {
  const camo = CAMOS[cm] || CAMOS[0], a = [0, 1, 2].map(i => at?.[i] | 0);
  const g = id === 'fuzil' ? montaFuzil(camo, a) : id === 'faca' ? montaFaca(cm, f) : montaArsenal(ARSENAL[id] ? id : 'smg', camo, a);
  g.userData.id = id;
  for (const [k, p] of Object.entries(g.userData.pts)) { const o = new THREE.Object3D(); o.position.set(...p); g.add(o); g.userData[k] = o; }
  if (g.userData.par) vesteVfx(g.userData.par, camo);
  vesteVfx(g, camo);   // camuflagens com aura: partículas e adesivo animado (vfx.js)
  return g;
}
// Nas mãos dos outros soldados ninguém vê peça correndo: a arma vira uma malha só (uma chamada de desenho em vez de seis).
export function uneArma(g, chave) {
  const ms = g.children.filter(o => o.isMesh && !o.userData.fx); if (ms.length < 2) return g;
  const geom = geo('una_' + chave, () => mergeGeometries(ms.map(o => { o.updateMatrix(); return o.geometry.clone().applyMatrix4(o.matrix); })));
  for (const o of ms) g.remove(o); g.add(new THREE.Mesh(geom, ms[0].material)); return g;
}
export { estampa };
