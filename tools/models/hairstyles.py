"""髮型：每束髮片沿著頭皮外的平滑流向生長，同一撮的髮片走向一致，才會像真的頭髮而不是刺。"""
import numpy as np, body, drape, garment as g
from parts import Part, Surf, grid
from scipy.ndimage import map_coordinates
norm = lambda v: v / (np.linalg.norm(v) + 1e-9)
def key(t, *ks):
    """關鍵影格內插：ks = (t, 值)"""
    T = [k[0] for k in ks]; V = np.array([np.atleast_1d(k[1]) for k in ks], float); return np.array([np.interp(t, T, V[:, i]) for i in range(V.shape[1])])
def noears(V):
    """把耳朵攤平成頭側的曲面，髮束才不會被耳殼頂出去"""
    e = np.linalg.norm(sum(np.abs(body.target(f'ears/{k}-ear-scale-incr')) for k in 'lr'), axis=1); V = V.copy(); J = body.joints(V); m = (e > .004) & (np.abs(V[:, 0]) > .05) & (V[:, 2] < J['head____head'][2] + .075); ed = {}
    for i in np.where(body.G == 'body')[0]:
        f = body.F[i]
        for a, b in zip(f, f[1:] + f[:1]): ed.setdefault(a, set()).add(b); ed.setdefault(b, set()).add(a)
    from scipy.sparse import lil_matrix; from scipy.sparse.linalg import spsolve
    I = [i for i in np.where(m)[0] if i in ed]; ix = {i: k for k, i in enumerate(I)}; A = lil_matrix((len(I), len(I))); B = np.zeros((len(I), 3))
    for k, i in enumerate(I):
        A[k, k] = len(ed[i])
        for j in ed[i]:
            if j in ix: A[k, ix[j]] = -1
            else: B[k] += V[j]
    V[I] = spsolve(A.tocsr(), B); return V
class Head:
    def __init__(s, V, seed, female):
        s.rng = np.random.default_rng(seed); V = noears(V); S0, dim, s.org, s.h = drape.body_sdf(V, .004, .09); s.sg = S0.reshape(dim[2], dim[1], dim[0]); s.J = body.joints(V)
        bf = [body.F[i] for i in np.where(body.G == 'body')[0]]; hv = V[np.unique(np.concatenate(bf))]; s.top = hv[:, 1].max(); H = hv[hv[:, 1] > s.top - .11]; s.cx = np.array([0, s.top - .095, (H[:, 2].max() + H[:, 2].min()) / 2]); s.S = Surf(V, bf); s.eye = s.J['eye.L____head']; s.cards = []; s.female = female
        s.back = hv[(hv[:, 1] > s.top - .24)][:, 2].min(); s.gc = [np.random.default_rng(seed + 1).normal(0, 1, (40, 40, 3))]
    def sd(s, p): return float(map_coordinates(s.sg, ((np.asarray(p) - s.org) / s.h)[::-1][:, None], order=1, mode='nearest')[0])
    def grad(s, p): e = .006; return norm(np.array([s.sd(p + np.eye(3)[k] * e) - s.sd(p - np.eye(3)[k] * e) for k in range(3)]))
    def line(s, th):
        a = np.abs((np.asarray(th) + np.pi) % (2 * np.pi) - np.pi); return (.045 if s.female else .03) * (a < 1.0) * np.cos(a * 1.57) + np.interp(a, [0, .35, .7, .95, 1.22, 1.5, 1.75, 2.3, np.pi], [.93, .95, .98, 1.06, 1.36, 1.30, 1.56, 2.02, 2.12])
    def scalp(s, th, ph): d = np.array([np.sin(th) * np.sin(ph), np.cos(ph), np.cos(th) * np.sin(ph)]); r = s.S.ray(s.cx + d * .4, -d); return r[0], r[1]
    def u(s, a, b): return s.rng.uniform(a, b)
    def clump(s, th, pf, k=9):
        """相鄰髮根共用的隨機值，讓髮束成撮"""
        i, j = int((th % (2 * np.pi)) / (2 * np.pi) * 36), int(pf * k); return s.gc[0][i % 40, j % 40]
    def roots(s, rings, jit=.4):
        for cnt, pf in rings:
            for i in range(cnt):
                th = (i + s.u(-jit, jit)) / cnt * 2 * np.pi; th = (th + np.pi) % (2 * np.pi) - np.pi; q = np.clip(pf + s.u(-.05, .05), .03, .99); r, n = s.scalp(th, float(s.line(th)) * q); yield th, q, r, n
    def lock(s, r, n, field, L, thick, w, hold=.75, seg=9, tip=.35, wave=(0, 0, 0), col=None, roll=.18, clear=None, start=.8):
        """field(t,p)->方向；thick(t)->離頭皮距離；hold 之前貼著造型厚度，之後自然垂下"""
        p = r + n * .001; P = [r - n * .001]; step = L / seg
        for i in range(seg):
            t = (i + 1) / seg; gr = s.grad(p); d = norm(np.asarray(field(t, p), float)); 
            if t < hold: d = norm(d - gr * (d @ gr) * .85)
            p = p + d * step; e = float(thick(t)); q = s.sd(p); 
            if t < hold: p = p + s.grad(p) * (e - q) * .7
            elif q < min(e, .012): p = p + s.grad(p) * (min(e, .012) - q)
            if clear is not None: p = clear(p, t)
            P.append(p.copy())
        P = np.array(P); q = np.diff(P, axis=0); q /= np.linalg.norm(q, axis=1, keepdims=True) + 1e-9
        if (np.sum(q[1:] * q[:-1], 1) < -.1).any(): return None      # 卡到耳朵打折的髮束不要
        for _ in range(2): P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
        T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9; N = np.array([s.grad(q) for q in P]); X = np.cross(T, N); X /= np.linalg.norm(X, axis=1, keepdims=True) + 1e-9; N = np.cross(X, T); t = np.linspace(0, 1, seg + 1)
        if wave[0]: a = wave[0] * np.clip(t * 1.6 - .35, 0, 1)[:, None]; P = P + a * (N * np.sin(t * wave[1] + wave[2])[:, None] + X * .7 * np.cos(t * wave[1] * .9 + wave[2])[:, None])
        rr = s.rng.normal(0, roll); X = X * np.cos(rr) + N * np.sin(rr) * t[:, None]; ww = (w * np.interp(t, [0, .2, .65, 1], [start, 1, .92, tip]) / 2)[:, None]
        G = np.stack([P - X * ww - N * .22 * ww, P - X * ww * .4 + N * .10 * ww, P + X * ww * .4 + N * .10 * ww, P + X * ww - N * .22 * ww], 1); s.cards.append((G, s.rng.integers(0, 4) if col is None else col)); return P
    def build(s, box):
        x, y, bw, bh = box; sl = bw / 8; v, f, uv, o = [], [], [], 0
        for G, c in s.cards: a, b, q = grid(G, (x + c * sl + 1, y, sl - 2, bh)); v.append(a); f += [[i + o for i in k] for k in b]; uv += q; o += len(a)
        p = Part('hair', np.vstack(v), f, uv); p.cards = len(s.cards); p.scalp = (s.cx, s.line); return p
RINGS = ((7, .05), (12, .13), (16, .24), (22, .38), (27, .52), (32, .66), (36, .80), (38, .92), (34, .985))
def wolf(H):
    """狼尾層次：蓬鬆頭頂、碎瀏海到眉毛、後頸留長"""
    wh = np.array([.012, H.top, H.cx[2] - .045])
    for th, pf, r, n in list(H.roots(RINGS))[::-1]:
        a = abs(th); c = H.clump(th, pf); sg = 1 if r[0] > -.006 else -1; out = norm((r - wh) * [1, 0, 1]); hi = 1 - pf
        if a < 1.0:
            sway = .34 * sg * min(1, abs(r[0]) / .03) + .22 * c[0]; f = lambda t, p: key(t, (0, [out[0] * .8 + sway * .5, .15, .9]), (.45, [sway, -.55, .75]), (.8, [sway * .9, -1, .05]), (1, [sway * .55, -1, -.25])); reach = max(.055, r[1] - (H.eye[1] + .021 + .009 * c[1] - .030 * min(1, (a / .9) ** 3))); L = min(.165, reach * 1.18 + np.linalg.norm((r - wh)[[0, 2]]) * 0 + max(0, .075 - (r[2] - wh[2])) * .9)
            H.lock(r, n, f, L * H.u(.88, 1.06), lambda t: key(t, (0, .004), (.3, .015 + .021 * hi), (.7, .014 + .010 * hi), (1, .011))[0], H.u(.013, .024), hold=.82, wave=(.0045, 5, c[2]), tip=.16, col=H.rng.integers(0, 6), roll=.3)
        elif a < 1.95:
            fw = 1.1 * max(0, 1.45 - a); f = lambda t, p: key(t, (0, [out[0], -.3, -.15 + fw]), (.5, [sg * .20, -1, -.25 + fw]), (1, [sg * .35, -.9, -.35 + .2 * c[0] + fw * .3])); L = (.085 + .02 * hi) if pf < .75 else .055
            H.lock(r, n, f, L * H.u(.9, 1.12), lambda t: key(t, (0, .004), (.4, .010 + .015 * hi), (1, .010 + .010 * hi))[0], H.u(.020, .029), hold=.7, tip=.28)
        else:
            f = lambda t, p: key(t, (0, [out[0], -.3, out[2]]), (.5, [out[0] * .25, -1, -.12]), (1, [out[0] * .5 + .25 * c[0], -1, -.35])); L = .095 + .035 * (pf > .6)
            H.lock(r, n, f, L * H.u(.9, 1.15), lambda t: key(t, (0, .004), (.35, .012 + .018 * hi), (1, .010))[0], H.u(.022, .032), hold=.7, tip=.28, wave=(.004, 4, c[2]))
    for i in range(14): th = H.u(-np.pi, np.pi); r, n = H.scalp(th, H.u(.1, .7)); out = norm(r - wh); H.lock(r, n, lambda t, p: out + [0, .35 - t, 0], H.u(.05, .08), lambda t: .018 + .016 * t, H.u(.007, .012), hold=.4, tip=.2, col=6 + i % 2)
def swept(H):
    """側分後梳：露額頭，前髮蓬起往後帶，兩側貼順"""
    x0 = .030
    for th, pf, r, n in list(H.roots(RINGS))[::-1]:
        a = abs(th); c = H.clump(th, pf); hi = 1 - pf; low = pf > .72; fr = np.clip((r[2] - H.cx[2] + .02) / .10, 0, 1)
        if a < 1.15 and not (low and a > .95):
            if r[0] < x0: f = lambda t, p: key(t, (0, [-.30, .75, .45 * fr]), (.25, [-.70, .35, -.25]), (.6, [-.75, -.25, -.75]), (1, [-.45, -.75, -.70])); L = .135 + .012 * c[1] * .5; vol = .022 + .016 * fr
            else: f = lambda t, p: key(t, (0, [.7, .15, -.1]), (.4, [.75, -.55, -.5]), (1, [.15, -.8, -.7])); L = .085; vol = .014
            H.lock(r, n, f, L, lambda t: key(t, (0, .006), (.3, vol), (.7, .018), (1, .012))[0], H.u(.020, .029), hold=1.1, wave=(.0022, 4.5, c[2] * .5), tip=.35, seg=10)
        elif low and a < 2.1: H.lock(r, n, lambda t, p: [0, -.55, -1], H.u(.032, .046), lambda t: .0045 + .002 * t, H.u(.016, .024), hold=1.1, seg=5, tip=.45)
        else:
            o = norm((r - H.cx) * [1, 0, 1]); f = lambda t, p: key(t, (0, [o[0] - .3, 0, -.6]), (.4, [o[0] * .4, -.8, -.6]), (1, [0, -1, .1])); H.lock(r, n, f, (.085 if pf < .7 else .042) * H.u(.92, 1.1), lambda t: key(t, (0, .005), (.35, .010 + .016 * hi), (1, .006 + .003 * hi))[0], H.u(.020, .029), hold=1.1, tip=.4)
    _side(H)
def _side(H):
    for s in (1, -1):
        for i in range(34): th = s * (.93 + .62 * ((i * .618) % 1)); r, n = H.scalp(th, float(H.line(th)) * H.u(.74, .985)); H.lock(r, n, lambda t, p: [s * .05, -.75, -.8], H.u(.022, .032), lambda t: .0040 + .002 * t, H.u(.014, .020), hold=1.1, seg=4, tip=.6, roll=.05)
def _bangs(H, cnt, half, L, w, dense, inward=.25):
    for i in range(cnt):
        th = ((i * .618) % 1 * 2 - 1) * half if dense else np.clip(H.rng.normal(0, half * .62), -half * 1.25, half * 1.25); r, n = H.scalp(th, float(H.line(th)) * (H.u(.36, .985) if i % 3 else H.u(.80, .985))); s = np.sign(th); c = H.clump(th, .9, 5); y1 = H.eye[1] + L + .005 * c[0] - (.022 * max(0, abs(th) / half - .55) if dense else .050 * (abs(th) / half) ** 2.2); f = lambda t, p: key(t, (0, [th * .35, .20, 1]), (.35, [th * .5, -.8, .55]), (.75, [th * inward, -1, -.08]), (1, [th * inward + .06 * c[1], -1, -.22])); H.lock(r, n, f, max(.05, (r[1] - y1) * 1.18 + max(0, H.cx[2] + .078 - r[2]) * .80), lambda t: key(t, (0, .004), (.35, .014), (1, .010))[0], H.u(*w), hold=.9, tip=.3, col=H.rng.integers(0, 4) if dense else H.rng.integers(4, 8), roll=.1)
def pony(H):
    """低馬尾＋空氣瀏海＋鬢邊髮絲"""
    tie = np.array([0, H.top - .165, H.back - .014]); H.tie = tie
    for th, pf, r, n in list(H.roots(RINGS, .3))[::-1]:
        sg = 1 if r[0] > .012 else -1; hi = 1 - pf; fr = max(0, np.cos(th)); D = np.linalg.norm(tie - r)
        f = lambda t, p: norm(tie - p) * (.35 + t) + np.array([sg * .75 * fr, .05, .05]) * (1 - t) ** 1.5 + np.array([0, -.28 * np.sin(np.pi * t) * (abs(th) < 2), 0]); q = H.lock(r, n, f, D * 1.13, lambda t: key(t, (0, .004), (.35, .010 + .014 * hi * (1 - .5 * min(1, abs(r[0]) / .06))), (.8, .011 + .004 * hi), (1, .010))[0], H.u(.024, .034), hold=1.1, seg=11, tip=.5, roll=.08)
        if q is None: continue
        P = H.cards[-1][0]; k = np.linspace(0, 1, len(P))[:, None, None] ** 5; H.cards[-1] = (P * (1 - k) + (tie + (P - P.mean(1, keepdims=True)) * .35) * k, H.cards[-1][1])
    for i in range(38):
        a = H.u(0, 2 * np.pi); rr = np.sqrt(H.u(0, 1)); L = H.u(.24, .33); t = np.linspace(0, 1, 13); off = np.array([np.sin(a), 0, np.cos(a)]) * rr; w0 = np.interp(t, [0, .10, .4, .75, 1], [.009, .020, .031, .027, .008]); wv = .010 * np.clip(t * 1.5 - .3, 0, 1) * np.sin(t * 9 + a * .25)
        P = tie + np.stack([off[0] * w0 * 1.2 + wv, .012 * np.sin(np.pi * np.minimum(1, t * 4)) - L * np.maximum(0, t - .06), -.032 * np.sin(np.minimum(1, t * 3.2) * np.pi / 2) - .018 + off[2] * w0 + wv * .5], 1)
        for q in range(3, len(P)): P[q, 2] -= max(0, .036 - H.sd(P[q]))
        T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); N = np.tile(off + [0, 0, -.4], (len(P), 1)); N -= T * np.sum(N * T, 1)[:, None]; N /= np.linalg.norm(N, axis=1, keepdims=True); X = np.cross(T, N); w = (H.u(.022, .032) * np.interp(t, [0, .2, .75, 1], [.55, 1, .9, .3]) / 2)[:, None]; H.cards.append((np.stack([P - X * w - N * .2 * w, P - X * .4 * w + N * .1 * w, P + X * .4 * w + N * .1 * w, P + X * w - N * .2 * w], 1), H.rng.integers(0, 4)))
    _bangs(H, 46, .62, .014, (.009, .016), False, .45)
    for s in (1, -1):
        for i in range(8): r, n = H.scalp(s * H.u(.62, .98), float(H.line(.8)) * H.u(.93, 1.0)); H.lock(r, n, lambda t, p: key(t, (0, [s * .5, -.3, .5]), (.3, [s * .35, -1, .1]), (.7, [s * .02, -1, -.03]), (1, [-s * .35, -1, .1])), H.u(.12, .185), lambda t: .011, H.u(.009, .015), hold=.35, seg=11, tip=.3, wave=(.005, 6, i * .15), col=4 + i % 4, roll=.1)
def shoulders(H, back=.026, out=.034):
    """長髮離開肩膀：往前或往後滑，不穿進衣服"""
    ch = H.eye[1] - .13
    def mk(front):
        def clear(p, t):
            if p[1] < ch: q = H.sd(p); m = back + out * np.clip((ch - p[1]) / .07, 0, 1); g_ = H.grad(p); d = norm(np.array([g_[0] * .35, 0, (1 if front else -1) * .8])); p = p + d * max(0, m - q) * 1.1
            return p
        return clear
    return mk(True), mk(False)
def _part(H, x0, L=.125, n=15, vol=.013):
    """分線兩側補髮根，分線細細一條，不露出一大塊頭皮"""
    for i in range(n):
        z = .078 - .135 * (i + H.u(.1, .9)) / n
        for s in (1, -1): x = x0 + s * .004; r, m = H.scalp(np.arctan2(x, z), np.arctan2(np.hypot(x, z), .095)); fr = np.clip(z / .08, 0, 1); f = lambda t, p: key(t, (0, [s, .25, .25 * fr]), (.45, [s, -.25, .12 * fr]), (1, [s * .6, -1, -.05])); H.lock(r, m, f, L * H.u(.9, 1.1), lambda t: key(t, (0, .004), (.35, vol), (1, vol + .002))[0], H.u(.020, .028), hold=1.1, seg=8, tip=.4, roll=.05, start=.95)
def _cover(H, y, n=15, out=0., clear=None, a0=1.25):
    """耳朵外側補一層，頭髮蓋住耳朵、前後不分岔"""
    for s in (1, -1):
        for i in range(n):
            th = s * (a0 + (2.30 - a0) * (i + H.u(.2, .8)) / n); r, m = H.scalp(th, float(H.line(th)) * H.u(.32, .62)); c = H.clump(th, .5); f = lambda t, p: key(t, (0, [s * .9, -.2, .0]), (.25, [s * .5, -1, .0]), (.75, [s * .02, -1, -.02]), (1, [s * (.05 + out), -1 + .45 * out, -.05])); H.lock(r, m, f, max(.08, (r[1] - y) * 1.08 + .014 * c[1]), lambda t: key(t, (0, .008), (.3, .026), (1, .024))[0], H.u(.026, .036), hold=.72, seg=12, tip=.28, roll=.08, wave=(.003, 6, c[2]), clear=clear)
def layered(H):
    """高層次剪：中分長髮，臉側從顴骨開始有層次往外彎，髮尾 C 字內彎"""
    cf, cb = shoulders(H)
    for th, pf, r, n in list(H.roots(RINGS))[::-1]:
        c = H.clump(th, pf, 6); sg = 1 if r[0] > .004 else -1; a = abs(th); hi = 1 - pf; fr = np.clip(np.cos(th), 0, 1); o = norm((r - H.cx) * [1, 0, 1])
        if a < .62 and pf > .45:   # 臉側層次（八字瀏海）
            L = (.165 if pf > .85 else .205 if pf > .65 else .25) + .012 * c[1]; f = lambda t, p: key(t, (0, [sg * .8, .30, .55]), (.2, [sg * .95, -.30, .35]), (.5, [sg * .42, -1, .0]), (.8, [sg * .15, -1, -.05]), (1, [sg * .85, -.65, -.25])); H.lock(r, n, f, L, lambda t: key(t, (0, .004), (.2, .020), (.6, .020), (1, .016))[0], H.u(.022, .032), hold=.62, seg=11, tip=.3, roll=.1, wave=(.003, 5, c[2])); continue
        if a < 1.9: f = lambda t, p: key(t, (0, [sg * .9, .10, .30 * fr]), (.12, [sg * .95, -.35, .16 * fr]), (.28, [sg * .42, -1, -.05]), (.5, [sg * .04, -1, -.04 + .08 * fr]), (.85, [sg * .05 + .05 * c[0], -1, .05 * fr]), (1, [-sg * .55, -1, .1])); L = .37 + .035 * hi + .03 * c[1]
        else: f = lambda t, p: key(t, (0, [o[0], .0, o[2]]), (.2, [o[0] * .5, -1, o[2] * .4]), (.5, [o[0] * .12, -1, -.06]), (.85, [.04 * c[0], -1, -.02]), (1, [-o[0] * .3, -1, .3])); L = .37 + .03 * c[1]
        H.lock(r, n, f, L, lambda t: key(t, (0, .004), (.12, .015 + .012 * hi), (.3, .018 + .004 * hi), (1, .017))[0], H.u(.026, .038), hold=.30, seg=14, tip=.32, wave=(.005, 7, c[2] * .3 + sg), clear=cf if a < 1.25 else cb, roll=.10)
    _cover(H, H.eye[1] - .20, clear=cb)
    _part(H, .002)
def kitty(H):
    """小貓短髮：下巴長度，臉側層次貼臉，髮尾輕輕外翹"""
    chin = H.eye[1] - .112
    for th, pf, r, n in list(H.roots(RINGS))[::-1]:
        c = H.clump(th, pf, 7); sg = 1 if r[0] > .022 else -1; a = abs(th); hi = 1 - pf; fr = np.clip(np.cos(th), 0, 1); o = norm((r - H.cx) * [1, 0, 1]); upper = pf < .5
        arc = np.linalg.norm((r - np.array([0, H.top, H.cx[2]]))[[0, 2]]); full = (r[1] - chin) * 1.08 + max(0, .080 - arc) * .95 + .010 * c[1]; L = max(.05, full * (.74 if upper else 1))
        if a < .75 and pf > .55:   # 側撥長瀏海
            f = lambda t, p: key(t, (0, [sg * .5, .35, .8]), (.3, [sg * .85, -.25, .45]), (.6, [sg * .55, -1, .05]), (.85, [sg * .05, -1, .02]), (1, [sg * .55, -.8, -.1])); H.lock(r, n, f, (.125 if sg > 0 else .150) + .014 * c[1], lambda t: key(t, (0, .005), (.3, .021), (1, .012))[0], H.u(.016, .026), hold=.85, seg=10, tip=.22, roll=.1); continue
        if a < 1.9: f = lambda t, p: key(t, (0, [sg * .9, .06, .24 * fr]), (.22, [sg * .9, -.45, .12 * fr]), (.5, [sg * .20, -1, .0]), (.78, [-sg * .20, -1, .05]), (1, [sg * 1., -.45, -.05]))
        else: f = lambda t, p: key(t, (0, [o[0], .2, o[2]]), (.25, [o[0] * .7, -.8, o[2] * .6]), (.58, [o[0] * .05, -1, .10]), (.8, [o[0] * .1, -1, -.05]), (1, [o[0] * .8, -.55, -.75]))
        H.lock(r, n, f, L, lambda t: key(t, (0, .005), (.25, .014 + .011 * hi), (.6, .018 + .006 * hi), (1, .013))[0], H.u(.018, .029), hold=.80, seg=12, tip=.18, roll=.14, wave=(.002, 5, c[2]))
    _cover(H, chin, out=.9)
    for s, th, pf, r, n in _crown(H): o = norm((r - H.cx) * [1, 0, 1]); strand(H, r, n, lambda t, p: [o[0] * (.7 * S(p[1], H.eye[1] + .04, H.eye[1] + .10) + .1), -1, o[2] * .5 * S(p[1], H.eye[1] + .04, H.eye[1] + .10)], _reach(H, r, H.eye[1] - .055 + .02 * H.u(-1, 1)), .030, lambda p: .021, H.eye[1] - .06, seg=9, tip=.4)
    _part(H, .022)
def comma(H):
    """逗號瀏海（兩段式）：旁分，瀏海先往外蓬起，髮尾往內勾成逗號，兩側推短"""
    x0 = .024
    for th, pf, r, n in list(H.roots(RINGS))[::-1]:
        a = abs(th); c = H.clump(th, pf); hi = 1 - pf; low = pf > .74; sg = 1 if r[0] > x0 else -1; fr = np.clip((r[2] - H.cx[2] + .01) / .09, 0, 1)
        if a < 1.10:
            big = sg < 0; f = (lambda t, p: key(t, (0, [-.25, .55, .85 * fr]), (.25, [-.50, .05, .80 * fr]), (.5, [-.75, -.70, .25 * fr]), (.75, [-.25, -1, -.05]), (1, [.95, -.60, -.05]))) if big else (lambda t, p: key(t, (0, [.55, .35, .60 * fr]), (.3, [.90, -.20, .35 * fr]), (.65, [.45, -1, .02]), (1, [-.35, -1, .0]))); L = (.150 if big else .118) + .010 * c[1]
            H.lock(r, n, f, L, lambda t: key(t, (0, .006), (.25, .024 + .008 * hi), (.6, .019), (1, .011))[0], H.u(.019, .029), hold=.85, seg=11, tip=.24, roll=.10, wave=(.0018, 4, c[2]))
        elif low and a < 2.1: H.lock(r, n, lambda t, p: [np.sign(th) * .1, -1, -.45], H.u(.030, .044), lambda t: .0045 + .002 * t, H.u(.016, .024), hold=1.1, seg=5, tip=.45)
        elif a < 2.0: s2 = np.sign(th); f = lambda t, p: key(t, (0, [s2, -.1, .10]), (.4, [s2 * .7, -.9, .0]), (1, [-s2 * .05, -1, -.10])); H.lock(r, n, f, .092 + .02 * hi, lambda t: key(t, (0, .005), (.4, .018 + .009 * hi), (1, .010))[0], H.u(.020, .030), hold=.95, tip=.3)
        else:
            o = norm((r - H.cx) * [1, 0, 1]); f = lambda t, p: key(t, (0, [o[0], -.1, o[2]]), (.45, [o[0] * .35, -1, -.05]), (1, [o[0] * .02, -1, .30])); H.lock(r, n, f, (.088 if pf < .7 else .042) * H.u(.92, 1.1), lambda t: key(t, (0, .004), (.4, .010 + .020 * hi), (1, .006 + .004 * hi))[0], H.u(.020, .030), hold=1.1, tip=.38)
    _part(H, .022, .10, vol=.018)
def dandy(H):
    """丹迪剪：順直瀏海齊眉、微透額頭，兩側服貼漸短"""
    wh = np.array([.010, H.top, H.cx[2] - .035])
    for th, pf, r, n in list(H.roots(RINGS))[::-1]:
        a = abs(th); c = H.clump(th, pf); hi = 1 - pf; out = norm((r - wh) * [1, 0, 1]); s2 = 1 if r[0] > 0 else -1
        if a < .95:
            y1 = H.eye[1] + .011 + .005 * c[0] - .022 * max(0, a - .55); f = lambda t, p: key(t, (0, [out[0] * .7, .12, .95]), (.45, [out[0] * .45 + .10, -.55, .75]), (.8, [out[0] * .15 + .06, -1, .02]), (1, [.10, -1, -.30])); L = max(.055, (r[1] - y1) * 1.12 + max(0, .080 - (r[2] - wh[2])) * .85)
            if pf > .8 and H.u(0, 1) < .25: continue
            H.lock(r, n, f, L, lambda t: key(t, (0, .004), (.35, .013 + .017 * hi), (.75, .013 + .004 * hi), (1, .010))[0], H.u(.013, .021), hold=1.1, seg=10, tip=.30, roll=.08, wave=(.0012, 4, c[2]))
        elif a < 1.95:
            fw = .8 * max(0, 1.4 - a); f = lambda t, p: key(t, (0, [out[0], -.15, .0 + fw]), (.5, [s2 * .22, -1, .02 + fw]), (1, [-s2 * .12, -1, -.05])); L = (.082 + .030 * hi) if pf < .74 else .045
            H.lock(r, n, f, L * H.u(.93, 1.07), lambda t: key(t, (0, .004), (.4, .010 + .014 * hi), (1, .007 + .008 * hi))[0], H.u(.019, .028), hold=1.1, tip=.34, roll=.1)
        else:
            f = lambda t, p: key(t, (0, [out[0], -.2, out[2]]), (.5, [out[0] * .3, -1, -.05]), (1, [out[0] * .02, -1, .30])); H.lock(r, n, f, (.090 if pf < .72 else .044) * H.u(.92, 1.08), lambda t: key(t, (0, .004), (.4, .009 + .020 * hi), (1, .006 + .004 * hi))[0], H.u(.020, .030), hold=1.1, tip=.38, roll=.1)
def perm(H):
    """暈影燙：整頭蓬鬆 S 捲，捲瀏海蓋到眉上，兩側收短"""
    wh = np.array([.008, H.top, H.cx[2] - .03])
    for th, pf, r, n in list(H.roots(RINGS))[::-1]:
        a = abs(th); c = H.clump(th, pf, 11); hi = 1 - pf; out = norm((r - wh) * [1, 0, 1]); q = H.gc[0][int(abs(th) * 7) % 40, int(pf * 13) % 40]; s2 = 1 if q[0] > 0 else -1
        if a < 1.05:
            y1 = H.eye[1] + .026 + .008 * c[0] - .016 * max(0, a - .5); L = max(.075, (r[1] - y1) * 1.30 + max(0, .085 - (r[2] - wh[2])) * .95); f = lambda t, p: key(t, (0, [out[0] * .8, .30, .85]), (.35, [out[0] * .5 + s2 * .5, -.35, .75]), (.65, [-s2 * .65, -1, .20]), (.85, [s2 * .55, -1, .0]), (1, [s2 * 1., -.3, .1]))
            H.lock(r, n, f, L, lambda t: key(t, (0, .006), (.3, .021 + .016 * hi), (.7, .017 + .008 * hi), (1, .013))[0], H.u(.017, .026), hold=.95, seg=14, tip=.30, roll=.35, wave=(.0080, 14, q[1] * 1.6))
        elif pf > .74 and a < 2.2: H.lock(r, n, lambda t, p: [np.sign(th) * .1, -1, -.4], H.u(.032, .046), lambda t: .005 + .003 * t, H.u(.015, .023), hold=1.1, seg=5, tip=.4)
        else:
            f = lambda t, p: key(t, (0, [out[0], .1, out[2]]), (.35, [out[0] * .6 + s2 * .3, -.8, out[2] * .4]), (.7, [out[0] * .1 - s2 * .5, -1, -.05]), (1, [s2 * .7, -.7, .1])); H.lock(r, n, f, (.098 if pf < .72 else .050) * H.u(.92, 1.1), lambda t: key(t, (0, .005), (.35, .014 + .020 * hi), (1, .009 + .008 * hi))[0], H.u(.019, .029), hold=.95, seg=13, tip=.30, roll=.35, wave=(.0095, 14, q[1] * 1.6))
S = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def collar(clear):
    """背後的長髮披在衣領外面，不穿過衣領"""
    import pickle; v = np.vstack([p['v'] for p in pickle.load(open('out/female_body_low.pkl', 'rb'))['low'] if p['name'] not in ('neck', 'necklace', 'skin')]); v = v[v[:, 1] > 1.1]; v = v[(np.abs(v[:, 0]) < .13) & (v[:, 2] < 0)]
    xs, ys = np.linspace(-.12, .12, 17), np.arange(v[:, 1].max() - .34, v[:, 1].max() + .004, .008); Z = np.array([[(lambda q: q.min() if len(q) else np.nan)(v[(np.abs(v[:, 0] - x) < .020) & (np.abs(v[:, 1] - y) < .016), 2]) for x in xs] for y in ys])
    for j in range(len(ys) - 2, -1, -1): Z[j] = np.where(np.isnan(Z[j]), Z[j + 1], Z[j])
    Z = np.where(np.isnan(Z), 0, Z); Z = np.minimum.accumulate(Z[::-1], 0)[::-1]      # 掛在領口上，往下不會又縮回去
    def f(p, t):
        if clear is not None: p = clear(p, t)
        if abs(p[0]) < .115 and p[1] < ys[-1] + .02: z = float(map_coordinates(Z, [[(p[1] - ys[0]) / .008], [(p[0] + .12) / .015]], order=1, mode='nearest')[0]); p = p + np.array([0, 0, min(0, z - .021 - p[2])]) * S(-p[1], -ys[-1] - .02, -ys[-1] + .004)
        return p
    return f
def strand(H, r, n, field, L, w, env, yh, seg=12, gap=.014, tip=.35, start=.45, clear=None, wave=None, roll=.08, col=None, off=0.):
    """先照整體輪廓長，再自然垂下。env(p)：離頭皮的距離只看位置，不看髮束長度，頭頂才會圓順；yh：低於這個高度就離開頭形自由垂墜"""
    p = r + n * .001; P = [r - n * .001]; step = L / seg
    for i in range(seg):
        t = (i + 1) / seg; d = norm(np.asarray(field(t, p), float)); k = float(S(p[1], yh - .02, yh + .02)); g_ = H.grad(p); d = norm(d - g_ * (d @ g_) * .95 * k); p = p + d * step; q = H.sd(p); e = (env(p) + off) * min(1, .45 + (i + 1) * step / .030)
        p = p + H.grad(p) * ((e - q) * .8 * k + (1 - k) * max(0, gap + off - q))
        if clear is not None: p = clear(p, t)
        P.append(p.copy())
    P = np.array(P); q = np.diff(P, axis=0); q /= np.linalg.norm(q, axis=1, keepdims=True) + 1e-9
    if (np.sum(q[1:] * q[:-1], 1) < 0).any(): return None
    for _ in range(3): P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
    T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9; N = np.array([H.grad(q) for q in P])
    for _ in range(3): N[1:-1] = (N[:-2] + 2 * N[1:-1] + N[2:]) / 4
    X = np.cross(T, N); X /= np.linalg.norm(X, axis=1, keepdims=True) + 1e-9; N = np.cross(X, T); t = np.linspace(0, 1, seg + 1)
    if wave is not None: a, b = wave(P); P = P + N * a[:, None] + X * b[:, None]
    rr = H.rng.normal(0, roll); X = X * np.cos(rr) + N * np.sin(rr) * t[:, None]; ww = (w * np.interp(t, [0, .15, .7, 1], [start, 1, .95, tip]) / 2)[:, None]
    G = np.stack([P - X * ww - N * .22 * ww, P - X * ww * .4 + N * .10 * ww, P + X * ww * .4 + N * .10 * ww, P + X * ww - N * .22 * ww], 1); H.cards.append((G, (H.rng.integers(0, 4) if col is None else col) | 128)); return P
def _reach(H, r, y): return max(.05, (r[1] - y) * 1.06 + max(0, .080 - np.hypot(r[0], r[2] - H.cx[2])) * .95)
def _seed(H, x0, n, z0=.082, z1=-.07):
    """分線兩側的髮根"""
    for i in range(n):
        z = z0 + (z1 - z0) * (i + H.u(.1, .9)) / n
        for s in (1, -1): x = x0 + s * H.u(.001, .006); r, m = H.scalp(np.arctan2(x, z), np.arctan2(np.hypot(x, z), .095)); yield s, r, m
def _crown(H, n=16):
    """頭頂後側補一圈髮根，兩側和後面的髮流交界才不會裂開"""
    for s in (1, -1):
        for i in range(n): th = s * (1.25 + 1.7 * (i + H.u(.2, .8)) / n); pf = H.u(.12, .5); r, m = H.scalp(th, float(H.line(th)) * pf); yield s, th, pf, r, m
def curtain(H):
    """中分微捲：分線立體、頭頂圓順，瀏海貼著額角往兩側滑到顴骨，尾端微微外彎；兩側蓋到耳上，後面漸短"""
    x0 = .004; hl = H.eye[1] + .070; env = lambda p: .019 - .004 * S(abs(p[0] - x0), .02, .07) + .005 * S(-p[1], -hl - .02, -hl + .02) - .008 * S(-p[1], -hl + .02, -hl + .10)
    def fr(sg, c, fz): return lambda t, p: norm(np.array([sg * (1.15 * S(p[1], hl - .035, hl + .03) + .20), -.25 - .75 * S(-p[1], -hl - .02, -hl + .03), .50 * fz * S(p[1], hl - .03, hl + .02)])) * (1 - S(t, .72, .95)) + np.array([sg * (.55 + .1 * c[0]), -.8, -.12]) * S(t, .72, .95)
    def one(sg, r, n, c, hi):
        fz = np.clip((r[2] - H.cx[2]) / .085, 0, 1)
        if fz > .25: strand(H, r, n, fr(sg, c, fz), _reach(H, r, H.eye[1] - .034 + .012 * c[1] - .012 * fz), H.u(.020, .029), env, H.eye[1] - .01, seg=16, tip=.38, off=.005 * hi, wave=lambda P: (.0070 * np.sin((P[:, 1] - hl) / .0125 + .45 * c[2]) * S(-P[:, 1], -hl - .01, -hl + .035), .0045 * np.cos((P[:, 1] - hl) / .0125 + .45 * c[2]) * S(-P[:, 1], -hl - .01, -hl + .035)))
        else: strand(H, r, n, lambda t, p: [sg * (.9 * S(p[1], hl - .02, hl + .04) + .05), -1, -.10], _reach(H, r, H.eye[1] + .004 + .008 * c[1]), H.u(.022, .031), env, H.eye[1] - .02, seg=9, tip=.42, off=.005 * hi)
    for th, pf, r, n in list(H.roots(RINGS))[::-1]:
        a = abs(th); c = H.clump(th, pf, 5) * .8; sg = 1 if r[0] > x0 else -1; hi = 1 - pf
        if a < 1.95 and not (pf > .72 and a > 1.15): one(sg, r, n, c, hi)
        elif a < 1.95: H.lock(r, n, lambda t, p: [sg * .1, -1, -.45], H.u(.030, .042), lambda t: .0045 + .003 * t, H.u(.016, .024), hold=1.1, seg=5, tip=.45)
        else:
            o = norm((r - H.cx) * [1, 0, 1]); strand(H, r, n, lambda t, p: [o[0] * .4, -1, o[2] * .3 + .3 * S(t, .5, 1)], (_reach(H, r, H.eye[1] - .035 + .010 * c[1]) if pf < .72 else .045), H.u(.021, .031), lambda p: .008 + .016 * S(p[1], H.eye[1] - .04, H.eye[1] + .05), H.eye[1] - .3, seg=9, tip=.42, off=.003 * hi)
    for sg, th, pf, r, n in _crown(H):
        if abs(th) < 1.95: one(sg, r, n, H.clump(th, pf, 5) * .8, 1.2)
        else: o = norm((r - H.cx) * [1, 0, 1]); strand(H, r, n, lambda t, p: [o[0] * .5, -1, o[2] * .35], _reach(H, r, H.eye[1] + .012), .036, env, H.eye[1] - .3, seg=9, tip=.5)
    for sg, r, n in _seed(H, x0, 18, .090): one(sg, r, n, H.clump(0, H.u(0, 1), 5) * .8, 1)
def hush(H):
    """Hush Cut：圓弧頭頂、上層收在下巴包住臉，下層打薄到鎖骨、髮尾輕輕外翻；透膚瀏海連著臉側長瀏海"""
    x0 = .004; ey = H.eye[1]; cf, cb = shoulders(H, .014, .012); hl = ey + .065; jaw = ey - .098
    env = lambda p: .018 - .004 * S(abs(p[0] - x0), .02, .07) + .005 * S(-p[1], -hl - .02, -hl + .03)
    fall = lambda sg, fz: (lambda p: np.array([sg * (1.0 * S(p[1], hl - .04, hl + .03) + .10 * S(p[1], ey - .06, ey)), -.25 - .75 * S(-p[1], -hl - .025, -hl + .02), .45 * fz * S(p[1], hl - .03, hl + .02)]))
    def side(sg, r, n, c, hi, upper, a):
        fz = np.clip((r[2] - H.cx[2]) / .085, 0, 1); bk = a > 1.9; o = norm((r - H.cx) * [1, 0, 1]); g_ = fall(sg, fz); bl = float(S(a, 1.35, 2.1)); dn = lambda p: np.array([o[0] * (.8 * S(p[1], hl - .02, hl + .05) + .05), -1, o[2] * .8 * S(p[1], hl - .02, hl + .05)]) * bl + g_(p) * (1 - bl)
        if upper: y = jaw + (.014 if bk else 0) + .010 * c[1]; f = lambda t, p: norm(dn(p)) * (1 - S(t, .74, .98)) + np.array([-o[0] * .45, -1, -o[2] * .45]) * S(t, .74, .98)      # 上層髮尾往內收
        else: y = (ey - .150 if bk else ey - .205 if hi < .22 else ey - .150) + .014 * c[1]; f = lambda t, p: norm(dn(p)) * (1 - S(t, .80, 1)) + np.array([o[0] * 1.0, -.75, o[2] * .9 if bk else -.1]) * S(t, .80, 1)   # 下層輕輕外翻
        strand(H, r, n, f, _reach(H, r, y), H.u(.021, .030), env, ey - .05, seg=13, tip=.42, off=.007 * hi if upper else 0, gap=.024 if a > .95 else .016, clear=None if upper else cf if a < 1.35 else cb, roll=.07, wave=lambda P: (.0016 * np.sin(P[:, 1] / .016 + c[2]), 0 * P[:, 1]))
    for th, pf, r, n in list(H.roots(RINGS))[::-1]:
        c = H.clump(th, pf, 5) * .7; a = abs(th); sg = 1 if r[0] > x0 else -1
        if a < .50 and pf > .62: continue
        side(sg, r, n, c, 1 - pf, pf < .50, a)
    for sg, th, pf, r, n in _crown(H): side(sg, r, n, H.clump(th, pf, 5) * .7, 1.15, True, abs(th))
    for sg, r, n in _seed(H, x0, 18): side(sg, r, n, H.clump(0, H.u(0, 1), 5) * .7, 1, True, .5)
    # 臉側長瀏海：從瀏海一路接到下巴，長度漸變，中間不留縫
    for sg in (1, -1):
        for i in range(17):
            u = (i + H.u(.2, .8)) / 17; th = sg * (.40 + .62 * u); r, n = H.scalp(th, float(H.line(th)) * H.u(.62, .97)); y = ey + .012 - .100 * u ** .8 + H.u(-.006, .006); strand(H, r, n, lambda t, p: norm(np.array([sg * (.55 * S(p[1], hl - .04, hl + .02) + .16), -.35 - .65 * S(t, .1, .4), .60 * S(p[1], hl - .035, hl + .01)])) * (1 - S(t, .7, 1)) + np.array([-sg * .22, -1, .02]) * S(t, .7, 1), _reach(H, r, y), H.u(.013, .020), lambda p: .012 + .002 * u, ey - .02, seg=10, tip=.35, roll=.05)
    for i in range(26):   # 透膚瀏海
        u = ((i * .618) % 1) * 2 - 1; th = u * .60; r, n = H.scalp(th, float(H.line(th)) * H.u(.40, .96)); y = ey + .016 - .010 * u * u + H.u(-.005, .004); strand(H, r, n, lambda t, p: [u * .22, -.25 - .75 * S(t, .1, .45), .9 * S(p[1], hl - .04, hl + .01)], _reach(H, r, y) + .012, H.u(.010, .015), lambda p: .012, ey - .02, seg=10, tip=.4, roll=.06, col=H.rng.integers(4, 8))
def boho(H):
    """波希米亞燙：側中分長髮，臉側順著顴骨垂下，耳下開始大 S 捲，越往下越蓬"""
    x0 = -.012; ey = H.eye[1]; cf, cb = shoulders(H, .018, .014); cc = collar(cb); hl = ey + .065; lam = .092
    env = lambda p: .018 - .004 * S(abs(p[0] - x0), .02, .07) + .006 * S(-p[1], -hl - .02, -hl + .03)
    def one(sg, r, n, c, hi, a, ph):
        fz = np.clip((r[2] - H.cx[2]) / .085, 0, 1); bl = float(S(a, 1.35, 2.0)); o = norm((r - H.cx) * [1, 0, 1]); front = fz > .55 and a < .9; fw = a < 1.55
        def f(t, p):
            u = S(p[1], hl - .02, hl + .05); lo_ = S(-p[1], -ey + .05, -ey + .13); q = np.array([o[0] * .8 * u + o[0] * .05, -1, o[2] * .8 * u]) * bl
            if bl < 1: q = q + (1 - bl) * np.array([sg * (1.0 * S(p[1], hl - .035, hl + .03) + .06 + 22 * np.clip(.070 - abs(p[0]), 0, .05) * S(-p[1], -hl - .02, -hl + .01) * S(p[1], ey - .10, ey - .05)), -.25 - .75 * S(-p[1], -hl - .025, -hl + .02), .42 * fz * S(p[1], hl - .03, hl + .02) - .02])
            return q + lo_ * (np.array([0, 0, .42]) if fw else np.array([-.22 * p[0] / .08, 0, -.15]))
        y = (ey - .085 - .06 * H.u(0, 1) if front and hi < .25 else ey - .290 + .022 * c[1])
        amp = 1 - .35 * bl
        def wv(P): g_ = amp * S(-P[:, 1], -ey - .035, -ey + .075); q = 2 * np.pi * (P[:, 1] - ey) / lam + ph; return .0125 * g_ * np.sin(q), .0095 * g_ * np.cos(q)
        strand(H, r, n, f, _reach(H, r, y) * 1.02, H.u(.027, .038), env, ey - .045, seg=24 if y < ey - .2 else 14, tip=.42, off=.006 * hi, clear=cf if fw else cc, roll=.10, wave=wv)
    k = 0
    for th, pf, r, n in list(H.roots(RINGS))[::-1]:
        k += 1
        if pf > .3 and k % 3 == 0 and abs(th) < 2: continue
        a = abs(th); sg = 1 if r[0] > x0 else -1; c = H.clump(th, pf, 4) * .8; one(sg, r, n, c, 1 - pf, a, 1.3 * np.sin(2.5 * th) + (.9 if pf < .5 else 0) * (abs(th) < 2) + .35 * c[2] * (1 if abs(th) < 2 else .3))
    for sg, th, pf, r, n in _crown(H, 9): one(sg, r, n, H.clump(th, pf, 4) * .8, 1.15, abs(th), 1.3 * np.sin(2.5 * th) + .9)
    for sg, r, n in _seed(H, x0, 18, .122): one(sg, r, n, H.clump(0, H.u(0, 1), 4) * .8, 1, .4, sg * .8 + H.u(-.3, .3))
def bob(H):
    """齊下巴短鮑伯，輕瀏海"""
    chin = H.eye[1] - .105
    for th, pf, r, n in list(H.roots(RINGS))[::-1]:
        c = H.clump(th, pf, 6); sg = 1 if r[0] > -.014 else -1; a = abs(th); hi = 1 - pf; fr = np.clip(np.cos(th), 0, 1); o = norm((r - H.cx) * [1, 0, 1])
        if a < .46 and pf > .55: continue
        arc = np.linalg.norm((r - np.array([0, H.top, H.cx[2]]))[[0, 2]]); L = (r[1] - chin) * 1.02 + max(0, .080 - arc) * .95 + .004 * c[1]
        if a < 1.9: f = lambda t, p: key(t, (0, [sg * .9, .05, .22 * fr]), (.22, [sg * .85, -.5, .08 * fr]), (.45, [sg * .22, -1, -.02]), (.75, [-sg * .04, -1, .02]), (1, [-sg * .75, -1, .18]))
        else: f = lambda t, p: key(t, (0, [o[0], .0, o[2]]), (.25, [o[0] * .7, -.8, o[2] * .6]), (.6, [o[0] * .1, -1, .0]), (1, [-o[0] * .6, -1, -o[2] * .7]))
        H.lock(r, n, f, L, lambda t: key(t, (0, .004), (.25, .015 + .012 * hi), (.6, .021 + .004 * hi), (1, .015))[0], H.u(.026, .037), hold=.58, seg=12, tip=.6, roll=.08, wave=(.002, 5, c[2]))
    _bangs(H, 62, .80, .012, (.013, .021), True, .12)
    _part(H, -.010)
STYLES = dict(wolf=wolf, curtain=curtain, swept=swept, comma=comma, dandy=dandy, perm=perm, pony=pony, layered=layered, bob=bob, hush=hush, kitty=kitty, boho=boho)
