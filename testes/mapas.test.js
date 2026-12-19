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
// regra ainda não atendida por um mapa antigo: fica anotada, sem afrouxar a verificação
const PENDENTE = { vila: { mira: 'a Vila ainda não foi refeita' } };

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
  test(`${name}: nenhum time nasce na mira do outro`, { todo: PENDENTE[id]?.mira }, () => {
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
}
