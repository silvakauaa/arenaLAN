const test = require('node:test'), assert = require('node:assert');
const mod = import('../public/js/oceano.js');
test('FFT inversa bate com a soma direta', async () => {
  const { N, ifft } = await mod, re = Float64Array.from({ length: N }, (_, i) => Math.sin(i * 1.7)), im = Float64Array.from({ length: N }, (_, i) => Math.cos(i * 0.9)), a = re.slice(), b = im.slice();
  ifft(a, b, 0, 1);
  for (let x = 0; x < N; x++) { let s = 0, q = 0; for (let k = 0; k < N; k++) { const f = 2 * Math.PI * k * x / N; s += re[k] * Math.cos(f) - im[k] * Math.sin(f); q += re[k] * Math.sin(f) + im[k] * Math.cos(f); } assert.ok(Math.abs(s - a[x]) < 1e-9 && Math.abs(q - b[x]) < 1e-9); }
});
test('inclinação do mar é a derivada da altura', async () => {
  const { N, criaEspectro } = await mod, e = criaEspectro(), s = e.passo(3.2), d = e.lado / N; let erro = 0, total = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const h = k => s[(y * N + (x + k + N) % N) * 4], num = (8 * (h(1) - h(-1)) - (h(2) - h(-2))) / (12 * d); erro += (num - s[(y * N + x) * 4 + 1]) ** 2; total += num ** 2; }
  assert.ok(total > 0 && erro / total < 0.05, `erro ${erro / total}`);
});
test('altura média das ondas é a pedida', async () => {
  const { N, criaEspectro } = await mod, s = criaEspectro({ altura: 0.3 }).passo(0); let m = 0; for (let i = 0; i < N * N; i++) m += s[i * 4] ** 2;
  assert.ok(Math.abs(Math.sqrt(m / N / N) - 0.3) < 1e-6);
});
