# Sons sintetizados do zero. No jogo valem só a cápsula e as facas: tiros, recarga e passos vêm de gravações (ferramentas/sons_reais.py).
# Rodar sem pasta sobrescreve public/assets/sons, inclusive os tiros gravados: passe uma pasta de saída e copie só o que quiser.
# Cada tiro soma camadas, como se faz em jogo grande: estalo (onda de choque), explosão na boca do cano, soco grave,
# mecânica da arma (modos de metal) e a cauda do ambiente (reflexos e ruído que escurece). Uso: python ferramentas/sons.py [pasta] [--mede]
# Precisa de numpy e do ffmpeg no PATH.
import sys, os, subprocess, wave, tempfile
import numpy as np
SR = 48000
RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'assets', 'sons'))
def T(d): return np.arange(int(SR * d)) / SR
def ruido(n, r): return r.standard_normal(n)
def filtra(x, lo=None, hi=None, ordem=2):   # passa-faixa suave (Butterworth em frequência)
    n = len(x); m = 1 << int(np.ceil(np.log2(n * 2))); f = np.fft.rfftfreq(m, 1 / SR); g = np.ones_like(f)
    if lo: g *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** (2 * ordem))
    if hi: g *= 1 / np.sqrt(1 + (f / hi) ** (2 * ordem))
    return np.fft.irfft(np.fft.rfft(x, m) * g, m)[:n]
def escurece(x, f0, f1, tau):   # passa-baixa cujo corte cai de f0 a f1: o ar e a distância comem o agudo primeiro
    t = np.arange(len(x)) / SR; fc = f1 + (f0 - f1) * np.exp(-t / tau); a = 1 - np.exp(-2 * np.pi * fc / SR); y = np.empty_like(x); p = q = 0.0
    for i in range(len(x)): p += a[i] * (x[i] - p); q += a[i] * (p - q); y[i] = q
    return y
def soma(d, x, em=0.0, g=1.0):
    i = int(em * SR); n = min(len(x), len(d) - i)
    if n > 0: d[i:i + n] += x[:n] * g
def modos(dur, fs, taus, gs, r, sujo=0.25):   # batida de metal: poucos modos amortecidos e um sopro de ruído no ataque
    t = T(dur); y = sum(g * np.sin(2 * np.pi * f * (1 + 0.012 * r.uniform(-1, 1)) * t + r.uniform(0, 6)) * np.exp(-t / k) for f, k, g in zip(fs, taus, gs))
    return (y + sujo * filtra(ruido(len(t), r), 1800, 9000) * np.exp(-t / 0.006)) * np.minimum(1, t / 0.0004)
def soco(dur, f0, f1, cai, tau):
    t = T(dur); fase = 2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / cai)) / SR
    return np.sin(fase) * np.exp(-t / tau) * np.minimum(1, t / 0.0012)
def nivel(x, pico): return x * (pico / max(1e-9, np.abs(x).max()))
def fecha(x, fim=0.08): n = int(fim * SR); x = x.copy(); x[-n:] *= np.linspace(1, 0, n) ** 2; return x

# estalo, explosão, soco [f0, f1, queda, duração], mecânica [ferrolho vai, volta, tom, força], cauda [força, duração, corte], sujeira, volume
ARMAS = {
  'fuzil':        dict(est=1.0, exp=1.0, tau=.036, cor=(9000, 900), soco=(190, 52, .018, .075), mec=(.030, .062, 1.0, .34), cauda=(.30, .50, 2600), sat=2.3, dur=.95),
  'smg':          dict(est=.62, exp=.85, tau=.024, cor=(7800, 1200), soco=(230, 74, .012, .046), mec=(.022, .045, 1.22, .42), cauda=(.20, .34, 3000), sat=1.9, dur=.70),
  'escopeta':     dict(est=.75, exp=1.5, tau=.070, cor=(6200, 480), soco=(150, 38, .030, .150), mec=(.0, .0, .7, 0), cauda=(.42, .70, 1700), sat=3.2, dur=1.30),
  'dmr':          dict(est=1.35, exp=1.05, tau=.044, cor=(10500, 800), soco=(175, 46, .022, .095), mec=(.034, .072, .92, .30), cauda=(.40, .72, 2400), sat=2.5, dur=1.25),
  'sniper':       dict(est=1.7, exp=1.45, tau=.075, cor=(11500, 520), soco=(140, 34, .034, .170), mec=(.0, .0, .7, 0), cauda=(.58, 1.05, 1900), sat=3.4, dur=1.80),
  'pistola':      dict(est=.75, exp=.80, tau=.026, cor=(8600, 1300), soco=(250, 84, .011, .044), mec=(.020, .044, 1.35, .46), cauda=(.20, .32, 3200), sat=1.9, dur=.70),
  'metralhadora': dict(est=1.0, exp=1.2, tau=.042, cor=(7800, 700), soco=(165, 44, .022, .092), mec=(.026, .058, .74, .48), cauda=(.32, .52, 2100), sat=2.8, dur=1.00),
  'rajada':       dict(est=1.1, exp=.90, tau=.030, cor=(9800, 1000), soco=(205, 60, .015, .060), mec=(.022, .046, 1.1, .36), cauda=(.26, .44, 2800), sat=2.2, dur=.85),
  'compacta':     dict(est=.55, exp=.72, tau=.019, cor=(8800, 1600), soco=(270, 92, .009, .034), mec=(.016, .034, 1.5, .44), cauda=(.15, .26, 3600), sat=1.7, dur=.58),
  'revolver':     dict(est=1.1, exp=1.35, tau=.052, cor=(8400, 640), soco=(165, 44, .026, .115), mec=(.0, .0, 1.0, 0), cauda=(.42, .66, 2100), sat=2.9, dur=1.25),
}
def tiro(a, r, longe=False):
    n = int(SR * a['dur']); d = np.zeros(n); t = np.arange(n) / SR; v = lambda k=.05: 1 + r.uniform(-k, k)
    # 1) onda de choque: um N curtíssimo e o chiado seco logo atrás
    c = int(SR * .00042 * v(.2)); onda = np.concatenate([np.linspace(0, 1, 5), np.linspace(1, -1, c), np.linspace(-1, 0, 7)])
    seco = np.zeros(n); soma(seco, onda, 0, 1.5 * a['est']); soma(seco, onda, .0019 * v(.2), -.55 * a['est'])
    seco += filtra(ruido(n, r), 1700, 12500) * np.exp(-t / .0052) * .62 * a['est'] + filtra(ruido(n, r), 900, 5200) * np.exp(-t / .013) * .36 * a['est']
    # 2) explosão: ruído largo que escurece rápido, com um segundo empurrão dos gases
    boca = escurece(ruido(n, r) * 3.0, a['cor'][0] * .62 * v(), a['cor'][1] * .8, .015) * (np.exp(-t / (a['tau'] * v())) + .22 * np.exp(-t / (a['tau'] * 3.1))) * np.minimum(1, t / .0004) * a['exp']
    boca *= 1 + .35 * np.exp(-((t - .011) / .004) ** 2)
    # 3) soco no peito e o miolo de 250 a 600 Hz, que é o que se ouve em caixinha de notebook
    f0, f1, q, k = a['soco']; baixo = soco(a['dur'], f0 * v(.04), f1 * v(.04), q, k) * .50 * a['exp']
    miolo = filtra(ruido(n, r), 230, 640) * np.exp(-t / (a['tau'] * 1.25)) * 1.25 * a['exp']
    d = seco * .85 + boca * .70 + baixo + miolo * 1.35; d = nivel(d, 1); d = np.tanh(d * a['sat'] * .75) / np.tanh(a['sat'] * .75)
    # 4) mecânica: o ferrolho bate atrás e volta fechando
    ida, volta, tom, forca = a['mec']
    if forca and not longe:
        for em, g, ft in ((ida, .75, 1.0), (volta, 1.0, .82)):
            soma(d, modos(.09, [f * tom * ft for f in (870, 1640, 2730, 4350, 6100)], [.011, .009, .007, .005, .003], [.5, .8, .7, .45, .25], r), em * v(.08), forca * g * .33)
    # 5) cauda: reflexos soltos (parede, chão, prédio) e o rolar que fica
    fr, dr, corte = a['cauda']; cauda = np.zeros(n); base = filtra(d.copy(), 90, corte)
    for em, g in ((.013, .34), (.023, .27), (.037, .22), (.058, .17), (.083, .13), (.121, .09)): soma(cauda, base, em * v(.12), g * r.choice([-1, 1]))
    rola = escurece(ruido(n, r) * 2.4, corte * 1.5, 260, dr * .30) * np.exp(-t / (dr * .30)) * (1 - np.exp(-t / .012)) * (1 + .3 * np.sin(2 * np.pi * r.uniform(2.5, 4) * t + r.uniform(0, 6)))
    d = d + (cauda + rola * .55) * fr * 1.25
    if longe:   # a meia distância: o estalo chega primeiro, a explosão vem abafada e o ambiente pesa mais
        d = filtra(d, 70, 4600, 1) * .85 + (cauda * 1.3 + rola) * fr
    d = filtra(d, 34, 16500); return fecha(nivel(d, .95))
def mudo(r):   # silenciador: sopro redondo, sem estalo, e a mecânica em primeiro plano
    n = int(SR * .34); t = np.arange(n) / SR
    d = escurece(ruido(n, r) * 2.6, 4200, 650, .03) * np.exp(-t / .034) * np.minimum(1, t / .0016) + soco(.34, 170, 78, .02, .035) * .8 + filtra(ruido(n, r), 260, 900) * np.exp(-t / .04)
    for em, g in ((.026, .5), (.056, .7)): soma(d, modos(.09, [980, 1810, 2990, 4700], [.010, .008, .006, .004], [.5, .8, .6, .3], r), em, g * .6)
    return fecha(nivel(filtra(np.tanh(d), 50, 9000), .8), .04)
def longe(r):   # quem atira do outro lado do mapa: trovão curto com eco
    n = int(SR * 1.5); t = np.arange(n) / SR; d = escurece(ruido(n, r) * 3, 1500, 220, .10) * np.exp(-t / .13) * np.minimum(1, t / .004) + soco(1.5, 105, 42, .05, .13) * .9
    e = d.copy()
    for em, g in ((.11, .42), (.19, .3), (.33, .24), (.52, .14)): soma(e, filtra(d, 60, 900), em * r.uniform(.9, 1.1), g)
    return fecha(nivel(filtra(e, 38, 2600), .85), .2)
def bomba(r):   # granada: estouro seco, bola de fogo e detrito caindo
    n = int(SR * 2.6); t = np.arange(n) / SR
    d = filtra(ruido(n, r), 1200, 11000) * np.exp(-t / .011) * 1.1 + escurece(ruido(n, r) * 3.4, 6500, 150, .09) * (np.exp(-t / .16) + .35 * np.exp(-t / .55)) + soco(2.6, 125, 27, .06, .34) * 1.9
    d = np.tanh(d * 2.1)
    for _ in range(26): soma(d, modos(.07, [r.uniform(500, 2600), r.uniform(1500, 4200)], [.012, .007], [.7, .4], r, .8), r.uniform(.22, 1.5), r.uniform(.02, .10))
    rola = escurece(ruido(n, r) * 2.6, 900, 110, .5) * np.exp(-t / .62) * (1 - np.exp(-t / .05)); return fecha(nivel(filtra(d + rola * .6, 24, 15000), .95), .4)
def pecas(r):   # recarga: cada som é uma sequência de batidas de peça e um arrasto
    def monta(dur, bat, arr=()):
        d = np.zeros(int(SR * dur)); t = np.arange(len(d)) / SR
        for em, g, tom, corpo in bat: soma(d, modos(.12, [f * tom for f in (640, 1290, 2210, 3650, 5400)], [.016, .012, .009, .006, .004], [.7, .9, .7, .4, .2], r, .5), em, g); soma(d, soco(.08, 260 * tom, 120 * tom, .012, .018), em, g * corpo)
        for a, b, g, lo, hi in arr: k = np.clip((t - a) / (b - a), 0, 1); d += filtra(ruido(len(d), r), lo, hi) * np.sin(np.pi * k) ** 1.5 * g * (1 + .5 * np.sin(2 * np.pi * 95 * t))
        return fecha(nivel(np.tanh(d), .8), .03)
    return {'r_tira': monta(.30, [(0, .8, 1.25, .5), (.085, .35, .8, .3)], [(.02, .24, .22, 900, 5200)]), 'r_poe': monta(.30, [(.035, .4, .75, .5), (.105, 1.2, .95, 1.1), (.135, .3, 1.8, 0)], [(0, .1, .25, 700, 4200)]),
            'r_ferro': monta(.36, [(0, .7, 1.1, .3), (.115, .75, .9, .6), (.205, 1.25, 1.0, 1.0), (.232, .3, 2.0, 0)], [(.01, .12, .32, 1200, 7000), (.13, .2, .25, 1500, 8000)]), 'r_vazio': monta(.09, [(0, .8, 1.7, .2)])}
def capsula(r):   # cápsula de latão quicando
    d = np.zeros(int(SR * .5)); em, g = 0, 1
    while em < .4 and g > .06: soma(d, modos(.16, [3150, 5230, 7480, 9900], [.045, .035, .022, .014], [.9, 1, .55, .3], r, .15), em, g); em += .16 * g ** .6 * r.uniform(.6, 1); g *= r.uniform(.42, .62)
    return fecha(nivel(d, .6))
def corte(r, agudo=1.0, dur=.26):   # lâmina no ar: faixa de vento que sobe e desce
    n = int(SR * dur); t = np.arange(n) / SR; k = t / dur; env = np.sin(np.pi * k ** .62) ** 2.4; d = np.zeros(n)
    for f, g in ((750, 1.0), (1600, .8), (3300, .42)):
        x = ruido(n, r); fc = f * agudo * (.65 + 1.0 * np.sin(np.pi * k ** .7)); ph = 2 * np.pi * np.cumsum(fc) / SR; lp = filtra(x, None, 240 * agudo); d += (lp * np.cos(ph) + filtra(ruido(n, r), None, 240 * agudo) * np.sin(ph)) * g
    return fecha(nivel(d * env, .75), .02)
ACO = [(2310, .16, .5), (3870, .22, .8), (5120, .18, .7), (6940, .12, .5), (9230, .07, .3)]
def canta(r, dur, tom=1.0, tau=1.0): return modos(dur, [f * tom for f, _, _ in ACO], [k * tau for _, k, _ in ACO], [g for _, _, g in ACO], r, .3)
def facas(r):
    o = {}
    for i, a in enumerate((1.0, 1.16, .88)): o[f'f_corte{i + 1}'] = corte(r, a)
    for i, tom in enumerate((1.0, 1.09)):   # saque: raspa na bainha e canta
        d = np.zeros(int(SR * .62)); t = np.arange(len(d)) / SR; k = np.clip(t / .15, 0, 1); d += filtra(ruido(len(d), r), 1500, 6500) * np.sin(np.pi * k) * (.35 + .65 * k) * .6; soma(d, canta(r, .5, tom, .62), .115, .34); o[f'f_saca{i + 1}'] = fecha(nivel(d, .62), .12)
    for i, tom in enumerate((1.0, 1.2, .9)):   # volta da faca na mão: sopro curto e um toque do cabo
        d = np.zeros(int(SR * .16)); soma(d, corte(r, 1.35 * tom, .13), 0, .55); soma(d, modos(.08, [1450 * tom, 2820 * tom, 4600 * tom], [.012, .010, .006], [.7, .8, .4], r), .052, .30); o[f'f_gira{i + 1}'] = fecha(nivel(d, .55), .02)
    for i, tom in enumerate((1.0, 1.13)):   # lâminas gêmeas batendo uma na outra
        d = np.zeros(int(SR * .85)); soma(d, canta(r, .8, tom), 0, .6); soma(d, canta(r, .8, tom * 1.047, .85), .004, .5); soma(d, canta(r, .5, tom * 1.02, .5), .072, .22); o[f'f_bate{i + 1}'] = fecha(nivel(d, .6), .2)
    n = int(SR * .3); t = np.arange(n) / SR; d = filtra(ruido(n, r), 180, 1500) * np.exp(-t / .03) * 1.1 + soco(.3, 210, 70, .02, .05) * 1.2; soma(d, corte(r, .8, .12), 0, .5); soma(d, filtra(ruido(n, r), 1200, 6000) * np.exp(-t / .02), .02, .35); o['f_acerto'] = fecha(nivel(np.tanh(d * 1.4), .9), .05)
    return o
def tudo():
    o = {}
    for i, (n, a) in enumerate(ARMAS.items()):
        for k in range(4): o[f't_{n}{k + 1}'] = tiro(a, np.random.default_rng(1000 * i + k))
        for k in range(2): o[f't_{n}_m{k + 1}'] = tiro(a, np.random.default_rng(1000 * i + 50 + k), True)
    for k in range(3): o[f't_mudo{k + 1}'] = mudo(np.random.default_rng(77 + k))
    for k in range(2): o[f't_longe{k + 1}'] = longe(np.random.default_rng(91 + k)); o[f'capsula{k + 1}'] = capsula(np.random.default_rng(61 + k))
    o['t_bomba'] = bomba(np.random.default_rng(5)); o.update(pecas(np.random.default_rng(12))); o.update(facas(np.random.default_rng(31))); return o
def mede(x):   # retrato do som: pico, energia no começo, brilho e quanto tempo leva para cair 20 e 40 dB
    e = np.sqrt(np.convolve(x ** 2, np.ones(240) / 240, 'same')); p = e.max(); q = lambda db: (np.nonzero(e > p * 10 ** (-db / 20))[0][-1]) / SR * 1000
    S = np.abs(np.fft.rfft(x[:int(SR * .12)] * 1.0, 16384)) ** 2; f = np.fft.rfftfreq(16384, 1 / SR); b = lambda a, c: 10 * np.log10(S[(f >= a) & (f < c)].sum() / S.sum() + 1e-9)
    return f"rms60ms {20 * np.log10(np.sqrt((x[:int(SR * .06)] ** 2).mean()) + 1e-9):6.1f} dB | centro {(f * S).sum() / S.sum():5.0f} Hz | <150 {b(20, 150):5.1f}  150-700 {b(150, 700):5.1f}  700-3k {b(700, 3000):5.1f}  >3k {b(3000, 20000):5.1f} | -20dB {q(20):4.0f} ms  -40dB {q(40):4.0f} ms"
def le(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
if __name__ == '__main__':
    arg = [a for a in sys.argv[1:] if not a.startswith('--')]; pasta = arg[0] if arg else RAIZ; os.makedirs(pasta, exist_ok=True)
    for n, x in tudo().items():
        with tempfile.TemporaryDirectory() as tmp:
            w = os.path.join(tmp, 'x.wav')
            with wave.open(w, 'wb') as f: f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w, '-map_metadata', '-1', '-c:a', 'libvorbis', '-q:a', '5', os.path.join(pasta, n + '.ogg')], check=True)
        if '--mede' in sys.argv: print(f'{n:18s}', mede(x))
