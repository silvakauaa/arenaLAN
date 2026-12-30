// Entrada de quem vem pelo link da internet: o jogo chega em um pacote só, em vez de uns 90 pedidos.
// Se a conexão travar ou cair, continua de onde parou. Os módulos viram endereços blob: ligados por um importmap.
(async () => {
  const P = window.PACOTES, $ = id => document.getElementById(id), espera = ms => new Promise(r => setTimeout(r, ms)), txt = t => { $('loadText').textContent = t; };
  const pega = globalThis.fetch.bind(globalThis);
  // modelo que a ponte cortou no meio: pede de novo, em vez de deixar o personagem sem aparecer
  async function insiste(q, o) {
    for (let i = 0; ; i++) try { const r = await pega(typeof q === 'string' ? q : q.clone(), o), d = await r.arrayBuffer(); if (r.status >= 500) throw new Error(r.status); return new Response(d, { status: r.status, headers: { 'Content-Type': r.headers.get('content-type') || '', 'Content-Length': d.byteLength } }); }
    catch (e) { if (i > 3 || e.name === 'AbortError') throw e; await espera(400 * 2 ** i); }
  }
  async function baixa({ url, tam }, anda = () => {}) {
    const partes = []; let tem = 0, falhas = 0;
    while (tem < tam) {
      const c = new AbortController(); let t; const vigia = () => { clearTimeout(t); t = setTimeout(() => c.abort(), 9000); };
      try {
        vigia(); const r = await pega(`${url}?de=${tem}`, { signal: c.signal });
        if (r.status === 404) throw Object.assign(new Error('mudou'), { fim: true });
        if (!r.ok || r.headers.get('content-type') !== 'application/octet-stream') throw new Error('resposta ' + r.status);
        const l = r.body.getReader();
        for (;;) { const { done, value } = await l.read(); if (done) break; vigia(); partes.push(value); tem += value.length; falhas = 0; anda(tem / tam); }
        if (tem < tam) throw new Error('cortou');
      } catch (e) { if (e.fim || ++falhas > 8) throw e; await espera(Math.min(4000, 300 * 2 ** falhas)); } finally { clearTimeout(t); }
    }
    const b = new Uint8Array(await new Response(new Blob(partes).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const n = new DataView(b.buffer).getUint32(0), m = new Map(); let i = 4 + n;
    for (const [rota, k, tipo] of JSON.parse(new TextDecoder().decode(b.subarray(4, i)))) { m.set(rota, { d: b.subarray(i, i + k), tipo }); i += k; }
    return m;
  }
  const mapa = { three: '/lib/three.module.js', 'three/addons/': '/lib/addons/' };
  const comeca = imports => {
    const s = document.createElement('script'); s.type = 'importmap'; s.textContent = JSON.stringify({ imports }); document.head.append(s);
    const m = document.createElement('script'); m.type = 'module'; m.textContent = `import ${JSON.stringify('/js/main.js' in imports ? 'p/js/main.js' : '/js/main.js')};`; document.body.append(m);
  };
  try {
    txt('Baixando o jogo');
    const jogo = await baixa(P.jogo, p => { $('loadFill').style.transform = `scaleX(${p})`; txt(`Baixando o jogo: ${Math.round(p * 100)}%`); });
    txt('Montando a maquete');
    // os sons vêm depois, sem segurar o menu; quem pedir um som espera por eles
    const sons = baixa(P.sons).catch(() => new Map());
    globalThis.fetch = async (q, o) => {
      const u = new URL(typeof q === 'string' ? q : q.url || q, location.href), r = u.origin === location.origin ? u.pathname : '';
      const a = r.startsWith('/assets/sons/') ? (await sons).get(r) : jogo.get(r);
      return a ? new Response(a.d.slice(), { headers: { 'Content-Type': a.tipo, 'Content-Length': a.d.length } }) : r.startsWith('/assets/') ? insiste(q, o) : pega(q, o);
    };
    const imports = {};
    for (const [r, a] of jogo) if (r.endsWith('.js')) imports['p' + r] = imports[r] = URL.createObjectURL(new Blob([a.d], { type: 'text/javascript' }));
    comeca(imports);
  } catch (e) { console.warn('pacote', e); txt('Montando a maquete'); comeca(mapa); }   // plano B: do jeito antigo, arquivo por arquivo
})();
