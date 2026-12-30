// Primeira visita: a placa de vídeo compila os shaders do jogo todos juntos, em paralelo, antes do menu. Sem isto o navegador compila
// um por um, no momento em que cada coisa aparece, com a página congelada. A lista vem de "npm run shaders"; se ficar velha, nada quebra:
// o que não bater é compilado na hora, como antes.
export async function preparaShaders(gl, preset, anda = () => {}) {
  const x = gl.getExtension('KHR_parallel_shader_compile'); if (!x) return;
  let L; try { const r = await fetch(`/shaders/${preset}.json`); if (!r.ok) return; L = await r.json(); } catch { return; }
  const texto = is => is.map(i => L.linhas[i]).join('\n'), progs = [], espera = ms => new Promise(r => setTimeout(r, ms));
  for (const [v, f, nomes] of L.programas) {
    const p = gl.createProgram();
    for (const [tipo, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(tipo); gl.shaderSource(s, texto(src)); gl.compileShader(s); gl.attachShader(p, s); gl.deleteShader(s); }
    for (const [i, n] of nomes) gl.bindAttribLocation(p, i, n);
    gl.linkProgram(p); progs.push(p);
  }
  const falta = new Set(progs), ate = performance.now() + 40000;
  while (falta.size && performance.now() < ate && !gl.isContextLost()) {
    await espera(40);
    for (const p of falta) if (gl.getProgramParameter(p, x.COMPLETION_STATUS_KHR)) { gl.getProgramParameter(p, gl.LINK_STATUS); falta.delete(p); }
    anda(1 - falta.size / progs.length);
  }
  setTimeout(() => progs.forEach(p => gl.deleteProgram(p)), 90000);   // ficam vivos até o jogo criar os dele, iguais
}
