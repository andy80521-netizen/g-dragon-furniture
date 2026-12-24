// 店員模型：真人比例、會彎手肘與膝蓋。外型由 tools/models 的程式產生（人體取自 MakeHuman，CC0），
// 衣服皺褶與車線烘焙成貼圖；這裡只負責載入、換膚色髮色、換識別證與帽子。
import * as THREE from "three";

export type BadgeTier = "gold" | "silver" | "bronze";
export interface StaffLook { skin: string; hair: string; female: boolean }
type V3 = [number, number, number];
export interface StaffModelData {
  min: V3; max: V3; bones: Record<string, number[]>; lods: number[][];
  mesh: string; color: string; normal: string; orm: string;
}
type Sex = "male" | "female";

const SCALE = 1.17;                       // 模型以公尺製作，放大到遊戲裡其他人的身高
const SKIN_BASE: Record<Sex, string> = { male: "#d9a283", female: "#e2ad90" };
const TIER: Record<BadgeTier, string> = { gold: "#e0ae45", silver: "#cfd4da", bronze: "#a8795a" };
/** 識別證與掛繩：店長與總部金色、門市與餐廳銀色、後勤與工廠古銅色 */
export function badgeTierOf(role: string | null): BadgeTier {
  if (!role) return "silver";
  if (role === "boss" || role === "manager" || role.startsWith("hq")) return "gold";
  return ["sales", "cashier", "service", "chef", "server"].includes(role) ? "silver" : "bronze";
}

const BONES = ["root", "head", "armL", "foreL", "armR", "foreR", "thighL", "shinL", "footL", "thighR", "shinR", "footR"] as const;
type BoneName = typeof BONES[number];
const PARENT: Record<BoneName, BoneName | null> = {
  root: null, head: "root", armL: "root", foreL: "armL", armR: "root", foreR: "armR",
  thighL: "root", shinL: "thighL", footL: "shinL", thighR: "root", shinR: "thighR", footR: "shinR",
};

interface Loaded { data: StaffModelData; bytes: Uint8Array; material: THREE.MeshStandardMaterial; geo: Map<string, THREE.BufferGeometry>; base: (THREE.BufferGeometry | null)[]; inverses: THREE.Matrix4[] }
const loaded: Partial<Record<Sex, Loaded>> = {};
let loading: Promise<void> | null = null;

function bytesOf(base64: string): Uint8Array {
  const s = atob(base64), out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i += 1) out[i] = s.charCodeAt(i);
  return out;
}
async function textureOf(base64: string, srgb: boolean): Promise<THREE.Texture> {
  const setup = (t: THREE.Texture) => {
    t.flipY = false; t.anisotropy = 4; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true;
    return t;
  };
  try {
    const blob = new Blob([bytesOf(base64) as BlobPart], { type: "image/webp" });
    return setup(new THREE.Texture(await createImageBitmap(blob, { premultiplyAlpha: "none", colorSpaceConversion: "none" })));
  } catch {
    // 不支援 createImageBitmap 選項的瀏覽器改用一般圖片
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(setup(new THREE.Texture(image)));
      image.onerror = () => reject(new Error("店員貼圖載入失敗"));
      image.src = `data:image/webp;base64,${base64}`;
    });
  }
}
async function prepare(sex: Sex, data: StaffModelData): Promise<void> {
  const [map, normalMap, orm] = await Promise.all([textureOf(data.color, true), textureOf(data.normal, false), textureOf(data.orm, false)]);
  const material = new THREE.MeshStandardMaterial({
    map, normalMap, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1,
    vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide,
  });
  material.userData.shared = true;
  const inverses = BONES.map((b) => { const p = boneAt(data, b); return new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z); });
  loaded[sex] = { data, bytes: bytesOf(data.mesh), material, geo: new Map(), base: [null, null], inverses };
}
/** 載入兩個模型。失敗時回傳 false，由場景改用舊的簡單模型 */
export function loadStaffModels(fetchData: () => Promise<Record<Sex, StaffModelData>>): Promise<boolean> {
  loading ??= fetchData().then(async (d) => { await prepare("male", d.male); await prepare("female", d.female); });
  return loading.then(() => true, () => { loading = null; return false; });
}
const boneAt = (d: StaffModelData, b: string) => new THREE.Vector3(...(d.bones[b] as V3));

/** 解開壓縮過的網格：位置、法線、貼圖座標、骨頭權重 */
function baseGeometry(m: Loaded, lod: number): THREE.BufferGeometry {
  const hit = m.base[lod];
  if (hit) return hit;
  const [off, n, ni] = m.data.lods[lod]! as [number, number, number], view = new DataView(m.bytes.buffer, m.bytes.byteOffset);
  const { min, max } = m.data, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), nor = new Int8Array(n * 3);
  const si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), kind = new Uint8Array(n), stride = 18;
  for (let i = 0; i < n; i += 1) {
    const o = off + i * stride;
    for (let k = 0; k < 3; k += 1) {
      pos[i * 3 + k] = min[k]! + (view.getUint16(o + k * 2, true) / 65535) * (max[k]! - min[k]!);
      nor[i * 3 + k] = view.getInt8(o + 10 + k);
    }
    uv[i * 2] = view.getUint16(o + 6, true) / 65535; uv[i * 2 + 1] = view.getUint16(o + 8, true) / 65535;
    kind[i] = view.getUint8(o + 13);
    si[i * 4] = view.getUint8(o + 14); si[i * 4 + 1] = view.getUint8(o + 15);
    sw[i * 4] = view.getUint8(o + 16); sw[i * 4 + 1] = 255 - sw[i * 4]!;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3, true));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4, true));
  const start = off + n * stride, idx = new Uint16Array(ni);
  for (let i = 0; i < ni; i += 1) idx[i] = view.getUint16(start + i * 2, true);
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, max[1] / 2, 0), max[1] * 0.75);
  g.userData.kind = kind;
  m.base[lod] = g;
  return g;
}
/** 同一個模型換膚色、髮色、識別證顏色；只有顏色屬性不同，其餘共用 */
function geometryFor(m: Loaded, sex: Sex, lod: number, look: StaffLook, tier: BadgeTier, hat: boolean): THREE.BufferGeometry {
  const key = `${lod}|${look.skin}|${look.hair}|${tier}|${hat ? 1 : 0}`;
  let g = m.geo.get(key);
  if (g) return g;
  const base = baseGeometry(m, lod), kind = base.userData.kind as Uint8Array, white = [1, 1, 1];
  const target = new THREE.Color(look.skin), from = new THREE.Color(SKIN_BASE[sex]), hair = new THREE.Color(look.hair), metal = new THREE.Color(TIER[tier]);
  // 深色頭髮保留一點亮度，髮絲才看得出來
  const tints = [white, [target.r / from.r, target.g / from.g, target.b / from.b], [hair.r * 3.4 + 0.02, hair.g * 3.4 + 0.02, hair.b * 3.4 + 0.02], [metal.r, metal.g, metal.b]];
  const col = new Float32Array(kind.length * 3);
  for (let i = 0; i < kind.length; i += 1) col.set(tints[kind[i]!] ?? white, i * 3);
  g = new THREE.BufferGeometry();
  for (const k of ["position", "normal", "uv", "skinIndex", "skinWeight"]) g.setAttribute(k, base.getAttribute(k));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setIndex(base.index); g.boundingSphere = base.boundingSphere; g.userData.shared = true;
  // 頭頂的髮束排在索引最後，戴帽子時不畫，頭髮就不會穿出帽子
  if (hat) g.setDrawRange(0, base.index!.count - (m.data.lods[lod]![3] ?? 0));
  m.geo.set(key, g);
  return g;
}

export interface UniformPerson {
  group: THREE.Group; body: THREE.Group;
  legL: THREE.Mesh; legR: THREE.Mesh; armL: THREE.Mesh; armR: THREE.Mesh;
  walkPhase: number;
  setUniformRole: (role: string | null) => void;
  /** 走路時膝蓋與手肘跟著彎，站著時有輕微呼吸起伏 */
  flex: (moving: boolean, dt: number) => void;
  setDetail: (distance: number) => void;
}
const HIDDEN = new THREE.BufferGeometry(); HIDDEN.userData.shared = true;
export function makeUniformPerson(look: StaffLook, seed: number, hats: (role: string, fit: number[]) => THREE.Object3D | null): UniformPerson {
  const sex: Sex = look.female ? "female" : "male";
  const group = new THREE.Group(), body = new THREE.Group();
  group.add(body);
  const bones = Object.fromEntries(BONES.map((b) => [b, new THREE.Bone()])) as Record<BoneName, THREE.Bone>;
  for (const b of BONES) { const p = PARENT[b]; if (p) bones[p].add(bones[b]); else body.add(bones[b]); }
  // 遊戲其他程式會轉動 legL 等物件的父節點，所以在骨頭底下放一個空網格當作把手
  const handle = (b: BoneName) => { const h = new THREE.Mesh(HIDDEN); h.visible = false; bones[b].add(h); return h; };
  const size = SCALE * (0.975 + (seed % 5) * 0.0125);
  group.scale.setScalar(size);
  let role: string | null = null, meshes: THREE.SkinnedMesh[] = [], hat: THREE.Object3D | null = null, detail = 0;
  const hatCache = new Map<string, THREE.Object3D | null>();
  const refresh = () => {
    const m = loaded[sex];
    if (!m) return;
    if (!meshes.length) {
      for (const b of BONES) { const at = boneAt(m.data, b), p = PARENT[b]; if (p) at.sub(boneAt(m.data, p)); bones[b].position.copy(at); }
      const skeleton = new THREE.Skeleton(BONES.map((b) => bones[b]), m.inverses);
      meshes = [0, 1].map((lod) => {
        const s = new THREE.SkinnedMesh(HIDDEN, m.material);
        s.bind(skeleton, new THREE.Matrix4()); s.castShadow = true; s.visible = lod === detail;
        s.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.5); // 固定範圍，省下每人逐點計算
        body.add(s); return s;
      });
    }
    if (hat) hat.visible = false;
    const k = role ?? "";
    if (!hatCache.has(k)) { const h = role ? hats(role, m.data.bones.fit!) : null; if (h) { h.position.sub(boneAt(m.data, "head")); bones.head.add(h); } hatCache.set(k, h); }
    hat = hatCache.get(k) ?? null;
    if (hat) hat.visible = true;
    const covers = Boolean(hat && hat.userData.covers);
    meshes.forEach((s, lod) => { s.geometry = geometryFor(m, sex, lod, look, badgeTierOf(role), covers); });
  };
  refresh();
  if (!loaded[sex]) void loading?.then(refresh, () => undefined);
  let bend = 0, time = seed;
  return {
    group, body, legL: handle("thighR"), legR: handle("thighL"), armL: handle("armR"), armR: handle("armL"), walkPhase: Math.random() * 6,
    setUniformRole(next) { role = next; refresh(); },
    setDetail(distance) {
      const next = distance > 17 ? 1 : 0;
      if (next === detail) return;
      detail = next; meshes.forEach((s, lod) => { s.visible = lod === detail; });
    },
    flex(moving, dt) {
      time += dt; bend += ((moving ? 1 : 0) - bend) * Math.min(1, dt * 8);
      for (const [t, s, f] of [["thighL", "shinL", "footL"], ["thighR", "shinR", "footR"]] as const) {
        const a = bones[t].rotation.x;                     // 負值＝腿往前
        const lift = Math.max(0, 0.18 - a * 0.9);
        bones[s].rotation.x = bend * (0.08 + lift * 0.9) + (a < -0.7 ? -a * 0.95 : 0); // 坐下時小腿垂直
        bones[f].rotation.x = bend * Math.max(-0.2, Math.min(0.25, -a * 0.35));
      }
      for (const [u, f] of [["armL", "foreL"], ["armR", "foreR"]] as const) {
        const a = bones[u].rotation.x;
        bones[f].rotation.x = -0.10 - bend * (0.18 + Math.max(0, -a) * 0.5) + Math.sin(time * 1.3) * 0.012;
      }
      bones.head.rotation.x = Math.sin(time * 0.9) * 0.012; bones.head.rotation.y = (1 - bend) * Math.sin(time * 0.37 + seed) * 0.12;
    },
  };
}
