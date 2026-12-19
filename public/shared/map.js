// Mapas, física e constantes compartilhados entre servidor (Node) e cliente (navegador).
// Regras deste arquivo: sem imports, só "export const" / "export function" (é embutido no .exe).
// O mapa ativo fica em WORLD (objeto mutável): use setMap(id) nos dois lados.

export const GRAVITY = 24;
export const PLAYER_R = 0.35;
export const STEP = 0.55;              // altura máxima de degrau que sobe andando
// Posturas: 0 em pé, 1 agachado, 2 deitado
export const POSTURES = [
  { name: 'em pé', h: 1.8, eye: 1.6 },
  { name: 'agachado', h: 1.25, eye: 1.05 },
  { name: 'deitado', h: 0.62, eye: 0.42 },
];
export const PLAYER_H = POSTURES[0].h;
export const EYE = POSTURES[0].eye;

// ---------- Rede
export const PROTO = 7;           // versão do protocolo; cliente e servidor precisam bater
export const INTERP_DELAY = 0.1;  // s: outros jogadores são desenhados 100 ms no passado
// s: quanto o servidor pode "voltar no tempo" para validar um tiro. Precisa cobrir INTERP_DELAY + ping:
// 0,35 s aceita ping de até ~250 ms (na LAN o ping costuma ser < 10 ms).
export const MAX_REWIND = 0.35;
export const MAX_SPEED = 11.5;    // m/s: velocidade horizontal máxima (deslizando)

export const PLAYER_COLORS = [0xe63946, 0x457b9d, 0x2a9d8f, 0xf4a261, 0x9b5de5, 0xf15bb5, 0x00bbf9, 0x8ac926];
export const TEAM_COLORS = [0xd9d9d9, 0x4f8fd6, 0xd8553a];   // 0 = sem time (FFA), 1 = Falcões, 2 = Lobos
export const TEAM_NAMES = ['', 'Falcões', 'Lobos'];

// ---------- Construtor de mapas. Caixa: [x0, y0, z0, x1, y1, z1, cor, material]
// Materiais: concreto | tijolo | metal | madeira | asfalto | terra
function builder() {
  const boxes = [];
  const add = (x0, y0, z0, x1, y1, z1, c, mat = 'concreto', flag) =>
    boxes.push([Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), c, mat, flag]);
  const stairs = (edge, out, center, width, top, axis, col, mat = 'metal') => {
    const n = Math.round(top / 0.5);
    for (let i = 0; i < n; i++) {
      const h = top - i * 0.5, a0 = edge + out * i, a1 = edge + out * (i + 1);
      if (axis === 'z') add(center - width / 2, 0, a0, center + width / 2, h, a1, col, mat);
      else add(a0, 0, center - width / 2, a1, h, center + width / 2, col, mat);
    }
  };
  return { boxes, add, stairs };
}

// ---------- Feira do Caju: mercado a céu aberto num mirante à beira-mar, espelhado em x (oeste = Falcões, leste = Lobos).
// Três rotas: rua da Torre (norte, com varanda), Mercado (centro, com laje e átrio) e orla do Caju (sul, com cais elevado).
// Marcos: torre do relógio ao norte, mercado com coreto no centro, caju gigante ao sul.
// Caixa extra: [9] = acabamento visual (cenario.js); "detail" = enfeite sem colisão.
function buildArena() {
  const { boxes, add } = builder();
  const detail = [];
  const bx = (x0, y0, z0, x1, y1, z1, c, mat = 'concreto', est, flag) => { add(x0, y0, z0, x1, y1, z1, c, mat, flag); boxes[boxes.length - 1][9] = est; };
  // repete nos dois lados do mapa; s = -1 (oeste) ou 1 (leste)
  const lados = fn => { fn(-1); fn(1); };
  // escada: degraus de "sobe" metros; dir = [dx, dz] de descida, a partir da borda de cima
  const escada = (x, z, dir, larg, y0, y1, c, est = 'pedra', sobe = 0.345, piso = 0.5) => {
    const n = Math.round((y1 - y0) / sobe), h = (y1 - y0) / n;
    for (let i = 1; i < n; i++) {
      const a = (i - 1) * piso, b = i * piso, top = y1 - i * h;
      if (dir[0]) bx(x + dir[0] * a, y0, z - larg / 2, x + dir[0] * b, top, z + larg / 2, c, 'concreto', est);
      else bx(x - larg / 2, y0, z + dir[1] * a, x + larg / 2, top, z + dir[1] * b, c, 'concreto', est);
    }
  };
  const casa = (x0, z0, x1, z1, h, c, o = {}) => {
    bx(x0, 0, z0, x1, h, z1, c, 'tijolo', 'reboco');
    detail.push({ t: 'casa', x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), h, c, ...o });
  };
  const barraca = (x, z, aoLongoX, toldo, carga, y = 0) => {
    const [w, d] = aoLongoX ? [2.9, 1.1] : [1.1, 2.9], [tw, td] = aoLongoX ? [3.5, 2.3] : [2.3, 3.5];
    bx(x - w / 2, y, z - d / 2, x + w / 2, y + 1.12, z + d / 2, 0xc79a66, 'madeira', 'madeira');
    bx(x - tw / 2, y + 2.4, z - td / 2, x + tw / 2, y + 2.52, z + td / 2, 0xffffff, 'madeira', 'liso', 'oculta');
    detail.push({ t: 'barraca', x, y, z, aoLongoX, toldo, carga });
  };
  const caixote = (x, z, s = 1.1, h = 1.1, y = 0, carga = '') => {
    bx(x - s / 2, y, z - s / 2, x + s / 2, y + h, z + s / 2, 0xbd8f5c, 'madeira', 'ripas');
    if (carga) detail.push({ t: 'frutas', x, y: y + h, z, w: s - 0.2, d: s - 0.2, carga });
  };
  const canteiro = (x, z, s = 2, arvore = true) => {
    bx(x - s / 2, 0, z - s / 2, x + s / 2, 0.62, z + s / 2, 0xd9cdb6, 'concreto', 'pedra');
    detail.push({ t: 'canteiro', x, z, s, arvore });
    if (arvore) bx(x - 0.2, 0.62, z - 0.2, x + 0.2, 3.0, z + 0.2, 0x8a6446, 'madeira', 'liso', 'oculta');
  };
  const barril = (x, z, c) => { bx(x - 0.42, 0, z - 0.42, x + 0.42, 1.15, z + 0.42, c, 'metal', 'liso', 'oculta'); detail.push({ t: 'barril', x, y: 0, z, c }); };

  // --- limites: casario a oeste/leste/norte; ao sul, mureta e vista para o mar ("ar" barra o corpo, mas não deixa marca de tiro)
  const V = 0xffffff;
  bx(-41, 0, -41, 41, 9, -40, V, 'tijolo', 'liso', 'oculta');
  lados(s => bx(s * 40, 0, -40, s * 41, 9, 40, V, 'tijolo', 'liso', 'oculta'));
  bx(-41, 0, 39.6, 41, 2.2, 40.2, 0xe9dfca, 'concreto', 'reboco');
  bx(-41, 2.2, 39.8, 41, 12, 41, V, 'ar', 'liso', 'oculta');
  detail.push({ t: 'casario' }, { t: 'mar' });

  // paredes em tons suaves: oeste puxa para o verde e o creme, leste para o ocre e o rosado
  const PAL = { '-1': [0xb4c6a6, 0xeadbb9, 0xa9c4c6, 0xe3cfa4], 1: [0xdfb88e, 0xdabab2, 0xe9cf95, 0xc9b3c4] };
  lados(s => {
    const P = PAL[s];
    // --- fileira que separa a base do resto: saídas ao norte, no meio e ao sul
    casa(s * 29, -40, s * 22, -32, 6.4, P[1], { frente: s < 0 ? 'l' : 'o' });
    casa(s * 29, -26, s * 22, -14.5, 7.2, P[0], { frente: 'lo' });
    casa(s * 28.4, -14.5, s * 22.6, -4.6, 4.8, P[2], { frente: 'lo', toldo: true });
    casa(s * 28.4, 4.6, s * 22.6, 13, 5.4, P[3], { frente: 'lo', toldo: true });
    casa(s * 29, 13, s * 22, 22, 7.0, P[1], { frente: 'lo' });

    // --- base
    caixote(s * 31.2, -15, 1.2, 1.2, 0, 'caju'); caixote(s * 31.2, -13.7, 1.0, 1.0);
    caixote(s * 33, 16, 1.2, 1.2, 0, 'limao'); barril(s * 30.2, 6.2, 0x6f9c94);
    canteiro(s * 34, 0, 2.2);
    barraca(s * 32.2, -24.4, false, 1, 'manga'); barraca(s * 33, 25.5, true, 2, 'abacaxi');

    // --- rua da Torre (norte): varanda sobre a calçada, com escada nas pontas
    bx(s * 18, 2.9, -40, 0, 3.15, -36.6, 0xc9a273, 'madeira', 'madeira');
    for (const x of [17.8, 12, 6.2]) { bx(s * x - 0.16, 0, -36.95, s * x + 0.16, 2.9, -36.63, 0x7e8f8a, 'metal', 'liso'); }
    bx(s * 17.6, 3.15, -36.75, s * 3.4, 4.05, -36.6, 0x7e8f8a, 'metal', 'grade');
    escada(s * 18, -38.3, [s, 0], 3.2, 0, 3.15, 0xd5c7ab, 'pedra', 0.45, 0.44);
    barraca(s * 9.5, -29.5, false, 0, 'laranja'); barraca(s * 15.6, -33, true, 3, 'peixe');
    caixote(s * 18.4, -26.2, 1.3, 1.3, 0, 'coco'); caixote(s * 5.2, -34.6, 1.1, 1.1); barril(s * 16.6, -24.1, 0xc7a04a);

    // --- prédio do meio (norte): dois volumes com beco coberto e laje por cima, ligada ao mercado por uma passarela
    bx(s * 18, 0, -23, s * 14.2, 3.1, -14.6, P[2], 'tijolo', 'reboco'); bx(s * 11.4, 0, -23, s * 6, 3.1, -14.6, P[2], 'tijolo', 'reboco');
    detail.push({ t: 'vitrine', x0: s < 0 ? -11.4 : 6, x1: s < 0 ? -6 : 11.4, z: -23, lado: -1 }, { t: 'vitrine', x0: s < 0 ? -11.4 : 6, x1: s < 0 ? -6 : 11.4, z: -14.6, lado: 1 },
                { t: 'janelinha', x: s * 16.1, z: -23, lado: -1 }, { t: 'janelinha', x: s * 16.1, z: -14.6, lado: 1 });
    bx(s * 18.2, 3.1, -23.2, s * 5.8, 3.45, -14.4, 0xd8c8a8, 'concreto', 'pedra');
    bx(s * 18.2, 3.45, -23.2, s * 5.8, 4.4, -23.0, 0xe6d8bc, 'concreto', 'reboco');
    bx(s * 18.2, 3.45, -23.0, s * 18.0, 4.4, -14.4, 0xe6d8bc, 'concreto', 'reboco');
    bx(s * 18.0, 3.45, -14.6, s * 10.4, 4.4, -14.4, 0xe6d8bc, 'concreto', 'reboco');
    caixote(s * 14.5, -20.5, 1.3, 1.25, 3.45); bx(s * 9, 3.45, -21.4, s * 7, 5.2, -19.6, 0x8fb0b4, 'metal', 'liso', 'oculta');
    detail.push({ t: 'caixaagua', x: s * 8, y: 3.45, z: -20.5, r: 0.95, h: 1.75 });
    bx(s * 10.2, 3.2, -14.4, s * 8.2, 3.45, -9.4, 0xc9a273, 'madeira', 'madeira');

    // --- Mercado (centro): térreo aberto, painel de azulejo tapando o eixo, laje com átrio
    bx(s * 10, 0, -4.7, s * 9.5, 3.1, 4.7, 0xf1f4f4, 'concreto', 'azulejo');
    for (const [x, z] of [[9.6, -8.6], [9.6, 8.6], [4.2, -8.6], [4.2, 8.6]]) bx(s * x - 0.35, 0, z - 0.35, s * x + 0.35, 3.1, z + 0.35, 0xf0e4ca, 'concreto', 'reboco');
    bx(s * 10.4, 3.1, -9.4, s * 3.2, 3.45, 9.4, 0xe2cfa8, 'concreto', 'pedra');
    bx(s * 10.4, 3.45, -9.2, s * 10.2, 4.4, 9.4, 0x7e8f8a, 'metal', 'grade');
    bx(s * 8.2, 3.45, -9.4, s * 3.6, 4.4, -9.2, 0x7e8f8a, 'metal', 'grade');
    bx(s * 10.4, 3.45, 9.2, s * 2.2, 4.4, 9.4, 0x7e8f8a, 'metal', 'grade');
    escada(s * 3.6, -10.6, [s, 0], 2.1, 0, 3.45, 0xd5c7ab);
    barraca(s * 6.4, -3.6, false, 2, 'manga'); barraca(s * 6.4, 4.2, false, 0, 'abacaxi');
    caixote(s * 7.4, -0.2, 1.0, 1.0, 3.45, 'limao'); caixote(s * 5.4, 6.6, 1.2, 1.2, 3.45);

    // --- praças ao lado do mercado
    detail.push({ t: 'perua', x: s * 16.2, z: 6.2, c: s < 0 ? 0xe9c65a : 0x8fbfae });
    bx(s * 16.2 - 1.0, 0, 3.9, s * 16.2 + 1.0, 2.05, 8.5, 0xffffff, 'metal', 'liso', 'oculta');
    canteiro(s * 16.4, -6.4, 2.4); caixote(s * 13, -0.6, 1.2, 1.2, 0, 'laranja'); caixote(s * 13, 0.7, 1.0, 1.0); caixote(s * 13.1, -0.5, 0.9, 0.85, 1.2);
    barril(s * 20.8, -10.6, 0x6f9c94); caixote(s * 20.9, 9.6, 1.2, 1.2, 0, 'coco');

    // --- barracões do sul
    casa(s * 18, 12.6, s * 8.2, 18, 4.4, P[0], { frente: 'ns', toldo: true });

    // --- orla do Caju: feira no calçadão e cais elevado com três subidas
    barraca(s * 8.6, 22.3, true, 1, 'caju'); barraca(s * 13.6, 26, false, 3, 'laranja'); barraca(s * 19, 21.4, false, 0, 'peixe');
    caixote(s * 8, 28.6, 1.2, 1.2, 0, 'caju'); caixote(s * 18.2, 29.4, 1.3, 1.3); caixote(s * 19.4, 29.2, 1.0, 1.0, 0, 'limao'); barril(s * 10.6, 30.9, 0xc7a04a);
    bx(s * 27, 0, 32, 0, 1.2, 39.6, 0xd2c3a6, 'concreto', 'pedra');
    escada(s * 27, 35.8, [s, 0], 4, 0, 1.2, 0xd5c7ab, 'pedra', 0.4, 0.45);
    escada(s * 14, 32, [0, -1], 3.4, 0, 1.2, 0xd5c7ab, 'pedra', 0.4, 0.45);
    barraca(s * 8.4, 36.4, true, 2, 'coco', 1.2); caixote(s * 18.6, 35, 1.3, 1.25, 1.2, 'peixe'); caixote(s * 22.6, 37.6, 1.2, 1.2, 1.2);
    bx(s * 20.6, 1.2, 32, s * 16.2, 2.15, 32.2, 0x7e8f8a, 'metal', 'grade'); bx(s * 11.6, 1.2, 32, s * 5, 2.15, 32.2, 0x7e8f8a, 'metal', 'grade');
  });
  // patamar e subida sul da laje do mercado; frente e fundo do átrio
  bx(-3.6, 3.1, -11.65, 3.6, 3.45, -9.4, 0xe2cfa8, 'concreto', 'pedra');
  bx(-3.6, 3.45, -11.65, 3.6, 4.4, -11.45, 0x7e8f8a, 'metal', 'grade');
  bx(-3.2, 3.1, -9.4, 3.2, 3.45, -3, 0xe2cfa8, 'concreto', 'pedra'); bx(-3.2, 3.1, 3, 3.2, 3.45, 9.4, 0xe2cfa8, 'concreto', 'pedra');
  escada(0, 9.4, [0, 1], 4.4, 0, 3.45, 0xd5c7ab);
  for (const [x, z] of [[-3.4, -3.2], [3.4, -3.2], [-3.4, 3.2], [3.4, 3.2]]) bx(x - 0.15, 3.45, z - 0.15, x + 0.15, 6.4, z + 0.15, 0xf0e4ca, 'metal', 'liso');
  detail.push({ t: 'coreto', x: 0, y: 6.4, z: 0, r: 5.6 });
  // torre do relógio e caju gigante: tapam o eixo das rotas norte e sul
  bx(-2.6, 0, -32.4, 2.6, 11, -25.6, 0xf0e2c2, 'tijolo', 'reboco', 'oculta');
  detail.push({ t: 'torre', x: 0, z: -29, w: 5.2, d: 6.8, h: 11 });
  bx(-2.4, 0, 21.6, 2.4, 2.4, 28.4, 0xf1f4f4, 'concreto', 'azulejo');
  bx(-1.1, 2.4, 23.9, 1.1, 8.2, 26.1, 0xffffff, 'madeira', 'liso', 'oculta');
  detail.push({ t: 'caju', x: 0, y: 2.4, z: 25 });
  // quiosque no cais e fonte na pracinha da torre
  bx(-2.2, 1.2, 33.6, 2.2, 4.1, 36.4, 0xe9cf95, 'madeira', 'ripas'); detail.push({ t: 'quiosque', x: 0, y: 4.1, z: 35, w: 5.6, d: 4 });
  bx(-1.5, 0, -20.4, 1.5, 0.85, -17.4, 0xe9dfca, 'concreto', 'pedra'); detail.push({ t: 'fonte', x: 0, z: -18.9, r: 1.35 });

  // --- enfeites sem colisão: bandeirinhas, postes e vasos
  for (const [a, b] of [[[-22, 5.2, -24], [-6, 4.4, -23]], [[22, 5.2, -24], [6, 4.4, -23]], [[-22, 5, -29], [-2.6, 6.4, -29]], [[22, 5, -29], [2.6, 6.4, -29]],
                        [[-22, 5, 2], [-10.4, 5, -2]], [[22, 5, 2], [10.4, 5, -2]], [[-22, 5.6, 20], [-2, 6.4, 25]], [[22, 5.6, 20], [2, 6.4, 25]], [[-10, 5.2, 9], [-9, 4.4, 12.8]], [[10, 5.2, 9], [9, 4.4, 12.8]]])
    detail.push({ t: 'bandeirinhas', a, b });
  lados(s => { for (const [x, z] of [[20.6, -25], [12, -12.6], [20.4, 1], [20.6, 19.2], [6.2, 30.6], [30, 29.4], [30, -31]]) detail.push({ t: 'poste', x: s * x, z }); });

  const spawns = [], wp = [], par = (l, ...p) => { for (const q of p) l.push([-q[0], ...q.slice(1)], [...q]); };
  par(spawns, [36.5, -30], [36.5, -19], [37, -7], [37, 8], [36.5, 19], [36.5, 27.5], [12.8, -26], [20, -12.6], [14.6, 20], [24, 1.2, 35]);
  spawns.push([0, -22], [0, -38.5], [0, 1.2, 38]);
  par(wp, [36.5, -30], [36.5, -20], [36, -8], [36, 8], [36.5, 20], [36.5, 30], [31.5, -29], [31, -9], [31, 2.6], [31.5, 10], [31, 20], [31.5, 28], [33, -33],
    // rua da Torre
    [25.5, -29], [20.5, -29], [20.3, -33.5], [13, -27], [12.6, -31], [12, -34.9], [7, -25.2], [4.6, -30.5], [4.6, -26], [7, -33.4],
    [21.4, -38.3], [17.4, 3.15, -38.3], [9, 3.15, -38.2],
    // becos e laje do meio
    [20.2, -23], [20.2, -15], [12.8, -24], [12.8, -18.6], [12.8, -13], [4, -22.6], [4, -15.4], [16.5, 3.45, -17], [12, 3.45, -17], [9.3, 3.45, -16.5], [9.3, 3.45, -11.8], [12, 3.45, -21.4],
    // mercado
    [25.5, 0], [20.3, 0], [20.3, -6], [20.4, 6], [13.4, -10.8], [14, -3.2], [13.2, 3.2], [13.2, 10.6], [11.8, -7], [11.8, 7], [7.7, -6.6], [7.6, 7.2], [4.2, 0], [3.4, -6], [3.4, 6], [6.6, 0.3],
    [9.2, -10.6], [6, 1.9, -10.6], [2.6, 3.45, -10.5], [2, 3.45, -7], [5.6, 3.45, -6.2], [9.2, 3.45, -8], [8.8, 3.45, 2.6], [8, 3.45, 7.8], [5, 3.45, 3.2], [2.6, 3.45, 6.6],
    // sul
    [20.2, 11.6], [20.2, 16.6], [5.6, 12], [5.4, 17], [4.6, 20.4], [25.5, 25], [21, 25], [16.6, 24], [16.2, 19.8], [11, 20], [11, 24.8], [6, 25], [5.4, 30.4], [14, 29.8], [22, 29.4],
    [14, 1.2, 33.8], [20.6, 1.2, 34.6], [20.4, 1.2, 37.4], [25.6, 1.2, 35.8], [30.6, 35.8], [11.4, 1.2, 34.2], [5, 1.2, 34], [4.8, 1.2, 38], [12, 1.2, 38.2]);
  wp.push([0, -38.3 + 0.8], [0, 3.15, -38.2], [0, -34.2], [0, -23.6], [0, -15.6], [0, -13], [0, -6], [0, 0], [0, 6], [0, 8], [0, 15.4], [0, 19.2], [0, 1.8, 12.2], [0, 3.45, 8], [0, 3.45, -10.5], [0, 30.4], [0, 1.2, 38]);
  return {
    id: 'arena', name: 'Feira do Caju', half: 40, ground: 'asfalto', piso: 'feira', sky: 'tarde', boxes, detail, spawns,
    teamSpawns: [null, [[-36.5, -30], [-36.5, -19], [-37, -7], [-37, 8], [-36.5, 19], [-36.5, 27.5]],
                       [[36.5, -30], [36.5, -19], [37, -7], [37, 8], [36.5, 19], [36.5, 27.5]]],
    flags: [{ name: 'A', x: -16.5, y: 0, z: -29.4 }, { name: 'B', x: 0, y: 0, z: 0 }, { name: 'C', x: 16.5, y: 0, z: 25.6 }],
    waypoints: wp,
  };
}

// ---------- Vila Industrial: três rotas (rua norte, pátio central, rua sul/docas), interiores com janelas,
// escritório de 2 andares, galpão com mezanino, contêineres empilhados (topo acessível escalando).
function buildVila() {
  const { boxes, add, stairs } = builder();
  const detail = [];
  const T = 0.4;   // espessura de parede
  // parede ao longo de x (z fixo) com vãos [a0, a1, y0, y1]
  const wallX = (xa, xb, za, zb, y0, y1, holes, col, mat) => {
    let cur = xa;
    for (const [a, b, h0, h1] of [...holes].sort((p, q) => p[0] - q[0])) {
      if (a > cur) add(cur, y0, za, a, y1, zb, col, mat);
      if (h0 > y0) add(a, y0, za, b, h0, zb, col, mat);
      if (h1 < y1) add(a, h1, za, b, y1, zb, col, mat);
      cur = b;
    }
    if (cur < xb) add(cur, y0, za, xb, y1, zb, col, mat);
  };
  const wallZ = (za, zb, xa, xb, y0, y1, holes, col, mat) => {
    let cur = za;
    for (const [a, b, h0, h1] of [...holes].sort((p, q) => p[0] - q[0])) {
      if (a > cur) add(xa, y0, cur, xb, y1, a, col, mat);
      if (h0 > y0) add(xa, y0, a, xb, h0, b, col, mat);
      if (h1 < y1) add(xa, h1, a, xb, y1, b, col, mat);
      cur = b;
    }
    if (cur < zb) add(xa, y0, cur, xb, y1, zb, col, mat);
  };
  const D = (a, b) => [a, b, 0, 2.4];          // porta
  const J = (a, b, y0 = 1.0, y1 = 2.1) => [a, b, y0, y1];   // janela
  // prédio de 1 pavimento: holes = { s, n, w, e } (coordenadas absolutas no eixo da parede)
  const building = (x0, z0, x1, z1, h, col, mat, holes = {}, roof = true) => {
    wallX(x0, x1, z0, z0 + T, 0, h, holes.s || [], col, mat);
    wallX(x0, x1, z1 - T, z1, 0, h, holes.n || [], col, mat);
    wallZ(z0 + T, z1 - T, x0, x0 + T, 0, h, holes.w || [], col, mat);
    wallZ(z0 + T, z1 - T, x1 - T, x1, 0, h, holes.e || [], col, mat);
    if (roof) add(x0 - 0.2, h, z0 - 0.2, x1 + 0.2, h + 0.3, z1 + 0.2, 0x5d5a55, 'concreto');
  };
  const CC = [0x8c3b2e, 0x2f5d8a, 0x3f6b3a, 0xb5702a, 0x6f7377];
  const container = (x, z, alongX, y0, c) => {
    const [w, d] = alongX ? [6, 2.4] : [2.4, 6];
    add(x - w / 2, y0, z - d / 2, x + w / 2, y0 + 2.6, z + d / 2, CC[c % CC.length], 'metal');
  };
  const crate = (x, z, s = 1.4, h = 1.4, y0 = 0) => add(x - s / 2, y0, z - s / 2, x + s / 2, y0 + h, z + s / 2, 0x8a6a45, 'madeira');
  const barrel = (x, z, c = 0x3f5a3a) => { add(x - 0.45, 0, z - 0.45, x + 0.45, 1.2, z + 0.45, c, 'metal', 'oculta'); detail.push({ t: 'barril', x, y: 0, z, c }); };
  const car = (x, z, alongX, c) => {
    const [L, W] = alongX ? [4.4, 1.9] : [1.9, 4.4];
    add(x - L / 2, 0, z - W / 2, x + L / 2, 1.15, z + W / 2, c, 'metal');
    const [l2, w2] = alongX ? [2.3, 1.7] : [1.7, 2.3];
    add(x - l2 / 2, 1.15, z - w2 / 2, x + l2 / 2, 1.7, z + w2 / 2, c, 'metal');
  };
  const barrier = (x, z, alongX) => { const [L, W] = alongX ? [3, 0.6] : [0.6, 3]; add(x - L / 2, 0, z - W / 2, x + L / 2, 0.95, z + W / 2, 0xa7a49c, 'concreto'); };
  const dumpster = (x, z, alongX) => { const [L, W] = alongX ? [2.2, 1.3] : [1.3, 2.2]; add(x - L / 2, 0, z - W / 2, x + L / 2, 1.4, z + W / 2, 0x2f4a32, 'metal'); };

  // muro externo
  const H = 55;
  add(-H - 1, 0, -H - 1, H + 1, 4, -H, 0x8b8a84); add(-H - 1, 0, H, H + 1, 4, H + 1, 0x8b8a84);
  add(-H - 1, 0, -H, -H, 4, H, 0x8b8a84); add(H, 0, -H, H + 1, 4, H, 0x8b8a84);

  // --- Galpão (oeste): portões, janelas altas, prateleiras e mezanino
  const WX0 = -46, WX1 = -24, WZ0 = -14, WZ1 = 14, WH = 7;
  building(WX0, WZ0, WX1, WZ1, WH, 0x7d8a8c, 'metal', {
    e: [[-2, 2, 0, 4], D(9, 11)], n: [D(-36, -33), J(-44, -40, 4.2, 5.6), J(-30, -26, 4.2, 5.6)],
    s: [D(-30, -27), J(-45, -42, 3.8, 5.0), J(-38, -35, 4.2, 5.6)], w: [J(-6, -3, 4.2, 5.6)],
  });
  add(-42, 0, -8.5, -30, 3, -7.5, 0x6b5f4f, 'madeira'); add(-42, 0, 7.5, -30, 3, 8.5, 0x6b5f4f, 'madeira');   // prateleiras
  add(-46 + T, 2.7, -14 + T, -41, 3.0, 0, 0x73787a, 'metal');            // mezanino
  stairs(0, 1, -43.5, 2, 3.0, 'z', 0x6b7076);
  add(-41.2, 3.0, -13.6, -41, 4.0, -1, 0x55595c, 'metal');               // guarda-corpo
  crate(-33, -3); crate(-33, -1.6, 1.4, 1.4); crate(-31.6, -3, 1.4, 2.8); crate(-27, 4, 1.6, 1.2); crate(-38, 3.5, 1.2, 1.2);
  barrel(-26, -10); barrel(-27, -11, 0x7a3a2a); barrel(-44, 11);
  detail.push({ t: 'cano', a: [-46.5, 6.2, -14], b: [-46.5, 6.2, 14], r: 0.2 }, { t: 'cano', a: [-23.5, 5.5, -14], b: [-23.5, 5.5, -3], r: 0.12 });

  // --- Escritório (leste): 2 andares com escada interna
  const OX0 = 26, OX1 = 42, OZ0 = -10, OZ1 = 10, F1 = 3.5, F2 = 6.8, BR = 0x8a5a48;
  wallX(OX0, OX1, OZ0, OZ0 + T, 0, F1, [D(33, 35.5), J(28, 31), J(38, 40.5)], BR, 'tijolo');
  wallX(OX0, OX1, OZ1 - T, OZ1, 0, F1, [J(30, 33), J(37, 40)], BR, 'tijolo');
  wallZ(OZ0 + T, OZ1 - T, OX0, OX0 + T, 0, F1, [D(-6, -3.5), J(-1, 1), D(2, 4.5)], BR, 'tijolo');
  wallZ(OZ0 + T, OZ1 - T, OX1 - T, OX1, 0, F1, [D(-1, 1), J(4, 6)], BR, 'tijolo');
  add(OX0, F1 - 0.3, OZ0, OX1, F1, 6.5, 0x77736c);                        // laje (com vão da escada)
  add(OX0, F1 - 0.3, 6.5, 28, F1, 9.4, 0x77736c); add(35, F1 - 0.3, 6.5, OX1, F1, 9.4, 0x77736c);
  add(OX0, F1 - 0.3, 9.4, OX1, F1, OZ1, 0x77736c);
  stairs(35, -1, 7.95, 2.6, 3.5, 'x', 0x6b7076, 'concreto');
  wallX(OX0, OX1, OZ0, OZ0 + T, F1, F2, [J(27.5, 30.5, 4.5, 5.7), J(32, 34, 4.5, 5.7), J(37, 40, 4.5, 5.7)], BR, 'tijolo');
  wallX(OX0, OX1, OZ1 - T, OZ1, F1, F2, [J(29, 32, 4.5, 5.7), J(37, 40, 4.5, 5.7)], BR, 'tijolo');
  wallZ(OZ0 + T, OZ1 - T, OX0, OX0 + T, F1, F2, [J(-8, -5, 4.5, 5.7), J(-3, -0.5, 4.5, 5.7), J(1.5, 4, 4.5, 5.7)], BR, 'tijolo');
  wallZ(OZ0 + T, OZ1 - T, OX1 - T, OX1, F1, F2, [J(-6, -3, 4.5, 5.7), J(2, 5, 4.5, 5.7)], BR, 'tijolo');
  add(OX0 - 0.2, F2, OZ0 - 0.2, OX1 + 0.2, F2 + 0.3, OZ1 + 0.2, 0x5d5a55);
  add(30, 0, -3, 33, 0.9, -1.8, 0x5e4a36, 'madeira'); add(37, 0, 1, 40, 0.9, 2.2, 0x5e4a36, 'madeira');           // mesas
  add(30, F1, -6, 33, F1 + 0.9, -4.8, 0x5e4a36, 'madeira'); add(36, F1, -2, 39, F1 + 0.9, -0.8, 0x5e4a36, 'madeira');
  add(33, F1, 0.5, 33.3, F2 - 0.3, 6.5, 0x9c968c);                       // divisória do 2º andar

  // --- Pátio central: contêineres, um empilhado (topo alcançável pela caixa)
  container(-7, -4.8, true, 0, 0); container(7, 4.8, true, 0, 1);
  container(-0.8, -8, false, 0, 2);
  container(3.2, 8, false, 0, 2);
  crate(1.2, -4.4, 1.3, 1.3); crate(-12, 8, 1.5, 1.2); crate(12, -8, 1.5, 1.2); crate(-12.5, 6.4, 1.2, 1.2);
  barrel(9, -3); barrel(-9, 3, 0x2f4f6f); barrel(-14, -11);
  barrier(-14, 0, false); barrier(14, 0, false);

  // --- Fileira norte: casas e galpões com portas e janelas
  building(-40, 26, -30, 36, 3.6, 0x8a5a48, 'tijolo', { s: [D(-36, -34), J(-33, -31)], e: [D(30, 32)], n: [J(-38, -35)], w: [J(29, 32)] });
  building(-22, 28, -12, 38, 3.4, 0x9a968d, 'concreto', { s: [D(-18, -16), J(-14.5, -13)], w: [D(31, 33)], e: [J(31, 34)] });
  building(-4, 24, 6, 32, 3.8, 0x6f7b7e, 'metal', { s: [[-2, 4, 0, 3.2]], e: [J(27, 29)] });
  building(14, 28, 24, 38, 3.6, 0x8a5a48, 'tijolo', { s: [D(17, 19), J(20.5, 22.5)], e: [D(32, 34)], w: [J(31, 34)] });
  building(30, 24, 40, 34, 3.4, 0x9a968d, 'concreto', { s: [D(34, 36), J(31.5, 33)], w: [D(27, 29)], n: [J(33, 36)] });
  crate(0, 28, 1.4, 1.4); crate(2, 29.5, 1.2, 2.4); crate(-17, 34, 1.2, 1.2); crate(19, 33, 1.3, 1.3);
  // --- Rua norte (linha de visão longa)
  car(-30, 18.5, true, 0x5c6b73); car(6, 19.5, true, 0x7b2f2a); car(30, 17.5, true, 0xc9c3b4);
  barrier(-8, 16.5, true); barrier(16, 20.5, true); dumpster(-46, 21, true); dumpster(46, 15, true);

  // --- Docas (sul): plataforma de carga e contêineres em duas fileiras
  add(-36, 0, -36, 10, 1.0, -30, 0x9a968d);
  stairs(-36, -1, -33, 3, 1.0, 'x', 0x6b7076, 'concreto'); stairs(10, 1, -33, 3, 1.0, 'x', 0x6b7076, 'concreto');
  const row1 = [-46, -38, -26, -14, 2, 14, 30, 40], tall = [1, 0, 1, 0, 0, 1, 0, 1];
  row1.forEach((x, i) => { container(x, -44.8, true, 0, i); if (tall[i]) container(x, -44.8, true, 2.6, i + 2); });
  [-32, -20, 8, 22, 46].forEach((x, i) => container(x, -41.8, true, 0, i + 1));
  crate(-20, -33, 1.4, 1.4, 1.0); crate(-5, -33.5, 1.4, 1.4, 1.0); crate(-12, -31, 1.2, 1.2, 1.0);
  // --- Rua sul
  car(-20, -22, true, 0x34495e); car(18, -24, true, 0x6d6a5a); car(40, -19.5, false, 0x8c8a86);
  barrier(-40, -18.5, true); barrier(0, -26, true); barrier(30, -25, true); barrier(-6, -19, false);
  // --- Becos leste/oeste
  dumpster(49, -8, false); dumpster(49, 26, false); crate(51, 40, 1.5, 1.5); crate(51, -40, 1.5, 1.5); barrel(50, 4); barrel(51, 5.2, 0x7a3a2a);
  crate(-51, -6, 1.5, 1.5); crate(-50, 22, 1.4, 1.4); dumpster(-50, -36, false); barrel(-51, 38);
  // caixa d'água (pés com colisão)
  for (const [ox, oz] of [[1.5, 1.5], [-1.5, 1.5], [1.5, -1.5], [-1.5, -1.5]]) add(47 + ox - 0.15, 0, 47 + oz - 0.15, 47 + ox + 0.15, 8, 47 + oz + 0.15, 0x7d8a8f, 'metal', 'oculta');
  detail.push({ t: 'caixaagua', x: 47, z: 47 });
  for (const x of [-44, -22, 0, 22, 44]) { detail.push({ t: 'poste', x, z: 22.6 }); detail.push({ t: 'poste', x, z: -15.4 }); }
  for (let x = -50; x <= 50; x += 6) { detail.push({ t: 'listra', x, z: 18, w: 3, l: 0.25 }); detail.push({ t: 'listra', x, z: -22, w: 3, l: 0.25 }); }

  const spawns = [[-50, 0], [49, 0], [0, 46], [0, -50], [-20, 44], [20, 44], [25, -33], [-45, -25], [45, 25], [0, -20], [-4, 19.5], [-50, -45], [50, -45]];
  const wp = [];
  for (const x of [-48, -36, -24, -12, 0, 12, 24, 36, 48]) { wp.push([x, 18.5]); wp.push([x, -21]); }
  for (const z of [-45, -30, -15, 0, 15, 30, 45]) { wp.push([-50, z]); wp.push([49, z]); }
  for (const x of [-40, -25, -10, 5, 20, 35]) { wp.push([x, 46]); wp.push([x, -50]); }
  for (const x of [-44, -30, -15, 0, 15, 30, 44]) wp.push([x, -38]);
  wp.push([-30, 1, -35], [-15, 1, -35], [0, 1, -35], [7, 1, -33], [-38.6, 0, -33], [12.6, 0, -33]);
  wp.push([-12, 0], [12, 0], [0, -1.5], [-8, 9], [8, -9], [-13, -10], [13, 10], [-5, 1.5], [6, -1]);
  // galpão
  wp.push([-21, 0], [-27, 0], [-35, 0], [-35, -11], [-35, 11], [-28, -11], [-28, 11], [-43.5, 0, 7], [-43.5, 3, -2], [-43.5, 3, -10],
          [-34.5, 16], [-34.5, 12], [-28.5, -16], [-28.5, -12], [-22, 10], [-26.5, 10]);
  // escritório
  wp.push([23.5, -4.75], [28.5, -4.75], [23.5, 3.25], [28.5, 3.25], [33, -6], [38, -6], [38, 4], [27.4, 0, 8], [36.5, 3.5, 8], [38.5, 3.5, 0],
          [29, 3.5, -8.5], [38.5, 3.5, -6.5], [34.5, 3.5, -3], [34.5, 3.5, -8], [34.25, -12], [34.25, -7.5], [44, 0], [39.5, 0]);
  // casas (porta de fora / dentro)
  wp.push([-35, 24], [-35, 30], [-28, 31], [-32, 31], [-17, 26], [-17, 33], [-24, 32], [-20, 32], [1, 22], [2.5, 27], [18, 26], [17, 32],
          [26, 33], [22, 33], [35, 22], [35, 29], [28, 28], [32, 28]);
  return {
    id: 'vila', name: 'Vila Industrial', half: H, ground: 'asfalto', boxes, detail, spawns,
    teamSpawns: [null, [[-50, -30], [-50, 30], [-50, 0], [-44, 46], [-44, -50], [-50, 12]],
                       [[49, -30], [49, 30], [49, 0], [44, 46], [44, -50], [49, -14]]],
    flags: [{ name: 'A', x: -35, y: 0, z: 0 }, { name: 'B', x: 0, y: 0, z: 0 }, { name: 'C', x: 34, y: 0, z: -2 }],
    waypoints: wp,
  };
}

const MAP_BUILDERS = { vila: buildVila, arena: buildArena };
export const MAP_LIST = [{ id: 'vila', name: 'Vila Industrial' }, { id: 'arena', name: 'Feira do Caju' }];

// Mapa ativo (mutável). Os campos são trocados por setMap; sempre leia WORLD.x na hora de usar.
export const WORLD = { id: '', name: '', half: 40, ground: 'terra', sky: 'dia', boxes: [], spawns: [], teamSpawns: [],
                       flags: [], waypoints: [], cover: [], detail: [] };
export function setMap(id) {
  const m = (MAP_BUILDERS[id] || MAP_BUILDERS.arena)();
  Object.assign(WORLD, { detail: [] }, m);
  WORLD.cover = computeCover(m.boxes);
  return WORLD;
}

// Pontos de cobertura para os bots: ao lado de caixas baixas/médias, em lugares livres.
function computeCover(boxes) {
  const pts = [];
  for (const b of boxes) {
    const h = b[4] - b[1], w = b[3] - b[0], d = b[5] - b[2];
    if (h < 1.1 || h > 3.2 || w > 14 || d > 14 || b[1] > 0.1) continue;
    const cx = (b[0] + b[3]) / 2, cz = (b[2] + b[5]) / 2;
    for (const [x, z] of [[b[0] - 0.7, cz], [b[3] + 0.7, cz], [cx, b[2] - 0.7], [cx, b[5] + 0.7]])
      if (free(x, 0, z, 1.8) && Math.abs(x) < 60 && Math.abs(z) < 60) pts.push([x, z, h]);
  }
  return pts;
}

// ---------- Física (AABB)
function overlapH(x, y, z, h, b) {
  return x + PLAYER_R > b[0] && x - PLAYER_R < b[3] && y + h > b[1] && y < b[4] && z + PLAYER_R > b[2] && z - PLAYER_R < b[5];
}
export function free(x, y, z, h = PLAYER_H) {
  for (const b of WORLD.boxes) if (overlapH(x, y, z, h, b)) return false;
  return true;
}
// Move p {x,y,z} com velocidade v {x,y,z}; h = altura do corpo; retorna true se está no chão.
export function move(p, v, dt, h = PLAYER_H) {
  const boxes = WORLD.boxes;
  for (const ax of ['x', 'z']) {
    const d = v[ax] * dt;
    if (!d) continue;
    p[ax] += d;
    const i = ax === 'x' ? 0 : 2;
    for (const b of boxes) {
      if (!overlapH(p.x, p.y, p.z, h, b)) continue;
      const rise = b[4] - p.y;
      if (rise > 0 && rise <= STEP && free(p.x, b[4], p.z, h)) { p.y = b[4]; continue; }
      p[ax] = d > 0 ? b[i] - PLAYER_R - 1e-4 : b[i + 3] + PLAYER_R + 1e-4;
      v[ax] = 0;
    }
  }
  let ground = false;
  p.y += v.y * dt;
  for (const b of boxes) {
    if (!overlapH(p.x, p.y, p.z, h, b)) continue;
    if (v.y <= 0) { p.y = b[4]; ground = true; } else p.y = b[1] - h - 1e-4;
    v.y = 0;
  }
  if (p.y <= 0) { p.y = 0; if (v.y < 0) v.y = 0; ground = true; }
  return ground;
}
// Material do chão sob os pés (para som de passos)
export function groundMaterial(x, y, z) {
  for (const b of WORLD.boxes)
    if (Math.abs(b[4] - y) < 0.05 && x > b[0] - 0.1 && x < b[3] + 0.1 && z > b[2] - 0.1 && z < b[5] + 0.1) return b[7] || 'concreto';
  return WORLD.ground;
}
// Escalada (mantle): procura uma borda à frente com topo entre o degrau e a altura do peito.
// Retorna a altura do topo, ou null.
export function findMantle(p, dx, dz, h = PLAYER_H) {
  const L = Math.hypot(dx, dz);
  if (L < 1e-3) return null;
  const px = p.x + dx / L * 0.75, pz = p.z + dz / L * 0.75;
  let top = null;
  for (const b of WORLD.boxes) {
    if (px + 0.1 > b[0] && px - 0.1 < b[3] && pz + 0.1 > b[2] && pz - 0.1 < b[5]) {
      const rise = b[4] - p.y;
      if (rise > STEP && rise <= 1.65 && (top === null || b[4] > top)) top = b[4];
    }
  }
  if (top === null) return null;
  return free(px, top, pz, h) && free(p.x, top, p.z, h) ? { y: top, x: px, z: pz } : null;
}

// ---------- Raycast
export function rayBox(o, d, b) {
  let tmin = 0, tmax = 1e9;
  for (let a = 0; a < 3; a++) {
    if (Math.abs(d[a]) < 1e-9) { if (o[a] < b[a] || o[a] > b[a + 3]) return null; continue; }
    let t1 = (b[a] - o[a]) / d[a], t2 = (b[a + 3] - o[a]) / d[a];
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmax < tmin) return null;
  }
  return tmin;
}
// Distância até a parede/chão mais próximo (ou max).
export function rayWorld(o, d, max = 1e9) {
  let best = max;
  for (const b of WORLD.boxes) { const t = rayBox(o, d, b); if (t !== null && t < best) best = t; }
  if (d[1] < 0) { const t = -o[1] / d[1]; if (t < best) best = t; }
  return best;
}
// Como rayWorld, mas diz também o material e a normal da superfície atingida.
export function rayWorldHit(o, d, max = 1e9) {
  let best = max, hit = null;
  for (const b of WORLD.boxes) { const t = rayBox(o, d, b); if (t !== null && t < best) { best = t; hit = b; } }
  if (d[1] < 0) { const t = -o[1] / d[1]; if (t < best) { best = t; hit = null; return { t, mat: WORLD.ground, n: [0, 1, 0] }; } }
  if (!hit) return { t: best, mat: null, n: null };
  const p = [o[0] + d[0] * best, o[1] + d[1] * best, o[2] + d[2] * best];
  const dist = [Math.abs(p[0] - hit[0]), Math.abs(p[0] - hit[3]), Math.abs(p[1] - hit[1]),
                Math.abs(p[1] - hit[4]), Math.abs(p[2] - hit[2]), Math.abs(p[2] - hit[5])];
  const k = dist.indexOf(Math.min(...dist));
  const n = [[-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1]][k];
  return { t: best, mat: hit[7] || 'concreto', n };
}
// Caixas de acerto por parte do corpo, conforme a postura. part: head | torso | limb
export function playerBoxes(x, y, z, posture = 0, yaw = 0) {
  if (posture === 2) {   // deitado: corpo estendido na direção do olhar
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const at = (o, r, y0, y1) => [x + fx * o - r, y + y0, z + fz * o - r, x + fx * o + r, y + y1, z + fz * o + r];
    return [{ part: 'head', b: at(0.75, 0.2, 0.05, 0.45) }, { part: 'torso', b: at(0.15, 0.34, 0, 0.4) },
            { part: 'limb', b: at(-0.55, 0.3, 0, 0.3) }];
  }
  const s = posture === 1 ? 0.7 : 1;
  return [
    { part: 'head', b: [x - 0.21, y + 1.45 * s, z - 0.21, x + 0.21, y + 1.86 * s, z + 0.21] },
    { part: 'torso', b: [x - 0.36, y + 0.85 * s, z - 0.36, x + 0.36, y + 1.45 * s, z + 0.36] },
    { part: 'limb', b: [x - 0.3, y, z - 0.3, x + 0.3, y + 0.85 * s, z + 0.3] },
  ];
}
export function los(a, b) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const L = Math.hypot(d[0], d[1], d[2]) || 1e-6;
  const dir = [d[0] / L, d[1] / L, d[2] / L];
  return rayWorld(a, dir, L) >= L - 0.1;
}

// ---------- Granadas: ponto que quica nas caixas (mesma simulação no servidor e no cliente)
export function stepGrenade(g, dt) {
  const R = 0.08;
  g.vy -= GRAVITY * dt;
  for (const ax of ['x', 'y', 'z']) {
    const vk = 'v' + ax;
    const old = g[ax];
    g[ax] += g[vk] * dt;
    let hit = false;
    for (const b of WORLD.boxes)
      if (g.x > b[0] - R && g.x < b[3] + R && g.y > b[1] - R && g.y < b[4] + R && g.z > b[2] - R && g.z < b[5] + R) { hit = true; break; }
    if (ax === 'y' && g.y < R) hit = true;
    if (hit) {
      g[ax] = old;
      g[vk] = -g[vk] * 0.35;
      for (const o of ['vx', 'vy', 'vz']) if (o !== vk) g[o] *= 0.75;
      if (Math.abs(g[vk]) < 0.6) g[vk] = 0;
      g.bounced = true;
    }
  }
}

setMap('arena');
