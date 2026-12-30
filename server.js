// Servidor do Arena LAN: HTTP estático + WebSocket (implementação própria, sem dependências) + lógica da partida.
// O servidor é autoritativo: decide acertos (com lag compensation), dano, explosões, placar, modos e bots.
'use strict';
const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const os = require('node:os');
const dgram = require('node:dgram');
const zlib = require('node:zlib');
const { execFile, exec, spawn: abreProcesso } = require('node:child_process');

/*INLINE*/ const M = require('./public/shared/map.js');
/*INLINE*/ const WP = require('./public/shared/weapons.js');
/*INLINE*/ const SALA = require('./public/shared/sala.js');
const { WORLD, setMap, MAP_LIST, POSTURES, PROTO, MAX_REWIND, MAX_SPEED, GRAVITY, PLAYER_COLORS, TEAM_NAMES,
        move, free, rayWorld, rayWorldHit, rayBox, playerBoxes, los, stepGrenade, quebraCaixa, VIDA_CAIXOTE } = M;
const { WEAPONS, PRIMARIES, SECONDARIES, KNIFE, KNIVES, GUNGAME, ATTACHMENTS, tuned, isQuiet, GRENADES, GRENADE_SPEED, MELEE, PERKS, STREAKS, SKINS, CAMOS, CARTOES, TITULOS, SPRAYS, damageAt, partMult, reloadTime, reserveFor } = WP;

// ---------- Configuração (argumentos: porta bots dificuldade) ou arena-config.json ao lado do exe
let sea = null;
try { sea = require('node:sea'); if (!sea.isSea()) sea = null; } catch { sea = null; }
const BASE_DIR = sea ? path.dirname(process.execPath) : __dirname;
let cfg = {};
try { cfg = JSON.parse(fs.readFileSync(path.join(BASE_DIR, 'arena-config.json'), 'utf8')); } catch { /* opcional */ }
// no .exe, argv[1] pode ser o próprio programa, escrito como a pessoa digitou (ArenaLAN, .\\ArenaLAN.exe, caminho com /)
const progName = p => path.basename(p || '').toLowerCase().replace(/\.exe$/, '');
const rawArgs = process.argv.slice(sea && progName(process.argv[1]) !== progName(process.execPath) ? 1 : 2);
const args = rawArgs.filter(a => !a.startsWith('--'));
const argVal = k => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').split('=')[1];
const PORT = Number(args[0] || cfg.porta || process.env.PORT || 3000) || 3000;
const NBOTS = Math.max(0, Math.min(15, Number(args[1] ?? cfg.bots ?? 6)));
const DIFF = String(argVal('dificuldade') || args[2] || cfg.dificuldade || 'normal').toLowerCase();
const OPEN_BROWSER = !process.argv.includes('--sem-navegador') && cfg.abrirNavegador !== false;
const TICK_HZ = Math.max(10, Math.min(60, Number(argVal('tick') || cfg.tickHz || 30)));
const TICK_MS = 1000 / TICK_HZ;
const LAG_MS = Math.max(0, Number(argVal('lag')) || 0);   // --lag=ms simula latência em cada sentido
const STATS = process.argv.includes('--stats');
const ANNOUNCE = cfg.anunciarNaRede !== false && !process.argv.includes('--sem-anuncio');
const RESPAWN_TIME = 3.5, QUICK_RESPAWN = 1.6, END_TIME = 12;   // QUICK: espera mínima de quem pede para voltar logo
const SAFE_TIME = Math.max(0, Number(argVal('protecao') ?? 1.5)) || 0;   // segundos sem levar dano ao renascer; acaba antes se a pessoa atacar
const PING_MS = 2000, DEAD_MS = 8000;        // ping do WebSocket; sem nenhum byte por DEAD_MS a conexão é dada como morta
const REJOIN_S = 60;                         // por quanto tempo guarda o placar de quem caiu
const MAX_BACKLOG = 64 * 1024;               // bytes parados no socket: acima disso pula snapshots (o próximo já traz tudo)

const MODES = {
  ffa: { name: 'Todos contra todos', teams: false, limit: Number(argVal('limite') || cfg.limiteAbates || 25), time: 300 },
  tdm: { name: 'Mata-mata em equipe', teams: true, limit: Number(argVal('limite') || cfg.limiteEquipe || 75), time: 480 },
  dom: { name: 'Dominação', teams: true, limit: 200, time: 540 },
  kc: { name: 'Confirmação', teams: true, limit: 50, time: 480 },
  gg: { name: 'Corrida Armada', teams: false, limit: GUNGAME.length, time: 480 },
  inf: { name: 'Infectado', teams: true, limit: 999, time: 240, nomes: ['', 'Sobreviventes', 'Infectados'] },   // quem morre para um zumbi vira zumbi
  faca: { name: 'Só Faca', teams: false, limit: Number(argVal('limite') || 20), time: 300 },
  treino: { name: 'Treino', teams: false, limit: 9999, time: 900 },   // bots-alvo que não atiram e voltam na hora

};
const SO_FACA = p => mode === 'faca' || (mode === 'inf' && p.team === 2);   // zumbis e o modo Só Faca: faca e mais nada
const nomeTime = t => (MODES[mode].nomes || TEAM_NAMES)[t];
const modeList = (() => {
  const m = String(argVal('modo') || cfg.modo || 'rotacao');
  return m === 'rotacao' ? ['tdm', 'gg', 'inf', 'dom', 'ffa', 'faca', 'kc'] : m.split(',').filter(x => MODES[x]);
})();
const mapList = (() => {
  const m = String(argVal('mapa') || cfg.mapa || 'rotacao');
  const ids = MAP_LIST.map(x => x.id);
  return m === 'rotacao' ? ids : m.split(',').filter(x => ids.includes(x));
})();
// modo ou mapa fixado por quem abriu o servidor: a escolha que vem junto com a entrada não troca
const fixo = k => String(argVal(k) || cfg[k] || 'rotacao') !== 'rotacao';
if (!modeList.length) modeList.push('tdm');
if (!mapList.length) mapList.push(MAP_LIST[0].id);
const matchTime = mode => Number(argVal('tempo') || cfg.tempoPartida || MODES[mode].time);

// ---------- Arquivos estáticos: em dev, do disco; no .exe, dos assets embutidos (chave = rota)
const PUB = path.join(__dirname, 'public');
const THREE_BUILD = path.join(__dirname, 'node_modules', 'three', 'build');
const THREE_ADDONS = path.join(__dirname, 'node_modules', 'three', 'examples', 'jsm');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
                '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
                '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.txt': 'text/plain; charset=utf-8', '.esc': 'application/octet-stream', '.luz': 'application/octet-stream' };
const cache = new Map();
function diskPath(route) {
  let base = PUB, rel = route;
  if (route.startsWith('/lib/addons/')) { base = THREE_ADDONS; rel = route.slice(11); }
  else if (route.startsWith('/lib/')) { base = THREE_BUILD; rel = route.slice(4); }
  const file = path.resolve(base, '.' + rel);
  const r = path.relative(base, file);
  if (!r || r.startsWith('..') || path.isAbsolute(r)) return null;
  return file;
}
function loadFile(route) {
  if (route === '/') route = '/index.html';
  if (cache.has(route)) return cache.get(route);
  let data = null;
  try {
    if (sea) data = Buffer.from(sea.getAsset(route));
    else { const f = diskPath(route); if (f) data = fs.readFileSync(f); }
  } catch { data = null; }
  if (sea && data) cache.set(route, data);   // em dev relê do disco para facilitar a edição
  return data;
}
function serveStatic(req, res) {
  let route;
  try { route = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); } catch { res.writeHead(400); return res.end(); }
  if (route === '/api/servidores') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*' });
    if (deFora(req)) return res.end('[]');   // quem vem pela internet não vê a rede de casa
    return res.end(JSON.stringify(lanServers().map(x => ({ ...x, codigo: SALA.codigoSala(x.host, x.porta) }))));
  }
  // código da sala: o amigo digita no menu dele e o jogo conecta aqui (CORS aberto: a página dele vem do próprio localhost)
  if (route === '/api/sala') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*' });
    const i = infoSala(); if (deFora(req)) { i.nome = 'Sala do amigo'; i.codigos = []; }   // nem o IP, nem o nome do PC
    return res.end(JSON.stringify(i));
  }
  if (route === '/api/internet') return apiInternet(req, res);
  if (route === '/api/ponte') return apiPonte(req, res);
  if (deFora(req) && (route === '/' || route === '/index.html')) return paginaDeFora(res);
  if (route.startsWith('/pacote/')) return servePacote(route, req, res);
  const data = loadFile(route);
  if (!data) { res.writeHead(404); return res.end('404'); }
  const ext = path.extname(route === '/' ? '/index.html' : route);
  // etiqueta por conteúdo: na segunda visita só vem o que mudou. Pela internet, texto e modelos vão comprimidos.
  let e = etiquetas.get(route);
  if (!e || (e.data !== data && !(e.tam === data.length && e.hash === resumo(data)))) etiquetas.set(route, e = { data, tam: data.length, hash: resumo(data), gz: null });
  const h = { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': deFora(req) && route.startsWith('/assets/') ? 'public, max-age=3600' : 'no-cache', ETag: `"${e.hash}"`, Vary: 'Accept-Encoding' };
  if (String(req.headers['if-none-match'] || '').includes(e.hash)) { res.writeHead(304, h); return res.end(); }
  if (deFora(req) && /gzip/.test(req.headers['accept-encoding'] || '') && /^\.(html|js|css|json|svg|glb|esc|txt)$/.test(ext)) { e.gz ??= zlib.gzipSync(data, { level: 6 }); h['Content-Encoding'] = 'gzip'; res.writeHead(200, h); return res.end(e.gz); }
  res.writeHead(200, h); res.end(data);
}
// Pacotes para quem entra pelo link: um pedido no lugar de uns 90, porque a ponte grátis trava com muitos pedidos juntos.
// Formato: 4 bytes com o tamanho do índice, índice em JSON [[rota, bytes, tipo]...], arquivos em sequência; tudo em gzip.
let pacotes = null;
function fazPacotes() {
  const junta = m => {
    const i = Buffer.from(JSON.stringify([...m].map(([r, d]) => [r, d.length, TYPES[path.extname(r)] || 'application/octet-stream']))), n = Buffer.alloc(4); n.writeUInt32BE(i.length);
    const gz = zlib.gzipSync(Buffer.concat([n, i, ...m.values()]), { level: 6 }); return { gz, hash: resumo(gz) };
  };
  const jogo = new Map(), fila = ['/js/main.js'];
  while (fila.length) {   // segue os imports a partir do main.js e troca cada caminho pelo nome no importmap ("p" + rota)
    const r = fila.pop(); if (jogo.has(r)) continue; const d = loadFile(r); if (!d) throw new Error(`pacote sem ${r}`);
    jogo.set(r, Buffer.from(d.toString('utf8').replace(/(\bfrom\s*|\bimport\s*\(?\s*)(['"])(\.{1,2}\/[^'"\n]+\.js|three(?:\/addons\/[^'"\n]+\.js)?)\2/g, (_, a, q, x) => {
      const alvo = x === 'three' ? '/lib/three.module.js' : x.startsWith('three/addons/') ? '/lib/addons/' + x.slice(13) : path.posix.join(path.posix.dirname(r), x);
      fila.push(alvo); return `${a}${q}p${alvo}${q}`;
    })));
  }
  for (const r of ['/assets/modelos/soldado.glb', '/shaders/medio.json']) { const d = loadFile(r); if (d) jogo.set(r, d); }
  const nomes = sea ? JSON.parse(loadFile('/sons.json')) : fs.readdirSync(path.join(PUB, 'assets', 'sons')).filter(x => x.endsWith('.ogg'));
  return { jogo: junta(jogo), sons: junta(new Map(nomes.map(n => [`/assets/sons/${n}`, loadFile(`/assets/sons/${n}`)]))) };
}
// na janela do jogo, para quem hospeda saber até onde o amigo chegou
const avisa = t => console.log(`  [link] ${new Date().toLocaleTimeString('pt-BR')} ${t}`);
function paginaDeFora(res) {
  avisa('alguém abriu o link');
  let html = loadFile('/').toString('utf8');
  try {
    pacotes ??= fazPacotes();
    const P = Object.fromEntries(Object.entries(pacotes).map(([k, p]) => [k, { url: `/pacote/${k}-${p.hash}`, tam: p.gz.length }]));
    html = html.replace(/<script type="importmap">.*?<\/script>\s*/s, '').replace('<script type="module" src="/js/main.js"></script>', () => `<script>window.PACOTES = ${JSON.stringify(P)};\n${loadFile('/entrada.js')}</script>`);
  } catch (e) { console.error('  [!] pacote do link:', e.message); }   // sem pacote, vai a página normal
  res.writeHead(200, { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-cache' }); res.end(html);
}
function servePacote(route, req, res) {
  const [k, hash] = route.slice(8).split('-'), p = pacotes && Object.hasOwn(pacotes, k) ? pacotes[k] : null, de = Math.floor(Number(new URL(req.url, 'http://localhost').searchParams.get('de')) || 0);
  if (!p || p.hash !== hash || de < 0 || de >= p.gz.length) { res.writeHead(404); return res.end('404'); }
  res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': p.gz.length - de, 'Cache-Control': 'public, max-age=86400, immutable' }); res.end(p.gz.subarray(de));
  if (k === 'jogo') { res.on('finish', () => avisa('o jogo foi enviado; falta a pessoa clicar em JOGAR')); res.on('close', () => { if (!res.writableFinished) avisa('a conexão caiu no meio do envio; a página tenta de novo sozinha'); }); }
}
const etiquetas = new Map(), resumo = d => crypto.createHash('sha1').update(d).digest('hex').slice(0, 20);

// ---------- Jogar pela internet, sem mesma rede, VPN nem porta aberta no roteador
// Duas pontes ao mesmo tempo, cada uma dá um endereço https que chega neste servidor:
//   1) Pinggy, pelo ssh que já vem no Windows, na porta 443 (a mesma dos sites, então passa em rede de empresa). Abre em segundos;
//      a versão grátis dura 60 minutos por link e mostra uma tela de aviso antes do jogo.
//   2) Cloudflare (cloudflared). Mais perto do Brasil, mas o endereço pode levar minutos para existir, ou nem aparecer. Quando chega, vira o link.
// Quem entra pela ponte tenta sozinho passar para a conexão direta (apiPonte e direto.js), que tem ping menor.
// Só quem abriu o jogo neste PC liga e desliga; o endereço muda a cada vez e morre quando o jogo fecha.
const doTunel = req => !!(req.headers['cf-connecting-ip'] || req.headers['cf-ray']);
const PONTES = /\.(trycloudflare\.com|pinggy\.(net|link|io|online)|pinggy-free\.link)(:\d+)?$/i;
const deFora = req => doTunel(req) || PONTES.test(String(req.headers.host || '')) || PONTES.test(String(req.headers['x-forwarded-host'] || ''));
const ehLocal = req => !deFora(req) && /^(::1|(::ffff:)?127\.\d+\.\d+\.\d+)$/.test(req.socket.remoteAddress || '') && /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(req.headers.host || '');
// conexão da página de quem abriu o jogo. A ponte do convite direto usa /amigo: é a página dele, mas quem joga é o amigo.
// Outro site aberto no navegador também alcança o localhost, por isso a origem precisa ser o próprio jogo.
function donoAqui(req) {
  if (!ehLocal(req) || req.url !== '/') return false;
  try { return !req.headers.origin || new URL(req.headers.origin).host === req.headers.host; } catch { return false; }
}
const net = { estado: 'desligado', url: '', via: '', erro: '', pct: 0 }, pontes = new Map(); let vezNet = 0;   // pontes: nome -> { t: processo, url }
const CF_DIR = path.join(process.env.LOCALAPPDATA || process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share'), 'ArenaLAN'), CF_BASE = 'https://github.com/cloudflare/cloudflared/releases/latest/download/';
function apiInternet(req, res) {
  const responde = (c, o) => { res.writeHead(c, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
  if (!ehLocal(req)) return responde(403, { erro: 'Só no PC que abriu o jogo.' });
  if (req.method === 'POST') {
    if (req.headers['x-arena'] !== '1') return responde(403, { erro: 'Pedido recusado.' });   // outro site aberto no navegador não consegue mandar este cabeçalho
    if (new URL(req.url, 'http://localhost').searchParams.get('v') === '0') desligaNet(); else if (net.estado === 'desligado' || net.estado === 'erro') ligaNet();
  }
  responde(200, net);
}
function desligaNet() { vezNet++; for (const p of pontes.values()) try { p.t.kill(); } catch { /* */ } pontes.clear(); recados.length = 0; Object.assign(net, { estado: 'desligado', url: '', via: '', erro: '', pct: 0 }); }
// ---------- recados entre quem entrou pela ponte e a página do anfitrião, para os dois se ligarem direto (WebRTC)
const recados = [];   // { de, c, nome }: c vazio = "quer ligar direto"; senão, a resposta ao convite
function recebeRecado(me, conn, m) {
  if (!conn.fora || typeof m.c !== 'string' || m.c.length > 7000 || (m.c && !m.c.startsWith('ARENAR.')) || (conn.recados = (conn.recados || 0) + 1) > 6) return;
  if (recados.length < 60) recados.push({ de: me.id, c: m.c, nome: me.p?.name || me.nome });
}
function apiPonte(req, res) {
  const responde = (c, o) => { res.writeHead(c, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
  if (!ehLocal(req) || req.headers['x-arena'] !== '1') return responde(403, []);
  if (req.method !== 'POST') return responde(200, recados.splice(0));
  let txt = ''; req.setEncoding('utf8');
  req.on('data', d => { txt += d; if (txt.length > 8000) req.destroy(); });
  req.on('end', () => { try { const m = JSON.parse(txt), M = [...membros.values()].find(x => x.id === m.para); if (M && typeof m.c === 'string') M.send({ t: 'dir', c: m.c }); responde(200, []); } catch { responde(400, []); } });
}
const roda = (cmd, a, o = {}) => new Promise((ok, nao) => execFile(cmd, a, { windowsHide: true, timeout: 60000, ...o }, (e, out) => (e ? nao(e) : ok(String(out)))));
async function assinado(arq) {   // Windows: só executa se a assinatura digital for válida e da própria Cloudflare
  if (process.platform !== 'win32') return true;
  const ps = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), env = { ...process.env, ARENA_ARQ: arq }; delete env.PSModulePath;
  const r = await roda(ps, ['-NoProfile', '-NonInteractive', '-Command', '$s = Get-AuthenticodeSignature -LiteralPath $env:ARENA_ARQ; "$($s.Status)|$($s.SignerCertificate.Subject)"'], { env });
  return /^Valid\|.*\bCN="?Cloudflare, Inc\."?/.test(r.trim());
}
async function pegaCloudflared(vez) {
  const win = process.platform === 'win32', arq = path.join(CF_DIR, win ? 'cloudflared.exe' : 'cloudflared');
  if (fs.existsSync(arq)) { if (await assinado(arq)) return arq; fs.rmSync(arq, { force: true }); }
  if (!win) { try { await roda('cloudflared', ['--version']); return 'cloudflared'; } catch { /* não instalado */ } }
  const arqs = { win32: { x64: 'windows-amd64.exe', ia32: 'windows-386.exe', arm64: 'windows-amd64.exe' }, linux: { x64: 'linux-amd64', arm64: 'linux-arm64', arm: 'linux-arm' } }, nome = arqs[process.platform]?.[process.arch];
  if (!nome) throw new Error('Instale o cloudflared (no Mac: brew install cloudflared) e tente de novo.');
  if (net.estado === 'abrindo') net.estado = 'baixando'; const r = await fetch(CF_BASE + 'cloudflared-' + nome); if (!r.ok) throw new Error(`Não deu para baixar o programa da Cloudflare (${r.status}).`);
  const total = Number(r.headers.get('content-length')) || 6e7, partes = []; let n = 0;
  for await (const p of r.body) { if (vez !== vezNet) throw new Error('cancelado'); partes.push(p); n += p.length; net.pct = Math.min(99, Math.round(n / total * 100)); if (n > 2e8) throw new Error('O arquivo baixado é grande demais.'); }
  fs.mkdirSync(CF_DIR, { recursive: true }); const tmp = path.join(CF_DIR, win ? 'baixando.exe' : 'baixando'); fs.writeFileSync(tmp, Buffer.concat(partes), { mode: 0o755 });
  if (!await assinado(tmp)) { fs.rmSync(tmp, { force: true }); throw new Error('O programa baixado não tem a assinatura da Cloudflare, então não foi aberto.'); }
  fs.renameSync(tmp, arq); return arq;
}
const espera = ms => new Promise(ok => setTimeout(ok, ms));
// a melhor ponte viva vira o link: Cloudflare primeiro (servidor no Brasil), depois Pinggy
function escolhePonte() {
  const via = ['cloudflare', 'pinggy'].find(k => pontes.get(k)?.url); if (!via) return false;
  const { url } = pontes.get(via); if (net.url !== url) console.log(`\n  Amigos pela INTERNET: ${url}\n`);
  Object.assign(net, { estado: 'ligado', url, via, erro: '' }); return true;
}
function guardaPonte(nome, t, vez, aoCair) {
  const p = { t, url: '' }; pontes.set(nome, p); let foi = false;
  const caiu = () => { if (foi) return; foi = true; if (pontes.get(nome) !== p) return; pontes.delete(nome); if (vez !== vezNet || !p.url) return; if (!escolhePonte()) Object.assign(net, { estado: 'abrindo', url: '', via: '' }); aoCair?.(); };
  t.on('error', caiu); t.on('exit', caiu); return p;
}
async function pontePinggy(vez) {
  const win = process.platform === 'win32', dir = win ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'OpenSSH') : '', ssh = win ? path.join(dir, 'ssh.exe') : 'ssh';
  if (win && !fs.existsSync(ssh)) throw new Error('Este Windows não tem o ssh.');
  // chave descartável, criada neste PC só para o serviço aceitar a entrada; nenhuma chave da pessoa é usada
  fs.mkdirSync(CF_DIR, { recursive: true }); const chave = path.join(CF_DIR, 'ponte'); if (!fs.existsSync(chave)) await roda(win ? path.join(dir, 'ssh-keygen.exe') : 'ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', '', '-f', chave]);
  if (vez !== vezNet) return;
  const t = abreProcesso(ssh, ['-T', '-F', win ? 'NUL' : '/dev/null', '-i', chave, '-o', 'IdentitiesOnly=yes', '-o', 'NumberOfPasswordPrompts=0', '-o', 'StrictHostKeyChecking=accept-new', '-o', `UserKnownHostsFile="${path.join(CF_DIR, 'ponte_hosts')}"`,
    '-o', 'ExitOnForwardFailure=yes', '-o', 'ConnectTimeout=12', '-o', 'ServerAliveInterval=20', '-o', 'ServerAliveCountMax=3', '-p', '443', '-R', `0:127.0.0.1:${PORT}`, 'arena@free.pinggy.io'], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  t.stdin.on('error', () => {});
  // passou da hora grátis ou a rede piscou: abre outro link sozinho (o endereço muda)
  const p = guardaPonte('pinggy', t, vez, async () => { for (let i = 0; i < 5 && vez === vezNet && !pontes.has('pinggy'); i++) { await espera(1500 * 2 ** i); if (vez !== vezNet) return; try { await pontePinggy(vez); return; } catch { /* tenta de novo */ } } if (vez === vezNet && !escolhePonte()) Object.assign(net, { estado: 'erro', erro: 'A internet caiu e o link fechou. Crie outro.' }); });
  let txt = ''; for (const s of [t.stdout, t.stderr]) s.on('data', d => { txt = (txt + d).slice(-8000); });
  let url = ''; for (let i = 0; i < 50 && !url; i++) { await espera(400); if (vez !== vezNet) return; if (pontes.get('pinggy') !== p) break; url = (txt.match(/https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.pinggy\.net/) || txt.match(/https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.pinggy(?:-free)?\.(?:link|online)/) || [''])[0]; }
  if (!url) { if (pontes.get('pinggy') === p) pontes.delete('pinggy'); t.kill(); throw new Error('O Pinggy não respondeu.'); }
  p.url = url; escolhePonte();
}
async function ponteCloudflare(vez) {
  const exe = await pegaCloudflared(vez); if (vez !== vezNet) return; if (net.estado === 'baixando') net.estado = 'abrindo';
  fs.mkdirSync(CF_DIR, { recursive: true }); const conf = path.join(CF_DIR, 'tunel.yml'); fs.writeFileSync(conf, '# vazio de propósito: o túnel do jogo não usa a configuração de outros túneis\n');
  const t = abreProcesso(exe, ['tunnel', '--config', conf, '--no-autoupdate', '--url', `http://127.0.0.1:${PORT}`], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] }), p = guardaPonte('cloudflare', t, vez);
  let url = '', ligado = false, txt = '';
  t.stderr.on('data', d => { txt = (txt + d).slice(-6000); url ||= (txt.match(/https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/) || [''])[0]; ligado ||= /Registered tunnel connection/.test(txt); });
  for (let i = 0; i < 90 && !(url && ligado); i++) { await espera(500); if (vez !== vezNet) return; if (pontes.get('cloudflare') !== p) throw new Error('A Cloudflare recusou o link agora.'); }
  const desiste = m => { if (pontes.get('cloudflare') === p) pontes.delete('cloudflare'); t.kill(); throw new Error(m); };
  if (!url || !ligado) desiste('A Cloudflare não respondeu.');
  // nem todo túnel criado fica acessível: só vira o link depois que a borda da Cloudflare chega de verdade neste servidor.
  // Pergunta direto à borda, para o Windows não guardar um "não existe" do nome recém-criado. Pode levar vários minutos.
  const host = new URL(url).hostname, chega = () => new Promise(ok => { const q = https.get({ host: 'trycloudflare.com', servername: host, path: '/api/sala', headers: { host }, timeout: 5000 }, r => { r.resume(); ok(r.statusCode === 200); }); q.on('timeout', () => q.destroy()); q.on('error', () => ok(false)); });
  for (let i = 0; i < 90; i++) { await espera(i < 15 ? 2000 : 8000); if (vez !== vezNet || pontes.get('cloudflare') !== p) return; if (await chega()) { if (vez === vezNet && pontes.get('cloudflare') === p) { p.url = url; escolhePonte(); } return; } }
  desiste('A Cloudflare criou o link, mas ele não abriu.');
}
async function ligaNet() {
  if (!sea) pacotes = null;   // em dev, link novo leva o código de agora
  const vez = ++vezNet; Object.assign(net, { estado: 'abrindo', url: '', via: '', erro: '', pct: 0 });
  const r = await Promise.allSettled([pontePinggy(vez), ponteCloudflare(vez)]);
  if (vez !== vezNet || escolhePonte() || pontes.size) return;
  const m = r.map(x => (x.reason?.message === 'fetch failed' ? 'Sem internet para baixar o programa da Cloudflare.' : x.reason?.message)).filter(Boolean).join(' ');
  Object.assign(net, { estado: 'erro', erro: `Não deu para criar o link. ${m} A rede pode estar bloqueando: tente pelo 4G do celular.` });
}
process.on('exit', () => { for (const p of pontes.values()) try { p.t.kill(); } catch { /* */ } });
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(s, () => process.exit(0));

// ---------- WebSocket mínimo (RFC 6455)
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
function frame(op, payload) {
  const len = payload.length;
  let h;
  if (len < 126) { h = Buffer.from([0x80 | op, len]); }
  else if (len < 65536) { h = Buffer.alloc(4); h[0] = 0x80 | op; h[1] = 126; h.writeUInt16BE(len, 2); }
  else { h = Buffer.alloc(10); h[0] = 0x80 | op; h[1] = 127; h.writeBigUInt64BE(BigInt(len), 2); }
  return Buffer.concat([h, payload]);
}
class Conn {
  constructor(socket) {
    this.s = socket; this.buf = Buffer.alloc(0); this.frag = []; this.open = true;
    this.onmsg = null; this.onclose = null;
    this.lastRx = Date.now(); this.rtt = 0; this.soma = 0;
    socket.setNoDelay(true);
    socket.on('data', c => this.data(c));
    socket.on('close', () => this.closed());
    socket.on('error', () => this.closed());
  }
  data(chunk) {
    this.lastRx = Date.now();
    this.buf = Buffer.concat([this.buf, chunk]);
    while (this.open) {
      const b = this.buf;
      if (b.length < 2) return;
      const fin = b[0] & 0x80, op = b[0] & 0x0f, masked = b[1] & 0x80;
      let len = b[1] & 0x7f, off = 2;
      if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (b.length < 10) return; len = Number(b.readBigUInt64BE(2)); off = 10; }
      if (len > 1 << 20) return this.s.destroy();
      const maskAt = off;
      if (masked) off += 4;
      if (b.length < off + len) return;
      const payload = Buffer.from(b.subarray(off, off + len));
      if (masked) for (let i = 0; i < len; i++) payload[i] ^= b[maskAt + (i & 3)];
      this.buf = b.subarray(off + len);
      if (op === 8) { try { this.s.end(frame(8, Buffer.alloc(0))); } catch { /* */ } return this.closed(); }
      if (op === 9) { this.s.write(frame(10, payload)); continue; }
      if (op === 10) {   // pong: devolve o instante em que o ping saiu
        const sent = Number(payload.toString());
        if (sent > 0) this.rtt = Math.max(0, Math.min(999, Math.round(performance.now() - sent)));
        continue;
      }
      if (op === 1 || op === 0) {
        this.frag.push(payload); this.soma += len; if (this.soma > 1 << 20) return this.s.destroy();   // mensagem em pedaços também tem limite
        if (fin) {
          this.soma = 0;
          const text = Buffer.concat(this.frag).toString('utf8'); this.frag = [];
          let msg; try { msg = JSON.parse(text); } catch { continue; }
          try { this.onmsg?.(msg); } catch (e) { console.error('Erro ao tratar mensagem:', e); }
        }
      }
    }
  }
  send(obj) {
    if (!this.open) return;
    const s = typeof obj === 'string' ? obj : JSON.stringify(obj);
    this.s.write(frame(1, Buffer.from(s)));
  }
  // Detecta quem sumiu sem fechar a conexão (Wi-Fi caiu, notebook dormiu): o TCP sozinho leva minutos.
  heartbeat() {
    if (!this.open) return;
    if (Date.now() - this.lastRx > DEAD_MS) return this.closed();
    this.s.write(frame(9, Buffer.from(performance.now().toFixed(1))));
  }
  get backlog() { return this.s.writableLength; }
  closed() { if (!this.open) return; this.open = false; this.s.destroy(); this.onclose?.(); }
}

// ---------- Estado da partida
const players = new Map();
let nextId = 1, nextObj = 1;
const now = () => performance.now() / 1000;
const r2 = v => Math.round(v * 100) / 100;
const pick = a => a[Math.floor(Math.random() * a.length)];
let nivel = DIFF;                 // dificuldade dos bots; quem joga sozinho pode trocar no menu
let rot = 0, mode = modeList[0], state = 'play', matchEnd = 0, endAt = 0, firstBlood = false;
let teamScore = [0, 0, 0], flags = [], tags = [], nades = [], smokes = [], mortars = [], reveals = [], fxLog = [];
let domTick = 0, inicioPartida = 0;
let vote = null;                  // votação da próxima partida: { opts: [{ mode, map }], by: Map(id -> opção) }
const limbo = new Map();          // token -> placar de quem caiu, para devolver na reconexão
const BOT_NAMES = ['Recapagem', 'Alinhamento', 'Balanceamento', 'Calibragem', 'Rodízio', 'Válvula', 'Banda', 'Carcaça',
                   'Aro', 'Camber', 'Caster', 'Torque', 'Sulco', 'Talão', 'Lona'];

function broadcast(obj, except) {
  const s = typeof obj === 'string' ? obj : JSON.stringify(obj);
  for (const p of players.values()) if (p.conn && p !== except) p.conn.send(s);
}
const isEnemy = (a, b) => a !== b && (!MODES[mode].teams || a.team !== b.team);
function sanitizeLoadout(lo) {
  lo = lo || {};
  return {
    p: PRIMARIES.includes(lo.p | 0) ? lo.p | 0 : 0,
    s: SECONDARIES.includes(lo.s | 0) ? lo.s | 0 : SECONDARIES[0],
    g: GRENADES[lo.g | 0] ? lo.g | 0 : 0,
    k: PERKS[lo.k | 0] ? lo.k | 0 : 0,
    sk: SKINS[lo.sk | 0] ? lo.sk | 0 : 0,
    cm: CAMOS[lo.cm | 0] ? lo.cm | 0 : 0,
    f: KNIVES[lo.f | 0] ? lo.f | 0 : 0,      // modelo da faca
    fm: CAMOS[lo.fm | 0] ? lo.fm | 0 : 0,    // pintura da faca
    a: ATTACHMENTS.map((list, i) => (Array.isArray(lo.a) && list[lo.a[i] | 0] ? lo.a[i] | 0 : 0)),
    cd: CARTOES[lo.cd | 0] ? lo.cd | 0 : 0,   // cartão do perfil
    tt: TITULOS[lo.tt | 0] ? lo.tt | 0 : 0,   // título
    sp: SPRAYS[lo.sp | 0] ? lo.sp | 0 : 0,    // spray
  };
}
function newPlayer(name, color, conn, bot, lo) {
  const p = { id: nextId++, name, color, conn, bot, team: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0,
              ps: 0, lean: 0, sprint: 0, hp: 100, alive: false, k: 0, d: 0, score: 0, streak: 0, step: 0, avail: new Set(),
              lo: sanitizeLoadout(lo), nextLo: null, guns: [], cur: 0, nadeCount: 0, respawnAt: 0, diedAt: -9, safeUntil: 0, lastKiller: 0,
              token: '', nextMelee: 0, recentKills: [], dmgBy: new Map(), firedAt: -9, hist: [], lastSt: null, viol: 0, onGround: true,
              // bots
              target: null, nextThink: 0, reactAt: 0, nextShot: 0, strafe: 1, goal: null, path: [], pathAt: 0, state: 'patrol',
              lastSeen: null, heard: null, coverUntil: 0, nextNade: 0, stuckAt: 0, sx: 0, sz: 0, wantsMove: false, jump: false,
              lastHurtBy: null, look: null, holdUntil: 0, coverTry: 0, coverFrom: null, strafeAt: 0, low: false, push: false, hurry: false,
              burstLeft: 0, errM: 0, errA: 0,
              reflex: 0.85 + Math.random() * 0.35, care: 0.6 + Math.random() * 0.6 };   // cada bot tem um jeito: mais lento ou rápido, ousado ou cauteloso
  players.set(p.id, p);
  return p;
}
function perkId(p) { return PERKS[p.lo.k].id; }
// Na Corrida Armada todos usam a mesma arma, então os acessórios ficam de fora.
const NO_ATT = [0, 0, 0];
const attOf = p => (mode === 'gg' ? NO_ATT : p.lo.a);
function makeGun(p, w) {
  const T = tuned(WEAPONS[w], attOf(p));
  return { w, T, mag: T.mag, res: reserveFor(T, perkId(p)), reloadEnd: 0, lastShot: -9, tat: -9, shots: 0 };
}
// Armas do momento: primária, secundária e faca; na Corrida Armada, só a do passo atual e a faca.
function loadGuns(p) {
  const list = SO_FACA(p) ? [] : mode === 'gg' ? [GUNGAME[Math.min(p.step, GUNGAME.length - 1)]] : [p.lo.p, p.lo.s];
  if (!list.includes(KNIFE)) list.push(KNIFE);
  p.guns = list.map(w => makeGun(p, w));
  p.cur = 0;
}
function equip(p) {
  if (p.nextLo) { p.lo = p.nextLo; p.nextLo = null; }
  loadGuns(p);
  p.nadeCount = mode === 'gg' || SO_FACA(p) ? 0 : GRENADES[p.lo.g].count;
}
const gunList = p => p.guns.map(g => [g.w, g.mag, g.res]);
function gunOf(p, w) { return p.guns.find(g => g.w === w); }
// Corrida Armada: muda o passo e, se estiver vivo, entrega a arma nova na hora.
function setStep(p, step) {
  if (step === p.step || step < 0) return;
  p.step = step;
  if (step === GUNGAME.length - 1) broadcast({ t: 'msg', m: `${p.name} está na última arma!` });
  if (step >= GUNGAME.length || !p.alive) return;
  loadGuns(p);
  p.conn?.send({ t: 'gun', guns: gunList(p) });
}

// ---------- Times
function assignTeam(p) {
  if (!MODES[mode].teams) { p.team = 0; return; }
  if (mode === 'inf') { p.team = now() - inicioPartida > 25 ? 2 : 1; contaInfectados(); return; }   // chegou tarde: entra como zumbi
  if (escolhaTime(p)) { p.team = escolhaTime(p); return; }
  const n = [0, 0, 0];
  for (const o of players.values()) if (o !== p && o.team) n[o.team]++;
  p.team = n[1] <= n[2] ? 1 : 2;
}
function balanceTeams() {
  const list = [...players.values()];
  if (!MODES[mode].teams) { for (const p of list) p.team = 0; return; }
  // humanos primeiro, alternando; depois bots completam
  if (mode === 'inf') {   // todos começam sobreviventes; um sorteado é o paciente zero
    for (const p of list) p.team = 1;
    const z = pick(list); if (z) z.team = 2;
    contaInfectados(); return;
  }
  let i = 0;
  for (const p of list.filter(q => !q.bot)) p.team = escolhaTime(p) || (i++ % 2) + 1;
  for (const p of list.filter(q => q.bot)) { p.team = 0; assignTeam(p); }
}

// Infectado: o placar é a contagem de cada lado; acabou quando não sobra sobrevivente
function contaInfectados() {
  if (mode !== 'inf') return;
  teamScore = [0, 0, 0];
  for (const p of players.values()) teamScore[p.team === 2 ? 2 : 1]++;
  if (state === 'play' && players.size > 1 && teamScore[1] === 0 && now() - inicioPartida > 3) endMatch();
}
// Lobby da sala: quem está, time escolhido e quem marcou "pronto". Com 2+ pessoas e todas prontas, começa uma partida nova.
// Quem está conectado fica em "membros", jogando ou só no menu. O dono é quem abriu o jogo neste PC: a sala segue as escolhas dele
// (partida, começo e fim). Sem dono conectado, cada um joga quando quiser, como antes.
const membros = new Map();   // conexão -> { id, nome, lo, time, pronto, dono, p: jogador ou null, send, sai }
let salaDono = null;         // { map, mode, bots, dur } escolhidos por ele no menu
const donoDaSala = () => { for (const M of membros.values()) if (M.dono) return M; return null; };
const idDe = M => M.p?.id ?? M.id;
const partidaAgora = () => ({ map: WORLD.id, mode, bots: nivel, dur: curta ? 'curta' : 'normal' });
function lobby() {
  const D = donoDaSala(), linha = M => { const p = M.p, lo = p ? p.lo : M.lo; return [idDe(M), p ? p.name : M.nome, (p ? p.querTime : M.time) || 0, (p ? p.pronto : M.pronto) ? 1 : 0, p ? p.team : 0, lo.cd, lo.tt, lo.sk, lo.cm, lo.p, p ? 1 : 0, M === D ? 1 : 0]; };
  return { l: [...membros.values()].sort((a, b) => (b === D) - (a === D)).map(linha), dono: D ? idDe(D) : 0, sala: D ? (D.p ? partidaAgora() : salaDono) : null, jogando: humanos() };
}
function avisaLobby() { const L = lobby(); for (const M of membros.values()) M.send({ t: 'lob', ...L, eu: idDe(M) }); }
// recado curto: no menu vira um aviso, na partida sai no registro de mensagens
function avisaTodos(m, menos) { for (const M of membros.values()) if (M !== menos) M.send(M.p ? { t: 'msg', m } : { t: 'av', m }); }
function leSala(m) {
  const s = m && typeof m === 'object' ? m : {}, a = salaDono || partidaAgora();
  return { map: fixo('mapa') ? WORLD.id : MAP_LIST.some(x => x.id === s.map) ? s.map : a.map, mode: fixo('modo') ? mode : Object.hasOwn(MODES, s.mode) ? s.mode : a.mode,
           bots: Object.hasOwn(BOT_LEVELS, s.bots) ? s.bots : a.bots, dur: s.dur === 'curta' || s.dur === 'normal' ? s.dur : a.dur };
}
// o dono encerrou: a partida acaba para todos e a turma volta junta para o lobby
function encerraPartida(D) {
  if (state === 'play' && now() - inicioPartida > 60) escreveRelatorio();
  const nome = D.p?.name || D.nome; console.log(`[partida] ${nome} encerrou`);
  for (const M of [...membros.values()]) if (M.p) M.sai(M === D ? '' : `${nome} encerrou a partida`);
  avisaLobby();
}
function confereProntos() {
  const h = [...players.values()].filter(p => !p.bot);
  if (h.length < 2 || !h.every(p => p.pronto)) return;
  for (const p of h) p.pronto = false;
  broadcast({ t: 'msg', m: 'Todo mundo pronto: nova partida!' });
  startMatch(false, pedido || { mode, map: WORLD.id });
  avisaLobby();
}
// Infectado sem zumbi (começo da partida ou o último zumbi saiu): 5 s depois sorteia o paciente zero, que renasce já de faca
function pacienteZero(t) {
  if (t - inicioPartida < 5 || players.size < 2) return;
  for (const p of players.values()) if (p.team === 2) return;
  const z = pick([...players.values()]);
  z.team = 2; contaInfectados();
  if (z.alive) { z.alive = false; z.respawnAt = t + 0.6; broadcast({ t: 'kill', k: z.id, v: z.id, w: KNIFE, hd: 0, pz: 1 }); }
  broadcast({ t: 'msg', m: `${z.name} é o paciente zero! Fujam!` });
}
// time escolhido no menu da sala (0 = tanto faz); os bots completam o outro lado
const escolhaTime = p => (MODES[mode].teams && mode !== 'inf' && (p.querTime === 1 || p.querTime === 2) ? p.querTime : 0);

// ---------- Spawn
// Olhar inicial: o lado mais aberto, de preferência para o centro. Ninguém nasce de cara para a parede.
function openYaw(p) {
  const mid = Math.atan2(p.x, p.z), eye = [p.x, p.y + POSTURES[0].eye, p.z];
  let best = mid, bs = -1;
  for (let i = 0; i < 16; i++) {
    const a = mid + i * Math.PI / 8, sc = Math.min(22, rayWorld(eye, [-Math.sin(a), 0, -Math.cos(a)], 22)) + 7 * Math.cos(a - mid);
    if (sc > bs) { bs = sc; best = a; }
  }
  return Math.atan2(Math.sin(best), Math.cos(best));
}
const SPAWN_NEAR = 30;   // além disso, mais longe não é melhor: só aumenta a caminhada
function exposed(p, s) {
  const c = s.length > 2 ? [s[0], s[1] + 1.4, s[2]] : [s[0], 1.4, s[1]];
  for (const o of players.values()) if (o !== p && o.alive && isEnemy(o, p) && los([o.x, o.y + 1.6, o.z], c)) return true;
  return false;
}
function spawn(p) {
  const t = now();
  if (escolhaTime(p)) p.team = escolhaTime(p);   // trocou de time no menu: vale no próximo renascimento
  const teams = MODES[mode].teams;
  const pool = teams && WORLD.teamSpawns[p.team] ? [...WORLD.teamSpawns[p.team], ...(Math.random() < 0.3 ? WORLD.spawns : [])] : WORLD.spawns;
  let best = pool[0], bs = -1e9;
  for (const s of pool) {
    let m = 200;
    for (const o of players.values()) if (o !== p && o.alive && isEnemy(o, p)) m = Math.min(m, Math.hypot(o.x - s[0], o.z - s[1]));
    // perto o bastante para voltar logo à ação, mas fora da vista de quem está vivo
    let sc = Math.min(m, SPAWN_NEAR) + Math.random() * 8;
    if (exposed(p, s)) sc -= 25;
    if (sc > bs) { bs = sc; best = s; }
  }
  equip(p);
  const sy = best.length > 2 ? best[1] : 0, sz = best.length > 2 ? best[2] : best[1];
  Object.assign(p, { x: best[0], y: sy, z: sz, vx: 0, vy: 0, vz: 0, hp: 100, alive: true, ps: 0, lean: 0, target: null,
                     goal: null, path: [], state: 'patrol', lastSeen: null, heard: null, look: null, coverTry: 0, burstLeft: 0, dmgBy: new Map(), streak: 0 });
  p.yaw = openYaw(p);
  p.lastSt = { t, x: p.x, y: p.y, z: p.z }; p.safeUntil = t + SAFE_TIME;
  p.conn?.send({ t: 'sp', x: p.x, y: p.y, z: p.z, yaw: p.yaw, lo: { ...p.lo, a: attOf(p) }, guns: gunList(p), nd: p.nadeCount });
}

// ---------- XP, medalhas e killstreaks
function giveXp(p, amount, reason, medal) {
  p.score += amount;
  p.conn?.send({ t: 'xp', a: amount, r: reason, md: medal ? 1 : 0 });
}
function damage(v, a, dmg, w, part, opt = {}) {
  if (!v.alive || state !== 'play' || dmg <= 0) return;
  if (v !== a && !isEnemy(a, v)) return;   // sem fogo amigo
  if (v !== a && now() < v.safeUntil) return;   // acabou de renascer
  if (opt.explosive && perkId(v) === 'colete') dmg *= 0.65;
  if (mode === 'inf' && v.team === 2) dmg *= 0.6;   // zumbi aguenta mais tiro
  dmg = Math.round(dmg);
  v.hp = Math.max(0, v.hp - dmg);
  const t = now();
  if (a !== v) { const rec = v.dmgBy.get(a.id) || { amt: 0, t: 0 }; rec.amt += dmg; rec.t = t; v.dmgBy.set(a.id, rec); }
  v.lastHurtBy = a; v.lastHurtAt = t;
  if (v.bot && a !== v) { v.errM += 0.015; if (v.target !== a) { v.look = null; botNotice(v, a.x, a.z, t); } }
  v.conn?.send({ t: 'dmg', hp: v.hp, fx: r2(a.x), fz: r2(a.z), ex: opt.explosive ? 1 : 0 });
  const dead = v.hp <= 0;
  if (a !== v) a.conn?.send({ t: 'hm', p: part, d: dmg, k: dead ? 1 : 0, v: v.id });
  if (dead) onKill(v, a, w, part === 'head', opt);
}
function onKill(v, a, w, head, opt) {
  const t = now();
  v.alive = false; v.d++; v.streak = 0; v.diedAt = t;
  v.respawnAt = t + (mode === 'treino' ? (v.conn ? 1 : 0.8) : v.conn && a !== v ? RESPAWN_TIME + 1.1 : RESPAWN_TIME);   // humanos: tempo para a killcam
  const md = MODES[mode];
  if (a !== v) {
    a.k++; a.streak++;
    giveXp(a, 100, 'Abate');
    if (head) giveXp(a, 50, 'Tiro na cabeça', true);
    if (opt.forte) giveXp(a, 50, 'Estocada', true);
    a.recentKills = a.recentKills.filter(k => t - k < 3.5); a.recentKills.push(t);
    const mk = a.recentKills.length;
    if (mk === 2) giveXp(a, 50, 'Abate duplo', true);
    else if (mk === 3) giveXp(a, 100, 'Abate triplo', true);
    else if (mk >= 4) giveXp(a, 200, 'Fúria', true);
    if (v.id === a.lastKiller) { giveXp(a, 50, 'Vingança', true); a.lastKiller = 0; }
    if (!firstBlood) { firstBlood = true; giveXp(a, 50, 'Primeiro sangue', true); }
    if (opt.dist > 50) giveXp(a, 50, 'Longa distância', true);
    if (a.streak === 5) giveXp(a, 100, 'Sequência de 5', true);
    if (a.streak === 10) giveXp(a, 250, 'Imparável', true);
    if (mode === 'inf' && a.team === 2 && v.team === 1) {
      v.team = 2; giveXp(a, 50, 'Infectou', true);
      broadcast({ t: 'msg', m: `${v.name} virou zumbi` });
    }
    if (mode !== 'gg' && !SO_FACA(a)) for (const S of STREAKS) if (a.streak === S.kills) { a.avail.add(S.id); a.conn?.send({ t: 'stk', i: S.id, on: 1 }); }
    for (const [id, rec] of v.dmgBy) {
      const o = players.get(id);
      if (o && o !== a && t - rec.t < 8 && rec.amt >= 20) { o.score += 50; o.conn?.send({ t: 'xp', a: 50, r: 'Assistência' }); }
    }
    if (mode === 'tdm') teamScore[a.team]++;   // em Dominação só bandeiras pontuam; em Confirmação, as plaquetas
    if (mode === 'gg') {
      if (w === KNIFE && v.step > 0) { setStep(v, v.step - 1); giveXp(a, 50, 'Rebaixou', true); }
      setStep(a, a.step + 1);
    }
  } else {
    a.score = Math.max(0, a.score - 50);
  }
  v.lastKiller = a !== v ? a.id : v.lastKiller;
  if (mode === 'kc') tags.push({ id: nextObj++, x: r2(v.x), y: r2(v.y + 0.6), z: r2(v.z), team: v.team, until: t + 30 });
  broadcast({ t: 'kill', k: a.id, v: v.id, w, hd: head ? 1 : 0, ...(opt.forte ? { fo: 1 } : {}) });
  relato.abates.push({ aos_s: Math.round(t - inicioPartida), quem: a.name, em: v.name, arma: WEAPONS[w]?.name || ({ 100: GRENADES[0].name, 101: 'Morteiro', 102: 'Coronhada' })[w] || 'outro', cabeca: !!head });
  contaInfectados();
  if (v.conn && a !== v && mode !== 'treino') sendKillcam(v, a, t);
  checkLimit();
}
function checkLimit() {
  const md = MODES[mode];
  if (state !== 'play') return;
  if (mode === 'inf' || mode === 'treino') return;   // Infectado termina pela contagem ou pelo tempo; o treino, só pelo tempo
  const L = limiteAtual();
  if (md.teams) { if (teamScore[1] >= L || teamScore[2] >= L) endMatch(); }
  else for (const p of players.values()) if ((mode === 'gg' ? p.step : p.k) >= L) { endMatch(); break; }
}
function sendKillcam(v, a, t) {
  const from = t - 3.5, pl = {};
  for (const p of players.values()) {
    const s = p.hist.filter((h, i) => h[0] >= from && i % 2 === 0)
      .map(h => [r2(h[0] - t), r2(h[1]), r2(h[2]), r2(h[3]), h[4], r2(h[5]), r2(h[6]), h[7]]);
    if (s.length) pl[p.id] = s;
  }
  const shots = fxLog.filter(f => f.t >= from && f.i === a.id).map(f => [r2(f.t - t), f.o, f.e]);
  v.conn.send({ t: 'kc', k: a.id, v: v.id, pl, sh: shots });
}
function useStreak(p, id, m = {}) {
  if (!p.alive || !p.avail.has(id)) return;
  const t = now();
  p.avail.delete(id);
  p.conn?.send({ t: 'stk', i: id, on: 0 });
  if (id === 'radar' || id === 'drone') {
    const S = STREAKS.find(s => s.id === id);
    reveals.push({ k: id === 'radar' ? 0 : 1, owner: p.id, team: p.team, until: t + S.dur });
    broadcast({ t: 'msg', m: `${p.name} ativou: ${S.name}` });
  } else if (id === 'morteiro') {
    let x = Number(m.x), z = Number(m.z);
    if (!Number.isFinite(x) || !Number.isFinite(z)) { x = p.x - Math.sin(p.yaw) * 25; z = p.z - Math.cos(p.yaw) * 25; }
    x = Math.max(-WORLD.half, Math.min(WORLD.half, x)); z = Math.max(-WORLD.half, Math.min(WORLD.half, z));
    for (let i = 0; i < 3; i++)
      mortars.push({ owner: p.id, x: x + (Math.random() - 0.5) * 7, z: z + (Math.random() - 0.5) * 7, at: t + 2.2 + i * 0.75 });
    broadcast({ t: 'mort', x: r2(x), z: r2(z), o: p.id, team: p.team });
    broadcast({ t: 'msg', m: `${p.name} chamou um ataque de morteiro!` });
  }
}

// ---------- Explosões e fumaça
// Caixotes: [vida gasta] por número; os quebrados vão também para quem entra no meio da partida
let gastos = new Map(), caidos = [];
function bateCaixote(b, dano, de) {
  if (b?.q == null || b.fora || state !== 'play') return;
  const g = (gastos.get(b.q) || 0) + dano; gastos.set(b.q, g); if (g < VIDA_CAIXOTE) return;
  quebraCaixa(b.q); caidos.push(b.q); const c = [(b[0] + b[3]) / 2, (b[2] + b[5]) / 2], L = Math.hypot(c[0] - de[0], c[1] - de[2]) || 1;
  broadcast({ t: 'qb', i: b.q, d: [r2((c[0] - de[0]) / L), r2((c[1] - de[2]) / L)] });
}
function explode(x, y, z, radius, maxDmg, owner, w) {
  const c = [x, y + 0.3, z];
  for (const b of WORLD.quebra) if (!b.fora) {
    const d = Math.hypot(...[0, 1, 2].map(i => Math.max(b[i] - c[i], 0, c[i] - b[i + 3]))); if (d < radius * 0.55) bateCaixote(b, VIDA_CAIXOTE * 1.6 * (1 - d / (radius * 0.55)) + 20, c);
  }
  for (const v of players.values()) {
    if (!v.alive) continue;
    const chest = [v.x, v.y + 1.0, v.z], head = [v.x, v.y + 1.6, v.z];
    const d = Math.hypot(chest[0] - c[0], chest[1] - c[1], chest[2] - c[2]);
    if (d > radius || (!los(c, chest) && !los(c, head))) continue;
    const f = 1 - d / radius;
    let dmg = maxDmg * (0.25 + 0.75 * f * f);
    if (v === owner) dmg *= 0.5;
    damage(v, owner, dmg, w, 'torso', { explosive: true, dist: 0 });
  }
  hearSound(x, z, 60, owner);
}
function smokeBlocks(a, b) {
  for (const s of smokes) {
    // distância do centro da fumaça ao segmento a-b
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [s.x - a[0], s.y - a[1], s.z - a[2]];
    const L2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1e-6;
    const k = Math.max(0, Math.min(1, (w[0] * d[0] + w[1] * d[1] + w[2] * d[2]) / L2));
    const q = [a[0] + d[0] * k - s.x, a[1] + d[1] * k - s.y, a[2] + d[2] * k - s.z];
    if (Math.hypot(q[0], q[1], q[2]) < s.r * 0.85) return true;
  }
  return false;
}
const seeLos = (a, b) => los(a, b) && !smokeBlocks(a, b);
function hearSound(x, z, range, src) {
  for (const b of players.values())
    if (b.bot && b.alive && src && isEnemy(b, src)) {
      const d = Math.hypot(b.x - x, b.z - z);
      if (d > range) continue;
      b.heard = { x: x + (Math.random() - 0.5) * d * 0.4, z: z + (Math.random() - 0.5) * d * 0.4, t: now() };   // de ouvido, o lugar é aproximado
      if (d < 18 && !b.target) botNotice(b, b.heard.x, b.heard.z, now(), 1);
    }
}
function onGrenade(p, m) {
  if (state !== 'play' || !p.alive || p.nadeCount <= 0) return;
  const num = v => Number.isFinite(+v);
  if (!Array.isArray(m.o) || !Array.isArray(m.v) || !m.o.every(num) || !m.v.every(num)) return;
  const eye = [p.x, p.y + POSTURES[p.ps].eye, p.z];
  let o = m.o.map(Number);
  if (Math.hypot(o[0] - eye[0], o[1] - eye[1], o[2] - eye[2]) > 2.5) o = eye;
  let v = m.v.map(Number);
  const sp = Math.hypot(...v), max = GRENADE_SPEED * 1.15 + MAX_SPEED;
  if (sp > max) v = v.map(c => c / sp * max);
  p.nadeCount--;
  throwNade(p, p.lo.g, o, v);
}
function throwNade(p, k, o, v) {
  p.safeUntil = 0;   // atacar encerra a proteção
  const G = GRENADES[k];
  const n = { id: nextObj++, owner: p, k, x: o[0], y: o[1], z: o[2], vx: v[0], vy: v[1], vz: v[2], at: now() + G.fuse };
  nades.push(n);
  broadcast({ t: 'nade', id: n.id, k, o: o.map(r2), v: v.map(r2), f: G.fuse, by: p.id });
}

// ---------- Histórico de posições (lag compensation e killcam)
const HIST_KEEP = 4.0;
function recordHistory(t) {
  for (const p of players.values()) {
    p.hist.push([t, p.x, p.y, p.z, p.alive ? 1 : 0, p.yaw, p.pitch, p.ps]);
    while (p.hist.length && p.hist[0][0] < t - HIST_KEEP) p.hist.shift();
  }
}
// Estado do jogador no instante rt (interpolado); null se estava morto.
function posAt(p, rt) {
  const h = p.hist;
  const cur = () => (p.alive ? { x: p.x, y: p.y, z: p.z, ps: p.ps, yaw: p.yaw } : null);
  if (!h.length || rt >= h[h.length - 1][0]) return cur();
  const S = s => (s[4] ? { x: s[1], y: s[2], z: s[3], ps: s[7], yaw: s[5] } : null);
  if (rt <= h[0][0]) return S(h[0]);
  for (let i = h.length - 2; i >= 0; i--) {
    const a = h[i], b = h[i + 1];
    if (a[0] > rt) continue;
    if (!a[4] || !b[4]) return S(rt - a[0] < (b[0] - a[0]) / 2 ? a : b);
    const f = (rt - a[0]) / Math.max(1e-6, b[0] - a[0]);
    return { x: a[1] + (b[1] - a[1]) * f, y: a[2] + (b[2] - a[2]) * f, z: a[3] + (b[3] - a[3]) * f, ps: f < 0.5 ? a[7] : b[7], yaw: b[5] };
  }
  return null;
}

// ---------- Tiros
const shotStats = { recebidos: 0, aceitos: 0, cadencia: 0, municao: 0, recarga: 0, invalidos: 0 };
function finishReload(g, t) {
  if (g.reloadEnd && t >= g.reloadEnd) {
    const take = Math.min(g.T.mag - g.mag, g.res);
    g.mag += take; g.res -= take; g.reloadEnd = 0;
  }
}
// Raycast de um tiro contra mundo + jogadores (posições no instante rt). Retorna fim, material, normal e acerto.
function traceShot(p, o, d, range, rt) {
  const wall = rayWorldHit(o, d, range);
  let best = wall.t, hit = null;
  for (const v of players.values()) {
    if (v === p || !v.alive || !isEnemy(p, v)) continue;
    const s = posAt(v, rt);
    if (!s) continue;
    for (const hb of playerBoxes(s.x, s.y, s.z, s.ps, s.yaw)) {
      const tt = rayBox(o, d, hb.b);
      if (tt !== null && tt < best) { best = tt; hit = { v, part: hb.part }; }
    }
  }
  return { t: best, hit, mat: hit ? 'carne' : wall.mat, n: hit ? null : wall.n, b: hit ? null : wall.b };
}
// Tiro autoritativo: o cliente manda origem, direções e o instante que estava vendo (rt, relógio do servidor).
function onShot(p, m) {
  shotStats.recebidos++;
  if (state !== 'play' || !p.alive) return;
  const w = m.w | 0, g = gunOf(p, w), W = g?.T;
  if (!W || W.melee) { shotStats.invalidos++; return; }
  const t = now();
  finishReload(g, t);
  if (g.reloadEnd) { shotStats.recarga++; return; }
  // Cadência por relógio agendado: tolera tiros adiantados (quadros e rede irregulares), mas a média nunca passa de W.rate.
  if (t < g.tat - Math.min(0.06, W.rate * 0.6) || t < p.nextMelee - MELEE.rate * 0.4) { shotStats.cadencia++; return; }
  if (g.mag <= 0) { shotStats.municao++; return; }
  const num = v => Number.isFinite(+v);
  if (!Array.isArray(m.d) || !m.d.length) { shotStats.invalidos++; return; }
  const dirs = [];
  for (const d of m.d.slice(0, W.pellets)) {
    if (!Array.isArray(d) || d.length !== 3 || !d.every(num)) continue;
    const L = Math.hypot(+d[0], +d[1], +d[2]);
    if (L < 0.98 || L > 1.02) continue;
    dirs.push([d[0] / L, d[1] / L, d[2] / L]);
  }
  if (!dirs.length) { shotStats.invalidos++; return; }
  // Rajada: depois do último tiro dela (ou de uma pausa completa) a conta recomeça e o próximo espera burstGap.
  let wait = W.rate;
  if (W.burst) {
    if (t - g.lastShot >= W.burstGap - 0.04) g.shots = 0;
    if (++g.shots >= W.burst) { g.shots = 0; wait = W.burstGap; }
  }
  const quiet = w === p.lo.p && isQuiet(attOf(p));
  g.tat = Math.max(t, g.tat) + wait;
  g.lastShot = t; g.mag--; if (!quiet) p.firedAt = t;
  shotStats.aceitos++;
  const eye = [p.x, p.y + POSTURES[p.ps].eye, p.z];
  let o = eye;
  if (Array.isArray(m.o) && m.o.length === 3 && m.o.every(num)) {
    const c = m.o.map(Number);
    if (Math.hypot(c[0] - eye[0], c[1] - eye[1], c[2] - eye[2]) < 2.5) o = c;
  }
  const rt = Math.min(t, Math.max(t - MAX_REWIND, num(m.rt) ? +m.rt : t));
  fireRays(p, w, W, o, dirs, rt, quiet, 1);
}
// Traça os raios de um disparo, avisa os clientes e aplica o dano (jogadores e bots passam por aqui).
function fireRays(p, w, W, o, dirs, rt, quiet, mul) {
  p.safeUntil = 0;
  const acc = new Map(), ends = [], mats = [], caixas = new Map();
  for (const d of dirs) {
    const r = traceShot(p, o, d, W.range[1] * 3, rt);
    ends.push([r2(o[0] + d[0] * r.t), r2(o[1] + d[1] * r.t), r2(o[2] + d[2] * r.t)]);
    mats.push(r.hit ? 'carne' : (r.mat || ''));
    if (r.b?.q != null) caixas.set(r.b, (caixas.get(r.b) || 0) + damageAt(W, r.t));
    if (!r.hit) continue;
    const e = acc.get(r.hit.v) || { d: 0, part: 'limb', dist: r.t };
    e.d += damageAt(W, r.t) * partMult(W, r.hit.part);
    if (r.hit.part === 'head' || (r.hit.part === 'torso' && e.part === 'limb')) e.part = r.hit.part;
    acc.set(r.hit.v, e);
  }
  const ev = { t: 'fx', i: p.id, w, o: o.map(r2), e: ends, m: mats, q: quiet ? 1 : undefined };
  broadcast(ev, p);
  fxLog.push({ t: now(), i: p.id, o: ev.o, e: ends });
  hearSound(p.x, p.z, quiet ? 14 : 45, p);
  for (const [v, e] of acc) damage(v, p, e.d * mul, w, e.part, { dist: e.dist });
  for (const [b, d] of caixas) bateCaixote(b, d, o);
}
function onReload(p, m) {
  const g = gunOf(p, m.w | 0);
  if (!g || !p.alive || g.reloadEnd || g.res <= 0 || g.mag >= g.T.mag) return;
  g.reloadEnd = now() + reloadTime(g.T, g.mag === 0, perkId(p)) * 0.85;   // folga para latência
}

// O cliente interrompeu a recarga (trocou de arma, granada, escalada, coronhada): sem isto o servidor
// continuaria "recarregando" e recusaria os tiros seguintes.
function onReloadCancel(p, m) {
  const g = gunOf(p, m.w | 0);
  if (!g) return;
  finishReload(g, now());
  g.reloadEnd = 0;
}

// ---------- Corpo a corpo: coronhada ou, com a faca na mão, facada (mesmas regras, golpe mais rápido)
function onMelee(p, m) {
  const t = now();
  if (state !== 'play' || !p.alive || t < p.nextMelee - 0.08) return;
  const gun = p.guns[p.cur], knife = gun?.w === KNIFE, forte = knife && !!m.f;   // forte: estocada lenta, mata de frente com dois acertos e pelas costas com um
  p.nextMelee = t + (forte ? MELEE.forteRate : knife ? WEAPONS[KNIFE].rate : MELEE.rate);
  if (gun) { finishReload(gun, t); gun.reloadEnd = 0; }
  p.safeUntil = 0;
  broadcast({ t: 'ml', i: p.id, k: knife ? 1 : 0, ...(forte ? { f: 1 } : {}) }, p);
  const rt = Math.min(t, Math.max(t - MAX_REWIND, Number.isFinite(m.rt) ? m.rt : t));
  const eye = [p.x, p.y + POSTURES[p.ps].eye, p.z];
  const look = [-Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), -Math.cos(p.yaw) * Math.cos(p.pitch)];
  let best = null, bd = forte ? MELEE.forteRange : MELEE.range;
  for (const v of players.values()) {
    if (!v.alive || !isEnemy(p, v)) continue;
    const s = posAt(v, rt);
    if (!s) continue;
    const c = [s.x, s.y + POSTURES[s.ps].h * 0.65, s.z];
    const d = [c[0] - eye[0], c[1] - eye[1], c[2] - eye[2]], flat = Math.hypot(d[0], d[2]), L = Math.hypot(...d) || 1e-6;
    if (flat > bd || Math.abs(d[1]) > 1.6) continue;
    // colado no alvo o ângulo não significa nada; fora isso ele precisa estar à frente
    if (flat > 0.5 && (d[0] * look[0] + d[1] * look[1] + d[2] * look[2]) / L < MELEE.cone) continue;
    if (!los(eye, c)) continue;
    bd = flat; best = { v, s };
  }
  if (!best) { const h = rayWorldHit(eye, look, forte ? MELEE.forteRange : MELEE.range); if (h.b) bateCaixote(h.b, forte ? VIDA_CAIXOTE : 60, eye); return; }
  const { v, s } = best, dx = s.x - p.x, dz = s.z - p.z, L = Math.hypot(dx, dz);
  const behind = L > 0.2 && (dx * -Math.sin(s.yaw) + dz * -Math.cos(s.yaw)) / L > 0.5;   // olhando para o mesmo lado do golpe
  damage(v, p, behind ? MELEE.back : forte ? MELEE.forte : knife ? WEAPONS[KNIFE].dmg[0] : MELEE.dmg, knife ? KNIFE : 102, 'torso', { dist: L, forte });
}

// ---------- Navegação dos bots (grafo de waypoints testado com a própria física)
// Montar o grafo leva segundos num mapa grande. Cada mapa é montado uma vez só e, durante a tela de fim,
// os mapas da votação são adiantados aos poucos, para a partida seguinte começar sem travar o servidor.
let nav = { nodes: [], edges: [] };
const navs = new Map(), navJobs = new Map();   // prontos e em andamento, por mapa
function stepNav(budget) {   // trabalha no mapa ativo por até budget segundos
  const id = WORLD.id, until = now() + budget;
  if (!navJobs.has(id)) navJobs.set(id, navRows());
  for (const job = navJobs.get(id); now() < until;) {
    const st = job.next();
    if (st.done) { navs.set(id, st.value); navJobs.delete(id); return; }
  }
}
function buildNav() {
  const t0 = now(), ready = navs.has(WORLD.id);
  if (!ready) stepNav(Infinity);
  nav = navs.get(WORLD.id);
  if (STATS) console.log(`[nav] ${nav.nodes.length} nós, ${nav.edges.reduce((s, e) => s + e.length, 0)} ligações em ${((now() - t0) * 1000).toFixed(0)} ms`);
}
function prepareNav() {
  const ids = vote ? voteOrder().map(o => o.map) : [mapList[(rot + 1) % mapList.length]], id = ids.find(x => !navs.has(x)), here = WORLD.id;
  if (!id) return;
  setMap(id); stepNav(TICK_MS * 0.0005); setMap(here); caidos.forEach(quebraCaixa);
}
function* navRows() {
  const nodes = WORLD.waypoints.map(w => (w.length > 2 ? { x: w[0], y: w[1], z: w[2] } : { x: w[0], y: 0, z: w[1] }));
  const edges = nodes.map(() => []);
  // só as caixas perto do caminho entram na conta: num mapa grande isso corta a espera em várias vezes
  const walk = (a, b) => {
    const todas = WORLD.boxes, x0 = Math.min(a.x, b.x) - 2, x1 = Math.max(a.x, b.x) + 2, z0 = Math.min(a.z, b.z) - 2, z1 = Math.max(a.z, b.z) + 2;
    WORLD.boxes = todas.filter(q => q[3] > x0 && q[0] < x1 && q[5] > z0 && q[2] < z1);
    try { return anda(a, b); } finally { WORLD.boxes = todas; }
  };
  const anda = (a, b) => {
    const p = { x: a.x, y: a.y, z: a.z }, v = { x: 0, y: 0, z: 0 };
    const total = Math.hypot(b.x - a.x, b.z - a.z);
    for (let i = 0; i < total / 0.4 + 15; i++) {
      const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz);
      if (d < 0.6) return Math.abs(p.y - b.y) < 1.2;
      const ox = p.x, oz = p.z;
      v.x = dx / d * 5; v.z = dz / d * 5; v.y -= GRAVITY * 0.08;
      move(p, v, 0.08);
      if (Math.hypot(p.x - ox, p.z - oz) < 0.05) return false;
    }
    return false;
  };
  for (let i = 0; i < nodes.length; i++) for (let j = 0; j < nodes.length; j++) {
    if (i === j) continue;
    const a = nodes[i], b = nodes[j], d = Math.hypot(a.x - b.x, a.z - b.z);
    if (d < 30 && walk(a, b)) edges[i].push([j, d]);
    yield;
  }
  return { nodes, edges };
}
function nearestNode(x, y, z) {
  let best = -1, bd = 1e9;
  nav.nodes.forEach((n, i) => {
    const d = Math.hypot(n.x - x, (n.y - y) * 2, n.z - z);
    if (d < bd && (d < 3 || los([x, y + 1, z], [n.x, n.y + 1, n.z]))) { bd = d; best = i; }
  });
  return best;
}
function findPath(b, gx, gy, gz) {
  const s = nearestNode(b.x, b.y, b.z), g = nearestNode(gx, gy, gz);
  if (s < 0 || g < 0) return [];
  const dist = new Map([[s, 0]]), prev = new Map(), open = [s], done = new Set();
  while (open.length) {
    open.sort((i, j) => dist.get(i) - dist.get(j));
    const u = open.shift();
    if (u === g) break;
    if (done.has(u)) continue;
    done.add(u);
    for (const [v, w] of nav.edges[u]) {
      const nd = dist.get(u) + w;
      if (nd < (dist.get(v) ?? 1e9)) { dist.set(v, nd); prev.set(v, u); open.push(v); }
    }
  }
  if (!dist.has(g)) return [];
  const path = [];
  for (let u = g; u !== undefined; u = prev.get(u)) { path.unshift(nav.nodes[u]); if (u === s) break; }
  return path;
}

// ---------- Bots
// Eles jogam com as mesmas limitações de uma pessoa: só veem o que está no campo de visão, demoram a reagir,
// viram a mira numa velocidade máxima, começam errando e corrigem aos poucos. O tiro é um raio de verdade na
// direção em que a mira está (botShoot), sem sorteio de acerto.
const BOT_SPEED = 5.9;
// react: s até reagir; turn: rad/s para virar; err/floor: erro da mira ao achar o alvo e depois de assentar (rad);
// settle: s para assentar; lag/lead: atraso ao acompanhar o alvo e quanto dele é antecipado; view: cosseno do campo de visão;
// pause: pausa entre rajadas; cover: chance de procurar abrigo; dmg: multiplicador de dano
const BOT_LEVELS = {
  facil:   { react: [0.6, 1.05], turn: 3.4, err: 0.2, floor: 0.042, settle: 1.5, lag: 0.26, lead: 0.45, view: 0.55, pause: 1.7, cover: 0.3, nade: 0.1, melee: 1.2, dmg: 0.42 },
  normal:  { react: [0.34, 0.62], turn: 5.4, err: 0.13, floor: 0.023, settle: 0.9, lag: 0.18, lead: 0.7, view: 0.4, pause: 1, cover: 0.6, nade: 0.3, melee: 2.5, dmg: 0.55 },
  dificil: { react: [0.2, 0.38], turn: 8, err: 0.085, floor: 0.013, settle: 0.5, lag: 0.12, lead: 0.88, view: 0.25, pause: 0.6, cover: 0.85, nade: 0.45, melee: 4, dmg: 0.72 },
};
let BL = BOT_LEVELS[nivel] || (nivel = 'normal', BOT_LEVELS.normal);
// Personalidades: cada bot tem um jeito de jogar, fixo pelo id. armas: preferidas; nade: vontade de granada; push: avançar;
// alto: gosto por lugar alto; keep: distância que tenta manter; acampa: segura posição; flanco: chega pelo lado.
const ESTILOS = {
  agressivo: { armas: ['escopeta', 'smg', 'compacta'], nade: 2, care: 0.45, push: 0.85, alto: 0.1, keep: 3 },
  sniper:    { armas: ['sniper', 'dmr'], nade: 0.6, care: 1.25, push: 0.03, alto: 0.95, keep: 28 },
  campeiro:  { armas: ['fuzil', 'metralhadora', 'dmr', 'rajada'], nade: 1, care: 1.4, push: 0.08, alto: 0.6, keep: 15, acampa: true },
  flanco:    { armas: ['smg', 'fuzil', 'rajada', 'compacta'], nade: 1.4, care: 0.8, push: 0.45, alto: 0.2, keep: 8, flanco: true },
};
const NOMES_ESTILO = ['flanco', 'agressivo', 'campeiro', 'sniper'];
const estiloDe = b => ESTILOS[b.estilo] || ESTILOS.flanco;
const between = (a, b) => a + Math.random() * (b - a);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const yawTo = (b, x, z) => Math.atan2(-(x - b.x), -(z - b.z));
// Quantos outros bots estão ou vão para perto de um ponto (para não andarem em bando)
function crowd(b, x, z, r = 9) {
  let n = 0;
  for (const o of players.values()) {
    if (o === b || !o.bot || !o.alive) continue;
    if (Math.hypot(o.x - x, o.z - z) < r) n++;
    if (o.goal && Math.hypot(o.goal.x - x, o.goal.z - z) < r) n++;
  }
  return n;
}
function botGoal(b) {
  // objetivo quando não há inimigo à vista
  if (mode === 'dom' && flags.length) {
    const cand = flags.map((f, i) => ({ f, i, d: Math.hypot(WORLD.flags[i].x - b.x, WORLD.flags[i].z - b.z) + crowd(b, WORLD.flags[i].x, WORLD.flags[i].z) * 7 }))
      .filter(c => c.f.owner !== b.team).sort((a, c) => a.d - c.d);
    if (cand[0]) { const F = WORLD.flags[cand[0].i]; return { x: F.x + between(-1.5, 1.5), y: F.y, z: F.z + between(-1.5, 1.5) }; }
  }
  if (mode === 'kc' && tags.length) {
    const tg = tags.map(t => ({ t, d: Math.hypot(t.x - b.x, t.z - b.z) })).sort((a, c) => a.d - c.d)[0];
    if (tg.d < 35) return { x: tg.t.x, y: tg.t.y - 0.6, z: tg.t.z };
  }
  if (!nav.nodes.length) return null;
  // sorteia pontos e fica com o melhor: perto da ação (com folga, para chegar pelo flanco), longe dos outros bots
  const foes = [...players.values()].filter(o => o.alive && isEnemy(b, o));
  const foe = foes.length ? foes.sort((p, q) => Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(q.x - b.x, q.z - b.z))[Math.random() < 0.6 ? 0 : Math.floor(Math.random() * foes.length)] : null;
  const E = estiloDe(b), keep = b.guns[0]?.T.melee ? 1 : E.keep;
  // às vezes resolve dominar um lugar alto (o sniper quase sempre)
  const high = !b.guns[0]?.T.melee && Math.random() < Math.min(0.95, E.alto * (WORLD.half < 25 ? 1.3 : 1)) ? nav.nodes.filter(n => n.y > 2.2 && Math.hypot(n.x - b.x, n.z - b.z) < 32) : [];
  let best = null, bs = -1e9;
  for (let i = 0; i < 9; i++) {
    const n = pick(high.length ? high : nav.nodes);
    let sc = Math.random() * 10 - crowd(b, n.x, n.z) * 6 - Math.hypot(n.x - b.x, n.z - b.z) * (high.length ? 0.6 : 0.15);
    if (Math.hypot(n.x - b.x, n.z - b.z) < 5) sc -= 20;
    if (foe) sc -= Math.abs(Math.hypot(n.x - foe.x, n.z - foe.z) - keep) * 0.7;
    if (foe && E.flanco) {   // flanco: prefere chegar de lado, longe da linha reta entre ele e o inimigo
      const lx = foe.x - b.x, lz = foe.z - b.z, L = Math.hypot(lx, lz) || 1;
      sc += Math.min(12, Math.abs(((n.x - b.x) * lz - (n.z - b.z) * lx) / L)) * 0.9;
    }
    if (sc > bs) { bs = sc; best = n; }
  }
  return { x: best.x, y: best.y, z: best.z, acampa: E.acampa && Math.random() < 0.75 };
}
// Passa ao ponto seguinte do caminho. Perto de escada chega mais junto, para não cortar a quina e cair dela.
function advance(b) {
  for (let p; (p = b.path[0]);) {
    const next = b.path[1] || b.goal || p, stairs = Math.abs(next.y - p.y) > 0.6 || Math.abs(p.y - b.y) > 0.6;
    if (Math.hypot(p.x - b.x, p.z - b.z) > (stairs ? 0.5 : 1.2)) return;
    b.path.shift();
  }
}
function setGoal(b, g, t) {
  b.goal = g; b.path = g ? findPath(b, g.x, g.y, g.z) : []; b.pathAt = t;
  b.hurry = Math.random() < 0.45;
}
// Lugar próximo fora da linha de tiro de "from"
function findCover(b, from) {
  const eye = [from.x, from.y + 1.5, from.z];
  return [...WORLD.cover.map(c => ({ x: c[0], y: 0, z: c[1] })), ...nav.nodes]
    .map(c => ({ c, s: Math.hypot(c.x - b.x, c.z - b.z) + Math.abs(c.y - b.y) * 4 + Math.max(0, 7 - Math.hypot(c.x - from.x, c.z - from.z)) * 2 + crowd(b, c.x, c.z, 3) * 4 }))
    .filter(k => k.s < 22).sort((p, q) => p.s - q.s).slice(0, 16).find(k => !los(eye, [k.c.x, k.c.y + 0.9, k.c.z]))?.c || null;
}
function botSees(b, o, eye, t) {
  const dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, o.y - b.y, dz);
  if (d > 85) return null;
  if (o !== b.target && d > 3) {
    if ((dx * -Math.sin(b.yaw) + dz * -Math.cos(b.yaw)) / (Math.hypot(dx, dz) || 1) < BL.view) return null;   // fora do campo de visão
    // longe, abaixado ou parado: pode passar batido por um instante
    const still = Math.hypot(o.vx || 0, o.vz || 0) < 1;
    if (Math.random() > 1.5 - d * 0.018 - (o.ps ? 0.25 : 0) - (still ? 0.15 : 0)) return null;
  }
  return seeLos(eye, [o.x, o.y + POSTURES[o.ps].eye - 0.1, o.z]) ? d : null;
}
// O barulho ou o tiro levado chama a atenção: o bot vira para lá depois de um tempo de reação
function botNotice(b, x, z, t, dur = 1.4) {
  if (!b.look || t > b.look.until) b.look = { x: x + between(-2, 2), z: z + between(-2, 2), at: t + between(...BL.react) * 0.6, until: t + dur };
}
function botReload(b, g, t) {
  if (!g.reloadEnd && g.res > 0 && g.mag < g.T.mag && !g.T.melee) g.reloadEnd = t + reloadTime(g.T, g.mag === 0, perkId(b));
}
function botThink(b, g, eye, t) {
  let best = null, bd = 1e9;
  for (const o of players.values()) {
    if (!o.alive || !isEnemy(b, o)) continue;
    const d = botSees(b, o, eye, t);
    if (d === null) continue;
    const w = d - (o === b.target ? 8 : 0) - (o === b.lastHurtBy && t - (b.lastHurtAt || 0) < 2 ? 15 : 0);
    if (w < bd) { bd = w; best = o; }
  }
  if (best !== b.target) {
    b.target = best;
    if (best) {
      const again = b.lastSeen?.id === best.id && t - b.lastSeen.t < 2.5;   // já estava de olho neste inimigo
      const d = Math.hypot(best.x - b.x, best.z - b.z);
      b.reactAt = t + between(...BL.react) * b.reflex * (again ? 0.45 : 1) + Math.min(0.25, d * 0.004);
      b.errM = BL.err * b.reflex * (again ? 0.5 : 1) * between(0.7, 1.3) / Math.max(1, d / 14);
      b.errA = Math.random() * 7; b.burstLeft = 0;
    } else b.holdUntil = t + between(0.4, 1.6);   // perdeu de vista: segura a mira onde ele sumiu
  }
  if (best) {
    b.lastSeen = { id: best.id, x: best.x, y: best.y, z: best.z, t };
    if (b.state !== 'cover') b.state = 'combat';
  } else if (b.state === 'combat') b.state = b.goal?.y > 2.2 && b.y < b.goal.y - 0.3 ? 'patrol' : 'search';   // perdeu de vista: termina a subida ou vai atrás

  // escolhe a arma: pente vazio e inimigo perto saca a pistola; sem munição nenhuma, faca
  const dry = k => b.guns[k] && b.guns[k].mag === 0 && b.guns[k].res === 0 && !b.guns[k].T.melee;
  let want = b.cur;
  if (b.cur === 0 && g.mag === 0 && best && bd < 14 && b.guns[1]?.mag > 0 && !b.guns[1].T.melee) want = 1;
  else if (dry(b.cur)) want = b.guns.findIndex(x => x.mag > 0 || x.res > 0 || x.T.melee);
  else if (b.cur !== 0 && !best && !dry(0) && t - (b.lastSeen?.t ?? -9) > 2) want = 0;
  if (want !== b.cur && want >= 0) { g.reloadEnd = 0; b.cur = want; b.nextShot = Math.max(b.nextShot, t + 0.5); g = b.guns[want]; }

  // abrigo: com pouca vida ou para recarregar. Decide uma vez por aperto, e nem sempre.
  const empty = g.mag === 0 && !g.T.melee, weak = b.hp < 40;
  const threat = best || (b.lastSeen && t - b.lastSeen.t < 1.5 ? b.lastSeen : weak && t - (b.lastHurtAt || 0) < 1 ? b.lastHurtBy : null);
  if (threat && (empty || weak) && b.state !== 'cover' && t > b.coverTry) {
    b.coverTry = t + 4;
    const c = Math.random() < BL.cover * b.care ? findCover(b, threat) : null;
    if (c) { b.state = 'cover'; b.coverUntil = t + between(3.5, 6); b.coverFrom = { x: threat.x, z: threat.z }; setGoal(b, c, t); b.hurry = true; }
  }
  if (b.state === 'cover') {
    const there = b.goal && Math.hypot(b.goal.x - b.x, b.goal.z - b.z) < 1;
    const ok = b.hp > 70 && g.mag > 0 && !g.reloadEnd;
    if (t > b.coverUntil || !b.goal || (ok && (there || b.hp > 90)) || (there && best && g.mag > 0 && !g.reloadEnd)) { b.state = best ? 'combat' : 'search'; b.goal = null; }
  }
  if (empty || (!best && g.mag < g.T.mag * 0.6 && t - (b.lastSeen?.t ?? -9) > 1.5)) botReload(b, g, t);

  // granada no último ponto visto (inimigo atrás de cobertura)
  // ou em quem está parado atrás de cobertura, ou em dois inimigos juntos; fumaça para atravessar ou fugir
  const alvoNade = !best && b.lastSeen && t - b.lastSeen.t < 4 ? b.lastSeen : best && bd > 9 && [...players.values()].filter(o => o.alive && isEnemy(b, o) && Math.hypot(o.x - best.x, o.z - best.z) < 4).length >= 2 ? best : null;
  if (alvoNade && b.nadeCount > 0 && t > b.nextNade) {
    const fumaca = GRENADES[b.lo.g].id === 'fumaca', dx = alvoNade.x - b.x, dz = alvoNade.z - b.z, d = Math.hypot(dx, dz);
    b.nextNade = t + 1.5;
    if (fumaca ? weak && best && d < 20 && Math.random() < BL.nade * 2 : d > 8 && d < 28 && Math.random() < BL.nade * estiloDe(b).nade) {
      const ang = 0.6, sp = Math.min(GRENADE_SPEED, Math.sqrt(d * GRAVITY / Math.sin(2 * ang)) * between(0.82, 1.05));
      throwNade(b, b.lo.g, [b.x, b.y + 1.6, b.z], [dx / d * sp * Math.cos(ang), sp * Math.sin(ang), dz / d * sp * Math.cos(ang)]);
      b.nadeCount--; b.nextNade = t + 14;
    }
  }
  // destino
  if (b.state === 'search' && t > b.holdUntil) {
    const src = b.lastSeen && t - b.lastSeen.t < 6 ? b.lastSeen : b.heard && t - b.heard.t < 5 ? { x: b.heard.x, y: 0, z: b.heard.z } : null;
    if (src && Math.hypot(src.x - b.x, src.z - b.z) > 2.5) { if (!b.goal || Math.hypot(b.goal.x - src.x, b.goal.z - src.z) > 4) setGoal(b, { x: src.x, y: src.y || 0, z: src.z }, t); }
    else { b.state = 'patrol'; b.goal = null; }
  } else if (b.state === 'patrol' && b.heard && t - b.heard.t < 2 && !(b.goal?.y > 2.2) && Math.random() < 0.12 * b.care + 0.05 && crowd(b, b.heard.x, b.heard.z) < 2) b.state = 'search';
  const chegou = b.goal && Math.hypot(b.goal.x - b.x, b.goal.z - b.z) < 2 && Math.abs(b.goal.y - b.y) < 1.5;
  if (b.state === 'patrol' && chegou && b.goal.acampa && !b.acampaAte) b.acampaAte = t + between(9, 18);   // campeiro: segura o lugar
  if (b.acampaAte && (t > b.acampaAte || b.state !== 'patrol')) { b.acampaAte = 0; if (b.goal) b.goal.acampa = false; }
  if (b.state === 'patrol' && !b.acampaAte && (!b.goal || chegou || t - b.pathAt > 14)) setGoal(b, botGoal(b), t);
  if (b.avail.size && b.streak >= 3) for (const id of [...b.avail]) useStreak(b, id, b.lastSeen || {});
}
// Aponta para onde o bot acha que o alvo está: vê com atraso, antecipa parte do movimento e soma o erro da mão.
function botAim(b, T, W, eye, dt, t) {
  const s = posAt(T, t - BL.lag) || T, d = Math.hypot(s.x - b.x, s.z - b.z) || 1;
  const k = BL.lag * BL.lead;
  const x = s.x + (T.vx || 0) * k, z = s.z + (T.vz || 0) * k, y = s.y + POSTURES[s.ps].h * (W.pellets > 1 || d > 22 ? 0.6 : 0.65);
  const floor = BL.floor * b.reflex * (1 + Math.min(1, Math.hypot(b.vx, b.vz) / 6) * 0.6) * (W.scope ? 0.7 : 1);
  b.errM = floor + (b.errM - floor) * Math.exp(-dt / BL.settle * 2);
  b.errA += dt * between(-6, 9);
  const yaw = Math.atan2(-(x - b.x), -(z - b.z)) + Math.cos(b.errA) * b.errM;
  const pitch = Math.atan2(y - eye[1], d) + Math.sin(b.errA) * b.errM * 0.7;
  botTurn(b, yaw, pitch, dt, 1);
  return Math.max(Math.abs(wrap(yaw - b.yaw)), Math.abs(pitch - b.pitch));
}
function botTurn(b, yaw, pitch, dt, k) {
  const max = BL.turn * k * dt, dy = wrap(yaw - b.yaw), dp = pitch - b.pitch;
  b.yaw = wrap(b.yaw + Math.max(-max, Math.min(max, dy * Math.min(1, dt * 14))));
  b.pitch += Math.max(-max, Math.min(max, dp * Math.min(1, dt * 14)));
}
function updateBot(b, dt, t) {
  if (!b.alive) return;
  let g = b.guns[b.cur];
  finishReload(g, t);
  const eye = [b.x, b.y + POSTURES[b.ps].eye, b.z];
  if (mode === 'treino') return botAlvo(b, dt, t);
  if (t >= b.nextThink) {
    b.nextThink = t + between(0.12, 0.26);
    botThink(b, g, eye, t);
    g = b.guns[b.cur];
  }
  const W = g.T, T = b.target;
  if (t >= b.stuckAt) {
    if (b.wantsMove && Math.hypot(b.x - b.sx, b.z - b.sz) < 0.7) { b.jump = true; b.strafe *= -1; if (b.state !== 'combat') { b.state = 'patrol'; setGoal(b, botGoal(b), t); } }
    b.sx = b.x; b.sz = b.z; b.stuckAt = t + 1.3;
  }
  let mx = 0, mz = 0, speed = BOT_SPEED * W.mobility;
  b.ps = 0; b.sprint = 0;
  if (T && T.alive && b.state !== 'cover') {
    // ---- combate
    const dx = T.x - b.x, dz = T.z - b.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
    const off = t >= b.reactAt - 0.12 ? botAim(b, T, W, eye, dt, t) : 1;
    const ideal = (W.melee ? 0 : W.pellets > 1 ? 6 : W.mobility > 1 ? 9 : W.scope ? 30 : 17) * (b.estilo === 'agressivo' ? 0.6 : 1);
    if (t > b.strafeAt) {   // troca de lado em tempos irregulares, às vezes fica parado para mirar melhor
      b.strafeAt = t + between(0.35, 1.2);
      b.strafe = d > 20 && Math.random() < 0.45 ? 0 : Math.random() < 0.5 ? -1 : 1;
      b.low = d > 16 && Math.random() < 0.3 * b.care * (b.estilo === 'campeiro' || b.estilo === 'sniper' ? 2 : 1);
      b.push = Math.random() < estiloDe(b).push;
    }
    const back = g.reloadEnd || (b.hp < 35 && d < 18);
    let fwd = W.melee ? 1 : back ? -0.8 : d > ideal + 7 || (b.push && d > ideal) ? 0.9 : d < ideal - 5 ? -0.5 : 0;
    const side = W.melee ? (d > 5 ? 0.35 : 0) : 0.85;
    // não anda para dentro da parede nem cai da plataforma enquanto mira
    const px = b.x - uz * b.strafe * 0.9, pz = b.z + ux * b.strafe * 0.9;
    if (b.strafe && (!free(px, b.y + 0.6, pz, 1.1) || (b.y > 0.6 && free(px, b.y - 0.7, pz, 0.5)))) b.strafe *= -1;
    if (fwd < 0 && !free(b.x - ux * 0.9, b.y + 0.6, b.z - uz * 0.9, 1.1)) fwd = 0;
    mx = ux * fwd - uz * b.strafe * side; mz = uz * fwd + ux * b.strafe * side;
    speed *= W.melee ? 1.3 : W.scope && d > 15 ? 0.45 : 0.8;
    // do alto não se joga para a frente; e, se já ia subir, termina a subida atirando
    if (fwd > 0 && b.y > 2.2 && !W.melee && free(b.x + ux * 0.9, b.y - 0.7, b.z + uz * 0.9, 0.5)) { mx -= ux * fwd; mz -= uz * fwd; }
    advance(b);
    const step = !W.melee && b.goal?.y > 2.2 && b.y < b.goal.y - 0.3 && d > 5 && (b.path[0] || b.goal);
    if (step) { const sx = step.x - b.x, sz = step.z - b.z, sl = Math.hypot(sx, sz) || 1; mx = sx / sl; mz = sz / sl; speed = BOT_SPEED * W.mobility * 0.9; b.low = false; }
    if (b.low && !back) { b.ps = 1; speed *= 0.5; }
    if (d < MELEE.range * 0.85 && t >= b.reactAt && t >= b.nextMelee && Math.random() < BL.melee * (W.melee ? 3 : 1) * dt) onMelee(b, {});
    else if (!W.melee && t >= b.reactAt && t >= b.nextShot && t >= b.nextMelee && !g.reloadEnd && g.mag > 0 && off < Math.max(0.05, 0.7 / d)) botShoot(b, d, t, dt, W, g);
  } else {
    // ---- deslocamento
    advance(b);
    const n = b.path[0] || b.goal, hold = b.state === 'search' && t < b.holdUntil;
    if (n && !hold) {
      const dx = n.x - b.x, dz = n.z - b.z, d = Math.hypot(dx, dz);
      if (d > 0.4) { mx = dx / d; mz = dz / d; }
    }
    if (b.acampaAte) {   // acampando: agachado, vigiando o meio do mapa e virando aos poucos
      mx = mz = 0; b.ps = 1;
      botTurn(b, yawTo(b, -b.x * 0.3, -b.z * 0.3) + Math.sin(t * 0.7 + b.id) * 0.6, 0, dt, 0.6);
    } else if (b.state === 'cover' && b.goal && Math.hypot(b.goal.x - b.x, b.goal.z - b.z) < 1) {
      mx = mz = 0; b.ps = 1;
      botTurn(b, yawTo(b, b.coverFrom.x, b.coverFrom.z), 0, dt, 0.8);   // espera virado para a ameaça
    } else if (hold && b.lastSeen) botTurn(b, yawTo(b, b.lastSeen.x, b.lastSeen.z), Math.atan2(b.lastSeen.y - b.y, 12), dt, 0.8);
    else if (b.look && t > b.look.at && t < b.look.until && b.state !== 'cover') botTurn(b, yawTo(b, b.look.x, b.look.z), 0, dt, 1);
    else if (mx || mz) botTurn(b, Math.atan2(-mx, -mz) + Math.sin(t * 0.9 + b.id * 2) * (b.hurry ? 0.12 : 0.45), 0, dt, 0.9);   // olha para os lados enquanto anda
    if (b.hurry && !g.reloadEnd) { speed *= 1.25; b.sprint = mx || mz ? 1 : 0; }
  }
  // não anda colado em outro bot
  for (const o of players.values()) {
    if (o === b || !o.alive || !o.bot || isEnemy(b, o)) continue;
    const dx = b.x - o.x, dz = b.z - o.z, d = Math.hypot(dx, dz);
    if (d < 1.5 && d > 0.01) { mx += dx / d * 0.6; mz += dz / d * 0.6; }
  }
  const L = Math.hypot(mx, mz);
  b.wantsMove = L > 0.1;
  const k = Math.min(1, dt * 11), tx = L > 0.1 ? mx / L * speed : 0, tz = L > 0.1 ? mz / L * speed : 0;
  b.vx += (tx - b.vx) * k; b.vz += (tz - b.vz) * k;
  if (b.jump && b.onGround) b.vy = 8.2;
  b.jump = false;
  b.vy -= GRAVITY * dt;
  const p = { x: b.x, y: b.y, z: b.z }, v = { x: b.vx, y: b.vy, z: b.vz };
  b.onGround = move(p, v, dt, POSTURES[b.ps].h);
  b.x = p.x; b.y = p.y; b.z = p.z; b.vy = v.y;
}
// Treino: o bot vira alvo que anda de lado (ADAD), às vezes agacha ou pula, e passeia devagar pelo mapa
function botAlvo(b, dt, t) {
  b.target = null; b.state = 'patrol';
  if (!b.goal || Math.hypot(b.goal.x - b.x, b.goal.z - b.z) < 2 || t - b.pathAt > 12) setGoal(b, botGoal(b), t);
  advance(b);
  const n = b.path[0] || b.goal; let mx = 0, mz = 0;
  if (n) { const dx = n.x - b.x, dz = n.z - b.z, d = Math.hypot(dx, dz) || 1; mx = dx / d * 0.35; mz = dz / d * 0.35; }
  if (t > b.strafeAt) { b.strafeAt = t + between(0.3, 0.9); b.strafe = Math.random() < 0.15 ? 0 : -b.strafe || 1; b.low = Math.random() < 0.15; if (Math.random() < 0.1) b.jump = true; }
  const yaw = b.yaw, sx = Math.cos(yaw), sz = -Math.sin(yaw);
  mx += sx * b.strafe; mz += sz * b.strafe;
  if (b.strafe && !free(b.x + sx * b.strafe * 0.9, b.y + 0.6, b.z + sz * b.strafe * 0.9, 1.1)) b.strafe *= -1;
  const L = Math.hypot(mx, mz), sp = BOT_SPEED * 0.75 * (b.low ? 0.5 : 1), k = Math.min(1, dt * 11);
  b.ps = b.low ? 1 : 0; b.sprint = 0;
  if (n) botTurn(b, yawTo(b, n.x, n.z), 0, dt, 0.5);
  b.vx += ((L > 0.1 ? mx / L * sp : 0) - b.vx) * k; b.vz += ((L > 0.1 ? mz / L * sp : 0) - b.vz) * k;
  if (b.jump && b.onGround) b.vy = 8.2;
  b.jump = false; b.vy -= GRAVITY * dt;
  const p = { x: b.x, y: b.y, z: b.z }, v = { x: b.vx, y: b.vy, z: b.vz };
  b.onGround = move(p, v, dt, POSTURES[b.ps].h);
  b.x = p.x; b.y = p.y; b.z = p.z; b.vy = v.y;
}
function botShoot(b, d, t, dt, W, g) {
  // ritmo: rajadas longas de perto, curtas de longe, com pausa para a mira assentar
  if (b.burstLeft <= 0) b.burstLeft = W.burst || (W.auto ? Math.round(d < 9 ? between(5, 11) : d < 24 ? between(3, 6) : between(2, 3)) : 1);
  b.burstLeft--;
  b.nextShot = Math.max(b.nextShot, t - dt) + W.rate;
  if (b.burstLeft <= 0) b.nextShot = t + Math.max(W.rate, W.burstGap || 0) + between(0.12, 0.42) * BL.pause * (d < 9 ? 0.6 : 1) * (W.scope ? 1.6 : 1);
  g.mag--; g.lastShot = t;
  const quiet = b.cur === 0 && isQuiet(attOf(b));
  if (!quiet) b.firedAt = t;
  const eye = [b.x, b.y + POSTURES[b.ps].eye, b.z];
  const sp = (d > 7 ? W.spread.ads : W.spread.hip * 0.6) + W.spread.move * Math.min(1, Math.hypot(b.vx, b.vz) / 6) * 0.4;
  const dirs = [];
  for (let i = 0; i < W.pellets; i++) {
    const a = Math.random() * 7, r = Math.sqrt(Math.random()) * sp, y = b.yaw + Math.cos(a) * r, p = b.pitch + Math.sin(a) * r;
    dirs.push([-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)]);
  }
  fireRays(b, g.w, W, eye, dirs, t, quiet, BL.dmg);
  // coice: sobe a mira e atrapalha o controle até assentar de novo
  b.pitch += W.recoil.v[0] * W.recoil.scale * 0.35;
  b.errM += W.recoil.v[0] * W.recoil.scale * 0.3;
}

// ---------- Objetivos (Dominação e Confirmação)
function updateObjectives(dt, t) {
  if (mode === 'dom') {
    WORLD.flags.forEach((F, i) => {
      const f = flags[i];
      const n = [0, 0, 0];
      for (const p of players.values())
        if (p.alive && p.team && Math.hypot(p.x - F.x, p.z - F.z) < 4 && Math.abs(p.y - F.y) < 2.5) n[p.team]++;
      f.contested = n[1] > 0 && n[2] > 0;
      const T = n[1] && !n[2] ? 1 : n[2] && !n[1] ? 2 : 0;
      if (T && T !== f.owner) {
        if (f.cap !== T) { f.cap = T; f.prog = 0; }
        f.prog += dt / 7 * Math.sqrt(Math.min(n[T], 3));
        if (f.prog >= 1) {
          f.owner = T; f.prog = 0; f.cap = 0;
          for (const p of players.values()) if (p.alive && p.team === T && Math.hypot(p.x - F.x, p.z - F.z) < 4) giveXp(p, 150, `Capturou ${F.name}`, true);
          broadcast({ t: 'msg', m: `${TEAM_NAMES[T]} capturaram ${F.name}` });
        }
      } else if (!T && !f.contested) { f.prog = Math.max(0, f.prog - dt / 10); if (!f.prog) f.cap = 0; }
    });
    domTick += dt;
    if (domTick >= 1) { domTick -= 1; for (const f of flags) if (f.owner) teamScore[f.owner]++; checkLimit(); }
  }
  if (mode === 'kc') {
    tags = tags.filter(tg => tg.until > t);
    for (const p of players.values()) {
      if (!p.alive) continue;
      const i = tags.findIndex(tg => Math.hypot(tg.x - p.x, tg.z - p.z) < 1.4 && Math.abs(tg.y - 0.6 - p.y) < 1.5);
      if (i < 0) continue;
      const tg = tags[i];
      tags.splice(i, 1);
      if (tg.team !== p.team) { teamScore[p.team]++; giveXp(p, 50, 'Abate confirmado'); }
      else giveXp(p, 50, 'Abate negado');
      broadcast({ t: 'tagx', id: tg.id, by: p.id, ok: tg.team !== p.team ? 1 : 0 });
      checkLimit();
    }
  }
}

// ---------- Granadas, fumaça, morteiros
function updateProjectiles(dt, t) {
  for (let i = nades.length - 1; i >= 0; i--) {
    const n = nades[i];
    for (let s = 0; s < 4; s++) stepGrenade(n, dt / 4);
    if (t < n.at) continue;
    nades.splice(i, 1);
    const G = GRENADES[n.k];
    broadcast({ t: 'boom', id: n.id, k: n.k, x: r2(n.x), y: r2(n.y), z: r2(n.z) });
    if (G.id === 'frag') explode(n.x, n.y, n.z, G.radius, G.dmg, n.owner, 100);
    else smokes.push({ x: n.x, y: n.y + 1.5, z: n.z, r: G.radius, until: t + G.dur });
  }
  smokes = smokes.filter(s => s.until > t);
  for (let i = mortars.length - 1; i >= 0; i--) {
    const m = mortars[i];
    if (t < m.at) continue;
    mortars.splice(i, 1);
    const y = Math.max(0, 60 - rayWorld([m.x, 60, m.z], [0, -1, 0], 60));
    const owner = players.get(m.owner);
    broadcast({ t: 'boom', id: nextObj++, k: 9, x: r2(m.x), y: r2(y), z: r2(m.z) });
    if (owner) explode(m.x, y, m.z, 6.5, 160, owner, 101);
  }
  reveals = reveals.filter(r => r.until > t);
  fxLog = fxLog.filter(f => f.t > t - 4);
}

// ---------- Ciclo da partida
// ---------- Relatório da partida (para playtest): ping, quedas e quem eliminou quem. Fica em "relatorios" ao lado do jogo.
let relato = { abates: [], quedas: [], ping: new Map() };
function amostraPing(t) {
  if (t - (relato.pingEm || 0) < 1) return;
  relato.pingEm = t;
  for (const p of players.values()) {
    if (!p.conn) continue;
    const r = relato.ping.get(p.name) || { soma: 0, n: 0, max: 0 }, v = p.conn.rtt | 0;
    r.soma += v; r.n++; r.max = Math.max(r.max, v); relato.ping.set(p.name, r);
  }
}
function escreveRelatorio() {
  try {
    const dir = path.join(BASE_DIR, 'relatorios'), d = new Date(), z = n => String(n).padStart(2, '0');
    const nome = `partida-${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`;
    const gente = [...players.values()].map(p => ({ nome: p.name, bot: !!p.bot, abates: p.k, mortes: p.d, pontos: p.score, reconexoes: p.recon | 0,
      ping: p.conn && relato.ping.get(p.name) ? { medio: Math.round(relato.ping.get(p.name).soma / relato.ping.get(p.name).n), max: relato.ping.get(p.name).max } : null }));
    const porArma = {};
    for (const a of relato.abates) porArma[a.arma] = (porArma[a.arma] || 0) + 1;
    const r = { modo: MODES[mode].name, mapa: WORLD.name, duracao_s: Math.round(now() - inicioPartida), jogadores: gente, quedas: relato.quedas, abates_por_arma: porArma, abates: relato.abates };
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, nome + '.json'), JSON.stringify(r, null, 2));
    const humanos = gente.filter(g => !g.bot);
    const txt = [`${r.modo} em ${r.mapa}, ${Math.round(r.duracao_s / 60)} min`, '',
      ...humanos.map(g => `${g.nome}: ${g.abates}/${g.mortes}, ping médio ${g.ping?.medio ?? '-'} ms (máx ${g.ping?.max ?? '-'}), reconexões ${g.reconexoes}`),
      '', `Quedas: ${relato.quedas.length ? relato.quedas.map(q => `${q.nome} aos ${q.aos_s}s`).join(', ') : 'nenhuma'}`,
      '', 'Abates (tempo, quem, arma, em quem):', ...relato.abates.map(a => `  ${a.aos_s}s  ${a.quem} [${a.arma}${a.cabeca ? ', cabeça' : ''}] ${a.em}`)].join('\r\n');
    fs.writeFileSync(path.join(dir, nome + '.txt'), txt);
    console.log(`Relatório da partida salvo em relatorios\\${nome}.txt`);
  } catch (e) { console.log('Não deu para salvar o relatório da partida:', e.message); }
}
function startMatch(first, escolha = null) {
  const t = now();
  relato = { abates: [], quedas: [], ping: new Map() };
  const chosen = escolha || (first ? null : pedido && !vote?.by.size ? pedido : voteResult());
  pedido = null;
  if (!first && !escolha) rot++;
  vote = null; limbo.clear();
  mode = chosen ? chosen.mode : modeList[rot % modeList.length];
  const mapId = chosen ? chosen.map : mapList[rot % mapList.length];
  setMap(mapId); gastos = new Map(); caidos = [];
  buildNav();
  state = 'play'; matchEnd = t + matchTime(mode) * (curta ? 0.55 : 1); firstBlood = false; inicioPartida = t;
  teamScore = [0, 0, 0]; tags = []; nades = []; smokes = []; mortars = []; reveals = []; fxLog = []; domTick = 0;
  flags = WORLD.flags.map(() => ({ owner: 0, cap: 0, prog: 0, contested: false }));
  balanceTeams();
  for (const p of players.values()) {
    if (p.bot) p.lo = sanitizeLoadout(botLoadout(p.id));   // bots trocam de classe a cada partida
    Object.assign(p, { k: 0, d: 0, score: 0, streak: 0, step: 0, alive: false, respawnAt: 0, hist: [], lastKiller: 0, recentKills: [] });
    p.avail.clear();
  }
  if (!first) broadcast(welcomeInfo());
  if (!first) console.log(`[partida] ${MODES[mode].name} em ${WORLD.name}`);
}
// Votação: a próxima da rotação (vence empates e a falta de votos) e até duas alternativas sorteadas.
function openVote() {
  const first = pedido || { mode: modeList[(rot + 1) % modeList.length], map: mapList[(rot + 1) % mapList.length] };
  const rest = [];
  for (const mo of modeList) for (const ma of mapList) if (mo !== first.mode || ma !== first.map) rest.push({ mode: mo, map: ma });
  const opts = [first];
  while (opts.length < 3 && rest.length) opts.push(rest.splice(Math.floor(Math.random() * rest.length), 1)[0]);
  vote = opts.length > 1 ? { opts, by: new Map() } : null;
}
// Partida escolhida no menu. Sozinho na sala, troca na hora; com mais gente, vira a primeira opção da próxima votação.
let pedido = null, trocaEm = -9;
const humanos = () => [...players.values()].filter(p => !p.bot).length;
// partida curta: ~55% do tempo e 60% do limite de abates (a Corrida Armada continua com todas as armas)
let curta = false;
const limiteAtual = () => (curta && mode !== 'gg' ? Math.max(5, Math.round(MODES[mode].limit * 0.6)) : MODES[mode].limit);
function escolhePartida(p, m, manda = false) {   // manda: é o dono da sala, a troca vale na hora para todos
  if (!m || typeof m !== 'object') return;
  if (m.dur === 'curta' || m.dur === 'normal') { const c = m.dur === 'curta'; if (c !== curta && (manda || humanos() <= 1) && state === 'play') { curta = c; broadcast(welcomeInfo()); matchEnd = inicioPartida + matchTime(mode) * (curta ? 0.55 : 1); } else curta = c; }
  const e = { mode: Object.hasOwn(MODES, m.mode) ? m.mode : mode, map: MAP_LIST.some(x => x.id === m.map) ? m.map : WORLD.id };
  const so = manda || humanos() <= 1;
  if (so && Object.hasOwn(BOT_LEVELS, m.bots)) { nivel = m.bots; BL = BOT_LEVELS[nivel]; }
  if (e.mode === mode && e.map === WORLD.id) return;
  if (!so) { pedido = e; broadcast({ t: 'msg', m: `${p.name} pediu ${MODES[e.mode].name} em ${mapName(e.map)} na próxima` }); return; }
  if (now() - trocaEm < 1) { pedido = e; return; }   // cliques seguidos: vale para a próxima, sem refazer o mapa sem parar
  trocaEm = now();
  if (manda && humanos() > 1) broadcast({ t: 'msg', m: `${p.name} trocou a partida: ${MODES[e.mode].name} em ${mapName(e.map)}` });
  startMatch(false, e);
}
function voteCounts() {
  const n = vote.opts.map(() => 0);
  for (const [id, i] of vote.by) if (players.has(id)) n[i]++;
  return n;
}
function voteOrder() { const n = voteCounts(), D = donoDaSala(), dele = D?.p ? vote.by.get(D.p.id) : undefined; if (dele !== undefined) n[dele] += 99; return vote.opts.map((o, i) => [o, n[i]]).sort((a, b) => b[1] - a[1]).map(x => x[0]); }
function voteResult() {
  if (!vote) return null;
  const n = voteCounts(), D = donoDaSala(), dele = D?.p ? vote.by.get(D.p.id) : undefined;
  return vote.opts[dele ?? n.indexOf(Math.max(...n))];   // o voto do dono decide; sem ele, a maioria
}
function onVote(p, i) {
  if (state !== 'end' || !vote || !Number.isInteger(i) || !vote.opts[i]) return;
  vote.by.set(p.id, i);
  broadcast({ t: 'vts', n: voteCounts() });
}
const mapName = id => MAP_LIST.find(m => m.id === id)?.name;
function endMatch() {
  if (state !== 'play') return;
  const t = now();
  state = 'end'; endAt = t + END_TIME;
  const list = [...players.values()].sort((a, b) => b.score - a.score || b.k - a.k);
  const mvp = list[0];
  const first = mode === 'gg' ? [...list].sort((a, b) => b.step - a.step || b.k - a.k)[0] : [...list].sort((a, b) => b.k - a.k)[0];   // quem vence sem times
  let winTeam = 0;
  if (MODES[mode].teams) winTeam = mode === 'inf' ? (teamScore[1] > 0 ? 1 : 2) : teamScore[1] > teamScore[2] ? 1 : teamScore[2] > teamScore[1] ? 2 : 0;
  const winner = MODES[mode].teams ? (winTeam ? nomeTime(winTeam) : 'Empate') : (first?.name || '-');
  for (const p of players.values()) {
    const won = MODES[mode].teams ? winTeam && p.team === winTeam : p === first;
    if (won) giveXp(p, 500, 'Vitória');
    if (p === mvp) giveXp(p, 250, 'MVP da partida', true);
    p.conn?.send({ t: 'xp', a: 150, r: 'Partida concluída' });
    p.alive = false;
  }
  openVote();
  escreveRelatorio();
  broadcast(snapshot(t));   // o placar final já com o último abate, antes de o cliente desenhar a tela de fim
  broadcast({ t: 'end', vote: vote ? vote.opts.map(o => ({ mode: MODES[o.mode].name, map: mapName(o.map) })) : null, win: winner, team: winTeam, wid: MODES[mode].teams ? 0 : first?.id ?? 0, mvp: mvp ? { id: mvp.id, name: mvp.name, k: mvp.k, d: mvp.d, s: mvp.score } : null,
              next: { mode: MODES[modeList[(rot + 1) % modeList.length]].name, map: MAP_LIST.find(m => m.id === mapList[(rot + 1) % mapList.length])?.name } });
}
function welcomeInfo() {
  return { t: 'map', bots: nivel, map: WORLD.id, mode, modeName: MODES[mode].name, teams: MODES[mode].teams, lim: limiteAtual(), curta: curta ? 1 : 0, tn: MODES[mode].nomes || null, qb: caidos };
}

// ---------- Rede
function snapshot(t) {
  const tl = Math.max(0, Math.round(state === 'play' ? matchEnd - t : endAt - t));
  const p = [];
  for (const q of players.values()) {
    const flagsBits = (perkId(q) === 'silencioso' ? 1 : 0) | (t - q.firedAt < 1.5 ? 2 : 0) | (q.sprint ? 4 : 0) | (q.alive && t < q.safeUntil ? 8 : 0) | (q.alive && q.guns[q.cur]?.reloadEnd > t ? 16 : 0);   // 8: protegido ao renascer; 16: recarregando
    p.push([q.id, q.name, q.color, r2(q.x), r2(q.y), r2(q.z), r2(q.yaw), r2(q.pitch), q.alive ? 1 : 0, q.guns[q.cur]?.w ?? q.lo.p,
            q.k, q.d, q.bot ? 1 : 0, Math.ceil(q.hp), q.team, q.ps, r2(q.lean), q.score, flagsBits, q.lo.sk, q.lo.cm, q.conn ? Math.max(q.conn.rtt | 0, q.conn.longe | 0) : 0,
            mode === 'gg' ? q.step : 0, attOf(q).reduce((n, i, k) => n + i * 10 ** k, 0),   // 22: passo na Corrida Armada; 23: acessórios (mira + 10·cano + 100·pente)
            q.lo.f, q.lo.fm, q.lo.cd, q.lo.tt]);   // 24: modelo da faca; 25: pintura da faca; 26: cartão; 27: título
  }
  const snap = { t: 's', ts: +t.toFixed(4), st: state, tl, p, sc: teamScore };
  if (mode === 'dom') snap.fl = flags.map(f => [f.owner, f.cap, Math.round(f.prog * 100), f.contested ? 1 : 0]);
  if (mode === 'kc') snap.tg = tags.map(tg => [tg.id, tg.x, tg.y, tg.z, tg.team]);
  if (reveals.length) snap.rv = reveals.map(r => [r.k, r.owner, r.team, r2(r.until - t)]);
  if (smokes.length) snap.sm = smokes.map(s => [r2(s.x), r2(s.y), r2(s.z), s.r, r2(s.until - t)]);
  return snap;
}
// Anti-speedhack simples: compara o deslocamento com o tempo desde a última posição aceita.
const moveStats = { correcoes: 0 };
function acceptMove(me, x, y, z) {
  const t = now(), L = me.lastSt || { t, x: me.x, y: me.y, z: me.z };
  const dt = Math.min(1, t - L.t);
  const horiz = Math.hypot(x - L.x, z - L.z), up = y - L.y;
  if (horiz <= MAX_SPEED * 1.25 * dt + 1.0 && up <= 9 * dt + 1.7) {   // folga para pacotes agrupados e escalada
    me.x = x; me.y = y; me.z = z; me.lastSt = { t, x, y, z };
    return;
  }
  me.viol++; moveStats.correcoes++;
  me.lastSt = { t, x: me.x, y: me.y, z: me.z };
  me.conn?.send({ t: 'cor', x: r2(me.x), y: r2(me.y), z: r2(me.z) });
}
function cleanName(s, max) { return String(s || '').replace(/[^\p{L}\p{N} _\-.!?,:()]/gu, '').trim().slice(0, max); }
function handleConn(rawConn) {
  // com --lag, atrasa envio e recebimento para simular uma rede ruim
  const conn = LAG_MS ? {
    get open() { return rawConn.open; }, get rtt() { return rawConn.rtt; }, get backlog() { return rawConn.backlog; },
    closed: () => rawConn.closed(),
    send: o => { const s = typeof o === 'string' ? o : JSON.stringify(o); setTimeout(() => rawConn.send(s), LAG_MS); },
  } : rawConn;
  let me = null, M = null; setTimeout(() => { if (!M && rawConn.open) { try { rawConn.s?.destroy(); } catch { /* */ } } }, 20000).unref();   // conectou e não entrou: libera a vaga
  const novoMembro = m => {
    M = { id: nextId++, nome: cleanName(m.name, 16) || 'Jogador', lo: sanitizeLoadout(m.lo), time: [1, 2].includes(m.time) ? m.time : 0, pronto: 0, dono: !!m.dono && !!rawConn.local, p: null, trocouNome: 0, send: o => conn.send(o),
      // volta para o lobby sem desligar: o placar desta partida fica para trás
      sai: motivo => { if (!me) return; const q = me; me = M.p = null; M.nome = q.name; M.lo = q.nextLo || q.lo; M.time = q.querTime || 0; M.pronto = 0; tiraJogador(q); conn.send({ t: 'sai', m: motivo || '' }); } };
    membros.set(rawConn, M);
    if (M.dono && donoDaSala() === M) salaDono = leSala(m.sala);
  };
  const onmsg = m => {
    if (!m || typeof m.t !== 'string') return;
    if (m.t === 'pi') { conn.longe = Math.max(0, Math.min(999, m.p | 0)); conn.send({ t: 'po', c: m.c }); return; }
    if ((m.t === 'join' || m.t === 'lobby') && !me && m.v !== PROTO) { conn.send({ t: 'err', m: 'Versão do jogo diferente da do servidor. Recarregue a página (Ctrl+F5).' }); return; }
    if (m.t === 'lobby' && !M) {
      novoMembro(m); conn.send({ t: 'lb', id: M.id });
      avisaLobby();
      if (!m.volta) { console.log(`[lobby] ${M.nome} chegou`); avisaTodos(`${M.nome} entrou no lobby`, M); }
      return;
    }
    if (m.t === 'join' && !me) {
      if (!M) novoMembro(m);
      const D = donoDaSala(), sozinho = !humanos();
      // com o dono no menu, quem começa é ele: o pedido do convidado vale como "pronto"
      if (D && D !== M && !D.p && sozinho && !m.tk) { M.pronto = 1; conn.send({ t: 'espera' }); avisaLobby(); return; }
      const name = cleanName(m.name, 16) || 'Jogador';
      const color = Math.abs(m.color | 0) % PLAYER_COLORS.length;
      if (D && sozinho && !m.tk) {   // partida nova, nunca o resto da que os bots estavam jogando
        if (D === M && m.sala) salaDono = leSala(m.sala);
        const e = D === M && salaDono || partidaAgora(); nivel = e.bots; BL = BOT_LEVELS[nivel]; curta = e.dur === 'curta'; startMatch(false, { mode: e.mode, map: e.map });
      } else if (sozinho && m.sala && !m.tk) escolhePartida({ name }, { mode: fixo('modo') ? null : m.sala.mode, map: fixo('mapa') ? null : m.sala.map, bots: m.sala.bots, dur: m.sala.dur });   // primeiro a chegar já entra na partida que escolheu
      me = newPlayer(name, color, conn, false, m.lo);
      me.querTime = [1, 2].includes(m.time) ? m.time : 0; M.p = me; M.nome = name; M.pronto = 0;
      const back = reclaim(m.tk);
      if (back && MODES[mode].teams && back.team) me.team = back.team; else assignTeam(me);
      if (!back && mode === 'gg' && players.size > 1) me.step = Math.min(...[...players.values()].filter(p => p !== me).map(p => p.step));   // quem chega depois parte do último colocado
      if (back) { Object.assign(me, { k: back.k, d: back.d, score: back.score, step: back.step, recon: (back.recon | 0) + 1 }); for (const s of back.avail) me.avail.add(s); }
      me.token = crypto.randomBytes(12).toString('hex');
      conn.send({ ...welcomeInfo(), t: 'w', id: me.id, team: me.team, tk: me.token, back: back ? 1 : 0 });
      for (const s of me.avail) conn.send({ t: 'stk', i: s, on: 1 });
      avisaLobby();
      broadcast({ t: 'msg', m: back ? `${name} reconectou` : `${name} entrou na partida` });
      console.log(`[+] ${name} entrou (${players.size} na sala)`);
      if (D === M && sozinho) for (const N of membros.values()) if (!N.p) N.send({ t: 'vem', m: `${name} começou a partida` });   // a turma do lobby entra junto
      return;
    }
    if (!M) return;
    if (m.t === 'dir') return recebeRecado(M, rawConn, m);
    if (m.t === 'nome') {
      const novo = cleanName(m.m, 16), velho = me ? me.name : M.nome; if (!novo || novo === velho || now() - M.trocouNome < 0.5) return;
      M.trocouNome = now(); M.nome = novo; if (me) me.name = novo; avisaLobby(); avisaTodos(`${velho} agora é ${novo}`, M); return;
    }
    if (m.t === 'sala' && donoDaSala()) {
      if (donoDaSala() !== M) return conn.send({ t: me ? 'msg' : 'av', m: 'Só quem abriu a sala escolhe a partida' });
      salaDono = leSala(m); if (me) escolhePartida(me, { ...salaDono }, true); avisaLobby(); return;
    }
    if (!me) {   // no menu
      if (m.t === 'time') M.time = [1, 2].includes(m.v) ? m.v : 0; else if (m.t === 'pronto') M.pronto = m.v ? 1 : 0; else if (m.t === 'lo') M.lo = sanitizeLoadout(m.lo); else return;
      avisaLobby(); return;
    }
    if (m.t === 'encerra' && donoDaSala() === M) return encerraPartida(M);
    if (m.t === 'encerra' || m.t === 'sai') { const nome = me.name; M.sai(); broadcast({ t: 'msg', m: `${nome} voltou para o lobby` }); avisaLobby(); return; }
    switch (m.t) {
      case 'st': {
        if (!me.alive) return;
        const n = k => (Number.isFinite(+m[k]) ? +m[k] : null);
        const x = n('x'), y = n('y'), z = n('z'), H = WORLD.half;
        if (x !== null && z !== null && y !== null) acceptMove(me, Math.max(-H, Math.min(H, x)), Math.max(0, Math.min(30, y)), Math.max(-H, Math.min(H, z)));
        if (n('yw') !== null) me.yaw = +m.yw;
        if (n('pt') !== null) me.pitch = Math.max(-1.6, Math.min(1.6, +m.pt));
        if (n('ps') !== null) me.ps = Math.max(0, Math.min(2, m.ps | 0));
        if (n('ln') !== null) me.lean = Math.max(-1, Math.min(1, +m.ln));
        me.sprint = m.sp ? 1 : 0;
        const gi = me.guns.findIndex(g => g.w === (m.w | 0));
        if (gi >= 0) me.cur = gi;
        break;
      }
      case 'sh': onShot(me, m); break;
      case 'rl': onReload(me, m); break;
      case 'rc': onReloadCancel(me, m); break;
      case 'ml': onMelee(me, m); break;
      case 'vt': onVote(me, m.i); break;
      case 'time': me.querTime = [1, 2].includes(m.v) ? m.v : 0; if (!me.alive && escolhaTime(me)) me.team = escolhaTime(me); avisaLobby(); break;
      case 'pronto': me.pronto = !!m.v; avisaLobby(); confereProntos(); break;
      case 'sala': escolhePartida(me, m); break;
      case 'gr': onGrenade(me, m); break;
      case 'gp': if (me.alive && me.nadeCount > 0 && now() - (me.armouEm || 0) > 0.4) { me.armouEm = now(); broadcast({ t: 'np', i: me.id }, me); } break;   // armou o braço: só animação
      case 'ks': useStreak(me, String(m.i), m); break;
      case 'rs': if (!me.alive) me.respawnAt = Math.min(me.respawnAt, Math.max(now(), me.diedAt + QUICK_RESPAWN)); break;   // pulou a repetição
      case 'lo': {
        me.nextLo = sanitizeLoadout(m.lo); if (!me.alive) { me.lo = me.nextLo; me.nextLo = null; }
        const muda = me.lo.cd !== me.nextLo?.cd || me.lo.tt !== me.nextLo?.tt;   // cartão e título valem já, para o lobby
        if (me.nextLo) { me.lo.cd = me.nextLo.cd; me.lo.tt = me.nextLo.tt; me.lo.sp = me.nextLo.sp; }
        if (muda || !me.alive) avisaLobby();
        break;
      }
      case 'spr': {   // spray: um por vez, de perto, com intervalo
        const t = now(), p = Array.isArray(m.p) ? m.p.map(Number) : [], n = Array.isArray(m.n) ? m.n.map(Number) : [];
        if (!me.alive || t < (me.sprayAt || 0) || p.length !== 3 || n.length !== 3 || ![...p, ...n].every(Number.isFinite)) break;
        if (Math.hypot(p[0] - me.x, p[1] - me.y - 1.5, p[2] - me.z) > 6 || Math.abs(Math.hypot(...n) - 1) > 0.05) break;
        me.sprayAt = t + 4;
        broadcast({ t: 'spr', id: me.id, i: me.lo.sp, p: p.map(r2), n: n.map(r2) });
        break;
      }
      case 'ch': {
        const msg = cleanName(m.m, 90);
        if (!msg) break;
        const eq = m.eq && MODES[mode].teams ? 1 : 0, out = { t: 'ch', n: me.name, tm: me.team, m: msg, eq };
        // o chat da equipe só sai para a equipe: filtrar no cliente deixaria o adversário ler pela rede
        if (eq) { for (const p of players.values()) if (p.team === me.team) p.conn?.send(out); } else broadcast(out);
        break;
      }
    }
  };
  rawConn.onmsg = LAG_MS ? m => setTimeout(() => onmsg(m), LAG_MS) : onmsg;
  rawConn.onclose = () => {
    if (!M) return;
    const eraDono = donoDaSala() === M; membros.delete(rawConn);
    if (me) {
      limbo.set(me.token, { k: me.k, d: me.d, score: me.score, step: me.step, team: me.team, avail: [...me.avail], recon: me.recon | 0, until: now() + REJOIN_S });
      if (state === 'play') relato.quedas.push({ nome: me.name, aos_s: Math.round(now() - inicioPartida) });
      broadcast({ t: 'msg', m: `${me.name} saiu` }, me);
      tiraJogador(me); me = null;
    } else if (![...membros.values()].some(x => (x.p?.name || x.nome) === M.nome)) { const nome = M.nome; setTimeout(() => { if (![...membros.values()].some(x => (x.p?.name || x.nome) === nome)) { console.log(`[lobby] ${nome} saiu`); avisaTodos(`${nome} saiu do lobby`); } }, 6000).unref(); }   // quem só trocou de conexão volta antes disso
    if (eraDono && donoDaSala()) salaDono = leSala(null);
    avisaLobby();
  };
}
function tiraJogador(q) {
  players.delete(q.id);
  for (const p of players.values()) { if (p.target === q) p.target = null; if (p.lastHurtBy === q) p.lastHurtBy = null; }
  console.log(`[-] ${q.name} saiu (${players.size} na sala)`);
  rebalanceBots(); contaInfectados(); confereProntos();
}
// Devolve o placar de quem caiu. Se a conexão antiga ainda parece viva, encerra-a antes (o cliente percebeu a queda primeiro).
function reclaim(token) {
  if (typeof token !== 'string' || !token) return null;
  for (const p of players.values()) if (p.conn && p.token === token) { p.conn.closed(); break; }
  const s = limbo.get(token);
  limbo.delete(token);
  return s && s.until > now() ? s : null;
}
function rebalanceBots() {
  if (!MODES[mode].teams) return;
  const n = [0, 0, 0];
  for (const p of players.values()) n[p.team]++;
  const big = n[1] > n[2] + 1 ? 1 : n[2] > n[1] + 1 ? 2 : 0;
  if (!big) return;
  const b = [...players.values()].find(p => p.bot && p.team === big);
  if (b) { b.team = big === 1 ? 2 : 1; if (b.alive) { b.alive = false; b.respawnAt = now() + 1; } }
}

// ---------- Descoberta de servidores na LAN (UDP broadcast)
const BEACON_PORT = 41234;
const seen = new Map();
let udp = null;
function lanServers() {
  const t = Date.now();
  return [...seen.values()].filter(s => t - s.at < 7000).map(({ at, ...s }) => s);
}
function startBeacon() {
  if (!ANNOUNCE) return;
  try {
    udp = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    udp.on('error', () => { try { udp.close(); } catch { /* */ } udp = null; });
    udp.on('message', (buf, rinfo) => {
      try {
        const m = JSON.parse(buf.toString());
        if (m.jogo !== 'ArenaLAN' || (m.id === serverId)) return;
        seen.set(`${rinfo.address}:${m.porta}`, { host: rinfo.address, porta: m.porta, nome: String(m.nome).slice(0, 30),
                                                    jogadores: m.jogadores | 0, mapa: String(m.mapa).slice(0, 20), modo: String(m.modo).slice(0, 30), at: Date.now() });
      } catch { /* pacote inválido */ }
    });
    udp.bind(BEACON_PORT, () => {
      try { udp.setBroadcast(true); } catch { /* */ }
      setInterval(() => {
        if (!udp) return;
        const humans = [...players.values()].filter(p => !p.bot).length;
        const msg = Buffer.from(JSON.stringify({ jogo: 'ArenaLAN', id: serverId, porta: PORT, nome: `Sala de ${os.hostname()}`.slice(0, 30),
                                                 jogadores: humans, mapa: WORLD.name, modo: MODES[mode].name }));
        for (const addr of broadcastAddrs()) udp.send(msg, BEACON_PORT, addr, () => {});
      }, 2000);
    });
  } catch { udp = null; }
}
const serverId = crypto.randomBytes(6).toString('hex');
function broadcastAddrs() {
  const out = new Set(['255.255.255.255']);
  for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) {
    if (a.family !== 'IPv4' || a.internal || a.address.startsWith('169.254.')) continue;
    const ip = a.address.split('.').map(Number), mk = a.netmask.split('.').map(Number);
    out.add(ip.map((o, i) => (o & mk[i]) | (~mk[i] & 255)).join('.'));
  }
  return [...out];
}

// ---------- Servidor HTTP + upgrade para WebSocket
const server = http.createServer(serveStatic);
server.keepAliveTimeout = 120000; server.headersTimeout = 125000;   // com os 5 s padrão, a ponte às vezes usava uma conexão que acabou de fechar e o pedido se perdia
const conns = new Set(), MAX_CONEXOES = 40;
setInterval(() => { for (const c of conns) { c.heartbeat(); if (!c.open) conns.delete(c); } }, PING_MS);
server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key || (req.headers.upgrade || '').toLowerCase() !== 'websocket') return socket.destroy();
  if (conns.size >= MAX_CONEXOES) return socket.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');
  const accept = crypto.createHash('sha1').update(key + WS_GUID).digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
               `Sec-WebSocket-Accept: ${accept}\r\n\r\n`);
  const c = new Conn(socket); c.fora = deFora(req); c.local = donoAqui(req);
  conns.add(c);
  handleConn(c);
});

function botLoadout(i) {
  const E = ESTILOS[NOMES_ESTILO[i % NOMES_ESTILO.length]], pref = PRIMARIES.filter(k => E.armas.includes(WEAPONS[k].id));
  return { p: Math.random() < 0.8 && pref.length ? pick(pref) : pick(PRIMARIES), s: pick(SECONDARIES), g: Math.random() < 0.8 ? 0 : 1, k: i % PERKS.length, sk: (i * 7 + 3) % SKINS.length, cm: (i * 7) % CAMOS.length,
           f: i % KNIVES.length, fm: (i * 5 + 3) % CAMOS.length, cd: (i * 5) % CARTOES.length, tt: (i * 3 + 1) % TITULOS.length, sp: i % SPRAYS.length,
           a: ATTACHMENTS.map(l => (Math.random() < 0.5 ? 0 : Math.floor(Math.random() * l.length))) };
}
startMatch(true);
for (let i = 0; i < NBOTS; i++) {
  const b = newPlayer(`Bot ${BOT_NAMES[i % BOT_NAMES.length]}`, i % PLAYER_COLORS.length, null, true, {});
  b.estilo = NOMES_ESTILO[b.id % NOMES_ESTILO.length]; b.lo = sanitizeLoadout(botLoadout(b.id));
  b.care *= ESTILOS[b.estilo].care;
  assignTeam(b);
}

let last = now();
const tickStats = { n: 0, soma: 0, max: 0, bytes: 0 };
// Agendador com acumulador: no Windows o setInterval arredonda para ~15,6 ms (33 ms viravam ~47 ms).
let nextTick = now();
(function scheduler() {
  const t = now();
  for (let n = 0; t >= nextTick && n < 4; n++) { tick(); nextTick += TICK_MS / 1000; }
  if (t - nextTick > 0.5) nextTick = t;   // ficou muito para trás (PC travou): não tenta recuperar tudo
  setTimeout(scheduler, Math.max(1, (nextTick - now()) * 1000 - 1));
})();
function tick() {
  const t = now(), dt = Math.min(0.1, t - last);
  last = t;
  if (state === 'play') {
    for (const p of players.values()) {
      if (!p.alive && t >= p.respawnAt) spawn(p);
      // vida regenera depois de 4 s sem levar dano
      if (p.alive && p.hp < 100 && t - (p.lastHurtAt || 0) > 4) p.hp = Math.min(100, p.hp + 30 * dt);
      if (p.bot) updateBot(p, dt, t);
      else if (p.alive) { const o = p.prevPos || p; p.vx = (p.x - o.x) / Math.max(dt, 1e-3); p.vz = (p.z - o.z) / Math.max(dt, 1e-3); p.prevPos = { x: p.x, z: p.z }; }
    }
    updateProjectiles(dt, t);
    updateObjectives(dt, t);
    amostraPing(t);
    if (mode === 'inf') pacienteZero(t);
    if (t >= matchEnd) endMatch();
  } else if (t >= endAt) startMatch(false); else prepareNav();
  recordHistory(t);
  if ([...players.values()].some(p => p.conn)) {
    const snap = snapshot(t);
    const s = JSON.stringify(snap);
    tickStats.bytes += s.length;
    for (const p of players.values()) if (p.conn && p.conn.backlog < MAX_BACKLOG) p.conn.send(s);
  }
  const cost = (now() - t) * 1000;
  tickStats.n++; tickStats.soma += cost; tickStats.max = Math.max(tickStats.max, cost);
}
if (STATS) setInterval(() => {
  const s = tickStats;
  console.log(`[stats] tick ${TICK_HZ} Hz: média ${(s.soma / Math.max(1, s.n)).toFixed(3)} ms, pico ${s.max.toFixed(3)} ms, ` +
              `snapshot ~${Math.round(s.bytes / Math.max(1, s.n))} B | tiros ${JSON.stringify(shotStats)} | correções ${moveStats.correcoes}`);
  s.n = 0; s.soma = 0; s.max = 0; s.bytes = 0;
}, 5000);

function lanIps() {
  // placas virtuais (Hyper-V, WSL, VirtualBox, VMware, Docker) vão para o fim: o código principal tem que ser o da rede de verdade
  const ips = [], virtual = /vethernet|virtual|vmware|vbox|wsl|docker|loopback|hyper-v|bluetooth/i;
  for (const [nome, list] of Object.entries(os.networkInterfaces()))
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) ips.push({ ip: a.address, v: virtual.test(nome) ? 1 : 0, p: /^192\.168\./.test(a.address) ? 0 : /^10\./.test(a.address) ? 1 : /^172\./.test(a.address) ? 2 : 3 });
  return ips.sort((x, y) => x.v - y.v || x.p - y.p).map(x => x.ip);
}
function infoSala() {
  const ips = lanIps();
  return { jogo: 'ArenaLAN', v: M.PROTO, nome: `Sala de ${os.hostname()}`.slice(0, 30), jogadores: [...players.values()].filter(p => !p.bot).length,
           mapa: WORLD.name, modo: MODES[mode].name, codigos: ips.map(ip => ({ ip, codigo: SALA.codigoSala(ip, PORT) })) };
}
function openBrowser(url) {
  // tenta abrir em janela de aplicativo (Edge/Chrome); senão usa o navegador padrão
  const cands = [
    path.join(process.env['ProgramFiles(x86)'] || '', 'Microsoft/Edge/Application/msedge.exe'),
    path.join(process.env.ProgramFiles || '', 'Microsoft/Edge/Application/msedge.exe'),
    path.join(process.env.ProgramFiles || '', 'Google/Chrome/Application/chrome.exe'),
    path.join(process.env.LOCALAPPDATA || '', 'Google/Chrome/Application/chrome.exe'),
  ];
  const exe = cands.find(c => { try { return fs.existsSync(c); } catch { return false; } });
  if (exe) execFile(exe, [`--app=${url}`, '--start-maximized'], () => {});
  else if (process.platform === 'win32') exec(`start "" "${url}"`);
}

server.on('error', e => {
  console.error(e.code === 'EADDRINUSE' ? `\nA porta ${PORT} já está em uso. O Arena LAN já está aberto?` : e);
  setTimeout(() => process.exit(1), 8000);
});
server.listen(PORT, '0.0.0.0', () => {
  console.log('\n  ==============================');
  console.log('        ARENA LAN - servidor');
  console.log('  ==============================\n');
  console.log(`  Bots: ${NBOTS}  |  Dificuldade: ${DIFF}  |  Tick: ${TICK_HZ} Hz`);
  console.log(`  Modos: ${modeList.map(m => MODES[m].name).join(' → ')}  |  Mapas: ${mapList.join(', ')}\n`);
  console.log(`  Neste PC:      http://localhost:${PORT}`);
  for (const ip of lanIps()) console.log(`  Amigos na LAN: http://${ip}:${PORT}   (código da sala: ${SALA.mostraCodigo(SALA.codigoSala(ip, PORT))})`);
  console.log('  Pela internet: no menu do jogo, clique em "Jogar pela internet" e mande o link.');
  console.log('\n  Amigo não conecta? 1) Os dois na mesma rede (mesmo Wi-Fi ou cabo, sem "rede de convidados").');
  console.log('  2) Na primeira vez o Windows pergunta sobre o Firewall: marque "Redes privadas" e clique em Permitir.');
  console.log('  3) Se já negou: Painel de Controle > Firewall do Windows > Permitir um aplicativo > marque ArenaLAN.');
  console.log('  4) A rede do Windows precisa estar como "Privada" (Configurações > Rede > Propriedades).');
  console.log('  Ao fim de cada partida um relatório (ping, quedas, abates) é salvo na pasta "relatorios".');
  console.log('\n  Feche esta janela para encerrar o servidor.\n');
  startBeacon();
  if (OPEN_BROWSER) openBrowser(`http://localhost:${PORT}`);
});
