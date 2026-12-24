import sys, numpy as np, body, bl, bpy, garment as g, drape, ctypes
from parts import *
A = 2048
def mhpart(sex, name, sel, scale, at, paint, tris, V, V0):
    f = [body.F[i] for i in sel]; t = [body.VT[body.FT[i]] for i in sel]; a = np.concatenate(t); x0, y1 = a[:, 0].min(), a[:, 1].max(); used = np.unique(np.concatenate(f)); m = -np.ones(len(V), int); m[used] = np.arange(len(used))
    uv = [[(at[0] + (u - x0) * scale, at[1] + (y1 - w) * scale) for u, w in q] for q in t]; p = Part(name, V[used], [[int(m[i]) for i in q] for q in f], uv, V0[used], paint, tris); p.orig = used; print(name, len(f), ((a.max(0) - a.min(0)) * scale).round()); return p
def belt(sex, pa, box):
    y0 = g.PP[sex]['waist']; b = max(boundary(pa.f), key=lambda l: pa.v[l][:, 1].mean()); c = pa.v[b].mean(0); th = np.linspace(-np.pi, np.pi, 41); q = pa.v[b]; a = np.arctan2(q[:, 0] - c[0], q[:, 2] - c[2]); o = np.argsort(a); a, q = a[o], q[o]
    ring = np.stack([np.interp(th, a, q[:, k], period=2 * np.pi) for k in range(3)], 1); n = np.stack([np.sin(th), 0 * th, np.cos(th)], 1); h = .034 if sex == 'male' else .026
    G = np.stack([ring + n * o + np.array([0, y, 0]) for o, y in ((-.002, .004), (.008, .003), (.0095, -h * .5), (.008, -h), (-.002, -h - .001))]); v, f, uv = grid(G, box); P = [orient(Part('belt', v, f, uv, np.array([[t, k, 0] for k in range(5) for t in th])))]
    z = ring[20] + n[20] * .0115 + np.array([0, -h * .48, 0]); r = np.eye(3); e = h * .62
    m = (box[0] + 4, box[1] + box[3] + 4, 12, 8); col = 'silver' if sex == 'male' else 'gold'
    for dx, dy, w, hh in ((0, e, .046, .006), (0, -e, .046, .006), (.021, 0, .006, e * 2), (-.021, 0, .006, e * 2), (.002, 0, .004, e * 2)): P.append(cardbox(z + np.array([dx, dy, 0]), r, w, hh, .005, m, 'buckle', col))
    return P
def neckgear(sex, te, sh, V, box):
    J = body.joints(V); nk = J['neck01____head']; bf = [body.F[i] for i in np.where(body.G == 'body')[0]]; vs = np.vstack([V, te.v]); S = Surf(vs, bf + [[i + len(V) for i in q] for q in te.f]); out = []; x, y, w, h = box
    yb = nk[1] - (.315 if sex == 'male' else .285); 
    for s in (1, -1):
        P, N = [], []
        for t in np.linspace(0, 1, 16):
            px = s * (.066 * (1 - t) ** .8 + .006); py = nk[1] + .012 - (nk[1] + .012 - yb) * t; r = S.ray((px, py, .5), (0, 0, -1), .004) or S.near((px, py, nk[2] + .05), .004); P.append(r[0]); N.append([0, 0, 1])
        P = np.array(P); z = P[:, 2].copy()
        for i in range(len(z) - 2, -1, -1): z[i] = max(z[i], z[i + 1] - .035)   # 掛繩拉直，不貼進凹處
        P[:, 2] = np.maximum(z, np.interp(np.arange(16), [0, 5, 15], [z[0], z[5], z[15]])); out.append(strip(P, N, .0115, (x, y, 14, 200), 'lanyard'))
    c = np.array([0, yb - .012, P[-1, 2] + .004]); r = np.eye(3); out.append(cardbox(c + [0, .003, 0], r, .013, .024, .006, (x + 20, y + 180, 12, 20), 'clip', 'tier')); cw, ch = .06, .088
    tilt = body.rot([1, 0, 0], -.05); r = np.stack([tilt @ e for e in np.eye(3)]); cc = c + np.array([0, -.012 - ch / 2, .005]); q = S.ray((0, cc[1] - ch * .4, .5), (0, 0, -1)); cc[2] = max(cc[2], q[0][2] + .010)
    out.append(cardbox(cc, r, cw, ch, .004, (x + 20, y, 116, 170), 'badge')); return out
def tube(P, r, box, name, closed=False, n=6, **k):
    P = np.asarray(P); t = np.gradient(P, axis=0) if not closed else np.roll(P, -1, 0) - np.roll(P, 1, 0); t /= np.linalg.norm(t, axis=1, keepdims=True); a = np.cross(t, [.3, .2, 1.]); a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(t, a); r = np.broadcast_to(r, len(P))
    G = np.stack([P + (a * np.cos(q) + b * np.sin(q)) * r[:, None] for q in np.linspace(0, 2 * np.pi, n + 1)], 1); G = np.vstack([G, G[:1]]) if closed else G; v, f, uv = grid(G, box); return orient(Part(name, v, f, uv, None, **k))
def extras(sex, V, box):
    J = body.joints(V); out = []; x, y, w, h = box; bv = np.unique(np.concatenate([body.F[i] for i in np.where(body.G == 'body')[0]]))
    # 手錶（左手）
    wr, el = J['wrist.L____head'], J['lowerarm01.L____head']; d = (wr - el) / np.linalg.norm(wr - el); c = wr - d * .012; q = V[bv]; q = q[np.abs((q - c) @ d) < .012]; q = q[np.linalg.norm(q - c, axis=1) < .06]; o = np.cross(d, [0, 0, 1.]); o /= np.linalg.norm(o); fz = np.cross(o, d); o = o if o[0] > 0 else -o
    cc = q.mean(0); a = np.arctan2((q - cc) @ fz, (q - cc) @ o); rr = np.linalg.norm((q - cc) - np.outer((q - cc) @ d, d), axis=1); th = np.linspace(-np.pi, np.pi, 21); ord = np.argsort(a); rad = np.interp(th, a[ord], rr[ord], period=2 * np.pi); rad = np.convolve(np.r_[rad[-4:-1], rad, rad[1:4]], np.ones(5) / 5, 'same')[3:-3] + .0035
    bw = .010 if sex == 'male' else .006; G = np.stack([cc + np.outer(rad + e, [0, 0, 0]) + (o * np.cos(th)[:, None] + fz * np.sin(th)[:, None]) * (rad + e)[:, None] + d * z for z, e in ((-bw, -.001), (-bw, .0012), (bw, .0012), (bw, -.001))]); v, f, uv = grid(G, (x, y, 60, 12)); out.append(orient(Part('strapw', v, f, uv, None, 'strapw' if sex == 'male' else 'gold')))
    dirr = o * .8 + fz * .6; dirr /= np.linalg.norm(dirr); face = cc + dirr * (np.interp(np.arctan2(.6, .8), th, rad) + .003); R = np.stack([np.cross(d, dirr), -d, dirr]); R[0] = np.cross(R[1], R[2])
    out.append(cardbox(face, R, .032 if sex == 'male' else .021, .038 if sex == 'male' else .021, .008, (x, y + 16, 40, 48), 'watch'))
    # 耳環
    for s, side in ((1, 'l'), (-1, 'r')):
        e = V[bv]; e = e[(e[:, 0] * s > .06) & (e[:, 1] > J['head____head'][1] - .02)]; m = e[e[:, 0].__mul__(s) > np.quantile(e[:, 0] * s, .8)]; m = m[np.abs(m[:, 2] - np.median(m[:, 2])) < .03]; lo = m[m[:, 1].argmin()]
        r = .0085 if sex == 'male' else .012; th = np.linspace(0, 2 * np.pi, 15)[:-1]; out.append(tube(lo + np.array([s * .002, -r * .7, 0]) + np.stack([0 * th + s * .001, np.cos(th) * r, np.sin(th) * r], 1), .0013, (x + 64, y, 10, 10), 'earring', True, 5, paint='silver' if sex == 'male' else 'gold'))
    # 項鍊
    nk = J['neck01____head']; bf = [body.F[i] for i in np.where(body.G == 'body')[0]]; S = Surf(V, bf); P = []
    for a in np.linspace(-1.15, 1.15, 25):
        drop = .012 if sex == 'male' else .045; yy = nk[1] + .028 - drop * np.cos(a * 1.2) - .01; r = S.ray(np.array([np.sin(a), 0, np.cos(a)]) * .4 + [0, yy, nk[2]], [-np.sin(a), 0, -np.cos(a)], .0016); P.append(r[0] if r else P[-1] + [.004, 0, 0])
    out.append(tube(P, .0014, (x + 64, y + 12, 10, 10), 'necklace', False, 5, paint='gold')); return out
def eyes(V, box):
    out = []
    for k, s in enumerate('lr'):
        sel = np.where(body.G == f'helper-{s}-eye')[0]; f = [body.F[i] for i in sel]; u = np.unique(np.concatenate(f)); m = -np.ones(len(V), int); m[u] = np.arange(len(u)); v = V[u]; c = (v.max(0) + v.min(0)) / 2; r = np.abs(v - c).max(); q = (v - c) / r; q /= np.linalg.norm(q, axis=1, keepdims=True); v = c + q * r * .985
        x, y, w, h = box; ang = np.arccos(np.clip(q[:, 2], -1, 1)) / np.pi; ph = np.arctan2(q[:, 1], q[:, 0]); rr = ang * w * .87;  U = np.stack([x + w / 2 + np.cos(ph) * np.minimum(rr, w * .48), y + h / 2 - np.sin(ph) * np.minimum(rr, w * .48)], 1); f = [t for t in f if q[[m[i] for i in t]][:, 2].min() > .0]; p = orient(Part('eye', v, [[int(m[i]) for i in t] for t in f], [[tuple(U[m[i]]) for i in t] for t in f], q)); out.append(p)
        for z in ('1', '2'):
            sel = np.where(body.G == f'helper-{s}-eyelashes-{z}')[0]; f = [body.F[i] for i in sel]; u = np.unique(np.concatenate(f)); m = -np.ones(len(V), int); m[u] = np.arange(len(u)); t = body.VT[np.concatenate([body.FT[i] for i in sel])]; lo, hi = t.min(0), t.max(0)
            out.append(Part('lash', V[u], [[int(m[i]) for i in q] for q in f], [[tuple(np.array([x + w + 6, y + (0 if z == '2' else 34)]) + (body.VT[j] - lo) / (hi - lo) * [100, 30]) for j in body.FT[i]] for i in sel], None))
    return out
def hair(sex, V, box, seed=3):
    """頭髮片：從髮根沿流向長出的弧形髮束，帶透明髮絲貼圖"""
    rng = np.random.default_rng(seed); S0, dim, org, h = drape.body_sdf(V, .004, .09); sg = S0.reshape(dim[2], dim[1], dim[0])
    from scipy.ndimage import map_coordinates
    sd = lambda p: float(map_coordinates(sg, ((np.asarray(p) - org) / h)[::-1][:, None], order=1, mode='nearest')[0])
    def grad(p): e = .004; q = np.array([sd(p + np.eye(3)[k] * e) - sd(p - np.eye(3)[k] * e) for k in range(3)]); return q / (np.linalg.norm(q) + 1e-9)
    J = body.joints(V); hv = np.unique(np.concatenate([body.F[i] for i in np.where(body.G == 'body')[0]])); hv = V[hv]; top = hv[:, 1].max(); H = hv[hv[:, 1] > top - .24]; cx = np.array([0, top - .095, (H[H[:, 1] > top - .11][:, 2].max() + H[H[:, 1] > top - .11][:, 2].min()) / 2]); eyeY = J['l-eye____head'][1] if 'l-eye____head' in J else J['eye.L____head'][1]
    f = [body.F[i] for i in np.where(body.G == 'body')[0]]; S = Surf(V, f); cards = []
    def scalp(th, ph): d = np.array([np.sin(th) * np.sin(ph), np.cos(ph), np.cos(th) * np.sin(ph)]); r = S.ray(cx + d * .4, -d); return r[0], r[1]
    def line(th):   # 髮際線：各方位最低的極角
        a = abs((th + np.pi) % (2 * np.pi) - np.pi); return np.interp(a, [0, .5, .95, 1.25, 1.55, 1.8, 2.3, np.pi], [.86, .90, .98, 1.32, 1.28, 1.55, 2.02, 2.12]) + (.0 if sex == 'male' else .02)
    whorl = np.array([.02, top, cx[2] - .045])
    def grow(root, n, length, w, layer, flow, lift, grav, curl, seg=7, tip=.25, k=0):
        p = root.copy(); P = [p - n * .001]; d = flow / np.linalg.norm(flow); step = length / seg; tw = rng.normal(0, curl)
        for i in range(seg):
            t = (i + 1) / seg; gr = grad(p); d = d + np.array([0, -1, 0]) * grav * t + gr * lift * (1 - t) ** 2 + np.cross(gr, d) * tw * .25; d /= np.linalg.norm(d); p = p + d * step; mn = layer * min(1, .35 + 1.4 * t); s = sd(p)
            if s < mn: p = p + grad(p) * (mn - s); d = p - P[-1]; d /= np.linalg.norm(d)
            P.append(p.copy())
        P = np.array(P); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); N = np.array([grad(q) for q in P]); X = np.cross(T, N); X /= np.linalg.norm(X, axis=1, keepdims=True) + 1e-9; N = np.cross(X, T); t = np.linspace(0, 1, seg + 1); ww = w * np.interp(t, [0, .25, .7, 1], [.75, 1, .85, tip]) / 2
        r = rng.normal(0, .25); X2 = X * np.cos(r) + N * np.sin(r) * t[:, None]; G = np.stack([P - X2 * ww[:, None] - N * .18 * ww[:, None], P + N * .14 * ww[:, None], P + X2 * ww[:, None] - N * .18 * ww[:, None]], 1)
        x, y, bw, bh = box; c = rng.integers(0, 6) if k == 0 else 6 + rng.integers(0, 2); sl = bw / 8; v, ff, uv = grid(G, (x + c * sl + 1, y, sl - 2, bh)); cards.append((v, ff, uv))
    U = lambda a, b: rng.uniform(a, b)
    if sex == 'male':
        N = 0
        for ring, (cnt, pf) in enumerate(((9, .12), (15, .3), (20, .48), (24, .66), (26, .84), (26, .97))):
            for i in range(cnt):
                th = (i + U(-.4, .4)) / cnt * 2 * np.pi; ph = line(th) * min(.985, pf + U(-.05, .05)); r, n = scalp(th, ph); a = abs((th + np.pi) % (2 * np.pi) - np.pi); fl = r - whorl; fl -= n * (fl @ n); fl /= np.linalg.norm(fl) + 1e-6
                if a < 1.1: fl = fl + np.array([U(-.35, .35) + .35 * np.sign(r[0] + .012) * (a > .25), -.5 * (pf > .5), .30]); L = U(.10, .13) if pf < .7 else U(.085, .125)
                elif a < 2.0: L = U(.06, .085) if pf < .8 else U(.038, .055); fl = fl + np.array([0, -.3, -.35])
                else: L = U(.07, .1) if pf < .7 else U(.05, .08)
                grow(r, n, L, U(.024, .036), .006 + .011 * (1 - pf) + U(0, .006), fl + n * .06, U(.0, .08), U(.3, .55), .28, tip=.2)
        for i in range(9):   # 頂部翹起的散髮
            th = U(0, 2 * np.pi); r, n = scalp(th, U(.1, .6)); fl = r - whorl + np.array([U(-.03, .03), 0, U(-.03, .03)]); fl -= n * (fl @ n); grow(r, n, U(.05, .075), U(.008, .014), .02, fl / np.linalg.norm(fl) + n * U(.1, .4), .1, .35, .5, tip=.1, k=1)
    else:
        tie = np.array([0, top - .175, H[:, 2].min() - .012]); 
        for ring, (cnt, pf) in enumerate(((10, .15), (16, .36), (22, .58), (28, .8), (32, .97))):
            for i in range(cnt):
                th = (i + U(-.3, .3)) / cnt * 2 * np.pi; ph = line(th) * min(.985, pf + U(-.03, .03)); r, n = scalp(th, ph); L = np.linalg.norm(tie - r) * 1.12 + .015; p = r.copy(); P = [r - n * .001]; seg = 8; lay = .006 + .008 * (1 - pf) + U(0, .003); part = np.array([(1 if r[0] > .015 else -1) * .55 * max(0, np.cos(th)) * (1 if pf > .3 else .4), 0, 0]); d = None
                for q in range(seg):
                    t = (q + 1) / seg; to = tie - p; to /= np.linalg.norm(to) + 1e-6; dd = to * (.5 + t) + part * (1 - t) + np.array([0, .10 * (1 - t), 0]); gr = grad(p); dd -= gr * (dd @ gr) * (1 if t < .9 else .3); dd /= np.linalg.norm(dd); p = p + dd * L / seg * min(1, np.linalg.norm(tie - p) / (L / seg) * .6 + .1); s = sd(p); p = p + grad(p) * max(0, lay - s); P.append(p.copy())
                P = np.array(P); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9; Nn = np.array([grad(q) for q in P]); X = np.cross(T, Nn); X /= np.linalg.norm(X, axis=1, keepdims=True) + 1e-9; w = U(.026, .036) * np.interp(np.linspace(0, 1, seg + 1), [0, .3, .8, 1], [.9, 1, .7, .4]) / 2; G = np.stack([P - X * w[:, None], P + Nn * .16 * w[:, None], P + X * w[:, None]], 1); x, y, bw, bh = box; c = rng.integers(0, 6); sl = bw / 8; cards.append(grid(G, (x + c * sl + 1, y, sl - 2, bh * .8)))
        for i in range(34):   # 馬尾
            a = U(0, 2 * np.pi); rr = np.sqrt(U(0, 1)); L = U(.24, .32); seg = 9; t = np.linspace(0, 1, seg + 1); off = np.array([np.sin(a), 0, np.cos(a)]) * rr; w0 = np.interp(t, [0, .12, .45, .8, 1], [.010, .020, .030, .024, .008]); P = tie + np.stack([off[0] * w0 * 1.25 + .006 * np.sin(t * 3 + a), .012 * np.sin(np.pi * np.minimum(1, t * 4)) - L * np.maximum(0, t - .06), -.030 * np.sin(np.minimum(1, t * 3.2) * np.pi / 2) - .018 + off[2] * w0], 1)
            for q in range(len(P)):
                s = sd(P[q]); 
                if s < .035 and q > 2: P[q, 2] -= .035 - s
            T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); Nn = np.tile(off + np.array([0, 0, -.4]), (len(P), 1)); Nn -= T * np.sum(Nn * T, 1)[:, None]; Nn /= np.linalg.norm(Nn, axis=1, keepdims=True); X = np.cross(T, Nn); w = U(.022, .032) * np.interp(t, [0, .2, .75, 1], [.55, 1, .9, .25]) / 2; G = np.stack([P - X * w[:, None], P + Nn * .2 * w[:, None], P + X * w[:, None]], 1); x, y, bw, bh = box; c = rng.integers(0, 6); sl = bw / 8; cards.append(grid(G, (x + c * sl + 1, y, sl - 2, bh)))
        for s in (1, -1):   # 兩側八字瀏海
            for i in range(7): r, n = scalp(s * U(.05, .5), line(.3) * U(.9, .985)); grow(r, n, U(.12, .175), U(.008, .016), .008 + U(0, .006), np.array([s * .55, -.8, .02]), .0, .5, .12, seg=9, tip=.15, k=i % 2)
    v = np.vstack([c[0] for c in cards]); f, uv, o = [], [], 0
    for c in cards: f += [[i + o for i in q] for q in c[1]]; uv += c[2]; o += len(c[0])
    p = Part('hair', v, f, uv); p.cards = len(cards)
    # 頭皮髮色的高度界線留給貼圖
    p.scalp = (cx, line); out = [p]
    na, nb = 40, 14; G = []; per = []
    for j in range(nb):
        row = []
        for i in range(na + 1):
            th = i / na * 2 * np.pi - np.pi; ph = max(.02, line(th) * j / (nb - 1) * .99); r, n = scalp(th, ph); row.append(r + n * (.0065 * np.interp(j, [0, nb - 4, nb - 1], [1, 1, .05]))); per.append([th, j / (nb - 1), 0])
        G.append(row)
    v2, f2, uv2 = grid(np.array(G), (4, 1700, 300, 90)); out.append(orient(Part('cap', v2, f2, uv2, per)))
    if sex == 'female': 
        th = np.linspace(0, 2 * np.pi, 15)[:-1]; out.append(tube(tie + np.stack([np.cos(th) * .016, np.sin(th) * .0165, -.022 + 0 * th], 1), .0052, (box[0] + box[2] + 4, box[1], 8, 8), 'tie', True, 6, paint='gold'))
    return out
def assemble(sex):
    V, V0 = body.person(sex, 1), body.person(sex, 0); B = [i for i in np.where(body.G == 'body')[0]]; J = body.joints(V0); hd, nkf, hn, fa = [], [], [], []; bot = J['neck01____head'][1] - (.13 if sex == 'male' else .27)
    AC = g.SP[sex]['cut'] - .16
    for i in B:
        t = body.VT[body.FT[i]].mean(0); c = V0[body.F[i]].mean(0)
        if t[0] > .63 and t[1] > .14 and abs(c[0]) < .15: hd.append(i)
        elif t[0] < .16 and .54 < t[1] < .64: hd.append(i)
        elif c[1] > bot and abs(c[0]) < .13 and (c[2] > .045 or (c[1] > J['neck01____head'][1] - .02 and abs(c[0]) < .10)) and .1 < t[0] < .66 and t[1] > .7: nkf.append(i)
        elif t[1] < .22 and .355 < t[0] < .765: hn.append(i)
        elif g.ARMW[body.F[i]].mean() > .5 and abs(c[0]) > (abs(J['upperarm01.L____head'][0] * (1 - AC) + J['lowerarm01.L____head'][0] * AC)): fa.append(i)
    ears = [i for i in hd if body.VT[body.FT[i]].mean(0)[0] < .2]; hd = [i for i in hd if i not in set(ears)]
    fl = [i for i in fa if V0[body.F[i]].mean(0)[0] > 0]; fr = [i for i in fa if V0[body.F[i]].mean(0)[0] < 0]
    # 袖子裡的手臂縮一點，走動時才不會穿出布面
    VB = V.copy(); bn = g.normals(V, [body.F[i] for i in B]); a0, b0 = J['upperarm01.L____head'], J['lowerarm01.L____head']; q = V0 * [1, 1, 1]; q = np.stack([np.abs(V0[:, 0]), V0[:, 1], V0[:, 2]], 1); al = ((q - a0) @ (b0 - a0)) / np.sum((b0 - a0) ** 2); V = V - bn * (.011 * SM(-al, -g.SP[sex]['cut'] + .02, -g.SP[sex]['cut'] + .10) * (g.ARMW > .5))[:, None]
    P = [mhpart(sex, 'face', hd, 1595, (4, 4), 'skin', 3000, V, V0), mhpart(sex, 'ears', ears, 1000, (4, 1210), 'skin', 500, V, V0), mhpart(sex, 'neck', nkf, 620, (165, 1200), 'skin', 420, V, V0), mhpart(sex, 'hands', hn, 760, (4, 1370), 'skin', 1500, V, V0), mhpart(sex, 'armL', fl, 700, (330, 1370), 'skin', 160, V, V0), mhpart(sex, 'armR', fr, 700, (330, 1450), 'skin', 160, V, V0)]
    V = VB
    sh = garment(sex, 'shirt', (600, 4, 1010, 1010), 3600); pa = garment(sex, 'pants', (600, 1024, 1010, 1010), 2800); te = garment(sex, 'tee', (330, 1560, 260, 440), 300)
    # 內搭只留前襟看得到的部分
    keep = [k for k, q in enumerate(te.f) if abs(te.v[q].mean(0)[0]) < (.078 if sex == 'male' else .056) and te.v[q].mean(0)[2] > 0]; te.f = [te.f[k] for k in keep]; te.uv = [te.uv[k] for k in keep]
    top = {'male': 1.36, 'female': 1.27}[sex]; cx, cy, r = (.150, top + .043, .034) if sex == 'male' else (.098, top + .012, .028); ty = top - .017 if sex == 'male' else top - .040; w2, h2 = (.034, .0095) if sex == 'male' else (.029, .0082)
    P += [onshirt(sh, cx - r, cx + r, cy - r, cy + r, (6, 1800, 160, 160), 'crest', .0016), onshirt(sh, cx - w2, cx + w2, ty - h2, ty + h2, (6, 1972, 230, 64), 'tag', .0065)]
    P += [sh, pa, te, collar(sex, sh, (1624, 4, 70, 760))]
    for s, x in (('L', 1700), ('R', 1700)): P += shoe(sex, s, (1700, 4, 340, 300))
    for s in 'LR': P += cargo(sex, s, pa, (1700, 320, 200, 300))
    P += belt(sex, pa, (1700, 640, 330, 40)) + neckgear(sex, te, sh, V, (1700, 720, 0, 0)) + extras(sex, V, (1860, 720, 0, 0)) + eyes(V, (1860, 800, 72, 72)) + hair(sex, V, (1624, 1024, 416, 1000)); return P, V, V0
COL = dict(crest=(.1, .1, .1), tag=(.75, .5, .15), skin=(.7, .47, .36), shirt=(.05, .05, .06), pants=(.045, .045, .055), tee=(.85, .84, .82), collar=(.08, .08, .09), sole=(.85, .84, .8), upper=(.7, .7, .68), shoecollar=(.05, .05, .06), lace=(.9, .9, .9), pocket=(.1, .1, .12), flap=(.05, .05, .06), strap=(.03, .03, .03), silver=(.6, .6, .62), gold=(.75, .5, .15), belt=(.03, .03, .03), lanyard=(.03, .03, .03), tier=(.75, .5, .15), badge=(.05, .05, .05), strapw=(.02, .02, .02), watch=(.02, .02, .02), eye=(.9, .9, .9), lash=(.02, .02, .02), hair=(.02, .015, .012), cap=(.02, .015, .012))
if __name__ == '__main__':
    from PIL import Image
    for sex in sys.argv[1:]:
        P, V, V0 = assemble(sex); bl.reset(); print(sex, [(p.name, len(p.f)) for p in P if len(p.f) > 100])
        for p in P: o = bl.mesh(p.name, p.v, p.f); bl.color(o, COL[p.paint], .4 if p.paint in ('gold', 'silver', 'eye') else .75)
        a = Image.new('RGB', (2100, 1700)); H = V[:, 1].max()
        for i, y in enumerate((0, 50, 180)): bl.studio((0, 0, .92), 6, 19, y, (700, 1000), 'out/x.png', samples=16); a.paste(Image.open('out/x.png').convert('RGB'), (i * 700, 0))
        for i, (t, y, d, fv) in enumerate((((0, 0, H - .2), 20, 2.5, 13), ((0, 0, H - .16), 150, 2.5, 9), ((0, 0, .12), 60, 2.5, 10))): bl.studio(t, d, fv, y, (700, 700), 'out/x.png', samples=24); a.paste(Image.open('out/x.png').convert('RGB'), (i * 700, 1000))
        a.save(f'out/asm_{sex}.png')
