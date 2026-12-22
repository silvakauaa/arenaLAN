'use strict';
// Regras que todo mapa precisa cumprir: ninguém nasce dentro da parede nem na mira do inimigo, e os bots chegam a todo lugar.
const test = require('node:test');
const assert = require('node:assert/strict');
const { M } = require('./apoio.js');

const ponto = p => (p.length > 2 ? { x: p[0], y: p[1], z: p[2] } : { x: p[0], y: 0, z: p[1] });
// mesma caminhada que o servidor usa para ligar os pontos (buildNav)
function anda(a, b) {
  const p = { ...a }, v = { x: 0, y: 0, z: 0 }, total = Math.hypot(b.x - a.x, b.z - a.z);
  for (let i = 0; i < total / 0.4 + 15; i++) {
    const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz);
    if (d < 0.6) return Math.abs(p.y - b.y) < 1.2;
    const ox = p.x, oz = p.z;
    v.x = dx / d * 5; v.z = dz / d * 5; v.y -= M.GRAVITY * 0.08;
    M.move(p, v, 0.08);
    if (Math.hypot(p.x - ox, p.z - oz) < 0.05) return false;
  }
  return false;
}
// ligações conferidas na ida e na volta: cair de uma laje não conta como caminho de volta
function grafo(nos) {
  return nos.map((a, i) => nos.flatMap((b, j) => (i !== j && Math.hypot(a.x - b.x, a.z - b.z) < 30 && anda(a, b) ? [j] : [])));
}
function alcanca(arestas, de) {
  const visto = new Set(de), fila = [...de];
  while (fila.length) for (const j of arestas[fila.pop()]) if (!visto.has(j)) { visto.add(j); fila.push(j); }
  return visto;
}
// todo lugar onde dá para ficar de pé, de meio em meio metro; "sobe" = degrau andando (0,55) ou borda escalável (1,65)
const PASSO = 0.5;
function pisos(w) {
  const n = Math.round(2 * w.half / PASSO), lista = [], col = new Map();
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
    const x = -w.half + i * PASSO, z = -w.half + j * PASSO, ys = new Set([0]);
    for (const b of w.boxes) if (x + 0.35 > b[0] && x - 0.35 < b[3] && z + 0.35 > b[2] && z - 0.35 < b[5]) ys.add(b[4]);
    const aqui = [...ys].filter(y => M.free(x, y + 0.001, z)).map(y => ({ i, j, x, y, z }));
    for (const c of aqui) { c.id = lista.length; lista.push(c); }
    if (aqui.length) col.set(i + ',' + j, aqui);
  }
  const liga = sobe => lista.map(c => [[1, 0], [-1, 0], [0, 1], [0, -1]].flatMap(([a, b]) => {
    const viz = col.get((c.i + a) + ',' + (c.j + b)) || [], pousa = Math.max(-1, ...viz.filter(d => d.y <= c.y + 0.01).map(d => d.y));
    return viz.filter(d => (d.y > c.y ? d.y - c.y <= sobe + 1e-6 && (d.y - c.y < 0.56 || M.free(c.x, d.y + 0.001, c.z)) : d.y === c.y || (d.y === pousa && M.free(d.x, c.y + 0.001, d.z)))).map(d => d.id);
  }));
  const perto = p => lista.reduce((m, c) => { const d = Math.hypot(c.x - p.x, c.z - p.z) + Math.abs(c.y - p.y) * 3; return d < m[0] ? [d, c.id] : m; }, [1e9, -1])[1];
  return { lista, liga, perto };
}
function passos(arestas, de, fora) {
  const D = new Int32Array(arestas.length).fill(-1), pai = new Int32Array(arestas.length).fill(-1), fila = [...de];
  for (const i of de) D[i] = 0;
  for (let k = 0; k < fila.length; k++) for (const j of arestas[fila[k]]) if (D[j] < 0 && !fora?.[j]) { D[j] = D[fila[k]] + 1; pai[j] = fila[k]; fila.push(j); }
  return { D, pai };
}
const inverte = ar => { const r = ar.map(() => []); ar.forEach((l, i) => l.forEach(j => r[j].push(i))); return r; };

for (const { id, name } of M.MAP_LIST) {
  const usa = () => M.setMap(id);
  test(`${name}: pontos de nascimento, de passagem e bandeiras ficam livres`, () => {
    const w = usa();
    for (const [nome, lista] of [['nascimento', w.spawns], ['nascimento Falcões', w.teamSpawns[1]], ['nascimento Lobos', w.teamSpawns[2]], ['passagem', w.waypoints]])
      for (const p of lista.map(ponto)) {
        assert.ok(M.free(p.x, p.y + 0.02, p.z), `${nome} em [${p.x}, ${p.y}, ${p.z}] está dentro de algo`);
        assert.ok(Math.max(Math.abs(p.x), Math.abs(p.z)) < w.half, `${nome} em [${p.x}, ${p.z}] está fora do mapa`);
      }
    assert.equal(w.flags.length, 3);
    for (const f of w.flags) assert.ok(M.free(f.x, f.y + 0.02, f.z), `bandeira ${f.name} está dentro de algo`);
  });
  test(`${name}: dos pontos de nascimento se chega a todos os pontos, e de todos se volta`, () => {
    const w = usa(), nasce = [...w.spawns, ...w.teamSpawns[1], ...w.teamSpawns[2]].map(ponto), nos = [...w.waypoints.map(ponto), ...nasce];
    const ar = grafo(nos), n0 = w.waypoints.length;
    const volta = nos.map(() => []); ar.forEach((l, i) => l.forEach(j => volta[j].push(i)));
    for (const [arestas, txt] of [[ar, 'não se chega a'], [volta, 'não se sai de']]) {
      const ok = alcanca(arestas, [n0]);
      const fora = nos.filter((_, i) => !ok.has(i)).map(p => `[${p.x}, ${p.y}, ${p.z}]`);
      assert.deepEqual(fora, [], `${txt} ${fora.join(' ')}`);
    }
  });
  test(`${name}: as escadas sobem de verdade, sem prender no último degrau`, () => {
    const nos = usa().waypoints.map(ponto), perto = (a, b) => b.y - a.y > 1 && Math.hypot(a.x - b.x, a.z - b.z) < 14;
    const tops = nos.filter(b => b.y > 2.2 && nos.some(a => perto(a, b) && anda(a, b)));
    assert.ok(tops.length >= 6, `só ${tops.length} lugares altos alcançados direto de baixo`);
  });
  test(`${name}: nenhum time nasce na mira do outro`, () => {
    const w = usa(), ruins = [];
    for (const a of w.teamSpawns[1].map(ponto)) for (const b of w.teamSpawns[2].map(ponto))
      for (const ha of [0.5, 1.05, 1.6]) for (const hb of [0.5, 1.05, 1.6])
        if (M.los([a.x, a.y + ha, a.z], [b.x, b.y + hb, b.z])) ruins.push(`[${a.x}, ${a.z}]→[${b.x}, ${b.z}]`);
    assert.deepEqual([...new Set(ruins)], []);
  });
  test(`${name}: há cobertura perto dos caminhos`, () => {
    const w = usa(), livres = w.cover.filter(c => M.free(c[0], 0.02, c[1]));
    assert.equal(livres.length, w.cover.length);
    assert.ok(livres.length >= 20, `só ${livres.length} pontos de cobertura`);
  });
  test(`${name}: de qualquer lugar se volta, e ninguém sai do mapa`, () => {
    const w = usa(), { lista, liga, perto } = pisos(w), ar = liga(1.65), base = [perto(ponto(w.teamSpawns[1][0]))];
    const ida = passos(ar, base).D, volta = passos(inverte(ar), base).D;
    const presos = lista.filter(c => ida[c.id] >= 0 && volta[c.id] < 0).map(c => `[${c.x}, ${c.y}, ${c.z}]`);
    assert.deepEqual(presos, [], 'lugares de onde não se sai');
    // anda, corre e pula contra os limites a partir de cada piso alto e de cada canto do chão
    for (const c of lista) if (ida[c.id] >= 0 && (Math.max(Math.abs(c.x), Math.abs(c.z)) > w.half - 1.5 || c.y > 4) && c.id % 3 === 0) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const p = { x: c.x, y: c.y + 0.01, z: c.z }, v = { x: dx * 9, y: 9, z: dz * 9 };
      for (let k = 0; k < 30; k++) { v.x = dx * 9; v.z = dz * 9; v.y -= M.GRAVITY * 0.05; M.move(p, v, 0.05); }
      assert.ok(Math.max(Math.abs(p.x), Math.abs(p.z)) < w.half && p.y > -0.1, `saiu do mapa a partir de [${c.x}, ${c.y}, ${c.z}]`);
    }
  });
  test(`${name}: três rotas separadas entre as bases e bandeiras equilibradas`, () => {
    const w = usa(), { lista, liga, perto } = pisos(w), ar = liga(0.55), bases = [1, 2].map(t => w.teamSpawns[t].map(p => perto(ponto(p))));
    // acha um caminho, interdita 1,5 m para cada lado dele (menos perto das bases) e procura outro
    const fora = new Uint8Array(lista.length), livre = Math.abs(lista[bases[0][0]].x) * 0.72;
    let rotas = 0;
    while (rotas < 3) {
      const { D, pai } = passos(ar, bases[0], fora), fim = bases[1].filter(i => D[i] >= 0).sort((a, b) => D[a] - D[b])[0];
      if (fim === undefined) break;
      rotas++;
      for (let c = fim; c >= 0; c = pai[c]) { const q = lista[c]; if (Math.abs(q.x) < livre) for (const d of lista) if (Math.abs(d.y - q.y) < 2 && Math.hypot(d.x - q.x, d.z - q.z) < 1.5) fora[d.id] = 1; }
    }
    assert.equal(rotas, 3, `só ${rotas} rotas separadas`);
    const [[ao, al], [bo, bl], [co, cl]] = w.flags.map(f => bases.map(b => passos(ar, b).D[perto(f)] * PASSO));
    assert.ok(Math.abs(bo - bl) <= 3, `B fica a ${bo} m de um time e ${bl} m do outro`);
    assert.ok(Math.abs(ao - cl) <= 4 && Math.abs(al - co) <= 8, `A: ${ao} e ${al} m; C: ${co} e ${cl} m`);
  });
}
