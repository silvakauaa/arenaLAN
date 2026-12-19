// Filtro do mouse: alguns navegadores no Windows soltam, de vez em quando, um movimento falso enorme com o ponteiro preso
// (a mira "pula" para um lado qualquer). Um giro de verdade acelera aos poucos e continua no evento seguinte; o falso vem sozinho.
// Sem dependências, para testes/mouse.test.js poder conferir.
const PISO = 170, VEZES = 5, ESPERA = 60, DESCARTE = 90;   // px, vezes o ritmo recente, ms para confirmar, ms ignorados ao prender o ponteiro

export function criaFiltro() {
  let ritmo = 0, ultimo = 0, preso = -1e9, guarda = null;
  const f = {
    descartados: 0,
    prende(t) { preso = t; ritmo = 0; guarda = null; },   // ao prender o ponteiro o primeiro evento traz o salto até o centro
    // devolve [dx, dy] a aplicar agora; quadro = duração do último quadro em ms (tela travada junta movimento legítimo)
    passa(dx, dy, t, quadro = 16) {
      if (!Number.isFinite(dx) || !Number.isFinite(dy) || t - preso < DESCARTE) return [0, 0];
      const m = Math.hypot(dx, dy);
      ritmo *= Math.exp(-(t - ultimo) / 60); ultimo = t;   // o ritmo recente esfria sozinho
      const teto = Math.max(PISO, ritmo * VEZES) * Math.max(1, Math.min(4, quadro / 16.7));
      if (guarda) {
        const g = guarda; guarda = null;
        const segue = t - g.t < ESPERA && m > g.m * 0.2 && (dx * g.dx + dy * g.dy) / (m * g.m) > 0.5;
        if (segue) { ritmo = Math.max(g.m, m); return [dx + g.dx, dy + g.dy]; }   // era um giro de verdade: entrega os dois
        f.descartados++;
      }
      if (m > teto) { guarda = { dx, dy, m, t }; return [0, 0]; }
      ritmo = Math.max(ritmo, m);
      return [dx, dy];
    },
  };
  return f;
}

// Prende o ponteiro pedindo o movimento cru do mouse (sem a aceleração do Windows, e sem o caminho que gera os saltos).
// O movimento cru só existe em localhost ou https: pela rede, cai no modo comum e o filtro acima cuida do resto.
export function prendePonteiro(el) {
  const comum = () => { try { el.requestPointerLock()?.catch?.(() => {}); } catch { /* o navegador pode recusar logo após Esc */ } };
  try {
    const p = el.requestPointerLock({ unadjustedMovement: true });
    p?.catch?.(e => { if (e?.name === 'NotSupportedError') comum(); });
  } catch { comum(); }
}
