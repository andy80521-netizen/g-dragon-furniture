import ctypes, sys, numpy as np, body, bl, bpy, garment as g
from mathutils.kdtree import KDTree
L = ctypes.CDLL('./xpbd.so'); fp = lambda a: a.ctypes.data_as(ctypes.c_void_p)
def body_sdf(v, h=.005, band=.06, noarm=False, skip=None):
    lw = g.wsum('lowerarm02', 'wrist', 'finger', 'metacarpal'); fs = [f for f in (body.F[i] for i in np.where(body.G == 'body')[0]) if not (noarm and lw[f].mean() > .3) and not (skip is not None and skip[f].mean() > .5)]; T = np.array([[f[0], f[i], f[i + 1]] for f in fs for i in range(1, len(f) - 1)], np.int32)
    n = g.normals(v, fs).astype(np.float32); u = np.unique(T); org = (v[u].min(0) - .08).astype(np.float32); dim = (np.ceil((v[u].max(0) + .08 - org) / h)).astype(np.int32); out = np.zeros(int(dim[0]) * int(dim[1]) * int(dim[2]), np.float32)
    L.sdf(fp(v.astype(np.float32).copy(order='C')), fp(n.copy(order='C')), len(T), fp(T), fp(org), ctypes.c_float(h), fp(dim), ctypes.c_float(band), fp(out)); return out, dim, org, h
def subdiv(v, f, attrs, n=2):
    """線性細分；attrs 一起內插。原頂點保持在最前面"""
    v = np.array(v, float); a = np.array(attrs, float)
    for _ in range(n):
        e = {}; nv = [*v]; na = [*a]; nf = []
        def mid(i, j):
            k = (min(i, j), max(i, j))
            if k not in e: e[k] = len(nv); nv.append((nv[i] + nv[j]) / 2); na.append((na[i] + na[j]) / 2)
            return e[k]
        for q in f:
            m = [mid(q[i], q[(i + 1) % len(q)]) for i in range(len(q))]
            if len(q) == 3: nf += [[q[0], m[0], m[2]], [q[1], m[1], m[0]], [q[2], m[2], m[1]], m]
            else:
                c = len(nv); nv.append(np.mean([nv[i] for i in q], 0)); na.append(np.mean([na[i] for i in q], 0))
                nf += [[q[i], m[i], c, m[i - 1]] for i in range(len(q))]
        v, a, f = np.array(nv), np.array(na), nf
    return v, f, a
def cons(rest, f, grow, ks, kb):
    E, R, K = [], [], []; seen = set(); opp = {}
    def add(i, j, k, s=1.):
        q = (min(i, j), max(i, j))
        if q in seen: return
        seen.add(q); E.append(q); R.append(np.linalg.norm(rest[i] - rest[j]) * s); K.append(k)
    for q in f:
        n = len(q)
        for i in range(n):
            a, b = q[i], q[(i + 1) % n]; add(a, b, ks, 1 + grow); opp.setdefault((min(a, b), max(a, b)), []).append([x for x in q if x not in (a, b)])
        if n == 4: add(q[0], q[2], ks * 8, 1 + grow); add(q[1], q[3], ks * 8, 1 + grow)
    nb = {}
    for q in f:
        for i in range(len(q)): nb.setdefault(q[i], set()).update((q[i - 1], q[(i + 1) % len(q)]))
    for i, s in nb.items():   # 彎曲：隔一點的兩個鄰點
        s = list(s)
        if len(s) < 3: continue
        for a in range(len(s)):
            for b in range(a):
                u, w = rest[s[a]] - rest[i], rest[s[b]] - rest[i]
                if u @ w < -.8 * np.linalg.norm(u) * np.linalg.norm(w): add(s[a], s[b], kb, 1.)
    o = np.random.default_rng(1).permutation(len(E)); return np.array(E, np.int32)[o].copy(order='C'), np.array(R, np.float32)[o], np.array(K, np.float32)[o]
KW = {('shirt', 'male'): dict(grow=.01, kb=4e-5, steps=170), ('shirt', 'female'): dict(grow=.008, kb=4e-5, steps=150), ('pants', 'female'): dict(grow=.012, kb=5e-5, steps=170), ('pants', 'male'): dict(grow=.022, kb=2.5e-5, steps=170), ('tee', 'male'): dict(grow=.02, kb=2e-5, steps=60), ('tee', 'female'): dict(grow=.012, kb=2e-5, steps=60)}
def run(sex, name, **o):
    k = {**KW[(name, sex)], **o}; V0, V1 = body.person(sex, 0), body.person(sex, 1); P, pin = getattr(g, name)(sex, V0); RT = body.skin_matrices(sex, 1)
    idx = np.unique(np.concatenate(g.TI)); kd = KDTree(len(idx)); [kd.insert(V0[i], int(i)) for i in idx]; kd.balance()
    M = []
    for p in P.v:   # 用最近 6 點混合骨架矩陣，避免接縫跳動
        r = kd.find_n(p, 6); w = np.array([1 / (d + .004) ** 2 for _, _, d in r]); w /= w.sum(); M.append(np.einsum('k,kij->ij', w, RT[[i for _, i, _ in r]]))
    posed = np.einsum('vij,vj->vi', np.array(M), np.c_[P.v, np.ones(len(P.v))]); at = np.c_[pin, P.A, P.L, posed]
    rest, hf, a = subdiv(P.v, P.f, at); pin, X = a[:, 0], a[:, 3:6].astype(np.float32).copy(order='C'); E, R, K = cons(rest, hf, k['grow'], 2e-8, k['kb'])
    S, dim, org, h = body_sdf(V1, noarm=True); y = X[:, 1]; hip = body.joints(V1)['upperleg01.L____head'][1]
    mar = np.full(len(X), .006 if name != 'tee' else .004, np.float32)
    if name == 'shirt': mar += (.021 * g.smooth(-y, -g.PP[sex]['waist'] - .03, -g.PP[sex]['waist'] + .02)).astype(np.float32) + .004 * (1 - g.smooth(a[:, 1], .3, .7)).astype(np.float32)
    side = np.where((name == 'pants') & (y < hip - .1), np.sign(X[:, 0]), 0).astype(np.float32); w = np.where(pin > .5, 0, 1).astype(np.float32)
    L.sim(len(X), fp(X), fp(w), fp(mar), fp(side), len(E), fp(E), fp(R), fp(K), fp(S), fp(dim), fp(org), ctypes.c_float(h), k['steps'], 20, ctypes.c_float(9.8), ctypes.c_float(.004), ctypes.c_float(.35))
    nb = [set() for _ in X]                      # 解算後把布邊附近的細碎抖動抹平
    ec = {}
    for q in hf:
        for a_, b_ in zip(q, q[1:] + q[:1]): nb[a_].add(b_); nb[b_].add(a_); k_ = (min(a_, b_), max(a_, b_)); ec[k_] = ec.get(k_, 0) + 1
    bn = [set() for _ in X]
    for (a_, b_), c in ec.items():
        if c == 1: bn[a_].add(b_); bn[b_].add(a_)
    w_ = np.array([1. if b else 0. for b in bn])
    for _ in range(5): w_ = np.maximum(w_, .75 * np.array([max(w_[list(n)]) if n else 0 for n in nb]))
    X = X.astype(float)
    for it in range(12):
        m_ = np.array([X[list(b if b else n)].mean(0) for b, n in zip(bn, nb)]); X += (m_ - X) * (w_ * (.5 if it % 2 == 0 else -.47))[:, None]
    np.save(f'out/{sex}_{name}.npy', dict(rest=P.v, cage=P.f, hv=X.astype(float), hf=hf, hrest=rest), allow_pickle=True); print(sex, name, len(X), len(E), np.isnan(X).sum(), flush=True)
if __name__ == '__main__':
    for n in sys.argv[2].split(','): run(sys.argv[1], n)
