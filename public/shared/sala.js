// Código da sala: o endereço do host na rede local vira um código curto para passar aos amigos (ex.: "K7Q2").
// Regras deste arquivo: sem imports, só "export const" / "export function" (é embutido no .exe).
// Tamanho do código = tipo de rede: 4 letras 192.168.x.y | 5 letras 172.16-31.x.y | 6 letras 10.x.y.z | 10 letras qualquer IP + porta.
// Os bits que sobram guardam um dígito de conferência, para um erro de digitação não mandar ninguém para o endereço errado.
export const PORTA_PADRAO = 3000;
const ALFA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';   // Crockford: sem I, L, O, U

const confere = (v, bits) => { let c = 0x5; for (let k = 0; k < 6; k++) c ^= Math.floor(v / 2 ** (k * 4)) % 16; return c % 2 ** bits; };
// embaralha (permutação afim módulo 2^bits) para códigos vizinhos não parecerem em sequência ("007T", "007V"...)
const A_MIX = 0x2545F4914F6CDn, B_MIX = 0x9E3779B97F4An;
const inverso = (a, m) => { let x = 1n; for (let i = 0; i < 7; i++) x = (x * (2n - a * x)) % m; return (x + m) % m; };   // Newton: vale para m = 2^k com a ímpar
const mistura = (t, bits) => { const m = 1n << BigInt(bits); return Number((BigInt(t) * (A_MIX % m) + B_MIX % m) % m); };
const desmistura = (t, bits) => { const m = 1n << BigInt(bits); return Number((((BigInt(t) - B_MIX % m) % m + m) % m * inverso(A_MIX % m, m)) % m); };
function emLetras(v, n) { v = mistura(v, n * 5); let s = ''; for (let i = 0; i < n; i++) { s = ALFA[v % 32] + s; v = Math.floor(v / 32); } return s; }

export function codigoSala(ip, porta = PORTA_PADRAO) {
  const o = String(ip).split('.').map(Number);
  if (o.length !== 4 || o.some(x => !(x >= 0 && x <= 255))) return '';
  let v, n, sobra;
  if (porta === PORTA_PADRAO && o[0] === 192 && o[1] === 168) { v = o[2] * 256 + o[3]; n = 4; sobra = 4; }
  else if (porta === PORTA_PADRAO && o[0] === 172 && o[1] >= 16 && o[1] < 32) { v = ((o[1] - 16) * 256 + o[2]) * 256 + o[3]; n = 5; sobra = 5; }
  else if (porta === PORTA_PADRAO && o[0] === 10) { v = (o[1] * 256 + o[2]) * 256 + o[3]; n = 6; sobra = 6; }
  else { v = (((o[0] * 256 + o[1]) * 256 + o[2]) * 256 + o[3]) * 65536 + (porta & 65535); n = 10; sobra = 2; }
  return emLetras(v * 2 ** sobra + confere(v, sobra), n);
}
// aceita minúsculas, espaços, hífen e as trocas comuns (O->0, I/L->1); devolve { host, porta } ou null
export function leCodigo(txt) {
  const s = String(txt || '').toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '');
  const sobra = { 4: 4, 5: 5, 6: 6, 10: 2 }[s.length];
  if (!sobra) return null;
  let t = 0; for (const ch of s) { const d = ALFA.indexOf(ch); if (d < 0) return null; t = t * 32 + d; }
  t = desmistura(t, s.length * 5);
  const v = Math.floor(t / 2 ** sobra);
  if (t % 2 ** sobra !== confere(v, sobra)) return null;
  const b = (x, k) => Math.floor(x / 256 ** k) % 256;
  if (s.length === 4) return { host: `192.168.${b(v, 1)}.${b(v, 0)}`, porta: PORTA_PADRAO };
  if (s.length === 5) return { host: `172.${16 + b(v, 2)}.${b(v, 1)}.${b(v, 0)}`, porta: PORTA_PADRAO };
  if (s.length === 6) return { host: `10.${b(v, 2)}.${b(v, 1)}.${b(v, 0)}`, porta: PORTA_PADRAO };
  const ip = Math.floor(v / 65536);
  return { host: [3, 2, 1, 0].map(k => b(ip, k)).join('.'), porta: v % 65536 };
}
// para mostrar: "K7Q2", "AB3-XY7", "ABCDE-FGHJK"
export const mostraCodigo = c => (c.length <= 5 ? c : c.slice(0, Math.ceil(c.length / 2)) + '-' + c.slice(Math.ceil(c.length / 2)));
