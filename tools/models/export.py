import pickle, sys, json, base64, io, numpy as np, body, garment as g, drape, bl, bpy
from PIL import Image
from bake import keep_seams
BN = ['root', 'head', 'armL', 'foreL', 'armR', 'foreR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']
def groups():
    M = np.zeros((len(body.V), len(BN)))
    for i, b in enumerate(body.ORDER):
        s = b[-1] if b[-2:] in ('.L', '.R') else ''; n = b.split('.')[0]
        if n.startswith(('neck02', 'neck03', 'head', 'jaw', 'eye', 'orbic', 'ocul', 'leva', 'temp', 'spec', 'riso', 'oris', 'tong')): k = 'head'
        elif n.startswith('upperarm'): k = 'arm' + s
        elif n.startswith(('lowerarm', 'wrist', 'finger', 'metacarpal')): k = 'fore' + s
        elif n.startswith('upperleg'): k = 'thigh' + s
        elif n.startswith('lowerleg'): k = 'shin' + s
        elif n.startswith(('foot', 'toe')): k = 'foot' + s
        else: k = 'root'
        M[:, BN.index(k)] += body.W[:, i]
    return M
GW = groups()
def weights(low, V):
    idx = np.unique(np.concatenate([body.F[i] for i in np.where(np.isin(body.G, ['body', 'helper-tights']))[0]])); kd = drape.KDTree(len(idx)); [kd.insert(V[i], int(i)) for i in idx]; kd.balance(); out = []
    for p in low:
        n = len(p['v']); w = np.zeros((n, len(BN)))
        if p['name'] in ('strapw', 'watch'): w[:, BN.index('foreL')] = 1
        elif p['rigid']: w[:, BN.index(p['rigid'])] = 1
        elif p['name'] in ('hair', 'cap', 'eye', 'lash', 'mouth', 'face', 'ears', 'tie', 'earring'): w[:, 1] = 1
        elif p['name'] in ('badge', 'clip', 'lanyard', 'belt', 'necklace', 'tee', 'collar', 'crest', 'tag'): w[:, 0] = 1
        else:
            for i, q in enumerate(p['v']):
                r = kd.find_n(q, 8); k = np.array([1 / (d + .006) ** 2 for _, _, d in r]); w[i] = (GW[[j for _, j, _ in r]] * k[:, None]).sum(0) / k.sum()
            if p['name'] == 'shirt':
                for s in 'LR': j = BN.index('thigh' + s); w[:, 0] += w[:, j] * .75; w[:, j] *= .25; j = BN.index('fore' + s); w[:, BN.index('arm' + s)] += w[:, j]; w[:, j] = 0
                w[:, 0] += w[:, 1]; w[:, 1] = 0
            if p['name'] == 'pants':
                for a in ('armL', 'armR', 'foreL', 'foreR'): w[:, 0] += w[:, BN.index(a)]; w[:, BN.index(a)] = 0
                for s in 'LR': j = BN.index('foot' + s); w[:, BN.index('shin' + s)] += w[:, j]; w[:, j] = 0
            if p['name'] in ('pocket', 'flap', 'strap', 'buckle', 'tip') and p['v'][:, 1].mean() < .9: s = 'L' if p['v'][:, 0].mean() > 0 else 'R'; w[:] = 0; w[:, BN.index('thigh' + s)] = 1
        if p['name'] == 'buckle' and p['v'][:, 1].mean() > .9: w[:] = 0; w[:, 0] = 1
        if p['name'] in ('shirt', 'pants'):   # 權重抹勻，走路時褲襠與腋下才不會扯破
            from scipy.sparse import coo_matrix
            key = np.unique(p['v'].round(5), axis=0, return_inverse=True)[1].ravel(); m = key.max() + 1; e = np.vstack([p['t'][:, [0, 1]], p['t'][:, [1, 2]], p['t'][:, [2, 0]]]); a, b = key[e[:, 0]], key[e[:, 1]]; M = coo_matrix((np.ones(2 * len(a)), (np.r_[a, b], np.r_[b, a])), (m, m)).tocsr(); M.data[:] = 1; D = np.maximum(np.asarray(M.sum(1)).ravel(), 1); u = np.zeros((m, w.shape[1])); u[key] = w
            for _ in range(7 if p['name'] == 'pants' else 3): u = .5 * u + .5 * (M @ u) / D[:, None]
            w = u[key]
        # 只留最大的兩個
        o = np.argsort(-w, 1)[:, :2]; ww = np.take_along_axis(w, o, 1); ww /= ww.sum(1, keepdims=True); out.append((o, ww[:, 0]))
    return out
KIND = lambda p: {'skin': 1, 'hair': 2, 'cap': 2, 'tier': 3, 'lanyard': 3, 'badge': 3}.get(p['paint'], 0)
def pack(low, V, A=2048):
    W = weights(low, V); rows = {}; vs = []; idx = []
    top = body.joints(V)['eye.L____head'][1] + .035; hat = []
    for p, (o, w) in zip(low, W):
        k = KIND(p)
        for t, u in zip(p['t'], p['uv']):
            hid = p['name'] == 'hair' and p['v'][t][:, 1].max() > top
            for i, c in zip(t, u):
                key = (id(p), int(i), round(float(c[0]) * 4), round(float(c[1]) * 4))
                if key not in rows: rows[key] = len(vs); vs.append((*p['v'][i], *p['n'][i], c[0] / A, c[1] / A, o[i][0], o[i][1], w[i], k))
                (hat if hid else idx).append(rows[key])
    return np.array(vs), np.array(idx + hat, np.uint32), len(hat)
def reduce(low, f):
    out = []
    for p in low:
        q = dict(p)
        if p['name'] in ('lash', 'necklace', 'earring', 'lace', 'buckle', 'tip', 'strap', 'clip', 'shoecollar', 'tie'): continue
        if p['name'] == 'hair': n = len(p['t']); keep = np.arange(n) ; r = .42
        else: r = {'face': .5, 'hands': .34, 'shirt': .36, 'pants': .34, 'collar': .6, 'armL': 1, 'armR': 1}.get(p['name'], f)
        if len(p['t']) > 30:
            bl.reset(); o = bl.mesh('d', p['v'], [list(map(int, t)) for t in p['t']]); me = o.data; me.uv_layers.new(name='uv'); me.uv_layers[0].data.foreach_set('uv', p['uv'].astype(float).ravel()); keep_seams(o, [list(map(int, t)) for t in p['t']], p['uv']); m = o.modifiers.new('d', 'DECIMATE'); m.vertex_group = 'k'; m.vertex_group_factor = 10; m.ratio = r; m.use_collapse_triangulate = True
            me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); me.calc_loop_triangles(); v = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', v); v = bl.U(v.reshape(-1, 3)); u = np.zeros(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', u); u = u.reshape(-1, 2); t = np.array([l.vertices[:] for l in me.loop_triangles]); tl = np.array([l.loops[:] for l in me.loop_triangles]); kd = drape.KDTree(len(p['v'])); [kd.insert(a, j) for j, a in enumerate(p['v'])]; kd.balance()
            q.update(v=v, t=t, uv=u[tl], n=np.array([p['n'][kd.find(a)[1]] for a in v]))
        out.append(q)
    return out
def webp(im, size, q, exact=False): b = io.BytesIO(); im = im.resize((size, size), Image.LANCZOS) if im.width != size else im; im.save(b, 'WEBP', quality=q, method=6, exact=exact, alpha_quality=80); return b.getvalue()
def run(tag, cs=2048, ns=1024):
    sex = tag; d = pickle.load(open(f'out/{sex}_low.pkl', 'rb')); V = d['V']; d['low'] = [p for p in d['low'] if p['name'] != 'earring']; J = body.joints(V); j = lambda n: J[n + '____head'].round(4).tolist()
    bones = {'root': [0, round(float(J['root____head'][1]), 4), 0], 'head': j('neck02'), 'hat': [0, round(float(V[np.unique(np.concatenate([body.F[i] for i in np.where(body.G == 'body')[0]])), 1].max()), 4), j('head')[2]]}
    bv = V[np.unique(np.concatenate([body.F[i] for i in np.where(body.G == 'body')[0]]))]; ey = J['eye.L____head'][1] + .052; q = bv[np.abs(bv[:, 1] - ey) < .008]; bones['fit'] = [round(float(x), 4) for x in (ey, (q[:, 2].max() + q[:, 2].min()) / 2, q[:, 0].max(), (q[:, 2].max() - q[:, 2].min()) / 2, bones['hat'][1])]
    for s in 'LR': bones.update({'arm' + s: j(f'upperarm01.{s}'), 'fore' + s: j(f'lowerarm01.{s}'), 'hand' + s: j(f'finger3-1.{s}'), 'thigh' + s: j(f'upperleg01.{s}'), 'shin' + s: j(f'lowerleg01.{s}'), 'foot' + s: j(f'foot.{s}')})
    blob = b''; lods = []
    allv = np.vstack([p['v'] for p in d['low']]); lo, hi = allv.min(0) - .02, allv.max(0) + .02
    for low in (d['low'], reduce(d['low'], .4)):
        v, i, nh = pack(low, V); n = len(v); a = np.zeros(n, dtype=[('p', '<u2', 3), ('uv', '<u2', 2), ('n', 'i1', 3), ('k', 'u1'), ('b', 'u1', 2), ('w', 'u1'), ('_', 'u1')]); a['p'] = np.round((v[:, :3] - lo) / (hi - lo) * 65535); a['uv'] = np.round(v[:, 6:8].clip(0, 1) * 65535); a['n'] = np.round(v[:, 3:6] / (np.linalg.norm(v[:, 3:6], axis=1, keepdims=True) + 1e-9) * 127); a['b'] = v[:, 8:10]; a['w'] = np.round(v[:, 10] * 255); a['k'] = v[:, 11]
        lods.append([len(blob), n, len(i), nh]); blob += a.tobytes() + i.astype('<u2').tobytes(); blob += b'\0' * (-len(blob) % 4); assert n < 65536; print(sex, 'verts', n, 'tris', len(i) // 3)
    im = Image.open(f'out/{sex}_color.png'); tex = dict(color=webp(im, cs, 82), normal=webp(Image.open(f'out/{sex}_normal.png'), ns, 84), orm=webp(Image.open(f'out/{sex}_orm.png'), 512, 80)); print({k: len(t) // 1024 for k, t in tex.items()}, 'mesh', len(blob) // 1024)
    json.dump(dict(min=lo.round(5).tolist(), max=hi.round(5).tolist(), bones=bones, lods=lods, mesh=base64.b64encode(blob).decode(), **{k: base64.b64encode(t).decode() for k, t in tex.items()}), open(f'out/{sex}.json', 'w'))
if __name__ == '__main__':
    for s in sys.argv[1:]: run(s)
