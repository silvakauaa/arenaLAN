# Sons de bala a partir de gravações reais: impacto por material, ricochete, bala passando, quique da granada, acerto no corpo e na cabeça.
# Uso: python -I ferramentas/sons_impacto.py <pasta das gravações> <pasta de saída>
#   <pasta>/imp/quebra  "75 CC0 breaking / falling / hit sfx", rubberduck (CC0)   opengameart.org/content/75-cc0-breaking-falling-hit-sfx
#   <pasta>/imp/metal   "100 CC0 metal and wood SFX", rubberduck (CC0)            opengameart.org/content/100-cc0-metal-and-wood-sfx
#   <pasta>/imp/soco    "37 hits/punches", Independent.nu (CC0)                   opengameart.org/content/37-hitspunches
#   <pasta>/armas       The Free Firearm Sound Library (CC0): o estalo do projétil passando
#   <pasta>/passos43    "Footsteps on different surfaces": cascalho, para a bala na terra
import sys, os, subprocess, tempfile, wave
import numpy as np
SR = 48000; ORIG, SAI = sys.argv[1], sys.argv[2]
def le(*p): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(ORIG, *p), '-ar', str(SR), '-ac', '1', '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
def freq(x, *pts):
    N = 1 << int(np.ceil(np.log2(len(x) + 4096))); f = np.fft.rfftfreq(N, 1 / SR); g = np.interp(np.log2(np.maximum(f, 5)), np.log2([p[0] for p in pts]), [p[1] for p in pts]); return np.fft.irfft(np.fft.rfft(x, N) * 10 ** (g / 20), N)[:len(x)]
def ataque(x, dur, k=.35):   # começa exatamente na batida
    e = np.abs(x); j = int(np.argmax(e > e.max() * k)); y = x[max(0, j - 30):][:int(dur * SR)].copy(); y = np.pad(y, (0, int(dur * SR) - len(y))); q = int(len(y) * .55); y[-q:] *= .5 + .5 * np.cos(np.linspace(0, np.pi, q)); return y / (np.abs(y).max() + 1e-9)
def toma(x, v): n = int(len(x) / v); return np.interp(np.arange(n) * v, np.arange(len(x)), x)
def queda(x, t): return x * np.exp(-np.arange(len(x)) / SR / t)
def soma(*cs):   # (som, ganho, atraso s)
    n = max(len(c[0]) + int(c[2] * SR) for c in cs); y = np.zeros(n)
    for s, g, a in cs: i = int(a * SR); y[i:i + len(s)] += s * g
    return y
def grava(nome, y, pico=.9, q=5):
    y = np.tanh(y / (np.abs(y).max() + 1e-9) * 1.5); y = y / np.abs(y).max() * pico; f = tempfile.mktemp('.wav')
    with wave.open(f, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y * 32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f, '-c:a', 'libvorbis', '-q:a', str(q), os.path.join(SAI, nome + '.ogg')], check=True); os.remove(f); print(nome, f'{len(y) / SR:.2f}s')
Q = lambda n: le('imp', 'quebra', f'bfh1_{n}.ogg'); M = lambda n: le('imp', 'metal', f'{n}.ogg'); C = lambda n: le('imp', 'soco', 'hits', f'hit{n:02d}.mp3.flac')
# estalo supersônico: o primeiro instante de um tiro de fuzil gravado, só do médio para cima
tiro = le('armas', 'Prepared SFX Library', 'Mosin Nagant', 'M_21P.wav'); estalo = freq(ataque(tiro, .09, .3), (200, -30), (900, -8), (2500, 0), (9000, 3), (16000, 0))
seco = queda(estalo, .012)
# ---------- pedra, tijolo e asfalto: estalo, corpo de rocha e lascas caindo
for i, (a, b) in enumerate([('rock_hit_01', 'rock_falling_04'), ('rock_falling_07', 'rock_falling_08'), ('rock_breaking_03', 'rock_falling_02'), ('rock_falling_05', 'rock_falling_06')]):
    grava(f'b_pedra{i + 1}', soma((seco, .8, 0), (freq(ataque(Q(a), .16), (80, 3), (300, 3), (3000, 2), (12000, 0)), 1, 0), (ataque(Q(b), .34), .38, .035)))
# ---------- madeira: pancada oca e farpa
for i, (a, b) in enumerate([('wood_hit_01', 'wood_breaking_01'), ('wood_hit_02', 'wood_breaking_02'), ('wood_hit_03', 'wood_breaking_04'), ('wood_hit_01', 'wood_breaking_03')]):
    grava(f'b_madeira{i + 1}', soma((seco, .5, 0), (freq(toma(ataque(Q(a), .2), 1 + i * .05), (80, 3), (250, 4), (6000, 0)), 1, 0), (ataque(Q(b), .22), .55, .008)))
# ---------- metal: chapa e tinido
for i, (a, b) in enumerate([('metal_hit_01', 'metal_hit_03'), ('metal_hit_04', 'metal_hit_05'), ('metal_hit_06', 'metal_hit_02'), ('metal_hit_03', 'metal_hit_01')]):
    grava(f'b_metal{i + 1}', soma((seco, .7, 0), (freq(ataque(Q(a), .3), (150, -3), (1500, 2), (6000, 3)), 1, 0), (toma(ataque(M(b), .3), 1.25), .5, .004)))
# ---------- terra e grama: baque abafado com cascalho
for i in range(3): grava(f'b_terra{i + 1}', soma((freq(seco, (500, 0), (3000, -14)), .5, 0), (freq(ataque(C([5, 12, 25][i]), .13), (60, 3), (400, 0), (2000, -10)), 1, 0), (ataque(le('passos43', 'footsteps', 'gravel', f'{i * 3}.ogg'), .22), .7, .004)))
# ---------- ricochete: tinido de metal com a queda de tom de quem se afasta girando
for i, (n, v0, v1) in enumerate([('metal_hit_02', 2.6, 1.35), ('metal_hit_03', 3.1, 1.5), ('metal_hit_04', 2.3, 1.2)]):
    x = M(n); x = np.concatenate([x] * 3)[:int(1.4 * SR)]; k = int(.42 * SR); v = v0 + (v1 - v0) * np.linspace(0, 1, k) ** .7; p = np.cumsum(v * (1 + .012 * np.sin(np.arange(k) / SR * 2 * np.pi * 31))); y = np.interp(p, np.arange(len(x)), x)
    y = y / np.abs(y).max() * np.sin(np.pi * np.linspace(0, 1, k) ** .45) ** 1.2; grava(f'b_rico{i + 1}', soma((seco, .8, 0), (freq(y, (500, -18), (1800, 0), (7000, 2)), .7, .004)), .8)
# ---------- bala passando perto: estalo supersônico e o ar sendo cortado (a própria cauda do tiro, filtrada e escorregando de tom)
cauda = tiro[int(np.argmax(np.abs(tiro))) + int(.05 * SR):][:int(1.2 * SR)]
for i in range(3):
    k = int(.24 * SR); p = np.cumsum(np.linspace(2.4 - i * .25, 1.1, k)) + i * 9000; y = np.interp(p, np.arange(len(cauda)), cauda); y = y / (np.convolve(np.abs(y), np.ones(960) / 960, 'same') + 1e-5); y = freq(y, (400, -24), (1400, -4), (3500, 0), (9000, -6)); y = y / np.abs(y).max() * np.sin(np.pi * np.linspace(0, 1, k) ** .6) ** 2
    grava(f'b_passa{i + 1}', soma((seco, 1, .035), (y, .5, 0)), .85)
# ---------- quique da granada, acerto no corpo, no capacete e a eliminação
for i, n in enumerate(['metal_falling_03', 'metal_falling_04', 'metal_falling_05']): grava(f'b_quique{i + 1}', soma((ataque(Q(n), .2), 1, 0), (freq(ataque(Q('rock_hit_01'), .1), (100, 2), (3000, -6)), .5, 0)))
for i, n in enumerate([9, 25, 32, 23]): grava(f'b_corpo{i + 1}', soma((freq(ataque(C(n), .13), (60, -6), (180, 2), (900, 1), (4000, 3)), 1, 0), (seco, .28, 0)))
grava('b_cabeca', soma((freq(ataque(M('metal_hit_01'), .24), (300, -10), (1500, 0), (5000, 4)), 1, 0), (freq(ataque(C(9), .12), (60, 0), (500, 0), (3000, -8)), .6, 0), (seco, .5, 0)))
grava('b_mata', soma((freq(toma(ataque(C(8), .4), .82), (50, 5), (150, 4), (900, 0), (4000, 1)), 1, 0), (freq(ataque(M('metal_hit_01'), .2), (400, -12), (2500, 0)), .3, .015), (seco, .4, 0)))
