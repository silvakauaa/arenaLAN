// Regras do arsenal: acessórios, silenciador, rajada e faca.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { startServer, startWithBots, Client, sleep, WP, M, duel } = require('./apoio.js');

const up = w => ({ t: 'sh', w, d: [[0, 1, 0]] });   // para cima: não acerta ninguém
const ffa = ['--modo=ffa', '--mapa=arena'];
const fxOf = (seer, shooter) => seer.msgs.filter(m => m.t === 'fx' && m.i === shooter.welcome.id);

test('acessórios: pente, recarga e validação são do servidor', async t => {
  const { port } = await startServer(t, ...ffa);
  const a = new Client(port, 'A', { lo: { p: 0, s: 9, k: 2, a: [1, 0, 2] } }), b = new Client(port, 'B', { lo: { p: 0, a: [99, -1, 'x'] } });
  await Promise.all([a.ready(), b.ready()]);
  assert.deepEqual(a.guns, [[0, 24, 120], [9, 6, 30], [10, 0, 0]], 'pente rápido leva 24 tiros');
  assert.deepEqual(a.msgs.find(m => m.t === 'sp').lo.a, [1, 0, 2]);
  assert.deepEqual(b.msgs.find(m => m.t === 'sp').lo.a, [0, 0, 0], 'acessório inexistente vira o original');
  assert.equal(b.guns[0][1], 30);
  assert.equal(b.row(a.welcome.id)[23], 201);
  // recarga do pente rápido: 2,0 s x 0,75 (com a folga de rede, 1,28 s); a original levaria 1,7 s
  a.send(up(0)); await b.until(() => fxOf(b, a).length === 1, '1º tiro');
  a.send({ t: 'rl', w: 0 }); const t0 = performance.now();
  while (fxOf(b, a).length < 2 && performance.now() - t0 < 2500) { a.send(up(0)); await sleep(20); }
  const dt = (performance.now() - t0) / 1000;
  assert.ok(dt > 1.2 && dt < 1.6, `voltou a atirar em ${dt.toFixed(2)} s`);
});

test('facas: modelo e pintura são validados, vão no snapshot e não mudam as armas', async t => {
  const { port } = await startWithBots(t, 6, ...ffa);
  const a = new Client(port, 'A', { lo: { p: 0, s: 5, a: [1, 0, 2], f: 2, fm: 4 } }), b = new Client(port, 'B', { lo: { p: 0, f: 99, fm: -3 } }), velho = new Client(port, 'C');
  await Promise.all([a.ready(), b.ready(), velho.ready()]);
  const faca = c => b.row(c.welcome.id).slice(24, 26);   // 26 e 27: cartão e título
  assert.deepEqual(faca(a), [2, 4]);
  assert.equal(b.row(a.welcome.id)[23], 201, 'acessórios continuam no 23');
  assert.deepEqual(faca(b), [0, 0], 'faca inexistente vira a primeira');
  assert.deepEqual(faca(velho), [0, 0], 'cliente sem os campos novos');
  assert.deepEqual([a.msgs.find(m => m.t === 'sp').lo.f, a.msgs.find(m => m.t === 'sp').lo.fm], [2, 4]);
  assert.deepEqual(a.guns.at(-1), b.guns.at(-1), 'a faca é a mesma arma para todos');
  const bots = b.snap.p.filter(r => r[12]);
  assert.equal(new Set(bots.map(r => r[24])).size, WP.KNIVES.length, 'os bots usam todas as facas');
  assert.ok(new Set(bots.map(r => r[25])).size >= 5, 'bots com a mesma pintura');
});

test('dados de skins e facas: índices antigos no lugar, campos válidos e efeito liberado cedo', () => {
  assert.deepEqual(WP.KNIVES.map(k => [k.id, k.unlock]), [['piranha', 1], ['karambit', 2], ['butterfly', 4], ['gemeas', 6], ['catavento', 1]]);
  // o navegador guarda o índice: estes não podem mudar de lugar
  assert.deepEqual(WP.SKINS.slice(0, 6).map(s => s.id), ['praca', 'guerranaselva', 'caveira', 'duna', 'pantaneiro', 'saojoao']);
  for (const s of WP.SKINS) assert.ok(fs.existsSync(path.join(__dirname, `../public/assets/modelos/tropa_${s.tropa}.esc`)), `${s.id}: falta o modelo ${s.tropa}`);
  assert.deepEqual(WP.CAMOS.slice(0, 10).map(s => s.id), ['fabrica', 'areia', 'mata', 'colmeia', 'azulejo', 'chiclete', 'fliperama', 'placa', 'ouro', 'trovoada']);
  const pats = ['solido', 'faixas', 'retalhos', 'ondas', 'hexagonos', 'respingos', 'pixels', 'chamas', 'circuito', 'azulejo', 'raios', 'galaxia', 'lava', 'escamas', 'holografico', 'neon', 'cristal', 'plasma', 'aurora', 'ouroliquido', 'glitch', 'onca', 'calcadao', 'cordel', 'xadrez', 'grafite', 'chapas', 'listras', 'carbono', 'marajoara', 'rachado', 'damasco', 'temperado', 'degrade', 'turvo'];
  const fx = ['brasas', 'faiscas', 'petalas', 'vagalumes', 'pixels', 'estrelas'];
  for (const list of [WP.SKINS, WP.CAMOS]) {
    assert.equal(new Set(list.map(s => s.id)).size, list.length, 'id repetido');
    assert.equal(new Set(list.map(s => s.name)).size, list.length, 'nome repetido');   // nas coleções o nome leva variante e nível
    for (const s of list) {
      assert.ok(pats.includes(s.pat) && (!s.fx || fx.includes(s.fx)), s.id);
      assert.ok(['comum', 'rara', 'epica', 'lendaria'].includes(s.rar) && s.unlock >= 1 && s.unlock <= 40, s.id);
      if (s.pat !== 'solido') assert.equal(s.cols.length, 3, s.id);
    }
    assert.ok(list.some(s => s.fx && s.unlock <= 3), 'nada com efeito nos primeiros níveis');
  }
});

test('cano longo mantém o dano mais longe que o silenciador', () => {
  const W = WP.WEAPONS[0], d = 33;
  assert.equal(WP.damageAt(WP.tuned(W, [0, 1, 0]), d), W.dmg[0]);
  assert.ok(WP.damageAt(WP.tuned(W, [0, 2, 0]), d) < WP.damageAt(W, d));
  assert.equal(WP.tuned(WP.WEAPONS[5], [1, 1, 1]), WP.WEAPONS[5], 'secundária não recebe acessório');
});

test('dano usa a arma com acessórios: com silenciador a SMG enfraquece antes', async t => {
  const { a, v, yaw } = await duel(t, ffa, { p: 1, a: [0, 2, 0] });
  // afasta A até quase 12 m com linha livre (a SMG perde dano depois de 12 m; silenciada, depois de 9,6 m)
  const { x, y, z } = v.pos;
  let spot = null;
  for (let k = 0; k < 64 && !spot; k++) {
    const g = k / 64 * Math.PI * 2, px = x + Math.sin(g) * 11.9, pz = z + Math.cos(g) * 11.9;
    if (M.free(px, y + 0.05, pz) && M.los([px, y + 1.6, pz], [x, y + 1.15, z]) && Math.abs(px) < M.WORLD.half && Math.abs(pz) < M.WORLD.half) spot = [px, pz];
  }
  assert.ok(spot, 'sem linha livre de 11 m');
  await a.walkTo(...spot);
  a.state(yaw, 0, 1); await sleep(450);
  const tx = x - a.pos.x, ty = y + 1.15 - (a.pos.y + 1.6), tz = z - a.pos.z, L = Math.hypot(tx, ty, tz);
  a.send({ t: 'sh', w: 1, d: [[tx / L, ty / L, tz / L]] });
  const hm = await a.got('hm');
  assert.equal(hm.p, 'torso');
  const cheio = WP.WEAPONS[1].dmg[0]; assert.ok(hm.d < cheio && hm.d >= cheio - 3, `dano ${hm.d} a 11 m`);
});

test('silenciador não marca no radar; a secundária continua marcando', async t => {
  const { port } = await startServer(t, ...ffa);
  const a = new Client(port, 'A', { lo: { p: 0, s: 5, a: [0, 2, 0] } }), b = new Client(port, 'B');
  await Promise.all([a.ready(), b.ready()]);
  const seen = async () => { await sleep(150); return !!(b.row(a.welcome.id)[18] & 2); };
  a.send(up(0)); await b.until(() => fxOf(b, a).length === 1, 'tiro silenciado');
  assert.equal(await seen(), false);
  assert.equal(fxOf(b, a)[0].q, 1);
  a.send(up(5)); await b.until(() => fxOf(b, a).length === 2, 'tiro de pistola');
  assert.equal(await seen(), true);
});

test('rajada: três tiros rápidos e pausa; martelar não passa da taxa', async t => {
  const { port } = await startServer(t, ...ffa);
  const a = new Client(port, 'A', { lo: { p: 7, a: [0, 0, 1] } }), b = new Client(port, 'B');
  await Promise.all([a.ready(), b.ready()]);
  const times = [], on = b.ws.onmessage;
  b.ws.onmessage = e => { if (e.data.includes('"t":"fx"')) times.push(performance.now() / 1000); on(e); };
  const t0 = performance.now();
  while (performance.now() - t0 < 2500) { a.send(up(7)); await sleep(6); }
  await sleep(120);
  const W = WP.WEAPONS[7], ideal = 2.5 / (2 * W.rate + W.burstGap) * 3;
  assert.ok(times.length >= ideal - 4 && times.length <= ideal + 3.5, `${times.length} tiros, ideal ${ideal.toFixed(1)}`);
  // a pausa aparece de três em três
  const big = times.slice(1).map((x, i) => (x - times[i] > 0.15 ? i + 1 : 0)).filter(Boolean);
  assert.ok(big.length >= 4 && big.every(i => i % 3 === 0), `pausas depois dos tiros ${big}`);
});

test('faca: 55 de frente, elimina pelas costas, golpe mais rápido que a coronhada e não dispara', async t => {
  const { a, v, yaw, back } = await duel(t, ffa, { p: 0, s: 5 });
  const hits = () => a.msgs.filter(m => m.t === 'hm');
  v.state(back); a.state(yaw, 0, 10); await sleep(450);
  a.send({ t: 'sh', w: 10, d: [[0, 1, 0]] }); await sleep(120);
  assert.equal(v.msgs.filter(m => m.t === 'fx').length, 0, 'a faca disparou');
  assert.equal(v.row(a.welcome.id)[9], 10, 'faca na mão no snapshot');
  const t0 = performance.now();
  a.send({ t: 'ml' }); await a.until(() => hits().length === 1, 'facada');
  assert.equal(hits()[0].d, 55);
  v.state(yaw); await sleep(400);   // vira de costas
  while (!v.msgs.some(m => m.t === 'kill') && performance.now() - t0 < 2000) { a.send({ t: 'ml' }); await sleep(15); }
  const dt = performance.now() - t0;
  assert.equal(v.msgs.find(m => m.t === 'kill')?.w, 10);
  assert.ok(dt > 480 && dt < 740, `segundo golpe em ${dt.toFixed(0)} ms`);
});
