// Arsenal compartilhado: o servidor valida com estes números e o cliente simula/anima com eles.
// Regras deste arquivo: sem imports, só "export const" / "export function" (é embutido no .exe).

// Dano: dmg[0] até range[0] metros, cai linearmente até dmg[1] em range[1] e fica nele depois.
// head/limb: multiplicadores por parte do corpo (tronco = 1).
// spread (radianos): hip = sem mira, ads = mirando, move/air = somados andando/no ar.
// ads: segundos para mirar; fov: campo de visão mirando; mobility: multiplicador de velocidade.
// recoil.v: padrão vertical fixo por tiro (repete o último); h: aleatório horizontal; drift: tendência lateral.
// Dano pensado para dar tempo de reagir: com 100 de vida, os automáticos matam em 0,3 a 0,4 s acertando tudo no peito.
export const WEAPONS = [
  { id: 'fuzil', name: 'AR-7 "Carcará"', cls: 'Fuzil de assalto', slot: 0, unlock: 1,
    dmg: [23, 17], range: [28, 65], head: 1.6, limb: 0.85, rate: 0.092, mag: 30, reserve: 120, reload: 2.0, reloadEmpty: 2.5,
    auto: true, pellets: 1, spread: { hip: 0.038, ads: 0.0015, move: 0.022, air: 0.06 }, ads: 0.22, fov: 55,
    mobility: 0.95, adsMove: 0.7, recoil: { v: [0.9, 1.0, 1.15, 1.25, 1.3, 1.35, 1.4], h: 0.45, drift: 0.12, scale: 0.0082, recover: 10 },
    tracer: 0xffd38a, sound: 0 },
  { id: 'smg', name: 'SMG "Vespa"', cls: 'Submetralhadora', slot: 0, unlock: 1,
    dmg: [19, 12], range: [12, 35], head: 1.45, limb: 0.9, rate: 0.066, mag: 32, reserve: 160, reload: 1.7, reloadEmpty: 2.1,
    auto: true, pellets: 1, spread: { hip: 0.03, ads: 0.006, move: 0.012, air: 0.04 }, ads: 0.15, fov: 62,
    mobility: 1.06, adsMove: 0.85, recoil: { v: [0.7, 0.75, 0.8, 0.85], h: 0.7, drift: -0.1, scale: 0.0075, recover: 12 },
    tracer: 0xffe2a8, sound: 1 },
  { id: 'escopeta', name: 'Escopeta "Trovão"', cls: 'Escopeta', slot: 0, unlock: 2,
    dmg: [14, 4], range: [7, 24], head: 1.25, limb: 0.9, rate: 0.82, mag: 6, reserve: 30, reload: 2.3, reloadEmpty: 2.8,
    auto: false, pellets: 9, spread: { hip: 0.085, ads: 0.06, move: 0.01, air: 0.03 }, ads: 0.2, fov: 62,
    mobility: 1.0, adsMove: 0.8, recoil: { v: [3.2], h: 0.8, drift: 0, scale: 0.012, recover: 7 },
    tracer: 0xffc070, sound: 2 },
  { id: 'dmr', name: 'DMR "Lince"', cls: 'Fuzil de precisão', slot: 0, unlock: 4, scope: true,
    dmg: [45, 38], range: [40, 90], head: 1.75, limb: 0.85, rate: 0.26, mag: 15, reserve: 60, reload: 2.3, reloadEmpty: 2.8,
    auto: false, pellets: 1, spread: { hip: 0.06, ads: 0.0008, move: 0.03, air: 0.07 }, ads: 0.27, fov: 40,
    mobility: 0.92, adsMove: 0.6, recoil: { v: [2.4], h: 0.6, drift: 0.2, scale: 0.0095, recover: 8 },
    tracer: 0xffd38a, sound: 3 },
  { id: 'sniper', name: 'Sniper "Falcão"', cls: 'Fuzil de ferrolho', slot: 0, unlock: 6, scope: true,
    dmg: [115, 95], range: [60, 160], head: 2.0, limb: 0.9, rate: 1.25, mag: 5, reserve: 20, reload: 2.8, reloadEmpty: 3.4,
    auto: false, pellets: 1, spread: { hip: 0.12, ads: 0, move: 0.05, air: 0.1 }, ads: 0.38, fov: 18,
    mobility: 0.88, adsMove: 0.5, recoil: { v: [5.5], h: 1.0, drift: 0, scale: 0.012, recover: 5 },
    tracer: 0xfff0c0, sound: 4 },
  { id: 'pistola', name: 'Pistola "P9"', cls: 'Pistola', slot: 1, unlock: 1,
    dmg: [28, 16], range: [14, 40], head: 1.5, limb: 0.9, rate: 0.13, mag: 12, reserve: 60, reload: 1.35, reloadEmpty: 1.6,
    auto: false, pellets: 1, spread: { hip: 0.03, ads: 0.004, move: 0.01, air: 0.04 }, ads: 0.12, fov: 64,
    mobility: 1.1, adsMove: 0.9, recoil: { v: [1.6], h: 0.5, drift: 0, scale: 0.009, recover: 12 },
    tracer: 0xffe2a8, sound: 5 },
  { id: 'metralhadora', name: 'Metralhadora "Jiboia"', cls: 'Metralhadora leve', slot: 0, unlock: 8,
    dmg: [22, 18], range: [35, 75], head: 1.5, limb: 0.9, rate: 0.082, mag: 75, reserve: 150, reload: 4.2, reloadEmpty: 4.8,
    auto: true, pellets: 1, spread: { hip: 0.055, ads: 0.004, move: 0.04, air: 0.1 }, ads: 0.38, fov: 58,
    mobility: 0.82, adsMove: 0.5, recoil: { v: [1.4, 1.2, 1.0, 0.85, 0.75], h: 0.6, drift: 0.05, scale: 0.0085, recover: 8 },
    tracer: 0xffb56b, sound: 6 },
  // burst: tiros por aperto do gatilho; burstGap: pausa entre rajadas (s), contada a partir do último tiro
  { id: 'rajada', name: 'BR-3 "Tucano"', cls: 'Fuzil de rajada', slot: 0, unlock: 10, burst: 3, burstGap: 0.24,
    dmg: [26, 21], range: [35, 70], head: 1.6, limb: 0.85, rate: 0.062, mag: 27, reserve: 108, reload: 2.1, reloadEmpty: 2.6,
    auto: false, pellets: 1, spread: { hip: 0.045, ads: 0.001, move: 0.025, air: 0.06 }, ads: 0.24, fov: 50,
    mobility: 0.94, adsMove: 0.68, recoil: { v: [0.8, 0.9, 1.0], h: 0.3, drift: -0.08, scale: 0.0088, recover: 11 },
    tracer: 0xffd38a, sound: 7 },
  { id: 'compacta', name: 'PDW "Marimbondo"', cls: 'Submetralhadora compacta', slot: 0, unlock: 12,
    dmg: [16, 9], range: [9, 26], head: 1.4, limb: 0.9, rate: 0.05, mag: 25, reserve: 175, reload: 1.4, reloadEmpty: 1.75,
    auto: true, pellets: 1, spread: { hip: 0.024, ads: 0.011, move: 0.006, air: 0.025 }, ads: 0.11, fov: 66,
    mobility: 1.12, adsMove: 0.92, recoil: { v: [0.6, 0.65, 0.7, 0.75], h: 0.95, drift: 0.1, scale: 0.0075, recover: 13 },
    tracer: 0xffe2a8, sound: 8 },
  { id: 'revolver', name: 'Revólver "Onça"', cls: 'Pistola pesada', slot: 1, unlock: 5,
    dmg: [52, 32], range: [18, 48], head: 1.75, limb: 0.85, rate: 0.36, mag: 6, reserve: 30, reload: 2.2, reloadEmpty: 2.4,
    auto: false, pellets: 1, spread: { hip: 0.045, ads: 0.002, move: 0.02, air: 0.06 }, ads: 0.2, fov: 60,
    mobility: 1.05, adsMove: 0.8, recoil: { v: [4.2], h: 0.7, drift: 0.2, scale: 0.0115, recover: 6 },
    tracer: 0xfff0c0, sound: 9 },
  // Faca: sempre no 3º espaço; golpeia com as regras de MELEE, não dispara
  { id: 'faca', name: 'Faca "Piranha"', cls: 'Corpo a corpo', slot: 2, unlock: 1, melee: true,
    dmg: [55, 55], range: [2, 2], head: 1, limb: 1, rate: 0.6, mag: 0, reserve: 0, reload: 1, reloadEmpty: 1,
    auto: false, pellets: 1, spread: { hip: 0, ads: 0, move: 0, air: 0 }, ads: 0.2, fov: 75,
    mobility: 1.18, adsMove: 1, recoil: { v: [0], h: 0, drift: 0, scale: 0, recover: 10 }, tracer: 0xffffff, sound: 5 },
];
export const PRIMARIES = [0, 1, 2, 3, 4, 6, 7, 8];
export const SECONDARIES = [5, 9];
export const KNIFE = 10;
// Modelos de faca (lo.f). Só aparência: dano, alcance e ritmo são sempre os da WEAPONS[KNIFE].
export const KNIVES = [
  { id: 'piranha', name: 'Piranha', rar: 'comum', unlock: 1 },
  { id: 'karambit', name: 'Karambit', rar: 'rara', unlock: 2 },
  { id: 'butterfly', name: 'Butterfly', rar: 'epica', unlock: 4 },
  { id: 'gemeas', name: 'Presas Gêmeas', rar: 'lendaria', unlock: 6 },   // uma em cada mão
  { id: 'catavento', name: 'Cata-vento', rar: 'lendaria', unlock: 1 },   // duas pontas, gira no indicador
];

// Corrida Armada: a cada abate o jogador passa para a próxima; eliminar com a última vence.
export const GUNGAME = [1, 8, 0, 6, 2, 7, 3, 4, 5, 9, 10];

// Acessórios da arma primária. lo.a = [mira, cano, carregador] (índice em cada lista; 0 = nenhum).
// mul multiplica o campo da arma; add soma. Caminho com ponto entra no objeto (ex.: 'recoil.scale').
export const ATTACHMENTS = [
  [ { id: 'ferro', name: 'Mira original', pro: '', con: '', unlock: 1 },
    { id: 'ponto', name: 'Ponto vermelho', pro: 'Mira 12% mais rápido', con: '15% mais recuo lateral', unlock: 2, mul: { ads: 0.88, 'recoil.h': 1.15 } },
    { id: 'luneta', name: 'Luneta 3x', pro: 'Aproxima 1,6 vez', con: 'Mira 30% mais devagar', unlock: 7, mul: { ads: 1.3, fov: 0.62 } } ],
  [ { id: 'padrao', name: 'Cano original', pro: '', con: '', unlock: 1 },
    { id: 'longo', name: 'Cano longo', pro: '25% mais alcance', con: '5% mais lento para andar', unlock: 3, mul: { 'range.0': 1.25, 'range.1': 1.25, mobility: 0.95 } },
    { id: 'silenciador', name: 'Silenciador', pro: 'Não aparece no radar ao atirar', con: '20% menos alcance', unlock: 6, mul: { 'range.0': 0.8, 'range.1': 0.8 }, quiet: true },
    { id: 'compensador', name: 'Compensador', pro: '18% menos recuo', con: 'Mira 10% mais devagar', unlock: 9, mul: { 'recoil.scale': 0.82, ads: 1.1 } } ],
  [ { id: 'padrao', name: 'Pente original', pro: '', con: '', unlock: 1 },
    { id: 'estendido', name: 'Pente estendido', pro: '40% mais munição no pente', con: 'Recarrega 20% mais devagar', unlock: 4, mul: { mag: 1.4, reload: 1.2, reloadEmpty: 1.2 } },
    { id: 'rapido', name: 'Pente rápido', pro: 'Recarrega 25% mais rápido', con: '20% menos munição no pente', unlock: 11, mul: { mag: 0.8, reload: 0.75, reloadEmpty: 0.75 } } ],
];
// Arma com os acessórios aplicados (cópia; não altera WEAPONS). Servidor e cliente usam a mesma conta.
export function tuned(W, a) {
  const list = (a || []).map((i, k) => ATTACHMENTS[k]?.[i]).filter(x => x?.mul);
  if (!list.length || W.slot !== 0) return W;
  const T = { ...W, dmg: [...W.dmg], range: [...W.range], spread: { ...W.spread }, recoil: { ...W.recoil } };
  for (const x of list) for (const [k, f] of Object.entries(x.mul)) {
    const [p, q] = k.split('.');
    if (q === undefined) T[p] *= f; else T[p][q] *= f;
  }
  T.mag = Math.max(1, Math.round(T.mag));
  return T;
}
export function isQuiet(a) { return !!ATTACHMENTS[1][a?.[1] | 0]?.quiet; }

export const GRENADES = [
  { id: 'frag', name: 'Fragmentação', fuse: 2.8, radius: 7, dmg: 120, count: 2, unlock: 1 },
  { id: 'fumaca', name: 'Fumaça', fuse: 1.4, radius: 6.5, dur: 14, count: 2, unlock: 3 },
];
export const GRENADE_SPEED = 17;   // m/s ao arremessar

// Coronhada: golpe corpo a corpo com a própria arma. Pelas costas elimina direto.
export const MELEE = { range: 2.2, dmg: 55, back: 150, rate: 0.75, hitAt: 0.12, cone: 0.6, forte: 80, forteRate: 1.1, forteRange: 2.5, forteHitAt: 0.3 };   // cone: cosseno mínimo entre a mira e o alvo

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

// Skins: "pat" é a estampa, desenhada por código a partir de "cols" (a 1ª cor domina). Tudo se libera jogando.
// Estampas: solido | faixas | retalhos | ondas | hexagonos | respingos | pixels | chamas | circuito | azulejo | raios
//           galaxia | lava | escamas | holografico | neon | cristal (o cliente que não conhecer uma usa solido)
// fx: partícula que acompanha a peça: brasas | faiscas | petalas | vagalumes | pixels | estrelas.
// O índice fica salvo no navegador: item novo entra sempre no FIM da lista.
// Extras: brilho (emissivo 0 a 1), metal (0 a 1), anim (a estampa se move). rar: comum | rara | epica | lendaria.
// cab: cabeça própria (cabecas.js); traje: roupa própria (trajes.js; sem ele, tatico); tom: cor por zona do corpo { zona: cor }.
// onca | calcadao | cordel | xadrez | grafite | chapas | listras | carbono: estampas de tema brasileiro.
// royale: só sai na Roleta Royale (não conta nível). aura: brilho em volta do corpo [cor de dentro, cor de fora]. tiro: cor do traçante.
// plasma | aurora | ouroliquido | glitch: estampas movidas por ruído simplex (skins.js).
// main/joints (uniforme) e color (arma) são a cor resumida, usada em ícones e quando não há estampa.
// Tropa: 12 soldados esculpidos por ferramentas/tropa.mjs, três pinturas cada (tropa.js desenha). tinta: cor por peça; camufla: padrão da farda;
// mascara: estampa do pano do rosto; capa: pintura do capacete ou chapéu; rosto: 1 liso, 2 com cílios, 3 com cicatriz.
const PAT = { liso: 'solido', mata: 'respingos', digital: 'pixels', tigre: 'listras', estilhaco: 'cristal', onca: 'onca', urbano: 'retalhos', listra: 'faixas', circuito: 'circuito' };
const soldado = (id, name, tropa, rar, unlock, camufla, tinta, o = {}) => ({ id, name, tropa, rar, unlock, camufla, tinta, main: tinta.farda, joints: tinta.luva ?? 0x2a2c31, pat: PAT[camufla], cols: [tinta.farda, tinta.farda2 ?? tinta.colete, tinta.viva], ...o });
export const SKINS = [
  // Praça: capacete, balaclava e colete de placas
  soldado('praca', 'Praça', 'praca', 'comum', 1, 'liso', { farda: 0xb39468, colete: 0x4a4d45, lona: 0x7d6748, casco: 0x6f6a50, pano: 0x4b3a30, luva: 0x35343a, bota: 0x4a372a, viva: 0xe0702f }, { olho: 0x5a3418 }),
  soldado('guerranaselva', 'Guerra na Selva', 'praca', 'rara', 5, 'mata', { farda: 0x5c7040, farda2: 0x2f4227, farda3: 0x8a7a4a, colete: 0x3a4430, lona: 0x6b6340, casco: 0x4a5a34, pano: 0x26301f, luva: 0x2a2f26, bota: 0x33291f, viva: 0xf2b632 }, { cascoCamo: 1, olho: 0x3c7a3a, pele: 0xb87548 }),
  soldado('caveira', 'Caveira', 'praca', 'epica', 14, 'urbano', { farda: 0x33353c, farda2: 0x1f2126, farda3: 0x4b4e57, colete: 0x17181c, lona: 0x2b2d33, casco: 0x1d1f24, pano: 0x121317, luva: 0x1b1c20, bota: 0x16171a, viva: 0xd8262f }, { mascara: 'caveira', capa: 'faixa', olho: 0x9a1c1c }),
  // Batedor: chapéu de aba e bandana
  soldado('duna', 'Duna', 'batedor', 'comum', 3, 'liso', { farda: 0xd0b284, colete: 0x7a6242, lona: 0x9a7c52, casco: 0xa98a5c, pano: 0x8a3f2a, luva: 0x4a3b2e, bota: 0x5e4530, viva: 0xf0e2c0 }, { mascara: 'poa', olho: 0x4a6a8a, pele: 0xd99a6c }),
  soldado('pantaneiro', 'Pantaneiro', 'batedor', 'rara', 7, 'mata', { farda: 0x8a9a6a, farda2: 0x55683f, farda3: 0xc2b27a, colete: 0x5b4a30, lona: 0x7d6540, casco: 0x8a6a3c, pano: 0x2f5a48, luva: 0x3b3024, bota: 0x4a3524, viva: 0x3fb6c9 }, { olho: 0x2f7a5a, pele: 0x8a5534 }),
  soldado('saojoao', 'São João', 'batedor', 'epica', 11, 'listra', { farda: 0xc8392f, farda2: 0x2d2a55, farda3: 0xffd667, colete: 0x2c3a6a, lona: 0xd9a441, casco: 0xe3bd6b, pano: 0xf3e6c8, luva: 0x4a2c22, bota: 0x5a3420, viva: 0x35b46a }, { mascara: 'chama', fx: 'brasas', pele: 0xb87548 }),
  // Choque: óculos, focinheira, gola alta e colete pesado
  soldado('choque', 'Choque', 'choque', 'rara', 4, 'liso', { farda: 0x3b4350, colete: 0x23272f, lona: 0x3e4552, casco: 0x20242b, pano: 0x191c22, luva: 0x24272d, bota: 0x1f2126, viva: 0xf2c230, visor: 0x3a2a08, luz: 0xffd45a }, { capa: 'faixa' }),
  soldado('muralha', 'Muralha', 'choque', 'epica', 16, 'estilhaco', { farda: 0xd9dde2, farda2: 0xaab3bd, farda3: 0x7f8a97, colete: 0xeef1f4, lona: 0x8c96a2, casco: 0xf1f3f6, ferro: 0x3c444e, pano: 0x2c333c, luva: 0x3a414b, bota: 0x4a525c, viva: 0x2477e0, visor: 0x0d2b4a, luz: 0x5fd0ff }, { capa: 'faixa' }),
  soldado('boitata', 'Boitatá', 'choque', 'lendaria', 28, 'tigre', { farda: 0x3a1a16, farda2: 0xe8551c, farda3: 0xffb02e, colete: 0x1d1210, lona: 0x5a2416, casco: 0x231412, ferro: 0x2a1a16, pano: 0x160d0c, luva: 0x1f1412, bota: 0x1d1311, viva: 0xff6a1f, visor: 0x3a1204, luz: 0xff8a2a }, { capa: 'chama', fx: 'brasas', luzF: 3 }),
  // Fantasma: capuz e máscara com dentes
  soldado('fantasma', 'Fantasma', 'fantasma', 'rara', 2, 'liso', { farda: 0x59636e, colete: 0x2c3138, lona: 0x434b55, casco: 0xe6e1d3, pano: 0x24282e, luva: 0x2b2f35, bota: 0x2d2f33, viva: 0xe8e4da }, { olho: 0x4b9ad0, fx: 'vagalumes' }),
  soldado('assombracao', 'Assombração', 'fantasma', 'epica', 18, 'digital', { farda: 0x33275a, farda2: 0x1d173a, farda3: 0x5b3f9c, colete: 0x17132a, lona: 0x2f2650, casco: 0xb9a6f0, pano: 0x120f20, luva: 0x1c1830, bota: 0x18142a, viva: 0x7dffd8, luz: 0x7dffd8 }, { olho: 0x5cf0c0, fx: 'pixels' }),
  soldado('curupira', 'Curupira', 'fantasma', 'lendaria', 40, 'mata', { farda: 0x2f6b34, farda2: 0x173d20, farda3: 0x7bb03c, colete: 0x3b2a1a, lona: 0x5e4426, casco: 0x6b3f1e, pano: 0x122a16, luva: 0x2c2116, bota: 0x33241a, viva: 0xff6a2a, luz: 0xb8ff5a }, { olho: 0xe0a01c, royale: true, fx: 'vagalumes', pele: 0x5f3a24 }),
  // Tóxico: máscara de gás e cilindros
  soldado('toxico', 'Tóxico', 'toxico', 'rara', 9, 'liso', { farda: 0xd8b13a, colete: 0x3a3a34, lona: 0x55523e, casco: 0x33342f, pano: 0xc79f2c, luva: 0x2a2b28, bota: 0x2c2b26, viva: 0x8ddc3a, visor: 0x1b3a10, luz: 0xa8ff4a }),
  soldado('garimpo', 'Garimpo', 'toxico', 'rara', 13, 'urbano', { farda: 0x9a6a42, farda2: 0x6f4629, farda3: 0xb98a5a, colete: 0x4a3626, lona: 0x7a5a38, casco: 0x5a4a3a, ferro: 0xb08a3a, pano: 0x5e4030, luva: 0x3b2c20, bota: 0x3a2a1e, viva: 0xffc933, visor: 0x3a2604, luz: 0xffc24a }),
  soldado('cuca', 'Cuca', 'toxico', 'lendaria', 40, 'tigre', { farda: 0x3b7a3a, farda2: 0x1c4522, farda3: 0xa6d64a, colete: 0x3a1f4a, lona: 0x5a346e, casco: 0x2a1a36, ferro: 0x4a3a5a, pano: 0x2c5e2e, luva: 0x2a1a34, bota: 0x24182c, viva: 0xd24bff, visor: 0x2c0a3a, luz: 0xd46bff }, { royale: true, fx: 'vagalumes', luzF: 3 }),
  // Noturno: visão noturna de quatro lentes
  soldado('noturno', 'Noturno', 'noturno', 'rara', 6, 'liso', { farda: 0x2d3440, colete: 0x1c2028, lona: 0x343c49, casco: 0x20252d, pano: 0x14171c, luva: 0x1e2126, bota: 0x1c1e23, viva: 0x49e07a, luz: 0x5dff8a }, { olho: 0x3b8a4a }),
  soldado('coruja', 'Coruja', 'noturno', 'epica', 15, 'estilhaco', { farda: 0x6b5a48, farda2: 0x3e342b, farda3: 0xa08a6a, colete: 0x2e2822, lona: 0x54483a, casco: 0x4a3e32, pano: 0xe8dcc4, luva: 0x2c2620, bota: 0x2e261f, viva: 0xffb52e, luz: 0xffb23a }, { cascoCamo: 1, mascara: 'poa', olho: 0xc07a14 }),
  soldado('vagalume', 'Vaga-lume', 'noturno', 'epica', 22, 'circuito', { farda: 0x1d3a3a, farda2: 0x142b30, farda3: 0xc9e85a, colete: 0x122226, lona: 0x24464a, casco: 0x17292e, pano: 0x0e1a1e, luva: 0x142226, bota: 0x122024, viva: 0xd8ff5e, luz: 0xd8ff5e }, { fx: 'vagalumes', olho: 0xa0b83a, luzF: 2.8 }),
  // Cangaço: chapéu de couro, bandana e cartucheiras cruzadas
  soldado('cangaco', 'Cangaço', 'cangaco', 'epica', 10, 'liso', { farda: 0xc09a64, colete: 0x6a4224, lona: 0x7a4a26, casco: 0x7a4a26, ferro: 0xc9a04a, pano: 0xc23a2c, luva: 0x6b4226, bota: 0x55341e, viva: 0xffd25a }, { mascara: 'poa', pele: 0xb87548, olho: 0x4a2a14 }),
  soldado('luar', 'Luar do Sertão', 'cangaco', 'epica', 20, 'liso', { farda: 0x3a4566, colete: 0x262c44, lona: 0x343c5c, casco: 0x222840, ferro: 0xc8d2e6, pano: 0xb9c6e8, luva: 0x232840, bota: 0x20243a, viva: 0xeef4ff }, { mascara: 'poa', capa: 'estrela', fx: 'estrelas', pele: 0x8a5534, olho: 0x3a6ad0 }),
  soldado('lampiao', 'Lampião de Ouro', 'cangaco', 'lendaria', 40, 'liso', { farda: 0x4a2c1c, colete: 0x2e1a10, lona: 0xd9a52e, casco: 0xc28f1e, ferro: 0xffd76a, pano: 0x7a1420, luva: 0x3a2012, bota: 0x331c10, viva: 0xff4a3a }, { royale: true, brilho: 1, mascara: 'caveira', fx: 'faiscas', pele: 0x8a5534 }),
  // Falcoa: boné, trança e regata de campo
  soldado('falcoa', 'Falcoa', 'falcoa', 'rara', 1, 'liso', { farda: 0x6d7a5a, colete: 0x3f4438, lona: 0x6a6448, casco: 0x4a5240, pano: 0x2f3a33, luva: 0x33352f, bota: 0x43362a, viva: 0xffb52e, cabelo: 0x3a2218 }, { rosto: 2, olho: 0x3f8a5a, pele: 0xd99a6c }),
  soldado('ararinha', 'Ararinha', 'falcoa', 'epica', 12, 'estilhaco', { farda: 0x2a6fd0, farda2: 0x164a9a, farda3: 0x6fc0ff, colete: 0x1c2c50, lona: 0x35518a, casco: 0x1f5ac0, pano: 0xf4f6fa, luva: 0x22304e, bota: 0x24304a, viva: 0xffe14a, cabelo: 0x1c1a24 }, { rosto: 2, mascara: 'tricolor', olho: 0x2f8fe0, pele: 0xb87548 }),
  soldado('oncapintada', 'Onça-pintada', 'falcoa', 'lendaria', 24, 'onca', { farda: 0xe0a04a, farda2: 0x2c1a10, farda3: 0xa8662a, colete: 0x2a1f18, lona: 0x5e422a, casco: 0x2c2018, pano: 0xf0c98a, luva: 0x2c1f16, bota: 0x33241a, viva: 0xff7a2a, cabelo: 0x1d1210 }, { rosto: 2, mascara: 'dentes', olho: 0xd0a01c, pele: 0x8a5534 }),
  // Veterano: gorro, barba e óculos escuros
  soldado('veterano', 'Veterano', 'veterano', 'comum', 2, 'liso', { farda: 0x5d6a78, colete: 0x3b3a34, lona: 0x6e6248, casco: 0x2f343b, luva: 0x3a342c, bota: 0x4a3a2a, viva: 0xe0702f, visor: 0x14181e, cabelo: 0x5a3a22 }),
  soldado('pescador', 'Pescador', 'veterano', 'rara', 8, 'listra', { farda: 0xe9e4d6, farda2: 0x2b5a8a, farda3: 0x2b5a8a, colete: 0xd8782a, lona: 0x8a5a30, casco: 0x23466e, luva: 0x5a4632, bota: 0xe0b32e, viva: 0xffffff, visor: 0x0c2440, cabelo: 0xb8b4ac }, { pele: 0xd99a6c }),
  soldado('calcadao', 'Calçadão', 'veterano', 'epica', 17, 'listra', { farda: 0xf0ede4, farda2: 0x24272d, farda3: 0xf6c62e, colete: 0x24272d, lona: 0x4a4d55, casco: 0xf0ede4, luva: 0x2a2c31, bota: 0x2a2c31, viva: 0xf6c62e, visor: 0x3a1a4a, cabelo: 0x1d1614 }, { capa: 'ondas', pele: 0x5f3a24 }),
  // Sentinela: armadura inteira com visor de luz
  soldado('sentinela', 'Sentinela', 'sentinela', 'epica', 13, 'liso', { farda: 0x3a4048, colete: 0x8a929c, lona: 0x4e5660, casco: 0x9aa2ac, ferro: 0x3a4048, pano: 0x1c2026, luva: 0x30353c, bota: 0x30353c, viva: 0xe0702f, visor: 0x0b141c, luz: 0xffb24a }, { brilho: 1 }),
  soldado('itaipu', 'Itaipu', 'sentinela', 'lendaria', 21, 'circuito', { farda: 0x23303c, farda2: 0x1a2530, farda3: 0x52c8f0, colete: 0xe9eef2, lona: 0x7f92a4, casco: 0xf0f3f6, ferro: 0x3a4652, pano: 0x16202a, luva: 0x2a3844, bota: 0x33424f, viva: 0x1f7fe0, visor: 0x0b1c2c, luz: 0x52e0ff }, { brilho: 1, fx: 'faiscas' }),
  soldado('carranca', 'Carranca', 'sentinela', 'lendaria', 32, 'tigre', { farda: 0x2a1614, farda2: 0x8a1a18, farda3: 0xe6b84a, colete: 0xa81e1c, lona: 0x5a1512, casco: 0xb8211e, ferro: 0xd9ac4a, pano: 0x160c0b, luva: 0x2a1613, bota: 0x241311, viva: 0xf3e6c4, visor: 0x1a0a02, luz: 0xffb52e }, { brilho: 1, capa: 'dentes', luzF: 3 }),
  // Faísca: goggles no cabelo e jaqueta
  soldado('faisca', 'Faísca', 'faisca', 'rara', 3, 'liso', { farda: 0x4a5a6e, colete: 0xc8622a, lona: 0x7a5a3a, casco: 0x3a414b, pano: 0x2f3742, luva: 0x4a3626, bota: 0x4a3828, viva: 0xffd23f, visor: 0x123a4a, cabelo: 0x8a3a1c }, { rosto: 2, olho: 0x3a8ac0, fx: 'faiscas' }),
  soldado('grafite', 'Grafite', 'faisca', 'epica', 19, 'estilhaco', { farda: 0x2b2f3a, farda2: 0xff4f8b, farda3: 0x2fd6c8, colete: 0x20232c, lona: 0x434857, casco: 0x2a2e38, pano: 0x1b1e26, luva: 0x24272f, bota: 0xe8e8ec, viva: 0xffe14a, visor: 0x3a0f3a, cabelo: 0x2fc0c8 }, { rosto: 2, mascara: 'sorriso', olho: 0xb04ad0, pele: 0xb87548 }),
  soldado('iara', 'Iara', 'faisca', 'lendaria', 40, 'mata', { farda: 0x12706e, farda2: 0x0d4a58, farda3: 0x4fd8bc, colete: 0x0f3a48, lona: 0xe0a07a, casco: 0x155a64, ferro: 0xe6c27a, pano: 0x0e4450, luva: 0x12404a, bota: 0x103844, viva: 0xff9a6a, visor: 0x0b4a5a, luz: 0x7dfff0, cabelo: 0x0f5a50 }, { rosto: 2, royale: true, fx: 'vagalumes', olho: 0x28c8b0, pele: 0x8a5534 }),
  // Capitão: boina, bigode e lenço
  soldado('capitao', 'Capitão', 'capitao', 'rara', 8, 'liso', { farda: 0x6a6e4a, colete: 0x4a4636, lona: 0x7a6844, casco: 0x7a1f26, pano: 0xb9a070, luva: 0x4a3524, bota: 0x3e2c20, viva: 0xffd25a, cabelo: 0x2a1c16 }, { rosto: 3, olho: 0x4a6a8a }),
  soldado('malandro', 'Malandro', 'capitao', 'epica', 23, 'listra', { farda: 0xf4f1e8, farda2: 0xc4202a, farda3: 0xc4202a, colete: 0xf4f1e8, lona: 0xc4202a, casco: 0xf4f1e8, pano: 0xc4202a, luva: 0xe6e0d2, bota: 0xf0ece2, viva: 0xc4202a, cabelo: 0x16110f }, { rosto: 3, pele: 0x5f3a24, olho: 0x3a2010 }),
  soldado('comandante', 'Comandante', 'capitao', 'lendaria', 36, 'digital', { farda: 0x2c3a5c, farda2: 0x1c2744, farda3: 0x4a5f90, colete: 0x182036, lona: 0xb8923e, casco: 0x182036, ferro: 0xe0b84e, pano: 0xd8dce6, luva: 0x1e2436, bota: 0x181c28, viva: 0xffc933, cabelo: 0xc8c4bc }, { rosto: 3, capa: 'estrela', fx: 'estrelas', olho: 0x4aa0e0 }),
];
export const CAMOS = [
  { id: 'fabrica', name: 'De fábrica', color: null, pat: 'solido', cols: [], rar: 'comum', unlock: 1 },
  { id: 'areia', name: 'Areia', color: 0xd9b77c, pat: 'retalhos', cols: [0xd9b77c, 0xa98549, 0xf0dcb0], rar: 'comum', unlock: 2 },
  { id: 'mata', name: 'Mata', color: 0x4f8a4a, pat: 'ondas', cols: [0x4f8a4a, 0x2c5a35, 0xa7c957], rar: 'comum', unlock: 4 },
  { id: 'colmeia', name: 'Colmeia', color: 0xf2b632, pat: 'hexagonos', cols: [0xf2b632, 0x2b2620, 0xffe29a], rar: 'rara', unlock: 6 },
  { id: 'azulejo', name: 'Azulejo', color: 0xeef3f7, pat: 'azulejo', cols: [0xeef3f7, 0x1f4e9c, 0x7fa8e0], rar: 'rara', unlock: 10 },
  { id: 'chiclete', name: 'Chiclete', color: 0xff7ab8, pat: 'respingos', cols: [0xff7ab8, 0x54d6e8, 0xfff2a8], rar: 'rara', unlock: 14 },
  { id: 'fliperama', name: 'Fliperama', color: 0x3a1f8f, pat: 'pixels', cols: [0x3a1f8f, 0xff4fa3, 0x2ee6d6], brilho: 0.4, rar: 'epica', unlock: 18 },
  { id: 'placa', name: 'Placa-mãe', color: 0x0f5a4a, pat: 'circuito', cols: [0x0f5a4a, 0x35f0a6, 0xe8c55a], brilho: 0.7, anim: true, rar: 'epica', unlock: 23 },
  { id: 'ouro', name: 'Ouro velho', color: 0xe0ac2b, metal: 1, pat: 'faixas', cols: [0xe0ac2b, 0xb57d12, 0xffe08a], rar: 'lendaria', unlock: 27 },
  { id: 'trovoada', name: 'Trovoada', color: 0x1b2450, pat: 'raios', cols: [0x1b2450, 0x7fd4ff, 0xffffff], brilho: 1, anim: true, rar: 'lendaria', unlock: 32 },
  { id: 'fogueira', name: 'Fogueira', color: 0x7a2418, pat: 'chamas', cols: [0x7a2418, 0xff7a1f, 0xffd84a], brilho: 0.5, anim: true, fx: 'brasas', rar: 'rara', unlock: 3 },
  { id: 'iperoxo', name: 'Ipê-roxo', color: 0xb23fa0, pat: 'respingos', cols: [0xb23fa0, 0xf08fd0, 0xffe3f5], fx: 'petalas', rar: 'rara', unlock: 7 },
  { id: 'pirarucu', name: 'Pirarucu', color: 0x55706a, metal: 0.6, pat: 'escamas', cols: [0x55706a, 0x9fb8a8, 0xe0402f], rar: 'rara', unlock: 9 },
  { id: 'turmalina', name: 'Turmalina', color: 0x00a7b5, pat: 'cristal', cols: [0x00a7b5, 0x5ff2e6, 0xe9fffb], brilho: 0.5, fx: 'faiscas', rar: 'epica', unlock: 13 },
  { id: 'lapa', name: 'Noite na Lapa', color: 0x1b1430, pat: 'neon', cols: [0x1b1430, 0xff9a1f, 0xff3d7f], brilho: 0.9, anim: true, rar: 'epica', unlock: 17 },
  { id: 'purpurina', name: 'Purpurina', color: 0xd8c8ff, metal: 0.5, pat: 'holografico', cols: [0xd8c8ff, 0x7de8ff, 0xffa3dd], brilho: 0.3, anim: true, fx: 'pixels', rar: 'epica', unlock: 20 },
  { id: 'vialactea', name: 'Via Láctea', color: 0x151a4a, pat: 'galaxia', cols: [0x151a4a, 0x3f7bff, 0xffc7f0], brilho: 0.9, anim: true, fx: 'estrelas', rar: 'lendaria', unlock: 26 },
  { id: 'gusa', name: 'Ferro-gusa', color: 0x2a2624, pat: 'lava', cols: [0x2a2624, 0xff5a1f, 0xffd24a], brilho: 1, anim: true, fx: 'brasas', tiro: 0xff5a1f, rar: 'lendaria', unlock: 35 },
  // --- Roleta Royale
  { id: 'pimenta', name: 'Pimenta', color: 0xb3121d, pat: 'plasma', cols: [0x6b0a12, 0xff4a2a, 0xffd08a], brilho: 0.8, anim: true, fx: 'brasas', tiro: 0xff5040, royale: true, rar: 'epica', unlock: 40 },
  { id: 'amazonia', name: 'Aurora Amazônica', color: 0x0b4f4a, pat: 'aurora', cols: [0x07332f, 0x2effa8, 0x9fd8ff], brilho: 0.9, anim: true, fx: 'vagalumes', tiro: 0x48ffb0, royale: true, rar: 'epica', unlock: 40 },
  { id: 'serrapelada', name: 'Serra Pelada', color: 0xe6a81c, pat: 'ouroliquido', cols: [0xc98a12, 0xffd34d, 0xfff3b8], metal: 1, brilho: 0.2, anim: true, fx: 'faiscas', tiro: 0xffd34d, royale: true, rar: 'lendaria', unlock: 40 },
  { id: 'fogofatuo', name: 'Fogo-fátuo', color: 0x141a52, pat: 'plasma', cols: [0x0d1240, 0x3f8bff, 0xc8f4ff], brilho: 1, anim: true, fx: 'estrelas', tiro: 0x5aa8ff, royale: true, rar: 'lendaria', unlock: 40 },
  { id: 'chuvisco', name: 'Chuvisco', color: 0x1a1030, pat: 'glitch', cols: [0x140c28, 0xff3da5, 0x35f3ff], brilho: 1, anim: true, fx: 'pixels', tiro: 0xff4fd0, royale: true, rar: 'lendaria', unlock: 40 },
  // --- Segunda leva
  { id: 'saojoao', name: 'São João', color: 0xd8412f, pat: 'xadrez', cols: [0xd8412f, 0x7a1620, 0xffe9c2], rar: 'comum', unlock: 5 },
  { id: 'fibra', name: 'Fibra', color: 0x2a2e36, pat: 'carbono', cols: [0x1d2026, 0x3c424d, 0xff5a4d], metal: 0.4, rar: 'comum', unlock: 8 },
  { id: 'cordel', name: 'Cordel', color: 0xe9c88e, pat: 'cordel', cols: [0xe9c88e, 0x3b2416, 0xd9482b], rar: 'rara', unlock: 11 },
  { id: 'calcadao', name: 'Calçadão', color: 0xf1efe8, pat: 'calcadao', cols: [0xf1efe8, 0x23272d, 0x8a9096], rar: 'rara', unlock: 12 },
  { id: 'onca', name: 'Onça-pintada', color: 0xeeae45, pat: 'onca', cols: [0xeeae45, 0x2c1a10, 0xc9772a], rar: 'rara', unlock: 15 },
  { id: 'beco', name: 'Beco', color: 0xff4f8b, pat: 'grafite', cols: [0x2b2f3a, 0xff4f8b, 0x2fd6c8], brilho: 0.25, rar: 'rara', unlock: 16 },
  { id: 'rebite', name: 'Rebite', color: 0xa9b7bb, pat: 'chapas', cols: [0xa9b7bb, 0x4f5c62, 0xe0712c], metal: 0.8, fx: 'faiscas', rar: 'epica', unlock: 22 },
  { id: 'caveira', name: 'Caveira', color: 0x1b1b22, pat: 'listras', cols: [0x1b1b22, 0xf1e8d2, 0xd92b3a], brilho: 0.3, fx: 'brasas', tiro: 0xff4a3a, rar: 'epica', unlock: 25 },
  { id: 'boto', name: 'Boto', color: 0xff86b5, pat: 'aurora', cols: [0xc9427f, 0xff9ecb, 0xfff0f8], brilho: 0.5, anim: true, fx: 'petalas', tiro: 0xff9ecb, royale: true, rar: 'epica', unlock: 40 },
  { id: 'acai', name: 'Açaí', color: 0x6a1fa0, pat: 'plasma', cols: [0x2a0b3d, 0x9a35e0, 0xf0b8ff], brilho: 0.9, anim: true, fx: 'vagalumes', tiro: 0xc77dff, royale: true, rar: 'epica', unlock: 40 },
  { id: 'mercurio', name: 'Mercúrio', color: 0xc9d4de, pat: 'ouroliquido', cols: [0x8d9aa8, 0xdfe8f0, 0xffffff], metal: 1, brilho: 0.15, anim: true, fx: 'estrelas', tiro: 0xe8f4ff, royale: true, rar: 'lendaria', unlock: 40 },
  { id: 'cuca', name: 'Cuca', color: 0x2c8f43, pat: 'plasma', cols: [0x103d1c, 0x8de04f, 0xffe14a], brilho: 1, anim: true, fx: 'vagalumes', tiro: 0xb6ff5a, royale: true, rar: 'lendaria', unlock: 40 },
  // --- Aura: partículas que sobem da arma e adesivo animado (vfx.js; texturas do Particle Pack da Kenney, CC0)
  { id: 'inferno', name: 'Inferno', color: 0xff3d1f, pat: 'lava', cols: [0x2a0a08, 0xff3d1f, 0xffb02e], brilho: 1, anim: true, aura: [0xffe08a, 0xff3010], estiloVfx: 'chama', adesivo: 'caveira', tiro: 0xff6a2a, rar: 'lendaria', unlock: 1 },
  { id: 'relampago', name: 'Relâmpago', color: 0x3aa8ff, pat: 'raios', cols: [0x0e1330, 0x7fd4ff, 0xffffff], brilho: 1, anim: true, aura: [0xffffff, 0x3aa8ff], estiloVfx: 'raio', adesivo: 'raio', tiro: 0x9fe0ff, rar: 'lendaria', unlock: 1 },
  { id: 'hanami', name: 'Hanami', color: 0xff8fc0, pat: 'aurora', cols: [0xc9427f, 0xffb3d1, 0xfff5fa], brilho: 0.6, anim: true, aura: [0xfff0f8, 0xff6fae], estiloVfx: 'petalas', adesivo: 'coracao', tiro: 0xffb3d1, rar: 'lendaria', unlock: 1 },
  { id: 'vazio', name: 'Vazio', color: 0x8f5bff, pat: 'glitch', cols: [0x120a24, 0x8f5bff, 0x38f0ff], brilho: 1, anim: true, aura: [0xc9a8ff, 0x6a2cff], estiloVfx: 'magia', adesivo: 'olho', tiro: 0xb48cff, rar: 'lendaria', unlock: 1 },
  { id: 'canarinho', name: 'Canarinho', color: 0xffd22e, pat: 'holografico', cols: [0x0b7a3b, 0xffd22e, 0x1f4aa8], brilho: 0.5, metal: 0.4, anim: true, aura: [0xfff6a0, 0x1fd36a], estiloVfx: 'estrelas', adesivo: 'estrela', tiro: 0xffe45c, rar: 'lendaria', unlock: 1 },
];

// ---------- Coleções: pinturas premium que evoluem com abates (nível 1 a 4) e, completas, liberam variantes de cor.
// Cada nível acende uma camada: 1 pintura, 2 energia (brilho e faixa de luz), 3 partículas e faíscas, 4 rastro do tiro e finalizador de abate.
export const NIVEIS_COLECAO = [
  { nome: 'Pintura', desc: 'A estampa da coleção.', abates: 0 },
  { nome: 'Energia', desc: 'A pintura acende e uma faixa de luz corre pela arma.', abates: 8 },
  { nome: 'Partículas', desc: 'Efeito em volta da arma e faíscas no metal.', abates: 25 },
  { nome: 'Finalizador', desc: 'Tiro na cor da coleção e abate com efeito próprio.', abates: 50 },
];
export const COLECOES = [
  { id: 'marajo', name: 'Marajó', tema: 'Cerâmica da ilha, em espiral e degrau.', pat: 'marajoara', brilho: 0.55, fx: 'faiscas', rar: 'epica', unlock: 8,
    vars: [{ nome: 'Barro', cols: [0xc8693a, 0x2a1810, 0xf3dcb4], tiro: 0xff9a4a }, { nome: 'Noite', cols: [0x15131c, 0xe9b949, 0x3b3550], tiro: 0xffd25a }, { nome: 'Jade', cols: [0x1d6b5c, 0x0b2622, 0xa8f0d2], tiro: 0x6dffc8 }] },
  { id: 'obsidiana', name: 'Obsidiana', tema: 'Pedra vulcânica rachada, com o fogo por dentro.', pat: 'rachado', brilho: 1, fx: 'brasas', rar: 'lendaria', unlock: 16,
    vars: [{ nome: 'Magma', cols: [0x17120f, 0xff5a1a, 0xffd34a], tiro: 0xff6a2a }, { nome: 'Geada', cols: [0x0f1520, 0x3fd2ff, 0xe6fbff], tiro: 0x7fe6ff }, { nome: 'Peçonha', cols: [0x10170f, 0x7dff3a, 0xeaff9a], tiro: 0x9dff4a }] },
  { id: 'bloco', name: 'Bloco Elétrico', tema: 'Trio elétrico de madrugada: néon e serpentina.', pat: 'neon', brilho: 1, fx: 'pixels', rar: 'epica', unlock: 24,
    vars: [{ nome: 'Folia', cols: [0x1a0f30, 0xff3da5, 0x35f3ff], tiro: 0xff4fd0 }, { nome: 'Axé', cols: [0x2a1006, 0xffb21f, 0xff4a2a], tiro: 0xffb21f }, { nome: 'Frevo', cols: [0x0c1a2e, 0x2fe08a, 0xffe23a], tiro: 0x3fffa0 }] },
  { id: 'abissal', name: 'Abissal', tema: 'Escama de bicho do fundo do rio, que brilha no escuro.', pat: 'escamas', metal: 0.7, brilho: 0.8, fx: 'estrelas', rar: 'lendaria', unlock: 30,
    vars: [{ nome: 'Fundo', cols: [0x0d2a3a, 0x3ff0e0, 0x9a6bff], tiro: 0x4ff6e8 }, { nome: 'Pérola', cols: [0xd9dde6, 0xffffff, 0xff8fc8], tiro: 0xffd0ec }, { nome: 'Breu', cols: [0x0b0b14, 0xff3a5a, 0x3a1a2a], tiro: 0xff4a6a }] },
  { id: 'reliquia', name: 'Relíquia', tema: 'Ouro do garimpo derretido sobre a pedra.', pat: 'ouroliquido', metal: 1, brilho: 0.3, fx: 'estrelas', rar: 'lendaria', unlock: 40, royale: true,
    vars: [{ nome: 'Garimpo', cols: [0xb5780f, 0xffd34d, 0xfff3b8], tiro: 0xffd34d }, { nome: 'Prata', cols: [0x7d8896, 0xe4ebf2, 0xffffff], tiro: 0xeaf6ff }, { nome: 'Rubi', cols: [0x6a0d1c, 0xff4a5a, 0xffc0c8], tiro: 0xff5a6a }] },
];
// As entradas geradas vão no fim de CAMOS (o navegador guarda o índice). Pintura nova comum entra ANTES deste bloco só se mudar a versão do salvo.
export const colecaoDe = c => c?.col ? COLECOES.find(x => x.id === c.col) : null;
for (const c of COLECOES) c.vars.forEach((v, vi) => NIVEIS_COLECAO.forEach((_, li) => {
  const n = li + 1;
  CAMOS.push({ id: `${c.id}.${vi}.${n}`, name: `${c.name} ${v.nome} ${n}`, col: c.id, nivel: n, vari: vi, sub: vi > 0 || n > 1,
    color: v.cols[0], pat: c.pat, cols: v.cols, metal: c.metal, brilho: n >= 2 ? c.brilho : 0, anim: n >= 2,
    vfx: n - 1, fx: n >= 3 ? c.fx : undefined, tiro: n >= 4 ? v.tiro : undefined, rar: c.rar, unlock: c.unlock, royale: c.royale });
}));
// --- Aços: acabamento de metal tratado (skins.js), sem emenda entre as peças. Entram depois das coleções para não mexer nos índices salvos.
CAMOS.push(
  { id: 'damasco', name: 'Aço Damasco', color: 0x6d747d, pat: 'damasco', cols: [0x3a3f47, 0xc9d2da, 0xf4f8fb], metal: 1, anim: true, vfx: 0, rar: 'epica', unlock: 3 },
  { id: 'temperado', name: 'Têmpera Azul', color: 0x2f6fd0, pat: 'temperado', cols: [0x1f58c8, 0xe0a83a, 0x7a3fa8], metal: 1, anim: true, vfx: 0, tiro: 0x7fb4ff, rar: 'lendaria', unlock: 5 },
  { id: 'arrebol', name: 'Arrebol', color: 0xff5a4a, pat: 'degrade', cols: [0xffb52e, 0xff2e6a, 0x5a2cff], metal: 1, anim: true, vfx: 0, tiro: 0xff7a5a, rar: 'lendaria', unlock: 7 },
  { id: 'jabuticaba', name: 'Jabuticaba', color: 0x3a1a6a, pat: 'turvo', cols: [0x0d0a1c, 0x6a22d8, 0xff3f9a], metal: 1, brilho: 0.25, anim: true, vfx: 0, tiro: 0xb06aff, rar: 'lendaria', unlock: 9 },
  { id: 'esmeralda', name: 'Esmeralda Bruta', color: 0x0f8a5a, pat: 'turvo', cols: [0x03231a, 0x12b877, 0xc8ffd8], metal: 1, brilho: 0.25, anim: true, vfx: 0, tiro: 0x5affb0, rar: 'epica', unlock: 11 },
  { id: 'damascorubro', name: 'Damasco Rubro', color: 0x8a1a22, pat: 'damasco', cols: [0x2a0a0e, 0xd8353a, 0xffc9a0], metal: 1, anim: true, vfx: 0, tiro: 0xff5a4a, rar: 'lendaria', unlock: 13 },
);
// --- Linhas de arma: além da pintura, a arma ganha carenagem, filetes e pingente próprios (kits.js).
// pal: cores das zonas 1 a 9 [cor, aspereza, metal, luz]: escuro, filete, aço, borracha, luz, claro, lente, extra, extra 2
const LENTE = [0x1d3a4a, 0.08, 0.3];
CAMOS.push(
  { id: 'breu', name: 'Breu', kit: 'breu', color: 0x1b1c21, pat: 'hexagonos', cols: [0x1b1c21, 0x25262d, 0x3a1518], vfx: 0, tiro: 0xff3a30, rar: 'lendaria', unlock: 1,
    pal: [[0x0e0f12, 0.5, 0.3], [0xa81820, 0.36, 0.5], [0x34373e, 0.3, 0.85], [0x0b0c0e, 0.85], [0xff2418, 0.4, 0, 2.6], [0x9aa0aa, 0.35, 0.6], LENTE, [0x4a0d12, 0.5], [0xa81820, 0.7]] },
  { id: 'majestade', name: 'Majestade', kit: 'majestade', color: 0xece8f2, pat: 'ondas', cols: [0xece8f2, 0xcfc6e0, 0xffffff], vfx: 0, tiro: 0xffd76a, rar: 'lendaria', unlock: 1,
    pal: [[0x24222c, 0.36, 0.4], [0xf2b632, 0.2, 1], [0x8d6a1c, 0.28, 0.9], [0x1a1820, 0.7], [0xc58bff, 0.4, 0, 1.8], [0xf4f1fa, 0.3, 0.1], LENTE, [0x5a2aa8, 0.42, 0.25], [0x7d3fe0, 0.6]] },
  { id: 'boitata', name: 'Boitatá', kit: 'boitata', color: 0x8e1a1c, pat: 'escamas', cols: [0x8e1a1c, 0x6d1013, 0xb83324], vfx: 0, tiro: 0xffa030, fx: 'brasas', rar: 'lendaria', unlock: 1,
    pal: [[0x1e1a1b, 0.55, 0.2], [0xe8a92c, 0.22, 1], [0x50474a, 0.34, 0.8], [0x2a2022, 0.8], [0xffb52e, 0.4, 0, 2.6], [0xe9dcc4, 0.4, 0.05], LENTE, [0x5a1214, 0.7], [0xc21f22, 0.85]] },
  { id: 'baile', name: 'Baile', kit: 'baile', color: 0x8a2be0, pat: 'grafite', cols: [0x7a22cf, 0xff4fc8, 0x2fd6e8], vfx: 0, tiro: 0x3fe8ff, fx: 'pixels', rar: 'lendaria', unlock: 1,
    pal: [[0x171a26, 0.42, 0.35], [0x2fb8d8, 0.3, 0.6], [0x4a5468, 0.28, 0.85], [0x11131c, 0.8], [0x35eaff, 0.4, 0, 2.0], [0xc8d4e2, 0.25, 0.85], LENTE, [0xff9a4a, 0.38, 0.35], [0xff4fc8, 0.5]] },
  { id: 'matinta', name: 'Matinta', kit: 'matinta', color: 0x22252b, pat: 'rachado', cols: [0x22252b, 0x15171b, 0x3a4048], vfx: 0, tiro: 0x6ffce0, rar: 'lendaria', unlock: 1,
    pal: [[0x0d0e11, 0.3, 0.75], [0x59606a, 0.3, 0.85], [0x1a1c21, 0.28, 0.9], [0x111215, 0.6, 0.2], [0x5dffd8, 0.4, 0, 2.2], [0xb4bac2, 0.42, 0.25], LENTE, [0x2c3f44, 0.5], [0x5dffd8, 0.6]] },
  { id: 'estopim', name: 'Estopim', kit: 'estopim', color: 0xff6a14, pat: 'faixas', cols: [0xf0600f, 0xd9480a, 0xff8a2a], vfx: 0, tiro: 0xff8a2a, fx: 'faiscas', rar: 'lendaria', unlock: 1,
    pal: [[0x24211f, 0.42, 0.3], [0x9c1c14, 0.3, 0.6], [0x3a3634, 0.3, 0.85], [0x141212, 0.8], [0xffc21f, 0.4, 0, 2.2], [0xd8d2c8, 0.3, 0.7], LENTE, [0x9c1c14, 0.4], [0xffc21f, 0.6]] },
);
export const indiceColecao = (id, vari = 0, nivel = 1) => CAMOS.findIndex(x => x.id === `${id}.${vari}.${nivel}`);

export function damageAt(W, dist) {
  if (dist <= W.range[0]) return W.dmg[0];
  if (dist >= W.range[1]) return W.dmg[1];
  return W.dmg[0] + (W.dmg[1] - W.dmg[0]) * (dist - W.range[0]) / (W.range[1] - W.range[0]);
}
export function partMult(W, part) { return part === 'head' ? W.head : part === 'limb' ? W.limb : 1; }
export function reloadTime(W, empty, perk) { return (empty ? W.reloadEmpty : W.reload) * (perk === 'recarga' ? 0.7 : 1); }
export function reserveFor(W, perk) { return Math.round(W.reserve * (perk === 'municao' ? 1.5 : 1)); }

// ---------- Perfil: cartões, títulos e sprays. Desenhados no cliente (perfil.js); o servidor só confere os índices.
// Cartões e sprays com temas do Brasil. "passe" = nível do Passe da Temporada que libera (0 = de graça desde o começo).
export const CARTOES = [
  { id: 'recruta', name: 'Recruta', rar: 'comum', pat: 'listras', cols: ['#26324a', '#3d5a80', '#98c1d9'], passe: 0 },
  { id: 'calcadao', name: 'Calçadão', rar: 'comum', pat: 'calcadao', cols: ['#f4efe6', '#1d1d24', '#e9b44c'], passe: 2 },
  { id: 'chita', name: 'Chita', rar: 'rara', pat: 'chita', cols: ['#d62246', '#ffd166', '#06a77d'], passe: 5 },
  { id: 'azulejo', name: 'Azulejo', rar: 'comum', pat: 'azulejo', cols: ['#f1f5fb', '#1f4e9c', '#7fa7e0'], passe: 8 },
  { id: 'cordel', name: 'Cordel', rar: 'rara', pat: 'cordel', cols: ['#efe1c2', '#2a1f17', '#b5472e'], passe: 11 },
  { id: 'junina', name: 'Arraiá', rar: 'rara', pat: 'bandeirinhas', cols: ['#2b1d4a', '#ffbe0b', '#fb5607'], passe: 14 },
  { id: 'pipa', name: 'Céu de Pipa', rar: 'epica', pat: 'pipa', cols: ['#7cc6fe', '#f72585', '#ffd60a'], passe: 17 },
  { id: 'bonfim', name: 'Fitinhas', rar: 'rara', pat: 'fitas', cols: ['#fdf0d5', '#e63946', '#2a9d8f'], passe: 20 },
  { id: 'arara', name: 'Arara', rar: 'epica', pat: 'arara', cols: ['#e5383b', '#ffba08', '#1d70a2'], passe: 23 },
  { id: 'arpoador', name: 'Arpoador', rar: 'epica', pat: 'sol', cols: ['#ff7b00', '#ffd000', '#5a189a'], passe: 26 },
  { id: 'mandacaru', name: 'Mandacaru', rar: 'rara', pat: 'mandacaru', cols: ['#f6bd60', '#2d6a4f', '#bc4b51'], passe: 29 },
  { id: 'carnaval', name: 'Carnaval', rar: 'epica', pat: 'carnaval', cols: ['#7b2cbf', '#ff006e', '#ffbe0b'], passe: 32 },
  { id: 'maracatu', name: 'Maracatu', rar: 'lendaria', pat: 'maracatu', cols: ['#c1121f', '#fdf0d5', '#003049'], passe: 36 },
  { id: 'ipe', name: 'Ipê Amarelo', rar: 'epica', pat: 'ipe', cols: ['#3a5a40', '#ffd60a', '#fff3b0'], passe: 40 },
  { id: 'boto', name: 'Boto', rar: 'lendaria', pat: 'boto', cols: ['#0b2545', '#f4a7bb', '#8da9c4'], passe: 44 },
  { id: 'reliquia', name: 'Relíquia', rar: 'lendaria', pat: 'reliquia', cols: ['#1a1205', '#f5c542', '#fff1b8'], passe: 50 },
];
export const TITULOS = [
  { name: 'Recruta', passe: 0 }, { name: 'Cria da Laje', passe: 3 }, { name: 'Rei do Cais', passe: 6 }, { name: 'Pipa Avoada', passe: 9 },
  { name: 'Mão Leve', passe: 12 }, { name: 'Cabeça Fria', passe: 15 }, { name: 'Caçador de Cabeças', passe: 18 }, { name: 'Brabo', passe: 21 },
  { name: 'Sem Freio', passe: 24 }, { name: 'Faquinha', passe: 27 }, { name: 'Atirador de Elite', passe: 30 }, { name: 'Lenda do Bairro', passe: 34 },
  { name: 'Imparável', passe: 38 }, { name: 'Dono da Rua', passe: 42 }, { name: 'Patrão', passe: 46 }, { name: 'Relíquia Viva', passe: 50 },
];
export const SPRAYS = [
  { id: 'caju', name: 'Caju', passe: 0 }, { id: 'enois', name: 'É nóis', passe: 0 }, { id: 'pipa', name: 'Pipa', passe: 4 },
  { id: 'coxinha', name: 'Coxinha', passe: 7 }, { id: 'chinelo', name: 'Chinelo', passe: 10 }, { id: 'cafezinho', name: 'Cafezinho', passe: 13 },
  { id: 'tucano', name: 'Tucano', passe: 16 }, { id: 'tapago', name: 'Tá pago', passe: 19 }, { id: 'sol', name: 'Sol de cordel', passe: 22 },
  { id: 'coracao', name: 'Coração', passe: 25 }, { id: 'brigadeiro', name: 'Brigadeiro', passe: 28 }, { id: 'abacaxi', name: 'Abacaxi', passe: 31 },
  { id: 'gg', name: 'Foi mal', passe: 35 }, { id: 'onca', name: 'Onça', passe: 39 }, { id: 'coroa', name: 'Coroa', passe: 45 },
];
