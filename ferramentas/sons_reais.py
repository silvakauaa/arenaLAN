# Monta os sons de tiro, recarga e passos a partir de GRAVAÇÕES REAIS (os arquivos originais não vão no projeto).
# Uso: python -I ferramentas/sons_reais.py <pasta das gravações> <pasta de saída>
#   <pasta>/armas/Prepared SFX Library   The Free Firearm Sound Library (CC0)  opengameart.org/content/the-free-firearm-sound-library
#   <pasta>/fantozzi                     "Fantozzi's Footsteps" (CC0)
#   <pasta>/recarga/*.wav                recargas de SpringySpringo e zer0_sol, cliques de LFA (CC0)
#   <pasta>/passos43/footsteps           "Footsteps on different surfaces" (CC BY 3.0 / CC0, autores em CREDITOS.txt)
# A gravação crua de campo aberto é um estalo enorme seguido de quase nada. Aqui ela passa pelo que todo jogo faz: compressão para a cauda
# aparecer, grave reforçado, ar e um pouco de saturação.
import sys, os, subprocess, tempfile, wave
import numpy as np
SR = 48000
ORIG, SAI = sys.argv[1], sys.argv[2]; ARM = os.path.join(ORIG, 'armas', 'Prepared SFX Library'); os.makedirs(SAI, exist_ok=True)
_c = {}
def le(f):
    if f not in _c: _c[f] = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ar', str(SR), '-ac', '2', '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(float)
    return _c[f]
def freq(x, g):   # filtro por ganho em dB: g(f) -> dB
    n = len(x); N = 1 << int(np.ceil(np.log2(n + 4096))); f = np.fft.rfftfreq(N, 1 / SR); h = 10 ** (g(f) / 20)
    return np.fft.irfft(np.fft.rfft(x, N, axis=0) * (h[:, None] if x.ndim > 1 else h), N, axis=0)[:n]
def curva(*pts): fs = np.log2([p[0] for p in pts]); gs = [p[1] for p in pts]; return lambda f: np.interp(np.log2(np.maximum(f, 5)), fs, gs)
def env(x, at, so):   # envoltória com ataque e soltura (s), em blocos de 32 amostras
    m = np.abs(x).max(1) if x.ndim > 1 else np.abs(x); B = 32; e = np.maximum.reduceat(m, np.arange(0, len(m), B)); a, r = np.exp(-B / SR / at), np.exp(-B / SR / so); y = 0.0; o = np.empty(len(e))
    for i, v in enumerate(e): k = a if v > y else r; y = v + (y - v) * k; o[i] = y
    return np.interp(np.arange(len(m)), np.arange(len(e)) * B + B / 2, o)
def comprime(x, lim, razao, at=0.0006, so=0.07):   # acima de lim (dB do pico), 1/razao
    e = env(x, at, so); p = e.max(); db = 20 * np.log10(e / p + 1e-6); g = np.where(db > lim, (lim - db) * (1 - 1 / razao), 0); g = 10 ** (g / 20); return x * (g[:, None] if x.ndim > 1 else g)
def tiros(rel, minimo=.9):   # instantes de cada tiro isolado do arquivo
    x = le(os.path.join(ARM, rel + '.wav')); h = 240; m = np.abs(x).max(1); e = np.maximum.reduceat(m, np.arange(0, len(m), h)); p = e.max(); on = []; i = 0
    while i < len(e):
        if e[i] > p * .45 and (not on or (i - on[-1]) * h / SR > minimo): on.append(i)
        i += 1
    r = []
    for i in on: a = max(0, i * h - h); j = a + int(np.argmax(m[a:a + 3 * h] > p * .3)); r.append(max(0, j - 48))
    return x, r
def tira(rel, k, dur):
    x, on = tiros(rel); i = on[k % len(on)]; y = x[i:i + int(dur * SR)].copy(); return np.vstack([y, np.zeros((int(dur * SR) - len(y), 2))]) if len(y) < dur * SR else y
def toma(y, tom):   # muda a velocidade (tom < 1: mais grave e longo)
    n = int(len(y) / tom); t = np.arange(n) * tom; i = np.clip(t.astype(int), 0, len(y) - 2); f = (t - i)[:, None]; return y[i] * (1 - f) + y[i + 1] * f
def fim(y, dur, cauda=.35): n = int(dur * SR); y = y[:n].copy(); k = int(cauda * n); y[-k:] *= (0.5 + 0.5 * np.cos(np.linspace(0, np.pi, k)))[:, None] if y.ndim > 1 else 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, k)); return y
def nivel(y, rms, pico=.97):   # mesma força percebida nos primeiros 90 ms, sem estourar
    a = y[:int(.09 * SR)]; y = y * rms / np.sqrt((a ** 2).mean() + 1e-12); y = np.tanh(y * 1.0) if np.abs(y).max() > 1 else y; return y * min(1, pico / np.abs(y).max())
# ---------- tiros: (gravações, tom, duração, grave dB, peito dB, brilho dB, soco [Hz, força, queda], cauda da compressão)
N = {'ak': 'AK-47/C_28P', 'ar': 'AR-15/D_32P', 'gu': 'Carl Gustav M45/G_31P', 'pp': 'PPSh/P_30P', 'mo': 'Mossberg/N_30P', 'no': 'Nova/O_21P', 'm12': 'Model 12/K_22P', 'sks': 'SKS/U_14P', 'sav': 'Savage 10 .300 Blackout/T_27P',
     'mn': 'Mosin Nagant/M_21P', 'sp': '1917/B_24P', 'ti': 'Tikka/W_29P', 'ari': 'Arisaka/E_25P', 'colt': '1911/A_42P', 'wal': 'Walther PPQ/X_39P', 'sw': 'Smith & Wesson 642/V_27P', 'six': 'Ruger Single Six/S_14P', 'mk': 'Ruger Mark III/R_35P'}
TIRO = {
    'fuzil': ([('ak', 0), ('ak', 1), ('ak', 2), ('ak', 3)], 1.0, .62, 9, 1.5, 3, (62, .55, .045)),
    'smg': ([('gu', 0), ('gu', 1), ('gu', 2), ('gu', 0)], 1.03, .45, 7, 1, 2, (78, .4, .032)),
    'escopeta': ([('mo', 0), ('no', 0), ('m12', 0), ('mo', 1)], .86, 1.0, 12, 3, 1, (48, .9, .075)),
    'dmr': ([('ari', 0), ('ari', 1), ('sp', 1), ('sav', 0)], .98, .95, 10, 2, 3, (56, .7, .06)),
    'sniper': ([('mn', 0), ('mn', 1), ('mn', 2), ('mn', 3)], .82, 1.7, 12, 3, 3, (44, .95, .09)),
    'pistola': ([('wal', 0), ('wal', 1), ('wal', 2), ('wal', 0)], .96, .5, 8, 1, 3, (84, .45, .034)),
    'metralhadora': ([('sks', 0), ('sks', 1), ('sks', 2), ('sks', 3)], .9, .6, 11, 2, 1, (54, .65, .05)),
    'rajada': ([('ar', 0), ('ar', 1), ('ar', 0), ('ar', 1)], 1.04, .55, 8, .5, 4, (68, .5, .04)),
    'compacta': ([('pp', 0), ('pp', 1), ('pp', 2), ('pp', 3)], 1.06, .38, 6, .5, 2, (92, .35, .026)),
    'revolver': ([('sw', 0), ('sw', 1), ('colt', 0), ('colt', 1)], .8, .85, 11, 2.5, 3, (52, .8, .06)),
}
def soco(n, f, forca, q): t = np.arange(n) / SR; return np.sin(2 * np.pi * np.cumsum(f * (1 + 1.9 * np.exp(-t / .011))) / SR) * np.exp(-t / q) * forca * np.minimum(1, t / .0012)
def perto(fonte, k, tom, dur, gr, pe, br, so, lado=0):
    y = toma(tira(N[fonte], k, dur * tom + .05), tom * (1 + [0, .013, -.012, .02][lado])); y /= np.abs(y).max()
    if lado % 2: y = y[:, ::-1]
    y = freq(y, curva((25, -24), (50, gr * .25), (95, gr * .55), (190, pe + 1.5), (350, pe - 1), (800, -1), (2000, 2), (5000, br + 3), (11000, br + 2), (19000, -3)))
    y = comprime(y, -26, 2.6, .0004, .09); y /= np.abs(y).max(); y[:, :] += soco(len(y), *so)[:, None] * .15
    y = np.tanh(y * 1.9) / np.tanh(1.9)
    return fim(y, dur)
def longe(fonte, k, tom, dur):   # a meia distância: menos ar e grave, com o eco do lugar
    y = toma(tira(N[fonte], k, dur * tom + .05), tom); y /= np.abs(y).max(); y = freq(y, curva((40, -6), (120, 4), (500, 2), (1500, 0), (4000, -6), (9000, -16), (18000, -30))); y = comprime(y, -30, 3, .001, .12); return fim(np.tanh(y / np.abs(y).max() * 1.4), dur).mean(1)
def grava(nome, y, q=5):
    y = np.asarray(y); ch = 1 if y.ndim == 1 else y.shape[1]
    with tempfile.TemporaryDirectory() as tmp:
        w = os.path.join(tmp, 'x.wav')
        with wave.open(w, 'wb') as f: f.setnchannels(ch); f.setsampwidth(2); f.setframerate(SR); f.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w, '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-c:a', 'libvorbis', '-q:a', str(q), os.path.join(SAI, nome + '.ogg')], check=True)
    m = y if y.ndim == 1 else y.mean(1); e = np.sqrt(np.convolve(m ** 2, np.ones(480) / 480, 'same')); S = np.abs(np.fft.rfft(m[:int(.15 * SR)], 16384)) ** 2; f = np.fft.rfftfreq(16384, 1 / SR); b = lambda a, z: 10 * np.log10(S[(f >= a) & (f < z)].sum() / S.sum() + 1e-9); d = lambda db: np.nonzero(e > e.max() * 10 ** (db / 20))[0][-1] / SR * 1000
    print(f'{nome:16s} pico {np.abs(y).max():.2f} rms90 {np.sqrt((m[:int(.09 * SR)] ** 2).mean()):.3f} | <150 {b(20, 150):5.1f} 150-700 {b(150, 700):5.1f} 700-3k {b(700, 3000):5.1f} >3k {b(3000, 20000):5.1f} | -12dB {d(-12):4.0f} ms  -24dB {d(-24):4.0f} ms')
RMS = {'escopeta': .40, 'sniper': .42, 'dmr': .38, 'revolver': .38}
for nome, (fs, tom, dur, gr, pe, br, so) in TIRO.items():
    for i, (f, k) in enumerate(fs): grava(f't_{nome}{i + 1}', nivel(perto(f, k, tom, dur, gr, pe, br, so, i), RMS.get(nome, .35)), 4)
    for i, (f, k) in enumerate(fs[:2]): grava(f't_{nome}_m{i + 1}', nivel(longe(f, k, tom, min(1.2, dur + .3)), .3), 4)
# silenciador: o mesmo tiro sem o estalo, só o sopro e a máquina da arma
for i, (f, k) in enumerate([('mk', 0), ('gu', 1), ('mk', 1)]):
    y = tira(N[f], k, .3); y /= np.abs(y).max(); y = freq(y, curva((40, 2), (150, 6), (450, 2), (1000, -10), (3000, -20), (8000, -26), (18000, -40))); y = comprime(y, -24, 3, .002, .05); y = np.tanh(y / np.abs(y).max() * 1.2)
    fer = le(os.path.join(ORIG, 'recarga', 'gunreload1.wav'))[int(.935 * SR):int(1.055 * SR)]; fer = freq(fer, curva((60, -20), (500, -4), (2500, 2), (12000, 0))); a = int(.022 * SR); y[a:a + len(fer)] += fer / np.abs(fer).max() * .3; grava(f't_mudo{i + 1}', nivel(fim(y, .28).mean(1), .2), 4)
for i, (f, k) in enumerate([('ak', 1), ('mn', 2)]):   # bem longe: só o rolar grave
    y = toma(tira(N[f], k, 1.5), .8); y = freq(y, curva((40, 0), (120, 6), (400, 2), (900, -10), (2500, -26), (9000, -50))); y = np.tanh(y / np.abs(y).max() * 6); y = comprime(y, -40, 5, .001, .25); grava(f't_longe{i + 1}', nivel(fim(y / np.abs(y).max(), 1.6, .6).mean(1), .26), 4)
# explosão: escopeta e fuzil pesado bem desacelerados, com o ronco por baixo
b = np.zeros((int(2.6 * SR), 2)); 
for f, k, tom, g, at in (('mo', 0, .34, 1, 0), ('sp', 1, .27, .9, .006), ('mn', 0, .5, .7, .0), ('no', 0, .22, .7, .05)): y = toma(tira(N[f], k, 2.6 * tom), tom); a = int(at * SR); y = y[:len(b) - a]; b[a:a + len(y)] += y / np.abs(y).max() * g
b = freq(b, curva((22, -14), (45, 2), (90, 5), (250, 3), (900, 1), (4000, 7), (12000, 6))); b = comprime(b, -34, 3.4, .002, .25); b = b / np.abs(b).max() + soco(len(b), 40, .3, .16)[:, None]; grava('t_bomba', nivel(fim(np.tanh(b * 1.6), 2.6, .6).mean(1), .42), 4)
# ---------- recargas gravadas: pistola, fuzil e escopeta
def rec(f, a, z, rms=.16, eq=((60, -14), (150, 0), (900, 0), (4000, 2), (14000, 1))): y = le(os.path.join(ORIG, 'recarga', f))[int(a * SR):int(z * SR)].mean(1); y = freq(y, curva(*eq)); y = comprime(y[:, None], -18, 2, .001, .05)[:, 0]; n = len(y); k = int(.008 * SR); y[:48] *= np.linspace(0, 1, 48); y[-k:] *= np.linspace(1, 0, k); y = y * rms / np.sqrt((y ** 2).mean()); return np.tanh(y * 1.1) * .9
A, P = 'assaultriflereload1_0.wav', 'reload.wav'
grava('r_tira', rec(A, .148, .325)); grava('r_poe', rec(A, .49, .62) if False else rec(P, .574, .765)); grava('r_ferro', rec(A, 1.035, 1.445))
grava('p_tira', rec(P, .096, .195)); grava('p_poe', rec(P, .574, .765)); grava('p_ferro', rec(P, 1.028, 1.335)); grava('e_bomba', rec('shotguncock_0.wav', 0, .42)); grava('r_vazio', rec('gunreload1.wav', .776, .835, .12))
# ---------- passos: cada piso com a sua gravação, com o calcanhar reforçado
PISO = {'pedra': ('fantozzi', 6), 'madeira': ('wood', 9), 'metal': ('metal', 8), 'terra': ('gravel', 10), 'grama': ('grass', 9), 'liso': ('tile', 9)}
for p, (d, n) in PISO.items():
    L = []
    for i in range(n):
        y = le(os.path.join(ORIG, 'fantozzi', 'Fantozzi-footsteps', 'flac', f'Fantozzi-Stone{"LR"[i % 2]}{i // 2 + 1}.flac') if d == 'fantozzi' else os.path.join(ORIG, 'passos43', 'footsteps', d, f'{i}.ogg')).mean(1); e = np.abs(y); a = max(0, int(np.argmax(e > e.max() * .08)) - 96); y = y[a:a + int(.34 * SR)]; L.append((np.sqrt((y ** 2).sum()), y))
    L = [q[1] for q in sorted(L, key=lambda q: -q[0])[:6]]
    for i, y in enumerate(L):
        y = freq(y, curva((30, -14), *(((80, -7), (160, -4)) if p in ('madeira', 'grama') else ((80, 3), (160, 4))), (400, 0), (1500, 1), (4000, 5), (14000, 3))); y = comprime(y[:, None], -20, 2, .002, .06)[:, 0]; k = max(1, int(.3 * len(y))); y[-k:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, k)); y = y * .11 / np.sqrt((y[:int(.12 * SR)] ** 2).mean()); grava(f'p_{p}{i + 1}', np.tanh(y), 4)
