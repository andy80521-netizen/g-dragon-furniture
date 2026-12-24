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
def morphed(sex):
    v = V + target(f'macrodetails/asian-{sex}-young') * .75 + target(f'macrodetails/caucasian-{sex}-young') * .25
    for n, w in ((f'universal-{sex}-young-averagemuscle-averageweight', .55), (f'universal-{sex}-young-averagemuscle-minweight', .45)):
        v += target('macrodetails/' + n) * w
    v += target(f'macrodetails/proportions/{sex}-young-averagemuscle-averageweight-idealproportions') * .8
    for n, w in FACE[sex].items():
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
def base(sex):
    v = morphed(sex) * .1; bi = np.unique(np.concatenate([F[i] for i in np.where(G == 'body')[0]])); v[:, 1] -= v[bi, 1].min(); return v * ({'male': 1.80, 'female': 1.68}[sex] / v[bi, 1].max())
def person(sex, k=1.0): v = base(sex); return pose(v, arms(v, k, sex))
def skin_matrices(sex, k): v = base(sex); return pose(v, arms(v, k, sex), True)
