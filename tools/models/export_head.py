"""頭部模組：六張臉＋六款髮型＋共用髮絲貼圖，輸出成一個 out/{sex}_head.json。用法：python3 export_head.py male"""
import sys, json, base64, pickle, struct, numpy as np, body, looks, bake, hairstyles, bl
from PIL import Image
from build import head
from parts import grid, orient, Part
from export import pack, reduce, webp
import garment as g
S = 2048; CW, CH = 512, 1024; FX, FY = CW / 596, CH / 1198
def cell(k): return (k % 4) * CW, (k // 4) * CH
X6, Y6 = cell(6); X7, Y7 = cell(7); CAP = (X7 + 8, Y7 + 8, 300, 90); TIE = (X7 + 330, Y7 + 8, 20, 20); EYE = (1856, 796, 192, 76)
eyeat = lambda k: (X7 + 8, Y7 + 120 + k * 148)
def remap(k, uv, name):
    if name == 'face': x, y = cell(k); return uv * [FX, FY] + [x, y]
    x, y = eyeat(k); return (uv - EYE[:2]) * 1.9 + [x, y]
def resample(G, m):
    n = len(G); t = np.linspace(0, n - 1, m); i = np.minimum(t.astype(int), n - 2); f = (t - i)[:, None, None]; return G[i] * (1 - f) + G[i + 1] * f
def skirt(p):
    """臉的外緣往脖子裡面多伸一小圈，和身體的接縫才不會透出一條線"""
    t = np.asarray(p['t']); E = {}
    for k, q in enumerate(t):
        for a in range(3): e = (int(q[a]), int(q[(a + 1) % 3])); E[e] = (k, a)
    V, n = p['v'], p['n']; add_v, add_n, add_t, add_u, ix = [], [], [], [], {}; mz = V[:, 2].max() - .06
    B = [(e, x) for e, x in E.items() if (e[1], e[0]) not in E and not (V[e[0], 2] > mz and abs(V[e[0], 0]) < .04)]; out = {}
    for (i, j), (k, a) in B: c = V[t[k][(a + 2) % 3]]; d = (V[i] + V[j]) / 2 - c; ed = V[j] - V[i]; ed = ed / (np.linalg.norm(ed) + 1e-9); d = d - ed * (d @ ed); d /= np.linalg.norm(d) + 1e-9; [out.setdefault(q, []).append(d) for q in (i, j)]
    for q, ds in out.items(): d = np.mean(ds, 0); d /= np.linalg.norm(d) + 1e-9; ix[q] = len(V) + len(add_v); add_v.append(V[q] + d * .005 - n[q] * .0012); add_n.append(n[q])
    for (i, j), (k, a) in B: u = p['uv'][k]; ui, uj = u[a], u[(a + 1) % 3]; add_t += [[j, i, ix[i]], [j, ix[i], ix[j]]]; add_u += [[uj, ui, ui], [uj, ui, uj]]
    p['v'] = np.vstack([V, add_v]); p['n'] = np.vstack([n, add_n]); p['t'] = np.vstack([t, add_t]); p['uv'] = np.concatenate([p['uv'], np.array(add_u, float)])
def run(sex):
    C = np.zeros((S, S, 4), np.uint8); C[..., 3] = 255; N = np.zeros((S, S, 3), np.uint8); N[:] = [128, 128, 255]; R = np.zeros((S, S, 3), np.uint8); R[:] = [0, 120, 0]; geo = []; V = None
    for k in range(6):
        d = pickle.load(open(f'out/{sex}_f{k}_low.pkl', 'rb')); V = d['V']; im = [Image.open(f'out/{sex}_f{k}_{q}.png') for q in ('color', 'normal', 'orm')]
        for A, i in zip((C, N, R), im):
            x, y = cell(k); A[y:y + CH, x:x + CW] = np.asarray(i.crop((0, 0, 596, 1198)).resize((CW, CH), Image.LANCZOS)); x, y = eyeat(k); w, h = int(EYE[2] * 1.9), int(EYE[3] * 1.9); A[y:y + h, x:x + w] = np.asarray(i.crop((EYE[0], EYE[1], EYE[0] + EYE[2], EYE[1] + EYE[3])).resize((w, h), Image.BICUBIC))
        for p in d['low']:
            if p['name'] == 'face': skirt(p)
            p['uv'] = remap(k, p['uv'], p['name'])
        geo.append(pack(d['low'], V, S)[:2])
        if k == 0: far = pack(reduce(d['low'], .4), V, S)[:2]
    # 髮絲
    x, y, H = bake.hair_tex((X6, Y6, CW, CH)); import scipy.ndimage as ni; bg = H[..., 3] > .02; ix = ni.distance_transform_edt(~bg, return_distances=False, return_indices=True); L = H[ix[0], ix[1], :3]; C[y:y + CH, x:x + CW] = (np.clip(np.dstack([L, H[..., 3]]), 0, 1) * 255).astype(np.uint8); gx = np.gradient(ni.gaussian_filter(L[..., 0], .7), axis=1) * 1.5; N[y:y + CH, x:x + CW] = ((np.stack([-gx, 0 * gx, np.ones_like(gx)], -1) / np.sqrt(1 + gx ** 2)[..., None] * .5 + .5) * 255).astype(np.uint8); R[y:y + CH, x:x + CW] = [0, 128, 0]
    # 頭皮薄殼貼圖與金色髮圈
    cx, cy, cw, ch = CAP; yy, xx = np.mgrid[0:ch, 0:cw]; th = xx.ravel() / cw * 2 * np.pi - np.pi; ph = yy.ravel() / ch; T = bake.paint(Part('cap', np.zeros((1, 3)), [], []), sex, V, np.stack([th, ph, 0 * th], 1), None); C[cy:cy + ch, cx:cx + cw] = (np.clip(np.dstack([T.c.reshape(ch, cw, 3), T.a.reshape(ch, cw)]), 0, 1) * 255).astype(np.uint8); R[cy:cy + ch, cx:cx + cw] = [0, 140, 0]
    tx, ty, tw, tt = TIE; C[ty - 4:ty + tt + 4, tx - 4:tx + tw + 4] = [205, 150, 62, 255] if sex == 'female' else [185, 188, 194, 255]; R[ty - 4:ty + tt + 4, tx - 4:tx + tw + 4] = [0, 80, 205]
    styles = []; hb = b''; cards = []
    for name in looks.HAIRS[sex]:
        h = head(sex); hairstyles.STYLES[name](h); cs = []
        for G, c in h.cards: cs.append((resample(G, min(len(G), 22 if name == 'boho' else 13 if name in ('perm', 'curtain') else 9 if len(G) > 6 else 6)), int(c)))
        cards.append(cs); styles.append(h)
    allp = np.vstack([v[:, :3] for v, _ in geo] + [G.reshape(-1, 3) for cs in cards for G, _ in cs]); lo, hi = allp.min(0) - .01, allp.max(0) + .01; q = lambda p: np.round((np.asarray(p) - lo) / (hi - lo) * 65535).astype('<u2')
    blob = b''; faces = []; hairs = []
    def mesh(v, i):
        nonlocal blob
        n = len(v); a = np.zeros(n, dtype=[('p', '<u2', 3), ('uv', '<u2', 2), ('n', 'i1', 3), ('k', 'u1'), ('b', 'u1', 2), ('w', 'u1'), ('_', 'u1')]); a['p'] = q(v[:, :3]); a['uv'] = np.round(v[:, 6:8].clip(0, 1) * 65535); a['n'] = np.round(v[:, 3:6] / (np.linalg.norm(v[:, 3:6], axis=1, keepdims=True) + 1e-9) * 127); a['b'] = v[:, 8:10]; a['w'] = np.round(v[:, 10] * 255); a['k'] = v[:, 11]
        r = [len(blob), n, len(i)]; blob += a.tobytes() + np.asarray(i).astype('<u2').tobytes(); blob += b'\0' * (-len(blob) % 4); return r
    faces = [mesh(*x) for x in geo]; farface = mesh(*far)
    def simple(p, name, paint): n = g.normals(p.v, p.f); t = np.array([[f[0], f[j], f[j + 1]] for f in p.f for j in range(1, len(f) - 1)]); u = np.array([[c[0], c[j], c[j + 1]] for c in p.uv for j in range(1, len(c) - 1)], float); return mesh(*pack([dict(name=name, paint=paint, rigid=None, v=p.v, t=t, uv=u, n=n)], V, S)[:2])
    h = styles[0]; na, nb = 40, 15; G = []
    for j in range(nb): G.append([(lambda r, n: r + n * ((.0085 if sex == 'female' else .0070) * np.interp(j, [0, nb - 4, nb - 1], [1, 1, .05])))(*h.scalp(i / na * 2 * np.pi - np.pi, max(.02, float(h.line(i / na * 2 * np.pi - np.pi)) * j / (nb - 1) * .985))) for i in range(na + 1)])
    v, f, uv = grid(np.array(G), CAP); cap = simple(orient(Part('cap', v, f, uv)), 'cap', 'cap'); tie = None
    from build import tube
    er = [dict(p, uv=np.full_like(p['uv'], 0) + [TIE[0] + 10, TIE[1] + 10]) for p in pickle.load(open(f'out/{sex}_body_low.pkl', 'rb'))['low'] if p['name'] == 'earring']; ring = mesh(*pack(er, V, S)[:2])
    for s, cs in zip(styles, cards):
        off = len(blob); 
        for G, c in cs: blob += struct.pack('BB', len(G), c) + q(G).tobytes()
        blob += b'\0' * (-len(blob) % 4); e = None
        if hasattr(s, 'tie'): th = np.linspace(0, 2 * np.pi, 15)[:-1]; e = simple(tube(s.tie + np.stack([np.cos(th) * .016, np.sin(th) * .0165, -.022 + 0 * th], 1), .0048, TIE, 'tie', True, 6), 'tie', 'gold')
        hairs.append([off, len(cs), *(e or [])]); print(sex, 'cards', len(cs), 'tris', sum((len(G) - 1) * 4 for G, _ in cs))
    J = body.joints(V); tex = dict(color=webp(Image.fromarray(C), S, 80, True), normal=webp(Image.fromarray(N), 1024, 80), orm=webp(Image.fromarray(R), 512, 78)); Image.fromarray(C).save(f'out/{sex}_head_color.png'); print({k: len(t) // 1024 for k, t in tex.items()}, 'mesh', len(blob) // 1024)
    json.dump(dict(min=lo.round(5).tolist(), max=hi.round(5).tolist(), faces=faces, far=farface, cap=cap, ring=ring, covered=[i for i, k in enumerate(looks.HAIRS[sex]) if k in ('layered', 'bob', 'hush', 'kitty', 'boho')], hairs=hairs, strands=[X6 / S, Y6 / S, CW / S, CH / S], center=[0, round(float(h.cx[1]), 4), round(float(h.cx[2]), 4)], mesh=base64.b64encode(blob).decode(), **{k: base64.b64encode(t).decode() for k, t in tex.items()}), open(f'out/{sex}_head.json', 'w'))
if __name__ == '__main__':
    for s in sys.argv[1:]: run(s)
