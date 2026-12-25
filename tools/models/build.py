import sys, numpy as np, body, bl, bpy, garment as g, drape, ctypes
from parts import *
A = 2048
def mhpart(sex, name, sel, scale, at, paint, tris, V, V0):
    f = [body.F[i] for i in sel]; t = [body.VT[body.FT[i]] for i in sel]; a = np.concatenate(t); x0, y1 = a[:, 0].min(), a[:, 1].max(); used = np.unique(np.concatenate(f)); m = -np.ones(len(V), int); m[used] = np.arange(len(used))
    if name == 'face':
        wx = lambda u: np.interp(u, [.60, .80, .835, 1.], [0, .040, .064, .229]); wy = lambda w: np.interp(w, [.12, .30, .345, .625, .67, .86], [0, .065, .098, .378, .411, .476])
        t = [np.stack([wx(q[:, 0]), wy(q[:, 1])], 1) for q in t]; a = np.concatenate(t); x0, y1 = a[:, 0].min(), a[:, 1].max(); scale = min(588 / (a[:, 0].max() - x0), 1190 / (y1 - a[:, 1].min()))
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
        x, y, w, h = box; ang = np.arccos(np.clip(q[:, 2], -1, 1)) / np.pi; ph = np.arctan2(q[:, 1], q[:, 0]); rr = ang * w * .87;  U = np.stack([x + w / 2 + np.cos(ph) * np.minimum(rr, w * .48), y + h / 2 - np.sin(ph) * np.minimum(rr, w * .48)], 1); f = [t for t in f if q[[m[i] for i in t]][:, 2].min() > .0]; p = orient(Part('eye', v, [[int(m[i]) for i in t] for t in f], [[tuple(U[m[i]]) for i in t] for t in f], q)); p.center = c; out.append(p)
        for z in ('1', '2'):
            sel = np.where(body.G == f'helper-{s}-eyelashes-{z}')[0]; f = [body.F[i] for i in sel]; u = np.unique(np.concatenate(f)); m = -np.ones(len(V), int); m[u] = np.arange(len(u)); t = body.VT[np.concatenate([body.FT[i] for i in sel])]; lo, hi = t.min(0), t.max(0)
            out.append(Part('lash', V[u], [[int(m[i]) for i in q] for q in f], [[tuple(np.array([x + w + 6, y + (0 if z == '2' else 34)]) + (body.VT[j] - lo) / (hi - lo) * [100, 30]) for j in body.FT[i]] for i in sel], None))
    return out
def head(sex): 
    import hairstyles
    return hairstyles.Head(body.pose(body.reference(sex), body.arms(body.reference(sex), 1, sex)), 7, sex == 'female')
def closelips(p):
    """嘴巴閉合：上下唇內緣對接到同一條線，唇縫就不會透光。p.seam 留給畫唇線用"""
    ls = [l for l in boundary(p.f) if p.v[l][:, 2].min() > p.v[:, 2].max() - .06 and len(l) > 30 and np.abs(p.v[l][:, 0].mean()) < .004]; l = np.array(max(ls, key=len)); q = p.v[l]; r = p.rest[l]; print('lips', len(ls), len(l), q.min(0).round(4), q.max(0).round(4))
    a, b = sorted((q[:, 0].argmin(), q[:, 0].argmax())); c1 = np.arange(a, b + 1); c2 = np.r_[np.arange(b, len(l)), np.arange(0, a + 1)]; new = q.copy()
    for A_, B_ in ((c1, c2), (c2, c1)):
        o = np.argsort(q[B_, 0]); s = q[B_][o]; m = np.stack([np.interp(q[A_, 0], s[:, 0], s[:, k]) for k in (1, 2)], 1); new[A_, 1:] = (q[A_, 1:] + m) / 2
    p.v[l] = new; d = np.zeros_like(p.v); d[l] = new - q; nb = {}
    for f in p.f:
        for i, j in zip(f, f[1:] + f[:1]): nb.setdefault(i, set()).add(j); nb.setdefault(j, set()).add(i)
    fixed = set(l.tolist()); ring = fixed
    for w in (.55, .2):   # 外圈跟著靠攏一點，唇形才圓順
        nx = {j for i in ring for j in nb[i]} - fixed
        for i in nx: d[i] = np.mean([d[j] for j in nb[i] if j in ring], 0) * w; p.v[i] += d[i]
        ring = nx; fixed = fixed | nx
    p.seam = r
def assemble(sex):
    V, V0 = body.person(sex, 1), body.person(sex, 0); B = [i for i in np.where(body.G == 'body')[0]]; J = body.joints(V0); hd, nkf, hn, fa = [], [], [], []; bot = J['neck01____head'][1] - (.13 if sex == 'male' else .27)
    AC = g.SP[sex]['cut'] - .16
    for i in B:
        t = body.VT[body.FT[i]].mean(0); c = V0[body.F[i]].mean(0)
        if t[0] > .63 and t[1] > .14 and abs(c[0]) < .15 and c[1] > 1.3: hd.append(i)
        elif t[0] < .16 and .54 < t[1] < .64: hd.append(i)
        elif c[1] > bot and abs(c[0]) < .13 and (c[2] > .045 or (c[1] > J['neck01____head'][1] - .02 and abs(c[0]) < .10)) and .1 < t[0] < .66 and t[1] > .7: nkf.append(i)
        elif t[1] < .22 and .355 < t[0] < .765: hn.append(i)
        elif g.ARMW[body.F[i]].mean() > .5 and abs(c[0]) > (abs(J['upperarm01.L____head'][0] * (1 - AC) + J['lowerarm01.L____head'][0] * AC)): fa.append(i)
    ears = [i for i in hd if body.VT[body.FT[i]].mean(0)[0] < .2]; hd = [i for i in hd if i not in set(ears)]
    fl = [i for i in fa if V0[body.F[i]].mean(0)[0] > 0]; fr = [i for i in fa if V0[body.F[i]].mean(0)[0] < 0]
    # 袖子裡的手臂縮一點，走動時才不會穿出布面
    VB = V.copy(); bn = g.normals(V, [body.F[i] for i in B]); a0, b0 = J['upperarm01.L____head'], J['lowerarm01.L____head']; q = V0 * [1, 1, 1]; q = np.stack([np.abs(V0[:, 0]), V0[:, 1], V0[:, 2]], 1); al = ((q - a0) @ (b0 - a0)) / np.sum((b0 - a0) ** 2); V = V - bn * (.011 * SM(-al, -g.SP[sex]['cut'] + .02, -g.SP[sex]['cut'] + .10) * (g.ARMW > .5))[:, None]
    P = [mhpart(sex, 'face', hd, 1595, (4, 4), 'skin', 4000, V, V0), mhpart(sex, 'ears', ears, 1000, (4, 1210), 'skin', 500, V, V0), mhpart(sex, 'neck', nkf, 620, (165, 1200), 'skin', 420, V, V0), mhpart(sex, 'hands', hn, 760, (4, 1370), 'skin', 1500, V, V0), mhpart(sex, 'armL', fl, 700, (330, 1370), 'skin', 160, V, V0), mhpart(sex, 'armR', fr, 700, (330, 1450), 'skin', 160, V, V0)]
    closelips(P[0])
    V = VB
    sh = garment(sex, 'shirt', (600, 4, 1010, 1010), 3600); pa = garment(sex, 'pants', (600, 1024, 1010, 1010), 2800); te = garment(sex, 'tee', (330, 1560, 260, 440), 300)
    # 內搭只留前襟看得到的部分
    keep = [k for k, q in enumerate(te.f) if abs(te.v[q].mean(0)[0]) < (.078 if sex == 'male' else .056) and te.v[q].mean(0)[2] > 0]; te.f = [te.f[k] for k in keep]; te.uv = [te.uv[k] for k in keep]
    top = {'male': 1.36, 'female': 1.27}[sex]; cx, cy, r = (.150, top + .043, .034) if sex == 'male' else (.098, top + .012, .028); ty = top - .017 if sex == 'male' else top - .040; w2, h2 = (.034, .0095) if sex == 'male' else (.029, .0082)
    P += [onshirt(sh, cx - r, cx + r, cy - r, cy + r, (6, 1800, 160, 160), 'crest', .0016), onshirt(sh, cx - w2, cx + w2, ty - h2, ty + h2, (6, 1972, 230, 64), 'tag', .0065)]
    P += [sh, pa, te, collar(sex, sh, (1624, 4, 70, 760))]
    for s, x in (('L', 1700), ('R', 1700)): P += shoe(sex, s, (1700, 4, 340, 300))
    for s in 'LR': P += cargo(sex, s, pa, (1700, 320, 200, 300))
    P += belt(sex, pa, (1700, 640, 330, 40)) + neckgear(sex, te, sh, V, (1700, 720, 0, 0)) + extras(sex, V, (1860, 720, 0, 0)) + eyes(V, (1860, 800, 72, 72)); return P, V, V0
COL = dict(mouth=(.2, .05, .05), crest=(.1, .1, .1), tag=(.75, .5, .15), skin=(.7, .47, .36), shirt=(.05, .05, .06), pants=(.045, .045, .055), tee=(.85, .84, .82), collar=(.08, .08, .09), sole=(.85, .84, .8), upper=(.7, .7, .68), shoecollar=(.05, .05, .06), lace=(.9, .9, .9), pocket=(.1, .1, .12), flap=(.05, .05, .06), strap=(.03, .03, .03), silver=(.6, .6, .62), gold=(.75, .5, .15), belt=(.03, .03, .03), lanyard=(.03, .03, .03), tier=(.75, .5, .15), badge=(.05, .05, .05), strapw=(.02, .02, .02), watch=(.02, .02, .02), eye=(.9, .9, .9), lash=(.02, .02, .02), hair=(.02, .015, .012), cap=(.02, .015, .012))
if __name__ == '__main__':
    from PIL import Image
    for sex in sys.argv[1:]:
        P, V, V0 = assemble(sex); bl.reset(); print(sex, [(p.name, len(p.f)) for p in P if len(p.f) > 100])
        for p in P: o = bl.mesh(p.name, p.v, p.f); bl.color(o, COL[p.paint], .4 if p.paint in ('gold', 'silver', 'eye') else .75)
        a = Image.new('RGB', (2100, 1700)); H = V[:, 1].max()
        for i, y in enumerate((0, 50, 180)): bl.studio((0, 0, .92), 6, 19, y, (700, 1000), 'out/x.png', samples=16); a.paste(Image.open('out/x.png').convert('RGB'), (i * 700, 0))
        for i, (t, y, d, fv) in enumerate((((0, 0, H - .2), 20, 2.5, 13), ((0, 0, H - .16), 150, 2.5, 9), ((0, 0, .12), 60, 2.5, 10))): bl.studio(t, d, fv, y, (700, 700), 'out/x.png', samples=24); a.paste(Image.open('out/x.png').convert('RGB'), (i * 700, 1000))
        a.save(f'out/asm_{sex}.png')
