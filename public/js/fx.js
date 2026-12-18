// Efeitos visuais: partículas (1 draw call por sistema), marcas de bala, tracers, cápsulas, explosões, fumaça e granadas.
import * as THREE from 'three';
import { scene, camera, renderer } from './world.js';
import { preset } from './settings.js';
import { stepGrenade } from '../shared/map.js';
import { rand } from './state.js';

const P = preset();

// ---------- Sistema de partículas em pontos
class Particles {
  constructor(max, additive) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.vel = new Float32Array(max * 3);
    this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
    this.life = new Float32Array(max); this.maxLife = new Float32Array(max);
    this.s0 = new Float32Array(max); this.s1 = new Float32Array(max); this.a0 = new Float32Array(max);
    this.grav = new Float32Array(max); this.drag = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('col', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { scale: { value: 600 } }, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute float size; attribute vec4 col; varying vec4 vCol; uniform float scale;
        void main(){ vCol = col; vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(size * scale / -mv.z, 1.0, 256.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec4 vCol; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d);
          if (r > 0.5) discard; gl_FragColor = vec4(vCol.rgb, vCol.a * smoothstep(0.5, 0.05, r)); }`,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }
  spawn(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, grav = 0, drag = 0) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.pos.set([x, y, z], i * 3); this.vel.set([vx, vy, vz], i * 3);
    this.col.set([r, g, b, a], i * 4);
    this.life[i] = life; this.maxLife[i] = life; this.s0[i] = s0; this.s1[i] = s1; this.a0[i] = a;
    this.grav[i] = grav; this.drag[i] = drag;
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {   // remove trocando pelo último
        const j = --this.n;
        if (i !== j) {
          this.pos.copyWithin(i * 3, j * 3, j * 3 + 3); this.vel.copyWithin(i * 3, j * 3, j * 3 + 3);
          this.col.copyWithin(i * 4, j * 4, j * 4 + 4);
          for (const a of [this.life, this.maxLife, this.s0, this.s1, this.a0, this.grav, this.drag]) a[i] = a[j];
          i--;
        }
        continue;
      }
      const k = 1 - this.life[i] / this.maxLife[i], dr = Math.exp(-this.drag[i] * dt);
      this.vel[i * 3] *= dr; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * dr - this.grav[i] * dt; this.vel[i * 3 + 2] *= dr;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * k;
      this.col[i * 4 + 3] = this.a0[i] * (1 - k) * (k < 0.1 ? k * 10 : 1);
    }
    const g = this.points.geometry;
    g.setDrawRange(0, this.n);
    g.attributes.position.needsUpdate = g.attributes.col.needsUpdate = g.attributes.size.needsUpdate = true;
    this.mat.uniforms.scale.value = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  }
}
const Q = P.particles;
const dust = new Particles(Math.round(1600 * Q), false);
const glow = new Particles(Math.round(1000 * Q), true);
const n = k => Math.max(1, Math.round(k * Q));

// ---------- Marcas de bala (InstancedMesh, mais antigas são reaproveitadas)
const decalTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grd.addColorStop(0, 'rgba(10,10,10,1)'); grd.addColorStop(0.3, 'rgba(25,22,20,0.9)'); grd.addColorStop(0.6, 'rgba(60,55,50,0.35)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  g.strokeStyle = 'rgba(20,20,20,0.5)'; g.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) { const a = Math.random() * 6.28; g.beginPath(); g.moveTo(32, 32); g.lineTo(32 + Math.cos(a) * 26, 32 + Math.sin(a) * 26); g.stroke(); }
  return new THREE.CanvasTexture(c);
})();
const DECALS = P.decals;
const decalMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.16),
  new THREE.MeshBasicMaterial({ map: decalTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), DECALS);
decalMesh.count = 0; decalMesh.frustumCulled = false;
scene.add(decalMesh);
let decalNext = 0;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1);
function addDecal(p, nrm) {
  _p.set(p[0] + nrm[0] * 0.01, p[1] + nrm[1] * 0.01, p[2] + nrm[2] * 0.01);
  _q.setFromUnitVectors(_z, new THREE.Vector3(...nrm));
  _q.multiply(new THREE.Quaternion().setFromAxisAngle(_z, Math.random() * 6.28));
  const s = rand(0.7, 1.3);
  _m.compose(_p, _q, _s.set(s, s, s));
  decalMesh.setMatrixAt(decalNext, _m);
  decalNext = (decalNext + 1) % DECALS;
  decalMesh.count = Math.min(DECALS, decalMesh.count + 1);
  decalMesh.instanceMatrix.needsUpdate = true;
}

// ---------- Impactos por material
const IMPACT = {
  concreto: [0.62, 0.6, 0.57], tijolo: [0.6, 0.38, 0.3], asfalto: [0.3, 0.3, 0.3], terra: [0.45, 0.36, 0.25],
  madeira: [0.5, 0.35, 0.2], metal: [0.55, 0.55, 0.58],
};
export function impact(p, nrm, mat) {
  if (mat === 'carne') return blood(p);
  const c = IMPACT[mat] || IMPACT.concreto;
  const nx = nrm ? nrm[0] : 0, ny = nrm ? nrm[1] : 1, nz = nrm ? nrm[2] : 0;
  for (let i = 0; i < n(mat === 'metal' ? 4 : 8); i++)
    dust.spawn(p[0], p[1], p[2], nx * rand(0.5, 2) + rand(-0.6, 0.6), ny * rand(0.5, 2) + rand(0, 0.8), nz * rand(0.5, 2) + rand(-0.6, 0.6),
               rand(0.5, 1.1), 0.05, rand(0.25, 0.5), c[0], c[1], c[2], 0.75, 1.5, 2.5);
  const sparks = mat === 'metal' ? 10 : mat === 'concreto' || mat === 'tijolo' ? 3 : 0;
  for (let i = 0; i < n(sparks); i++)
    glow.spawn(p[0], p[1], p[2], nx * rand(2, 6) + rand(-3, 3), ny * rand(2, 6) + rand(0, 3), nz * rand(2, 6) + rand(-3, 3),
               rand(0.12, 0.3), 0.04, 0.01, 1, 0.75, 0.35, 1, 14, 1);
  if (mat === 'madeira') for (let i = 0; i < n(4); i++)
    dust.spawn(p[0], p[1], p[2], nx * 3 + rand(-1, 1), ny * 3 + rand(0, 2), nz * 3 + rand(-1, 1), 0.6, 0.04, 0.03, 0.42, 0.28, 0.14, 1, 12, 0.5);
  if (nrm) addDecal(p, nrm);
}
export function blood(p) {
  for (let i = 0; i < n(7); i++)
    dust.spawn(p[0], p[1], p[2], rand(-1, 1), rand(-0.2, 1.2), rand(-1, 1), rand(0.25, 0.5), 0.06, rand(0.2, 0.35), 0.45, 0.04, 0.03, 0.85, 4, 2);
}

// ---------- Tracers (cilindros aditivos que viajam rápido)
const tracerGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 5, 1, true).rotateX(Math.PI / 2);
const tracers = [];
for (let i = 0; i < 40; i++) {
  const m = new THREE.Mesh(tracerGeo, new THREE.MeshBasicMaterial({ color: 0xffd08a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.visible = false; m.frustumCulled = false; scene.add(m);
  tracers.push({ m, a: new THREE.Vector3(), d: new THREE.Vector3(), len: 0, t: 0 });
}
let tracerNext = 0;
export function tracer(a, b, color = 0xffd08a) {
  const tr = tracers[tracerNext]; tracerNext = (tracerNext + 1) % tracers.length;
  tr.a.copy(a); tr.d.copy(b).sub(a); tr.len = tr.d.length(); tr.d.divideScalar(tr.len || 1); tr.t = 0;
  tr.m.material.color.set(color); tr.m.visible = true;
}
function updateTracers(dt) {
  for (const tr of tracers) {
    if (!tr.m.visible) continue;
    tr.t += dt;
    const head = Math.min(tr.len, tr.t * 420), tail = Math.max(0, head - 4.5);
    if (tail >= tr.len - 0.01) { tr.m.visible = false; continue; }
    tr.m.position.copy(tr.a).addScaledVector(tr.d, (head + tail) / 2);
    tr.m.lookAt(_p.copy(tr.m.position).add(tr.d));
    tr.m.scale.set(1, 1, Math.max(0.01, head - tail));
  }
}

// ---------- Clarões (luzes fixas no pool: o número de luzes não muda, evitando recompilar shaders)
const lights = [];
for (let i = 0; i < 3; i++) { const l = new THREE.PointLight(0xffb060, 0, 10, 2); scene.add(l); lights.push({ l, t: 0, peak: 0 }); }
let lightNext = 0;
export function flashLight(p, intensity = 6, dur = 0.06, dist = 10, color = 0xffb060) {
  const L = lights[lightNext]; lightNext = (lightNext + 1) % lights.length;
  L.l.position.copy(p); L.l.color.set(color); L.l.distance = dist; L.peak = intensity; L.t = dur; L.dur = dur;
}
function updateLights(dt) {
  for (const L of lights) { if (L.t > 0) { L.t -= dt; L.l.intensity = L.peak * Math.max(0, L.t / L.dur); } else L.l.intensity = 0; }
}

// ---------- Cápsulas ejetadas
const shellGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.03, 6);
const shellMat = new THREE.MeshStandardMaterial({ color: 0xc8a050, metalness: 0.9, roughness: 0.3 });
const shells = [];
for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(shellGeo, shellMat); m.visible = false; scene.add(m); shells.push({ m, v: new THREE.Vector3(), w: new THREE.Vector3(), t: 0, floor: 0 }); }
let shellNext = 0;
export function ejectShell(pos, right, up, floorY, shotgun) {
  const s = shells[shellNext]; shellNext = (shellNext + 1) % shells.length;
  s.m.position.copy(pos); s.m.visible = true; s.t = 1.6; s.floor = floorY;
  s.m.scale.setScalar(shotgun ? 2.2 : 1);
  s.v.copy(right).multiplyScalar(rand(1.8, 2.8)).addScaledVector(up, rand(1.5, 2.5));
  s.w.set(rand(-20, 20), rand(-20, 20), rand(-20, 20));
}
function updateShells(dt) {
  for (const s of shells) {
    if (!s.m.visible) continue;
    s.t -= dt;
    if (s.t <= 0) { s.m.visible = false; continue; }
    s.v.y -= 20 * dt;
    s.m.position.addScaledVector(s.v, dt);
    s.m.rotation.x += s.w.x * dt; s.m.rotation.z += s.w.z * dt;
    if (s.m.position.y < s.floor + 0.01) { s.m.position.y = s.floor + 0.01; s.v.y *= -0.3; s.v.x *= 0.5; s.v.z *= 0.5; s.w.multiplyScalar(0.5); }
  }
}

// ---------- Explosões
export function explosion(p, big = false) {
  const k = big ? 1.4 : 1;
  flashLight(new THREE.Vector3(p[0], p[1] + 1, p[2]), 60 * k, 0.25, 22 * k, 0xffa040);
  for (let i = 0; i < n(40 * k); i++) {
    const a = rand(0, 6.28), e = rand(0.1, 1.4), sp = rand(4, 14) * k;
    glow.spawn(p[0], p[1] + 0.3, p[2], Math.cos(a) * Math.cos(e) * sp, Math.sin(e) * sp, Math.sin(a) * Math.cos(e) * sp, rand(0.15, 0.45), 0.5 * k, 0.1, 1, rand(0.45, 0.75), 0.2, 1, 6, 3);
  }
  for (let i = 0; i < n(30 * k); i++) {
    const a = rand(0, 6.28), sp = rand(1, 5) * k;
    dust.spawn(p[0] + rand(-0.5, 0.5), p[1] + rand(0, 1), p[2] + rand(-0.5, 0.5), Math.cos(a) * sp, rand(1, 5) * k, Math.sin(a) * sp,
               rand(1.5, 3.2), 0.8 * k, rand(2.5, 4.5) * k, rand(0.18, 0.3), rand(0.16, 0.26), rand(0.14, 0.22), 0.85, -0.6, 1.6);
  }
  for (let i = 0; i < n(16); i++)
    dust.spawn(p[0], p[1] + 0.2, p[2], rand(-8, 8), rand(4, 12), rand(-8, 8), rand(0.8, 1.6), 0.07, 0.07, 0.25, 0.22, 0.18, 1, 20, 0.3);
}

// ---------- Fumaça (sprites grandes e macios)
const smokeTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  for (let i = 0; i < 18; i++) {
    const x = 64 + rand(-25, 25), y = 64 + rand(-25, 25), r = rand(25, 45);
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(255,255,255,0.22)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(c);
})();
const smokes = [];
export function smokeCloud(p, radius, dur) {
  const group = [];
  const count = Math.round(14 + 14 * Q);
  for (let i = 0; i < count; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xb9bcbf, transparent: true, depthWrite: false, opacity: 0, fog: true }));
    const a = rand(0, 6.28), r = Math.sqrt(Math.random()) * radius * 0.75;
    s.userData = { x: p[0] + Math.cos(a) * r, y: p[1] + rand(0.3, radius * 0.55), z: p[2] + Math.sin(a) * r, size: rand(3.5, 6), rot: rand(-0.2, 0.2) };
    s.position.set(p[0], p[1] + 0.3, p[2]);
    s.material.rotation = rand(0, 6.28);
    scene.add(s); group.push(s);
  }
  smokes.push({ group, t: 0, dur });
}
function updateSmokes(dt) {
  for (let i = smokes.length - 1; i >= 0; i--) {
    const sm = smokes[i];
    sm.t += dt;
    const grow = Math.min(1, sm.t / 2.2), fade = Math.min(1, Math.max(0, (sm.dur - sm.t) / 3));
    for (const s of sm.group) {
      const u = s.userData;
      s.position.x += (u.x - s.position.x) * Math.min(1, dt * 1.8);
      s.position.y += (u.y - s.position.y) * Math.min(1, dt * 1.8);
      s.position.z += (u.z - s.position.z) * Math.min(1, dt * 1.8);
      const sz = u.size * (0.3 + 0.7 * grow);
      s.scale.set(sz, sz, 1);
      s.material.rotation += u.rot * dt;
      s.material.opacity = 0.95 * grow * fade;
    }
    if (sm.t >= sm.dur) { for (const s of sm.group) { scene.remove(s); s.material.dispose(); } smokes.splice(i, 1); }
  }
}

// ---------- Granadas em voo (simulação igual à do servidor)
const nadeGeo = new THREE.SphereGeometry(0.07, 10, 8);
const nadeMats = [new THREE.MeshStandardMaterial({ color: 0x3d4a32, roughness: 0.6 }), new THREE.MeshStandardMaterial({ color: 0x8a8f94, roughness: 0.5, metalness: 0.4 })];
const nades = new Map();
export function nadeThrown(m) {
  const mesh = new THREE.Mesh(nadeGeo, nadeMats[m.k] || nadeMats[0]); mesh.castShadow = true;
  scene.add(mesh);
  nades.set(m.id, { mesh, k: m.k, g: { x: m.o[0], y: m.o[1], z: m.o[2], vx: m.v[0], vy: m.v[1], vz: m.v[2] }, by: m.by, t: 0, fuse: m.f });
}
export function nadeGone(id) { const n = nades.get(id); if (n) { scene.remove(n.mesh); nades.delete(id); } }
export function liveNades() { return nades; }
function updateNades(dt) {
  for (const nd of nades.values()) {
    nd.t += dt;
    for (let s = 0; s < 4; s++) stepGrenade(nd.g, dt / 4);
    nd.mesh.position.set(nd.g.x, nd.g.y, nd.g.z);
    nd.mesh.rotation.x += dt * 8;
    if (nd.t > nd.fuse + 1) nadeGone([...nades.entries()].find(([, v]) => v === nd)?.[0]);
  }
}
// Desenha uma vez, num quadro que ninguém vê, tudo o que nasce invisível (traçante, cápsula, granadas, fumaça, marca e
// "extra"): sem isto a placa de vídeo só compila os shaders no primeiro tiro e o jogo trava por ~0,2 s.
export function warmup(draw, extra = []) {
  const at = camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(3).add(camera.position);
  const temp = [...nadeMats.map(m => new THREE.Mesh(nadeGeo, m)),
                new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0, fog: true }))];
  for (const o of temp) { o.position.copy(at); scene.add(o); }
  const objs = [tracers[0].m, shells[0].m, ...temp, ...extra].map(o => [o, o.visible, o.frustumCulled]);
  for (const [o] of objs) { o.visible = true; o.frustumCulled = false; }
  const count = decalMesh.count;
  decalMesh.count = Math.max(1, count);
  draw();
  decalMesh.count = count;
  for (const [o, visible, culled] of objs) { o.visible = visible; o.frustumCulled = culled; }
  for (const o of temp) scene.remove(o);
  temp[temp.length - 1].material.dispose();
}
// fumaça saindo da granada de fumaça antes de estourar / rastro da frag
export function update(dt) {
  dust.update(dt); glow.update(dt);
  updateTracers(dt); updateLights(dt); updateShells(dt); updateSmokes(dt); updateNades(dt);
}
