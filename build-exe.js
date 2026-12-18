// Gera dist/ArenaLAN.exe (Node Single Executable Application) com o cliente embutido.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = __dirname, DIST = path.join(ROOT, 'dist'), TMP = path.join(DIST, 'build');
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(TMP, { recursive: true });

// 1) Junta map.js (ESM) dentro do servidor (CommonJS), pois o .exe só aceita um script.
const mapSrc = fs.readFileSync(path.join(ROOT, 'public/shared/map.js'), 'utf8');
const names = [...mapSrc.matchAll(/^export (?:const|function) (\w+)/gm)].map(m => m[1]);
const inline = `const M = (() => {\n${mapSrc.replace(/^export (const|function) /gm, '$1 ')}\nreturn { ${names.join(', ')} };\n})();`;
let server = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
const marker = /\/\*MAP_INLINE\*\/.*$/m;
if (!marker.test(server)) throw new Error('Marcador MAP_INLINE não encontrado em server.js');
server = server.replace(marker, () => inline);
const bundle = path.join(TMP, 'bundle.cjs');
fs.writeFileSync(bundle, server);

// 2) Configuração SEA com os arquivos do cliente como assets.
const asset = p => path.join(ROOT, p);
const seaCfg = {
  main: bundle,
  output: path.join(TMP, 'sea-prep.blob'),
  disableExperimentalSEAWarning: true,
  assets: {
    'index.html': asset('public/index.html'),
    'game.js': asset('public/game.js'),
    'map.js': asset('public/shared/map.js'),
    'three.module.js': asset('node_modules/three/build/three.module.js'),
    'three.core.js': asset('node_modules/three/build/three.core.js'),
  },
};
const cfgPath = path.join(TMP, 'sea-config.json');
fs.writeFileSync(cfgPath, JSON.stringify(seaCfg, null, 2));
console.log('Gerando blob...');
execFileSync(process.execPath, ['--experimental-sea-config', cfgPath], { stdio: 'inherit' });

// 3) Copia o node.exe e injeta o blob.
const exe = path.join(DIST, 'ArenaLAN.exe');
fs.copyFileSync(process.execPath, exe);
console.log('Injetando no executável...');
execFileSync(process.execPath, [
  path.join(ROOT, 'node_modules/postject/dist/cli.js'), exe, 'NODE_SEA_BLOB', seaCfg.output,
  '--sentinel-fuse', 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2',
], { stdio: 'inherit' });

// 4) Arquivos de apoio.
fs.writeFileSync(path.join(DIST, 'arena-config.json'), JSON.stringify({
  porta: 3000, bots: 4, dificuldade: 'normal', tempoPartida: 300, limiteAbates: 25, abrirNavegador: true, tickHz: 30,
}, null, 2));
fs.copyFileSync(path.join(ROOT, 'LEIA-ME.txt'), path.join(DIST, 'LEIA-ME.txt'));
fs.rmSync(TMP, { recursive: true, force: true });
console.log(`\nPronto: ${exe} (${(fs.statSync(exe).size / 1048576).toFixed(0)} MB)`);
