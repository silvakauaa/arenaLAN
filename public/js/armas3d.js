// Armas em 3D. Referencial único: metros, cano para -Z, cima +Y, origem na empunhadura (onde a mão direita segura).
// O fuzil e os acessórios estão aqui; as outras armas, em arsenal.js; as facas, em facas.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { QUAL } from './forma.js';
import { Peca, peca, caixa, perfil, cano, torno, placa, arred, pino, pondera, nosLados, parafuso, pinos, chapa, ranhuras, punho, gatilho, trilho, janela, argola, seletor, soleira, guardaMao, caixaBaixa } from './pecas.js';
import { matPintado, estampa } from './skins.js';
import { ARSENAL, carregador, correR, ferro } from './arsenal.js';
import { montaFaca } from './facas.js';
import { carenagem, carenagemPente, pingente, temKit } from './kits.js';
import { CAMOS } from '../shared/weapons.js';
import { vesteVfx } from './vfx.js';

// Zonas: 0 corpo (recebe a estampa) | 1 segunda cor | 2 detalhe vivo | 3 metal | 4 borracha | 5 ponto luminoso | 6 metal claro | 7 lente
// zonas: 1 polímero escuro | 2 detalhe (aço mais claro) | 3 aço oxidado | 4 borracha | 5 ponto | 6 aço claro | 7 lente
const PAL_PADRAO = [[0x2b2e33, 0.62, 0.05], [0x5f656d, 0.34, 0.7], [0x464b52, 0.32, 0.8], [0x1b1d20, 0.9], [0xff3b30, 0.4, 0, 2.2], [0xa9b1b9, 0.26, 0.85], [0x1d3a4a, 0.08, 0.3]];
const CORPO = { fuzil: 0xb39b74 };   // terra (FDE), como fuzil de verdade

// ---------- Fuzil AR-7 "Carcará"
const fuzil = () => peca(p => {
  p.add(placa([[-0.088, 0.054], [0.168, 0.054], [0.168, 0.1], [0.156, 0.108], [-0.06, 0.108, 0.012], [-0.088, 0.096, 0.01]], 0.0455, 0.007), 0);
  caixaBaixa(p, 0, -0.072, 0.158, 0.06, 0.06, 0.146, -0.03, 0.039);
  punho(p); gatilho(p); trilho(p, -0.062, 0.402, 0.113);
  guardaMao(p, [[0.17, 0.034], [0.37, 0.037], [0.415, 0.05, 0.014], [0.42, 0.074], [0.408, 0.106], [0.17, 0.108]], 0.05, [[0.19, 0.242, 0.0865, 0.006], [0.254, 0.306, 0.0865, 0.006], [0.318, 0.37, 0.0865, 0.006], [0.19, 0.242, 0.058, 0.006], [0.254, 0.306, 0.0585, 0.006], [0.318, 0.37, 0.06, 0.006]]);
  trilho(p, 0.33, 0.385, 0.0305, 1, true, 0.02);
  chapa(p, 2, 0.0251, [[0.182, 0.0715], [0.396, 0.0715], [0.4, 0.0735], [0.182, 0.0735]], 0.0016, 0.0006); parafuso(p, 0.0252, 0.18, 0.044, 0.0036); parafuso(p, 0.0252, 0.388, 0.09, 0.0036);
  // coronha regulável no tubo com encaixes
  p.add(cano(0.0145, 0.13, 20), 3, [0, 0.076, 0.14]); for (let i = 0; i < 3; i++) p.add(cano(0.0162, 0.005, 20), 1, [0, 0.076, 0.094 + i * 0.012]);
  p.add(placa([[-0.13, 0.1], [-0.132, 0.056], [-0.18, 0.046, 0.024], [-0.236, -0.012, 0.024], [-0.256, -0.034], [-0.284, -0.034], [-0.284, 0.1], [-0.15, 0.106]], 0.037, 0.005, [arred([[-0.196, 0.052], [-0.268, 0.052], [-0.268, -0.008], [-0.25, -0.004]], 0.008)], 0.009), 0);
  p.add(placa([[-0.148, 0.103], [-0.272, 0.101], [-0.264, 0.114], [-0.16, 0.116]], 0.029, 0.005, [], 0.006), 4); soleira(p, -0.284, -0.038, 0.102, 0.039); p.add(placa([[-0.15, 0.052], [-0.18, 0.05], [-0.178, 0.036], [-0.156, 0.044]], 0.016, 0.003, [], 0.004), 1); ranhuras(p, 0.0184, -0.176, 0.066, 0.09, 4, 0.0075);
  // miudezas: janela de ejeção com tampa, defletor, retém, seletor, alavanca de manejo
  janela(p, 0.026, 0.114, 0.061, 0.09, 0.0218); p.add(placa([[0.026, 0.0545], [0.112, 0.0545], [0.112, 0.06], [0.026, 0.06]], 0.004, 0.0012, [], 0.002), 1, [0.0232, 0, 0]);
  p.add(placa([[-0.002, 0.066], [0.02, 0.061], [0.02, 0.091], [-0.002, 0.084]], 0.009, 0.0028, [], 0.005), 0, [0.0235, 0, 0]);
  p.add(placa([[0.036, 0.036], [0.05, 0.036], [0.048, 0.054], [0.038, 0.052]], 0.004, 0.0012, [], 0.003), 3, [-0.021, 0, 0]);
  seletor(p, 0.0195, -0.032, 0.034); pinos(p, 0.0195, [[-0.06, 0.047], [0.018, 0.028], [0.15, 0.047]]); nosLados(p, 3, 0.0195, 0.02, 0.05, () => pino(0.0046, 0.0036)); argola(p, -0.02, 0.05, -0.078);
  for (let i = 0; i < 3; i++) chapa(p, 2, 0.0229, [[-0.062 + i * 0.015, 0.067], [-0.054 + i * 0.015, 0.067], [-0.042 + i * 0.015, 0.094 - i * 0.004], [-0.05 + i * 0.015, 0.094 - i * 0.004]], 0.0018, 0.001);   // asa de carcará
  p.add(placa([[-0.098, 0.093], [-0.084, 0.093], [-0.084, 0.103], [-0.1, 0.101]], 0.038, 0.002, [], 0.003), 3);
});
function fuzilCano(tipo) {   // 0 original | 1 longo | 2 silenciador | 3 compensador
  const p = new Peca(0.2), y = 0.07, extra = tipo === 1 ? 0.1 : 0, seg = QUAL.leve ? 10 : 22;
  p.add(cano(0.0092, 0.1 + extra, seg), 3, [0, y, -0.46 - extra / 2]);
  p.add(placa([[0.421, 0.056], [0.444, 0.056], [0.444, 0.082], [0.437, 0.091], [0.421, 0.091]], 0.023, 0.004, [], 0.004), 1); parafuso(p, 0.0112, 0.433, 0.063, 0.003);
  let boca = 0.51 + extra;
  if (tipo === 2) {
    p.add(cano(0.0215, 0.17, seg), 1, [0, y, -0.585]); p.add(cano(0.0225, 0.014, seg), 2, [0, y, -0.512]); p.add(cano(0.0222, 0.01, seg), 4, [0, y, -0.664]); boca = 0.672;
    for (let i = 0; i < 9; i++) p.add(cano(0.0219, 0.0026, seg), 4, [0, y, -0.53 - i * 0.0055]);
  } else if (tipo === 3) {
    p.add(placa([[0.503, y - 0.0155], [0.572, y - 0.0155], [0.578, y], [0.572, y + 0.016], [0.503, y + 0.016]], 0.032, 0.006, [], 0.005), 1); boca = 0.58;
    for (let i = 0; i < 3; i++) p.add(placa([[0.518 + i * 0.018, y - 0.008], [0.525 + i * 0.018, y - 0.008], [0.529 + i * 0.018, y + 0.01], [0.522 + i * 0.018, y + 0.01]], 0.0326, 0.0008, [], 0.002), 4);
    p.add(caixa(0.0335, 0.033, 0.005, 0.002), 2, [0, y, -0.502]); p.add(cano(0.0068, 0.004, seg), 4, [0, y, -0.5775]);
  } else {
    p.add(cano(0.0122, 0.012, seg), 3, [0, y, -boca + 0.001]); p.add(cano(0.0138, 0.05, seg, 0.0132, 0.0066), 1, [0, y, -boca - 0.028]); p.add(cano(0.0144, 0.0045, seg), 2, [0, y, -boca - 0.007]);
    for (let k = 0; k < 6; k++) { const a = k * 1.0472; p.add(caixa(0.0045, 0.0024, 0.026, 0.0011), 4, [Math.cos(a) * 0.0131, y + Math.sin(a) * 0.0131, -boca - 0.031], [0, 0, a - 1.5708]); }
    boca += 0.052;
  }
  return { g: pondera(p.junta()), boca: [0, y, -boca] };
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
  return ferro(0.113, -0.038, 0.373)();
}
const fuzilPente = carregador(0.148, 0.032, 0.029, 0.42);
const ferrolho = correR(0.032, 0.108, 0.064, 0.087, 0.0236);

const geos = new Map();
const geo = (k, fn) => { if (QUAL.leve) k += '~'; if (!geos.has(k)) geos.set(k, fn()); return geos.get(k); };
const pontoTex = (() => { let t; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 30); r.addColorStop(0, '#ff4a3c'); r.addColorStop(0.3, '#ff2a20'); r.addColorStop(0.42, 'rgba(255,40,30,.5)'); r.addColorStop(1, 'rgba(255,40,30,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return (t = new THREE.CanvasTexture(c)); }; })();

function poePonto(raiz, s, p) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: pontoTex(), transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
  sp.scale.setScalar(s.luneta ? 0.0046 : 0.0058); sp.position.set(p[0], p[1], p[2] - 0.012); sp.renderOrder = 9; raiz.add(sp); raiz.userData.ponto = sp;
}
// linha com modelo próprio: a carenagem entra como mais uma malha, a do pente se funde a ele (cai junto) e o pingente fica solto para balançar
const penteDaLinha = (id, k, pe, fn) => (k && temKit(k, id) ? geo(`pente_${id}${pe}_${k}`, () => { const a = fn(pe), b = carenagemPente(k, id, pe); return b ? mergeGeometries([a, b]) : a; }) : null);
function vesteLinha(raiz, id, camo, m) {
  const k = camo?.kit; if (!k || !temKit(k, id)) return; const u = raiz.userData, c = new THREE.Mesh(geo(`linha_${k}_${id}`, () => carenagem(k, id)), m);
  if (id === 'pistola' && u.ferrolho) u.ferrolho.geometry = geo(`fer_${id}_${k}`, () => mergeGeometries([u.ferrolho.geometry, c.geometry])); else raiz.add(c);
  if (QUAL.leve) return; const p = pingente(k, id), o = new THREE.Group(); o.position.set(...p.pos); o.add(new THREE.Mesh(geo(`ping_${k}`, () => p.g), m)); raiz.add(o); u.pingente = o;
}
function montaFuzil(camo, at) {
  const cor = { pat: 'solido', cols: [CORPO.fuzil] };
  const m = matPintado(camo?.color != null ? camo : cor, camo?.pal || PAL_PADRAO, { aspereza: 0.5, vfx: true, gasto: 1 });
  const raiz = new THREE.Group(), [mi, ca, pe] = at;
  const por = (g, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(0, y, z); raiz.add(o); return o; };
  por(geo('fuzil', fuzil));
  const c = geo('cano' + ca, () => fuzilCano(ca)), s = geo('mira' + mi, () => fuzilMira(mi));
  por(c.g); por(s.g);
  const f = por(geo('ferrolho', ferrolho)), pente = por(penteDaLinha('fuzil', camo?.kit, pe, fuzilPente) || geo('pente' + pe, () => fuzilPente(pe)), -0.028, -0.104);
  pente.rotation.x = -0.06;
  if (s.ponto || s.luneta) {
    poePonto(raiz, s, s.mira);
  }
  raiz.userData.pts = { fore: [0, 0.026, -0.285], muzzle: c.boca, sight: s.mira, mag: [0, -0.03, -0.104], port: [0.034, 0.076, -0.07] };
  Object.assign(raiz.userData, { ferrolho: f, pente, penteBase: [0, -0.028, -0.104], abafado: ca === 2, luneta: !!s.luneta, mats: [m], len: 0.86 }); vesteLinha(raiz, 'fuzil', camo, m);
  return raiz;
}

// ---------- As outras nove (arsenal.js), com as mesmas miras, canos e pentes encaixados no trilho de cada uma
function montaArsenal(id, camo, [mi, ca, pe]) {
  const D = ARSENAL[id], m = matPintado(camo?.color != null ? camo : { pat: 'solido', cols: [D.cor], metal: id === 'revolver' ? 0.6 : 0 }, camo?.pal || PAL_PADRAO, { aspereza: 0.5, vfx: true, gasto: 1 });
  const raiz = new THREE.Group(), u = raiz.userData, por = (g, p = [0, 0, 0]) => { const o = new THREE.Mesh(g, m); o.position.set(...p); raiz.add(o); return o; };
  por(geo(id, D.corpo));
  const [yb, fb] = D.boca; let boca = [0, yb, -fb];
  if (!D.pistola) { const c = geo('cano' + ca, () => fuzilCano(ca)), d = [0, yb - 0.07, 0.51 - fb]; por(c.g, d); boca = c.boca.map((v, i) => v + d[i]); }
  const optica = mi > 0 && D.trilho, s = optica ? geo('mira' + mi, () => fuzilMira(mi)) : geo('mira_' + id, D.mira), dy = optica ? D.trilho - 0.113 : 0;
  if (s.g) por(s.g, [0, dy, 0]);
  const mira = [s.mira[0], s.mira[1] + dy, s.mira[2]];
  if (s.ponto || s.luneta) poePonto(raiz, s, mira);
  if (D.ferrolho) u.ferrolho = por(geo('fer_' + id, D.ferrolho)); u.curso = D.curso || 0.048;
  if (D.pente) { u.pente = por(penteDaLinha(id, camo?.kit, pe, D.pente) || geo('pente_' + id + pe, () => D.pente(pe)), D.pos); u.pente.rotation.x = D.incl || 0; u.penteBase = D.pos; }
  for (const k of ['telha', 'trinco', 'tampa', 'tambor', 'cao']) if (D[k]) { const p = D['pos' + k[0].toUpperCase() + k.slice(1)]; (u[k] = por(geo(k + '_' + id, D[k]), p)).userData.p0 = p; }
  u.pts = { fore: D.fore, muzzle: boca, sight: mira, mag: D.mag || D.pos || [0, 0, 0], port: D.port };
  Object.assign(u, { cartucho: !!D.cartucho, vertical: !!D.vertical, abafado: ca === 2 && !D.pistola, luneta: !!s.luneta, mats: [m], len: D.len, pistola: !!D.pistola }); vesteLinha(raiz, id, camo, m);
  return raiz;
}
// id da arma, índice da skin (na faca, o da pintura da faca), acessórios [mira, cano, pente], modelo da faca
export function montaArma(id, cm = 0, at = [0, 0, 0], f = 0, leve = false) {   // leve: a versão de longe, na mão dos outros
  const camo = CAMOS[cm] || CAMOS[0], a = [0, 1, 2].map(i => at?.[i] | 0);
  QUAL.leve = leve && id !== 'faca';
  const g = id === 'fuzil' ? montaFuzil(camo, a) : id === 'faca' ? montaFaca(cm, f) : montaArsenal(ARSENAL[id] ? id : 'smg', camo, a);
  QUAL.leve = false;
  g.userData.id = id; g.userData.leve = leve; g.userData.kit = camo.kit || '';
  for (const [k, p] of Object.entries(g.userData.pts)) { const o = new THREE.Object3D(); o.position.set(...p); g.add(o); g.userData[k] = o; }
  if (g.userData.par) vesteVfx(g.userData.par, camo);
  vesteVfx(g, camo);   // camuflagens com aura: partículas e adesivo animado (vfx.js)
  return g;
}
// Nas mãos dos outros soldados ninguém vê peça correndo: a arma vira uma malha só (uma chamada de desenho em vez de seis).
export function uneArma(g, chave) {
  const ms = g.children.filter(o => o.isMesh && !o.userData.fx); if (ms.length < 2) return g;
  const geom = geo('una_' + chave + (g.userData.kit || '') + (g.userData.leve ? '~' : ''), () => mergeGeometries(ms.map(o => { o.updateMatrix(); return o.geometry.clone().applyMatrix4(o.matrix); })));
  for (const o of ms) g.remove(o); g.add(new THREE.Mesh(geom, ms[0].material)); return g;
}
export { estampa };
