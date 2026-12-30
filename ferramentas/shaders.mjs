// Grava a lista de shaders que o jogo usa em cada qualidade, para aquece.js prepará-los em paralelo. Rode depois de mexer em material ou
// efeito: npm run shaders (abre o Edge ou o Chrome sem janela, joga uns segundos em cada qualidade e escreve public/shaders/*.json).
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), SAI = path.join(RAIZ, 'public', 'shaders'), P = 3981, D = 9381, z = ms => new Promise(r => setTimeout(r, ms));
const nav = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(f => fs.existsSync(f)); if (!nav) throw new Error('Precisa do Edge ou do Chrome.');
const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'arena-shaders-')); fs.mkdirSync(SAI, { recursive: true });
const srv = spawn(process.execPath, ['server.js', String(P), '4', 'facil', '--sem-navegador', '--sem-anuncio'], { cwd: RAIZ, stdio: 'ignore' }); await z(2000);
const e = spawn(nav, ['--headless=new', '--no-first-run', `--remote-debugging-port=${D}`, `--user-data-dir=${perfil}`, '--mute-audio', '--disable-features=CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--window-size=1366,768', 'about:blank'], { stdio: 'ignore' });
let a; for (let i = 0; i < 40 && !a; i++) { await z(500); try { a = (await (await fetch(`http://127.0.0.1:${D}/json`)).json()).find(t => t.type === 'page'); } catch { /* */ } }
const w = new WebSocket(a.webSocketDebuggerUrl); await new Promise(r => { w.onopen = r; }); let n = 0; const m = new Map(); w.onmessage = x => { const d = JSON.parse(x.data); m.get(d.id)?.(d); };
const cmd = (method, params = {}) => new Promise(r => { m.set(++n, r); w.send(JSON.stringify({ id: n, method, params })); }), js = x => cmd('Runtime.evaluate', { expression: `(async()=>{${x}})()`, awaitPromise: true, returnByValue: true }).then(r => r.result?.result?.value);
await cmd('Page.enable'); await cmd('Emulation.setFocusEmulationEnabled', { enabled: true });   // página "escondida" quase não desenha e a lista saía sem os personagens
await cmd('Page.addScriptToEvaluateOnNewDocument', { source: `(()=>{const R=globalThis.R=[],G=WebGL2RenderingContext.prototype,S=new WeakMap(),A=new WeakMap(),B=new WeakMap(),h=(k,f)=>{const o=G[k];G[k]=function(...a){f.apply(this,a);return o.apply(this,a)}};
h('shaderSource',(s,t)=>S.set(s,t));h('attachShader',(p,s)=>A.set(p,[...(A.get(p)||[]),s]));h('bindAttribLocation',(p,i,x)=>B.set(p,[...(B.get(p)||[]),[i,x]]));h('linkProgram',p=>R.push([...A.get(p).map(s=>S.get(s)),B.get(p)||[]]))})()` });
for (const q of ['baixo', 'medio', 'alto', 'ultra']) {
  fs.rmSync(path.join(SAI, `${q}.json`), { force: true });   // sem a lista velha, só entra o que o jogo pede mesmo
  await cmd('Page.navigate', { url: `http://127.0.0.1:${P}/` }); await z(2500);
  await js(`const s=await import('/js/settings.js');s.S.preset='${q}';s.saveSettings()`); await cmd('Page.reload');
  for (let i = 0; i < 90; i++) { await z(1000); if (await js(`return document.getElementById('loading').classList.contains('hide')`)) break; } await z(6000);
  await js(`const g=await import('/js/state.js');globalThis.G=g.G;g.emit('play')`); for (let i = 0; i < 60; i++) { await z(1000); if (await js('return !!G.joined')) break; }
  // efeitos raros (granada, abate, mar) pedem o shader só quando aparecem: joga até passar 20 s sem nenhum novo, no máximo 90 s
  for (let i = 0, tem = 0, quieto = 0; i < 90 && (i < 30 || quieto < 20); i++) { await z(1000); const q2 = await js('return new Set(R.map(x=>JSON.stringify(x))).size'); quieto = q2 > tem ? 0 : quieto + 1; tem = q2; }
  const L = [...new Set(JSON.parse(await js('return JSON.stringify(R.map(x=>JSON.stringify(x)))')))].map(x => JSON.parse(x)), linhas = new Map(), idx = s => s.split('\n').map(l => { if (!linhas.has(l)) linhas.set(l, linhas.size); return linhas.get(l); });
  const programas = L.map(([v, f, b]) => [idx(v), idx(f), b]); if (await js('return document.visibilityState') !== 'visible') throw new Error(`${q}: a página ficou escondida, rode de novo`); if (programas.length < 30) throw new Error(`${q}: só ${programas.length} shaders, algo falhou`);
  fs.writeFileSync(path.join(SAI, `${q}.json`), JSON.stringify({ linhas: [...linhas.keys()], programas })); console.log(q, programas.length, 'shaders');
}
await Promise.race([cmd('Browser.close'), z(3000)]); e.kill(); srv.kill(); await z(1500); fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); process.exit();
