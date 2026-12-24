"""衣服紙樣：從人體外形裁出襯衫、褲子、內搭，放寬後交給 drape.py 模擬垂墜。"""
import bpy, body, bl, numpy as np
F = body.F; G = body.G
TI = [F[i] for i in np.where(G == 'helper-tights')[0]]
def smooth(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def normals(v, faces):
    n = np.zeros_like(v)
    for f in faces:
        a, b, c = v[f[0]], v[f[1]], v[f[2]]; k = np.cross(b - a, c - a); 
        for i in f: n[i] += k
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def wsum(*names):  # 骨頭權重總和
    return sum(body.W[:, i] for i, b in enumerate(body.ORDER) if b.startswith(names))
ARMW = wsum('upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal'); LEGW = wsum('upperleg', 'lowerleg', 'foot', 'toe')
import bmesh
from mathutils import Vector
class Pattern:
    """bmesh 紙樣，w 圖層保存手臂、腿權重"""
    def __init__(s, v, faces):
        used = np.unique(np.concatenate(faces)); m = -np.ones(len(v), int); m[used] = np.arange(len(used)); s.bm = bmesh.new()
        s.arm = s.bm.verts.layers.float.new('arm'); s.leg = s.bm.verts.layers.float.new('leg')
        vs = []
        for i in used: x = s.bm.verts.new(v[i]); x[s.arm] = ARMW[i]; x[s.leg] = LEGW[i]; vs.append(x)
        for f in faces: s.bm.faces.new([vs[m[i]] for i in f])
        s.bm.normal_update()
    def cut(s, p, n, where=lambda f: True, clear=True):
        """用平面裁切，丟掉法線方向那一側"""
        fs = [f for f in s.bm.faces if where(f)]; geom = set(fs)
        for f in fs: geom.update(f.edges); geom.update(f.verts)
        bmesh.ops.bisect_plane(s.bm, geom=list(geom), dist=1e-4, plane_co=p, plane_no=n, clear_outer=False)
        if clear:
            n = Vector(n).normalized(); p = Vector(p); bad = [f for f in s.bm.faces if where(f) and (f.calc_center_median() - p).dot(n) > 1e-5]
            bmesh.ops.delete(s.bm, geom=bad, context='FACES')
        s.bm.normal_update()
    def done(s):
        bmesh.ops.remove_doubles(s.bm, verts=s.bm.verts, dist=.0012); bmesh.ops.dissolve_degenerate(s.bm, dist=.002, edges=s.bm.edges)
        # 裁切會留下細碎三角形，併到裁邊上，布邊才平順
        for _ in range(2):
            m = {}; used = set()
            for x in s.bm.verts:
                if not x.is_boundary or x in used: continue
                for e in x.link_edges:
                    o = e.other_vert(x)
                    if e.calc_length() < .011 and o not in used and o not in m and (not o.is_boundary or e.is_boundary): m[o] = x; used.update((o, x)); break
            bmesh.ops.weld_verts(s.bm, targetmap=m); bmesh.ops.dissolve_degenerate(s.bm, dist=.002, edges=s.bm.edges)
        s.bm.verts.ensure_lookup_table(); s.bm.verts.index_update()
        s.v = np.array([x.co[:] for x in s.bm.verts]); s.A = np.array([x[s.arm] for x in s.bm.verts]); s.L = np.array([x[s.leg] for x in s.bm.verts])
        s.f = [[x.index for x in f.verts] for f in s.bm.faces]; return s
def boundary_ids(P): return [x.index for x in P.bm.verts if x.is_boundary]
SP = {'male': dict(hem=.935, cut=.76, box=.046, slv=.026, off=.008, g0=.058, g1=.078, neck=.016),
      'female': dict(hem=1.035, cut=.52, box=.026, slv=.018, off=.007, g0=.04, g1=.04, neck=.012)}
def shirt(sex, V0):
    S = SP[sex]; J = body.joints(V0); nk = J['neck01____head']
    P = Pattern(V0, [f for f in TI if LEGW[f].mean() < .75 or V0[f].mean(0)[1] > S['hem']])
    fa = lambda s: (lambda f: sum(x[P.arm] for x in f.verts) / len(f.verts) > .15 and f.calc_center_median().x * s > 0)
    for s, side in ((1, 'L'), (-1, 'R')):
        a, b = J[f'upperarm01.{side}____head'], J[f'lowerarm01.{side}____head']; P.cut(a + (b - a) * S['cut'], b - a, fa(s))
    P.cut((0, S['hem'], 0), (0, -1, 0))
    P.cut(nk + np.array([0, .010 if sex == 'male' else .006, .0]), (0, .92, -.4), lambda f: f.calc_center_median().y > nk[1] - .12 and abs(f.calc_center_median().x) < .14)
    P.done(); v, f = P.v, P.f; n = normals(v, f); arm = smooth(P.A, .25, .75); top = nk[1] - .06
    down = smooth(-v[:, 1], -top, -S['hem']); ax = np.stack([v[:, 0], 0 * v[:, 1], (v[:, 2] + .005) * 1.15], 1); ax /= np.maximum(np.linalg.norm(ax, axis=1, keepdims=True), 1e-6)
    al = np.zeros(len(v))
    for s, side in ((1, 'L'), (-1, 'R')):
        a, b = J[f'upperarm01.{side}____head'], J[f'lowerarm01.{side}____head']; k = v[:, 0] * s > 0; al[k] = ((v[k] - a) @ (b - a)) / np.sum((b - a) ** 2)
    v = v + n * S['off'] + ax * (S['box'] * down * (1 - arm))[:, None] + n * (S['slv'] * np.clip(al, 0, 1) * arm)[:, None]
    # 下擺與袖口拉回同一平面，裁邊才俐落
    e = boundary_ids(P)
    for i in e:
        if P.A[i] > .5 and al[i] > .3:
            s = 1 if v[i, 0] > 0 else -1; side = 'L' if s > 0 else 'R'; a, b = J[f'upperarm01.{side}____head'], J[f'lowerarm01.{side}____head']; d = (b - a) / np.linalg.norm(b - a); v[i] += d * (S['cut'] * np.linalg.norm(b - a) - (v[i] - a) @ d)
        elif v[i, 1] < S['hem'] + .05: v[i, 1] = S['hem']
    # 前襟開口
    Q = Pattern.__new__(Pattern); Q.bm = bmesh.new(); Q.arm = Q.bm.verts.layers.float.new('arm'); Q.leg = Q.bm.verts.layers.float.new('leg'); vs = []
    for i, p in enumerate(v): x = Q.bm.verts.new(p); x[Q.arm] = P.A[i]; x[Q.leg] = P.L[i]; vs.append(x)
    for q in f: Q.bm.faces.new([vs[i] for i in q])
    front = lambda q: q.calc_center_median().z > .02 and abs(q.calc_center_median().x) < .13
    H = nk[1] - S['hem']; tilt = (S['g1'] - S['g0']) / H
    for s in (1, -1): Q.cut((s * S['g1'], S['hem'], 0), (-s, -tilt, 0), front, clear=False)
    g = lambda y: S['g1'] - tilt * (y - S['hem'])
    bmesh.ops.delete(Q.bm, geom=[q for q in Q.bm.faces if front(q) and abs(q.calc_center_median().x) < g(q.calc_center_median().y)], context='FACES')
    Q.done(); Q.rest = Q.v.copy()
    pin = smooth(Q.v[:, 1], nk[1] - .05, nk[1] - .015) * smooth(-np.abs(Q.v[:, 0]), -.15, -.1)
    return Q, pin
PP = {'male': dict(waist=1.02, ankle=.108, hip=.012, thigh=.026, knee=.036, low=.044), 'female': dict(waist=1.045, ankle=.175, hip=.008, thigh=.024, knee=.04, low=.058)}
def pants(sex, V0):
    S = PP[sex]; J = body.joints(V0); P = Pattern(V0, [f for f in TI if ARMW[f].mean() < .1 and V0[f].mean(0)[1] < S['waist'] + .06])
    P.cut((0, S['waist'], 0), (0, 1, 0)); 
    for s, side in ((1, 'L'), (-1, 'R')):
        k = J[f'lowerleg01.{side}____head']; a = J[f'foot.{side}____head']; d = a - k; t = (S['ankle'] - k[1]) / d[1]; P.cut(k + d * t, d, lambda f: f.calc_center_median().x * s > 0 and f.calc_center_median().y < .4)
    P.done(); v, f = P.v, P.f; n = normals(v, f); y = v[:, 1]; kn = J['lowerleg01.L____head'][1]; hip = J['upperleg01.L____head'][1]
    r = np.interp(y, [S['ankle'], S['ankle'] + .035, S['ankle'] + .08, kn, hip - .12, hip + .03, S['waist']] , [.004 if sex == 'male' else S['low'], .012 if sex == 'male' else S['low'], S['low'], S['knee'], S['thigh'], S['hip'] + .006, S['hip']])
    # 只往水平方向放寬，兩腿內側少放一點以免相撞
    h = n * [1, .15, 1]; inner = smooth(-n[:, 0] * np.sign(v[:, 0]), .3, .9) * smooth(-y, -hip, -(hip - .12)); P.v = v + h * (r * (1 - .55 * inner))[:, None]
    P.rest = P.v.copy(); pin = smooth(y, S['waist'] - .05, S['waist'] - .015)
    if sex == 'male': pin = np.maximum(pin, smooth(-y, -S['ankle'] - .045, -S['ankle'] - .02))
    return P, pin
def tee(sex, V0):
    J = body.joints(V0); nk = J['neck01____head']; P = Pattern(V0, [f for f in TI if ARMW[f].mean() < .3 and LEGW[f].mean() < .7 and V0[f].mean(0)[2] > -.03])
    P.cut((0, PP[sex]['waist'] - .03, 0), (0, -1, 0)); P.cut(nk + np.array([0, -.022 if sex == 'male' else -.05, .0]), (0, .8, .6 if sex == 'male' else .9), lambda f: abs(f.calc_center_median().x) < .13 and f.calc_center_median().y > nk[1] - .16)
    P.done(); n = normals(P.v, P.f); P.v = P.v + n * .006; P.rest = P.v.copy(); y = P.v[:, 1]
    e = np.zeros(len(P.v)); 
    for x in P.bm.verts:
        if x.is_boundary: e[x.index] = 1
    return P, np.maximum(e, smooth(-y, -1.08, -1.03))
