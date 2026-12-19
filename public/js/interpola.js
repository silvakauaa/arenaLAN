// Posição dos outros jogadores entre um pacote e outro. Pacote atrasado: segue em frente por um instante e depois
// se ajusta aos poucos, em vez de congelar e saltar. Sem dependências, para os testes poderem medir.
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2; return d; };
const ADIANTA = 0.16;   // s: até quanto se prevê além do último pacote
export function sampleAt(buf, rt) {
  if (!buf.length) return null;
  if (rt <= buf[0].t) return buf[0];
  const last = buf[buf.length - 1];
  if (rt >= last.t) {
    const a = buf[buf.length - 2], d = a ? last.t - a.t : 0;
    if (!a || d <= 0 || !last.alive || !a.alive || d > 0.3) return last;
    const vx = (last.x - a.x) / d, vz = (last.z - a.z) / d;
    if (Math.hypot(vx, vz) > 14 || Math.hypot(vx, vz) < 0.3) return last;
    const k = Math.min(rt - last.t, ADIANTA), f = k - k * k / (2 * ADIANTA);   // a velocidade prevista cai até zero
    return { ...last, x: last.x + vx * f, z: last.z + vz * f, previsto: true };
  }
  for (let i = buf.length - 2; i >= 0; i--) {
    const a = buf[i], b = buf[i + 1];
    if (a.t > rt) continue;
    if (a.alive !== b.alive || Math.hypot(b.x - a.x, b.z - a.z) > 6) return rt - a.t < (b.t - a.t) / 2 ? a : b;
    const f = (rt - a.t) / Math.max(1e-6, b.t - a.t);
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f, yaw: a.yaw + angDiff(a.yaw, b.yaw) * f,
             pitch: a.pitch + (b.pitch - a.pitch) * f, alive: b.alive, ps: f < 0.5 ? a.ps : b.ps, lean: a.lean + (b.lean - a.lean) * f };
  }
  return last;
}
// o: { c (última posição mostrada), previsto, erro [x,z] }. Devolve a posição a mostrar, sem degrau depois de uma previsão.
export function mostra(o, s, dt) {
  const e = (o.erro ||= [0, 0]);
  if (o.previsto && !s.previsto && o.c && s.alive && o.c.alive) {
    const dx = o.c.x + (o.vx || 0) * dt - s.x, dz = o.c.z + (o.vz || 0) * dt - s.z;
    if (Math.hypot(dx, dz) < 1.6) { e[0] = dx; e[1] = dz; } else e[0] = e[1] = 0;
  }
  o.previsto = !!s.previsto;
  const k = Math.exp(-9 * dt); e[0] *= k; e[1] *= k;
  if (!s.alive || (o.c && !o.c.alive)) e[0] = e[1] = 0;
  const r = e[0] || e[1] ? { ...s, x: s.x + e[0], z: s.z + e[1] } : s;
  if (o.c && dt > 0) { o.vx = (r.x - o.c.x) / dt; o.vz = (r.z - o.c.z) / dt; if (Math.hypot(o.vx, o.vz) > 14) o.vx = o.vz = 0; }
  return r;
}
