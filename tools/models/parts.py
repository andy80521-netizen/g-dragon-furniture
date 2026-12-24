"""把人體、衣服、鞋子、頭髮、配件組成一套零件。每個零件：高模（烘焙用）＋每角 UV（圖集像素）。"""
import numpy as np, body, bl, bpy, garment as g, drape, ctypes
from mathutils.bvhtree import BVHTree
from mathutils import Vector
SM = g.smooth
class Part:
    def __init__(s, name, v, f, uv, rest=None, paint=None, tris=None, bone=None, rigid=None):
        s.name, s.v, s.f, s.uv, s.rest, s.paint, s.tris, s.bone, s.rigid = name, np.asarray(v, float), f, uv, (np.asarray(rest, float) if rest is not None else np.asarray(v, float)), paint or name, tris, bone, rigid
def grid(P, box, flipu=False, closed=False, wrapv=False):
    """P: (n,m,3) 格點 → 面與 UV；box=(x,y,w,h) 圖集像素"""
    n, m = P.shape[:2]; f, uv = [], []; x, y, w, h = box
    for i in range(n - 1):
        for j in range(m - 1):
            f.append([i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j])
            uv.append([(x + w * jj / (m - 1), y + h * ii / (n - 1)) for ii, jj in ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))])
    return P.reshape(-1, 3), f, uv
class Surf:
    def __init__(s, v, f): s.t = BVHTree.FromPolygons([Vector(p) for p in v], f)
    def near(s, p, off=0., up=None):
        q, n, i, d = s.t.find_nearest(Vector(p)); n = np.array(n); q = np.array(q)
        if up is not None and n @ up < 0: n = -n
        return q + n * off, n
    def ray(s, o, d, off=0.):
        q, n, i, t = s.t.ray_cast(Vector(o), Vector(d))
        if q is None: return None
        n = np.array(n); n = -n if n @ np.array(d) > 0 else n
        return np.array(q) + n * off, n
def unwrap(rest, f, charts, box):
    """在 Blender 依 chart 邊界開縫展 UV，再縮放進 box"""
    bl.reset(); o = bl.mesh('u', rest, f); me = o.data; me.uv_layers.new(name='uv'); bpy.context.view_layer.objects.active = o; o.select_set(True)
    ec = {}
    for i, q in enumerate(f):
        for a, b in zip(q, q[1:] + q[:1]): ec.setdefault((min(a, b), max(a, b)), []).append(charts[i])
    for e in me.edges: c = ec[tuple(sorted(e.vertices))]; e.use_seam = len(set(c)) > 1
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=.01)
    bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=False, margin=.012); bpy.ops.object.mode_set(mode='OBJECT')
    a = np.zeros(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', a); a = a.reshape(-1, 2); a = (a - a.min(0)) / (a.max(0) - a.min(0)).max(); print('uv', box, a.max(0).round(2))
    s = min(box[2] / a[:, 0].max(), box[3] / a[:, 1].max()); a = a * s; a[:, 1] = box[3] - a[:, 1]; a += [box[0], box[1]]
    return [[tuple(a[l]) for l in p.loop_indices] for p in me.polygons]
def subuv(f, uv, n=2):
    """和 drape.subdiv 相同順序，細分每角 UV"""
    for _ in range(n):
        out = []
        for q in uv:
            q = [np.array(c) for c in q]; m = [(q[i] + q[(i + 1) % len(q)]) / 2 for i in range(len(q))]
            if len(q) == 3: out += [[q[0], m[0], m[2]], [q[1], m[1], m[0]], [q[2], m[2], m[1]], m]
            else: c = sum(q) / len(q); out += [[q[i], m[i], c, m[i - 1]] for i in range(len(q))]
        uv = out
    return uv
def garment(sex, name, box, tris):
    d = np.load(f'out/{sex}_{name}.npy', allow_pickle=True).item(); rest, cage = d['rest'], d['cage']; hv = d['hv']
    if 'hrest' in d: hf, hrest = d['hf'], d['hrest']
    else: hrest, hf, _ = drape.subdiv(rest, cage, np.zeros((len(rest), 1)));
    if 'hrest' not in d:   # Blender 解算的褲子：頂點順序不同，用細分後的靜止形狀對應
        hf = d['hf']; bl.reset(); o = bl.mesh('t', rest, cage); bpy.context.view_layer.objects.active = o; o.select_set(True); o.data.uv_layers.new(name='uv')
    V0 = body.person(sex, 0); kd = drape.KDTree(len(V0)); idx = np.unique(np.concatenate(g.TI)); [kd.insert(V0[i], int(i)) for i in idx]; kd.balance(); near = np.array([kd.find(p)[1] for p in rest]); A = g.ARMW[near]
    J = body.joints(V0); ch = []
    for q in cage:
        c = rest[q].mean(0)
        if name == 'shirt' and A[q].mean() > .5: k = 'L' if c[0] > 0 else 'R'; ax = J[f'upperarm01.{k}____head'] + (J[f'lowerarm01.{k}____head'] - J[f'upperarm01.{k}____head']) * .4; ch.append(k + ('f' if c[2] > ax[2] else 'b'))
        elif name == 'pants': ch.append(('f' if c[2] > V0[:, 2].mean() * 0 + .012 - .03 * SM(-c[1], -.6, -.2) else 'b') + ('L' if c[0] > 0 else 'R'))
        else: ch.append('f' if c[2] > .0 else 'b')
    uv = unwrap(rest, cage, ch, box)
    if 'hrest' in d: huv = subuv(cage, uv)
    else:
        me = o.data; flat = np.array([c for q in uv for c in q]).ravel(); me.uv_layers[0].data.foreach_set('uv', flat)
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); [bpy.ops.mesh.subdivide(number_cuts=1) for _ in range(2)]; bpy.ops.object.mode_set(mode='OBJECT'); me = o.data
        a = np.zeros(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', a); a = a.reshape(-1, 2); huv = [[tuple(a[l]) for l in p.loop_indices] for p in me.polygons]; hf = [list(p.vertices) for p in me.polygons]; hrest = bl.U(bl.coords(o)); assert len(hrest) == len(hv), (len(hrest), len(hv))
    p = Part(name, hv, hf, huv, hrest, tris=tris); p.armw = drape.subdiv(rest, cage, A[:, None])[2][:, 0]; p.edge = shirt_edges(rest, cage) if name == 'shirt' else None; return p
def shirt_edges(rest, cage):
    """袖口與下擺的取樣點，畫滾邊時量距離用"""
    out = {'cuff': [], 'hem': []}; hem = rest[:, 1].min()
    for l in boundary(cage):
        for i, j in zip(l, l[1:] + l[:1]):
            a, b = rest[i], rest[j]
            if np.linalg.norm(a - b) > .12: continue
            k = 'hem' if max(a[1], b[1]) < hem + .004 else 'cuff' if len(l) < 40 else None
            if k: out[k] += [a + (b - a) * t for t in np.linspace(0, 1, 12)[:-1]]
    return out
def onshirt(sh, x0, x1, y0, y1, box, name, lift, n=7, m=7):
    """依靜止座標貼在襯衫正面的小塊（胸章、名牌），有自己的高解析貼圖"""
    from scipy.spatial import cKDTree
    k = np.where(sh.rest[:, 2] > .03)[0]; t = cKDTree(sh.rest[k][:, :2]); nn = g.normals(sh.v, sh.f)[k]; G = []; per = []
    for i, y in enumerate(np.linspace(y1, y0, n)):
        row = []
        for j, x in enumerate(np.linspace(x0, x1, m)):
            d, q = t.query([x, y], 4); w = 1 / (d + 1e-4); w /= w.sum(); a = nn[q].T @ w; row.append(sh.v[k][q].T @ w + a / np.linalg.norm(a) * lift); per.append([j / (m - 1), i / (n - 1), 0])
        G.append(row)
    G = np.array(G)
    if name == 'tag':   # 名牌是硬的：取平面
        c = G.mean((0, 1)); X = G[:, -1].mean(0) - G[:, 0].mean(0); X /= np.linalg.norm(X); Y = G[0].mean(0) - G[-1].mean(0); Y -= X * (X @ Y); Y /= np.linalg.norm(Y); Z = np.cross(X, Y); return cardbox(c + Z * .0015, np.stack([X, Y, Z]), x1 - x0, y1 - y0, .003, box, 'tag')
    v, f, uv = grid(G, box); p = Part(name, v, f, uv, per); 
    a = G[0, 0]; 
    if np.cross(G[0, 1] - a, G[1, 0] - a)[2] < 0: p.f = [q[::-1] for q in p.f]; p.uv = [q[::-1] for q in p.uv]
    return p
def boundary(f):
    e = set()
    for q in f:
        for a, b in zip(q, q[1:] + q[:1]): e.add((a, b))
    nxt = {a: b for a, b in e if (b, a) not in e}; out = []
    while nxt:
        k = next(iter(nxt)); l = [k]; n = nxt.pop(k)
        while n in nxt: l.append(n); n = nxt.pop(n)
        out.append(l)
    return out
def resample(P, n):
    P = np.asarray(P); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = np.linspace(0, s[-1], n); return np.stack([np.interp(t, s, P[:, k]) for k in range(3)], 1)
def collar(sex, sh, box):
    J = body.joints(body.person(sex)); nk = J['neck01____head']; S = Surf(sh.v, sh.f); l = max(boundary(sh.f), key=len); P = sh.v[l]; R = sh.rest[l]
    # 從左前襟下端 → 後頸 → 右前襟下端
    top = {'male': 1.305, 'female': 1.245}[sex]
    hem = R[:, 1] < R[:, 1].min() + .003; k = int(np.argmax(hem)); order = np.r_[np.arange(k, len(l)), np.arange(0, k)]; P, R, hem = P[order], R[order], hem[order]
    q = ~hem; P, R = P[q], R[q]; m = R[:, 1] > top; P = P[m]; P = resample(P, 57); L = np.linspace(0, 1, 57)
    if P[0, 0] < 0: P = P[::-1]
    arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; T = arc / arc[-1]; ny = P[:, 1].max(); W = {'male': .058, 'female': .046}[sex]; rows = []
    for p, t in zip(P, T):
        s = 1 if t < .5 else -1; u = min(t, 1 - t) * arc[-1]        # 距離前襟下端
        lap = ny - .03 - top                                         # 翻領段長
        notch = lap * .86
        if u < notch: w = W * (.12 + .98 * SM(u, 0, notch * .8)); d = np.array([s, .12, 0.])
        else:
            back = SM(u, notch + .05, notch + .13); w = W * (.98 - .1 * back) if u > notch + .012 else W * .5; rad = p - np.array([0, p[1], nk[2] - .01]); rad /= np.linalg.norm(rad); d = (1 - back) * np.array([s * .8, -.62, .1]) + back * (rad * .75 + np.array([0, -.75, 0]))
        d /= np.linalg.norm(d); up = SM(u, notch - .01, notch + .06); row = []
        for k in range(8):
            c = k / 7; h = p + d * w * c; o, n = S.near(h, .0035 + .010 * np.sin(np.pi * min(1, c * 1.15 + .1)) ** 1 * (1 + .5 * up)); out = o + np.array([0, .010 * up * np.sin(np.pi * min(1, .25 + c * .8)), 0]) * (c < 1)
            if k == 0: out = p + np.array([0, .007 * up, 0]) + n * .001
            row.append(out)
        rows.append(row)
    G = np.array(rows); G2 = G.copy()
    for _ in range(2): G2[1:-1] = (G2[:-2] + 2 * G2[1:-1] + G2[2:]) / 4
    v, f, uv = grid(G2, box); rest = np.array([[t * arc[-1], c / 7 * W, 0] for t in T for c in range(8)]); return Part('collar', v, f, uv, rest)
def strip(path, nrm, w, box, name, paint=None, **k):
    """沿路徑的扁帶，nrm 為每點法線"""
    path = np.asarray(path); t = np.gradient(path, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); s = np.cross(nrm, t); s /= np.linalg.norm(s, axis=1, keepdims=True)
    G = np.stack([path - s * w / 2, path + np.asarray(nrm) * .0012, path + s * w / 2], 1); v, f, uv = grid(G, box); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
    return Part(name, v, f, uv, np.array([[l, c * w, 0] for l in L for c in (0, .5, 1)]), paint, **k)
def cardbox(c, r, w, h, d, box, name, paint=None, **k):
    """正面有圖案的薄盒：正面用 box，側面取邊緣像素。r 為 3x3（右、上、前）"""
    X, Y, Z = np.asarray(r); P = [c + X * sx * w / 2 + Y * sy * h / 2 + Z * sz * d / 2 for sz in (1, -1) for sy in (1, -1) for sx in (-1, 1)]; x, y, bw, bh = box; e = 2
    q = [(x, y), (x + bw, y), (x, y + bh), (x + bw, y + bh)]; f = [[2, 3, 1, 0], [6, 4, 5, 7], [0, 1, 5, 4], [3, 2, 6, 7], [1, 3, 7, 5], [2, 0, 4, 6]]
    uv = [[q[i] for i in f[0]], [q[i - 4] for i in f[1]], *[[(x + 1, y + 1), (x + 3, y + 1), (x + 3, y + 3), (x + 1, y + 3)]] * 4]; m = len(f)
    P = np.array(P); V, F = [], []
    for a in f: F.append(list(range(len(V), len(V) + 4))); V += [P[i] for i in a]
    return Part(name, V, F, uv, None, paint, **k)
def shoe(sex, side, box):
    """厚底球鞋。沿長度方向的截面放樣，鞋口開在腳踝"""
    V = body.person(sex); J = body.joints(V); s = 1 if side == 'L' else -1; ft = V[np.unique(np.concatenate([body.F[i] for i in np.where(body.G == 'body')[0]]))]; ft = ft[(ft[:, 0] * s > 0) & (ft[:, 1] < .09)]
    toe, heel = ft[ft[:, 2].argmax()], ft[ft[:, 2].argmin()]; ax = toe - heel; ax[1] = 0; Ln = np.linalg.norm(ax) + .034; ax /= np.linalg.norm(ax); rt = np.array([ax[2], 0, -ax[0]]); c0 = heel - ax * .016; c0[1] = 0; mid = ft.mean(0); c0 = c0 + rt * ((mid - c0) @ rt); bx, by, bw, bh = box; parts = []
    K = np.array([0, .04, .12, .25, .4, .55, .7, .82, .92, .975, 1.]); hw = np.interp(np.linspace(0, 1, 33), K, np.array([.012, .024, .034, .037, .0355, .042, .049, .047, .038, .026, .014])) * (1 if sex == 'male' else .9)
    U = np.linspace(0, 1, 33); lat = np.interp(U, [0, .3, .55, .8, 1], [0, .000, .003, .001, -.008]) * s
    th = np.interp(U, [0, .06, .3, .6, .85, 1], [.046, .04, .036, .031, .026, .03]); spring = np.interp(U, [0, .08, .8, 1], [.004, 0, 0, .012])
    pt = lambda u, x, y: c0 + ax * u * Ln + rt * x + np.array([0, y, 0])
    # 中底：外側牆（略外擴）、底面
    prof = [(1.02, 0), (1.10, .12), (1.13, .35), (1.09, .6), (1.1, .85), (1.0, 1.0)]
    loop = [(i, 1) for i in range(33)] + [(i, -1) for i in range(32, -1, -1)]; rows = []
    for q, h in prof: rows.append([pt(U[i] + (q - 1) * (.10 if i in (0, 32) else 0) * (1 if i else -1), lat[i] + d * hw[i] * q + d * .0015, spring[i] * (1 - h * .5) + th[i] * h) for i, d in loop])
    G = np.array(rows); v, f, uv = grid(G, (bx, by, bw, bh * .22)); f = [q[::-1] for q in f] if s else f; uv = [q[::-1] for q in uv]; per = np.array([[U[i] * d, h, 0] for q, h in prof for i, d in loop]); parts.append(Part('sole', v, f, uv, per))
    # 鞋面：每個截面從外側底沿到內側底沿的拱形
    top = np.interp(U, [0, .05, .14, .3, .42, .55, .7, .82, .93, 1], [.055, .078, .083, .085, .083, .070, .053, .043, .035, .026]) * (1 if sex == 'male' else .95); rows = []; per = []
    for i in range(33):
        base = th[i] - .004; row = []
        for a in np.linspace(0, np.pi, 25):
            cx = np.cos(a); sy = np.sin(a); x = np.sign(cx) * abs(cx) ** .72 * hw[i] * (1.0 - .16 * sy); y = base + (top[i] + .016 - base) * sy ** .8
            row.append(pt(U[i], lat[i] + x, y)); per.append([U[i], a / np.pi, s])
        rows.append(row)
    G = np.array(rows); v, f, uv = grid(G, (bx, by + bh * .23, bw, bh * .72)); parts.append(Part('upper', v, f, uv, per))
    # 鞋口滾邊與鞋舌
    an = J[f'foot.{side}____head']; R = []; per = []
    for r, y in ((.040, .072), (.043, .084), (.040, .094), (.034, .090), (.031, .072)): R.append([np.array([an[0], 0, an[2]]) + ax * np.cos(a) * r * 1.22 * (1 if sex == 'male' else .9) + rt * np.sin(a) * r * (1 if sex == 'male' else .88) + np.array([0, y - .010 * (np.cos(a) < 0) * 0 + .012 * np.cos(a), 0]) - ax * .004 for a in np.linspace(0, 2 * np.pi, 21)]); 
    v, f, uv = grid(np.array(R), (bx, by + bh * .955, bw, bh * .04)); parts.append(Part('shoecollar', v, f, uv))
    # 鞋帶：四條橫帶
    S = Surf(parts[1].v, parts[1].f)
    for k, u in enumerate((.44, .51, .58, .65)):
        P, N = zip(*[S.ray(pt(u + .012 * abs(x), lat[16] + x * .021, .3), (0, -1, 0), .0032) for x in np.linspace(-1, 1, 7)]); parts.append(strip(P, N, .0065, (bx + bw * .5, by + bh * .952, 20, 4), 'lace'))
    for p in parts: p.rigid = f'foot{side}'
    return parts
def orient(p):
    """讓面朝外：以整體有向體積或法線朝向相機外側判斷"""
    v = p.v; t = np.array([[q[0], q[i], q[i + 1]] for q in p.f for i in range(1, len(q) - 1)]); c = v.mean(0); vol = np.einsum('ij,ij->i', v[t[:, 0]] - c, np.cross(v[t[:, 1]] - c, v[t[:, 2]] - c)).sum()
    if vol < 0 and p.name != 'eye': p.f = [q[::-1] for q in p.f]; p.uv = [q[::-1] for q in p.uv]
    return p
def cargo(sex, side, pa, box):
    s = 1 if side == 'L' else -1; J = body.joints(body.person(sex)); a, b = J[f'upperleg01.{side}____head'], J[f'lowerleg01.{side}____head']; S = Surf(pa.v, pa.f); out = []
    ang = .22 if sex == 'male' else .1; D = np.array([s * np.cos(ang), 0, np.sin(ang)]); X = np.array([-s * np.sin(ang), 0, np.cos(ang)]) ; w, y0, y1 = (.142, .70, .50) if sex == 'male' else (.112, .74, .585); mid = a + (b - a) * ((a[1] - (y0 + y1) / 2) / (a[1] - b[1]))
    SH = -.016
    def patch(x0, x1, ya, yb, lift, bx, name, n=9, m=9, puff=0.):
        G = []; per = []
        for i, y in enumerate(np.linspace(ya, yb, n)):
            row = []
            c0_ = S.ray(mid + D * .4 + X * SH + np.array([0, y - mid[1], 0]), -D); c0_ = c0_[0] @ D if c0_ else mid @ D + .08
            for j, x in enumerate(np.linspace(x0, x1, m) + SH):
                e = min(i, n - 1 - i, 1) * min(j, m - 1 - j, 1); r = S.ray(mid + D * .4 + X * x + np.array([0, y - mid[1], 0]), -D); q, nn = r if r else S.near(mid + D * .1 + X * x + np.array([0, y - mid[1], 0]))
                base_ = mid + X * x + np.array([0, y - mid[1], 0]); base_ = base_ - D * (base_ @ D); q = base_ + D * max(q @ D, c0_ - .040)   # 射線落到另一條腿時拉回來
                c = np.sin(np.pi * i / (n - 1)) * np.sin(np.pi * j / (m - 1)); row.append((q, e, c)); per.append([j / (m - 1), i / (n - 1), s])
            G.append(row)
        Q = np.array([[c[0] for c in r] for r in G]); off = np.array([[(-.002 if c[1] == 0 else lift + puff * c[2]) for c in r] for r in G])
        # 平均表面起伏，口袋才不會跟著每條皺褶
        for _ in range(6): Q[1:-1, 1:-1] = (Q[:-2, 1:-1] + Q[2:, 1:-1] + Q[1:-1, :-2] + Q[1:-1, 2:] + Q[1:-1, 1:-1] * 2) / 6
        # 邊緣內縮成立體側面
        raw = np.array([[c[0] for c in r] for r in G]) @ D; G = Q + D * off[..., None]; low_ = np.maximum(raw, np.maximum(np.roll(raw, 1, 0), np.roll(raw, -1, 0))) + .0022; dd = G @ D; ed = np.zeros_like(raw, bool); ed[[0, -1]] = ed[:, [0, -1]] = True; G = G + D * np.maximum(0, np.where(ed, raw - .001, low_) - dd)[..., None]; v, f, uv = grid(G, bx); p = Part(name, v, f, uv, per); p.side = s
        n0 = np.cross(G[n // 2, m // 2 + 1] - G[n // 2, m // 2], G[n // 2 + 1, m // 2] - G[n // 2, m // 2])
        if n0 @ D < 0: p.f = [q[::-1] for q in p.f]; p.uv = [q[::-1] for q in p.uv]
        return p
    x, y, bw, bh = box; k = .84
    out.append(patch(-w / 2, w / 2, y0, y1, .011, (x, y, bw, bh * .72), 'pocket', puff=.006))
    if sex == 'male': out.append(patch(-w / 2 - .004, w / 2 + .004, y0 + .022, y0 - .034, .017, (x, y + bh * .74, bw, bh * .25), 'flap', n=6))
    if sex == 'male':
        S2 = Surf(np.vstack([out[0].v, out[1].v]), out[0].f + [[i + len(out[0].v) for i in q] for q in out[1].f]); xs = -.036 + SH
        P, N = [], []
        for yy in np.linspace(y0 - .02, y1 - .035, 12):
            r = S2.ray(mid + D * .4 + X * xs + np.array([0, yy - mid[1], 0]), -D, .0035) or S.ray(mid + D * .4 + X * xs + np.array([0, yy - mid[1], 0]), -D, .012); P.append(r[0]); N.append(D)
        P = np.array(P); P[-3:] = P[-4] + (np.array([1, 2, 3])[:, None] * np.array([0, -.021, 0])); out.append(strip(P, N, .0135, (x + bw + 4, y, 14, bh * .9), 'strap', side=None) if False else strip(P, N, .0135, (x + bw + 4, y, 14, bh * .9), 'strap'))
        r = np.stack([X, [0, 1, 0], D]); out.append(cardbox(P[3] + D * .003, r, .022, .016, .005, (x + bw + 20, y, 16, 12), 'buckle', 'silver')); out.append(cardbox(P[-1] + D * .001, r, .016, .014, .005, (x + bw + 20, y + 16, 16, 12), 'tip', 'gold'))
    return out
