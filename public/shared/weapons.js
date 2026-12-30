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
export const SKINS = [
  { id: 'recruta', name: 'Recruta', main: 0x6f7f5c, joints: 0x33382e, pat: 'solido', cols: [0x6f7f5c], rar: 'comum', unlock: 1 },
  { id: 'duna', name: 'Duna', main: 0xd9a85f, joints: 0x5a4330, pat: 'ondas', cols: [0xd9a85f, 0xb97a3d, 0xf0d09a], rar: 'comum', unlock: 3 },
  { id: 'asfalto', name: 'Asfalto', cab: 'bone', traje: 'moletom', main: 0x5b6472, joints: 0x23272e, pat: 'retalhos', cols: [0x5b6472, 0x39404b, 0xf2c230], rar: 'comum', unlock: 5 },
  { id: 'ararinha', name: 'Ararinha', cab: 'bico', tom: { 4: 0x2b2f38, 5: 0xffe14a, 6: 0x2374d6, 7: 0xffffff }, traje: 'fera', main: 0x2374d6, joints: 0x14305c, pat: 'faixas', cols: [0x2374d6, 0x58b4ff, 0xffffff], rar: 'rara', unlock: 8 },
  { id: 'azulejo', name: 'Azulejo', cab: 'coroa', tom: { 4: 0x1f4e9c }, traje: 'casaco', main: 0xf2f5f7, joints: 0x1f4e9c, pat: 'azulejo', cols: [0xf2f5f7, 0x1f4e9c, 0x7fa8e0], rar: 'rara', unlock: 12 },
  { id: 'fliperama', name: 'Fliperama', traje: 'moletom', cab: 'bone', main: 0x7a35d9, joints: 0x1f1440, pat: 'pixels', cols: [0x7a35d9, 0xff4fa3, 0x2ee6d6], brilho: 0.35, rar: 'epica', unlock: 16 },
  { id: 'guarana', name: 'Guaraná', cab: 'gorro', tom: { 6: 0x1f8a46 }, main: 0xd92b3a, joints: 0x1c5b33, pat: 'respingos', cols: [0xd92b3a, 0x1f8a46, 0xffe08a], rar: 'epica', unlock: 21 },
  { id: 'boitata', name: 'Boitatá', traje: 'fera', cab: 'fogo', main: 0xff6a1f, joints: 0x2a1210, pat: 'chamas', cols: [0x2a1210, 0xff6a1f, 0xffd23f], brilho: 0.8, anim: true, rar: 'lendaria', unlock: 28 },
  { id: 'vagalume', name: 'Vaga-lume', cab: 'capuz', tom: { 5: 0xd8ff5e }, traje: 'casaco', main: 0x1d3f3a, joints: 0x12211f, pat: 'respingos', cols: [0x1d3f3a, 0x2f6b57, 0xd8ff5e], brilho: 0.45, fx: 'vagalumes', rar: 'rara', unlock: 2 },
  { id: 'ipe', name: 'Ipê', cab: 'palha', tom: { 4: 0x8a5a2e }, traje: 'festa', main: 0xffc93c, joints: 0x5a3b22, pat: 'retalhos', cols: [0xffc93c, 0xf2951f, 0xfff2b8], fx: 'petalas', rar: 'rara', unlock: 6 },
  { id: 'iara', name: 'Iara', traje: 'fera', cab: 'barbatana', main: 0x12807c, joints: 0x0d3340, pat: 'escamas', cols: [0x12807c, 0x35d0b4, 0xffd27a], brilho: 0.25, metal: 0.35, anim: true, rar: 'epica', unlock: 10 },
  { id: 'ametista', name: 'Ametista', cab: 'chifres', tom: { 4: 0xd9bcff, 5: 0xf3e6ff, 6: 0x4a2390 }, traje: 'armadura', main: 0x6a35b8, joints: 0x2a1650, pat: 'cristal', cols: [0x6a35b8, 0xb98bff, 0xf3e6ff], brilho: 0.4, fx: 'faiscas', rar: 'epica', unlock: 15 },
  { id: 'carnaval', name: 'Carnaval', traje: 'festa', cab: 'plumas', tom: { 4: 0xffd34d }, main: 0xff5fa8, joints: 0x3b1a5c, pat: 'holografico', cols: [0xff5fa8, 0x38d6e0, 0xffe45c], brilho: 0.35, metal: 0.3, anim: true, fx: 'pixels', rar: 'epica', unlock: 19 },
  { id: 'baile', name: 'Baile', traje: 'moletom', cab: 'bone', main: 0x17132e, joints: 0x0c0a1a, pat: 'neon', cols: [0x17132e, 0xff2e93, 0x20e6ff], brilho: 1, anim: true, rar: 'lendaria', unlock: 24 },
  { id: 'cruzeiro', name: 'Cruzeiro do Sul', traje: 'espacial', cab: 'astronauta', tom: { 6: 0xdfe6f5 }, main: 0x1a1f5e, joints: 0x0d1030, pat: 'galaxia', cols: [0x1a1f5e, 0x8a4be0, 0xbfe6ff], brilho: 0.8, anim: true, fx: 'estrelas', rar: 'lendaria', unlock: 31 },
  { id: 'mula', name: 'Mula sem cabeça', traje: 'armadura', cab: 'fogo', main: 0x2b1a1c, joints: 0x140b0c, pat: 'lava', cols: [0x2b1a1c, 0xff3d1f, 0xffb02e], brilho: 1, anim: true, fx: 'brasas', estiloAura: 'chama', aura: [0xffb02e, 0xff3d1f], rar: 'lendaria', unlock: 37 },
  // --- Roleta Royale
  { id: 'saci', name: 'Saci', traje: 'festa', cab: 'gorro', tom: { 6: 0xd21f26 }, main: 0xc4161c, joints: 0x241012, pat: 'plasma', cols: [0x5c0d12, 0xff3b2f, 0xffd9a0], brilho: 0.8, anim: true, fx: 'faiscas', royale: true, rar: 'epica', unlock: 40 },
  { id: 'maresia', name: 'Maresia', traje: 'casaco', cab: 'barbatana', main: 0x0b4f6c, joints: 0x08283a, pat: 'aurora', cols: [0x0b3f5c, 0x2ee6c8, 0xb7f7ff], brilho: 0.7, anim: true, fx: 'vagalumes', royale: true, rar: 'epica', unlock: 40 },
  { id: 'eldorado', name: 'Eldorado', traje: 'armadura', cab: 'coroa', tom: { 4: 0xffc933 }, main: 0xe6a81c, joints: 0x4a3208, pat: 'ouroliquido', cols: [0xc98a12, 0xffd34d, 0xfff3b8], metal: 0.95, brilho: 0.2, anim: true, fx: 'faiscas', estiloAura: 'cristal', aura: [0xfff0a8, 0xffb400], royale: true, rar: 'lendaria', unlock: 40 },
  { id: 'curupira', name: 'Curupira', traje: 'fera', cab: 'fogo', main: 0x0f3d1e, joints: 0x0a2211, pat: 'plasma', cols: [0x0b2e17, 0x39ff6a, 0xe8ff8a], brilho: 1, anim: true, fx: 'vagalumes', estiloAura: 'chama', aura: [0xd6ff7a, 0x19d94f], royale: true, rar: 'lendaria', unlock: 40 },
  { id: 'assombracao', name: 'Assombração', traje: 'casaco', cab: 'capuz', main: 0x1c1440, joints: 0x0d0a22, pat: 'glitch', cols: [0x171034, 0x8f5bff, 0x38f0ff], brilho: 1, anim: true, fx: 'pixels', estiloAura: 'fumaca', aura: [0x9ff6ff, 0x7a3cff], royale: true, rar: 'lendaria', unlock: 40 },
  // --- Segunda leva: silhueta própria (cab) e temas brasileiros
  { id: 'saojoao', name: 'São João', traje: 'festa', cab: 'palha', tom: { 4: 0xe8c36a }, main: 0xd8412f, joints: 0x3a1c1a, pat: 'xadrez', cols: [0xd8412f, 0x7a1620, 0xffe9c2], rar: 'comum', unlock: 4 },
  { id: 'cangaco', name: 'Cangaço', traje: 'couro', cab: 'cangaceiro', tom: { 4: 0xf2cf6b, 6: 0x8a5128 }, main: 0xe0b878, joints: 0x4a2c17, pat: 'cordel', cols: [0xe9c88e, 0x3b2416, 0xd9482b], rar: 'rara', unlock: 7 },
  { id: 'calcadao', name: 'Calçadão', traje: 'moletom', cab: 'bone', main: 0xf1efe8, joints: 0x22262c, pat: 'calcadao', cols: [0xf1efe8, 0x23272d, 0x8a9096], rar: 'rara', unlock: 9 },
  { id: 'onca', name: 'Onça-pintada', traje: 'fera', cab: 'onca', tom: { 4: 0xfff0d2, 5: 0x8dff6a, 6: 0xffffff }, main: 0xe9a53a, joints: 0x3a2413, pat: 'onca', cols: [0xeeae45, 0x2c1a10, 0xc9772a], rar: 'epica', unlock: 11 },
  { id: 'tucano', name: 'Tucano', traje: 'casaco', cab: 'bico', tom: { 4: 0xff9420, 5: 0x46b4ff, 6: 0x1b1e26, 7: 0xfff4da }, main: 0x1d2029, joints: 0x11131a, pat: 'faixas', cols: [0x1d2029, 0xffb52e, 0xfff4da], rar: 'rara', unlock: 13 },
  { id: 'beco', name: 'Beco', traje: 'moletom', cab: 'capuz', tom: { 5: 0xfff27a }, main: 0x2b2f3a, joints: 0x171a21, pat: 'grafite', cols: [0x2b2f3a, 0xff4f8b, 0x2fd6c8], brilho: 0.2, rar: 'rara', unlock: 14 },
  { id: 'bumba', name: 'Bumba meu boi', traje: 'festa', cab: 'chifres', tom: { 4: 0xfff1d0, 6: 0x1a1420 }, main: 0x231833, joints: 0x140e1e, pat: 'respingos', cols: [0x231833, 0xff3f6e, 0xffcf3d], brilho: 0.5, fx: 'petalas', rar: 'epica', unlock: 17 },
  { id: 'lata', name: 'Lata-velha', traje: 'robo', cab: 'robo', tom: { 5: 0xffd84a, 6: 0xb9c2c6 }, main: 0x9fb0b5, joints: 0x3b444a, pat: 'chapas', cols: [0xa9b7bb, 0x4f5c62, 0xe0712c], metal: 0.6, fx: 'faiscas', rar: 'epica', unlock: 20 },
  { id: 'alcantara', name: 'Alcântara', traje: 'espacial', cab: 'astronauta', tom: { 5: 0xffb347, 6: 0xf6f7fa }, main: 0xf2f4f8, joints: 0x46505e, pat: 'circuito', cols: [0xeef1f6, 0xff7a2b, 0x9fb0c6], brilho: 0.45, anim: true, fx: 'estrelas', rar: 'epica', unlock: 22 },
  { id: 'caveira', name: 'Caveira', traje: 'osso', cab: 'caveira', tom: { 5: 0xff3b2f, 6: 0xf4ecd8 }, main: 0x1b1b22, joints: 0x0e0e13, pat: 'listras', cols: [0x1b1b22, 0xf1e8d2, 0xd92b3a], brilho: 0.25, fx: 'brasas', rar: 'lendaria', unlock: 26 },
  { id: 'tempestade', name: 'Tempestade', traje: 'armadura', cab: 'chifres', tom: { 4: 0xdff3ff, 5: 0x9fe8ff, 6: 0x1d2750 }, main: 0x1b2450, joints: 0x0e1330, pat: 'raios', cols: [0x1b2450, 0x7fd4ff, 0xffffff], brilho: 1, anim: true, fx: 'faiscas', estiloAura: 'raio', aura: [0xe0f7ff, 0x3f8bff], rar: 'lendaria', unlock: 34 },
  { id: 'boto', name: 'Boto', traje: 'casaco', cab: 'palha', tom: { 4: 0xfffaf2 }, main: 0xff86b5, joints: 0x5a2346, pat: 'aurora', cols: [0xc9427f, 0xff9ecb, 0xfff0f8], brilho: 0.5, anim: true, fx: 'petalas', royale: true, rar: 'epica', unlock: 40 },
  { id: 'acai', name: 'Açaí', traje: 'armadura', cab: 'coroa', tom: { 4: 0xb58bff, 5: 0x9dff5a }, main: 0x3b1250, joints: 0x1d0a2a, pat: 'plasma', cols: [0x2a0b3d, 0x9a35e0, 0xf0b8ff], brilho: 0.8, anim: true, fx: 'vagalumes', royale: true, rar: 'epica', unlock: 40 },
  { id: 'cuca', name: 'Cuca', traje: 'fera', cab: 'barbatana', tom: { 5: 0xffe14a, 6: 0x1f6b34 }, main: 0x2f9a48, joints: 0x153d20, pat: 'escamas', cols: [0x2c8f43, 0x8de04f, 0xffd23f], brilho: 0.6, metal: 0.25, anim: true, fx: 'vagalumes', estiloAura: 'gosma', aura: [0xd4ff6a, 0x9a35e0], royale: true, rar: 'lendaria', unlock: 40 },
  { id: 'sucata', name: 'Androide 2099', traje: 'robo', cab: 'robo', tom: { 5: 0xff3da5, 6: 0x20242e }, main: 0x12151c, joints: 0x0a0c11, pat: 'glitch', cols: [0x12151c, 0x25f0b5, 0xff3da5], brilho: 1, anim: true, fx: 'pixels', estiloAura: 'aneis', aura: [0x9dffe0, 0xff3da5], royale: true, rar: 'lendaria', unlock: 40 },
  // --- Terceira leva: auras com estilo próprio (estiloAura: chama, raio, gosma, aneis, galaxia, fumaca, cristal)
  { id: 'iemanja', name: 'Iemanjá', traje: 'casaco', cab: 'coroa', tom: { 4: 0xe8f6ff, 5: 0x9fe8ff }, main: 0x1b5fa8, joints: 0x0c2c52, pat: 'aurora', cols: [0x15508f, 0x6fd3ff, 0xf2fbff], brilho: 0.7, anim: true, fx: 'vagalumes', aura: [0xe6fbff, 0x2e8bff], estiloAura: 'aneis', rar: 'lendaria', unlock: 18 },
  { id: 'lobisomem', name: 'Lobisomem', traje: 'fera', cab: 'onca', tom: { 4: 0xd8d2e8, 5: 0xffd23f, 6: 0x2a2236 }, main: 0x3a3046, joints: 0x1a1522, pat: 'respingos', cols: [0x2f2739, 0x5c4d70, 0xb9a8d6], brilho: 0.3, aura: [0xd9c8ff, 0x4b2f8a], estiloAura: 'fumaca', rar: 'lendaria', unlock: 23 },
  { id: 'curto', name: 'Curto-circuito', traje: 'robo', cab: 'robo', tom: { 5: 0xfff27a, 6: 0x2a2f3a }, main: 0x23262e, joints: 0x121419, pat: 'circuito', cols: [0x1d2027, 0xffc21f, 0xfff6c2], brilho: 1, anim: true, fx: 'faiscas', aura: [0xfffbe0, 0xffb400], estiloAura: 'raio', rar: 'lendaria', unlock: 29 },
  { id: 'fenix', name: 'Fênix', traje: 'festa', cab: 'plumas', tom: { 4: 0xffd34d }, main: 0xe8461f, joints: 0x3a120a, pat: 'chamas', cols: [0x5a1408, 0xff6a1f, 0xffe27a], brilho: 0.9, anim: true, fx: 'brasas', aura: [0xfff3b0, 0xff4d14], estiloAura: 'chama', rar: 'lendaria', unlock: 33 },
  { id: 'supernova', name: 'Supernova', traje: 'espacial', cab: 'astronauta', tom: { 5: 0xff7af0, 6: 0x1a1236 }, main: 0x140f33, joints: 0x0a0820, pat: 'galaxia', cols: [0x120d30, 0xd84bff, 0xffd6fb], brilho: 1, anim: true, fx: 'estrelas', aura: [0xffffff, 0xd84bff], estiloAura: 'galaxia', rar: 'lendaria', unlock: 36 },
  { id: 'diamante', name: 'Diamante Negro', traje: 'armadura', cab: 'chifres', tom: { 4: 0xeaf8ff, 5: 0x7fe3ff, 6: 0x111318 }, main: 0x15171d, joints: 0x08090c, pat: 'cristal', cols: [0x14161c, 0x5fd2ff, 0xffffff], brilho: 0.6, metal: 0.7, fx: 'faiscas', aura: [0xffffff, 0x4cc8ff], estiloAura: 'cristal', rar: 'lendaria', unlock: 39 },
  { id: 'rainhamorta', name: 'Rainha Morta', traje: 'osso', cab: 'caveira', tom: { 5: 0x9dff5a, 6: 0xe9f0d8 }, main: 0x16201a, joints: 0x0b120d, pat: 'plasma', cols: [0x0f1a12, 0x58e04f, 0xe9ffd0], brilho: 0.9, anim: true, fx: 'vagalumes', aura: [0xe2ff8a, 0x2fd94f], estiloAura: 'gosma', royale: true, rar: 'lendaria', unlock: 40 },
  { id: 'prisma', name: 'Prisma', traje: 'moletom', cab: 'capuz', tom: { 5: 0xffffff }, main: 0xe9ecf5, joints: 0x5a5f70, pat: 'holografico', cols: [0xdfe3f0, 0xff5fd2, 0x5ff2ff], brilho: 0.5, metal: 0.4, anim: true, fx: 'pixels', aura: [0xffffff, 0xff3df0], estiloAura: 'aneis', royale: true, rar: 'lendaria', unlock: 40 },
  { id: 'cangaouro', name: 'Lampião de Ouro', traje: 'couro', cab: 'cangaceiro', tom: { 4: 0xffd34d, 6: 0x8a5a12 }, main: 0xc99318, joints: 0x3d2a06, pat: 'ouroliquido', cols: [0xb07c10, 0xffd34d, 0xfff3b8], metal: 0.9, brilho: 0.3, anim: true, fx: 'faiscas', aura: [0xfff3b8, 0xffaa00], estiloAura: 'cristal', royale: true, rar: 'lendaria', unlock: 40 },
  { id: 'neblina', name: 'Neblina', traje: 'casaco', cab: 'capuz', tom: { 5: 0xcfe9ff }, main: 0x8995a3, joints: 0x3b434d, pat: 'ondas', cols: [0x7b8794, 0xc6d1dc, 0xf4f8fb], brilho: 0.2, aura: [0xffffff, 0x8fa6bd], estiloAura: 'fumaca', royale: true, rar: 'epica', unlock: 40 },
  // --- Quarta leva: personagens anime (modelos de exemplo do VRoid Studio, CC0; anime.js). cols/main só para ícone e luva.
  { id: 'aiko', name: 'Aiko', anime: 'e', main: 0x2b2f4a, joints: 0x14162a, pat: 'solido', cols: [0x2b2f4a, 0xff7ab8, 0xfff2f8], rar: 'lendaria', unlock: 1 },
  { id: 'sakura', name: 'Sakura', anime: 'f', main: 0x3a2a4a, joints: 0x1c1426, pat: 'solido', cols: [0x3a2a4a, 0xffb3d1, 0xfff5fa], rar: 'lendaria', unlock: 1 },
  { id: 'yuki', name: 'Yuki', anime: 'g', main: 0x26324a, joints: 0x121826, pat: 'solido', cols: [0x26324a, 0x7fd4ff, 0xf2fbff], rar: 'lendaria', unlock: 1 },
  { id: 'kaze', name: 'Kaze', anime: 'd', main: 0x2a2a2e, joints: 0x141416, pat: 'solido', cols: [0x2a2a2e, 0xffc93c, 0xfff6d8], rar: 'lendaria', unlock: 1 },
  // --- Quinta leva: criaturas e robôs da coleção 100Avatars R3 (Polygonal Mind, CC0), convertidos por ferramentas/converte-vrm.py
  { id: 'p_tigre', name: 'Tigre', anime: 'tigre', main: 0xf08a24, joints: 0x3a3f4a, pat: 'solido', cols: [0xf08a24, 0xfff0dc, 0x2a2a30], rar: 'lendaria', unlock: 1 },
  { id: 'p_lobo', name: 'Lobo Cinzento', anime: 'lobo', main: 0x7f93a3, joints: 0x33404c, pat: 'solido', cols: [0x7f93a3, 0xc4d2dc, 0x2b343d], rar: 'lendaria', unlock: 1 },
  { id: 'p_sentinela', name: 'Sentinela', anime: 'sentinela', main: 0x25272e, joints: 0x15161b, pat: 'solido', cols: [0x25272e, 0xe8e8ec, 0xff4a3a], rar: 'epica', unlock: 1 },
  { id: 'p_coelho', name: 'Coelho-Bot', anime: 'coelho', main: 0x3f4f8f, joints: 0x232a4c, pat: 'solido', cols: [0x3f4f8f, 0xc8d2e6, 0x57e0ff], rar: 'epica', unlock: 1 },
  { id: 'p_cyber', name: 'Cyber', anime: 'cyber', main: 0x1f2a2a, joints: 0x121818, pat: 'solido', cols: [0x1f2a2a, 0x27d07a, 0xf0f4f2], rar: 'epica', unlock: 1 },
  { id: 'p_coringa', name: 'Coringa', anime: 'coringa', main: 0x2f8f86, joints: 0x1c2a33, pat: 'solido', cols: [0x2f8f86, 0xe05a3a, 0xe8d8bc], rar: 'epica', unlock: 1 },
  { id: 'p_naja', name: 'Naja', anime: 'naja', main: 0xcfd6de, joints: 0x3a4048, pat: 'solido', cols: [0xcfd6de, 0xff8a2a, 0x6fd4ff], rar: 'lendaria', unlock: 1 },
  { id: 'p_mecha', name: 'Mecha Dourado', anime: 'mecha', main: 0xe0a92a, joints: 0x3a2a10, pat: 'solido', cols: [0xe0a92a, 0xffe08a, 0xb06aff], rar: 'lendaria', unlock: 1 },
  { id: 'p_robopirata', name: 'Corsário', anime: 'robopirata', main: 0x9a9aa8, joints: 0x4a4a58, pat: 'solido', cols: [0x9a9aa8, 0xd8d8e2, 0x8a7ac0], rar: 'epica', unlock: 1 },
  { id: 'p_abissal', name: 'Abissal', anime: 'abissal', main: 0x7a6ad0, joints: 0x2f2a6a, pat: 'solido', cols: [0x7a6ad0, 0xb8b0f0, 0x6fe8ff], rar: 'lendaria', unlock: 1 },
  { id: 'p_cosmico', name: 'Cósmico', anime: 'cosmico', main: 0x2a2a6a, joints: 0x16163a, pat: 'solido', cols: [0x2a2a6a, 0xb08ae8, 0x5fd2ff], rar: 'lendaria', unlock: 1 },
  { id: 'p_toxico', name: 'Tóxico', anime: 'toxico', zoom: 2.3, main: 0x6a4a30, joints: 0x2f2218, pat: 'solido', cols: [0x6a4a30, 0xe0b030, 0xb070ff], rar: 'epica', unlock: 1 },
  { id: 'p_agua', name: 'Água-viva', anime: 'agua', main: 0x8a90c0, joints: 0x3f4470, pat: 'solido', cols: [0x8a90c0, 0xe8ecff, 0x5a7ae0], rar: 'epica', unlock: 1 },
  { id: 'p_kiba', name: 'Kiba', anime: 'kiba', main: 0xe8e2da, joints: 0x5a5550, pat: 'solido', cols: [0xe8e2da, 0x3fa89a, 0xffc04a], rar: 'rara', unlock: 1 },
  // --- Sexta leva: Linha da Casa, personagens originais esculpidos por ferramentas/esculpe.mjs (casa.js).
  // tinta: [chapa, macacão, viva, metal escuro, metal claro, luz, visor, couro]
  { id: 'c_vulto', name: 'Vulto', casa: 'vulto', tinta: [0x23243a, 0x12131c, 0x5b2fd6, 0x181a22, 0x8d93a6, 0xb45cff, 0x120a22, 0x2e2348], tinta2: 0x3a3566, estampa: 'liso', main: 0x23243a, joints: 0x12131c, pat: 'hexagonos', cols: [0x23243a, 0x5b2fd6, 0xb45cff], rar: 'lendaria', unlock: 1 },
  { id: 'c_cinzas', name: 'Cinzas', casa: 'vulto', tinta: [0xe9e4da, 0x2a2b30, 0xb3202c, 0x2b2d33, 0xc9ccd2, 0xff3b30, 0x1a0b0b, 0x7d161f], tinta2: 0xbdb4a4, estampa: 'camuflado', main: 0xe9e4da, joints: 0x2a2b30, pat: 'respingos', cols: [0xe9e4da, 0xb3202c, 0xff3b30], rar: 'epica', unlock: 1 },
  { id: 'c_itaipu', name: 'Itaipu', casa: 'tita', tinta: [0xeef1f4, 0x23303c, 0x1f7fe0, 0x3a4652, 0xd9b25a, 0x52e0ff, 0x0b1c2c, 0x3b4650], tinta2: 0x9fb8cc, estampa: 'liso', main: 0xeef1f4, joints: 0x23303c, pat: 'chapas', cols: [0xeef1f4, 0x1f7fe0, 0x52e0ff], fosco: 0.28, rar: 'lendaria', unlock: 1 },
  { id: 'c_serrabruta', name: 'Serra Bruta', casa: 'tita', tinta: [0xf2b21c, 0x2a2a2c, 0x26282c, 0x3a3c40, 0xb9bcc0, 0xff7a1f, 0x201005, 0x3a2f22], tinta2: 0x222326, estampa: 'perigo', main: 0xf2b21c, joints: 0x2a2a2c, pat: 'faixas', cols: [0xf2b21c, 0x26282c, 0xff7a1f], fosco: 0.5, rar: 'epica', unlock: 1 },
  { id: 'c_carcara', name: 'Carcará', casa: 'falcao', tinta: [0x174a52, 0x15191d, 0xff7a1f, 0x23292e, 0xe0b75c, 0xffc24a, 0x2a1204, 0x4a3422], tinta2: 0x0c2a30, estampa: 'degrade', main: 0x174a52, joints: 0x15191d, pat: 'faixas', cols: [0x174a52, 0xff7a1f, 0xffc24a], rar: 'lendaria', unlock: 1 },
  { id: 'c_harpia', name: 'Harpia', casa: 'falcao', tinta: [0xf1f2f4, 0x2c3038, 0xe02b3c, 0x3a3f48, 0xaeb6c0, 0xff4a5a, 0x15181e, 0x4b5058], tinta2: 0x8f99a6, estampa: 'degrade', main: 0xf1f2f4, joints: 0x2c3038, pat: 'listras', cols: [0xf1f2f4, 0xe02b3c, 0xff4a5a], rar: 'epica', unlock: 1 },
  { id: 'c_oncaaco', name: 'Onça de Aço', casa: 'onca', tinta: [0xf0a32a, 0x1d1a18, 0x2a1c12, 0x26221f, 0xf3ead2, 0x5dff8a, 0x0a1c10, 0x3c2a1c], tinta2: 0x1a120d, estampa: 'onca', main: 0xf0a32a, joints: 0x1d1a18, pat: 'onca', cols: [0xf0a32a, 0x1a120d, 0x5a2f16], rar: 'lendaria', unlock: 1 },
  { id: 'c_jaguarnoite', name: 'Jaguar da Noite', casa: 'onca', tinta: [0x2a2f45, 0x0f1118, 0x2f8cff, 0x171a24, 0xbcd0ea, 0x4ad8ff, 0x04121e, 0x1c2438], tinta2: 0x0a0c14, estampa: 'onca', main: 0x2a2f45, joints: 0x0f1118, pat: 'onca', cols: [0x2a2f45, 0x0a0c14, 0x2f8cff], rar: 'epica', unlock: 1 },
  { id: 'c_iara2', name: 'Iara Abissal', casa: 'iara', tinta: [0x0f8f8c, 0x0d2a36, 0xff8a5c, 0x1d3b46, 0xf0cd7a, 0x7dfff0, 0x0b3f58, 0x27525c], tinta2: 0x5fe8d0, estampa: 'escama', main: 0x0f8f8c, joints: 0x0d2a36, pat: 'escamas', cols: [0x0f8f8c, 0xff8a5c, 0x7dfff0], fosco: 0.24, metal: 0.55, rar: 'lendaria', unlock: 1 },
  { id: 'c_vitoriaregia', name: 'Vitória-Régia', casa: 'iara', tinta: [0xf6d7e4, 0x2b4a3a, 0xe8468f, 0x355a48, 0xf2dd9a, 0xffa6d8, 0x5a1040, 0x3f7a55], tinta2: 0xf08fb8, estampa: 'degrade', main: 0xf6d7e4, joints: 0x2b4a3a, pat: 'respingos', cols: [0xf6d7e4, 0xe8468f, 0xffa6d8], fosco: 0.3, rar: 'epica', unlock: 1 },
  { id: 'c_carranca', name: 'Carranca', casa: 'carranca', tinta: [0xc4201f, 0x1a1413, 0x16110f, 0x2a2220, 0xf0d79a, 0xffb52e, 0x1a0a02, 0x5a1512], tinta2: 0x6e0d10, estampa: 'laca', main: 0xc4201f, joints: 0x1a1413, pat: 'cordel', cols: [0xc4201f, 0x16110f, 0xffb52e], fosco: 0.2, rar: 'lendaria', unlock: 1 },
  { id: 'c_carrancajade', name: 'Carranca de Jade', casa: 'carranca', tinta: [0x1f8a62, 0x14201c, 0xf3efe0, 0x22302b, 0xe6c25a, 0xc8ff5a, 0x08160c, 0xd8cfb4], tinta2: 0x0f4f3a, estampa: 'laca', main: 0x1f8a62, joints: 0x14201c, pat: 'ondas', cols: [0x1f8a62, 0xf3efe0, 0xc8ff5a], fosco: 0.22, rar: 'epica', unlock: 1 },
  { id: 'c_sertao', name: 'Sertão 2099', casa: 'sertao', tinta: [0x9a5a2c, 0x2a221d, 0xd23a22, 0x2c2622, 0xf0c050, 0x35f0d8, 0x06262a, 0x5a3218], tinta2: 0x5f3216, estampa: 'laca', main: 0x9a5a2c, joints: 0x2a221d, pat: 'cordel', cols: [0x9a5a2c, 0xd23a22, 0xf0c050], fosco: 0.46, metal: 0.12, rar: 'lendaria', unlock: 1 },
  { id: 'c_luar', name: 'Luar do Sertão', casa: 'sertao', tinta: [0x20263a, 0x12141d, 0x3f6bff, 0x1b1f2c, 0xc8d2e6, 0xff4fa0, 0x240618, 0x2c3350], tinta2: 0x10131f, estampa: 'laca', main: 0x20263a, joints: 0x12141d, pat: 'cordel', cols: [0x20263a, 0x3f6bff, 0xc8d2e6], fosco: 0.3, metal: 0.45, rar: 'epica', unlock: 1 },
  { id: 'c_anhanga', name: 'Anhangá', casa: 'anhanga', tinta: [0xeadfc6, 0x1a201c, 0x1d5a45, 0x23291f, 0xb58a55, 0x6dffb0, 0x04140c, 0x4a3a2c], tinta2: 0xb09a72, estampa: 'camuflado', main: 0xeadfc6, joints: 0x1a201c, pat: 'cristal', cols: [0xeadfc6, 0x1d5a45, 0x6dffb0], fosco: 0.55, metal: 0.05, luzF: 2.2, rar: 'lendaria', unlock: 1 },
  { id: 'c_anhangarubro', name: 'Anhangá Rubro', casa: 'anhanga', tinta: [0x26222a, 0x121014, 0x8a1226, 0x1b181d, 0x57505c, 0xff3340, 0x180206, 0x3a1018], tinta2: 0x4a1420, estampa: 'camuflado', main: 0x26222a, joints: 0x121014, pat: 'lava', cols: [0x26222a, 0x8a1226, 0xff3340], fosco: 0.4, metal: 0.4, luzF: 2.2, rar: 'epica', unlock: 1 },
  { id: 'c_boiuna', name: 'Boiúna', casa: 'boiuna', tinta: [0x15403a, 0x101816, 0xd8a42e, 0x1a2422, 0xf2e6c4, 0xffc62e, 0x141004, 0x2c4038], tinta2: 0x3fae7c, estampa: 'escama', main: 0x15403a, joints: 0x101816, pat: 'escamas', cols: [0x15403a, 0xd8a42e, 0xffc62e], fosco: 0.24, metal: 0.55, rar: 'lendaria', unlock: 1 },
  { id: 'c_coral', name: 'Cobra-Coral', casa: 'boiuna', tinta: [0x17161a, 0x101012, 0xe2261f, 0x201f24, 0xf4eee0, 0xff5a2a, 0x180603, 0xe8dcc0], tinta2: 0xe2261f, estampa: 'aneis', main: 0x17161a, joints: 0x101012, pat: 'listras', cols: [0xe2261f, 0x17161a, 0xf4eee0], fosco: 0.2, metal: 0.4, rar: 'epica', unlock: 1 },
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
