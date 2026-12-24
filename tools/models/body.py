"""MakeHuman（CC0）人體：載入、變形、擺姿勢。座標：公尺，x=模型左側，y=上，z=前。"""
import json, os, numpy as np
D = os.environ.get('MH_DATA', '/tmp/mh/makehuman/makehuman/data')
V, F, FT, G, VT = [], [], [], [], []
_g = ''
for l in open(f'{D}/3dobjs/base.obj'):
    p = l.split()
    if not p: continue
    if p[0] == 'v': V.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt': VT.append([float(x) for x in p[1:3]])
    elif p[0] == 'g': _g = p[1]
    elif p[0] == 'f':
        c = [q.split('/') for q in p[1:]]; F.append([int(q[0]) - 1 for q in c]); FT.append([int(q[1]) - 1 for q in c]); G.append(_g)
V = np.array(V); VT = np.array(VT); G = np.array(G)
def target(name):
    out = np.zeros_like(V)
    for l in open(f'{D}/targets/{name}.target'):
        if l[0] == '#' or not l.strip(): continue
        a = l.split(); out[int(a[0])] = [float(a[1]), float(a[2]), float(a[3])]
    return out
def both(n): return [n.replace('@', 'l'), n.replace('@', 'r')]
FACE = {
  'male': {'head/head-oval': .35, 'head/head-fat-decr': .35, 'chin/chin-width-decr': .25, 'chin/chin-triangle': .3, 'cheek/@-cheek-volume-decr': .3, 'cheek/@-cheek-bones-incr': .25,
    'nose/nose-width2-decr': .35, 'nose/nose-width3-decr': .4, 'nose/nose-greek-incr': .3, 'nose/nose-point-width-decr': .3, 'eyes/@-eye-scale-incr': .25, 'eyes/@-eye-height2-incr': .15,
    'mouth/mouth-angles-up': .55, 'head/head-scale-horiz-decr': .15, 'neck/neck-scale-horiz-decr': .1},
  'female': {'head/head-oval': .5, 'chin/chin-width-decr': .4, 'chin/chin-triangle': .35, 'cheek/@-cheek-bones-incr': .15, 'nose/nose-width2-decr': .4, 'nose/nose-width3-decr': .45, 'nose/nose-point-up': .15,
    'nose/nose-scale-vert-decr': .15, 'eyes/@-eye-scale-incr': .4, 'eyes/@-eye-height2-incr': .2, 'mouth/mouth-angles-up': .7, 'mouth/mouth-upperlip-volume-incr': .2, 'mouth/mouth-lowerlip-volume-incr': .25,
    'mouth/mouth-scale-horiz-decr': .1},
}
G_BODY = np.unique(np.concatenate([F[i] for i in np.where(G == 'body')[0]]))
FACE0 = {k: dict(v) for k, v in FACE.items()}
MIX = {'male': 0., 'female': 0.}        # 五官再混入多少另一種臉型（只影響頭部）
def headmask(): return sum(W[:, i] for i, b in enumerate(ORDER) if b.split('.')[0].startswith(('head', 'jaw', 'eye', 'orbic', 'ocul', 'leva', 'temp', 'spec', 'riso', 'oris', 'tong')))
def morphed(sex, face=None):
    face = FACE[sex] if face is None else face
    v = V + target(f'macrodetails/asian-{sex}-young') * .75 + target(f'macrodetails/caucasian-{sex}-young') * .25
    for n, w in ((f'universal-{sex}-young-averagemuscle-averageweight', .55), (f'universal-{sex}-young-averagemuscle-minweight', .45)):
        v += target('macrodetails/' + n) * w
    v += target(f'macrodetails/proportions/{sex}-young-averagemuscle-averageweight-idealproportions') * .8
    if face is not FACE0[sex] and MIX[sex]: m = headmask(); d = target(f'macrodetails/caucasian-{sex}-young') - target(f'macrodetails/asian-{sex}-young'); d -= (d * m[:, None])[G_BODY].sum(0) / m[G_BODY].sum(); v += d * (MIX[sex] * m)[:, None]   # 只換輪廓，頭的位置不動
    for n, w in face.items():
        for m in (both(n) if '@' in n else [n]): v += target(m) * w
    return v
_rig = json.load(open(f'{D}/rigs/default.mhskel')); _wt = json.load(open(f'{D}/rigs/default_weights.mhw'))['weights']
def joints(v): return {k: v[i].mean(0) for k, i in _rig['joints'].items()}
BONES = _rig['bones']; ORDER = []
def _visit(b):
    if b in ORDER: return
    if BONES[b]['parent']: _visit(BONES[b]['parent'])
    ORDER.append(b)
for _b in BONES: _visit(_b)
W = np.zeros((len(V), len(ORDER)))
for b, l in _wt.items():
    for i, w in l: W[i, ORDER.index(b)] = w
W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
def rot(axis, a):
    x, y, z = np.array(axis, float) / np.linalg.norm(axis); c, s = np.cos(a), np.sin(a); C = 1 - c
    return np.array([[c + x*x*C, x*y*C - z*s, x*z*C + y*s], [y*x*C + z*s, c + y*y*C, y*z*C - x*s], [z*x*C - y*s, z*y*C + x*s, c + z*z*C]])
def pose(v, turns, mats=False):
    """turns: {bone: 3x3（世界座標旋轉，繞自己的關節）}，子骨頭跟著父骨頭"""
    J = joints(v); M = {}
    for b in ORDER:
        par = M[BONES[b]['parent']] if BONES[b]['parent'] else np.eye(4)
        h = J[BONES[b]['head']]; L = np.eye(4)
        if b in turns: L[:3, :3] = turns[b]; L[:3, 3] = h - turns[b] @ h
        M[b] = par @ L
    A = np.stack([M[b] for b in ORDER]); T = np.einsum('vb,bij->vij', W, A)
    T[W.sum(1) < .5] = np.eye(4)
    if mats: return T[:, :3, :]
    return np.einsum('vij,vj->vi', T[:, :3, :3], v) + T[:, :3, 3]
TW, CU, LEG = -.12, -.62, .115
def arms(v, k, sex):
    """k=0 原始 A 字，k=1 手臂自然下垂、手肘與手指微彎"""
    t = {}
    for s, side in ((1, 'L'), (-1, 'R')):
        J = joints(v); sh, el, wr = (J[f'{n}.{side}____head'] for n in ('upperarm01', 'lowerarm01', 'wrist'))
        d = el - sh; goal = np.array([s * (.13 if sex == 'male' else .17), -1, .0]); a = np.arctan2(d[0] * s, -d[1]); g = np.arctan2(goal[0] * s, -goal[1])
        t[f'clavicle.{side}'] = rot([0, 0, 1], -s * .05 * k)
        up = rot([0, 0, 1], -s * (a - g - .05) * k); t[f'upperarm01.{side}'] = up
        fo = (wr - el) / np.linalg.norm(wr - el)
        t[f'lowerarm01.{side}'] = rot([1, 0, 0], .42 * k) @ rot([0, 0, 1], -s * .13 * k)
        t[f'lowerarm02.{side}'] = rot(fo, TW * s * k)
        n = J[f'finger2-1.{side}____head'] - J[f'finger5-1.{side}____head']; n /= np.linalg.norm(n)
        for f in range(1, 6):
            for q in range(1, 4):
                if f == 1:
                    if q == 1: t[f'finger1-1.{side}'] = rot(fo, 0)
                    continue
                t[f'finger{f}-{q}.{side}'] = rot(n, CU * s * (.2 + .05 * f) * k)
        # 雙腳併攏一點
        t[f'upperleg01.{side}'] = rot([0, 0, 1], -s * LEG * k); t[f'foot.{side}'] = rot([0, 0, 1], s * LEG * k) @ rot([0, 1, 0], -s * .06 * k)
    return t
_REF = {}
def _seam(r):
    """每個頂點離臉與脖子接縫多遠：接縫不能動，臉才接得上共用的身體"""
    a, b = set(), set()
    for i in np.where(G == 'body')[0]:
        t = VT[FT[i]].mean(0); (a if t[0] > .63 and t[1] > .14 else b if t[0] > .16 and t[0] < .63 else set()).update(F[i])
    from scipy.spatial import cKDTree
    e = np.array(sorted(a & b)); e = e[r[e, 1] > 1.3]; return cKDTree(r[e]).query(r)[0]
def reference(sex):
    """共用頭形：所有臉型的頭骨、耳朵、髮際都以這個為準"""
    if sex not in _REF:
        import looks
        k = FACE[sex], MIX[sex]; FACE[sex], MIX[sex] = looks.REF[sex], .15; _REF[sex] = _scaled(sex); FACE[sex], MIX[sex] = k
    return _REF[sex].copy()
def _scaled(sex):
    # 身高比例固定用預設臉型計算，換臉型時衣服才不會跟著縮放
    v, z = morphed(sex) * .1, morphed(sex, FACE0[sex]) * .1; bi = G_BODY; v[:, 1] -= z[bi, 1].min(); return v * ({'male': 1.80, 'female': 1.68}[sex] / (z[bi, 1].max() - z[bi, 1].min()))
def base(sex):
    r = reference(sex); v = _scaled(sex); J = joints(r); ey = J['eye.L____head'][1]; ear = np.linalg.norm(target('ears/l-ear-scale-incr'), axis=1) > .004; ze = r[ear & (r[:, 0] > .06), 2].mean()
    s = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); m = s(-r[:, 1], -ey - .070, -ey - .034) * s(r[:, 2], ze + .006, ze + .040) * (r[:, 1] > ey - .20); m = m * s(_seam(r), .004, .034); return r + (v - r) * m[:, None]
def person(sex, k=1.0): v = base(sex); return pose(v, arms(v, k, sex))
def skin_matrices(sex, k): v = base(sex); return pose(v, arms(v, k, sex), True)

VARIANT = {}
def use(sex, face, hair=None):
    """選臉型（0-5）與髮型名稱"""
    import looks
    k = looks.FACES[sex][int(face)]; FACE[sex] = k['face']; MIX[sex] = k.get('mix', 0.); VARIANT[sex] = {**k, 'tag': str(face), 'hair': hair}
