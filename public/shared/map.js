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
export const PROTO = 9;           // versão do protocolo; cliente e servidor precisam bater
export const INTERP_DELAY = 0.1;  // s: outros jogadores são desenhados 100 ms no passado
// s: quanto o servidor pode "voltar no tempo" para validar um tiro. Precisa cobrir INTERP_DELAY + ping:
// 0,35 s aceita ping de até ~250 ms (na LAN o ping costuma ser < 10 ms).
export const MAX_REWIND = 0.35;
export const MAX_SPEED = 13;    // m/s: velocidade horizontal máxima (deslizando)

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

// ---------- Peças comuns a todos os mapas. Caixa extra: [9] = acabamento visual (cenario.js); "detail" = enfeite sem colisão.
function kit() {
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

  // parede reta com vãos [a0, a1, y0, y1]; eixo 'x' ou 'z', sempre em coordenadas crescentes
  const parede = (eixo, de, ate, e0, e1, y0, y1, vaos, c, mat = 'tijolo', est = 'reboco') => {
    const [l0, l1] = [Math.min(e0, e1), Math.max(e0, e1)], [d0, d1] = [Math.min(de, ate), Math.max(de, ate)];
    const p = (a, h0, b, h1) => { if (b - a > 0.01 && h1 - h0 > 0.01) eixo === 'x' ? bx(a, h0, l0, b, h1, l1, c, mat, est) : bx(l0, h0, a, l1, h1, b, c, mat, est); };
    let cur = d0;
    for (const [a, b, h0, h1] of vaos.map(v => [Math.min(v[0], v[1]), Math.max(v[0], v[1]), v[2], v[3]]).sort((m, n) => m[0] - n[0])) { p(cur, y0, a, y1); p(a, y0, b, h0); p(a, h1, b, y1); cur = b; }
    p(cur, y0, d1, y1);
  };
  const conteiner = (x, z, aoLongoX, c, y = 0) => {
    const [w, d] = aoLongoX ? [6, 2.4] : [2.4, 6];
    bx(x - w / 2, y, z - d / 2, x + w / 2, y + 2.6, z + d / 2, c, 'metal', 'ondulado'); detail.push({ t: 'conteiner', x, y, z, aoLongoX, c });
  };
  // volume sólido cujo desenho é feito pelo enfeite de mesmo nome
  const peca = (t, x, z, w, h, d, mat, o = {}) => { const y = o.y || 0; bx(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, 0xffffff, mat, 'liso', 'oculta'); detail.push({ t, x, y, z, w, h, d, ...o }); };
  return { boxes, detail, bx, lados, escada, casa, barraca, caixote, canteiro, barril, parede, conteiner, peca };
}

// ---------- Feira do Caju: mercado a céu aberto num mirante à beira-mar, espelhado em x (oeste = Falcões, leste = Lobos).
// Três rotas: rua da Torre (norte, com varanda), Mercado (centro, com laje e átrio) e orla do Caju (sul, com cais elevado).
// Marcos: torre do relógio ao norte, mercado com coreto no centro, caju gigante ao sul.
function buildArena() {
  const { boxes, detail, bx, lados, escada, casa, barraca, caixote, canteiro, barril } = kit();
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

// ---------- Cais da Garoupa (id "vila"): porto colorido, espelhado em x (oeste = Falcões, leste = Lobos).
// Três rotas: armazéns e farol (norte, com passarela alta), pátio da balsa (centro, com convés e passadiço) e cais do guindaste (sul).
// Marcos: farol listrado ao norte, balsa encalhada no centro, guindaste amarelo ao sul.
function buildVila() {
  const { boxes, detail, bx, lados, escada, casa, barraca, caixote, barril, parede, conteiner, peca } = kit();
  const coqueiro = (x, z) => { peca('coqueiro', x, z, 1.5, 0.55, 1.5, 'concreto'); bx(x - 0.2, 0.55, z - 0.2, x + 0.2, 2.8, z + 0.2, 0xffffff, 'madeira', 'liso', 'oculta'); };
  const V = 0xffffff, CONV = 1.38, PASS = 4.25, MEZ = 3.0;
  // --- limites: sobrados a oeste e leste, armazéns ao norte, mureta e mar ao sul
  bx(-43, 0, -41, 43, 10, -40, V, 'tijolo', 'liso', 'oculta');
  lados(s => bx(s * 42, 0, -40, s * 43, 10, 40, V, 'tijolo', 'liso', 'oculta'));
  bx(-43, 0, 39.6, 43, 1.0, 40.2, 0xe4d8bf, 'concreto', 'pedra');
  bx(-43, 1.0, 39.8, 43, 12, 41, V, 'ar', 'liso', 'oculta');
  detail.push({ t: 'fileira', c: [-42, 0], a: [0, 1], n: [1, 0], L: 80 }, { t: 'fileira', c: [42, 0], a: [0, 1], n: [-1, 0], L: 80 },
              { t: 'fileira', c: [0, -40], a: [1, 0], n: [0, 1], L: 84, armazem: true }, { t: 'mar' });
  for (const [x, z, c, k] of [[-29, 44.5, 0x5fa08c, 1], [-14.5, 45.2, 0xe0b04c, 1.15], [15.5, 44.8, 0x8a78b4, 1.1], [30, 45.6, 0xc9744e, 1.2]]) detail.push({ t: 'barco', x, y: -1.3, z, c, k });

  // sobrados em cores de porto: oeste em verdes e mostarda, leste em ameixa, tijolo e turquesa
  const PAL = { '-1': [0x90b8a4, 0xe5c27a, 0xb0c58d, 0xf0e1be, 0x7bada4], 1: [0xc694a0, 0xe1a97e, 0xad9dbe, 0xf0e1be, 0xd69b7b] };
  const CT = { '-1': [0x77ad99, 0xdfb864, 0xe8dec6, 0x8fae74], 1: [0xb07d8e, 0xe8dec6, 0xd39564, 0x8c8db2] };
  lados(s => {
    const P = PAL[s], C = CT[s], so = (z0, z1, h, c, o = {}) => casa(s * 30, z0, s * 24, z1, h, c, { frente: 'lo', porto: true, ...o });
    // --- fileira que separa a base: saídas no beco do norte, no beco do armazém, no pátio, na peixaria e no cais
    so(-40, -33.5, 6.6, P[0], { frente: s < 0 ? 'l' : 'o' });
    so(-29, -14.6, 7.6, P[1]); so(-11.4, -4.2, 6.2, P[2], { toldo: true });
    so(4.2, 16.6, 7.0, P[3], { toldo: true }); so(21.4, 32.4, 6.4, P[4]);

    // --- base
    coqueiro(s * 34.5, 0); coqueiro(s * 34.5, 26);
    conteiner(s * 33.4, -19, false, C[0]); caixote(s * 33.2, -14.9, 1.2, 1.2); caixote(s * 32, 10.4, 1.2, 1.2, 0, 'peixe'); caixote(s * 32.1, 11.6, 1.0, 1.0);
    barril(s * 31, -32, 0xc7a04a); barraca(s * 33.4, 19, false, s < 0 ? 1 : 2, 'peixe');

    // --- armazém (norte): térreo com quatro portas e mezanino que sai na passarela do farol
    const x0 = 7, x1 = 21, z0 = -32, z1 = -19, H = 5.6, e = 0.4, AC = s < 0 ? 0xe1ae7e : 0x89b5aa;
    const px = (a, b, h0, h1) => [s * a, s * b, h0, h1];
    parede('x', s * x0, s * x1, z1 - e, z1, 0, H, [px(11, 14.6, 0, 3.2), px(8.2, 9.9, 1.0, 2.1), px(16.4, 18.8, 1.0, 2.1), px(16.2, 19, 3.9, 4.9)], AC, 'tijolo', 'tijolo');
    parede('x', s * x0, s * x1, z0, z0 + e, 0, H, [px(15.4, 18, 0, 2.5), px(10.4, 12.8, 3.9, 4.9)], AC, 'tijolo', 'tijolo');
    parede('z', z0 + e, z1 - e, s * x0, s * (x0 + e), 0, H, [[-23.2, -20.6, 0, 2.5], [-31.2, -28.8, MEZ, 5.2]], AC, 'tijolo', 'tijolo');
    parede('z', z0 + e, z1 - e, s * (x1 - e), s * x1, 0, H, [[-27, -24.2, 0, 2.5]], AC, 'tijolo', 'tijolo');
    bx(s * x0, H, z0, s * x1, H + 0.3, z1, 0xcfc4ac, 'metal', 'ondulado'); detail.push({ t: 'armazem', x0: Math.min(s * x0, s * x1), x1: Math.max(s * x0, s * x1), z0, z1, h: H + 0.3, c: AC, placa: s * 12.8, peixe: s < 0 ? 0x4f9a94 : 0xd98f4e,
      portas: [[11, 14.6, z1, 1, 3.2], [15.4, 18, z0, -1, 2.5]].map(([a, b, ...o]) => [Math.min(s * a, s * b), Math.max(s * a, s * b), ...o]) });
    bx(s * (x0 + e), MEZ - 0.25, z0 + e, s * (x1 - e), MEZ, -28, 0xc9a273, 'madeira', 'madeira');
    escada(s * 9.6, -28, [0, 1], 1.9, 0, MEZ, 0x8e9a96, 'grade', 0.375, 0.5);
    bx(s * 10.8, MEZ, -28.12, s * 16.4, MEZ + 0.95, -28, 0x6f8a86, 'metal', 'grade'); for (const x of [13.4, 18.6]) bx(s * x - 0.12, 0, -28.24, s * x + 0.12, MEZ - 0.25, -28, 0x6f8a86, 'metal', 'liso');
    caixote(s * 18.6, -30.6, 1.1, 1.1, MEZ); caixote(s * 17.6, -21, 1.3, 1.3, 0, 'peixe'); caixote(s * 19, -21.2, 1.1, 1.1); caixote(s * 12.4, -25.2, 1.4, 1.3); caixote(s * 13.7, -25, 1.0, 1.0);
    // passarela até o farol
    bx(s * 7, MEZ - 0.25, -31.2, s * 3.6, MEZ, -28.8, 0xc9a273, 'madeira', 'madeira');
    bx(s * 7, MEZ, -31.2, s * 3.6, MEZ + 0.95, -31.08, 0x6f8a86, 'metal', 'grade');
    // beco do norte
    caixote(s * 12.2, -38.8, 1.3, 1.3); caixote(s * 13.4, -39, 1.0, 1.0); barril(s * 19.4, -33.2, 0x6f9c94); caixote(s * 22.2, -36.6, 1.2, 1.2, 0, 'peixe');

    // --- pátio norte
    conteiner(s * 12.4, -13, true, C[1]); caixote(s * 16.2, -13.2, 1.2, 1.2); peca('bobina', s * 18.6, -8.6, 1.5, 1.5, 1.5, 'madeira'); barril(s * 6, -9.6, 0xc7a04a); caixote(s * 21.8, -15.6, 1.2, 1.2);

    // --- balsa encalhada: rampa na ponta, escadas nos bordos, túnel embaixo do passadiço
    bx(s * 15, CONV - 0.12, -5, 0, CONV, 5, 0xcfa877, 'madeira', 'madeira'); bx(s * 15, 0, -5, 0, CONV - 0.12, 5, 0x3f7f7a, 'metal', 'liso');   // o convés vem antes do casco: senão o último degrau prende no casco
    escada(s * 15, 0, [s, 0], 6.4, 0, CONV, 0x9aa5a0, 'grade', 0.345, 0.55);
    for (const l of [-1, 1]) {
      escada(s * 11.8, l * 5, [0, l], 2.4, 0, CONV, 0xb98f5f, 'madeira', 0.345, 0.5);
      bx(s * 15, CONV, l * 4.86, s * 13, CONV + 0.95, l * 5, 0xf2ead6, 'metal', 'liso'); bx(s * 10.6, CONV, l * 4.86, s * 6.5, CONV + 0.95, l * 5, 0xf2ead6, 'metal', 'liso');
      bx(s * 6.5, CONV, l * 3.1, s * 1.4, PASS, l * 5, 0xf2ead6, 'metal', 'liso');
      bx(s * 6.5, PASS, l * 4.88, s * 1.6, PASS + 0.95, l * 5, 0x6f8a86, 'metal', 'grade');
    }
    bx(s * 6.5, 4.0, -3.1, 0, PASS, 3.1, 0xd8c8a8, 'metal', 'liso'); for (const l of [-1, 1]) bx(s * 1.4, 4.0, l * 3.1, 0, PASS, l * 5, 0xd8c8a8, 'metal', 'liso');
    escada(s * 6.5, -s * 4, [s, 0], 1.8, CONV, PASS, 0x9aa5a0, 'grade', 0.36, 0.48);
    bx(s * 6.5, PASS, -s * 3.1, s * 6.38, PASS + 0.95, s * 2.2, 0x6f8a86, 'metal', 'grade');
    caixote(s * 9.4, s * 1.4, 1.25, 1.2, CONV, 'peixe'); caixote(s * 9.2, s * 2.6, 1.0, 1.0, CONV);
    caixote(s * 4.8, s * 2.4, 1.0, 1.0, PASS);
    conteiner(s * 20.4, 0, false, C[2]);

    // --- pátio sul: labirinto de contêineres, com um empilhado
    conteiner(s * 11.6, 11, true, C[3]); conteiner(s * 11.6, 11, true, C[0], 2.6); conteiner(s * 18.4, 13.6, false, C[1]); conteiner(s * 5.6, 17.4, false, C[2]);
    conteiner(s * 13.4, 18.8, true, C[0]); caixote(s * 16.5, 15.4, 1.2, 1.25); caixote(s * 8.6, 14.6, 1.1, 1.1, 0, 'peixe'); barril(s * 21.4, 8.4, 0x6f9c94); barril(s * 9.4, 21.2, 0xc7a04a);

    // --- cais: peixaria, canoas em berço, cabeços e a ponta do trapiche
    peca('canoa', s * 11.4, 30.6, 5.2, 1.35, 1.7, 'madeira', { c: s < 0 ? 0xe0b04c : 0x8a78b4 }); barraca(s * 17.6, 25, true, s < 0 ? 0 : 2, 'peixe'); barraca(s * 8, 25.4, false, 1, 'peixe');
    caixote(s * 19.8, 31.4, 1.3, 1.3, 0, 'peixe'); caixote(s * 21, 31.6, 1.0, 1.0); caixote(s * 14.8, 36.2, 1.2, 1.2); peca('bobina', s * 7.6, 37.6, 1.5, 1.5, 1.5, 'madeira');
    conteiner(s * 24.6, 38, true, C[3]);
    for (const x of [10.5, 18, 34]) peca('cabeco', s * x, 39.1, 0.6, 0.6, 0.6, 'metal');
    coqueiro(s * 22.4, 24.4);
  });

  // farol: torre maciça, varanda em volta e escada para a praça da âncora
  bx(-2, 0, -32, 2, 13, -28, V, 'tijolo', 'reboco', 'oculta'); detail.push({ t: 'farol', x: 0, z: -30, r: 2.1 });
  bx(-3.6, MEZ - 0.25, -33.6, 3.6, MEZ, -32, 0xe4d8bf, 'concreto', 'pedra'); bx(-3.6, MEZ - 0.25, -28, 3.6, MEZ, -26.4, 0xe4d8bf, 'concreto', 'pedra');
  lados(s => {
    bx(s * 3.6, MEZ - 0.25, -32, s * 2, MEZ, -28, 0xe4d8bf, 'concreto', 'pedra');
    bx(s * 3.6, MEZ, -33.6, s * 3.48, MEZ + 0.95, -31.2, 0x6f8a86, 'metal', 'grade'); bx(s * 3.6, MEZ, -26.52, s * 1.4, MEZ + 0.95, -26.4, 0x6f8a86, 'metal', 'grade');
    for (const z of [-33.3, -26.7]) bx(s * 3.3 - 0.2, 0, z - 0.2, s * 3.3 + 0.2, MEZ - 0.25, z + 0.2, 0xe4d8bf, 'concreto', 'pedra');
  });
  bx(-3.6, MEZ, -33.6, 3.6, MEZ + 0.95, -33.48, 0x6f8a86, 'metal', 'grade');
  escada(0, -26.4, [0, 1], 2.6, 0, MEZ, 0xd5c7ab, 'pedra', 0.375, 0.5);
  conteiner(0, -37.4, true, 0xd9a83f);
  peca('ancora', 0, -15.6, 2.6, 0.9, 2.6, 'concreto'); bx(-1.1, 0.9, -15.85, 1.1, 2.2, -15.35, V, 'metal', 'liso', 'oculta'); bx(-0.2, 2.2, -15.8, 0.2, 3.5, -15.4, V, 'metal', 'liso', 'oculta');
  // balsa: casa do leme e saídas laterais
  bx(-1.8, PASS, -1.4, 1.8, 6.8, 1.4, V, 'metal', 'liso', 'oculta'); detail.push({ t: 'balsa', passadico: PASS });
  for (const l of [-1, 1]) escada(0, l * 5, [0, l], 2.6, 0, CONV, 0xb98f5f, 'madeira', 0.345, 0.5);
  // guindaste: base com patamar, escadas dos dois lados e torre
  bx(-2.7, 0, 30.4, 2.7, 2.76, 36.8, 0xd8c8a8, 'concreto', 'concreto'); lados(s => escada(s * 2.7, 35.4, [s, 0], 2.4, 0, 2.76, 0x9aa5a0, 'grade', 0.345, 0.48));
  bx(-1.25, 2.76, 31.6, 1.25, 9, 34.1, V, 'metal', 'liso', 'oculta'); detail.push({ t: 'guindaste', x: 0, y: 2.76, z: 32.85 });
  bx(-2.7, 2.76, 30.4, 2.7, 3.7, 30.52, 0x6f8a86, 'metal', 'grade');

  for (const [a, b] of [[[-24, 5.4, -13], [-21, 5.2, -19]], [[24, 5.4, -13], [21, 5.2, -19]], [[-24, 5.4, 19], [-8.6, 5.4, 12]], [[24, 5.4, 19], [8.6, 5.4, 12]], [[-7, 5.6, -19], [0, 6.4, -27.8]], [[7, 5.6, -19], [0, 6.4, -27.8]]]) detail.push({ t: 'bandeirinhas', a, b });
  lados(s => { for (const [x, z] of [[22.8, -18], [6.4, -17.4], [22.8, 6.6], [22.6, 29], [6.6, 29], [31.6, 30], [31.4, -36]]) detail.push({ t: 'poste', x: s * x, z }); });

  const spawns = [], wp = [], par = (l, ...p) => { for (const q of p) l.push([-q[0], ...q.slice(1)], [...q]); };
  par(spawns, [38, -36], [38, -22], [38.5, -8], [38.5, 8], [38, 17], [38, 30], [17.4, -36], [16, 21.8], [22.4, 35]);
  spawns.push([0, -20], [0, 24], [0, 38.2]);
  // pontos à mão: portas e pés/topos de escada (os de balsa valem dos dois lados)
  par(wp, [12.8, -17.6], [12.8, -20.8], [16.7, -33.4], [16.7, -30.2], [5.6, -21.9], [8.6, -21.9], [22.2, -25.6], [19.6, -25.6], [9.6, -22.4], [9.6, MEZ, -29.2], [14, MEZ, -30], [5.4, MEZ, -29.6], [2.9, MEZ, -27.2],
    [18.4, 0], [14, CONV, 0], [11.8, 8.2], [11.8, CONV, 3.6], [8, CONV, 0], [3.6, CONV, 0], [4, PASS, 0], [6.6, 35.4], [2, 2.76, 35.6]);
  for (const s of [-1, 1]) wp.push([s * 11, CONV, -s * 4], [s * 5.6, PASS, -s * 4], [s * 11.8, -8.2], [s * 11.8, CONV, -3.6]);
  wp.push([0, MEZ, -27.2], [0, -21.4], [0, MEZ, -32.8], [0, -34.6], [0, CONV, 0], [0, CONV, 3.8], [0, CONV, -3.8], [0, 8.2], [0, -8.2], [0, PASS, 3], [0, PASS, -3]);
  wp.push([0, 14.5], [0, 22], [0, 29]);
  par(wp, [10.5, 15.5], [13, 26], [33, -10.5], [39, -11], [33, -28], [39, -28.5], [18, 9], [20.5, 34], [32.5, 37], [38.5, 36.5], [23.5, 18], [35.5, 15.5], [32.5, 6.5], [38.5, 1.5], [12.5, 35.5], [26.5, -31], [35.5, -37], [4.5, 25.5], [29, 20], [26, -1], [38, -21], [7, -15.5], [34.5, 23], [22.5, -9.5], [3.5, -29], [19, -17], [6, -7.5], [21, 28], [27, 35], [36, 29], [33, -2], [38.5, 10], [17, 21.5], [7, -38.5], [27.5, -13], [17, -5.5], [5, 11.5], [11, -33.5], [38, -5], [21.5, -38.5], [22.5, 5.5]);
  return {
    id: 'vila', name: 'Cais da Garoupa', half: 42, cais: true, ground: 'asfalto', piso: 'cais', sky: 'tarde', boxes, detail, spawns,
    teamSpawns: [null, [[-38, -36], [-38, -22], [-38.5, -8], [-38.5, 8], [-38, 17], [-38, 30]], [[38, -36], [38, -22], [38.5, -8], [38.5, 8], [38, 17], [38, 30]]],
    flags: [{ name: 'A', x: -14.6, y: 0, z: -22.6 }, { name: 'B', x: 0, y: CONV, z: 0 }, { name: 'C', x: 11.8, y: 0, z: 27.6 }],
    waypoints: wp,
  };
}

// ---------- Laje das Pipas: terraço pequeno no alto do morro, para partidas rápidas. Girado 180° (o que vale em (x, z) vale em (-x, -z)).
// Térreo em volta da churrasqueira, dois puxadinhos com laje em cima, duas passarelas altas e o telhado central, que se alcança no pulo.
function buildLaje() {
  const { boxes, detail, bx, escada, barraca, caixote, canteiro, barril, parede, peca } = kit();
  const V = 0xffffff, LAJE = 3.0, CX = 1.5, CH = 0.7, CE = 3.2, L = 19, gira = fn => { fn(1); fn(-1); };
  const MUR = 0xe9dcc0, MAD = 0xc9a273, FER = 0x6f8a86;
  // --- beirada: mureta e, acima dela, um limite invisível que segura todo mundo
  gira(s => {
    bx(s * L, 0, -L - 0.3, s * (L + 0.3), 1.05, L + 0.3, MUR, 'tijolo', 'reboco'); bx(-L, 0, s * L, L, 1.05, s * (L + 0.3), MUR, 'tijolo', 'reboco');
    bx(s * L, 1.05, -L - 1, s * (L + 1), 14, L + 1, V, 'ar', 'liso', 'oculta'); bx(-L, 1.05, s * L, L, 14, s * (L + 1), V, 'ar', 'liso', 'oculta');
  });
  detail.push({ t: 'morro' });

  // --- churrasqueira no centro: piso elevado, quatro pilares e telhado onde se pode subir
  bx(-4.4, 0, -3.4, 4.4, CH, 3.4, 0xd9b59a, 'concreto', 'ladrilho');
  gira(s => {
    bx(s * 4.4, 0, -1.6, s * 4.95, CH / 2, 1.6, 0xd5c7ab, 'concreto', 'pedra'); bx(-1.8, 0, s * 3.4, 1.8, CH / 2, s * 3.95, 0xd5c7ab, 'concreto', 'pedra');
    for (const z of [-3.05, 3.05]) bx(s * 4.05 - 0.2, CH, z - 0.2, s * 4.05 + 0.2, CE - 0.2, z + 0.2, 0xf3ead6, 'concreto', 'reboco');
    bx(s * 2.4, CH, s * 3.4, s * 3.85, CH + 1.1, s * 2.7, 0xc98f6b, 'tijolo', 'tijolo');   // bancada
    bx(s * -3.85, CH, s * 3.3, s * -2.3, CH + 0.95, s * 2.6, 0xe9dcc0, 'tijolo', 'azulejo');
  });
  bx(-4.8, CE - 0.2, -3.8, 4.8, CE, 3.8, 0xc98f6b, 'tijolo', 'telha');
  peca('churrasqueira', 0, 0, 1.5, 1.5, 1.1, 'tijolo', { y: CH, teto: CE });
  peca('tanque', 1.6, -0.6, 1.5, 1.2, 1.5, 'metal', { y: CE, c: 0x7fb0c4 });

  gira(s => {
    // --- puxadinho: cômodo com três portas, janela e laje em cima
    const x0 = 5, x1 = 13, z0 = 6.4, z1 = 13, e = 0.35, c = s > 0 ? 0xe3b9a0 : 0xa9c9b8, H = LAJE - 0.22, p = (a, b, h0, h1) => [s * a, s * b, h0, h1];
    // a laje vem antes das paredes: senão o último degrau da escada prende no topo delas
    bx(s * x0, H, s * z0, s * x1, LAJE, s * z1, 0xd8ccb2, 'concreto', 'concreto');
    parede('x', s * x0, s * x1, s * z0, s * (z0 + e), 0, H, [p(6.4, 8.4, 0, 2.3), p(10.2, 12, 1.0, 2.0)], c);
    parede('x', s * x0, s * x1, s * (z1 - e), s * z1, 0, H, [p(9.4, 11.2, 0, 2.3), p(6, 7.6, 1.0, 2.0)], c);
    parede('z', s * (z0 + e), s * (z1 - e), s * x0, s * (x0 + e), 0, H, [p(8.2, 9.9, 0, 2.3)], c);
    parede('z', s * (z0 + e), s * (z1 - e), s * (x1 - e), s * x1, 0, H, [p(8.6, 10.4, 0, 2.3)], c);
    detail.push({ t: 'puxadinho', s, x0, x1, z0, z1, h: H, c, portas: [['x', 6.4, 8.4, z0, -1], ['x', 9.4, 11.2, z1, 1], ['z', 8.2, 9.9, x0, -1], ['z', 8.6, 10.4, x1, 1]] });
    caixote(s * 6.1, s * 7.5, 0.95, 1.0); peca('sofa', s * 9.2, s * 9.2, 1.9, 0.8, 0.9, 'madeira', { s });
    // laje de cima: mureta baixa dos lados, caixa d'água e engradados
    bx(s * 12.8, LAJE, s * z0, s * 13, LAJE + 0.85, s * 10.2, MUR, 'tijolo', 'reboco'); bx(s * 7.4, LAJE, s * 12.8, s * 13, LAJE + 0.85, s * 13, MUR, 'tijolo', 'reboco');
    peca('tanque', s * 8.1, s * 10.4, 1.5, 1.25, 1.5, 'metal', { y: LAJE, c: 0x7fb0c4 }); caixote(s * 11.6, s * 9.4, 1.0, 1.0, LAJE, 'laranja');
    // subidas: uma escada para o miolo, outra para a base
    escada(s * 5, s * 11.5, [-s, 0], 1.8, 0, LAJE, 0xd5c7ab, 'pedra', 0.375, 0.48);
    escada(s * 13, s * 11.6, [s, 0], 1.6, 0, LAJE, 0xd5c7ab, 'pedra', 0.375, 0.48);
    // --- passarela de tábuas até a casa da caixa d'água, com escada na outra ponta
    bx(s * 9.8, LAJE - 0.22, s * 6.4, s * 11.6, LAJE, s * -5.4, MAD, 'madeira', 'madeira');
    for (const z of [2.6, -2.2]) { bx(s * 9.8, LAJE, s * (z + 1.5), s * 9.92, LAJE + 0.9, s * (z - 1.5), FER, 'metal', 'grade'); bx(s * 11.48, LAJE, s * (z + 1.1), s * 11.6, LAJE + 0.9, s * (z - 2.1), FER, 'metal', 'grade'); }
    for (const z of [0.2, -5]) bx(s * 10.7 - 0.14, 0, s * z - 0.14, s * 10.7 + 0.14, LAJE - 0.22, s * z + 0.14, 0x8a6446, 'madeira', 'liso');
    escada(s * 10.7, s * -5.4, [0, -s], 1.8, 0, LAJE, MAD, 'madeira', 0.375, 0.48);
    // --- plataforma da caixa d'água grande
    bx(s * 6.4, 0, s * -13.4, s * 13, CX, s * -8.76, 0xcbbfa6, 'concreto', 'concreto');
    escada(s * 6.4, s * -12.2, [-s, 0], 2.0, 0, CX, 0xd5c7ab, 'pedra', 0.375, 0.48); escada(s * 13, s * -10, [s, 0], 2.0, 0, CX, 0xd5c7ab, 'pedra', 0.375, 0.48);
    peca('tanque', s * 8.2, s * -10.6, 2.2, 2.0, 2.2, 'metal', { y: CX, c: s > 0 ? 0xe6b85c : 0x7fb0c4, grande: true }); caixote(s * 11.9, s * -12.5, 1.1, 1.05, CX, 'caju');
    // --- base: biombo pintado, vasos e cantos para respirar
    bx(s * 14.7, 0, s * 1.6, s * 15, 2.5, s * 6.4, s > 0 ? 0xd9b9c0 : 0xb9c9d6, 'tijolo', 'reboco'); detail.push({ t: 'mural', s, x: 14.7, x2: 15, z: 4, w: 4.8 });
    bx(s * 14.7, 0, s * -6.6, s * 15, 2.5, s * -2.2, MUR, 'tijolo', 'reboco'); detail.push({ t: 'mural', s, x: 14.7, x2: 15, z: -4.4, w: 4.4, b: true });
    // --- coberturas do térreo
    peca('toto', s * 7.1, s * 1.2, 1.6, 1.0, 0.95, 'madeira', { s }); peca('tijolos', s * 7.6, s * -4.6, 1.5, 1.25, 1.1, 'tijolo'); caixote(s * 13, s * -0.6, 1.1, 1.2);
    peca('tanque', s * 1.2, s * 7.6, 1.5, 1.25, 1.5, 'metal', { c: 0x7fb0c4 }); peca('tijolos', s * 2.6, s * 14.6, 1.1, 1.25, 1.6, 'tijolo'); barril(s * -1.4, s * 10.6, 0xc7a04a);
    peca('tijolos', s * 2.4, s * -10.4, 1.5, 1.25, 1.1, 'tijolo'); caixote(s * 9, s * 16.6, 1.2, 1.25, 0, 'limao'); caixote(s * 10.2, s * 16.8, 0.95, 0.95); canteiro(s * 17.6, s * 17.4, 1.6, false);
    barraca(s * 3.2, s * -16.4, true, s > 0 ? 1 : 2, s > 0 ? 'caju' : 'limao'); caixote(s * 16, s * 8.4, 1.2, 1.25); canteiro(s * 17.6, s * -7.2, 1.6, false);
    // varais, lâmpadas e bandeirinhas
    detail.push({ t: 'varal', a: [s * 5.2, LAJE + 2.1, s * 12.6], b: [s * 12.6, LAJE + 2.1, s * 12.6], poste: LAJE, s }, { t: 'varal', a: [s * 15, 3.5, s * -2.4], b: [s * 18.8, 3.5, s * -2.4], poste: 0, s },
      { t: 'lampadas', a: [s * 4.8, CE + 0.2, s * 3.8], b: [s * 5.1, LAJE + 0.1, s * 6.5] }, { t: 'lampadas', a: [s * -4.8, CE + 0.1, s * 3.8], b: [s * -9.8, LAJE + 1.1, s * 5.4] },
      { t: 'bandeirinhas', a: [s * 4.8, CE + 0.5, s * -3.8], b: [s * 8.2, CX + 3.6, s * -10.6] }, { t: 'parabolica', x: s * 12.2, y: LAJE, z: s * 7.1, s });
  });

  const spawns = [], wp = [], par = (l, ...p) => { for (const q of p) l.push([...q], q.length > 2 ? [-q[0], q[1], -q[2]] : [-q[0], -q[1]]); };
  const base = [[17.6, 12.2], [17, 7.4], [17, 3.6], [17, -0.4], [17, -5], [17, -13]];
  par(spawns, ...base, [5.4, -17.6], [0.6, 12.6], [7, 15]);
  par(wp, [7.4, 5.2], [7.4, 8], [10.3, 14.4], [10.3, 11.8], [3.8, 9], [6.2, 9], [14.2, 9.5], [17.3, 11.6], [11.9, LAJE, 11.6], [11.6, 9.7], [0.6, 11.5], [5.8, LAJE, 11.5], [10.7, LAJE, 8], [10.7, LAJE, 4.6], [10.7, LAJE, -4.6], [10.7, CX, -9.8], [2.6, -12.2], [7.1, CX, -12.4], [15, -10], [12.2, CX, -10],
    [5.8, 0], [3, CH, 0], [0, 5.2], [0, CH, 2.2]);
  par(wp, [4.5, -5.75], [11.25, 2], [16, -16], [-7, 16.25], [5.75, 3, 6.5], [14, 15.25], [0, 16.25], [2.75, 1.5, 12.25], [11, -2.25], [-15.75, 0.25], [12.25, -15.5], [-5.75, -16], [8.25, -6.75], [-16.25, 4.75], [-16.25, -4], [6.5, 1.5, -8.5], [1.75, -8.5], [-13, 6.75]);
  return {
    id: 'laje', name: 'Laje das Pipas', half: 19, ground: 'concreto', piso: 'laje', sky: 'tarde', boxes, detail, spawns,
    teamSpawns: [null, base.map(([x, z]) => [-x, -z]), base],
    flags: [{ name: 'A', x: -7.4, y: 0, z: -8.6 }, { name: 'B', x: 0, y: CH, z: 2 }, { name: 'C', x: 7.4, y: 0, z: 8.6 }],
    waypoints: wp,
  };
}

// ---------- Mapas pequenos e verticais (partida curta). Giro de 180° em volta do centro: o que vale para (x, z) vale para (-x, -z).
// Esqueleto comum: cada base tem uma fileira com dois becos (as portas), um bloqueio no meio tapa a linha entre as bases
// e o alto (teto, passarelas) liga a base ao miolo. Três rotas: beco norte, beco sul e a volta por fora; e por cima.
const par = (l, ...p) => { for (const q of p) l.push([...q], q.length > 2 ? [-q[0], q[1], -q[2]] : [-q[0], -q[1]]); };
function limites(bx, L, h, c, mat, est) {
  for (const s of [1, -1]) {
    bx(s * L, 0, -L - 0.3, s * (L + 0.3), h, L + 0.3, c, mat, est); bx(-L, 0, s * L, L, h, s * (L + 0.3), c, mat, est);
    bx(s * L, h, -L - 1, s * (L + 1), 14, L + 1, 0xffffff, 'ar', 'liso', 'oculta'); bx(-L, h, s * L, L, 14, s * (L + 1), 0xffffff, 'ar', 'liso', 'oculta');
  }
}
// Pátio dos Contêineres: porto à noitinha. Espinha de contêineres no meio (dá para andar por cima), passarelas e guindastes.
function buildPatio() {
  const { boxes, detail, bx, escada, caixote, barril, parede, conteiner, peca } = kit();
  const L = 17, C = 2.6, MAD = 0xc9a273, gira = fn => { fn(1); fn(-1); };
  limites(bx, L, 4.6, 0x8d989c, 'metal', 'ondulado');
  detail.push({ t: 'mar' });
  [[[L, 0], [0, 1], [-1, 0]], [[-L, 0], [0, 1], [1, 0]], [[0, -L], [1, 0], [0, 1]], [[0, L], [1, 0], [0, -1]]].forEach(([c, a, n], k) => { detail.push({ t: 'muroporto', c, a, n, L: L * 2, h: 4.6, k }); if (k < 3) detail.push({ t: 'pilha', c, a, n, L: L * 2 + 6 }); });
  conteiner(0, 0, false, 0xd8553a);   // torre do meio: tapa a diagonal entre os becos
  gira(s => {
    const t = s > 0 ? 0x4f8fd6 : 0x2a9d8f;
    // espinha: contêiner, ponte de tábuas sobre a passagem e escada na ponta
    conteiner(0, s * 7.6, false, t);
    bx(-0.7, C - 0.2, s * 3, 0.7, C, s * 4.6, MAD, 'madeira', 'madeira');
    escada(0, s * 10.6, [0, s], 1.6, 0, C, MAD, 'madeira', 0.375, 0.48);
    // fileira da base com dois becos
    parede('z', -9, 9, s * 12.5, s * 12.9, 0, 3.4, [[4.6, 6.4, 0, 2.4], [-6.4, -4.6, 0, 2.4]], 0xd9cdb6, 'concreto', 'concreto');
    // contêiner com passarela até a espinha e escada
    conteiner(s * 7.5, s * 7, true, 0xe9b44c);
    bx(s * 1.2, C - 0.2, s * 6.4, s * 4.5, C, s * 7.6, MAD, 'madeira', 'madeira');
    escada(s * 9, s * 8.2, [0, s], 1.6, 0, C, MAD, 'madeira', 0.375, 0.48);
    // do outro lado: contêiner baixo de escalar (caixote encostado) e guindaste
    conteiner(s * 7.5, -s * 6.5, true, 0x9b5de5); caixote(s * 6, -s * 4.7, 1.1, 1.1);
    bx(s * 7 - 1.25, 0, -s * 13 - 1.25, s * 7 + 1.25, 9, -s * 13 + 1.25, 0xffffff, 'metal', 'liso', 'oculta'); detail.push({ t: 'guindaste', x: s * 7, y: 0, z: -s * 13 });
    // coberturas
    caixote(s * 4, s * 13.5); caixote(s * 4.1, s * 14.6, 0.9, 0.9); caixote(s * 4.2, s * 13.6, 0.8, 0.8, 1.1, 'laranja');
    barril(s * 11.2, s * 2, 0x4f8fd6); barril(s * 11.2, -s * 1, 0xd8553a); caixote(s * 3.2, -s * 0.6, 1.0, 1.0);
    caixote(s * 12, -s * 11, 1.2, 1.2); barril(s * 13.4, -s * 12, 0xe9b44c); caixote(s * 2.5, -s * 12.5, 1.1, 1.1); barril(s * 3.4, -s * 14, 0x6f8a86);
    caixote(s * 14.4, s * 12.6, 1.2, 1.2); barril(s * 10.6, s * 14.6, 0x2a9d8f); caixote(s * 9.6, -s * 2.6, 1.0, 1.0);
    detail.push({ t: 'bobina', x: s * 4, z: -s * 9.4 }); bx(s * 4 - 0.75, 0, -s * 9.4 - 0.75, s * 4 + 0.75, 1.5, -s * 9.4 + 0.75, 0xc79a66, 'madeira', 'liso', 'oculta');
    // base: empilhadeira e sacas encostadas no muro; paredes da fileira pintadas
    peca('empilhadeira', s * 16.2, -s * 10, 1.3, 2.1, 2.2, 'metal', { s });
    for (const z of [5.5, -5.6]) peca('sacas', s * 16.45, s * z, 0.95, 1.12, 1.5, 'madeira');
    peca('sacas', s * 11.95, s * 9.2, 0.95, 1.12, 1.4, 'madeira');
    for (const [n, x] of [[1, 12.9], [-1, 12.5]]) {
      detail.push({ t: 'murinho', c: [s * x, 0], a: [0, 1], n: [s * n, 0], w: 9.2, h: 3.4, cor: s > 0 ? 0xc8694f : 0x3f7f9a, cel: n > 0 ? (s > 0 ? 'morro' : 'peixe') : (s > 0 ? 'grafite0' : 'grafite2'), l: n > 0 ? 3.6 : 4.4, y: n > 0 ? 1.85 : 1.8, luz: [-3.6, 3.6] });
      for (const k of [1, -1]) detail.push({ t: 'murinho', c: [s * x, k * 7.7], a: [0, 1], n: [s * n, 0], w: 2.6, h: 3.4, cor: s > 0 ? 0xc8694f : 0x3f7f9a, cartazes: 2 });
    }
    detail.push({ t: 'fios', a: [s * 12.7, 5.2, s * 9], b: [s * 17, 4.9, s * 3] }, { t: 'fios', a: [s * 7.5, C + 2.6, -s * 6.5], b: [s * 12.7, 5.0, -s * 9], tenis: true });
    detail.push({ t: 'lampadas', a: [s * 1.2, C + 2.2, s * 6.4], b: [s * 10.5, C + 2.4, s * 6.2] });
  });
  const spawns = [], wp = [], base = [[15.2, 7.5], [15.2, 3.5], [15.2, 0], [15.2, -3.5], [15.2, -7.5], [13.8, 1.8]];
  par(spawns, ...base, [8, 15.5], [11, -15], [2, -15.5]);
  par(wp, [14.2, 5.5], [11.2, 5.5], [14.2, -5.5], [11.2, -5.5], [14.6, 11.4], [14.6, -11.4], [12, 15.6], [8, 13.5], [6, 15.2], [0, 14.8], [2.4, 11.6],
    [0, 3.8], [3.2, 3.8], [3.2, 0.9], [5.5, 2.8], [10.2, 2.8], [11, -2.4], [7.5, -3.4], [3.2, -2.8], [9, 12], [7.5, -9.6], [11, -9], [4.6, -11.6], [9.8, -15.2], [12.5, -14.8],
    [0, C, 8.5], [0, C, 3.8], [3, C, 7], [7.5, C, 7], [9, C, 7.6]);
  wp.push([0, C, 0]);
  return {
    id: 'patio', name: 'Pátio dos Contêineres', half: L, ground: 'asfalto', piso: 'patio', sky: 'tarde', boxes, detail, spawns,
    teamSpawns: [null, base.map(([x, z]) => [-x, -z]), base],
    flags: [{ name: 'A', x: -6, y: 0, z: -12.6 }, { name: 'B', x: 0, y: C, z: 0 }, { name: 'C', x: 6, y: 0, z: 12.6 }],
    waypoints: wp,
  };
}
// Ladeira do Pelô: largo de sobrados coloridos com a igreja no meio. Tetos planos andáveis e pontes de tábua sobre os becos.
function buildPelo() {
  const { boxes, detail, bx, escada, caixote, barril, canteiro, casa, barraca } = kit();
  const L = 17.5, T = 3.4, MAD = 0xb98a5a, gira = fn => { fn(1); fn(-1); };
  const CORES = [0xf2c14e, 0x5fa8d3, 0xe76f51, 0x8ac926, 0xf4a3c0, 0x2a9d8f, 0xffd6a5, 0x9b5de5];
  limites(bx, L, 5, 0xe9dcc0, 'tijolo', 'reboco');
  detail.push({ t: 'morro' });
  // casario em volta do largo; ao sul, muro baixo florido que deixa ver o mar
  for (const [c, a, n] of [[[L - 0.02, 0], [0, 1], [-1, 0]], [[-L + 0.02, 0], [0, 1], [1, 0]], [[0, -L + 0.02], [1, 0], [0, 1]]]) detail.push({ t: 'fileira', c, a, n, L: L * 2 + 0.6, alto: 6.1, cores: CORES });
  detail.push({ t: 'empena', c: [0, L], a: [1, 0], n: [0, -1], w: L * 2 });
  for (const [u, cel, l, y] of [[-14, 'cartaz0', 0.8, 1.8], [-13, 'cartaz4', 0.8, 1.75], [-9.5, 'morro', 4, 2.6], [-3.5, 'grafite1', 4, 2.3], [3.2, 'peixe', 4, 2.6], [9, 'grafite2', 4, 2.3], [13.6, 'cartaz1', 0.8, 1.8], [14.6, 'cartaz3', 0.8, 1.75]]) detail.push({ t: 'adesivo', cel, x: u, y, z: L, n: [0, -1], w: l });
  for (const [u, w] of [[-15.5, 3], [-6.4, 3.4], [6.2, 3.4], [15.4, 3]]) detail.push({ t: 'primavera', c: [u, L], a: [1, 0], n: [0, -1], w, h: 5, queda: 2.4 });
  // igrejinha do largo: tapa a linha entre os becos e tem o teto como ponto B
  casa(-2, -2.5, 2, 2.5, T, 0xf7f1e3, { porto: true, frente: 'lo' });
  gira(s => {
    escada(s * 1, -s * 2.5, [0, -s], 1.4, 0, T, 0xd5c7ab, 'pedra', 0.378, 0.42);
    const k = s > 0 ? 0 : 4, telhado = (x0, z0, x1, z1, c, frente, extra) => casa(s * x0, s * z0, s * x1, s * z1, T, c, { porto: true, frente, extra }), dentro = s > 0 ? 'l' : 'o';
    // fileira da base: três sobrados e dois becos
    telhado(11.5, 6.4, 13.5, 10.5, CORES[k], s > 0 ? 'o' : 'l', dentro); telhado(11.5, -4.6, 13.5, 4.6, CORES[k + 1], s > 0 ? 'o' : 'l', dentro); telhado(11.5, -10.5, 13.5, -6.4, CORES[k + 2], s > 0 ? 'o' : 'l', dentro);
    escada(s * 13.5, s * 1, [s, 0], 1.6, 0, T, 0xd5c7ab, 'pedra', 0.378, 0.42);
    // sobrado do miolo com escada e ponte até a base
    telhado(3, 3, 8, 8, CORES[k + 3], 'ns', 'lo');
    escada(s * 6, s * 3, [0, -s], 1.6, 0, T, 0xd5c7ab, 'pedra', 0.378, 0.42);
    bx(s * 8, T - 0.2, s * 3.2, s * 11.5, T, s * 4.4, MAD, 'madeira', 'madeira');
    // casa da sacada, do outro lado, com escada
    telhado(3, -15.5, 8, -11.5, CORES[(k + 6) % 8], s > 0 ? 'n' : 's', 'lo');
    escada(s * 8, -s * 13.5, [s, 0], 1.6, 0, T, 0xd5c7ab, 'pedra', 0.378, 0.42);
    // becos entre os sobrados: lampião, azulejo e cartaz; quiosque e canteiro na base
    for (const [z, n, cel] of [[6.4, -1, 'cartaz2'], [4.6, 1, 'cartaz5'], [-4.6, -1, 'cartaz1'], [-6.4, 1, 'cartaz0'], [10.5, 1, 'cartaz4'], [-10.5, -1, 'cartaz3']]) detail.push({ t: 'empena', c: [s * 12.5, s * z], a: [1, 0], n: [0, s * n], w: 2, cel, u: -0.35, luz: 0.6 });
    barraca(s * 16.6, -s * 5.75, false, s > 0 ? 1 : 2, s > 0 ? 'manga' : 'coco'); canteiro(s * 16.5, s * 5.6, 1.4, false);
    detail.push({ t: 'fios', a: [s * 11.5, T + 1.5, -s * 7], b: [s * 8, T + 1.6, -s * 12], tenis: true }, { t: 'fios', a: [s * 13.5, T + 1.5, s * 8], b: [s * 17.4, 5.6, s * 9.5] }, { t: 'fios', a: [s * 13.5, T + 1.5, -s * 3], b: [s * 17.4, 5.6, -s * 1.5] },
      { t: 'primavera', c: [s * 8, s * 6.6], a: [0, 1], n: [s, 0], w: 2, h: T, queda: 1.8 }, { t: 'adesivo', cel: s > 0 ? 'placa5' : 'placa6', x: s * 11.5 - s * 0.12, y: 2.95, z: s * 8.4, n: [-s, 0], w: 1.5 });
    // fonte do largo, canteiros e coberturas
    bx(s * 5.6, 0, -s * 8.4, s * 8.4, 0.85, -s * 5.6, 0xe9dfca, 'concreto', 'pedra'); detail.push({ t: 'fonte', x: s * 7, z: -s * 7, r: 1.35 });
    canteiro(s * 10.6, -s * 2.2, 1.6); canteiro(s * 2.6, s * 13.4, 1.6, false);
    caixote(s * 3.4, -s * 3.6, 1.1, 1.1, 0, 'caju'); caixote(s * 9.8, s * 12.6, 1.1, 1.1); caixote(s * 10.8, s * 13.2, 0.9, 0.9); barril(s * 14.8, s * 12.4, 0xc7a04a);
    caixote(s * 14.6, -s * 12.2, 1.2, 1.2, 0, 'limao'); barril(s * 11, -s * 9, 0x6f8a86); caixote(s * 2.6, -s * 9, 1.0, 1.0); barril(s * 6, s * 14.8, 0xd8553a); caixote(s * 9.6, -s * 15.6, 1.0, 1.0);
    detail.push({ t: 'bandeirinhas', a: [s * 2, 9.5, s * 2.5], b: [s * 8, T + 0.6, s * 8] }, { t: 'bandeirinhas', a: [-s * 2, 9.5, s * 2.5], b: [-s * 11.5, T + 0.6, s * 10.5] },
      { t: 'varal', a: [s * 11.5, T + 1.9, s * 5.2], b: [s * 8, T + 1.9, s * 5.2], poste: T, s });
  });
  const spawns = [], wp = [], base = [[15.6, 7.5], [15.6, 3.6], [16, -1.2], [15.6, -4], [15.6, -7.5], [14.4, 9.4]];
  par(spawns, ...base, [9, 16], [12.4, -16], [1, -16.5]);
  par(wp, [14.2, 5.5], [10.6, 5.5], [14.2, -5.5], [10.6, -5.5], [15.4, 10.9], [15.4, -10.9], [17, 2.4], [11.8, -13.5], [1, -6.4], [12.4, 15.6], [8.6, 10], [5.5, 10.4], [1, 9.8], [-1.6, 10.6], [1, 5.5], [6, -1.2],
    [9.4, 1.4], [4.4, -5], [9.6, -4.4], [9.6, -7.8], [5.6, -10], [10.8, -11.6], [2, -12.4], [11.4, -15], [6, 16], [9, 9],
    [6, T, 5.5], [9.8, T, 3.8], [12.5, T, 0], [5.5, T, -13.5], [3.6, T, -12.2], [12.5, T, -2.8], [12.5, T, 1], [0.6, T, -1.2]);
  return {
    id: 'pelo', name: 'Ladeira do Pelô', half: L, ground: 'terra', piso: 'pelo', sky: 'dia', boxes, detail, spawns,
    teamSpawns: [null, base.map(([x, z]) => [-x, -z]), base],
    flags: [{ name: 'A', x: -9.4, y: 0, z: -10.8 }, { name: 'B', x: 0, y: T, z: 0 }, { name: 'C', x: 9.4, y: 0, z: 10.8 }],
    waypoints: wp,
  };
}

// Centro: cidade grande, girada 180° em volta do meio. A avenida corta o mapa de norte a sul; cada lado tem uma quadra do meio com a
// galeria de dois andares e o largo, um estacionamento com laje e uma obra. Rotas de base a base: rua norte, rua sul, arcada do meio e o
// caminho de cima (escada na base, corredor, galeria e passarela sobre a avenida).
function buildCentro() {
  const { boxes, detail, bx, escada, caixote, barril, barraca, canteiro, parede, peca } = kit();
  const H = 52, A = 3.6, LJ = 0.25, V = 0xffffff, FER = 0x6f8a86, CON = 0xc9c3b6, gira = fn => { fn(1); fn(-1); };
  // --- limites: prédios em volta; nas pontas da avenida, barreira baixa com a rua continuando atrás
  gira(s => {
    bx(s * H, 0, -H - 1, s * (H + 1), 14, H + 1, V, 'tijolo', 'liso', 'oculta');
    for (const k of [-1, 1]) bx(k * 9, 0, s * H, k * (H + 1), 14, s * (H + 1), V, 'tijolo', 'liso', 'oculta');
    bx(-9, 0, s * H, 9, 1.0, s * (H + 0.6), CON, 'concreto', 'concreto'); bx(-9, 1.0, s * (H + 0.02), 9, 14, s * (H + 1), V, 'ar', 'liso', 'oculta');
    detail.push({ t: 'quadra', c: [s * H, 0], a: [0, 1], n: [-s, 0], L: 104, k: s > 0 ? 0 : 3 }, { t: 'rualonga', s, H });
    for (const k of [-1, 1]) detail.push({ t: 'quadra', c: [k * 30.5, s * H], a: [1, 0], n: [0, -s], L: 43, k: s * k > 0 ? 1 : 5 });
  });
  const COR = { 1: [0xd9b48a, 0xc7d0cc, 0xb9785e, 0xe7dcc4, 0x9fb4bd], '-1': [0xa9bfae, 0xe2cfa6, 0x8fa0ab, 0xd8a58c, 0xeae2d0] };
  gira(s => {
    const C = COR[s], q = (x0, y0, z0, x1, y1, z1, c, mat, est, flag) => bx(s * x0, y0, s * z0, s * x1, y1, s * z1, c, mat, est, flag);
    const px = (a, b, h0, h1) => [s * a, s * b, h0, h1];
    // prédio maciço: colisão até 14 m, desenho até h
    const predio = (x0, z0, x1, z1, h, c, tipo, faces, y0 = 0) => { q(x0, y0, z0, x1, Math.max(y0 + 1, Math.min(14, h)), z1, c, 'tijolo', 'reboco');
      detail.push({ t: 'predio', x0: Math.min(s * x0, s * x1), x1: Math.max(s * x0, s * x1), z0: Math.min(s * z0, s * z1), z1: Math.max(s * z0, s * z1), y0, h, c, tipo, faces, s }); };
    const carro = (x, z, aoLongoX, c, y = 0) => { const [w, d] = aoLongoX ? [4.3, 1.9] : [1.9, 4.3]; peca('carro', s * x, s * z, w, 1.45, d, 'metal', { y, aoLongoX, c, s }); };
    const onibus = (x, z, aoLongoX, c) => { const [w, d] = aoLongoX ? [10.4, 2.5] : [2.5, 10.4]; peca('onibus', s * x, s * z, w, 3.05, d, 'metal', { aoLongoX, c, s }); };
    const cacamba = (x, z, aoLongoX) => { const [w, d] = aoLongoX ? [2.2, 1.3] : [1.3, 2.2]; peca('cacamba', s * x, s * z, w, 1.35, d, 'metal', { aoLongoX, c: s > 0 ? 0x4f8f6a : 0xc79a45 }); };
    const barreira = (x, z, aoLongoX, y = 0) => { const [w, d] = aoLongoX ? [2.6, 0.6] : [0.6, 2.6]; peca('barreira', s * x, s * z, w, 1.05, d, 'concreto', { y, aoLongoX }); };

    // --- fileira que separa a base: quatro prédios, duas ruas e a arcada do meio, com o corredor por cima
    predio(34, -52, 42, -34, 22, C[0], 0, 'lon' + 's'); predio(34, -26, 42, -2.5, 17, C[1], 1, 'lon'); predio(34, 2.5, 42, 26, 26, C[2], 2, 'los'); predio(34, 34, 42, 52, 19, C[3], 1, 'lon');
    q(34, A - LJ, -2.5, 42, A, 2.5, CON, 'concreto', 'concreto'); predio(34, -2.5, 42, 2.5, 15, C[3], 1, 'lo', 7.2);
    q(42, A - LJ, -2.5, 44.2, A, 2.5, CON, 'concreto', 'concreto'); q(44.08, A, -2.5, 44.2, A + 0.95, 2.5, FER, 'metal', 'grade'); q(42, A, -2.5, 44.08, A + 0.95, -2.38, FER, 'metal', 'grade');
    for (const z of [-2.3, 2.3]) q(43.9, 0, z - 0.15, 44.2, A - LJ, z + 0.15, 0x7b8587, 'metal', 'liso');
    escada(s * 43.1, s * 2.5, [0, s], 2.1, 0, A, CON, 'concreto', 0.36, 0.48);
    caixote(s * 38, s * 1.4, 1.1, 1.1, A);
    // --- base: calçada, carros parados, ponto de ônibus e caixas
    carro(46.4, -20, false, 0xc8493a); carro(46.4, 14.5, false, 0x3f7f9a); carro(46.2, 40, false, 0xe6b23f); peca('ponto', s * 50.6, s * -30, 1.4, 2.5, 4.2, 'metal', { s });
    caixote(s * 45.4, s * -40, 1.2, 1.2); caixote(s * 45.6, s * -38.7, 1.0, 1.0); caixote(s * 45, s * 29.4, 1.2, 1.2); barreira(44.6, -30, false); cacamba(43, 21.4, false); canteiro(s * 50, s * 28, 1.8); canteiro(s * 50, s * 3.4, 1.8);

    // --- galeria: dois andares com lojas, escada por dentro e portas para os quatro lados
    const x0 = 12, x1 = 28, z0 = -12, z1 = 12, e = 0.4, GC = s > 0 ? 0xe9dcc0 : 0xcfd9d3, TOP = 7.2;
    parede('z', s * z0, s * z1, s * x0, s * (x0 + e), 0, A - LJ, [px(-9.6, -6.8, 0, 2.7), px(7.6, 10.4, 0, 2.7), px(-4.6, -1.8, 0.95, 2.5)], GC, 'tijolo', 'reboco');
    parede('z', s * z0, s * z1, s * (x1 - e), s * x1, 0, A - LJ, [px(-2, 1, 0, 2.6), px(6, 8.4, 1.0, 2.4)], GC, 'tijolo', 'reboco');
    parede('x', s * (x0 + e), s * (x1 - e), s * z0, s * (z0 + e), 0, A - LJ, [px(18, 21, 0, 2.6), px(14, 16.4, 1.0, 2.4)], GC, 'tijolo', 'reboco');
    parede('x', s * (x0 + e), s * (x1 - e), s * (z1 - e), s * z1, 0, A - LJ, [px(17, 20, 0, 2.6), px(23.4, 26, 1.0, 2.4)], GC, 'tijolo', 'reboco');
    // laje do andar de cima, com o vão da escada
    q(x0, A - LJ, z0, 22.4, A, z1, CON, 'concreto', 'ladrilho'); q(25.4, A - LJ, z0, x1, A, z1, CON, 'concreto', 'ladrilho'); q(22.4, A - LJ, z0, 25.4, A, 2.4, CON, 'concreto', 'ladrilho'); q(22.4, A - LJ, 8.4, 25.4, A, z1, CON, 'concreto', 'ladrilho');
    escada(s * 23.9, s * 2.4, [0, s], 2.4, 0, A, CON, 'ladrilho', 0.36, 0.5);
    q(22.4, A, 2.4, 22.52, A + 0.95, 8.4, FER, 'metal', 'grade'); q(25.28, A, 2.4, 25.4, A + 0.95, 8.4, FER, 'metal', 'grade'); q(22.4, A, 8.28, 25.4, A + 0.95, 8.4, FER, 'metal', 'grade');
    parede('z', s * z0, s * z1, s * x0, s * (x0 + e), A, TOP, [px(-1.4, 1.4, A, 6.2), px(-9.6, -6.4, 4.6, 6.2), px(5.4, 9.6, 4.6, 6.2)], GC, 'tijolo', 'reboco');
    parede('z', s * z0, s * z1, s * (x1 - e), s * x1, A, TOP, [px(-1.4, 1.4, A, 6.2), px(-9, -6, 4.6, 6.2)], GC, 'tijolo', 'reboco');
    parede('x', s * (x0 + e), s * (x1 - e), s * z0, s * (z0 + e), A, TOP, [px(15, 18, 4.6, 6.2), px(21, 24, 4.6, 6.2)], GC, 'tijolo', 'reboco');
    parede('x', s * (x0 + e), s * (x1 - e), s * (z1 - e), s * z1, A, TOP, [px(14.4, 18.4, 4.6, 6.2)], GC, 'tijolo', 'reboco');
    predio(x0, z0, x1, z1, 21, GC, 2, 'lons', TOP); detail.push({ t: 'galeria', s, x0, x1, z0, z1, A, TOP });
    for (const [x, z] of [[17, -4], [17, 4], [22.4, -7]]) q(x - 0.25, 0, z - 0.25, x + 0.25, A - LJ, z + 0.25, 0xf0e8d6, 'concreto', 'liso');
    peca('balcao', s * 14.6, s * 2.4, 1.0, 1.1, 3.2, 'madeira', { c: 0x2f6f63 }); peca('balcao', s * 25.6, s * -8.6, 3.2, 1.1, 1.0, 'madeira', { c: 0x8d4f2c }); caixote(s * 20, s * 8.6, 1.1, 1.1, 0, 'laranja'); caixote(s * 15.2, s * -10.4, 1.1, 1.1);
    caixote(s * 15, s * -4, 1.2, 1.2, A); caixote(s * 26.4, s * 10.4, 1.1, 1.1, A); peca('balcao', s * 18.6, s * 7.6, 3.2, 1.1, 1.0, 'madeira', { y: A, c: 0x5b3a86 }); q(19.4, A, -6, 19.7, TOP, -1.4, 0xf0e8d6, 'tijolo', 'reboco');
    // ponte do corredor até a galeria e passarela sobre a avenida
    q(28, A - LJ, -1.4, 34, A, 1.4, 0xb9b3a6, 'metal', 'liso'); for (const z of [-1.4, 1.28]) q(28, A, z, 34, A + 0.95, z + 0.12, FER, 'metal', 'grade');
    q(0, A - LJ, -1.4, 12, A, 1.4, 0xb9b3a6, 'metal', 'liso'); q(0, A, -1.4, 12, A + 0.95, -1.28, FER, 'metal', 'grade'); q(0, A, 1.28, 9.4, A + 0.95, 1.4, FER, 'metal', 'grade'); q(11.5, A, 1.28, 12, A + 0.95, 1.4, FER, 'metal', 'grade');
    escada(s * 10.45, s * 1.4, [0, s], 1.9, 0, A, CON, 'concreto', 0.36, 0.48); for (const z of [-1.1, 1.1]) q(8.3, 0, z - 0.2, 8.7, A - LJ, z + 0.2, 0x7b8587, 'metal', 'liso');
    // prédio e beco ao norte da galeria; beco de serviço atrás
    predio(12, -26, 27, -16, 28, C[4], 0, 'lons'); cacamba(29, -19, false); cacamba(32.9, 8.6, false); caixote(s * 29, s * -6.4, 1.2, 1.2); caixote(s * 30.2, s * -6.2, 0.95, 0.95); barril(s * 33.2, s * -12.4, 0x6f8a86); caixote(s * 33, s * 16.4, 1.2, 1.2); caixote(s * 13.4, s * -14.6, 1.1, 1.1); barril(s * 25.6, s * -13, 0xc7a04a);
    // --- largo com árvores, banca, trailer de lanche e entrada do metrô
    canteiro(s * 15.4, s * 16.2, 2.2); canteiro(s * 15.4, s * 23, 2.2); canteiro(s * 30, s * 23.6, 2.0); peca('banca', s * 24.6, s * 16.4, 3.2, 2.6, 2.4, 'metal', { s });
    peca('metro', s * 20.6, s * 24, 4.4, 1.15, 2.4, 'concreto', { s }); peca('banco', s * 19, s * 18.4, 2.0, 0.5, 0.6, 'madeira', {}); barraca(s * 28.6, s * 19.6, false, s > 0 ? 0 : 2, s > 0 ? 'coco' : 'laranja');

    // --- estacionamento (norte): laje de carros, com escada para a rua e para a avenida
    q(13, A - LJ, -50, 30, A, -36, CON, 'concreto', 'concreto');
    for (const x of [13.4, 21.5, 29.6]) for (const z of [-49.6, -43, -36.4]) q(x - 0.3, 0, z - 0.3, x + 0.3, A - LJ, z + 0.3, 0xe6b23f, 'concreto', 'concreto');
    q(13, A, -36.2, 20, A + 1, -36, CON, 'concreto', 'concreto'); q(23, A, -36.2, 30, A + 1, -36, CON, 'concreto', 'concreto'); q(29.8, A, -50, 30, A + 1, -36.2, CON, 'concreto', 'concreto'); q(13, A, -50, 29.8, A + 1, -49.8, CON, 'concreto', 'concreto'); q(13, A, -45.8, 13.2, A + 1, -36.2, CON, 'concreto', 'concreto'); q(13, A, -49.8, 13.2, A + 1, -48.2, CON, 'concreto', 'concreto');
    escada(s * 21.5, s * -36, [0, s], 3, 0, A, CON, 'concreto', 0.36, 0.48); escada(s * 13, s * -47, [-s, 0], 2.4, 0, A, CON, 'concreto', 0.36, 0.48);
    carro(17.4, -39.6, false, 0xe9e4d8); carro(25.4, -46.4, false, 0x5a6a78); carro(25.4, -39.4, false, 0xc8493a); carro(17.4, -46.6, false, 0x3f8f6f); caixote(s * 27.8, s * -43, 1.1, 1.1);
    carro(18, -46.2, false, 0x3f7f9a, A); carro(26, -40.6, false, 0xe6b23f, A); barreira(21.5, -43, true, A); barreira(16.4, -39.8, true, A); detail.push({ t: 'estacionamento', s, x0: 13, x1: 30, z0: -50, z1: -36, A });
    q(13, 0, -50, 13.3, 1.1, -48.4, CON, 'concreto', 'concreto'); q(13, 0, -45.4, 13.3, 1.1, -39, CON, 'concreto', 'concreto'); q(24.4, 0, -36.3, 30, 1.1, -36, CON, 'concreto', 'concreto'); caixote(s * 32.4, s * -45, 1.2, 1.2);

    // --- obra (sul): esqueleto de concreto, tapume, areia e grua
    q(13, A - LJ, 41, 30, A, 51, CON, 'concreto', 'concreto'); for (const x of [13.5, 21.5, 29.5]) for (const z of [41.5, 50.5]) { q(x - 0.28, 0, z - 0.28, x + 0.28, A - LJ, z + 0.28, 0xb8b1a2, 'concreto', 'concreto'); q(x - 0.28, A, z - 0.28, x + 0.28, A + 2.9, z + 0.28, 0xb8b1a2, 'concreto', 'concreto'); }
    q(13, A + 2.9, 41, 21.8, A + 3.15, 51, CON, 'concreto', 'concreto');
    escada(s * 17.4, s * 41, [0, -s], 2.2, 0, A, 0xb98f5f, 'madeira', 0.36, 0.48); escada(s * 26, s * 41, [0, -s], 2.2, 0, A, 0xb98f5f, 'madeira', 0.36, 0.48);
    for (const [a, b] of [[13, 16.2], [18.6, 24.8], [27.2, 30]]) q(a, A, 41, b, A + 0.95, 41.1, 0xe6b23f, 'madeira', 'ripas'); for (const x of [13, 29.9]) q(x, A, 41.1, x + 0.1, A + 0.95, 51, 0xe6b23f, 'madeira', 'ripas'); q(13, A, 50.9, 30, A + 0.95, 51, 0xe6b23f, 'madeira', 'ripas');
    q(18, 0, 46.4, 24.6, 2.4, 46.7, 0xc98f6b, 'tijolo', 'tijolo'); q(22, A, 44, 22.3, A + 1.5, 47.6, 0xc98f6b, 'tijolo', 'tijolo');
    peca('tijolos', s * 27.4, s * 48.4, 1.5, 1.25, 1.1, 'tijolo'); peca('tijolos', s * 26.4, s * 46.8, 1.5, 1.25, 1.1, 'tijolo', { y: A }); peca('areia', s * 14.6, s * 37.4, 2.6, 1.0, 2.2, 'terra', {}); peca('sacas', s * 15.6, s * 48.6, 0.95, 1.12, 1.5, 'madeira'); caixote(s * 16.4, s * 47.4, 1.2, 1.2, A);
    q(11.6, 0, 36, 11.75, 2.3, 41.4, s > 0 ? 0x3f8f6a : 0x3f6f9a, 'madeira', 'ripas'); q(11.6, 0, 44.4, 11.75, 2.3, 51.9, s > 0 ? 0x3f8f6a : 0x3f6f9a, 'madeira', 'ripas'); detail.push({ t: 'obra', s, A });
    bx(s * 32 - 1.1, 0, s * 47 - 1.1, s * 32 + 1.1, 9, s * 47 + 1.1, V, 'metal', 'liso', 'oculta'); detail.push({ t: 'grua', x: s * 32, z: s * 47, s }); barril(s * 31.4, s * 39, 0xd8553a);

    // --- ruas e avenida: ônibus, carros, barreiras e canteiro central
    onibus(5.2, -13.4, false, s > 0 ? 0xd8483a : 0x2f7f9a); onibus(2.6, -30, true, s > 0 ? 0xe6b23f : 0x3f8f6a); carro(5.6, 20, false, 0xf0ece2); carro(5.4, 43.4, false, 0x8e5bd6); carro(6.2, -40, false, 0x2f8f8a);
    barreira(3.4, 6.4, true); barreira(6.8, -3.6, true); barreira(1.8, 14.6, false); canteiro(0, s * 21, 1.8); canteiro(0, s * 42.6, 1.8); canteiro(0, s * 9.6, 1.6, false);
    carro(16, -27.4, true, 0x5a6a78); carro(28.4, -32.4, true, 0xc8493a); carro(15, 32.6, true, 0x3f7f9a); carro(27, 27.6, true, 0xe9e4d8); barraca(s * 31.6, s * 31.6, true, 1, 'manga'); caixote(s * 11, s * -34.6, 1.1, 1.1); barreira(32.6, -28, false);
    for (const [x, z, n] of [[9.9, -25.4, 0], [9.9, 34.6, 1], [9.9, 25.2, 2]]) detail.push({ t: 'semaforo', x: s * x, z: s * z, s, n });
    for (const [x, z] of [[10.2, -18], [10.2, 14], [10.2, 40], [29, -26.6], [29, 26.4], [43, -28], [43, 12], [43, 40], [33.4, -4]]) detail.push({ t: 'poste', x: s * x, z: s * z });
    for (const z of [-46, -38, -20, -8, 8, 18, 38, 47]) for (const x of [3, 6]) if (x === 6 || s > 0) detail.push({ t: 'listra', x: s * (x === 6 ? 4.6 : 0.0), z: s * z, w: x === 6 ? 0.14 : 0.01, l: 2.4 });
    detail.push({ t: 'bandeirinhas', a: [s * 12, 7, s * 11], b: [s * 34, 6.4, s * 13] }, { t: 'fios', a: [s * 34, 8.6, s * -20], b: [s * 27, 9.2, s * -22], tenis: true }, { t: 'fios', a: [s * 34, 9.4, s * 9], b: [s * 28, 8.4, s * 6] });
  });
  const spawns = [], wp = [], base = [[48.6, -42], [49.4, -18], [48.8, -8.5], [49.2, 9], [48.8, 19], [48.6, 44]];
  par(spawns, ...base, [31, -16], [30.6, 13], [20, -14], [11.2, 49], [32, -50], [20, -51], [8, -50], [22, 39]);
  par(wp, ...base, [45, -14], [48.5, -30], [48.5, 30.5], [49.5, 37], [45, -25], [45, 0], [48, 2], [43.2, 8.6], [43.1, A, 1.6], [38, A, -0.8], [31, A, 0], [44, -45], [44.4, 34.5], [46, 25.6], [48.4, -36], [48.6, 13.6],
    [38, -30], [38, 30], [38, 0], [31, -30], [31, 34.6], [31, 0], [31, -14], [31, 12.4], [31, -23], [31, 20.6], [24, -30], [22, 30], [12, -30], [11, 29.6], [30.4, 4],
    // galeria embaixo e em cima
    [26.4, -0.4], [19.6, -10.4], [19.5, -14], [18.6, 10.4], [18.5, 13.6], [14, -8.2], [11, -8.2], [14, 9], [11, 9.2], [20, 0.4], [20, 5.6], [15, -1.4], [24, 9.6], [24.4, -4.4], [26.6, 6.6],
    [24, A, 1.2], [21, A, 0.4], [26.8, A, 0], [14, A, 0], [16.6, A, -8.6], [23.6, A, -8.6], [14.4, A, 8.6], [20.6, A, 10.6], [26.8, A, 5], [17, A, 2.6], [6, A, 0], [10.45, A, 0], [10.45, 7.6],
    // largo e avenida
    [18, 21.4], [22, 21.4], [21, 14], [27, 22.6], [28, 14.4], [12.4, 19.6], [10.6, 23.4], [8, 27], [8, 14], [3, 11], [2.6, 3.6], [8, -8], [2.4, -7], [2.2, -20], [8, -20.6], [8, -25], [2.4, 25.6], [8, 33.6], [2.4, 37], [8, 38.6], [8, 47], [2.4, 48.6], [2.6, -36], [2.6, -45], [8.8, -36], [10.6, 0], [4.4, 1.4],
    // estacionamento
    [21.5, -30], [21.5, A, -37.4], [15, A, -47], [6.6, -47], [23, A, -45.4], [28.2, A, -46], [28, A, -37.4], [15.4, A, -42], [21.5, -40], [15.2, -43], [21.6, -46.4], [28, -40.6], [28.2, -47.6], [11, -37.2], [11, -42.4], [32, -40], [32, -48], [15, -51], [27, -51], [24, -34.6], [11, -51],
    // obra
    [17.4, 34.6], [26, 34.6], [17.4, A, 42.4], [26, A, 42.4], [14.8, A, 45], [20.4, A, 48.8], [24.6, A, 48.8], [28.4, A, 44], [20, A, 44], [21.4, 39], [21.4, 44], [15.4, 44], [28, 44], [12.4, 43], [10, 43], [20, 48.6], [25.4, 49.6], [29, 39], [32, 43], [32, 36.6], [14.4, 40]);
  wp.push([0, 0], [0, A, 0]);
  return {
    id: 'centro', name: 'Centro', half: H, ground: 'asfalto', piso: 'centro', sky: 'tarde', boxes, detail, spawns,
    teamSpawns: [null, base.map(([x, z]) => [-x, -z]), base],
    flags: [{ name: 'A', x: -22, y: 0, z: -19.6 }, { name: 'B', x: 0, y: 0, z: 0 }, { name: 'C', x: 22, y: 0, z: 19.6 }],
    waypoints: wp,
  };
}

const MAP_BUILDERS = { vila: buildVila, arena: buildArena, laje: buildLaje, patio: buildPatio, pelo: buildPelo, centro: buildCentro };
export const MAP_LIST = [{ id: 'centro', name: 'Centro' }, { id: 'vila', name: 'Cais da Garoupa' }, { id: 'arena', name: 'Feira do Caju' }, { id: 'laje', name: 'Laje das Pipas' }, { id: 'patio', name: 'Pátio dos Contêineres' }, { id: 'pelo', name: 'Ladeira do Pelô' }];

// Mapa ativo (mutável). Os campos são trocados por setMap; sempre leia WORLD.x na hora de usar.
export const WORLD = { id: '', name: '', half: 40, ground: 'terra', sky: 'dia', boxes: [], spawns: [], teamSpawns: [],
                       flags: [], waypoints: [], cover: [], detail: [] };
export function setMap(id) {
  const m = (MAP_BUILDERS[id] || MAP_BUILDERS.arena)();
  Object.assign(WORLD, { detail: [], cais: false, piso: '' }, m);
  WORLD.cover = computeCover(m.boxes); marcaQuebraveis();
  return WORLD;
}

// ---------- Caixotes que quebram: o servidor conta os acertos e manda quebrar; aqui a caixa só sai da física dos dois lados.
// Só entra caixote solto: nada apoiado nele, nada mais alto encostado (seria degrau de subida) e nenhum caminho de bot por cima.
export const VIDA_CAIXOTE = 110;
function marcaQuebraveis() {
  const B = WORLD.boxes, sobre = (b, q, f) => q[0] < b[3] + f && q[3] > b[0] - f && q[2] < b[5] + f && q[5] > b[2] - f;
  WORLD.quebra = B.filter(b => b[7] === 'madeira' && b[9] === 'ripas' && !b[8] && b[3] - b[0] < 1.5 && b[5] - b[2] < 1.5 && b[4] - b[1] < 1.6
    && !B.some(q => q !== b && q[7] !== 'ar' && ((Math.abs(q[1] - b[4]) < 0.06 && sobre(b, q, -0.02)) || (q[4] > b[4] + 0.2 && q[1] < b[4] + 1.5 && sobre(b, q, 0.7))))
    && !WORLD.waypoints.some(w => w.length > 2 && w[1] > b[4] - 0.5 && w[1] < b[4] + 0.6 && w[0] > b[0] - 0.6 && w[0] < b[3] + 0.6 && w[2] > b[2] - 0.6 && w[2] < b[5] + 0.6));
  WORLD.quebra.forEach((b, i) => { b.q = i; b.fora = false; });
}
// tira o caixote i do mapa; devolve a caixa, ou null se ele não existe ou já tinha quebrado
export function quebraCaixa(i) {
  const b = WORLD.quebra[i]; if (!b || b.fora) return null;
  b.fora = true; WORLD.boxes = WORLD.boxes.filter(q => q !== b); return b;
}
export function consertaCaixas() { const f = WORLD.quebra.filter(b => b.fora); for (const b of f) { b.fora = false; WORLD.boxes.push(b); } return f; }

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
    if (Math.abs(b[4] - y) < 0.05 && x > b[0] - 0.1 && x < b[3] + 0.1 && z > b[2] - 0.1 && z < b[5] + 0.1) return b[9] === 'ladrilho' ? 'liso' : b[7] || 'concreto';
  if (WORLD.id === 'centro') { const ax = Math.abs(x), zz = x > 0 ? z : -z; if (ax > 11.9 && ax < 28 && Math.abs(z) < 12) return 'liso'; if (zz > 36 && ax > 11.8 && ax < 34) return 'terra'; }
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
  return { t: best, mat: hit[7] || 'concreto', n, b: hit };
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
