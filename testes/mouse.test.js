'use strict';
// O salto falso do mouse não pode girar a câmera; giro rápido de verdade não pode ser comido.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const mod = import(pathToFileURL(path.join(__dirname, '..', 'public', 'js', 'mouse.js')).href);

async function anda(seq, passo = 8, quadro = 16) {
  const f = (await mod).criaFiltro(); let x = 0, y = 0, t = 1000;
  for (const [dx, dy] of seq) { const r = f.passa(dx, dy, t += passo, quadro); x += r[0]; y += r[1]; }
  return { x, y, f };
}
test('salto isolado é jogado fora e o resto do movimento fica', async () => {
  for (const salto of [[-683, 0], [900, -400], [0, 540], [300, 0]]) {
    const seq = Array.from({ length: 20 }, () => [6, 1]); seq.splice(10, 0, salto);
    const r = await anda(seq);
    assert.equal(r.x, 120, `salto ${salto}`); assert.equal(r.y, 20); assert.equal(r.f.descartados, 1);
  }
});
test('salto com o mouse parado também é jogado fora', async () => {
  const r = await anda([[0, 0], [-800, 20], [0, 1], [1, 0]]);
  assert.deepEqual([r.x, r.y], [1, 1]);
});
test('giro rápido que acelera passa inteiro', async () => {
  const seq = [4, 15, 45, 110, 220, 330, 360, 300, 160, 60, 10].map(v => [v, v * 0.1]), soma = seq.reduce((s, v) => s + v[0], 0);
  assert.equal((await anda(seq, 16)).x, soma);
});
test('giro que já começa forte chega inteiro, só um evento depois', async () => {
  assert.equal((await anda([[260, 0], [300, 5], [240, 0], [80, 0]], 16)).x, 880);
});
test('tela travada junta movimento: não é descartado', async () => {
  assert.equal((await anda([[10, 0], [400, 0], [8, 0]], 60, 60)).x, 418);
});
test('logo ao prender o ponteiro, o salto até o centro não conta', async () => {
  const f = (await mod).criaFiltro(); f.prende(1000);
  assert.deepEqual(f.passa(150, 90, 1020), [0, 0]);
  assert.deepEqual(f.passa(5, 2, 1200), [5, 2]);
});
