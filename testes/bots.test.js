// Bots: limites humanos (virada da mira, reação, erro) e diferença real entre dificuldades.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { startWithBots, Client, sleep } = require('./apoio.js');

// Assiste uma partida só de bots e mede pontaria e velocidade da mira.
async function watch(t, level, secs) {
  const { port } = await startWithBots(t, 9, '--modo=ffa', '--mapa=arena', `--dificuldade=${level}`);
  const a = new Client(port, 'A');
  await a.ready();
  const st = { shots: 0, hits: 0, turn: 0, armas: new Set(), dist: [] };
  const last = new Map(), on = a.ws.onmessage;
  a.ws.onmessage = e => {
    on(e);
    const m = JSON.parse(e.data);
    if (m.t === 'fx' && m.i !== a.welcome.id) { st.shots++; st.armas.add(m.w); if (m.m.includes('carne')) st.hits++; }
    if (m.t !== 's') return;
    for (const r of m.p) {
      if (!r[12]) continue;
      const p = last.get(r[0]);
      if (p && p.alive && r[8] && m.ts > p.ts) st.turn = Math.max(st.turn, Math.abs(Math.atan2(Math.sin(r[6] - p.yaw), Math.cos(r[6] - p.yaw))) / Math.max(1 / 30, m.ts - p.ts));
      last.set(r[0], { yaw: r[6], ts: m.ts, alive: r[8] });
    }
    const v = m.p.filter(r => r[12] && r[8]);
    if (v.length > 4) {   // distância média ao vizinho mais próximo: bots amontoados dariam quase zero
      st.dist.push(v.reduce((s, r) => s + Math.min(...v.filter(o => o !== r).map(o => Math.hypot(o[3] - r[3], o[5] - r[5]))), 0) / v.length);
    }
  };
  await sleep(secs * 1000);
  st.acc = st.hits / st.shots;
  st.near = st.dist.reduce((s, d) => s + d, 0) / st.dist.length;
  return st;
}

test('bots erram, viram a mira em velocidade humana, usam armas variadas e a dificuldade muda a pontaria', { timeout: 90000 }, async t => {
  const [f, d] = await Promise.all([watch(t, 'facil', 35), watch(t, 'dificil', 35)]);
  t.diagnostic(`fácil: ${f.shots} tiros, ${(f.acc * 100).toFixed(0)}% no alvo, ${f.turn.toFixed(1)} rad/s, vizinho a ${f.near.toFixed(1)} m`);
  t.diagnostic(`difícil: ${d.shots} tiros, ${(d.acc * 100).toFixed(0)}% no alvo, ${d.turn.toFixed(1)} rad/s, vizinho a ${d.near.toFixed(1)} m`);
  assert.ok(f.shots > 40 && d.shots > 40, 'os bots quase não lutaram');
  assert.ok(d.acc > f.acc * 1.25, 'difícil deveria acertar bem mais que fácil');
  assert.ok(d.acc < 0.65, 'pontaria boa demais para parecer gente');
  assert.ok(f.turn < 5 && d.turn < 12, 'mira virou rápido demais');
  assert.ok(new Set([...f.armas, ...d.armas]).size >= 5, 'pouca variedade de armas');
  assert.ok(f.near > 3, 'bots amontoados');
});

test('bot demora a reagir: quem aparece na frente dele não leva tiro no mesmo instante', { timeout: 130000 }, async t => {
  const { port } = await startWithBots(t, 1, '--modo=ffa', '--mapa=arena');
  const a = new Client(port, 'A');
  await a.ready();
  // de um snapshot a outro o bot passa a olhar para A; mede quanto leva até o primeiro tiro
  let facing = 0, first = 0;
  const on = a.ws.onmessage;
  a.ws.onmessage = e => {
    on(e);
    const m = JSON.parse(e.data), now = performance.now();
    if (m.t === 'fx' && m.i !== a.welcome.id && !first && facing) first = now - facing;
    if (m.t !== 's' || facing) return;
    const b = m.p.find(r => r[12]), me = m.p.find(r => r[0] === a.welcome.id);
    if (!b?.[8] || !me?.[8]) return;
    const { M } = require('./apoio.js'), dx = me[3] - b[3], dz = me[5] - b[5], L = Math.hypot(dx, dz) || 1;
    M.setMap('arena');
    if ((dx * -Math.sin(b[6]) + dz * -Math.cos(b[6])) / L > 0.45 && M.los([b[3], b[4] + 1.6, b[5]], [me[3], me[4] + 1.5, me[5]])) facing = now;
  };
  const t0 = performance.now();
  while (!first && performance.now() - t0 < 110000) { if (a.row()?.[8]) a.state(); await sleep(40); }
  assert.ok(first, 'em 110 s o bot não chegou a atirar: nada foi medido');
  assert.ok(first > 250, `primeiro tiro ${first.toFixed(0)} ms depois de ver o jogador`);
});
