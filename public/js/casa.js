// Personagens originais da casa, esculpidos por ferramentas/esculpe.mjs: uma malha só, presa direto ao esqueleto do soldado, com sombra de
// contato e desgaste gravados nos vértices. As cores e os acabamentos vêm da skin, então o mesmo modelo rende pinturas bem diferentes.
import * as THREE from 'three';
import { A } from './assets.js';
import { TEMPO, matContorno } from './skins.js';

// zonas do molde: 0 chapa | 1 macacão | 2 cor viva | 3 metal escuro | 4 metal claro | 5 luz | 6 visor | 7 couro e tecido
const PADRAO = { liso: 0, onca: 1, perigo: 2, escama: 3, camuflado: 4, degrade: 5, laca: 6, hexa: 7, aneis: 8 };
const moldes = new Map();
function carrega(id) {
  if (!moldes.has(id)) moldes.set(id, fetch(`/assets/modelos/casa_${id}.esc`).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(monta).catch(e => { console.warn('personagem', id, e); moldes.delete(id); return null; }));
  return moldes.get(id);
}
export const preCarregaCasa = ids => ids.forEach(carrega);
function monta(buf) {
  const tam = new DataView(buf).getUint32(0, true), cab = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, tam))), n = cab.v, ini = 4 + tam, dv = new DataView(buf, ini, n * 20);
  const p = new Float32Array(n * 3), nor = new Int8Array(n * 3), zona = new Float32Array(n), ab = new Uint8Array(n * 2), si = new Uint16Array(n * 4), sw = new Uint8Array(n * 4), osso = cab.ossos.map(o => A.soldier.indice[o] ?? 0);
  for (let i = 0; i < n; i++) { const o = i * 20; for (let k = 0; k < 3; k++) { p[i * 3 + k] = dv.getInt16(o + k * 2, true) / 32767 * 1.3 + (k === 1 ? 1 : 0); nor[i * 3 + k] = dv.getInt8(o + 6 + k); } zona[i] = dv.getUint8(o + 9); ab[i * 2] = dv.getUint8(o + 10); ab[i * 2 + 1] = dv.getUint8(o + 11); for (let k = 0; k < 4; k++) { si[i * 4 + k] = osso[dv.getUint8(o + 12 + k)]; sw[i * 4 + k] = dv.getUint8(o + 16 + k); } }
  const at = { position: new THREE.BufferAttribute(p, 3), normal: new THREE.BufferAttribute(nor, 3, true), zona: new THREE.BufferAttribute(zona, 1), marca: new THREE.BufferAttribute(ab, 2, true), skinIndex: new THREE.BufferAttribute(si, 4), skinWeight: new THREE.BufferAttribute(sw, 4, true) }; at.suave = at.normal;
  const faz = l => { const g = new THREE.BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); g.setIndex(new THREE.BufferAttribute(l, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.4); return g; };
  const fim = ini + n * 20;
  return { perto: faz(new Uint16Array(buf.slice(fim, fim + cab.perto * 2))), longe: faz(new Uint16Array(buf.slice(fim + cab.perto * 2, fim + (cab.perto + cab.longe) * 2))) };
}
// acabamento: tintas da skin em `tinta` [chapa, macacão, viva, metal escuro, metal claro, luz, visor, couro]
export function matCasa(skin, lado = 0xffffff, aro = 0) {
  const t = skin.tinta, m = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.1 });
  const met = skin.metal ?? 0.35, prop = [[skin.fosco ?? 0.36, met], [0.82, 0], [0.4, met * 0.6], [0.42, 0.75], [0.26, 0.95], [0.4, 0], [0.08, 0.55], [0.78, 0]];
  const u = m.userData.u = { tinta: { value: t.map(c => new THREE.Color(c)) }, tinta2: { value: new THREE.Color(skin.tinta2 ?? t[2]) }, prop: { value: prop.map(p => new THREE.Vector2(...p)) }, padrao: { value: PADRAO[skin.estampa] ?? 0 }, tempo: TEMPO, luzF: { value: skin.luzF ?? 1.7 }, aro: { value: new THREE.Color(lado) }, aroForca: { value: aro }, clarao: { value: 0 } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float zona; attribute vec2 marca; flat varying float vZ; varying vec2 vMarca; varying vec3 vMolde;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZ = zona; vMarca = marca; vMolde = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      flat varying float vZ; varying vec2 vMarca; varying vec3 vMolde; uniform vec3 tinta[8], tinta2, aro; uniform vec2 prop[8]; uniform float tempo, luzF, aroForca, clarao; uniform int padrao;
      float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float r3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
      float gasto, luzC, relevo = 0.0; vec3 brilhoC;`)
      .replace('#include <map_fragment>', `int zi = int(vZ + 0.5); vec3 q = vMolde; float ao = vMarca.x, quina = vMarca.y, fino = saturate(1.4 - length(fwidth(q)) * 130.0);
        vec3 c = tinta[zi]; if (zi == 1) c = c * 1.5 + 0.012; brilhoC = vec3(0.0);
        if (zi == 0) {
          if (padrao == 1) { vec3 g = q * vec3(15.0, 17.0, 15.0), i = floor(g); float d = 9.0, d2 = 9.0; for (int a = 0; a < 8; a++) { vec3 o = vec3(a & 1, (a >> 1) & 1, a >> 2), w = i + o; vec3 r = w + vec3(h3(w), h3(w + 7.1), h3(w + 3.7)) * 0.8 - g; float k = length(r); if (k < d) d = k; } float anel = smoothstep(0.2, 0.26, d) * (1.0 - smoothstep(0.42, 0.48, d)) * step(0.32, r3(q * 46.0)); c = mix(mix(c, c * vec3(0.72, 0.5, 0.34), 1.0 - smoothstep(0.18, 0.24, d)), tinta2, anel); }
          else if (padrao == 2) { float f = step(0.5, fract((q.x + q.y) * 9.0)); c = mix(c, tinta2, f * step(0.62, r3(floor(q * vec3(5.0, 6.0, 4.0)) + 3.0))); }
          else if (padrao == 3) { vec2 g = vec2(atan(q.z, abs(q.x) < 0.2 ? q.x : q.x * 0.3) * 9.0, q.y * 34.0); float l = floor(g.y); vec2 f = vec2(fract(g.x + mod(l, 2.0) * 0.5) - 0.5, fract(g.y)); float e = length(f * vec2(1.0, 0.9)); c = mix(c, tinta2, smoothstep(0.25, 0.75, e) * 0.75); }
          else if (padrao == 4) { float n = r3(q * 11.0) + 0.5 * r3(q * 23.0); c = mix(c, tinta2, step(0.82, n)); c = mix(c, tinta2 * 0.45, step(1.02, n)); }
          else if (padrao == 5) c = mix(c, tinta2, smoothstep(1.25, 0.35, q.y + 0.12 * r3(q * 9.0)));
          else if (padrao == 6) { float v = r3(vec3(q.x * 26.0, q.y * 5.0, q.z * 26.0)); c = mix(c, tinta2, smoothstep(0.55, 0.9, v) * 0.55); }
          else if (padrao == 7) { vec2 g = (abs(q.x) > 0.24 ? q.xz : q.xy) * 42.0; vec2 r = vec2(1.0, 1.732), a = mod(g, r) - r * 0.5, b = mod(g - r * 0.5, r) - r * 0.5; vec2 k = dot(a, a) < dot(b, b) ? a : b; k = abs(k); float e = 0.5 - max(k.x, dot(k, r * 0.5)); c = mix(tinta2, c, smoothstep(0.03, 0.07, e)); }
          else if (padrao == 8) { float s = abs(q.x) > 0.24 && q.y > 1.3 ? abs(q.x) * 9.0 : q.y * 9.0, f = fract(s + 0.06 * sin(q.x * 60.0)); c = mix(c, tinta2, smoothstep(0.3, 0.33, f) * (1.0 - smoothstep(0.72, 0.75, f))); c = mix(c, tinta[4], (smoothstep(0.2, 0.23, f) - smoothstep(0.3, 0.33, f)) + (smoothstep(0.72, 0.75, f) - smoothstep(0.82, 0.85, f))); }
          { vec2 l = abs(fract(vec2(q.y * 7.0 + q.z * 1.5, q.x * 7.0 + q.z * 5.0)) - 0.5), w = fwidth(vec2(q.y * 7.0 + q.z * 1.5, q.x * 7.0 + q.z * 5.0)); float ln = max(1.0 - smoothstep(0.004, 0.012 + w.x, l.x), (1.0 - smoothstep(0.004, 0.012 + w.y, l.y)) * step(0.5, h3(floor(q * 7.0) + 2.0))) * saturate(1.0 - w.x * 6.0); c *= 1.0 - 0.45 * ln; }   // emendas finas na chapa
        }
        float ru = r3(q * 38.0), rf = r3(q * 190.0);
        gasto = (zi == 0 || zi == 2 || zi == 3) ? smoothstep(0.62, 0.95, quina * 1.25 + (ru - 0.5) * 0.75 + (rf - 0.5) * 0.3) : 0.0;   // quina descascada mostra o metal
        c = mix(c, vec3(0.62, 0.64, 0.67), gasto * 0.8);
        if (zi == 1) {   // macacão técnico: gomos acolchoados com costura, trama fina e a cor viva correndo num vivo discreto
          vec2 g = vec2(abs(q.x) > 0.24 && q.y > 1.3 ? q.x : atan(q.x - sign(q.x) * (q.y < 0.86 ? 0.09 : 0.0), q.z + 0.02) * 0.09, abs(q.x) > 0.24 && q.y > 1.3 ? atan(q.y - 1.44, q.z + 0.065) * 0.06 : q.y) * 30.0;
          vec2 r = vec2(g.x + g.y, g.x - g.y), k = abs(fract(r) - 0.5), w = fwidth(r); float cost = max(smoothstep(0.5 - 0.07 - w.x, 0.5, k.x), smoothstep(0.5 - 0.07 - w.y, 0.5, k.y)) * saturate(1.5 - max(w.x, w.y) * 2.0);
          relevo = (1.0 - cost) * 0.6; c = c * (1.0 + 0.55 * (1.0 - max(k.x, k.y) * 2.0)) * (1.0 - 0.6 * cost); c = mix(c, tinta[2] * 0.4, 0.03);
          c *= 1.0 + 0.24 * fino * sin((q.x + q.y) * 1500.0) * sin((q.y - q.x + q.z) * 1500.0);
        }
        if (zi == 7) c *= 0.86 + 0.28 * r3(q * 120.0) + 0.14 * fino * sin(q.y * 1700.0);
        c *= 0.93 + 0.14 * ru; c = mix(c, c * vec3(0.5, 0.44, 0.38), (1.0 - ao) * 0.6 * (zi == 5 ? 0.0 : 1.0));
        if (zi == 2) c = mix(c, tinta2, 0.35 * smoothstep(0.35, 0.8, r3(q * 7.0)));
        if (zi == 5) { luzC = 0.82 + 0.18 * sin(tempo * 2.4 + q.y * 5.0); brilhoC = c * luzF * luzC; c *= 0.25; }
        if (zi == 6) { float v = saturate(1.0 - dot(normalize(vNormal), normalize(vViewPosition))); c = mix(c, tinta2, pow(v, 1.5)); brilhoC = c * 0.12 * smoothstep(0.9, 1.0, fract(q.y * 3.0 - tempo * 0.25)); }
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(prop[zi].x, 0.32, gasto) + (r3(vMolde * 60.0) - 0.5) * 0.16 + (1.0 - vMarca.x) * 0.2, 0.05, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(prop[zi].y, 0.55, gasto);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float hh = zi == 1 ? relevo * 0.0016 : zi == 7 ? r3(vMolde * 260.0) * 0.0007 : zi == 0 || zi == 2 ? r3(vMolde * 90.0) * 0.00022 - gasto * 0.0004 : 0.0;   // relevo fino calculado na hora
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); vec3 gr = sign(dt) * (dFdx(hh) * r1 + dFdy(hh) * r2); normal = normalize(abs(dt) * normal - gr * fino); }`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= mix(0.4, 1.35, vMarca.x); reflectedLight.indirectSpecular *= vMarca.x * vMarca.x; reflectedLight.directDiffuse *= mix(0.55, 1.0, vMarca.x);')
      .replace('#include <opaque_fragment>', `outgoingLight += brilhoC;
        { float fr = 1.0 - saturate(dot(normal, normalize(vViewPosition))), lg = smoothstep(6.0, 18.0, length(vViewPosition)); outgoingLight += vec3(0.75, 0.86, 1.0) * pow(fr, 4.0) * 0.22 * vMarca.x; if (aroForca > 0.0) outgoingLight = mix(outgoingLight, aro * 1.15, saturate(pow(fr, 3.0) * aroForca * mix(0.1, 0.9, lg))); }
        outgoingLight = mix(outgoingLight, vec3(1.3, 1.25, 1.17), clarao);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'casa';
  return m;
}
// veste o soldado m com o personagem; enquanto a malha não chega, fica o boneco simples
export function vesteCasa(m, skin, lado) {
  m.casaId = skin.casa;
  carrega(skin.casa).then(T => {
    if (!T || m.casaId !== skin.casa || !m.rig) return;
    const esq = m.rig.meshes[0].skeleton, mat = matCasa(skin, lado, m.ally === null ? 0 : 0.85), nova = (g, mt) => { const s = new THREE.SkinnedMesh(g, mt); s.bind(esq, new THREE.Matrix4()); s.frustumCulled = false; m.rig.root.add(s); return s; };
    for (const x of m.rig.meshes) x.visible = false;
    const malha = nova(m.alta || m.ally === null ? T.perto : T.longe, mat); malha.castShadow = malha.receiveShadow = true;
    const contorno = m.ally === null ? null : nova(malha.geometry, matContorno(lado));
    m.casa = { T, malha, contorno, mat }; m.contorno = contorno; if (m.aura) { m.aura.visible = false; m.aura = null; }
  });
}
export function passoCasa(m) {
  const c = m.casa; if (!c) return; const g = m.alta ? c.T.perto : c.T.longe; if (c.malha.geometry !== g) { c.malha.geometry = g; if (c.contorno) c.contorno.geometry = g; }
  const u = m.mat.userData.u, v = c.mat.userData.u; v.clarao.value = u.clarao.value; v.aroForca.value = u.aroForca.value > 0.01 ? u.aroForca.value : 0;
}
export function soltaCasa(m) { m.casaId = null; if (m.casa) { m.casa.mat.dispose(); m.casa.contorno?.material.dispose(); m.casa = null; } }
// só a malha parada, para o retrato
export async function casaParada(skin) {
  const T = await carrega(skin.casa); if (!T) return null; const mat = matCasa(skin), raiz = new THREE.Mesh(T.perto, mat);
  return { raiz, caixa: new THREE.Box3(new THREE.Vector3(-0.13, 1.55, -0.12), new THREE.Vector3(0.13, 1.86, 0.16)), solta() { mat.dispose(); } };
}
