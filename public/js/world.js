// Renderização: renderer, céu de fim de tarde, luz/sombra, mapa (cenario.js) e acabamento por preset.
// Sem nenhum efeito ligado a imagem sai direto para a tela; com efeitos, passa por posfx.js.
import * as THREE from 'three';
import { criaPos } from './posfx.js';
import { aplicaFiltro } from './filtro.js';
import { WORLD } from '../shared/map.js';
import { preset, S, efeitos } from './settings.js';
import { montarCenario, geografia, usaPBR, QUEBRA } from './cenario.js';
import { montaNatureza } from './natureza.js';
import { GLSL_CEU, criaNuvens } from './ceu.js';
import { TEMPO } from './skins.js';
import { carregaLuz, liga, luzEm } from './luzgi.js';
import { RELEVO } from './cenario.js';
import { temFumo, passaFumo, limpaFumo } from './fumo.js';
import { gradacaoDoMapa } from './gradacao.js';

const P = preset();
const POS = S.preset === 'alto' || S.preset === 'ultra';   // sombra mais macia e suavização dentro do pós
export const renderer = new THREE.WebGLRenderer({ antialias: !POS && S.preset !== 'baixo', powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * P.pixelRatio);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;   // mantém as cores vivas, sem escurecer
renderer.toneMappingExposure = 1.06;
aplicaFiltro(S.filtro, renderer);   // gradação de cor dentro do tone mapping (filtro.js)
renderer.shadowMap.enabled = P.shadows > 0;
renderer.shadowMap.type = POS ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;   // no Médio, a sombra mais leve
renderer.shadowMap.autoUpdate = false;
document.body.prepend(renderer.domElement);

export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(S.fov, innerWidth / innerHeight, 0.06, 900);
camera.rotation.order = 'YXZ';
scene.add(camera);
// cena separada para a arma em 1ª pessoa (não atravessa paredes, FOV próprio)
export const vmScene = new THREE.Scene();
export const vmCamera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.01, 10);
vmScene.add(vmCamera);

// ---------- Céu e luz: sol quente vindo do mar, sombra azulada e clara
export const SUN_DIR = new THREE.Vector3(-0.42, 0.62, 0.56).normalize();
const HORIZONTE = new THREE.Color(0xf3dcc0), NEVOA = new THREE.Color(0xdfd6cc);
scene.fog = new THREE.FogExp2(NEVOA, 0.0034);
const CEU = { topo: { value: new THREE.Color(0x5fa8d8) }, meio: { value: new THREE.Color(0xa9d0e0) }, horizonte: { value: HORIZONTE.clone() }, chao: { value: new THREE.Color(0xc9b190) },
  sol: { value: SUN_DIR.clone() }, corSol: { value: new THREE.Color(0xffd9a0) }, nA: { value: null }, nB: { value: null }, nM: { value: 0 }, nOn: { value: 0 } };
function makeSky() {
  return new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: CEU,
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `${GLSL_CEU} varying vec3 vDir;
      void main(){ gl_FragColor = vec4(corCeu(normalize(vDir), 1.0), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
}
const sky = makeSky();
sky.frustumCulled = false; sky.renderOrder = 5;   // depois do cenário: só pinta o que sobrou da tela
scene.add(sky);
{   // reflexo suave das armas e personagens, gerado do próprio céu
  const pmrem = new THREE.PMREMGenerator(renderer), s = new THREE.Scene();
  s.add(makeSky());
  scene.environment = vmScene.environment = pmrem.fromScene(s, 0.04).texture;
  scene.environmentIntensity = 0.55; vmScene.environmentIntensity = 0.65;
  pmrem.dispose();
}
let algodao;
{   // nuvens de algodão (quando as volumétricas estão desligadas)
  const geo = new THREE.IcosahedronGeometry(1, 2), m = new THREE.MeshLambertMaterial({ color: 0xfff6ea, emissive: 0x8d8f9c, emissiveIntensity: 0.55, fog: false });
  const lista = [];
  for (let i = 0; i < 15; i++) {
    const a = i / 15 * 6.283 + Math.sin(i * 7) * 0.3, d = 430 + (i % 4) * 60, y = 105 + (i * 37 % 90), k = 0.8 + (i * 13 % 7) / 9;
    for (let j = 0; j < 5; j++) { const t = (j - 2) * 19 * k; lista.push(new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * d - Math.sin(a) * t, y + (j % 2) * 5 * k, Math.sin(a) * d + Math.cos(a) * t), new THREE.Quaternion(), new THREE.Vector3(1, 0.62, 1).multiplyScalar((20 - Math.abs(j - 2) * 5) * k))); }
  }
  const nuvens = new THREE.InstancedMesh(geo, m, lista.length);
  lista.forEach((q, i) => nuvens.setMatrixAt(i, q)); nuvens.frustumCulled = false; nuvens.matrixAutoUpdate = false;
  scene.add(algodao = nuvens);
}
let nuvensVol = null;
const AR = { tempo: TEMPO, sol: SUN_DIR, tela: { value: 1080 } }, RICO = S.preset !== 'baixo';
let natureza = null;
usaPBR(POS, { baixo: 0, medio: 4, alto: 9, ultra: 16 }[S.preset]); RELEVO.relAlc.value = { baixo: 6, medio: 7.5, alto: 14, ultra: 20 }[S.preset];
scene.add(new THREE.HemisphereLight(0xc6ddff, 0xe6c8a6, 2.75));
const sun = new THREE.DirectionalLight(0xffe0b4, 2.75);
sun.castShadow = P.shadows > 0;
const SOMBRA = Math.max(3072, P.shadowSize || 0);   // um mapa só para a arena inteira: abaixo disso a borda fica serrilhada
sun.shadow.mapSize.set(SOMBRA, SOMBRA);
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; sun.shadow.intensity = 0.9;
scene.add(sun, sun.target);
// luzes da cena da arma: principal quente por cima do ombro, contraluz azulada para recortar o volume
const vmCeu = new THREE.HemisphereLight(0xd6e6fa, 0xc9a684, 1.7); vmScene.add(vmCeu);
const vmSol = new THREE.DirectionalLight(0xffe6c0, 2.5), vmContra = new THREE.DirectionalLight(0xa9cdf5, 1.1);
vmSol.position.set(-0.6, 1, 0.75); vmContra.position.set(0.9, 0.35, -0.8);
vmScene.add(vmSol, vmContra);

export function registerMaterial(m) { return m; }   // mantido por compatibilidade (antes ajustava as sombras em cascata)
export const shadowsOn = P.shadows > 0;

// ---------- Mapa
export const mapGroup = new THREE.Group();
scene.add(mapGroup);
export function buildMap() {
  for (const c of [...mapGroup.children]) { mapGroup.remove(c); c.geometry?.dispose(); }
  if (shadowsOn) mapGroup.add(fundoSombra);   // precisa ser o primeiro a entrar no mapa de sombra
  const morros = [];
  for (const m of montarCenario(WORLD, RICO, morros)) mapGroup.add(m);
  natureza?.solta(); natureza = null;
  if (RICO) { natureza = montaNatureza(WORLD, geografia(WORLD), morros, AR, CEU, S.preset, QUEBRA.fontes); scene.add(natureza.grupo); }
  carregaLuz(WORLD.id); gradacaoDoMapa(WORLD.id); limpaFumo();
  ajustaSol(); sombraPronta = !shadowsOn;   // no Baixo não há sombra para assar
}
// A cidade não se mexe: a sombra dela é desenhada uma vez. Depois, o mapa de sombra nunca é limpo por inteiro
// (isso custava memória de vídeo a cada quadro): só se restauram os trechos onde havia personagem no quadro anterior.
let sombraPronta = !shadowsOn, sombraFixa = null, sombraNova = true;
const TRECHOS = 48, ALCANCE = 4.5;   // m em volta de cada personagem; cobre o corpo caído e a arma
const trechos = new THREE.InstancedBufferAttribute(new Float32Array(TRECHOS * 4), 4);
const geoTrecho = new THREE.InstancedBufferGeometry();
geoTrecho.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
geoTrecho.setAttribute('trecho', trechos); geoTrecho.instanceCount = 0;
const fundoSombra = new THREE.Mesh(geoTrecho, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }));
fundoSombra.frustumCulled = false; fundoSombra.castShadow = true;
fundoSombra.customDepthMaterial = new THREE.ShaderMaterial({
  depthFunc: THREE.AlwaysDepth, blending: THREE.NoBlending, toneMapped: false, uniforms: { fixa: { value: null } },
  vertexShader: 'attribute vec4 trecho; varying vec2 vUv; void main(){ vec2 p = trecho.xy + position.xy * trecho.zw; vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }',
  fragmentShader: '#include <packing>\nuniform sampler2D fixa; varying vec2 vUv; void main(){ vec4 c = texture2D(fixa, vUv); gl_FragColor = c; gl_FragDepth = unpackRGBAToDepth(c); }',
});
const limpa = renderer.clear.bind(renderer);
renderer.clear = (...q) => { if (!sombraFixa || sombraNova || renderer.getRenderTarget() !== sun.shadow.map || !sun.shadow.map) limpa(...q); };
const _ps = new THREE.Vector3(), anteriores = [];
const fazSombra = o => o.userData.fazSombra || (o.userData.fazSombra = (() => { let s = false; o.traverse(x => { s ||= x.isMesh && x.castShadow; }); return s; })());
function marcaTrechos() {
  const c = sun.shadow.camera, rx = ALCANCE * 2 / (c.right - c.left), ry = ALCANCE * 2 / (c.top - c.bottom);
  let n = 0;
  sombraNova = !sun.shadow.map || anteriores.length > TRECHOS;
  if (sombraNova) trechos.setXYZW(n++, 0, 0, 1, 1);
  else for (const p of anteriores) trechos.setXYZW(n++, p[0], p[1], rx, ry);
  geoTrecho.instanceCount = n; trechos.needsUpdate = true;
  anteriores.length = 0;
  for (const o of scene.children) if (o !== mapGroup && !o.isLight && o.visible && fazSombra(o)) {
    _ps.copy(o.position).applyMatrix4(c.matrixWorldInverse).applyMatrix4(c.projectionMatrix);
    anteriores.push([_ps.x, _ps.y]);
  }
}
export const refazSombra = () => { if (shadowsOn) sombraPronta = false; };   // algo da cidade quebrou
const camCega = new THREE.PerspectiveCamera(1, 1, 0.1, 0.2); camCega.position.y = 5000; camCega.rotation.x = Math.PI / 2;
function assaSombra() {
  sombraPronta = true;
  sombraFixa?.dispose(); sun.shadow.map?.dispose(); sombraFixa = sun.shadow.map = null; geoTrecho.instanceCount = 0; anteriores.length = 0;
  const cidade = mapGroup.children.filter(m => m !== fundoSombra), some = scene.children.filter(o => o !== mapGroup && !o.isLight && o.visible);
  for (const m of cidade) m.castShadow = true;
  for (const o of some) o.visible = false;
  try {
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camCega);   // só interessa a sombra: a câmera não vê nada, e refazer no meio do jogo fica barato
    sombraFixa = sun.shadow.map; sun.shadow.map = null;   // o three cria outro mapa, igual, para os personagens
    if (sombraFixa) fundoSombra.customDepthMaterial.uniforms.fixa.value = sombraFixa.texture;
  } finally {   // aconteça o que acontecer, ninguém fica invisível
    for (const m of cidade) m.castShadow = !sombraFixa;
    for (const o of some) o.visible = true;
  }
}
// o mapa de sombra cobre o mapa inteiro, justo na direção da luz: não treme e não precisa seguir o jogador
function ajustaSol() {
  const H = WORLD.half + 1, c = sun.shadow.camera;
  sun.position.copy(SUN_DIR).multiplyScalar(110); sun.target.position.set(0, 0, 0);
  sun.updateMatrixWorld(); sun.target.updateMatrixWorld();
  c.position.copy(sun.position); c.lookAt(0, 0, 0); c.updateMatrixWorld();
  const inv = c.matrixWorld.clone().invert(), b = new THREE.Box3();
  for (const x of [-H, H]) for (const y of [0, 9]) for (const z of [-H, H]) b.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(inv));
  Object.assign(c, { left: b.min.x, right: b.max.x, bottom: b.min.y, top: b.max.y, near: 5, far: -b.min.z + 5 });
  c.updateProjectionMatrix(); sun.shadow.needsUpdate = true; renderer.shadowMap.needsUpdate = true;
}

// ---------- Acabamento
export const post = { damage: 0, flash: 0, saturation: 1, foco: 0 };   // foco: quanto da mira está armado
let pos = null;   // montado no primeiro quadro que precisar
export function trocaFiltro(nome) { aplicaFiltro(nome, renderer, [scene, vmScene], [pos?.material]); }
// dano e clarão: um retângulo por cima de tudo, desenhado só quando há o que mostrar
const veu = new THREE.Scene(), veuCam = new THREE.Camera();
const veuMat = new THREE.ShaderMaterial({
  transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { dano: { value: 0 }, clarao: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `uniform float dano, clarao; varying vec2 vUv;
    void main(){ float r = length(vUv - 0.5), a = dano * smoothstep(0.32, 0.78, r) * 0.85; gl_FragColor = mix(vec4(0.78, 0.08, 0.07, a), vec4(1.0), clarao); }`,
});
{ const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), veuMat); m.frustumCulled = false; veu.add(m); }

addEventListener('resize', () => {
  for (const c of [camera, vmCamera]) { c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); }
  renderer.setSize(innerWidth, innerHeight);
});

// Resolução automática: se os quadros demoram, desenha com menos pontos; se sobra folga, volta. A interface (HTML) continua nítida.
const ESCALA = { k: 1, soma: 0, n: 0, ant: 0, teto: 1, subiu: -99, calma: 0 };
export const escalaAtual = () => ESCALA.k;
function aplicaEscala(k) {
  ESCALA.k = k; const r = Math.min(devicePixelRatio, 2) * P.pixelRatio * k;
  renderer.setPixelRatio(r);
}
function ajustaEscala(time) {
  if (S.resAuto === false) { if (ESCALA.k !== 1) aplicaEscala(1); return; }
  const agora = performance.now(), dt = (agora - ESCALA.ant) / 1000; ESCALA.ant = agora;   // relógio próprio: o dt do jogo é cortado em quadros lentos
  if (dt > 0.3) return;   // carga de mapa ou aba em segundo plano não contam
  ESCALA.soma += dt; ESCALA.n++; if (ESCALA.soma < 0.75) return;
  const ms = ESCALA.soma / ESCALA.n * 1000; ESCALA.soma = ESCALA.n = 0;
  if (ms > 18.5 && ESCALA.k > 0.6) {
    if (time - ESCALA.subiu < 6) ESCALA.teto = ESCALA.k - 0.1;   // acabou de subir e não aguentou: não tenta de novo
    ESCALA.calma = 0; aplicaEscala(Math.max(0.6, ESCALA.k - (ms > 25 ? 0.2 : 0.1)));
  } else if (ms < 17.2 && ESCALA.k < ESCALA.teto - 0.01 && ++ESCALA.calma >= 2) { ESCALA.calma = 0; ESCALA.subiu = time; aplicaEscala(Math.min(ESCALA.teto, ESCALA.k + 0.1)); }
}

// a arma em 1ª pessoa mora noutra cena: recebe a luz rebatida do lugar onde o jogador está
const giVm = [0, 0, 0, 1], CEU_VM = [vmCeu.color.clone(), vmCeu.groundColor.clone()], _vm = new THREE.Vector3();
function luzDaArma(dt) {
  _vm.setFromMatrixPosition(camera.matrixWorld); const g = luzEm(_vm.x, _vm.y - 0.2, _vm.z), k = dt > 0 ? 1 - Math.exp(-dt * 7) : 1; for (let i = 0; i < 4; i++) giVm[i] += (g[i] - giVm[i]) * k;
  const c = 0.55 + 0.45 * Math.min(1, giVm[3] / 0.75), R = 1.1; vmCeu.color.copy(CEU_VM[0]).multiplyScalar(c); vmCeu.groundColor.copy(CEU_VM[1]).multiplyScalar(c);
  for (const [x, f] of [[vmCeu.color, 0.6], [vmCeu.groundColor, 1]]) { x.r += giVm[0] * R * f; x.g += giVm[1] * R * f; x.b += giVm[2] * R * f; }
  vmSol.intensity = 2.5 * (0.6 + 0.4 * Math.min(1, giVm[3] / 0.6)); scene.environmentIntensity = 0.55; vmScene.environmentIntensity = 0.65 * c;
}

renderer.info.autoReset = false;
const info = { calls: 0, triangles: 0, points: 0, lines: 0 };
export function render(dt, time) {
  Object.assign(info, renderer.info.render); renderer.info.reset();
  TEMPO.value = performance.now() / 1000 % 1000;
  ajustaEscala(time);
  if (!sombraPronta) assaSombra();
  if (shadowsOn) { marcaTrechos(); renderer.shadowMap.needsUpdate = true; }
  scene.userData.antes?.();   // gancho dos testes: reposiciona a câmera para as fotos
  sky.position.copy(camera.position);
  const on = efeitos();
  liga(on.gi); luzDaArma(dt); RELEVO.relOn.value = on.relevo ? 1 : 0; passaFumo(Math.min(scene.userData.camera0 ? scene.userData.camera0(dt) : dt, 0.1));
  AR.tela.value = renderer.domElement.height; natureza?.passo(TEMPO.value, dt, camera.position, on.vida);
  CEU.nOn.value = on.nuvens ? 1 : 0; algodao.visible = !on.nuvens;
  if (on.nuvens) (nuvensVol ||= criaNuvens(renderer, SUN_DIR, CEU)).passo(Math.min(dt, 0.1));
  if (on.ao || on.borrao || on.brilho || on.raios || on.lente || on.reflexo || on.vapor || on.contato || on.grad || on.foco && post.foco > 0.02 || on.fumo && temFumo()) {
    pos ||= criaPos({ renderer, scene, camera, vmScene, vmCamera, sol: SUN_DIR, ceu: CEU, sombra: () => (sombraFixa ? { mapa: sombraFixa.texture, matriz: sun.shadow.matrix } : null), amostras: S.preset === 'ultra' ? 4 : 2, toques: S.preset === 'ultra' ? 14 : 9, passosFumo: { ultra: 34, alto: 24 }[S.preset] || 16, passosContato: { ultra: 16, alto: 11 }[S.preset] || 6, escFumo: S.preset === 'ultra' ? 2 : S.preset === 'alto' ? 2 : 3 });
    pos.render(dt, on, post.damage, on.foco ? post.foco : 0);
  } else {
    pos?.esquece();
    renderer.autoClear = true;
    renderer.render(scene, camera);
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(vmScene, vmCamera);
  }
  if (post.damage > 0.01 || post.flash > 0.01) {
    veuMat.uniforms.dano.value = post.damage; veuMat.uniforms.clarao.value = post.flash;
    renderer.autoClear = false; renderer.render(veu, veuCam);
  }
  liga(false);   // o menu e os retratos usam os mesmos materiais, fora do mapa
  renderer.autoClear = true;   // o menu desenha com o mesmo renderer e precisa da tela limpa
}
export function stats() { return info; }
