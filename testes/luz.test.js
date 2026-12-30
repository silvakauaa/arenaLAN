// A luz rebatida (npm run luz) é calculada para a geometria de cada mapa: mudou o mapa, tem que calcular de novo.
import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs';
import { WORLD, setMap, MAP_LIST } from '../public/shared/map.js';
import { digital } from '../public/shared/luz.js';
import { gradua } from '../public/js/gradacao.js';
import { CoiceCorpo, COICE } from '../public/js/coice.js';

test('cada mapa tem a luz rebatida calculada para a versão atual', () => {
  for (const m of MAP_LIST) { setMap(m.id); const b = fs.readFileSync(new URL(`../public/assets/luz/${WORLD.id}.luz`, import.meta.url)); assert.equal(b.toString('latin1', 0, 4), 'LUZ1'); assert.equal(b.readUInt32LE(4), digital(WORLD) >>> 0, `${m.id}: rode npm run luz`); }
});
test('a gradação de cor não estraga preto, branco nem a ordem dos cinzas', () => {
  const g = { sombra: [-0.02, 0.01, 0.03], meio: [0, 0, 0], luz: [0.03, 0.01, -0.03], gama: [1, 1, 1], con: 0.25, vib: 0.1, teto: 0.8 };
  assert.ok(Math.max(...gradua([0, 0, 0], g)) < 0.01); assert.ok(Math.min(...gradua([1, 1, 1], g)) > 0.98);
  let ant = -1; for (let i = 0; i <= 20; i++) { const c = gradua([i / 20, i / 20, i / 20], g), l = c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722; assert.ok(l >= ant); ant = l; }
});
test('o coice nunca explode e sempre volta ao lugar, mesmo com o jogo travando', () => {
  for (const id of Object.keys(COICE)) for (const dt of [1 / 144, 1 / 60, 1 / 12, 0.4]) {
    const c = new CoiceCorpo(); for (let i = 0; i < 60; i++) { c.tiro(id); c.passo(dt); assert.ok(Math.abs(c.z) <= 0.13 && Math.abs(c.p) <= 0.34 && Number.isFinite(c.o)); }
    for (let i = 0; i < 400; i++) c.passo(dt); assert.ok(Math.abs(c.z) + Math.abs(c.p) + Math.abs(c.r) + Math.abs(c.o) < 1e-3, `${id} ${dt}`);
  }
});
