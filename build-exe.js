// Gera dist/ArenaLAN.exe (Node Single Executable Application) com o cliente embutido.
// - Os módulos compartilhados (public/shared/*.js, ESM) são embutidos no servidor (CommonJS) nos marcadores /*INLINE*/.
// - Todo arquivo de public/ vira asset automaticamente (não precisa registrar à mão).
// - Dos addons do Three.js entram só os importados pelo cliente, mais as dependências deles.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

// --saida=pasta permite gerar em outra pasta (ex.: quando o ArenaLAN.exe de dist/ está aberto)
const outArg = (process.argv.find(a => a.startsWith('--saida=')) || '').slice(8);
const ROOT = __dirname, DIST = path.join(ROOT, outArg || 'dist'), TMP = path.join(DIST, 'build');
const PUB = path.join(ROOT, 'public'), ADDONS = path.join(ROOT, 'node_modules/three/examples/jsm');
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(TMP, { recursive: true });

// 1) Embute os módulos compartilhados no servidor
function inlineModule(file, varName) {
  const src = fs.readFileSync(file, 'utf8');
  if (/^import /m.test(src)) throw new Error(`${file} não pode ter imports (é embutido no servidor)`);
  const names = [...src.matchAll(/^export (?:const|function|let) (\w+)/gm)].map(m => m[1]);
  return `const ${varName} = (() => {\n${src.replace(/^export (const|function|let) /gm, '$1 ')}\nreturn { ${names.join(', ')} };\n})();`;
}
let server = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
let inlined = 0;
server = server.replace(/\/\*INLINE\*\/ const (\w+) = require\('\.\/(public\/shared\/[\w.-]+)'\);/g, (_, v, rel) => { inlined++; return inlineModule(path.join(ROOT, rel), v); });
if (!inlined) throw new Error('Nenhum marcador /*INLINE*/ encontrado em server.js');
const bundle = path.join(TMP, 'bundle.cjs');
fs.writeFileSync(bundle, server);

// 2) Assets: tudo de public/ + build do three + addons usados (fechamento dos imports)
const assets = {};
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full);
    else assets['/' + path.relative(PUB, full).split(path.sep).join('/')] = full;
  }
})(PUB);
assets['/lib/three.module.js'] = path.join(ROOT, 'node_modules/three/build/three.module.js');
assets['/lib/three.core.js'] = path.join(ROOT, 'node_modules/three/build/three.core.js');
const importsOf = src => [...src.matchAll(/(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*['"]([^'"]+)['"]/g)].map(m => m[1] || m[2]);
const queue = [];
for (const [, file] of Object.entries(assets)) if (file.endsWith('.js') && file.startsWith(PUB))
  for (const spec of importsOf(fs.readFileSync(file, 'utf8'))) if (spec.startsWith('three/addons/')) queue.push(path.join(ADDONS, spec.slice(13)));
const seenAddon = new Set();
while (queue.length) {
  const f = path.normalize(queue.pop());
  if (seenAddon.has(f)) continue;
  if (!fs.existsSync(f)) throw new Error(`Addon não encontrado: ${f}`);
  seenAddon.add(f);
  assets['/lib/addons/' + path.relative(ADDONS, f).split(path.sep).join('/')] = f;
  for (const spec of importsOf(fs.readFileSync(f, 'utf8'))) {
    if (spec.startsWith('.')) queue.push(path.resolve(path.dirname(f), spec));
    else if (spec.startsWith('three/addons/')) queue.push(path.join(ADDONS, spec.slice(13)));
  }
}
// lista dos sons, para o pacote de quem entra pelo link (o .exe não sabe listar os próprios arquivos)
assets['/sons.json'] = path.join(TMP, 'sons.json');
fs.writeFileSync(assets['/sons.json'], JSON.stringify(Object.keys(assets).filter(r => /^\/assets\/sons\/.*\.ogg$/.test(r)).map(r => path.basename(r))));
const seaCfg = { main: bundle, output: path.join(TMP, 'sea-prep.blob'), disableExperimentalSEAWarning: true, assets };
const cfgPath = path.join(TMP, 'sea-config.json');
fs.writeFileSync(cfgPath, JSON.stringify(seaCfg, null, 2));
console.log(`Assets: ${Object.keys(assets).length} arquivos (${seenAddon.size} addons do three)`);
console.log('Gerando blob...');
execFileSync(process.execPath, ['--experimental-sea-config', cfgPath], { stdio: 'inherit' });

// 3) Copia o node.exe e injeta o blob
const exe = path.join(DIST, 'ArenaLAN.exe');
fs.copyFileSync(process.execPath, exe);
console.log('Injetando no executável...');
execFileSync(process.execPath, [
  path.join(ROOT, 'node_modules/postject/dist/cli.js'), exe, 'NODE_SEA_BLOB', seaCfg.output,
  '--sentinel-fuse', 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2',
], { stdio: 'inherit' });

// 4) Arquivos de apoio
fs.writeFileSync(path.join(DIST, 'arena-config.json'), JSON.stringify({
  porta: 3000, bots: 6, dificuldade: 'normal', modo: 'rotacao', mapa: 'rotacao',
  tempoPartida: 0, limiteAbates: 25, limiteEquipe: 75, abrirNavegador: true, anunciarNaRede: true, tickHz: 30,
}, null, 2));
for (const f of ['LEIA-ME.txt', 'CREDITOS.txt', 'JOGAR-NA-EMPRESA.txt']) if (fs.existsSync(path.join(ROOT, f))) fs.copyFileSync(path.join(ROOT, f), path.join(DIST, f));
fs.rmSync(TMP, { recursive: true, force: true });
console.log(`\nPronto: ${exe} (${(fs.statSync(exe).size / 1048576).toFixed(0)} MB)`);
