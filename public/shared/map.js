// Mapa, armas e física compartilhados entre servidor (Node) e cliente (navegador).
export const ARENA = 40;          // meia-largura da arena
export const EYE = 1.6;           // altura dos olhos
export const GRAVITY = 24;
export const PLAYER_R = 0.35;
export const PLAYER_H = 1.8;
export const STEP = 0.55;         // altura máxima de degrau que sobe andando

// ---------- Rede
export const PROTO = 2;           // versão do protocolo; cliente e servidor precisam bater
export const INTERP_DELAY = 0.1;  // s: outros jogadores são desenhados 100 ms no passado
// s: quanto o servidor pode "voltar no tempo" para validar um tiro. Precisa cobrir INTERP_DELAY + ping:
// 0,35 s aceita ping de até ~250 ms (na LAN o ping costuma ser < 10 ms).
export const MAX_REWIND = 0.35;
export const MAX_SPEED = 10;      // m/s: velocidade horizontal máxima (correndo)

export const PLAYER_COLORS = [0xe63946, 0x457b9d, 0x2a9d8f, 0xf4a261, 0x9b5de5, 0xf15bb5, 0x00bbf9, 0x8ac926];

export const WEAPONS = [
  { name: 'Fuzil',    dmg: 22, head: 1.6, rate: 0.10, mag: 30, reload: 1.8, auto: true,  pellets: 1, spread: 0.012, range: 140, zoom: 55, kick: 0.012 },
  { name: 'Escopeta', dmg: 13, head: 1.3, rate: 0.85, mag: 6,  reload: 2.2, auto: false, pellets: 9, spread: 0.075, range: 45,  zoom: 65, kick: 0.06 },
  { name: 'Sniper',   dmg: 80, head: 2.0, rate: 1.30, mag: 5,  reload: 2.6, auto: false, pellets: 1, spread: 0.09,  range: 300, zoom: 22, kick: 0.08 },
];

export function falloff(w, dist) {
  if (w === 1 && dist > 8) return Math.max(0.3, 1 - (dist - 8) / 30);
  return 1;
}

// ---------- Geometria do mapa: [x0, y0, z0, x1, y1, z1, cor]
const C = {
  wall: 0x6c7a89, plat: 0xf4a261, stair: 0xe9c46a, crate: 0xc68b59, cover: 0x9aa5b1, pillar: 0xef476f,
  bld: [0x2a9d8f, 0xe76f51, 0x8e7dbe, 0x5aa9e6],
};
export const BOXES = [];
const add = (x0, y0, z0, x1, y1, z1, c) =>
  BOXES.push([Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), c]);

function stairs(edge, out, center, width, top, axis, col) {
  const n = Math.round(top / 0.5);
  for (let i = 0; i < n; i++) {
    const h = top - i * 0.5, a0 = edge + out * i, a1 = edge + out * (i + 1);
    if (axis === 'z') add(center - width / 2, 0, a0, center + width / 2, h, a1, col);
    else add(a0, 0, center - width / 2, a1, h, center + width / 2, col);
  }
}

// muros externos
add(-41, 0, -41, 41, 8, -40, C.wall); add(-41, 0, 40, 41, 8, 41, C.wall);
add(-41, 0, -40, -40, 8, 40, C.wall); add(40, 0, -40, 41, 8, 40, C.wall);
// plataforma central com duas escadas
add(-6, 0, -6, 6, 3, 6, C.plat);
stairs(6, 1, 0, 3, 3, 'z', C.stair);
stairs(-6, -1, 0, 3, 3, 'z', C.stair);
// prédios dos cantos com escada voltada para o centro
let bi = 0;
for (const sx of [1, -1]) for (const sz of [1, -1]) {
  const cx = 28 * sx, cz = 28 * sz;
  add(cx - 5, 0, cz - 5, cx + 5, 5, cz + 5, C.bld[bi++]);
  stairs(cx - 5 * sx, -sx, cz, 3, 5, 'x', C.stair);
}
// caixas e pilares espelhados nos 4 quadrantes: [x, z, tamanho, altura, cor]
const Q = [[12, 18, 2, 2, C.crate], [18, 10, 2, 1.2, C.crate], [8, 28, 2, 2, C.crate],
           [30, 12, 2, 2, C.crate], [15, 33, 2, 1.2, C.crate], [10, 10, 1.5, 4, C.pillar]];
for (const [x, z, s, h, c] of Q) for (const sx of [1, -1]) for (const sz of [1, -1])
  add(sx * x - s / 2, 0, sz * z - s / 2, sx * x + s / 2, h, sz * z + s / 2, c);
// muretas de cobertura
for (const s of [1, -1]) {
  add(-1, 0, s * 18, 1, 2.5, s * 26, C.cover);
  add(s * 18, 0, -1, s * 26, 2.5, 1, C.cover);
}

export const SPAWNS = [[35, 0], [-35, 0], [0, 35], [0, -35], [35, 15], [35, -15], [-35, 15], [-35, -15],
                       [20, 20], [-20, 20], [20, -20], [-20, -20]];
export const WAYPOINTS = [...SPAWNS, [12, 0], [-12, 0], [0, 15], [0, -15], [14, 26], [-14, -26]];

// ---------- Física (AABB)
function overlap(x, y, z, b) {
  return x + PLAYER_R > b[0] && x - PLAYER_R < b[3] && y + PLAYER_H > b[1] && y < b[4] &&
         z + PLAYER_R > b[2] && z - PLAYER_R < b[5];
}
function free(x, y, z) {
  for (const b of BOXES) if (overlap(x, y, z, b)) return false;
  return true;
}
// Move p {x,y,z} com velocidade v {x,y,z}; retorna true se está no chão.
export function move(p, v, dt) {
  for (const ax of ['x', 'z']) {
    const d = v[ax] * dt;
    if (!d) continue;
    p[ax] += d;
    const i = ax === 'x' ? 0 : 2;
    for (const b of BOXES) {
      if (!overlap(p.x, p.y, p.z, b)) continue;
      const rise = b[4] - p.y;
      if (rise > 0 && rise <= STEP && free(p.x, b[4], p.z)) { p.y = b[4]; continue; }
      p[ax] = d > 0 ? b[i] - PLAYER_R - 1e-4 : b[i + 3] + PLAYER_R + 1e-4;
      v[ax] = 0;
    }
  }
  let ground = false;
  p.y += v.y * dt;
  for (const b of BOXES) {
    if (!overlap(p.x, p.y, p.z, b)) continue;
    if (v.y <= 0) { p.y = b[4]; ground = true; } else p.y = b[1] - PLAYER_H - 1e-4;
    v.y = 0;
  }
  if (p.y <= 0) { p.y = 0; if (v.y < 0) v.y = 0; ground = true; }
  return ground;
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
  for (const b of BOXES) { const t = rayBox(o, d, b); if (t !== null && t < best) best = t; }
  if (d[1] < 0) { const t = -o[1] / d[1]; if (t < best) best = t; }
  return best;
}
export function playerBoxes(x, y, z) {
  return [
    { head: true,  b: [x - 0.27, y + 1.42, z - 0.27, x + 0.27, y + 1.9, z + 0.27] },
    { head: false, b: [x - 0.4, y, z - 0.4, x + 0.4, y + 1.45, z + 0.4] },
  ];
}
export function los(a, b) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const L = Math.hypot(d[0], d[1], d[2]) || 1e-6;
  const dir = [d[0] / L, d[1] / L, d[2] / L];
  return rayWorld(a, dir, L) >= L - 0.1;
}
