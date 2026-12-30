// Vidro atingido: um painel por cima da vidraça. No primeiro tiro trinca em volta do furo; no segundo o vidro cai e sobram pontas no caixilho.
import * as THREE from 'three';
const MAX = 40; let vez = 0;
export function criaVidros(scene) {
  const geo = new THREE.PlaneGeometry(1, 1), alvo = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), tam = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2);   // alvo: furo (m, a partir do meio), estado, sorte
  geo.setAttribute('alvo', alvo); geo.setAttribute('tam', tam);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'attribute vec4 alvo; attribute vec2 tam; varying vec2 vP; flat varying vec4 vA; flat varying vec2 vT; void main(){ vP = position.xy * tam; vA = alvo; vT = tam; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position.xy * tam, 0.0, 1.0); }',
    fragmentShader: `varying vec2 vP; flat varying vec4 vA; flat varying vec2 vT; float h(float n){ return fract(sin(n * 78.233 + vA.w * 41.7) * 43758.5453); }
      void main(){ vec2 d = vP - vA.xy; float r = length(d), a = atan(d.y, d.x) / 6.2832 + 0.5, larg = fwidth(r) * 0.8 + 0.0016, N = 13.0;
        a += (h(floor(r * 14.0)) - 0.5) * 0.012; float k = a * N, i = floor(k), f = fract(k), c = 0.25 + 0.5 * h(i), alc = 0.25 + 0.85 * h(i + 31.0);
        float raio = smoothstep(larg, 0.0, abs(f - c) / N * 6.2832 * r) * smoothstep(alc, alc * 0.5, r), rr = r * (1.0 + (h(i + floor(f + 1.0 - c) * 1.0 + 5.0) - 0.5) * 0.5);
        float anel = 0.0; for (int j = 1; j < 4; j++) { float R = 0.045 * float(j * j) + 0.02; anel = max(anel, smoothstep(larg * 1.3, 0.0, abs(rr - R)) * step(0.35, h(i + float(j) * 17.0))); }
        if (vA.z < 1.5) { float furo = smoothstep(0.016, 0.010, r), t = clamp(max(raio, anel) + smoothstep(0.05, 0.016, r) * 0.7, 0.0, 1.0); gl_FragColor = vec4(mix(vec3(0.86, 0.95, 0.97), vec3(0.03), furo), max(t * 0.82, furo)); if (gl_FragColor.a < 0.02) discard; }
        else { vec2 b = vT * 0.5 - abs(vP); float m = min(b.x, b.y), s = b.x < b.y ? vP.y : vP.x, u = s * 5.5 + (b.x < b.y ? sign(vP.x) * 7.3 : sign(vP.y) * 3.1), j = floor(u), dente = (1.0 - abs(fract(u) - 0.2 - 0.6 * h(j)) * 1.5) * (0.03 + 0.20 * h(j + 9.0) * h(j + 2.0));
          float vidro = step(m, dente), borda = smoothstep(larg * 2.0, 0.0, abs(m - dente)); vec3 dentro = mix(vec3(0.030, 0.034, 0.042), vec3(0.075, 0.070, 0.066), smoothstep(-0.5, 0.5, vP.y / vT.y));
          gl_FragColor = vec4(mix(mix(dentro, vec3(0.42, 0.60, 0.66), vidro * 0.75), vec3(0.88, 0.96, 0.98), borda * 0.7), mix(1.0, 0.55, vidro)); }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const malha = new THREE.InstancedMesh(geo, mat, MAX), m = new THREE.Matrix4(), q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), um = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), n = new THREE.Vector3(), dono = new Array(MAX).fill(null);
  malha.frustumCulled = false; malha.count = 0; scene.add(malha);
  return { malha,
    limpa() { malha.count = 0; vez = 0; dono.fill(null); },
    poe(v, em) {   // v: vidraça de quebra.js, com v.e já atualizado; em: ponto do tiro
      let i = dono.indexOf(v); if (i < 0) { i = vez; vez = (vez + 1) % MAX; dono[i] = v; malha.count = Math.max(malha.count, i + 1); }
      n.set(...v.n); q.setFromUnitVectors(Z, n); if (n.z < -0.99) q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI); m.compose(p.set(...v.p), q, um); malha.setMatrixAt(i, m);
      const dx = em[0] - v.p[0], dz = em[2] - v.p[2]; if (v.e < 2 || alvo.getZ(i) < 1) alvo.setXYZW(i, dx * v.n[2] - dz * v.n[0], em[1] - v.p[1], v.e, Math.random()); else alvo.setZ(i, v.e);
      tam.setXY(i, v.w, v.h); malha.instanceMatrix.needsUpdate = alvo.needsUpdate = tam.needsUpdate = true;
    } };
}
