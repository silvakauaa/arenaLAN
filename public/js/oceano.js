// Mar por espectro de ondas: cada frequência recebe a energia que o vento daria a ela (Phillips) e uma FFT inversa
// soma as 4096 ondas em altura e inclinação. Roda na CPU em 64x64, 20 vezes por segundo, e vai para uma textura que se repete.
// Sem dependências do three na conta, para testes/oceano.test.js conferir a FFT.
export const N = 64;

// FFT inversa 1D no lugar (radix-2), sem normalizar; passo permite varrer colunas
export function ifft(re, im, ini, passo) {
  for (let i = 1, j = 0; i < N; i++) {
    let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b;
    if (i < j) { const a = ini + i * passo, c = ini + j * passo; let t = re[a]; re[a] = re[c]; re[c] = t; t = im[a]; im[a] = im[c]; im[c] = t; }
  }
  for (let len = 2; len <= N; len <<= 1) {
    const h = len >> 1, salto = N / len;
    for (let i = 0; i < N; i += len) for (let k = 0; k < h; k++) {
      const c = COS[k * salto], s = SEN[k * salto], a = ini + (i + k) * passo, b = a + h * passo;
      const x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c;
      re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
    }
  }
}
const COS = Float64Array.from({ length: N / 2 }, (_, i) => Math.cos(2 * Math.PI * i / N)), SEN = Float64Array.from({ length: N / 2 }, (_, i) => Math.sin(2 * Math.PI * i / N));
export function ifft2(re, im) { for (let y = 0; y < N; y++) ifft(re, im, y * N, 1); for (let x = 0; x < N; x++) ifft(re, im, x, N); }

export function criaEspectro({ lado = 48, vento = [7, 4], altura = 0.32, semente = 7 } = {}) {
  let s = semente; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.2831853 * r());
  const V = Math.hypot(...vento), Lv = V * V / 9.81, n2 = N * N;
  const hr = new Float64Array(n2), hi = new Float64Array(n2), kx = new Float64Array(n2), kz = new Float64Array(n2), w = new Float64Array(n2);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, a = x < N / 2 ? x : x - N, b = y < N / 2 ? y : y - N; kx[i] = 6.2831853 * a / lado; kz[i] = 6.2831853 * b / lado;
    const k = Math.hypot(kx[i], kz[i]); if (k < 1e-6 || a === -N / 2 || b === -N / 2) continue;
    const c = (kx[i] * vento[0] + kz[i] * vento[1]) / (k * V), P = Math.exp(-1 / (k * Lv) ** 2) / k ** 4 * c * c * (c < 0 ? 0.25 : 1) * Math.exp(-((k * 0.12) ** 2));
    const e = Math.sqrt(P / 2); hr[i] = gauss() * e; hi[i] = gauss() * e; w[i] = Math.sqrt(9.81 * k);
  }
  const A = [new Float64Array(n2), new Float64Array(n2)], B = [new Float64Array(n2), new Float64Array(n2)], saida = new Float32Array(n2 * 4);
  let ganho = 0;
  // saida: altura, inclinação em x, inclinação em z, espuma
  function passo(t) {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, j = ((N - y) % N) * N + (N - x) % N, c = Math.cos(w[i] * t), q = Math.sin(w[i] * t);
      // h(k,t) = h0(k) e^{iwt} + conj(h0(-k)) e^{-iwt}: garante altura real
      const a = hr[i] * c - hi[i] * q + hr[j] * c - hi[j] * q, b = hr[i] * q + hi[i] * c - hr[j] * q - hi[j] * c;
      A[0][i] = a; A[1][i] = b;                                     // altura
      const sx = -kx[i] * b, sy = kx[i] * a, zx = -kz[i] * b, zy = kz[i] * a;   // i k h
      B[0][i] = sx - zy; B[1][i] = sy + zx;                          // dois campos reais numa FFT só: x + i z
    }
    ifft2(A[0], A[1]); ifft2(B[0], B[1]);
    if (!ganho) { let m = 0; for (let i = 0; i < n2; i++) m += A[0][i] ** 2; ganho = altura / Math.sqrt(m / n2 || 1); }
    for (let i = 0; i < n2; i++) { const h = A[0][i] * ganho, x = B[0][i] * ganho, z = B[1][i] * ganho; saida[i * 4] = h; saida[i * 4 + 1] = x; saida[i * 4 + 2] = z; saida[i * 4 + 3] = Math.max(0, h / altura - 1.1 + Math.hypot(x, z) * 0.6); }
    return saida;
  }
  return { passo, saida, lado };
}
