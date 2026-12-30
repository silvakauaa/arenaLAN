// Áudio: tiros, recarga e passos de gravações reais (ferramentas/sons_reais.py), impactos e balas passando também (sons_impacto.py), facas próprias (ferramentas/sons.py), vozes gravadas (ver CREDITOS.txt), com reserva sintetizada na hora; tiros em camadas, reverb gerado, áudio posicional HRTF, oclusão, passos por superfície.
import { S } from './settings.js';
import { rayWorld } from '../shared/map.js';
import { rand } from './state.js';

let ctx = null, master, bus = {}, reverb, reverbSend, lowHp = null;
const BUF = { voz: {}, bala: {} };
const R = () => ctx.sampleRate;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.connect(ctx.destination);
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(master);
  for (const k of ['fx', 'ui', 'amb']) { bus[k] = ctx.createGain(); bus[k].connect(comp); }
  // reverb: resposta ao impulso gerada (ruído estéreo com decaimento exponencial)
  reverb = ctx.createConvolver();
  const len = Math.floor(R() * 2.2), ir = ctx.createBuffer(2, len, R());
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  reverb.buffer = ir;
  reverbSend = ctx.createGain(); reverbSend.gain.value = 0.5; reverbSend.connect(reverb); reverb.connect(bus.fx);
  buildBuffers();
  carregaGravados();
  setVolumes();
  startAmbience();
}
export function setVolumes() {
  if (!ctx) return;
  master.gain.value = S.volMaster; bus.fx.gain.value = S.volFx; bus.ui.gain.value = S.volUi; bus.amb.gain.value = S.volAmb;
}

// ---------- síntese de buffers
function buffer(dur, fn, ch = 1) {
  const n = Math.floor(R() * dur), b = ctx.createBuffer(ch, n, R());
  for (let c = 0; c < ch; c++) { const d = b.getChannelData(c); fn(d, n, R(), c); }
  return b;
}
// filtro passa-baixa de 1 polo aplicado num array
const onePole = (d, cutoff, sr) => { const a = Math.exp(-2 * Math.PI * cutoff / sr); let y = 0; for (let i = 0; i < d.length; i++) { y = (1 - a) * d[i] + a * y; d[i] = y; } };
// perfis de tiro: crack (agudo), body (grave), thump (Hz), dur, tail
const GUN = [
  { crack: 0.9, body: 1.0, cut: 2400, thump: 95, dur: 0.22, tail: 1.0 },   // fuzil
  { crack: 0.8, body: 0.75, cut: 3200, thump: 120, dur: 0.16, tail: 0.7 },  // smg
  { crack: 0.7, body: 1.4, cut: 1500, thump: 70, dur: 0.38, tail: 1.3 },   // escopeta
  { crack: 1.0, body: 1.1, cut: 2800, thump: 85, dur: 0.26, tail: 1.2 },   // dmr
  { crack: 1.1, body: 1.4, cut: 2200, thump: 65, dur: 0.42, tail: 1.6 },   // sniper
  { crack: 0.85, body: 0.65, cut: 3400, thump: 140, dur: 0.14, tail: 0.6 }, // pistola
  { crack: 0.9, body: 1.2, cut: 2000, thump: 80, dur: 0.24, tail: 1.1 },   // metralhadora
  { crack: 1.0, body: 0.9, cut: 2900, thump: 105, dur: 0.18, tail: 0.9 },  // rajada
  { crack: 0.75, body: 0.6, cut: 3600, thump: 135, dur: 0.12, tail: 0.5 }, // compacta
  { crack: 1.0, body: 1.3, cut: 2300, thump: 75, dur: 0.3, tail: 1.3 },    // revólver
];
function buildBuffers() {
  BUF.gun = GUN.map(g => [0, 1, 2].map(() => buffer(g.dur, (d, n, sr) => {
    const crack = new Float32Array(n), body = new Float32Array(n);
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; crack[i] = w; body[i] = w; }
    onePole(body, g.cut, sr); onePole(body, g.cut, sr);
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const th = Math.sin(2 * Math.PI * g.thump * t * (1 - t * 1.5)) * Math.exp(-t * 28);
      d[i] = crack[i] * Math.exp(-t * 260) * g.crack * 0.9 + body[i] * Math.exp(-t * 4.6 / g.dur) * g.body * 2.2 + th * g.body * 0.9;
    }
  })));
  // fuzil: três camadas somadas (estalo seco, corpo com saturação, mecânica do ferrolho) para bater sem cansar em rajada
  BUF.gun[0] = [0, 1, 2, 3].map(() => buffer(0.3, (d, n, sr) => {
    const corpo = new Float32Array(n), ar = new Float32Array(n);
    for (let i = 0; i < n; i++) { corpo[i] = Math.random() * 2 - 1; ar[i] = corpo[i]; }
    onePole(corpo, 1500, sr); onePole(corpo, 2600, sr); onePole(ar, 5200, sr);
    let fase = 0; const f1 = rand(112, 122), clk = rand(0.034, 0.04);
    for (let i = 0; i < n; i++) {
      const t = i / sr; fase += 2 * Math.PI * (48 + f1 * Math.exp(-t * 42)) / sr;
      const estalo = ar[i] * Math.exp(-t * 190) * 1.5, peito = corpo[i] * (Math.exp(-t * 30) * 3.4 + Math.exp(-t * 11) * 0.5), soco = Math.sin(fase) * Math.exp(-t * 24) * 1.15;
      const k = t - clk, ferro = k > 0 ? (Math.sin(2 * Math.PI * 2350 * k) * 0.5 + Math.sin(2 * Math.PI * 3720 * k) * 0.3 + ar[i] * 0.5) * Math.exp(-k * 150) * 0.2 : 0;
      d[i] = Math.tanh((estalo + peito + soco) * 1.35) * 0.86 + ferro;
    }
  }));
  // com silenciador: sopro curto e a mecânica em primeiro plano
  BUF.mudo = [0, 1, 2].map(() => buffer(0.2, (d, n, sr) => {
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    onePole(d, 1300, sr);
    for (let i = 0; i < n; i++) {
      const t = i / sr, k = t - 0.03;
      d[i] = d[i] * 2.6 * Math.exp(-t * 42) * Math.min(1, t * 900) + Math.sin(2 * Math.PI * 150 * t) * Math.exp(-t * 40) * 0.35
        + (k > 0 ? (Math.sin(2 * Math.PI * 2100 * k) * 0.6 + (Math.random() * 2 - 1) * 0.4) * Math.exp(-k * 130) * 0.24 : 0);
    }
  }));
  // versão distante: só o grave abafado e longo
  BUF.far = buffer(0.9, (d, n, sr) => {
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    onePole(d, 500, sr); onePole(d, 400, sr);
    for (let i = 0; i < n; i++) { const t = i / sr; d[i] *= 3.5 * Math.exp(-t * 6) * Math.min(1, t * 200); }
  });
  BUF.boom = buffer(2.5, (d, n, sr) => {
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    onePole(d, 260, sr); onePole(d, 200, sr);
    for (let i = 0; i < n; i++) { const t = i / sr; d[i] = d[i] * 7 * Math.exp(-t * 2.2) + Math.sin(2 * Math.PI * 45 * t) * Math.exp(-t * 5) * 0.9; }
  });
  const step = (cut, ring, decay, gain) => [0, 1, 2, 3].map(() => buffer(0.14, (d, n, sr) => {
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    onePole(d, cut * rand(0.85, 1.15), sr);
    for (let i = 0; i < n; i++) { const t = i / sr; d[i] = d[i] * Math.exp(-t * decay) * gain + (ring ? Math.sin(2 * Math.PI * ring * t) * Math.exp(-t * 30) * 0.25 : 0); }
  }));
  BUF.step = { concreto: step(1800, 0, 55, 2.2), tijolo: step(1600, 0, 55, 2.2), asfalto: step(1400, 0, 60, 2.2),
               metal: step(3200, 1900, 35, 1.6), madeira: step(700, 420, 45, 2.6), terra: step(900, 0, 40, 2.4) };
  const click = (f, dur, noise) => buffer(dur, (d, n, sr) => { for (let i = 0; i < n; i++) { const t = i / sr; d[i] = (Math.sin(2 * Math.PI * f * t) * 0.6 + (Math.random() * 2 - 1) * noise) * Math.exp(-t * 90); } });
  // recarga: cada peça é uma sequência de batidas [instante, força, tom, ruído] sobre um arrasto de metal ou plástico
  const peca = (dur, batidas, arrasto = []) => buffer(dur, (d, n, sr) => {
    const r = new Float32Array(n); for (let i = 0; i < n; i++) r[i] = Math.random() * 2 - 1; onePole(r, 4200, sr);
    for (let i = 0; i < n; i++) {
      const t = i / sr; let v = 0;
      for (const [a, g, f, q] of batidas) { const k = t - a; if (k > 0) v += g * (Math.sin(2 * Math.PI * f * k) * 0.4 * Math.exp(-k * 85) + Math.sin(2 * Math.PI * f * 2.63 * k) * 0.18 * Math.exp(-k * 120) + r[i] * q * Math.exp(-k * 130)); }
      for (const [a, b, g] of arrasto) if (t > a && t < b) v += r[i] * g * Math.sin(Math.PI * (t - a) / (b - a));
      d[i] = Math.tanh(v * 1.5) * 0.8;
    }
  });
  BUF.magOut = peca(0.2, [[0, 0.7, 1250, 1.1], [0.07, 0.35, 620, 0.7]], [[0.01, 0.15, 0.3]]);
  BUF.magIn = peca(0.2, [[0.0, 0.45, 520, 0.8], [0.055, 1.15, 760, 1.6], [0.09, 0.35, 1900, 0.5]], [[0, 0.06, 0.35]]);
  BUF.rack = peca(0.3, [[0.0, 0.7, 1450, 1.1], [0.12, 1.2, 980, 1.7], [0.15, 0.35, 2300, 0.5]], [[0.01, 0.12, 0.5]]);
  BUF.desliza = buffer(0.6, (d, n, sr) => { for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; onePole(d, 1500, sr); for (let i = 0; i < n; i++) { const t = i / sr; d[i] *= 1.7 * Math.min(1, t * 40) * Math.exp(-t * 5.5); } });
  // coisas que quebram: soma de tinidos (vidro), estalos (madeira), estouro molhado (fruta) e água
  const tinidos = (dur, q, f0, f1, cai, ruido) => buffer(dur, (d, n, sr) => {
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * ruido * Math.exp(-i / sr * 38);
    for (let k = 0; k < q; k++) { const a = Math.floor((k ? Math.random() ** 1.7 * dur * 0.7 : 0) * sr), f = 2 * Math.PI * rand(f0, f1) / sr, g = rand(0.1, 0.3), c = rand(cai * 0.6, cai * 1.5) / sr; for (let i = a; i < n; i++) { const e = Math.exp(-(i - a) * c); if (e < 0.004) break; d[i] += (Math.sin(f * (i - a)) + 0.5 * Math.sin(f * 2.71 * (i - a))) * g * e; } }
    for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i]) * 0.8; });
  BUF.quebra = {
    vidro: [0, 1].map(() => tinidos(0.95, 34, 2300, 7200, 34, 1.1)), trinca: [0, 1].map(() => tinidos(0.22, 5, 2600, 6000, 60, 0.9)), lampada: [0, 1].map(() => tinidos(0.3, 9, 3200, 8200, 55, 1.3)),
    fruta: [0, 1].map(() => buffer(0.2, (d, n, sr) => { for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; onePole(d, rand(700, 1000), sr); for (let i = 0; i < n; i++) { const t = i / sr; d[i] = d[i] * 3.2 * Math.exp(-t * 26) * (0.6 + 0.4 * Math.sin(t * 420)) + Math.sin(2 * Math.PI * (150 - t * 300) * t) * 0.5 * Math.exp(-t * 30); } })),
    agua: [0, 1].map(() => buffer(0.5, (d, n, sr) => { for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; onePole(d, 2600, sr); let ph = 0; for (let i = 0; i < n; i++) { const t = i / sr; ph += 2 * Math.PI * (380 + 900 * t) / sr; d[i] = d[i] * 1.5 * Math.min(1, t * 90) * Math.exp(-t * 11) + Math.sin(ph) * 0.35 * Math.exp(-Math.abs(t - 0.07) * 45); } })),
    caixote: [0, 1].map(() => buffer(0.75, (d, n, sr) => { const r = new Float32Array(n); for (let i = 0; i < n; i++) r[i] = Math.random() * 2 - 1; onePole(r, 2300, sr);
      for (let k = 0; k < 15; k++) { const a = Math.floor((k < 4 ? k * 0.012 : 0.05 + Math.random() ** 1.4 * 0.5) * sr), g = k < 4 ? 1.3 : rand(0.2, 0.6), f = 2 * Math.PI * rand(160, 620) / sr; for (let i = a; i < Math.min(n, a + sr * 0.12); i++) { const t = (i - a) / sr; d[i] += g * (r[i] * 1.7 * Math.exp(-t * 75) + Math.sin(f * (i - a)) * 0.55 * Math.exp(-t * 48)); } } for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] * 1.2) * 0.85; })),
  };
  BUF.lasca = [0, 1, 2].map(() => buffer(0.09, (d, n, sr) => { for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; onePole(d, rand(1800, 3200), sr); for (let i = 0; i < n; i++) d[i] *= 2.2 * Math.exp(-i / sr * 75); }));
  BUF.empty = click(2200, 0.05, 0.3);
  BUF.cloth = buffer(0.3, (d, n, sr) => { for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; onePole(d, 1200, sr); for (let i = 0; i < n; i++) d[i] *= Math.sin(Math.PI * i / n) * 1.2; });
  // acerto: "tuc" curto e seco, que fura o som do próprio tiro sem incomodar
  BUF.hit = buffer(0.09, (d, n, sr) => { for (let i = 0; i < n; i++) { const t = i / sr; d[i] = Math.sin(2 * Math.PI * (950 + 900 * Math.exp(-t * 90)) * t) * Math.exp(-t * 62) * 0.8 + (Math.random() * 2 - 1) * Math.exp(-t * 420) * 0.5; } });
  // cabeça: sininho com dois parciais
  BUF.head = buffer(0.26, (d, n, sr) => { for (let i = 0; i < n; i++) { const t = i / sr; d[i] = (Math.sin(2 * Math.PI * 2093 * t) * 0.5 + Math.sin(2 * Math.PI * 3136 * t) * 0.32 + Math.sin(2 * Math.PI * 5274 * t) * 0.12 * Math.exp(-t * 30)) * Math.exp(-t * 19) + (Math.random() * 2 - 1) * Math.exp(-t * 320) * 0.45; } });
  // eliminação: soco grave e duas notas que sobem (quinta)
  BUF.kill = buffer(0.5, (d, n, sr) => { for (let i = 0; i < n; i++) { const t = i / sr, k = t - 0.07; d[i] = Math.sin(2 * Math.PI * (62 + 120 * Math.exp(-t * 30)) * t) * Math.exp(-t * 17) * 0.95 + Math.sin(2 * Math.PI * 784 * t) * Math.exp(-t * 17) * 0.34 + (k > 0 ? (Math.sin(2 * Math.PI * 1175 * k) * 0.42 + Math.sin(2 * Math.PI * 2350 * k) * 0.14) * Math.exp(-k * 10) * Math.min(1, k * 300) : 0); } });
  BUF.hurt = buffer(0.25, (d, n, sr) => { for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; onePole(d, 300, sr); for (let i = 0; i < n; i++) d[i] *= 4 * Math.exp(-i / sr * 14); });
  BUF.bounce = click(2600, 0.06, 0.3);
  BUF.whistle = buffer(1.6, (d, n, sr) => { let ph = 0; for (let i = 0; i < n; i++) { const t = i / sr, f = 1500 - t * 600; ph += 2 * Math.PI * f / sr; d[i] = Math.sin(ph) * 0.35 * Math.min(1, t * 3); } });
  BUF.chime = buffer(0.5, (d, n, sr) => { for (let i = 0; i < n; i++) { const t = i / sr; d[i] = (Math.sin(2 * Math.PI * 880 * t) + Math.sin(2 * Math.PI * 1320 * t) * (t > 0.1 ? 1 : 0)) * Math.exp(-t * 6) * 0.3; } });
  BUF.tick = click(1800, 0.04, 0.2);
  BUF.beat = buffer(0.35, (d, n, sr) => { for (let i = 0; i < n; i++) { const t = i / sr; const b = (tt) => tt > 0 ? Math.sin(2 * Math.PI * 55 * tt) * Math.exp(-tt * 22) : 0; d[i] = (b(t) + b(t - 0.16) * 0.7) * 1.2; } });
  BUF.wind = buffer(6, (d, n, sr) => { for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; onePole(d, 380, sr); onePole(d, 380, sr);
    for (let i = 0; i < n; i++) d[i] *= (0.6 + 0.4 * Math.sin(2 * Math.PI * i / n)) * 2.2; }, 2);
}

// ---------- arquivos: chegam depois e tomam o lugar do som de reserva; se um falhar, o de reserva continua
// Tiros são gravações de armas de verdade, tratadas por ferramentas/sons_reais.py: 4 variações de perto (quem atira) e 2 a meia distância por arma,
// na ordem de WEAPONS[].sound.
const ARMAS = ['fuzil', 'smg', 'escopeta', 'dmr', 'sniper', 'pistola', 'metralhadora', 'rajada', 'compacta', 'revolver'];
const LONGE = ARMAS.map(() => null), REAL = ARMAS.map(() => false);
// volume de quem atira: arma automática soa mais baixa que a de um tiro só, para a rajada não cansar
const FORCA = [0.6, 0.6, 0.82, 0.74, 0.9, 0.66, 0.6, 0.62, 0.58, 0.8];
// os tiros começam a descer com o menu aberto, antes do primeiro clique liberar o áudio: quando a partida começa, o tiro já é o gravado
const baixados = new Map(), baixa = (n, priority = 'auto') => { if (!baixados.has(n)) baixados.set(n, fetch(`/assets/sons/${n}.ogg`, { priority }).then(r => { if (!r.ok) throw new Error(`${n}: ${r.status}`); return r.arrayBuffer(); })); return baixados.get(n); };
// (um de cada vez e em baixa prioridade, só depois da página pronta: quem entra pelo link da internet não espera por som para ver o menu)
const adianta = async () => { for (const n of [...[1, 2, 3, 4].flatMap(i => ARMAS.map(a => `t_${a}${i}`)), ...[1, 2, 3, 4, 5, 6].map(i => `p_pedra${i}`)]) await baixa(n, 'low').catch(() => {}); };
if (typeof document !== 'undefined') setTimeout(() => (document.readyState === 'complete' ? adianta() : addEventListener('load', adianta, { once: true })), 2500);
let gravou = false;   // já existe tiro gravado: a reserva sintetizada só toca se nenhum arquivo chegou
async function carregaGravados() {
  const um = async n => { const b = await baixa(n).catch(() => { baixados.delete(n); return baixa(n); }); baixados.delete(n); return ctx.decodeAudioData(b); };
  const varios = async (ns, usa) => { try { usa(await Promise.all(ns.map(um))); } catch (e) { console.warn('som de reserva no lugar de', ns[0], e); } };
  const conta = (n, k) => Array.from({ length: k }, (_, i) => n + (i + 1));
  await Promise.all([
    ...ARMAS.map((a, i) => varios([...conta(`t_${a}`, 4), ...conta(`t_${a}_m`, 2)], b => { BUF.gun[i] = b.slice(0, 4); LONGE[i] = b.slice(4); REAL[i] = true; gravou = true; })),
    varios(conta('t_mudo', 3), b => { BUF.mudo = b; }), varios(conta('t_longe', 2), b => { BUF.far = b; }), varios(['t_bomba'], b => { BUF.boom = b[0]; }),
    varios(conta('capsula', 2), b => { BUF.capsula = b; }),
    ...Object.entries({ pedra: 4, madeira: 4, metal: 4, terra: 3 }).map(([k, n]) => varios(conta(`b_${k}`, n), b => { BUF.bala[k] = b; })),
    ...Object.entries({ rico: 3, passa: 3 }).map(([k, n]) => varios(conta(`b_${k}`, n), b => { BUF[k] = b; })),
    varios(conta('b_quique', 3), b => { BUF.bounce = b; }), varios(conta('b_corpo', 4), b => { BUF.hit = b; }), varios(['b_cabeca'], b => { BUF.head = b[0]; }), varios(['b_mata'], b => { BUF.kill = b[0]; }),
    ...Object.entries({ magOut: 'r_tira', magIn: 'r_poe', rack: 'r_ferro', empty: 'r_vazio', pMagOut: 'p_tira', pMagIn: 'p_poe', pRack: 'p_ferro', bomba: 'e_bomba' }).map(([k, n]) => varios([n], b => { BUF[k] = b[0]; })),
    ...Object.entries(VOZES).map(([k, n]) => varios([n], b => { BUF.voz[k] = b[0]; })),
    ...Object.entries({ corte: 3, saca: 2, gira: 3, bate: 2 }).map(([k, n]) => varios(conta(`f_${k}`, n), b => { BUF[k] = b; })), varios(['f_acerto'], b => { BUF.facada = b[0]; }),
    ...Object.entries({ pedra: ['concreto', 'tijolo', 'asfalto'], madeira: ['madeira'], metal: ['metal'], terra: ['terra'], liso: ['liso'], grama: ['grama'] }).map(([n, ks]) => varios(conta(`p_${n}`, 6), b => { for (const k of ks) BUF.step[k] = b; })),
    ...Object.entries({ tick: 'ui_clique', chime: 'ui_confirma', nega: 'ui_nega', abre: 'ui_abre', escolhe: 'ui_escolhe', roleta: 'roleta', moedas: 'moedas' }).map(([k, n]) => varios([n], b => { BUF[k] = b[0]; })),
  ]);
}
// sorteia sem repetir a última: rajada com o mesmo arquivo duas vezes seguidas soa como metralhadora de brinquedo
const ultimo = new WeakMap();
const sorteia = l => { if (!Array.isArray(l)) return l; let i = Math.floor(Math.random() * l.length); if (l.length > 1 && i === ultimo.get(l)) i = (i + 1) % l.length; ultimo.set(l, i); return l[i]; };
// Narrador gravado: WARLORD, de VoiceBosch (CC BY-SA 4.0), e os anúncios de Arkhados, de TripleSnail (CC BY 3.0). Ver CREDITOS.txt.
const VOZES = { primeiro: 'v_primeiro', duplo: 'v_duplo', triplo: 'v_triplo', furia: 'v_furia', vinganca: 'v_vinganca', imparavel: 'v_imparavel', longe: 'v_longe',
  cabeca: 'v_cabeca', final: 'v_final', vitoria: 'v_vitoria', derrota: 'v_derrota', inicio: 'v_inicio', dominando: 'v_dominando', mvp: 'v_mvp', bandeira: 'v_bandeira',
  estocada: 'v_estocada', sequencia: 'v_sequencia', godlike: 'v_godlike', mega: 'v_mega' };
let vozAtual = null;
// toca uma fala gravada; devolve false se ela ainda não carregou (aí o narrador usa a voz do navegador)
export function vozSfx(k, urgente = false) {
  const b = BUF.voz?.[k]; if (!ctx || !b) return false;
  if (vozAtual && !urgente) return true;   // não atropela a fala anterior
  try { vozAtual?.stop(); } catch { }
  const s = play(b, { busName: 'ui', gain: 1.15, rev: 0.12 }); vozAtual = s;
  if (s) s.onended = () => { if (vozAtual === s) vozAtual = null; };
  return true;
}

// ---------- reprodução
let listener = { x: 0, y: 0, z: 0 };
export function setListener(cam) {
  if (!ctx) return;
  const L = ctx.listener, p = cam.position;
  listener = { x: p.x, y: p.y, z: p.z };
  const f = { x: -Math.sin(cam.rotation.y) * Math.cos(cam.rotation.x), y: Math.sin(cam.rotation.x), z: -Math.cos(cam.rotation.y) * Math.cos(cam.rotation.x) };
  if (L.positionX) {
    L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z;
    L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
  } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
}
function play(buf, { pos = null, gain = 1, rate = 1, busName = 'fx', rev = 0, occl = true, ref = 3 } = {}) {
  if (!ctx || !buf) return null;
  const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate;
  const g = ctx.createGain(); g.gain.value = gain;
  let node = src;
  if (pos) {
    // oclusão simples: parede entre o ouvinte e a fonte abafa o som
    const d = [pos[0] - listener.x, pos[1] - listener.y, pos[2] - listener.z], L = Math.hypot(...d) || 1;
    if (occl && L > 1.5 && rayWorld([listener.x, listener.y, listener.z], d.map(v => v / L), L) < L - 0.5) {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; node.connect(lp); node = lp; g.gain.value *= 0.55;
    }
    const pan = ctx.createPanner();
    pan.panningModel = 'HRTF'; pan.distanceModel = 'inverse'; pan.refDistance = ref; pan.rolloffFactor = 1.1; pan.maxDistance = 400;
    if (pan.positionX) { pan.positionX.value = pos[0]; pan.positionY.value = pos[1]; pan.positionZ.value = pos[2]; } else pan.setPosition(...pos);
    node.connect(pan); node = pan;
  }
  node.connect(g); g.connect(bus[busName]);
  if (rev) { const s = ctx.createGain(); s.gain.value = rev; g.connect(s); s.connect(reverbSend); }
  src.start();
  return src;
}
// abafado = silenciador; pente = fração de munição restante (as últimas balas soam mais agudas e secas)
export function shot(w, pos, local, abafado = false, pente = 1) {
  if (!ctx) return;
  const variants = REAL[w] || !gravou ? BUF.gun[w] || BUF.gun[0] : BUF.gun[REAL.indexOf(true)], perfil = GUN[w] || GUN[0];
  const rate = rand(0.975, 1.025) * (local && pente < 0.2 ? 1 + (0.2 - pente) * 0.5 : 1);
  if (abafado) { play(sorteia(BUF.mudo), local ? { gain: 0.6, rate, rev: 0.06 } : { pos, gain: 0.7, rate, rev: 0.1, ref: 2.2 }); return; }
  if (local) {
    play(sorteia(variants), { gain: (FORCA[w] ?? 0.65) * rand(0.94, 1.04), rate, rev: 0.12 * perfil.tail });
    if (w === 2) setTimeout(() => play(BUF.bomba || BUF.rack, { gain: 0.42, rate: rand(0.98, 1.04) }), 300); else if (w === 4) setTimeout(() => play(BUF.rack, { gain: 0.4, rate: rand(0.94, 1) }), 420);   // bomba da escopeta e ferrolho do sniper
    if (w !== 9 && BUF.capsula) setTimeout(() => play(sorteia(BUF.capsula), { gain: 0.09, rate: rand(0.9, 1.15) * (w === 2 ? 0.55 : w === 4 ? 0.8 : 1) }), w === 2 || w === 4 ? 780 : rand(300, 420));   // a cápsula cai no chão (o revólver guarda as dele)
    return;
  }
  const d = Math.hypot(pos[0] - listener.x, pos[2] - listener.z);
  if (d < 45) play(sorteia(d > 10 && LONGE[w]?.length ? LONGE[w] : variants), { pos, gain: 0.95, rate, rev: 0.28 * perfil.tail, ref: 4 });
  if (d > 9) play(sorteia(BUF.far), { pos, gain: Math.min(1, d / 40) * 1.1, rate: rate * (w === 2 || w === 4 ? 0.8 : 1), rev: 0.45, ref: 12 });
}
let pe = false;
export function footstep(mat, pos, vol, local) {
  const list = BUF.step?.[mat] || BUF.step?.concreto;
  if (!list) return;
  // pé esquerdo e direito com timbres diferentes, correndo mais grave e forte; perto de mim entra o farfalhar da roupa e do equipamento
  const b = sorteia(list), lado = (pe = !pe) ? 1.03 : 0.95, r = lado * rand(0.95, 1.05) * (vol >= 1 ? 0.96 : 1.04);
  play(b, local ? { gain: 0.62 * vol, rate: r, rev: 0.04 } : { pos, gain: 1.45 * vol, rate: r, ref: 3, rev: 0.06 });
  if (local && vol > 0.5) play(BUF.cloth, { gain: 0.05 * vol, rate: rand(1.3, 1.7) });
}
export function explosionSound(pos) { play(BUF.boom, { pos, gain: 1.9, rev: 0.8, ref: 10, occl: false }); }
export function whistle(pos) { play(BUF.whistle, { pos, gain: 1.2, ref: 15, occl: false }); }
export function bounce(pos) { play(sorteia(BUF.bounce), { pos, gain: 0.8, rate: rand(0.9, 1.12), ref: 2.5 }); }
export function slideSfx() { play(BUF.desliza, { gain: 0.55, rate: rand(0.95, 1.08) }); }
// bala batendo: o som é do material; em pedra e metal, de vez em quando ela ricocheteia
const TIPO_BALA = { metal: 'metal', madeira: 'madeira', terra: 'terra', grama: 'terra' };
let ultimoImpacto = 0;
export function impactSfx(mat, pos, forca = 1) {
  if (!ctx) return; const t = ctx.currentTime, d = Math.hypot(pos[0] - listener.x, pos[1] - listener.y, pos[2] - listener.z);
  if (d > 45 || t - ultimoImpacto < 0.02) return; ultimoImpacto = t;
  const k = TIPO_BALA[mat] || 'pedra', b = BUF.bala[k]; if (!b) { play(sorteia(BUF.lasca), { pos, gain: 0.5, ref: 3, occl: false }); return; }
  play(sorteia(b), { pos, gain: 0.75 * forca, rate: rand(0.9, 1.12), ref: 4, rev: 0.08, occl: false });
  if (BUF.rico && k !== 'madeira' && k !== 'terra' && Math.random() < (k === 'metal' ? 0.3 : 0.14)) play(sorteia(BUF.rico), { pos, gain: 0.5 * forca, rate: rand(0.88, 1.15), ref: 5, rev: 0.25, occl: false });
}
const FORCA_QUEBRA = { caixote: [1.3, 7], vidro: [0.95, 6], trinca: [0.55, 4], lampada: [0.5, 4], fruta: [0.7, 3], agua: [0.6, 4] };
export function quebraSfx(k, pos) { if (!ctx || !BUF.quebra) return; const [gain, ref] = FORCA_QUEBRA[k]; play(sorteia(BUF.quebra[k]), { pos, gain, ref, rate: rand(0.9, 1.12), rev: 0.14, occl: false }); }
// bala inimiga passando rente: estalo e o ar cortado, do lado por onde ela passou
export function balaPerto(pos, perto = 1) { if (BUF.passa) play(sorteia(BUF.passa), { pos, gain: 0.9 * perto, rate: rand(0.92, 1.1), ref: 2, rev: 0.05, occl: false }); }
// peças da recarga: pistola tem o próprio trio; escopeta usa a bomba no lugar do ferrolho
export function reloadSfx(kind, w = -1) { if (w === 5 || w === 9) kind = { magOut: 'pMagOut', magIn: 'pMagIn', rack: 'pRack' }[kind] || kind; else if (w === 2 && kind === 'rack') kind = 'bomba'; play(BUF[kind] || BUF.tick, { gain: 0.6, rate: rand(0.95, 1.05) }); }
export function hitSfx(kind, tom = 1) {
  play(kind === 'kill' ? BUF.kill : kind === 'head' ? BUF.head : sorteia(BUF.hit), { busName: 'ui', gain: kind === 'body' ? 0.7 : 0.85, rate: (kind === 'body' ? rand(0.97, 1.04) : 1) * tom });
  if (kind === 'kill' && tom > 1.01) play(BUF.head, { busName: 'ui', gain: 0.35, rate: tom * 0.9 });   // sequência: um "ting" a mais por cima
}
export function uiSfx(kind, rate = 1) { play(BUF[kind] || BUF.tick, { busName: 'ui', gain: kind === 'roleta' ? 0.35 : 0.5, rate }); }
export function hurtSfx() { play(BUF.hurt, { gain: 0.8 }); }
// faca: corte no ar, saque, o estalo de cada volta da manobra e as gêmeas batendo uma na outra; coronhada continua no pano
const VOL_FACA = { corte: 0.6, saca: 0.5, gira: 0.32, bate: 0.42 };
export function facaSfx(tipo, pos) { const b = tipo === 'acerto' ? BUF.facada : sorteia(BUF[tipo]); if (!b) return meleeSfx(pos); play(b, pos ? { pos, gain: 0.9, rate: rand(0.95, 1.08), ref: 2.5 } : { gain: VOL_FACA[tipo] ?? 0.7, rate: rand(0.95, 1.07), rev: tipo === 'bate' ? 0.12 : 0 }); }
export function meleeSfx(pos) { play(BUF.cloth, pos ? { pos, gain: 1, rate: 1.7, ref: 2.5 } : { gain: 0.7, rate: 1.7 }); }
export function emptySfx() { play(BUF.empty, { gain: 0.6 }); }
export function clothSfx() { play(BUF.cloth, { gain: 0.35, rate: rand(0.9, 1.1) }); }
// batimento cardíaco com pouca vida
export function setLowHealth(on) {
  if (!ctx) return;
  if (on && !lowHp) { lowHp = setInterval(() => play(BUF.beat, { busName: 'ui', gain: 0.7 }), 850); }
  else if (!on && lowHp) { clearInterval(lowHp); lowHp = null; }
}
function startAmbience() {
  const src = ctx.createBufferSource(); src.buffer = BUF.wind; src.loop = true;
  const g = ctx.createGain(); g.gain.value = 0.25; src.connect(g); g.connect(bus.amb); src.start();
  // tiros distantes ocasionais dão vida ao cenário
  setInterval(() => {
    if (Math.random() < 0.35) {
      const a = rand(0, 6.28), r = 250;
      const n = 1 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) setTimeout(() => play(sorteia(BUF.far), { pos: [listener.x + Math.cos(a) * r, 5, listener.z + Math.sin(a) * r], gain: 0.5, busName: 'amb', ref: 60, occl: false }), i * rand(90, 160));
    }
  }, 7000);
}
