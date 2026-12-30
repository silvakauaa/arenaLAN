// Coice por molas, igual para a arma em 1ª pessoa e para os outros soldados: cada tiro dá um empurrão, a arma recua, sobe, torce
// e volta sozinha. As mãos seguem por IK e os cotovelos e ombros chegam um instante depois.
export class Mola { constructor(k, c) { this.k = k; this.c = c; this.x = this.v = 0; }
  passo(dt, alvo = 0) { const n = Math.ceil(dt / 0.006), h = dt / n; for (let i = 0; i < n; i++) { this.v += (-this.k * (this.x - alvo) - this.c * this.v) * h; this.x += this.v * h; } return this.x; } }
// personalidade por arma: [para trás, sobe o cano, torce, solavanco]
export const COICE = { fuzil: [1, 1, 1], smg: [0.65, 0.6, 1.3], compacta: [0.5, 0.5, 1.5], metralhadora: [1.25, 0.8, 1.2], rajada: [0.9, 0.9, 0.6], escopeta: [2.6, 2.6, 1.6], dmr: [1.8, 1.7, 0.8], sniper: [2.9, 2.4, 1], pistola: [0.9, 2.2, 0.8], revolver: [1.5, 4, 1.2], faca: [0, 0, 0] };
const teto = (v, m) => Math.max(-m, Math.min(m, v));
// corpo inteiro de quem é visto de fora: arma (z, p, y, r) e ombro (o), que é mais pesado e demora mais
export class CoiceCorpo {
  constructor() { this.m = { z: new Mola(260, 20), p: new Mola(210, 16), y: new Mola(190, 15), r: new Mola(170, 13), o: new Mola(95, 13) }; this.z = this.p = this.y = this.r = this.o = 0; }
  tiro(id, r = Math.random) {
    const [a, b, c] = COICE[id] || COICE.fuzil, m = this.m, q = () => 0.8 + r() * 0.4, L = r() - 0.5;
    m.z.v = teto(m.z.v + 1.25 * a * q(), 4); m.p.v = teto(m.p.v + 1.5 * b * q(), 5); m.y.v = teto(m.y.v + L * 1.6 * c, 3); m.r.v = teto(m.r.v + (L + 0.12) * 2.2 * c, 3); m.o.v = teto(m.o.v + 0.75 * a * q(), 2.4);
  }
  passo(dt) { dt = Math.min(dt, 0.1); if (!(dt > 0)) return; const m = this.m; this.z = teto(m.z.passo(dt), 0.13); this.p = teto(m.p.passo(dt), 0.34); this.y = teto(m.y.passo(dt), 0.16); this.r = teto(m.r.passo(dt), 0.2); this.o = teto(m.o.passo(dt), 0.2); }
}
