// Movimento dos soldados: passada casada com a velocidade real, pés plantados no chão e tronco que mira sem tremer.
// Não depende da cena nem da tela, para que testes/movimento.test.js possa medir o resultado quadro a quadro.
// Ideia central: os clipes dão o desenho da perna; a direção e o tamanho do passo são refeitos por cima (IK), então
// andar de lado, de costas ou mudar de direção nunca exige trocar de animação nem girar o quadril de repente.
import * as THREE from 'three';
import { wp, wq, rotateBoneWorld, handsToGun, limpaPose } from './rig.js';
import { CoiceCorpo } from './coice.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), aprox = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
const ang = a => Math.atan2(Math.sin(a), Math.cos(a)), suave = k => k * k * (3 - 2 * k);
const ANDA = ['Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop'], AGACHA = 'Crouch_Fwd_Loop', LADOS = ['l', 'r'];

// ---------- Medida dos clipes: fase do primeiro apoio e centro do passo. APOIO = fração do ciclo com o pé no chão
const N = 48, APOIO = { Walk_Loop: 0.56, Jog_Fwd_Loop: 0.36, Sprint_Loop: 0.27, Crouch_Fwd_Loop: 0.48 };
export function medePassos(T) {
  const cena = T.scene.clone(true), o = {};
  cena.traverse(b => { if (b.isBone) o[b.name] = b; });
  T.passos = {};
  for (const n of [...ANDA, AGACHA]) {
    const clip = T.lower[n]; if (!clip) continue;
    const mx = new THREE.AnimationMixer(cena), ac = mx.clipAction(clip).play(), z = { l: [], r: [] };
    for (let i = 0; i < N; i++) {
      ac.time = i / N * clip.duration; mx.update(0); cena.updateMatrixWorld(true);
      for (const s of LADOS) { const p = wp(o['foot_' + s]); z[s].push(p.z); }
    }
    mx.stopAllAction(); mx.uncacheRoot(cena);
    const off = ((z.l.indexOf(Math.max(...z.l)) + 1) % N) / N;   // primeiro apoio do pé esquerdo: o ponto mais avançado
    const todos = [...z.l, ...z.r];
    T.passos[n] = { dur: clip.duration, off, z0: (Math.max(...todos) + Math.min(...todos)) / 2 };
  }
  return T.passos;
}

const JUNTAS = ['thigh_', 'calf_', 'foot_'];
const novoPe = () => ({ preso: false, p: V(), yaw: 0, e: V(), ey: 0, k: -1, de: V(), deYaw: 0, alto: 0, fim: V(), fimYaw: 0 });
export function novoAnim() {
  return { pronto: false, fase: Math.random(), t: Math.random() * 5, v: V(), vb: V(), ac: V(), ant: V(), corpo: 0, mira: 0, pitch: 0, ps: 0, lean: 0, anda: false, vira: false,
    ar: 0, noAr: false, vyAr: 0, pouso: 0, pousoV: 0, desl: 0, corre: 0, quedaQ: 0, coice: new CoiceCorpo(), troca: 0, recarga: 0, recT: 0, golpe: 0, joga: -1, jogaK: 0, dor: 0, dorDir: [0, 0, 0], pes: { l: novoPe(), r: novoPe() }, pesos: {} };
}

// ---------- IK de perna: leva o tornozelo ao alvo com o joelho sempre para a frente
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _f = V(), _g = V(), _q = Q(), _q2 = Q(), _q3 = Q(), _u = V(), _w = V();
function apontaOsso(osso, de, para) {
  wp(osso, _f); _u.copy(de).sub(_f).normalize(); _w.copy(para).sub(_f).normalize();
  _q.setFromUnitVectors(_u, _w); osso.quaternion.copy(wq(osso.parent, _q2).invert().multiply(_q.multiply(wq(osso, _q3)))).normalize(); osso.updateMatrixWorld(true);
}
function pernaIK(b, s, alvo, frente) {
  const T = b['thigh_' + s], C = b['calf_' + s], F = b['foot_' + s];
  wp(T, _a); wp(C, _b); wp(F, _c);
  const l1 = _a.distanceTo(_b), l2 = _b.distanceTo(_c);
  _d.copy(alvo).sub(_a); const D = clamp(_d.length(), 0.34, (l1 + l2) * 0.978); _d.normalize();
  const cosA = clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1);
  _e.copy(frente).addScaledVector(_d, -frente.dot(_d)).normalize();
  _g.copy(_a).addScaledVector(_d, cosA * l1).addScaledVector(_e, Math.sqrt(1 - cosA * cosA) * l1);
  const fim = _e.copy(_a).addScaledVector(_d, D);
  apontaOsso(T, _b, _g); apontaOsso(C, wp(F, _c), fim);
}
function poeRot(osso, q) { osso.quaternion.copy(wq(osso.parent, _q2).invert().multiply(q)).normalize(); osso.updateMatrixWorld(true); }

const _m = V(), _alvo = V(), _frente = V(), _lat = V(), _qa = Q(), _qb = Q(), _rootQ = Q(), _peQ = { l: Q(), r: Q() }, _peP = { l: V(), r: V() };
const pesosAlvo = {};
/** Anima um soldado. st: {x,y,z,yaw,pitch,ps,lean}; chaoEm(x,y,z) devolve a altura do piso sob o ponto. */
export function anima(an, rig, root, body, T, st, dt, chaoEm) {
  const b = rig.bones, passos = T.passos;
  if (!an.pronto) {
    an.pronto = true; an.ant.set(st.x, st.y, st.z); an.corpo = an.mira = st.yaw; an.pitch = st.pitch || 0; an.ps = st.ps || 0; an.v.set(0, 0, 0); an.vb.set(0, 0, 0); an.noAr = false;
    for (const s of LADOS) an.pes[s] = novoPe();
    limpaPose(rig);   // renasceu: nada do tombo pode sobrar
  }
  // velocidade real (do deslocamento) e a suavizada, que comanda a passada: inverter o sentido passa por zero
  const px = st.x - an.ant.x, py = st.y - an.ant.y, pz = st.z - an.ant.z;
  if (dt <= 0) return;
  let salto = Math.hypot(px, pz) / dt > 22 || Math.abs(py) / dt > 40;
  an.ant.set(st.x, st.y, st.z);
  _m.set(salto ? 0 : px / dt, 0, salto ? 0 : pz / dt);
  const vy = salto ? 0 : py / dt;
  an.v.lerp(_m, 1 - Math.exp(-13 * dt));
  _m.copy(an.v).sub(an.vb); an.vb.lerp(an.v, 1 - Math.exp(-6 * dt));   // diferença das duas = aceleração percebida
  an.ac.lerp(_m, 1 - Math.exp(-9 * dt));
  if (salto) for (const s of LADOS) an.pes[s] = novoPe();
  const sp = Math.hypot(an.v.x, an.v.z);
  an.anda = an.anda ? sp > 0.35 : sp > 0.7;
  an.ps = aprox(an.ps, st.ps || 0, 11, dt); an.lean = aprox(an.lean, st.lean || 0, 10, dt);
  // mira: segue o jogador com teto de giro, para um estalo de mouse virar um giro rápido e não um salto
  const dm = ang(st.yaw - an.mira); an.mira += clamp(dm * (1 - Math.exp(-24 * dt)), -15 * dt, 15 * dt);
  an.pitch = aprox(an.pitch, clamp(st.pitch || 0, -1.2, 1.2), 20, dt);
  // chão, pulo e pouso com peso
  const piso = chaoEm(st.x, st.y, st.z), alt = st.y - piso;
  const ar = an.noAr ? alt > 0.06 : alt > 0.22 || (vy > 2.2 && alt > 0.05);
  if (an.noAr && !ar) an.pousoV -= clamp(-an.vyAr * 0.2, 0.25, 1.9);
  an.noAr = ar; if (ar) an.vyAr = vy;
  an.ar = aprox(an.ar, ar ? 1 : 0, ar ? 13 : 16, dt);
  an.pousoV += (-an.pouso * 190 - an.pousoV * 21) * Math.min(dt, 0.03); an.pouso = clamp(an.pouso + an.pousoV * Math.min(dt, 0.03), -0.26, 0.06);
  const deitado = clamp(an.ps - 1, 0, 1), agach = clamp(an.ps, 0, 1);
  an.desl = aprox(an.desl, !ar && st.ps === 1 && sp > 5.4 ? 1 : 0, 9, dt);
  const arma = rig.faca ? 0.5 : 1;
  an.corre = aprox(an.corre, sp > 6.1 && !ar && !st.ps && !st.atira && !an.recT ? clamp((sp - 6.1) / 0.8, 0, 1) : 0, 8, dt);

  // corpo x mira: parado, as pernas esperam a mira se afastar e então dão passos; andando, acompanham
  let dif = ang(an.mira - an.corpo);
  if (an.anda || ar || st.ps > 1) an.vira = true; else if (Math.abs(dif) > 0.75) an.vira = true; else if (Math.abs(dif) < 0.06) an.vira = false;
  if (an.vira) an.corpo += clamp(dif * (1 - Math.exp(-(an.anda ? 13 : 8) * dt)), -11 * dt, 11 * dt);
  dif = ang(an.mira - an.corpo); if (Math.abs(dif) > 1.15) { an.corpo += dif - Math.sign(dif) * 1.15; dif = Math.sign(dif) * 1.15; }
  root.position.set(st.x, st.y, st.z); root.rotation.y = an.corpo + Math.PI;

  // direção do passo no referencial do corpo (+Z frente, +X esquerda)
  const cs = Math.cos(an.corpo + Math.PI), sn = Math.sin(an.corpo + Math.PI);
  const lx = (an.v.x * cs - an.v.z * sn), lz = (an.v.x * sn + an.v.z * cs), rel = sp > 0.05 ? Math.atan2(lx, lz) : 0;
  const quadril = (0.42 * Math.sin(2 * rel) + 0.22 * Math.sin(rel)) * clamp(sp / 2, 0, 1);
  an.quadril = aprox(an.quadril || 0, quadril, 9, dt);

  // pesos contínuos pela velocidade, com as fases casadas no primeiro apoio do pé esquerdo
  const sv = an.sv = aprox(an.sv || 0, sp, 8, dt);
  const w1 = clamp((sv - 1.5) / 1.3, 0, 1), w2 = clamp((sv - 5.1) / 1.7, 0, 1), mov = an.anda && !an.desl0 ? 1 : 0, solo = 1 - an.ar;
  an.mov = aprox(an.mov || 0, mov, 10, dt);
  for (const n in rig.lower) pesosAlvo[n] = 0;
  pesosAlvo.Idle_Loop = (1 - an.mov) * (1 - agach) * solo; pesosAlvo.Crouch_Idle_Loop = (1 - an.mov) * agach * solo;
  pesosAlvo.Walk_Loop = an.mov * (1 - agach) * (1 - w1) * solo; pesosAlvo.Jog_Fwd_Loop = an.mov * (1 - agach) * w1 * (1 - w2) * solo;
  pesosAlvo.Sprint_Loop = an.mov * (1 - agach) * w2 * solo; pesosAlvo[AGACHA] = an.mov * agach * solo; pesosAlvo.Jump_Loop = an.ar;
  let apoioF = 0, z0 = 0, wt = 0;
  for (const n of [...ANDA, AGACHA]) { const w = pesosAlvo[n], p = passos[n]; if (!p || w < 1e-3) continue; apoioF += w * APOIO[n]; z0 += w * p.z0; wt += w; }
  if (wt > 0) { apoioF /= wt; z0 /= wt; } else apoioF = APOIO.Walk_Loop;
  // o pé apoiado anda 'alcance' metros para trás em relação ao corpo: daí saem a cadência e o tamanho do passo, sem patinar
  const alcance = Math.min(agach > 0.5 ? 0.62 : 0.82, 0.38 + 0.1 * sv), ciclo = Math.min(alcance / Math.max(sp * apoioF, 0.01), 1.15);
  if (an.anda) an.fase = (an.fase + dt / ciclo) % 1;
  // passo como vetor: inverter o sentido passa por zero em vez de jogar o pé para o outro lado
  const kp = 1 - Math.exp(-15 * dt), pv = (an.pv ||= { x: 0, z: 0 }); pv.x += (lx * ciclo * apoioF - pv.x) * kp; pv.z += (lz * ciclo * apoioF - pv.z) * kp;
  an.t += dt;
  // devolve aos ossos a pose do clipe: o mixer só regrava o que mudou, e sem isto as correções se somariam
  if (rig.base) for (const k in rig.base) b[k].quaternion.copy(rig.base[k]);
  for (const n in rig.lower) {
    const a = rig.lower[n], w = pesosAlvo[n], p = passos[n], dur = a.getClip().duration;
    a.enabled = w > 0.002; a.setEffectiveWeight(w > 0.002 ? w : 0);
    a.time = p ? ((an.fase + p.off) % 1) * dur : an.t % dur;
  }
  for (const n in rig.upper) rig.upper[n].time = an.t % rig.upper[n].getClip().duration;
  rig.mixer.update(0);
  rig.base ||= Object.fromEntries(Object.keys(b).map(k => [k, Q()])); for (const k in rig.base) rig.base[k].copy(b[k].quaternion);

  // corpo inteiro: inclina na aceleração e na curva, afunda no pouso e no deslize, deita
  const ax = clamp((an.ac.x * cs - an.ac.z * sn) * 0.085, -0.17, 0.17), az = clamp((an.ac.x * sn + an.ac.z * cs) * 0.075, -0.16, 0.2), reto = 1 - deitado;
  body.rotation.set(deitado * 1.35 + az * solo * reto, 0, -ax * solo * reto);
  body.position.set(0, deitado * 0.1 + (an.pouso * (1 - an.desl) - an.quedaQ) * reto, -deitado * 0.9);
  root.updateMatrixWorld(true);
  // o clipe faz o quadril quicar demais para quem mira: fica menos da metade do sobe e desce
  const hq = wp(b.pelvis, _m).y - st.y - body.position.y; an.hq = an.hq === undefined ? hq : aprox(an.hq, hq, 3.5, dt); body.position.y += (an.hq - hq) * 0.62 * an.mov * solo * reto; root.updateMatrixWorld(true);
  if (an.desl > 0.01 && reto > 0.5) { body.position.y += (0.29 - (wp(b.pelvis, _m).y - st.y)) * an.desl; root.updateMatrixWorld(true); }
  wq(rig.root, _rootQ); _qa.setFromAxisAngle(Y, an.corpo + Math.PI);
  _lat.copy(X).applyQuaternion(_qa);

  // alvos dos pés ANTES de mexer no quadril (pose do clipe, no referencial do corpo em pé)
  const ik = reto > 0.5;
  for (const s of LADOS) { wp(b['foot_' + s], _peP[s]); wq(b['foot_' + s], _peQ[s]); }
  if (Math.abs(an.quadril) > 0.004) { rotateBoneWorld(b.pelvis, Y, an.quadril); }
  if (an.desl > 0.01) rotateBoneWorld(b.pelvis, _lat, -0.62 * an.desl);

  if (ik) {
    let falta = 0;
    _frente.set(Math.sin(an.quadril), 0.0, Math.cos(an.quadril)).applyQuaternion(_qa);
    for (const s of LADOS) {
      const pe = an.pes[s], lado = s === 'l' ? 1 : -1, outro = an.pes[s === 'l' ? 'r' : 'l'];
      // ponto do clipe no referencial do corpo; a parte do passo é esticada e girada para a direção do movimento
      _m.copy(_peP[s]).sub(root.position); _m.y -= body.position.y; _m.applyQuaternion(_qb.copy(_qa).invert());
      // fase deste pé: apoio até apoioF, depois voo (q de 0 a 1)
      const fp = (an.fase + (lado > 0 ? 0 : 0.5)) % 1, apoia = !an.anda || fp < apoioF, q = apoia ? 0 : (fp - apoioF) / (1 - apoioF);
      const o = (apoia ? 0.5 - fp / apoioF : 0.5) * an.mov * solo, parado = 1 - an.mov, bx = _m.x, bz = an.mov * z0 + parado * _m.z, cq = Math.cos(an.quadril), sq = Math.sin(an.quadril);
      let tx = bx * cq + bz * sq + pv.x * o, tz = -bx * sq + bz * cq + pv.z * o, ty = Math.max(_m.y, 0.07);
      if (an.anda && !ar) ty = apoia ? 0.09 + clamp(fp / apoioF - 0.7, 0, 0.3) * 0.16 : 0.09 + Math.sin(Math.PI * Math.pow(q, 0.75)) * clamp(0.05 + sv * 0.036, 0.07, 0.3) * (0.75 + 0.25 * Math.cos(rel));   // de lado e de costas o pé sobe menos
      if (an.desl > 0.01) {   // deslize: uma perna esticada à frente, a outra recolhida
        const fr = lado > 0 ? 0.84 : 0.3, k = an.desl, dx = Math.sin(rel), dz = Math.cos(rel);
        tx += (lado * (lado > 0 ? 0.07 : 0.16) + dx * fr - tx) * k; tz += (dz * fr - tz) * k; ty += ((lado > 0 ? 0.1 : 0.09) - ty) * k;
      }
      _alvo.set(tx, 0, tz).applyQuaternion(_qa); _alvo.x += st.x; _alvo.z += st.z;
      const yawAlvo = an.corpo + an.quadril, solto = ar || an.desl > 0.15;
      if (!pe.vivo) { pe.vivo = true; pe.p.copy(_alvo); pe.yaw = yawAlvo; pe.fim.copy(_alvo); pe.fimYaw = yawAlvo; pe.preso = !solto; }
      let lift = 0;
      if (solto) { pe.preso = false; pe.k = -1; }
      if (!solto && !an.anda) {   // parado: o pé fica onde está; se o corpo girou ou freou, dá um passo curto, um pé por vez
        if (pe.k < 0 && !pe.preso) { pe.k = 0; pe.de.copy(pe.fim); pe.deYaw = pe.fimYaw; pe.alto = pe.y || 0; }
        if (pe.k < 0 && outro.k < 0 && (Math.hypot(pe.p.x - _alvo.x, pe.p.z - _alvo.z) > 0.085 || Math.abs(ang(pe.yaw - yawAlvo)) > 0.4) && (Math.hypot(pe.p.x - _alvo.x, pe.p.z - _alvo.z) >= Math.hypot(outro.p.x - (outro.ax ?? outro.p.x), outro.p.z - (outro.az ?? outro.p.z)) - 0.02)) { pe.k = 0; pe.de.copy(pe.p); pe.deYaw = pe.yaw; pe.alto = 0; }
        if (pe.k >= 0) {
          pe.k = Math.min(1, pe.k + dt / 0.2); const k = suave(pe.k), d = Math.hypot(pe.de.x - _alvo.x, pe.de.z - _alvo.z);
          pe.fim.lerpVectors(pe.de, _alvo, k); pe.fimYaw = pe.deYaw + ang(yawAlvo - pe.deYaw) * k; lift = Math.sin(pe.k * Math.PI) * clamp(0.03 + d * 0.16, 0.03, 0.12) + pe.alto * (1 - k);
          if (pe.k >= 1) { pe.k = -1; pe.preso = true; pe.p.copy(pe.fim); pe.yaw = pe.fimYaw; }
        } else { pe.fim.copy(pe.p); pe.fimYaw = pe.yaw; }
        pe.e.subVectors(pe.fim, _alvo); pe.ey = ang(pe.fimYaw - yawAlvo); pe.y = lift;
      } else {
        pe.k = -1;
        if (!apoia) pe.foge = false;
        if (!solto && apoia && !pe.foge) {
          if (!pe.preso) { pe.preso = true; pe.p.copy(pe.fim); pe.yaw = pe.fimYaw; }
          const d = Math.hypot(pe.p.x - _alvo.x, pe.p.z - _alvo.z);
          if (d > 0.42) pe.foge = true;   // mudou de direção no meio do apoio: levanta o pé e o próximo apoio já sai certo
          pe.fim.copy(pe.p); pe.fimYaw = pe.yaw; pe.e.subVectors(pe.fim, _alvo); pe.ey = ang(pe.fimYaw - yawAlvo);
        } else {   // no ar: o desvio acumulado no apoio some durante o voo do pé
          if (pe.preso || pe.q === undefined || q < (pe.qv || 0)) { pe.q = 0; pe.qi = q; (pe.e0 ||= V()).subVectors(pe.fim, _alvo).setY(0); pe.ey0 = ang(pe.fimYaw - yawAlvo); }
          pe.preso = false; pe.qv = q; pe.q = solto || !an.anda ? Math.min(1, pe.q + dt / 0.2) : clamp((q - pe.qi) / Math.max(0.15, 0.92 - pe.qi), pe.q, 1); const k = 1 - suave(pe.q);
          pe.e.copy(pe.e0).multiplyScalar(k); pe.ey = pe.ey0 * k;
          pe.fim.copy(_alvo).add(pe.e); pe.fimYaw = yawAlvo + pe.ey;
        }
        pe.y = Math.max(0, ty - 0.09);
      }
      if (apoia) pe.qv = 0;
      pe.ax = _alvo.x; pe.az = _alvo.z;
      // altura: piso sob o pé (degraus) + altura do clipe + passo curto
      const pisoPe = ar ? st.y : clamp(chaoEm(pe.fim.x, st.y + 0.25, pe.fim.z), st.y - 0.32, st.y + 0.36);
      pe.h = aprox(pe.h ?? pisoPe, pisoPe, 18, dt); if (ar) pe.h = pisoPe;
      _peP[s].set(pe.fim.x, pe.h + (an.anda || solto ? ty : Math.min(ty, 0.1) + lift) - (ar ? 0 : 0), pe.fim.z);
      // perna esticada demais: o quadril desce um pouco em vez de o joelho travar
      const T0 = wp(b['thigh_' + s], _a), L = 0.97 * (wp(b['calf_' + s], _b).distanceTo(_a) + wp(b['foot_' + s], _c).distanceTo(_b)), h = Math.hypot(_peP[s].x - T0.x, _peP[s].z - T0.z);
      const v = T0.y - _peP[s].y, cabe = Math.sqrt(Math.max(0.01, L * L - h * h)); if (v > cabe) {
        let f = v - cabe;
        if ((_peP[s].x - T0.x) * an.v.x + (_peP[s].z - T0.z) * an.v.z < 0) { const sobe = Math.min(f, 0.13 * an.mov); _peP[s].y += sobe; f -= sobe; }   // pé de trás: sobe na ponta, como no empurrão
        falta = Math.max(falta, f);
      }
      const teto = wp(b['thigh_' + s], _a).y - st.y - (agach > 0.4 ? 0.34 : 0.46), yPe = Math.min(_peP[s].y - st.y, an.desl > 0.2 ? 9 : Math.max(0.1, teto)); pe.ty = pe.ty === undefined ? yPe : pe.ty + clamp((yPe - pe.ty) * (1 - Math.exp(-38 * dt)), -5 * dt, 5 * dt); _peP[s].y = st.y + pe.ty;
    }
    an.quedaQ = aprox(an.quedaQ, clamp(an.quedaQ + falta, 0, 0.14) * (falta > 0.001 ? 1 : 0.93) * (1 - an.desl), 14, dt);
    for (const s of LADOS) {
      const pe = an.pes[s];
      _m.copy(_frente).applyAxisAngle(Y, clamp(ang(pe.fimYaw - an.corpo - an.quadril), -0.7, 0.7) * 0.6); _m.y += 0.12;
      pernaIK(b, s, _peP[s], _m);
      _qb.setFromAxisAngle(Y, ang(pe.fimYaw - an.corpo)).multiply(_peQ[s]); poeRot(b['foot_' + s], _qb);
      // trava: nenhuma junta gira mais rápido do que uma perna de verdade
      const ult = (pe.ult ||= JUNTAS.map(j => b[j + s].quaternion.clone())), max = 32 * Math.min(dt, 0.1);
      JUNTAS.forEach((j, i) => { const o = b[j + s]; ult[i].rotateTowards(o.quaternion, max); o.quaternion.copy(ult[i]); });
      b['thigh_' + s].updateMatrixWorld(true);
    }
  } else for (const s of LADOS) an.pes[s].vivo = false;

  // ---------- tronco: a torção entre pernas e mira é dividida pela coluna, e o peito fica estável apontando a arma
  an.dor = aprox(an.dor, 0, 8, dt); an.coice.passo(dt); an.golpe = Math.max(0, an.golpe - dt / 0.42); an.troca = Math.max(0, an.troca - dt / 0.38);
  if (an.joga >= 0) { an.joga += dt; if (an.joga > 0.95) an.joga = -1; }
  an.recT = Math.max(0, an.recT - dt); an.recarga = an.recDur ? 1 - an.recT / an.recDur : 0; if (an.recT <= 0) an.recDur = 0;
  if (reto > 0.02) {
    const gp = an.golpe > 0 ? Math.sin((1 - an.golpe) * Math.PI) : 0, bal = Math.sin((an.fase) * Math.PI * 2) * an.mov * solo;
    const yawP = ang(an.mira - an.corpo) + an.corpo + Math.PI, inc = clamp(sp / 8, 0, 1) * 0.13 * solo * (1 - agach) * Math.max(0, Math.cos(rel)) + agach * 0.12 - an.desl * 0.52;
    // mira para cima ou para baixo: o peito cede só um pouco; o resto fica com os braços (poseArma) e o pescoço. O tronco não se dobra sobre a arma
    const peito = peitoDe(an.pitch), olhar = (an.pitch * 0.72 - peito) * reto;
    // arremesso: o tronco abre para a esquerda, armando, e fecha com força na soltura
    const jt = an.joga, arma = jt >= 0 ? suave(clamp((jt - 0.1) / 0.24, 0, 1)) * (1 - suave(clamp((jt - 0.34) / 0.12, 0, 1))) : 0, solta = jt >= 0 ? suave(clamp((jt - 0.34) / 0.14, 0, 1)) * (1 - suave(clamp((jt - 0.55) / 0.35, 0, 1))) : 0;
    _qb.setFromAxisAngle(Y, yawP + arma * 0.55 - solta * 0.5 + bal * (0.05 + 0.07 * an.corre) - gp * 0.35 - an.coice.o * 0.55 + an.coice.y * 0.3);   // o ombro da arma vai para trás
    _q.setFromAxisAngle(X, -peito + inc - arma * 0.16 + solta * 0.3 + gp * 0.35 - an.coice.o * 0.6); _qb.multiply(_q);
    _q.setFromAxisAngle(Z, an.lean * -0.32 + bal * 0.03 * (1 + an.corre)); _qb.multiply(_q);
    if (an.dor > 0.01) { _m.set(an.dorDir[2], 0, -an.dorDir[0]); if (_m.lengthSq() > 0.01) { _q.setFromAxisAngle(_m.normalize(), an.dor * 0.34); _qb.premultiply(_q); } }
    // spine_01 e 02 fazem parte do caminho; spine_03 termina exatamente na orientação pedida
    const torce = ang(an.mira - an.corpo - an.quadril);
    rotateBoneWorld(b.spine_01, Y, torce * 0.34); rotateBoneWorld(b.spine_02, Y, torce * 0.33);
    _lat.set(1, 0, 0).applyAxisAngle(Y, yawP); const dobra = -peito * 0.6 + inc * 0.7; rotateBoneWorld(b.spine_01, _lat, dobra * 0.3); rotateBoneWorld(b.spine_02, _lat, dobra * 0.4);
    _qb.multiply(rig.peitoRel);
    if (deitado > 0.01) { _q3.copy(wq(b.spine_03, _qa)); _qb.slerp(_q3, deitado); }
    poeRot(b.spine_03, _qb);
    if (an.desl > 0.02 || inc > 0.02 || Math.abs(olhar) > 0.01) { rotateBoneWorld(b.neck_01, _lat, -(inc + an.desl * 0.1) * 0.7 - olhar * 0.45); rotateBoneWorld(b.Head, _lat, -olhar * 0.55); }   // a cabeça continua olhando para a frente
  }
  poseArma(an, rig, bobina(an, sp), an.pose ? 0 : (an.pitch * 0.95 - peitoDe(an.pitch)) * reto);
  handsToGun(rig, an);
}
const peitoDe = p => p * (p < 0 ? 0.26 : 0.42);   // quanto o peito acompanha a mira
// gestos de vitrine: a arma descansa e a mão livre faz o resto (rig.js)
export const GESTOS = new Set(['acena', 'continencia', 'aponta', 'danca']);
const bobina = (an, sp) => Math.sin(an.fase * Math.PI * 4) * 0.012 * clamp(sp / 6, 0, 1) * an.mov;
// arma no peito: posição de tiro, atravessada na corrida, saque, recarga e golpe. As mãos vão atrás dela por IK.
const _ea = new THREE.Euler(0, 0, 0, 'YXZ'), _qo = Q();
function poseArma(an, rig, bob, sobe = 0) {   // sobe: ângulo da mira que os braços fazem, girando a arma em volta do ombro
  const g = rig.gun; if (!g || !rig.gunP) return;
  const c = suave(clamp(an.corre, 0, 1)), t = an.troca > 0 ? suave(an.troca) : 0, r = an.recDur ? Math.sin(clamp(an.recarga * 1.15, 0, 1) * Math.PI) : 0, rr = suave(clamp(r * 1.6, 0, 1)), gp = an.golpe > 0 ? Math.sin((1 - an.golpe) * Math.PI) : 0, p = rig.pistola || rig.faca ? 0.35 : 1;
  _ea.set(0.52 * c * p + 0.85 * t - 0.28 * rr - an.coice.p + an.desl * 0.36, 0.75 * c * p + 0.3 * t + 0.18 * rr + gp * 0.55 + an.coice.y, 0.12 * c * p + 0.45 * rr + an.coice.r);
  if (an.pose === 'vence') { const s = Math.sin(an.t * 4.2); _ea.set((rig.faca ? -0.25 : -1.15) + s * 0.05, rig.faca ? 0.2 : 0.25, 0.1); }
  else if (an.pose === 'relaxa' || GESTOS.has(an.pose)) _ea.set(rig.pistola ? 1.05 : 0.62, rig.pistola ? 0.35 : 0.85, 0.22);
  g.quaternion.copy(rig.gunQ).multiply(_qa.setFromEuler(_ea));
  _m.set(0.035 * c * p + gp * 0.04, -0.085 * c * p - 0.2 * t - 0.03 * rr + bob, -0.02 * c - 0.1 * t - an.coice.z + gp * 0.14).applyQuaternion(rig.gunQ);
  if (rig.faca && gp) {   // karambit engancha de lado; butterfly estoca; piranha corta na diagonal
    const f = rig.facaTipo; g.quaternion.multiply(_qa.setFromEuler(_ea.set(f === 2 ? -0.2 * gp : 0, f === 1 || f === 3 ? gp * 0.8 : 0, (f === 1 ? 1.1 : f === 3 ? 0.7 : f ? 0.2 : 0.6) * gp)));
    _d.set(f === 1 ? 0.22 * gp : 0.08 * gp, f === 2 ? 0.1 * gp : 0.04 * gp, f === 2 ? 0.16 * gp : 0.05 * gp).applyQuaternion(rig.gunQ); _m.add(_d);
  }
  if (an.pose === 'vence') { const s = Math.abs(Math.sin(an.t * 2.1)) * 0.05; _m.set(rig.faca ? -0.04 : -0.1, (rig.faca ? 0.2 : 0.3) + s, rig.faca ? -0.02 : -0.06); }
  else if (an.pose === 'relaxa' || GESTOS.has(an.pose)) _m.set(rig.pistola ? 0 : 0.06, rig.faca ? -0.1 : rig.pistola ? -0.3 : -0.17, rig.pistola && !rig.faca ? -0.2 : -0.05);
  if (an.pose === 'danca') _m.y += Math.abs(Math.sin(an.t * 5.2)) * 0.08;
  g.position.copy(rig.gunP).add(_m);
  if (sobe && rig.ombro) {
    sobe *= 1 - 0.7 * Math.max(c, rr);   // correndo ou recarregando a arma já está em outra posição
    _qo.copy(rig.gunQ).multiply(_qa.setFromAxisAngle(X, -sobe)).multiply(_q2.copy(rig.gunQ).invert());
    g.quaternion.premultiply(_qo); g.position.sub(rig.ombro).applyQuaternion(_qo).add(rig.ombro);
  }
}
