// Arsenal compartilhado: o servidor valida com estes números e o cliente simula/anima com eles.
// Regras deste arquivo: sem imports, só "export const" / "export function" (é embutido no .exe).

// Dano: dmg[0] até range[0] metros, cai linearmente até dmg[1] em range[1] e fica nele depois.
// head/limb: multiplicadores por parte do corpo (tronco = 1).
// spread (radianos): hip = sem mira, ads = mirando, move/air = somados andando/no ar.
// ads: segundos para mirar; fov: campo de visão mirando; mobility: multiplicador de velocidade.
// recoil.v: padrão vertical fixo por tiro (repete o último); h: aleatório horizontal; drift: tendência lateral.
export const WEAPONS = [
  { id: 'fuzil', name: 'AR-7 "Carcará"', cls: 'Fuzil de assalto', slot: 0, unlock: 1,
    dmg: [27, 20], range: [28, 65], head: 1.6, limb: 0.85, rate: 0.092, mag: 30, reserve: 120, reload: 2.0, reloadEmpty: 2.5,
    auto: true, pellets: 1, spread: { hip: 0.038, ads: 0.0015, move: 0.022, air: 0.06 }, ads: 0.22, fov: 55,
    mobility: 0.95, adsMove: 0.7, recoil: { v: [0.9, 1.0, 1.15, 1.25, 1.3, 1.35, 1.4], h: 0.45, drift: 0.12, scale: 0.0082, recover: 10 },
    tracer: 0xffd38a, sound: 0 },
  { id: 'smg', name: 'SMG "Vespa"', cls: 'Submetralhadora', slot: 0, unlock: 1,
    dmg: [24, 14], range: [12, 35], head: 1.45, limb: 0.9, rate: 0.066, mag: 32, reserve: 160, reload: 1.7, reloadEmpty: 2.1,
    auto: true, pellets: 1, spread: { hip: 0.03, ads: 0.006, move: 0.012, air: 0.04 }, ads: 0.15, fov: 62,
    mobility: 1.06, adsMove: 0.85, recoil: { v: [0.7, 0.75, 0.8, 0.85], h: 0.7, drift: -0.1, scale: 0.0075, recover: 12 },
    tracer: 0xffe2a8, sound: 1 },
  { id: 'escopeta', name: 'Escopeta "Trovão"', cls: 'Escopeta', slot: 0, unlock: 2,
    dmg: [17, 4], range: [7, 24], head: 1.25, limb: 0.9, rate: 0.82, mag: 6, reserve: 30, reload: 2.3, reloadEmpty: 2.8,
    auto: false, pellets: 9, spread: { hip: 0.085, ads: 0.06, move: 0.01, air: 0.03 }, ads: 0.2, fov: 62,
    mobility: 1.0, adsMove: 0.8, recoil: { v: [3.2], h: 0.8, drift: 0, scale: 0.012, recover: 7 },
    tracer: 0xffc070, sound: 2 },
  { id: 'dmr', name: 'DMR "Lince"', cls: 'Fuzil de precisão', slot: 0, unlock: 4, scope: true,
    dmg: [50, 42], range: [40, 90], head: 1.75, limb: 0.85, rate: 0.26, mag: 15, reserve: 60, reload: 2.3, reloadEmpty: 2.8,
    auto: false, pellets: 1, spread: { hip: 0.06, ads: 0.0008, move: 0.03, air: 0.07 }, ads: 0.27, fov: 40,
    mobility: 0.92, adsMove: 0.6, recoil: { v: [2.4], h: 0.6, drift: 0.2, scale: 0.0095, recover: 8 },
    tracer: 0xffd38a, sound: 3 },
  { id: 'sniper', name: 'Sniper "Falcão"', cls: 'Fuzil de ferrolho', slot: 0, unlock: 6, scope: true,
    dmg: [115, 95], range: [60, 160], head: 2.0, limb: 0.9, rate: 1.25, mag: 5, reserve: 20, reload: 2.8, reloadEmpty: 3.4,
    auto: false, pellets: 1, spread: { hip: 0.12, ads: 0, move: 0.05, air: 0.1 }, ads: 0.38, fov: 18,
    mobility: 0.88, adsMove: 0.5, recoil: { v: [5.5], h: 1.0, drift: 0, scale: 0.012, recover: 5 },
    tracer: 0xfff0c0, sound: 4 },
  { id: 'pistola', name: 'Pistola "P9"', cls: 'Pistola', slot: 1, unlock: 1,
    dmg: [32, 18], range: [14, 40], head: 1.5, limb: 0.9, rate: 0.13, mag: 12, reserve: 60, reload: 1.35, reloadEmpty: 1.6,
    auto: false, pellets: 1, spread: { hip: 0.03, ads: 0.004, move: 0.01, air: 0.04 }, ads: 0.12, fov: 64,
    mobility: 1.1, adsMove: 0.9, recoil: { v: [1.6], h: 0.5, drift: 0, scale: 0.009, recover: 12 },
    tracer: 0xffe2a8, sound: 5 },
];
export const PRIMARIES = [0, 1, 2, 3, 4];
export const SECONDARIES = [5];

export const GRENADES = [
  { id: 'frag', name: 'Fragmentação', fuse: 2.8, radius: 7, dmg: 135, count: 2, unlock: 1 },
  { id: 'fumaca', name: 'Fumaça', fuse: 1.4, radius: 6.5, dur: 14, count: 2, unlock: 3 },
];
export const GRENADE_SPEED = 17;   // m/s ao arremessar

// Coronhada: golpe corpo a corpo com a própria arma. Pelas costas elimina direto.
export const MELEE = { range: 2.2, dmg: 55, back: 150, rate: 0.75, hitAt: 0.12, cone: 0.6 };   // cone: cosseno mínimo entre a mira e o alvo

export const PERKS = [
  { id: 'recarga', name: 'Mãos Rápidas', desc: 'Recarrega 30% mais rápido', unlock: 1 },
  { id: 'municao', name: 'Bolsa Extra', desc: '+50% de munição reserva', unlock: 1 },
  { id: 'silencioso', name: 'Passos Leves', desc: 'Seus passos não fazem barulho', unlock: 5 },
  { id: 'colete', name: 'Colete Pesado', desc: '-35% de dano de explosões', unlock: 7 },
];

export const STREAKS = [
  { id: 'radar', name: 'Radar', kills: 3, dur: 25, desc: 'Mostra os inimigos no minimapa' },
  { id: 'morteiro', name: 'Ataque de morteiro', kills: 5, desc: 'Três disparos no ponto marcado' },
  { id: 'drone', name: 'Drone de reconhecimento', kills: 7, dur: 30, desc: 'Marca os inimigos através das paredes' },
];

// Skins de uniforme (cor principal, cor das juntas/equipamento) e camuflagens de arma; liberadas por nível.
export const SKINS = [
  { id: 'padrao', name: 'Padrão', main: 0x5b6450, joints: 0x2a2c28, unlock: 1 },
  { id: 'deserto', name: 'Deserto', main: 0x9a8562, joints: 0x4a3f30, unlock: 3 },
  { id: 'urbano', name: 'Urbano', main: 0x5f646b, joints: 0x26282c, unlock: 5 },
  { id: 'floresta', name: 'Floresta', main: 0x3f5a35, joints: 0x232b1f, unlock: 8 },
  { id: 'noturno', name: 'Noturno', main: 0x2d3340, joints: 0x14161b, unlock: 12 },
  { id: 'artico', name: 'Ártico', main: 0xb9bec2, joints: 0x4c5257, unlock: 16 },
];
export const CAMOS = [
  { id: 'padrao', name: 'Padrão', color: null, unlock: 1 },
  { id: 'areia', name: 'Areia', color: 0xa58f68, unlock: 2 },
  { id: 'oliva', name: 'Oliva', color: 0x55603f, unlock: 4 },
  { id: 'cinza', name: 'Cinza urbano', color: 0x7b8086, unlock: 6 },
  { id: 'vermelho', name: 'Vermelho', color: 0x8a2b25, unlock: 10 },
  { id: 'azul', name: 'Cobalto', color: 0x2c4f7c, unlock: 14 },
  { id: 'ouro', name: 'Ouro', color: 0xc9a227, metal: true, unlock: 20 },
];

export function damageAt(W, dist) {
  if (dist <= W.range[0]) return W.dmg[0];
  if (dist >= W.range[1]) return W.dmg[1];
  return W.dmg[0] + (W.dmg[1] - W.dmg[0]) * (dist - W.range[0]) / (W.range[1] - W.range[0]);
}
export function partMult(W, part) { return part === 'head' ? W.head : part === 'limb' ? W.limb : 1; }
export function reloadTime(W, empty, perk) { return (empty ? W.reloadEmpty : W.reload) * (perk === 'recarga' ? 0.7 : 1); }
export function reserveFor(W, perk) { return Math.round(W.reserve * (perk === 'municao' ? 1.5 : 1)); }
