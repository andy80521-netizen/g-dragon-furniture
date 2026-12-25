import sys, pickle, ctypes, numpy as np, body, bl, bpy, garment as g, drape
from build import assemble, Part
from parts import Surf
from scipy import ndimage as ni
from PIL import Image, ImageDraw, ImageFont
R = ctypes.CDLL('./rast.so'); fp = lambda a: a.ctypes.data_as(ctypes.c_void_p); A = 2048
SM = g.smooth
def tri(p): return np.array([(q[0], q[i], q[i + 1]) for q in p.f for i in range(1, len(q) - 1)]), np.array([(q[0], q[i], q[i + 1]) for q in p.uv for i in range(1, len(q) - 1)], np.float32)
def raster(uv, attr, idn, k):
    out = np.zeros((A, A, k), np.float32); m = np.zeros((A, A), np.uint8); R.rast(len(uv), fp(uv.astype(np.float32).copy(order='C')), fp(attr.astype(np.float32).copy(order='C')), k, A, A, fp(out), fp(m), idn); return out, m > 0
def noise(p, f, seed=0, oct=3):
    """3D 值噪聲"""
    r = np.random.default_rng(seed); T = r.random((32, 32, 32)).astype(np.float32); s = 0; a = 1; tot = 0
    for o in range(oct): s = s + a * ni.map_coordinates(T, ((p * f * 2 ** o) % 32).reshape(-1, 3).T, order=1, mode='grid-wrap').reshape(p.shape[:-1]); tot += a; a *= .5
    return s / tot
def band(x, c, w, s=.0006): return SM(x, c - w / 2 - s, c - w / 2 + s) * SM(-x, -c - w / 2 - s, -c - w / 2 + s)
def rgb(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
CL, CL2, WH, GO, GD, BK = rgb('#26262b'), rgb('#303036'), rgb('#eceae4'), rgb('#cf9f3c'), rgb('#8d6420'), rgb('#131316')
from scipy.spatial import cKDTree
def edist(pts, X): return cKDTree(np.array(pts)).query(X, workers=-1)[0]
class Tex:
    """正在畫的一塊：c 顏色、h 高度（公尺）、r 粗糙度、m 金屬、t 染色種類、a 透明"""
    def __init__(s, n, c): s.c = np.tile(np.asarray(c, np.float32), (n, 1)); s.h = np.zeros(n, np.float32); s.r = np.full(n, .82, np.float32); s.m = np.zeros(n, np.float32); s.a = np.ones(n, np.float32)
    def mix(s, w, c): s.c += (np.asarray(c, np.float32) - s.c) * w[:, None]
    def metal(s, w, c=GO, r=.35): s.mix(w, c); s.r += (r - s.r) * w; s.m += (.75 - s.m) * w
def daisy_img(n, petals, stem, petal, line, core, lw, two=True, S=3):
    """RGBA 雛菊；回傳 (n,n,4) float 與高度"""
    N = n * S; im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(im); R0 = N * (.32 if stem else .47); cx, cy = N * .5, N * (.36 if stem else .5); L = max(1, int(lw * S))
    if stem:
        def bez(p, k=40): p = np.array(p, float); t = np.linspace(0, 1, k)[:, None]; return [tuple(q) for q in ((1 - t) ** 2 * p[0] + 2 * t * (1 - t) * p[1] + t * t * p[2])]
        X = lambda a, b: (cx + a * R0, cy + b * R0); d.line(bez([X(.05, .8), X(.08, 1.35), X(-.3, 1.95)]), fill=line, width=int(L * 1.3), joint='curve')
        for a, b, c1, c2 in (((-.13, 1.62), (-.85, 1.18), (-.45, 1.10), (-.55, 1.62)), ((-.03, 1.45), (.78, 1.12), (.35, 1.0), (.45, 1.52))):
            pl = bez([X(*a), X(*c1), X(*b)]) + bez([X(*b), X(*c2), X(*a)]); d.polygon(pl, fill=petal); d.line(pl + pl[:1], fill=line, width=L, joint='curve'); d.line([X(*a), X(a[0] * .35 + b[0] * .65, a[1] * .35 + b[1] * .65)], fill=line, width=max(1, L // 2))
    rng = np.random.default_rng(5)
    for half in ((.5, 0) if two else (0,)):
        for i in range(petals):
            a = (i + half) / petals * 2 * np.pi + rng.normal(0, .02); l = R0 * (.93 if half else 1) * rng.uniform(.95, 1.02); w = R0 * np.pi / petals * 1.08; t = np.linspace(0, 1, 26); prof = w * np.sin(np.pi * np.clip(t, 0, 1) ** 1.5) ** .62; u = np.array([np.sin(a), -np.cos(a)]); v = np.array([np.cos(a), np.sin(a)]); c = np.array([cx, cy]); r0 = R0 * .2
            pl = [tuple(c + u * (r0 + (l - r0) * k) + v * q) for k, q in zip(t, prof)] + [tuple(c + u * (r0 + (l - r0) * k) - v * q) for k, q in zip(t[::-1], prof[::-1])]; d.polygon(pl, fill=petal); d.line(pl + pl[:1], fill=line, width=L, joint='curve')
            if n > 120: d.line([tuple(c + u * R0 * .3), tuple(c + u * l * .72)], fill=line, width=max(1, L // 3))
    r = R0 * .29; d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=core)
    if n > 60:
        for i in range(1, 160): a = i * 2.39996; q = np.sqrt(i / 160) * r * .95; e = r * .05; dk = tuple(int(x * .62) for x in core[:3]) + (255,); d.ellipse([cx + np.cos(a) * q - e, cy + np.sin(a) * q - e, cx + np.cos(a) * q + e, cy + np.sin(a) * q + e], fill=dk)
    return np.asarray(im.resize((n, n), Image.LANCZOS), np.float32) / 255
def I(c): return tuple(int(x * 255) for x in c) + (255,)
D_BACK = daisy_img(700, 13, True, I(BK), I(GO), I(GO), 7); D_CH = daisy_img(220, 13, False, I(BK), I(GO), I(GO), 4); D_W = daisy_img(120, 12, False, (245, 243, 238, 255), (190, 188, 182, 255), I(GO), 1.2, False); D_SH = daisy_img(120, 12, False, (20, 20, 24, 255), (20, 20, 24, 255), I(GO), 1, False)
def stamp(T, img, u, v, gold=True, bump=.0006):
    """u,v∈[0,1] 貼圖；金線有刺繡厚度"""
    n = img.shape[0]; ok = (u > 0) & (u < 1) & (v > 0) & (v < 1); s = np.zeros((len(u), 4), np.float32)
    for k in range(4): s[ok, k] = ni.map_coordinates(img[..., k], [v[ok] * (n - 1), u[ok] * (n - 1)], order=1)
    a = s[:, 3]; T.mix(a, 0); T.c += s[:, :3] * a[:, None] / np.maximum(a, 1e-6)[:, None] * a[:, None] ; go = a * SM(s[:, 0] - s[:, 2], .15, .35); T.h += bump * (a * .5 + go)
    if gold: T.r += (.45 - T.r) * go; T.m += (.35 - T.m) * go
def fabric(T, p, sc=1.): 
    w = np.sin((p[:, 0] + p[:, 1] + p[:, 2] * .7) * 3400) * .5; T.h += .00004 * w * sc; n = noise(p, 60, 1); T.c *= (1 + .10 * (n - .5))[:, None]
def seam(T, d, w=.0016, depth=.0012): e = np.exp(-(d / w) ** 2); T.h -= depth * e; T.c *= (1 - .45 * e)[:, None]
def stitch(T, d, along, col=.35):
    s = np.exp(-(d / .0009) ** 2) * (np.sin(along * 1500) > -.25); T.mix(s * col, rgb('#6b6b74')); T.h -= .0005 * np.exp(-(d / .0016) ** 2)
def paint(p, sex, V0, X, pos):
    """X: 每個像素的 rest 座標（或零件自己的參數）"""
    x, y, z = X.T; n = p.paint; J = body.joints(V0); S = g.SP[sex]; male = sex == 'male'; N = len(X)
    if n == 'shirt':
        T = Tex(N, CL); fabric(T, X); hem = S['hem']; al = np.zeros(N); L = 1
        a, b = J['upperarm01.L____head'], J['lowerarm01.L____head']; ln = np.linalg.norm(b - a); q = np.stack([np.abs(x), y, z], 1); al = ((q - a) @ (b - a)) / ln; dc = S['cut'] * ln - al; ax = (b - a) / ln; rad = (q - a) - np.outer(al, ax); rad /= np.linalg.norm(rad, axis=1, keepdims=True) + 1e-9
        up = np.array([ax[1] * -1, ax[0], 0]); up /= np.linalg.norm(up); arm = p.aw > .5; dc = np.where(arm, edist(p.edge['cuff'], X), 1); hd = np.where(arm, 1, np.where(y < hem + .12, edist(p.edge['hem'], X), 1)); hd = np.where(y - hem > .05, y - hem, np.minimum(hd, 1)); th = np.arctan2(x, z)
        back = SM(-z, .0, .012); front = 1 - back; tor = ~arm
        top = {'male': 1.36, 'female': 1.27}[sex]
        # 袖口：白色內層、金釦袖襻
        if male:
            wb = SM(-dc, -.0165, -.0155) * arm; T.mix(wb, WH); seam(T, np.where(arm, dc - .0165, 1), .0022, .0022); stitch(T, np.where(arm, dc - .030, 1), th * .1 + y)
            ang = np.arctan2(rad @ np.cross(ax, up), rad @ up); aw = ang * .075; tab = SM(-np.abs(aw), -.0115, -.0105) * SM(-dc, -.056, -.055) * arm * (dc > -.01); T.mix(tab, CL2); T.h += .0014 * tab; bt = np.hypot(aw, dc - .043); T.metal(SM(-bt, -.0078, -.0070) * arm); T.h += .002 * SM(-bt, -.008, -.005) * arm; T.c *= (1 - .5 * np.exp(-((bt - .0084) / .0009) ** 2) * arm)[:, None]
            # 腋下白色側片與背後白色下擺
            sd = SM(np.abs(th), 1.36, 1.375) * SM(-np.abs(th), -1.78, -1.765) * SM(-y, -1.25, -1.245) * tor; T.mix(sd, WH); [seam(T, np.where(tor & (y < 1.25), (np.abs(th) - q0) * .19, 1)) for q0 in (1.368, 1.772)]
            bw = back * (1 - sd) * SM(-hd, -.0725, -.0715) * tor; T.mix(bw, WH); gl = band(hd, .0725, .0028) * back * (1 - sd) * tor; T.metal(gl, r=.4); T.h += .0008 * gl; T.metal(band(hd, .058, .0009, .0004) * back * (1 - sd) * tor * .7)
            fw = front * (1 - sd) * SM(-hd, -.0125, -.0118) * tor; T.mix(fw, WH); seam(T, np.where(tor & (z > 0), hd - .0125, 1), .0022, .0022); stitch(T, np.where(tor & (z > 0), hd - .026, 1), x)
            # 胸前口袋
            for s in (1, -1):
                u = (x * s - .148) * 1.06; v = y - top; f = (z > .02) * tor * 1.; w2, h2 = .056, .128; dx = np.abs(u) - w2; dy = np.maximum(v, -v - h2); de = np.maximum(dx, dy); inn = (de < 0) * f; T.h += .0011 * SM(-de, 0, .0014) * f; e = np.exp(-(de / .0011) ** 2) * f; T.c *= (1 - .5 * e)[:, None]; stitch(T, np.where(f > 0, de + .0045, 1), u + v)
                dy = np.maximum(v - .004, -v - .036); de = np.maximum(np.abs(u) - w2 - .003, dy); T.h += .0018 * SM(-de, 0, .0014) * f; e = np.exp(-(de / .0012) ** 2) * f; T.c *= (1 - .55 * e)[:, None]; T.mix((de < 0) * f * .35, CL2); stitch(T, np.where(f > 0, de + .005, 1), u + v)
        else:
            gl = band(dc, .0135, .003) * arm; T.metal(gl, r=.4); T.h += .0007 * gl; T.mix(SM(-dc, -.0115, -.0108) * arm, WH); seam(T, np.where(arm, dc - .0165, 1)); 
            T.mix(SM(-hd, -.0165, -.0158) * tor, WH); gl = band(hd, .0185, .003) * tor; T.metal(gl, r=.4); T.h += .0007 * gl; seam(T, np.where(tor, hd - .0215, 1))
            for s in (1, -1): seam(T, np.where(tor & (z > .02), x * s - .105 - .02 * np.sin((y - hem) * 9), 1), .0012, .0009)   # 公主線
            seam(T, np.where(tor & (z < 0) & (y > 0), y - 1.345, 1), .0012, .0009)
        ed = (x * np.sign(x) - (S['g1'] - (S['g1'] - S['g0']) / (J['neck01____head'][1] - hem) * (y - hem))); f = (z > .03) & tor & (y < top + .06)
        stitch(T, np.where(f, ed - .021, 1), y)
        if not male: gl = band(ed, .004, .003) * f; T.metal(gl, r=.4); T.h += .0007 * gl
        for yy in np.arange(hem + .05, top - .03, .078): d = np.hypot(np.where(f & (x > 0), ed - .0115, 1), y - yy); w = SM(-d, -.0062, -.0056); T.mix(w, rgb('#0c0c0e') if male else GO); T.h += .0012 * SM(-d, -.0064, -.0045); T.r += (.35 - T.r) * w; T.m += (0 if male else .7) * w; T.c *= (1 - .5 * np.exp(-((d - .0025) / .0007) ** 2))[:, None]
        seam(T, (p.aw - .5) * .06, .0016, .0011)    # 袖山縫線
        # 背後大雛菊
        f = (z < 0) & tor; s = .40 if male else .27; cy = 1.215 if male else 1.21; stamp(T, D_BACK, np.where(f, .5 - x / s, -1), .5 - (y - cy) / s)
        return T
    if n == 'mouth': T = Tex(N, rgb('#4a1d1b')); return T
    if n == 'crest': T = Tex(N, CL); fabric(T, pos); stamp(T, D_CH, x * .98 + .01, y * .98 + .01, bump=.0005); return T
    if n == 'tag': T = Tex(N, rgb('#d6a748')); T.r[:] = .3; T.m[:] = .7; return T
    if n == 'pants':
        T = Tex(N, CL * .95); fabric(T, X); W0 = g.PP[sex]['waist']; h, k = J['upperleg01.L____head'], J['lowerleg01.L____head']; an = J['foot.L____head']; yy = np.clip(y, an[1], h[1]); cx = np.interp(yy, [an[1], k[1], h[1]], [an[0], k[0], h[0]]); cz = np.interp(yy, [an[1], k[1], h[1]], [an[2], k[2], h[2]]); ph = np.arctan2(z - cz, np.abs(x) - cx); r = np.hypot(z - cz, np.abs(x) - cx)
        lo = y < W0 - .04; st = band(ph * r, -.020, .0125, .0005) * lo * (np.abs(x) > cx); T.mix(st, WH); [seam(T, np.where(lo & (np.abs(x) > cx), ph * r + .020 + e, 1), .0011, .0009) for e in (.0072, -.0072)]
        seam(T, np.where((np.abs(x) < .06) & (y > h[1] - .12), x, 1), .0013, .001); f = (z > .02) & (x > 0) & (x < .06); stitch(T, np.where(f & (y > W0 - .17), x - .03 * SM(y, W0 - .17, W0 - .13), 1), y)
        for s in (1, -1): d = (x * s - .075) * .55 + (y - (W0 - .035)) * .9 + .02; w = (z > 0) & (x * s > .07) & (y < W0 - .03) & (y > W0 - .17); seam(T, np.where(w, (x * s - .098) - (W0 - .035 - y) * .38, 1), .0014, .0014); stitch(T, np.where(w, (x * s - .091) - (W0 - .035 - y) * .38, 1), y)
        an0 = g.PP[sex]['ankle']
        if male: rb = SM(-y, -an0 - .034, -an0 - .030); T.h += .0008 * np.sin(ph * 90) * rb; seam(T, y - an0 - .034, .002, .002)
        else:
            for s in (0,): c = np.exp(-(((np.abs(ph - np.pi / 2)) * r) / .0014) ** 2) * (y < h[1] - .08); T.h += .0012 * c; T.c *= (1 + .25 * c)[:, None]
            stitch(T, y - an0 - .03, x + z); T.metal(band(y, an0 + .006, .003), r=.4)
        return T
    if n == 'tee': T = Tex(N, WH); T.h += .00005 * np.sin(x * 5000); T.h += .0012 * (noise(X * [1, 2.2, 1], 11, 4) - .5); T.c *= (1 + .06 * (noise(X, 30, 2) - .5))[:, None]; ed = J['neck01____head'][1] - (.022 if male else .05); return T
    if n == 'collar':
        w = .062 if male else .05; T = Tex(N, CL2 * .95); fabric(T, X * 1.); stitch(T, y - w + .006, x); T.c *= (1 - .3 * SM(y, w - .0015, w))[:, None]; 
        if not male: b = SM(y, w - .0035, w - .0030); T.metal(b, r=.4); T.h += .0008 * b
        return T
    if n == 'skin': return skin(p, sex, V0, X, J)
    if n == 'cap':
        T = Tex(N, np.array([.44, .44, .44])); T.c *= (.62 + .76 * noise(np.stack([x * 14, y * 1.2, 0 * x], 1), 3.1, 7))[:, None]; T.r[:] = .55; T.a = SM(-y, -1.0, -.86) * 1.; T.a = np.where(y > .92, (noise(np.stack([x * 22, 0 * y, 0 * x], 1), 3, 3) > (y - .90) * 8) * 1., 1.); return T
    if n in ('silver', 'gold', 'tier', 'earring', 'necklace'):
        T = Tex(N, {'silver': rgb('#b9bcc2'), 'gold': GO, 'tier': np.array([.92, .92, .92])}.get(n, GO)); T.m[:] = .8; T.r[:] = .3; return T
    if n in ('strap', 'strapw', 'shoecollar', 'tie'): T = Tex(N, BK * 1.2); T.r[:] = .7; return T
    if n == 'lace': T = Tex(N, WH); return T
    if n == 'lanyard': T = Tex(N, np.array([.62, .62, .62])); T.c *= (1 - .35 * SM(np.abs(y - .00575), .0043, .0048))[:, None]; T.h += .0002 * np.sin(x * 2500); return T
    if n == 'belt': T = Tex(N, BK); T.r[:] = .5; T.h += .0005 * noise(pos, 200, 3); T.c *= (1 + .3 * band(y, 1.25, .08, .03) + .3 * band(y, 2.9, .08, .03))[:, None]; return T
    if n == 'sole':
        T = Tex(N, rgb('#e9e6de')); u = np.abs(x); d = y; T.c *= (1 - .35 * np.exp(-((d - .93) / .03) ** 2))[:, None]; T.h += .0012 * np.sin(u * 160) * (d < .28); w = band(d, .47, .05, .012) * (u > .02); T.mix(w, BK); bl_ = SM(-u, -.13, -.128) * (d > .5) + SM(u, .9, .902) * (d > .5) * .0; T.mix(np.clip(bl_, 0, 1), rgb('#1a1a1e')); T.c *= (1 - .12 * noise(np.stack([u * 3, d, 0 * u], 1), 6, 2))[:, None]; T.r[:] = .6; return T
    if n == 'upper':
        T = Tex(N, rgb('#ebe9e3')); u, a, s = x, y, z; c = np.abs(a - .5); out = np.where(s > 0, a < .5, a > .5); H = noise(np.stack([u, a, 0 * u], 1), 5, 3)
        mesh_ = .5 + .5 * np.sin(u * 420) * np.sin(a * 330); T.h += .0005 * mesh_ * (u > .3) * (u < .85); T.c *= (1 - .10 * (1 - mesh_) * (u > .3) * (u < .85))[:, None]
        def pan(d, col, r=.55): w = SM(-d, -.004, .004); T.mix(w, col); T.r += (r - T.r) * w; T.h += .0014 * w; T.c *= (1 - .45 * np.exp(-(d / .007) ** 2))[:, None]
        pan(.885 + .5 * (c - .1) * (c > .1) - u - .05 * (c < .12), BK); pan(np.where(u > .6, .395 - c - .10 * (u - .75), 1), BK); pan(u - .17 - .22 * (.5 - c) + .0, BK); pan(np.maximum(np.maximum(.38 - u, u - .72), c - .135 + .1 * (u - .4)), BK); pan(np.maximum(np.abs(u - .44 - .55 * (.5 - c)) - .018, .16 - c), BK)
        w = SM(-np.maximum(np.maximum(.07 - u, u - .41), c - .235 + .3 * np.maximum(0, .17 - u)), -.004, .004); T.mix(w, rgb('#0b0b0d')); T.r += (.95 - T.r) * w; tg = SM(-np.maximum(np.maximum(.41 - u, u - .69), c - .05), -.004, .004); T.mix(tg, rgb('#dedbd3'))
        cu, ca, r = .285, .16, .052; ua = np.where(a < .5, a, 1 - a); f = out; stamp(T, D_SH, np.where(f, (u - cu) / (2 * r) + .5, -1), .5 - (ua - ca) / (2 * r * 1.35), bump=.0008); return T
    if n == 'pocket':
        T = Tex(N, CL2 * .95); j, i, s = x, y, z; fabric(T, np.stack([j * .16, i * .2, 0 * j], 1)); w = SM(j, .875, .885) if male else 0 * j; T.mix(w, WH); e = np.minimum(np.minimum(j, 1 - j) * .158, np.minimum(i, 1 - i) * .2); stitch(T, e - .024, i + j); seam(T, (j - .88) * .158 if male else np.ones(N)); 
        if male: stitch(T, np.where(j < .88, (j - .5) * .158, 1), i); T.h += .001 * band(j, .5, .012, .01)
        if p.side > 0: r = .021 if male else .024; stamp(T, D_W, ((j - (.70 if male else .5)) * (-1)) * (.158 if male else .112) / (2 * r) * (-1 if True else 1) + .5, ((i - (.80 if male else .55)) * (.2 if male else .155)) / (2 * r) + .5, gold=False)
        return T
    if n == 'flap': T = Tex(N, CL); fabric(T, np.stack([x * .16, y * .06, 0 * x], 1)); e = np.minimum(np.minimum(x, 1 - x) * .165, (1 - y) * .056); stitch(T, e - .024, x + y); return T
    if n == 'eye':
        T = Tex(N, rgb('#e9e4e0')); q = X / np.linalg.norm(X, axis=1, keepdims=True); an = np.degrees(np.arccos(np.clip(q[:, 2], -1, 1))); ph = np.arctan2(q[:, 1], q[:, 0]); T.c *= (1 - .25 * SM(an, 30, 60))[:, None]; T.mix(.25 * SM(an, 30, 60), rgb('#c98f86')); IR = body.VARIANT[sex]['iris']; S_ = 1.12 if male else 1.22; an = an / S_; ir = SM(-an, -26.5, -24.5); f = noise(np.stack([np.cos(ph) * 4, np.sin(ph) * 4, an * .02], 1), 3, 5); T.mix(ir, rgb(IR)); T.c *= (1 + ir * ((f - .5) * 1.4 + .5 * SM(-an, -17, -10) + .35 * SM(-q[:, 1], .05, .3)))[:, None]; T.c *= (1 - .75 * ir * SM(an, 20.5, 25.5))[:, None]; T.mix(SM(-an, -10.5, -9.5), rgb('#070606'))
        d = np.hypot(q[:, 0] + .13, q[:, 1] - .17); T.mix(SM(-d, -.080, -.062), [1, 1, 1]); d = np.hypot(q[:, 0] - .12, q[:, 1] + .13); T.mix(.35 * SM(-d, -.045, -.02), [1, 1, 1]); T.c *= (1 - .38 * SM(q[:, 1], .16, .45))[:, None]; T.r[:] = .12; return T
    if n == 'badge':
        T = Tex(N, np.array([.93, .93, .93])); return T   # 正面圖案另外畫
    if n == 'watch': T = Tex(N, rgb('#0a0a0c')); T.r[:] = .2; return T
    raise KeyError(n)
_SV = None
def seamv():
    global _SV
    if _SV is None: r = body.reference('male'); _SV = np.where(body._seam(r) < 1e-9)[0]
    return _SV
def skin(p, sex, V0, X, J):
    N = len(X); x, y, z = X.T; male = sex == 'male'; base = rgb('#d9a283') if male else rgb('#e2ad90'); T = Tex(N, base); n1 = noise(X, 45, 1); n2 = noise(X, 260, 2); T.c *= (1 + .07 * (n1 - .5) + .06 * (n2 - .5))[:, None]; T.h += .00012 * noise(X, 700, 6, 2); T.r[:] = .55
    red = rgb('#c4604e')
    if p.name in ('face', 'ears', 'neck'):
        e = J['eye.L____head']; ex, ey, ez = e; ax = np.abs(x)
        if p.name == 'ears': T.mix(np.full(N, .13), red); return T
        # 五官位置：用 MakeHuman 嘴唇變形的影響範圍當作嘴唇遮罩
        def field(names): d = sum(np.linalg.norm(body.target('mouth/' + q), axis=1) for q in names); d /= d.max(); return d
        if p.name == 'face':
            K = body.VARIANT[sex]; sm = cKDTree(np.vstack([p.seam * (1 - t) + np.roll(p.seam, -1, 0) * t for t in np.linspace(0, 1, 12, endpoint=False)])).query(X)[0]; hw_ = np.abs(p.seam[:, 0]).max(); lip = LIP(p, X, sm, hw_); mouth = LIPC; tip = V0[p.orig][V0[p.orig][:, 2].argmax()]; ly = mouth[1]; bl_ = K.get('blush', .16)
            # 膚色層次：T 字亮、臉側與下頷暗一點，臉才有立體感
            sd_ = cKDTree(V0[seamv()]).query(X)[0]; kk = SM(-sd_, -.03, -.002); T.mix(.05 * kk, red); side = (1 - kk) * SM(ax, .045, .078) * (z < .10) * (y < ey + .02); T.mix(.10 * side, rgb('#a8664c')); T.mix(.10 * np.exp(-(x / .009) ** 2) * (y > tip[1] - .004) * (y < ey + .03) * (z > .05), rgb('#fff0e2')); T.mix(.12 * np.exp(-((ax - .012) / .004) ** 2) * (y > tip[1] + .006) * (y < ey + .008) * (z > .05), rgb('#a8664c')); T.mix(.08 * np.exp(-np.hypot((ax - .034) / .016, (y - ey + .022) / .008) ** 2) * (z > .04), rgb('#fff0e2'))
            d = np.hypot((ax - .047) / .024, (y - tip[1] - .008) / .017); T.mix(bl_ * np.exp(-d ** 2) * (z > .03), rgb('#d9705f')); d = np.linalg.norm((X - tip) / [.012, .010, .02], axis=1); T.mix(.12 * np.exp(-d ** 2), red)
            # 嘴唇：中間深、往外柔和，下唇有光澤
            lc = rgb(K['lip'][0]); T.mix(K['lip'][1] * lip, lc); T.mix(.35 * lip * np.exp(-(sm / .003) ** 2), lc * .62); T.r += (.30 - T.r) * lip; gl = lip * np.exp(-((y - ly + .0062) / .0022) ** 2) * np.exp(-(x / .009) ** 2); T.mix(.10 * gl, rgb('#ffe3dc')); T.h += .0002 * lip * np.sin(x * 5200 + 6 * n1)
            ln = np.exp(-(sm / .0011) ** 2) * SM(-ax, -hw_ - .002, -hw_ + .003); T.mix(.80 * ln, rgb('#5a2622'))
            if male: bd = SM(-y, -tip[1] + .010, -tip[1] + .045) * (z > .0) * (1 - lip); T.mix(.05 * bd * (.6 + .8 * n2), rgb('#5a5560'))
            # 眼影、眼線：離眼球表面越近越深
            C = body.V[0] * 0; R0 = np.array([ex, ey, ez]); q = np.stack([ax, y, z], 1) - R0; de = np.linalg.norm(q, axis=1); rim = np.abs(de - p.eyeR); up = SM(q[:, 1], -.004, .002); fr = (q[:, 2] > .004) * (np.abs(q[:, 0]) < .022) * (np.abs(q[:, 1]) < .016)
            sh = np.exp(-np.hypot(q[:, 0] / .021, (q[:, 1] - .004) / .010) ** 2.4) * (z > .04); T.mix((.16 if male else .26) * sh, rgb('#8d5644') if male else rgb('#a55a4c'))
            T.mix(((.62 if male else .92) * up + (.16 if male else .26) * (1 - up)) * np.exp(-(rim / (.0014 if male else .0019)) ** 2) * fr, rgb('#20130e'))
            fold = np.exp(-((q[:, 1] - .0118 + .55 * .010 * (q[:, 0] / .02) ** 2) / .0010) ** 2) * SM(-np.abs(q[:, 0]), -.0185, -.012) * (z > .05); T.mix(.48 * fold, rgb('#74402f')); T.h -= .0006 * fold
            T.mix(.12 * np.exp(-((q[:, 1] + .0125) / .0022) ** 2) * SM(-np.abs(q[:, 0]), -.014, -.008) * (z > .05), rgb('#fff0e2'))   # 臥蠶
            # 眉毛：每根毛順著眉形，頭淡尾尖
            hw0, tilt, hgt = K['brow']; t = (ax - (ex - .0165)) / .0455; tc = np.clip(t, 0, 1); mid = ey + hgt + .0026 * np.sin(tc * 2.5) + tilt * .02 * (tc - .4) - .0100 * np.clip(tc - .66, 0, 1); hw = hw0 * np.interp(t, [0, .10, .45, .75, 1], [.62, .95, 1, .72, .10]); d = (y - mid) / hw
            ang = ax * np.interp(tc, [0, .25, 1], [.35, 1.1, 1.5]) - (y - mid) * np.interp(tc, [0, .25, 1], [1.3, .75, .45]) * np.sign(.35 - d * .3); st = noise(np.stack([ang * 9, (ax + y) * .4, 0 * x], 1), 330, 9, 2); w = SM(-np.abs(d), -1.02, -.45) * SM(t, -.03, .20) * SM(-t, -1.0, -.90) * (z > .02); T.mix(np.clip(w * (.42 + 1.7 * (st - .32)), 0, .90 if male else .84), rgb('#2a1b14') if male else rgb('#33211a'))
            # 髮際：頭皮漸層髮絲
            th = np.arctan2(x - p.cx[0], z - p.cx[2]); r = np.linalg.norm(X - p.cx, axis=1); ph = np.arccos(np.clip((y - p.cx[1]) / r, -1, 1)); q2 = ph - p.line(th); st = noise(np.stack([th * 34, ph * 2, 0 * x], 1), 5, 11, 2); w = SM(-q2, -.05, .07); T.mix(np.clip(w * 1.5 + (st - .5) * 1.3 * (w > .01) * (w < .95), 0, 1) * (.32 + .62 * SM(-q2, .04, .14)), rgb('#33261e'))
            if male: sb = SM(-np.abs(ax - .073), -.008, -.004) * (y > tip[1] + .012) * (y < ey + .03) * (z > -.012) * (z < .022); T.mix(sb * .40 * (st > .35), rgb('#2a1e17'))
        elif p.name == 'neck' : T.mix(.05 * np.ones(N), red)
    else:
        T.mix(.10 + .22 * SM(n1, .5, .8), red)
        if p.name == 'hands': T.c *= .98
    return T
LIPC = None
def LIP(p, X, sm, hw):
    """嘴唇：以唇縫為準往上下長出唇形，上唇有唇峰，下唇圓弧"""
    global LIPC
    V = p.rest; t = lambda n: np.linalg.norm(body.target('mouth/' + n), axis=1)[p.orig]; up, lo = t('mouth-upperlip-volume-incr'), t('mouth-lowerlip-volume-incr'); S_ = p.seam; o = np.argsort(np.abs(S_[:, 0])); sy = np.interp(np.abs(X[:, 0]), np.abs(S_[o, 0]), np.convolve(np.r_[[S_[o, 1][0]] * 2, S_[o, 1], [S_[o, 1][-1]] * 2], np.ones(5) / 5, 'valid')); y0 = S_[:, 1].mean(); LIPC = np.array([0, y0, 0])
    hl = .60 * (y0 - V[lo > lo.max() * .3][:, 1].min()); hu = .78 * (V[up > up.max() * .3][:, 1].max() - y0); u = np.abs(X[:, 0]) / (hw * .985); c = np.sqrt(np.clip(1 - u ** 2, 0, 1)); d = X[:, 1] - sy; print('lip', hl.round(4), hu.round(4), round(hw, 4))
    top = hu * c ** 1.1 * (1 - .20 * np.exp(-(u / .13) ** 2) + .06 * np.exp(-((u - .28) / .14) ** 2)); bot = hl * c ** 1.0; e = .0011; w = np.where(d > 0, SM(-d, -top - e, -top + e), SM(d, -bot - e, -bot + e)); return w * SM(-u, -1.03, -.93) * (X[:, 2] > .04)
def hair_tex(box):
    """八條髮絲：0-3 濃密、4-5 半透、6-7 細絲。根部密、尾端分岔變細"""
    x, y, w, h = [int(q) for q in box]; img = np.zeros((h, w, 4), np.float32); W_ = np.zeros((h, w, 1), np.float32); rng = np.random.default_rng(2); sl = w / 8; yy = np.arange(h) / h
    for c in range(8):
        n = (230, 230, 230, 230, 120, 120, 34, 34)[c]; tufts = rng.uniform(.12, .88, 5 if c < 4 else 4); base = (.43 + .11 * np.sin(yy * 3.4 + c * .2)) * np.interp(yy, [.6, 1], [1, .88])     # 光澤帶
        for s in range(n):
            u0 = rng.uniform(.05, .95) if c < 6 else rng.normal(.5, .16); u0 = np.clip(u0, .05, .95); tf = tufts[np.abs(tufts - u0).argmin()]; L = rng.uniform(.72, 1.) if rng.random() < .6 else rng.uniform(.45, .8); t = np.linspace(0, L, max(8, int(h * L))); k = np.clip((t - .45) / .55, 0, 1) ** 1.3 * rng.uniform(.4, .95); uu = u0 + (tf - u0) * k + .008 * np.sin(t * rng.uniform(4, 9) + rng.uniform(0, 6)); wd = rng.uniform(.8, 1.7) * np.interp(t / L, [0, .75, 1], [1, 1, .75]); lum = rng.normal(0, .10); sh = np.clip(base[:len(t)] + lum, .16, .92) * np.interp(t, [0, .12], [.82, 1]); px = (c + uu) * sl; row = np.arange(len(t))
            for dx in range(-2, 3): col = np.clip(np.floor(px) + dx, int(c * sl) + 1, int((c + 1) * sl) - 2).astype(int); cov = np.clip(wd * .5 + .5 - np.abs(col + .5 - px), 0, 1); a = cov[:, None]; img[row, col, :3] = img[row, col, :3] * (1 - a) + sh[:, None] * a; W_[row, col] = W_[row, col] * (1 - a) + a; img[row, col, 3] = np.maximum(img[row, col, 3], cov)
        if c < 4: lo, hi = int(c * sl) + 3, int((c + 1) * sl) - 3; img[:int(h * .5), lo:hi, 3] = np.maximum(img[:int(h * .5), lo:hi, 3], np.interp(yy[:int(h * .5)], [0, .3, .46], [1, 1, .0])[:, None])
    img[..., :3] /= np.maximum(W_, 1e-3); img[..., :3] *= W_ > .004   # 去掉混到底色的黑邊，髮尾才不會變黑
    return x, y, img
def ao(P, pick, n=20, dist=.16):
    from mathutils import Vector
    v, f, o = [], [], 0
    for p in P:
        if p.name in ('lanyard', 'necklace', 'clip', 'earring', 'badge', 'hair', 'lash'): continue
        v.append(p.v); f += [[i + o for i in q] for q in p.f]; o += len(p.v)
    v = np.vstack(v); S = Surf(v, f); r = np.random.default_rng(0); d = r.normal(size=(n, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True); 
    for p in P:
        if not pick(p): p.ao = np.ones(len(p.v)); continue
        if p.name in ('hair', 'cap', 'eye', 'lash') : p.ao = np.ones(len(p.v)); continue
        nn = p.n; out = np.zeros(len(p.v)); T = S.t
        for i, (q, m) in enumerate(zip(p.v, nn)):
            o_ = Vector(q + m * .0025); h = 0
            for k in d:
                e = k + m * 1.05; e = e / (e @ e) ** .5; t = T.ray_cast(o_, Vector(e), dist)[3]
                if t is not None: h += 1 - t / dist
            out[i] = 1 - h / n
        p.ao = np.maximum(out, .72) if p.name in ('hands', 'armL', 'armR') else out
def keep_seams(o, f, uv):
    """貼圖接縫上的頂點少動：跨接縫減面會讓貼圖取到別塊"""
    seen = {}; bad = set()
    for q, u in zip(f, uv):
        for i, c in zip(q, u):
            c = (round(float(c[0]), 1), round(float(c[1]), 1))
            if seen.setdefault(int(i), c) != c: bad.add(int(i))
    vg = o.vertex_groups.new(name='k'); n = len(o.data.vertices); vg.add([i for i in range(n) if i not in bad], WG[0], 'REPLACE'); vg.add(list(bad), WG[1], 'REPLACE'); return bad
WG = (1., .0)
def decimate(p):
    bl.reset(); o = bl.mesh('d', p.v, p.f); used = len(o.data.vertices); me = o.data; me.uv_layers.new(name='uv'); me.uv_layers[0].data.foreach_set('uv', np.array([c for q in p.uv for c in q]).ravel()); nt = sum(len(q) - 2 for q in p.f)
    if p.tris and nt > p.tris: keep_seams(o, p.f, p.uv); m = o.modifiers.new('d', 'DECIMATE'); m.vertex_group = 'k'; m.vertex_group_factor = 10; m.ratio = p.tris / nt; m.use_collapse_triangulate = True
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); me.calc_loop_triangles(); v = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', v); v = bl.U(v.reshape(-1, 3)); u = np.zeros(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', u); u = u.reshape(-1, 2); t = np.array([l.vertices[:] for l in me.loop_triangles]); tl = np.array([l.loops[:] for l in me.loop_triangles]); return v, t, u[tl]
def compact(p): used = np.unique(np.concatenate(p.f)); m = -np.ones(len(p.v), int); m[used] = np.arange(len(used)); p.v, p.rest = p.v[used], p.rest[used]; p.armw = p.armw[used] if getattr(p, 'armw', None) is not None else None; p.f = [[int(m[i]) for i in q] for q in p.f]; p.orig = p.orig[used] if hasattr(p, 'orig') else None
HEAD = ('face', 'eye', 'lash')
def bake(sex, only):
    """only='body'：身體；only='face'：臉與眼睛。兩者用同一張版面，之後各自裁切"""
    from build import head
    P, V, V0 = assemble(sex); H_ = head(sex); pick = lambda p: (p.name in HEAD) == (only == 'face')
    for p in P:
        p.tris = p.tris or {'collar': 440, 'sole': 280, 'upper': 460, 'belt': 160, 'necklace': 120, 'cap': 420, 'shoecollar': 80}.get(p.name)
        compact(p); p.n = g.normals(p.v, p.f)
        if p.name in ('face',): p.cx, p.line = H_.cx, H_.line; e_ = [q for q in P if q.name == 'eye'][0]; p.eyeR = np.linalg.norm(e_.v - e_.center, axis=1).max()
    # 身體零件共用整體法線，接縫才不會有折痕
    bn = g.normals(V, [body.F[i] for i in np.where(body.G == 'body')[0]])
    # 接縫附近改用共用頭形的法線與膚色，換臉型時脖子才沒有分界
    vr = body.pose(body.reference(sex), body.arms(body.reference(sex), 1, sex)); br = g.normals(vr, [body.F[i] for i in np.where(body.G == 'body')[0]]); ks = SM(-body._seam(body.reference(sex)), -.022, -.006)[:, None]; bn = bn * (1 - ks) + br * ks; bn /= np.linalg.norm(bn, axis=1, keepdims=True) + 1e-9
    for p in P:
        if p.paint == 'skin': p.n = bn[p.orig]
        if p.name == 'face': k = np.linalg.norm(p.v - V[p.orig], axis=1) > 1e-5; p.n[k] = g.normals(p.v, p.f)[k]   # 閉合後的嘴唇
    ao(P, pick); C = np.zeros((A, A, 3), np.float32); NM = np.zeros((A, A, 3), np.float32); NM[..., 2] = 1; RM = np.zeros((A, A, 2), np.float32); RM[..., 0] = .8; AL = np.zeros((A, A), np.float32); done = np.zeros((A, A), bool); low = []
    for i, p in enumerate(P):
        if not pick(p): continue
        lv, lt, lu = decimate(p); 
        if p.paint == 'skin': kd = drape.KDTree(len(p.v)); [kd.insert(q, j) for j, q in enumerate(p.v)]; kd.balance(); ln = np.array([p.n[kd.find(q)[1]] for q in lv])
        else: ln = g.normals(lv, lt)
        low.append((p, lv, lt, lu, ln))
        t, u = tri(p); aw = getattr(p, 'armw', None); aw = np.zeros(len(p.v)) if aw is None else aw; at = np.concatenate([p.v[t], p.rest[t], p.n[t], p.ao[t][..., None], aw[t][..., None]], -1); im, m = raster(u.reshape(-1, 6), at.reshape(-1, 33), 1, 11)
        # 低模的切線空間（與 three.js perturbNormal2Arb 相同公式）
        q = lv[lt]; st = lu / A; e0, e1 = q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]; s0, s1 = st[:, 1] - st[:, 0], st[:, 2] - st[:, 0]; at = np.concatenate([ln[lt], *[np.repeat(z[:, None], 3, 1) for z in (e0, e1)], *[np.repeat(z[:, None], 3, 1) for z in (s0, s1)]], -1); lo, ml = raster(lu.reshape(-1, 6), at.reshape(-1, 39), 1, 13)
        if p.paint in ('hair', 'lash'): continue
        new = m & ~done; m = m & (~done | True); ys, xs = np.where(m); X = im[ys, xs, 3:6]; p.aw = im[ys, xs, 10]; pos = im[ys, xs, :3]; T = paint(p, sex, V0, X, pos); aoP = im[ys, xs, 9]
        H = np.zeros((A, A), np.float32); H[ys, xs] = T.h; far = ni.distance_transform_edt(~m, return_distances=False, return_indices=True) if False else None
        # 像素密度（像素／公尺）
        a3 = np.linalg.norm(np.cross(e0, e1), axis=1).sum(); a2 = np.abs((s0[:, 0] * s1[:, 1] - s0[:, 1] * s1[:, 0])).sum() * A * A; ppm = np.sqrt(a2 / max(a3, 1e-12)); er = ni.binary_erosion(m, iterations=1); gx = np.where(er, (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * .5 * ppm, 0)[ys, xs]; gy = np.where(er, (np.roll(H, -1, 0) - np.roll(H, 1, 0)) * .5 * ppm, 0)[ys, xs]
        nh = im[ys, xs, 6:9]; nh /= np.linalg.norm(nh, axis=1, keepdims=True) + 1e-9; L = lo[ys, xs]; ok = ml[ys, xs]; N0 = L[:, :3] / (np.linalg.norm(L[:, :3], axis=1, keepdims=True) + 1e-9); E0, E1, S0, S1 = L[:, 3:6], L[:, 6:9], L[:, 9:11], L[:, 11:13]; det = S0[:, 0] * S1[:, 1] - S0[:, 1] * S1[:, 0]; det = np.where(np.abs(det) < 1e-14, 1e-14, det)
        # du、dv 的梯度方向（投影到低模法線平面）
        gu = np.cross(E1, N0) * 0; Tn = np.cross(E0, E1); Tn /= np.linalg.norm(Tn, axis=1, keepdims=True) + 1e-12; area = np.einsum('ij,ij->i', np.cross(E0, E1), Tn)[:, None] + 1e-14; gu = (np.cross(E1, Tn) * S0[:, :1] + np.cross(Tn, E0) * S1[:, :1]) / area; gv = (np.cross(E1, Tn) * S0[:, 1:] + np.cross(Tn, E0) * S1[:, 1:]) / area
        gu -= N0 * np.einsum('ij,ij->i', gu, N0)[:, None]; gv -= N0 * np.einsum('ij,ij->i', gv, N0)[:, None]; sc = np.maximum(np.linalg.norm(gu, axis=1), np.linalg.norm(gv, axis=1))[:, None] + 1e-12; gu /= sc; gv /= sc
        w = nh - (gu * gx[:, None] + gv * gy[:, None]); w /= np.linalg.norm(w, axis=1, keepdims=True) + 1e-9
        M = np.stack([gu, gv, N0], -1); M[~ok] = np.eye(3); M += np.eye(3) * 1e-6; tn = np.linalg.solve(M, w[..., None])[..., 0]; tn[~ok] = [0, 0, 1]; tn[:, 2] = np.maximum(tn[:, 2], .15); tn /= np.linalg.norm(tn, axis=1, keepdims=True); tn[~np.isfinite(tn).all(1)] = [0, 0, 1]
        k = ~done[ys, xs]; ys, xs = ys[k], xs[k]; dark = .30 + .70 * np.clip(aoP, 0, 1) ** 1.25; C[ys, xs] = (np.clip(T.c, 0, 1) * dark[:, None])[k]; NM[ys, xs] = tn[k]; RM[ys, xs, 0] = T.r[k]; RM[ys, xs, 1] = T.m[k]; AL[ys, xs] = T.a[k]; done |= m
    # 識別證正面：白底（執行時染成金／銀／古銅）＋黑雛菊
    b = [p for p in P if p.name == 'badge'][0]; q = np.array(b.uv[0]); x0, y0 = q.min(0).astype(int); x1, y1 = q.max(0).astype(int); w, h_ = x1 - x0, y1 - y0; im = Image.new('RGB', (w * 4, h_ * 4), (238, 238, 238)); d = ImageDraw.Draw(im); d.rectangle([14, 14, w * 4 - 15, h_ * 4 - 15], outline=(40, 38, 36), width=8); d.rounded_rectangle([w * 2 - 50, 34, w * 2 + 50, 54], 8, fill=(40, 38, 36)); ds = daisy_img(w * 4 - 60, 13, True, (24, 24, 28, 255), (24, 24, 28, 255), (238, 238, 238, 255), 5, False); dd = Image.fromarray((ds * 255).astype(np.uint8)); im.paste(dd, (30, 74), dd); ft = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 50); d.text((w * 2, h_ * 4 - 92), 'GD STAFF', font=ft, fill=(24, 24, 28), anchor='mm'); C[y0:y1, x0:x1] = np.asarray(im.resize((w, h_), Image.LANCZOS), np.float32) / 255; RM[y0:y1, x0:x1] = [.4, .45]; AL[y0:y1, x0:x1] = 1
    b = [p for p in P if p.name == 'tag'][0]; q = np.array(b.uv[0]); x0, y0 = q.min(0).astype(int); x1, y1 = q.max(0).astype(int); w, h_ = x1 - x0, y1 - y0; im = Image.new('RGB', (w * 4, h_ * 4), (214, 167, 72)); d = ImageDraw.Draw(im); d.rectangle([8, 8, w * 4 - 9, h_ * 4 - 9], outline=(140, 98, 32), width=6); fs = 10; F = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
    while d.textlength('GD FURNITURE', font=ImageFont.truetype(F, fs)) < w * 4 - 210: fs += 1
    d.text((168, h_ * 2), 'GD FURNITURE', font=ImageFont.truetype(F, fs), fill=(34, 22, 6), anchor='lm'); ds = Image.fromarray((daisy_img(130, 12, False, (34, 22, 6, 255), (34, 22, 6, 255), (214, 167, 72, 255), 2, False) * 255).astype(np.uint8)); im.paste(ds, (24, h_ * 2 - 65), ds); C[y0:y1, x0:x1] = np.asarray(im.resize((w, h_), Image.LANCZOS), np.float32) / 255
    # 髮絲與睫毛
    lx, ly = 1860 + 72 + 6, 800; yy, xx = np.mgrid[0:66, 0:104]; up = yy < 33; fr = np.where(up, yy / 30, (yy - 34) / 30); saw = np.abs(((xx + (fr * 5)) / 4.4) % 1 - .5) * 2; C[ly:ly + 66, lx:lx + 104] = .05
    for q in P:
        if q.name == 'lash': q.up = np.mean(np.concatenate(q.uv)[:, 1]) < ly + 33
    LASH = (lx, ly); al = np.zeros((66, 104), np.float32)
    # 睫毛根部在哪一側由幾何決定：靠近眼球的一側不透明
    for q in [q for q in P if q.name == 'lash']:
        uvv = {}; [uvv.setdefault(j, c) for fa, u in zip(q.f, q.uv) for j, c in zip(fa, u)]; e = min((p for p in P if p.name == 'eye'), key=lambda p: np.linalg.norm(p.v.mean(0) - q.v.mean(0))); r = np.linalg.norm(q.v - e.v.mean(0), axis=1); vv = np.array([uvv[j][1] for j in range(len(q.v))]); q.flip = 1 if q.up else -1; base = ly + (0 if q.up else 34); d = np.clip((yy + ly - base) / 30, 0, 1); d = d if q.flip > 0 else 1 - d; a = SM(-(d + (saw * .6)), -(1.0 if q.up else .42), -(.85 if q.up else .25)); sel = up if q.up else ~up; al[sel] = a[sel]
    AL[ly:ly + 66, lx:lx + 104] = al; done[ly:ly + 66, lx:lx + 104] = True; RM[ly:ly + 66, lx:lx + 104] = [.7, 0]
    ix = ni.distance_transform_edt(~done, return_distances=False, return_indices=True); C, NM, RM, AL = C[ix[0], ix[1]], NM[ix[0], ix[1]], RM[ix[0], ix[1]], np.where(done, AL, 1)
    sex = sex + ('_f' + body.VARIANT[sex]['tag'] if only == 'face' else '_body')
    Image.fromarray((np.clip(np.dstack([C, AL]), 0, 1) * 255).astype(np.uint8)).save(f'out/{sex}_color.png'); Image.fromarray(((NM * .5 + .5) * 255).round().clip(0, 255).astype(np.uint8)).save(f'out/{sex}_normal.png'); Image.fromarray((np.dstack([0 * RM[..., 0], RM[..., 0], RM[..., 1]]).clip(0, 1) * 255).astype(np.uint8)).save(f'out/{sex}_orm.png')
    pickle.dump(dict(low=[dict(name=p.name, paint=p.paint, rigid=p.rigid, v=v, t=t, uv=u, n=n) for p, v, t, u, n in low], V=V), open(f'out/{sex}_low.pkl', 'wb')); print(sex, 'tris', {p.name: len(t) for p, v, t, u, n in low if len(t) > 200}, sum(len(t) for _, _, t, _, _ in low), flush=True)
if __name__ == '__main__':
    for a in sys.argv[1:]: s, k = a.split('_'); body.use(s, 0 if k == 'body' else k); bake(s, 'body' if k == 'body' else 'face')
