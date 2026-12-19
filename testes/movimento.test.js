'use strict';
// O movimento dos soldados precisa parecer de gente: nenhuma junta estala, o pé apoiado não patina, o joelho não inverte
// e a arma aponta para onde o jogador mira. E o atraso da rede não pode virar tranco na tela.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const bancada = import(pathToFileURL(path.join(__dirname, 'bancada.mjs')).href);

const CORRE = new Set(['correr', 'arranca_para', 'vira180_correndo']);   // arma atravessada no peito de propósito
test('nenhuma cena estala, patina ou dobra o joelho ao contrário', async () => {
  const { CENAS, roda } = await bancada;
  for (const c of Object.keys(CENAS)) {
    const r = roda(c), d = `${c}: ${JSON.stringify(r)}`;
    assert.ok(r.graus < 32, `junta estalou em ${d}`);
    assert.ok(r.tremor < 2, `tremor em ${d}`);
    if (c !== 'deslizar') assert.ok(r.patinaMedia < 0.3 && r.patinaP90 < 0.5, `pé patinando em ${d}`);
    assert.equal(r.invertido, 0, `joelho ao contrário em ${d}`);
    assert.ok(r.joelhoMin > 35, `joelho dobrado demais em ${d}`);
    if (!CORRE.has(c)) assert.ok(r.miraErro < 16, `arma longe da mira em ${d}`);
  }
});
test('a 30 quadros por segundo o movimento continua firme', async () => {
  const { roda } = await bancada;
  for (const c of ['andar', 'correr', 'zigue', 'vira180']) { const r = roda(c, 30); assert.ok(r.graus < 63 && r.invertido === 0 && r.patinaMedia < 0.4, JSON.stringify(r)); }
});
test('a faca segue as mesmas regras', async () => {
  const { roda } = await bancada, F = [...require('../public/shared/weapons.js').WEAPONS].findIndex(w => w.id === 'faca');
  for (const c of ['parado', 'correr', 'vira180']) { const r = roda(c, 60, 3, null, F); assert.ok(r.graus < 36 && r.invertido === 0, JSON.stringify(r)); }
});
test('pacotes atrasados ou perdidos não dão tranco na tela', async () => {
  const { interpola: { sampleAt, mostra } } = await bancada;
  const V = 7, pos = t => V * t, chega = [];   // jogador a 7 m/s; 30 pacotes por segundo com atraso irregular e um buraco de 200 ms
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 120; i++) { const t = i / 30; if (t > 2 && t < 2.2) continue; chega.push({ em: t + 0.02 + r() * 0.09, p: { t, x: pos(t), y: 0, z: 0, yaw: 0, pitch: 0, alive: true, ps: 0, lean: 0 } }); }
  const o = { c: null }, buf = []; let pior = 0, volta = 0;
  for (let f = 0; f < 220; f++) {
    const agora = 0.2 + f / 60; while (chega.length && chega[0].em <= agora) buf.push(chega.shift().p);
    const b = sampleAt(buf, agora - 0.1); if (!b) continue;
    const q = mostra(o, b, 1 / 60);
    if (o.c && f > 5) { const d = q.x - o.c.x; pior = Math.max(pior, d); volta = Math.min(volta, d); }
    o.c = q;
  }
  assert.ok(pior < V / 60 * 2.6, `salto de ${pior.toFixed(3)} m num quadro`);
  assert.ok(volta > -0.02, `andou para trás ${volta.toFixed(3)} m`);
});
