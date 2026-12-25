// 店員模型：真人比例、會彎手肘與膝蓋。外型由 tools/models 的程式產生（人體取自 MakeHuman，CC0），
// 衣服皺褶與車線烘焙成貼圖；這裡只負責載入、換膚色髮色、換識別證與帽子。
import * as THREE from "three";
import { createStaffMotion, type ActId, type Gait } from "./staffMotion";

export type BadgeTier = "gold" | "silver" | "bronze";
/** face 臉型 0–5、style 髮型 0–5：同性別內可任意混搭；省略時依 seed 決定 */
export interface StaffLook { skin: string; hair: string; female: boolean; face?: number; style?: number }
type V3 = [number, number, number];
export interface StaffModelData {
  min: V3; max: V3; bones: Record<string, number[]>; lods: number[][];
  mesh: string; color: string; normal: string; orm: string;
}
/** 頭部：六張臉、六款髮型（只存髮束的骨架，載入後才長成髮片）、共用髮絲貼圖 */
export interface StaffHeadData {
  min: V3; max: V3; faces: number[][]; far: number[]; cap: number[]; ring: number[]; covered: number[]; hairs: number[][];
  strands: number[]; center: V3;
  mesh: string; color: string; normal: string; orm: string;
}
export interface StaffModelSet { body: StaffModelData; head: StaffHeadData }
/** 髮色：黑茶棕、冷霧棕、紅茶棕、奶茶棕、霧灰棕、雲霧米灰 */
export const STAFF_HAIR_MALE = ["#2b221e", "#5d4c42", "#6b3a2b", "#a5835f", "#7d7773", "#cfc4b0"];
/** 髮色：黑茶棕、柔棕、紅茶棕、霧玫瑰棕、奶茶棕、霧莓果棕 */
export const STAFF_HAIR_FEMALE = ["#2b221e", "#7d5f49", "#75392a", "#86605c", "#b8967a", "#6e4049"];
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

const BONES = ["root", "head", "armL", "foreL", "armR", "foreR", "thighL", "shinL", "footL", "thighR", "shinR", "footR", "chest"] as const;
type BoneName = typeof BONES[number];
const PARENT: Record<BoneName, BoneName | null> = {
  root: null, chest: "root", head: "chest", armL: "chest", foreL: "armL", armR: "chest", foreR: "armR",
  thighL: "root", shinL: "thighL", footL: "shinL", thighR: "root", shinR: "thighR", footR: "shinR",
};

interface Loaded { data: StaffModelData; bytes: Uint8Array; material: THREE.MeshStandardMaterial; head: StaffHeadData; headBytes: Uint8Array; headMaterial: THREE.MeshStandardMaterial; geo: Map<string, THREE.BufferGeometry>; base: (THREE.BufferGeometry | null)[]; inverses: THREE.Matrix4[] }
const loaded: Partial<Record<Sex, Loaded>> = {};
let loading: Promise<void> | null = null;

function bytesOf(base64: string): Uint8Array {
  const s = atob(base64), out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i += 1) out[i] = s.charCodeAt(i);
  return out;
}
// 上傳後就釋放解壓縮的圖（2048 圖每張 16MB）；顯示卡重置時從模型檔重新解開
const released: { texture: THREE.Texture; decode: () => Promise<ImageBitmap> }[] = [];
export async function restoreStaffTextures(): Promise<void> {
  await Promise.all(released.map(async ({ texture, decode }) => { texture.image = await decode(); texture.needsUpdate = true; }));
}
async function textureOf(base64: string, srgb: boolean): Promise<THREE.Texture> {
  const setup = (t: THREE.Texture) => {
    t.flipY = false; t.anisotropy = 4; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true;
    return t;
  };
  try {
    const blob = new Blob([bytesOf(base64) as BlobPart], { type: "image/webp" });
    const decode = () => createImageBitmap(blob, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
    const texture = setup(new THREE.Texture(await decode()));
    texture.onUpdate = () => { (texture.image as ImageBitmap | null)?.close(); texture.source.data = null; };
    released.push({ texture, decode });
    return texture;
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
async function materialOf(d: { color: string; normal: string; orm: string }): Promise<THREE.MeshStandardMaterial> {
  const [map, normalMap, orm] = await Promise.all([textureOf(d.color, true), textureOf(d.normal, false), textureOf(d.orm, false)]);
  const material = new THREE.MeshStandardMaterial({
    map, normalMap, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1,
    vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide,
  });
  material.userData.shared = true;
  return material;
}
async function prepare(sex: Sex, { body, head }: StaffModelSet): Promise<void> {
  const [material, headMaterial] = await Promise.all([materialOf(body), materialOf(head)]);
  const inverses = BONES.map((b) => { const p = boneAt(body, b); return new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z); });
  loaded[sex] = { data: body, bytes: bytesOf(body.mesh), material, head, headBytes: bytesOf(head.mesh), headMaterial, geo: new Map(), base: [null, null], inverses };
}
/** 載入兩個模型。失敗時回傳 false，由場景改用舊的簡單模型 */
export function loadStaffModels(fetchData: () => Promise<Record<Sex, StaffModelSet>>): Promise<boolean> {
  loading ??= fetchData().then(async (d) => { await prepare("male", d.male); await prepare("female", d.female); });
  return loading.then(() => true, () => { loading = null; return false; });
}
// 腰部關節不在模型檔裡，載入時補上：骨盆與肩膀才能反向轉動
const CHEST = BONES.indexOf("chest");
const boneAt = (d: StaffModelData, b: string) => b === "chest"
  ? new THREE.Vector3(0, d.bones.root![1]! + (d.bones.armL![1]! - d.bones.root![1]!) * 0.27, 0) : new THREE.Vector3(...(d.bones[b] as V3));

interface Raw { pos: Float32Array; nor: Int8Array; uv: Float32Array; si: Uint8Array; sw: Uint8Array; kind: Uint8Array; idx: Uint16Array }
/** 解開壓縮過的網格：位置、法線、貼圖座標、骨頭權重 */
function unpack(bytes: Uint8Array, min: V3, max: V3, off: number, n: number, ni: number, waist: number, arms: number[] | null = null): Raw {
  const view = new DataView(bytes.buffer, bytes.byteOffset), stride = 18;
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), nor = new Int8Array(n * 3);
  const si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), kind = new Uint8Array(n);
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
    // 垂在手邊的衣襬在模型裡綁到了手臂，舉手時會被扯起來：離前臂太遠的布料改回跟著身體
    if (arms && kind[i] === 0 && pos[i * 3 + 1]! < arms[1]! + 0.03) for (let k = 0; k < 2; k += 1) if (si[i * 4 + k]! >= 2 && si[i * 4 + k]! <= 5) {
      const t = Math.max(0, Math.min(1, (arms[1]! - pos[i * 3 + 1]!) / (arms[1]! - arms[4]!)));
      const x = Math.abs(pos[i * 3]!) - arms[0]! - (arms[3]! - arms[0]!) * t, z = pos[i * 3 + 2]! - arms[2]! - (arms[5]! - arms[2]!) * t;
      if (Math.hypot(x, z) > 0.058) si[i * 4 + k] = 0;
    }
    // 腰部以上原本跟著骨盆的部分，改跟著胸口
    const t = Math.max(0, Math.min(1, (pos[i * 3 + 1]! - waist + 0.06) / 0.13)), up = t * t * (3 - 2 * t);
    for (let k = 0; k < 2; k += 1) if (si[i * 4 + k] === 0 && up > 0) {
      const w = Math.round(sw[i * 4 + k]! * up);
      si[i * 4 + 2 + k] = CHEST; sw[i * 4 + 2 + k] = w; sw[i * 4 + k]! -= w;
    }
  }
  const start = off + n * stride, idx = new Uint16Array(ni);
  for (let i = 0; i < ni; i += 1) idx[i] = view.getUint16(start + i * 2, true);
  return { pos, nor, uv, si, sw, kind, idx };
}
function toGeometry(r: Raw): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(r.pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(r.nor, 3, true));
  g.setAttribute("uv", new THREE.BufferAttribute(r.uv, 2));
  g.setAttribute("skinIndex", new THREE.BufferAttribute(r.si, 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(r.sw, 4, true));
  g.setIndex(new THREE.BufferAttribute(r.idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.35);
  g.userData.kind = r.kind;
  return g;
}
/** 髮束骨架長成髮片。遠看時只取一半的節點 */
function growHair(h: StaffHeadData, bytes: Uint8Array, off: number, count: number, far: boolean, rim: number): Raw & { hidden: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset), cols = far ? [0, 3] : [0, 1.5, 3];
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], show: number[] = [], hide: number[] = [];
  const [sx, sy, sw0, sh] = h.strands as [number, number, number, number], [cx, cy, cz] = h.center;
  let o = off;
  for (let c = 0; c < count; c += 1) {
    const rows = view.getUint8(o), code = view.getUint8(o + 1), strand = code & 127, at = o + 2;
    o = at + rows * 24;
    const get = (r: number, q: number, k: number) => h.min[k]! + (view.getUint16(at + r * 24 + q * 6 + k * 2, true) / 65535) * (h.max[k]! - h.min[k]!);
    const pick: number[] = [];
    for (let r = 0; r < rows; r += far ? 2 : 1) pick.push(r);
    if (pick[pick.length - 1] !== rows - 1) pick.push(rows - 1);
    const first = pos.length / 3;
    for (const r of pick) for (const q of cols) {
      const a = Math.floor(q), b = Math.ceil(q), p = [0, 1, 2].map((k) => (get(r, a, k) + get(r, b, k)) / 2) as V3;
      pos.push(...p);
      uv.push(sx + ((strand + 0.02 + (q / 3) * 0.96) / 8) * sw0, sy + (r / (rows - 1)) * sh * 0.995);
      // 受光跟著頭形走，加一點髮片自己的弧度，才不會一片片反光
      const n = new THREE.Vector3(p[0] - cx, Math.max(0, p[1] - cy), p[2] - cz).normalize();
      const e = new THREE.Vector3(get(r, 3, 0) - get(r, 0, 0), get(r, 3, 1) - get(r, 0, 1), get(r, 3, 2) - get(r, 0, 2)).normalize();
      n.addScaledVector(e, (q / 3 - 0.5) * 0.3).normalize();
      if (code & 128) {   // 順著髮流受光，捲度才有明暗
        const u = Math.max(0, r - 1), d = Math.min(rows - 1, r + 1);
        const f = new THREE.Vector3(get(d, a, 0) - get(u, a, 0), get(d, a, 1) - get(u, a, 1), get(d, a, 2) - get(u, a, 2)).normalize();
        n.addScaledVector(f, -0.85 * n.dot(f)).normalize();
      }
      nor.push(Math.round(n.x * 127), Math.round(n.y * 127), Math.round(n.z * 127));
    }
    const w = cols.length;
    for (let r = 0; r < pick.length - 1; r += 1) for (let q = 0; q < w - 1; q += 1) {
      const i = first + r * w + q, list = Math.max(pos[i * 3 + 1]!, pos[(i + w) * 3 + 1]!) > rim ? hide : show;   // 帽子遮住的部分
      // 面的正反跟著頭形朝外，否則雙面材質會把法線翻到背光側
      const v = (j: number, k: number) => pos[j * 3 + k]!, ax = v(i + w, 0) - v(i, 0), ay = v(i + w, 1) - v(i, 1), az = v(i + w, 2) - v(i, 2);
      const bx = v(i + 1, 0) - v(i, 0), by = v(i + 1, 1) - v(i, 1), bz = v(i + 1, 2) - v(i, 2);
      const out = (ay * bz - az * by) * nor[i * 3]! + (az * bx - ax * bz) * nor[i * 3 + 1]! + (ax * by - ay * bx) * nor[i * 3 + 2]!;
      if (out >= 0) list.push(i, i + w, i + 1, i + 1, i + w, i + w + 1); else list.push(i, i + 1, i + w, i + 1, i + w + 1, i + w);
    }
  }
  const n = pos.length / 3, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4);
  for (let i = 0; i < n; i += 1) { si[i * 4] = 1; sw[i * 4] = 255; }
  return { pos: new Float32Array(pos), nor: new Int8Array(nor), uv: new Float32Array(uv), si, sw, kind: new Uint8Array(n).fill(2), idx: new Uint16Array([...show, ...hide]), hidden: hide.length };
}
/** 戴帽子時，帽緣附近的頭髮往頭上貼，收進帽子裡 */
function tuckHair(pos: Float32Array, fit: number[]): void {
  const [y, z, rx, rz] = fit as [number, number, number, number];
  for (let i = 0; i < pos.length; i += 3) {
    const t = Math.max(0, Math.min(1, (pos[i + 1]! - y + 0.062) / 0.058)), k = t * t * (3 - 2 * t);
    const e = Math.hypot(pos[i]! / (rx + 0.011), (pos[i + 2]! - z) / (rz + 0.009));
    if (k <= 0 || e <= 1) continue;
    const s = 1 + (1 / e - 1) * k;
    pos[i]! *= s; pos[i + 2] = z + (pos[i + 2]! - z) * s;
  }
}
function merge(list: Raw[]): Raw {
  const verts = list.reduce((n, r) => n + r.kind.length, 0);
  const out: Raw = {
    pos: new Float32Array(verts * 3), nor: new Int8Array(verts * 3), uv: new Float32Array(verts * 2), si: new Uint8Array(verts * 4), sw: new Uint8Array(verts * 4),
    kind: new Uint8Array(verts), idx: new Uint16Array(list.reduce((n, r) => n + r.idx.length, 0)),
  };
  let at = 0, base = 0;
  for (const r of list) {
    out.pos.set(r.pos, base * 3); out.nor.set(r.nor, base * 3); out.uv.set(r.uv, base * 2); out.si.set(r.si, base * 4); out.sw.set(r.sw, base * 4); out.kind.set(r.kind, base);
    for (let i = 0; i < r.idx.length; i += 1) out.idx[at + i] = r.idx[i]! + base;
    at += r.idx.length; base += r.kind.length;
  }
  return out;
}
function baseGeometry(m: Loaded, lod: number): THREE.BufferGeometry {
  const [off, n, ni] = m.data.lods[lod]! as [number, number, number];
  return m.base[lod] ??= toGeometry(unpack(m.bytes, m.data.min, m.data.max, off, n, ni, boneAt(m.data, "chest").y, [...m.data.bones.foreL!, ...m.data.bones.handL!]));
}
const FACE_COUNT = 6, STYLE_COUNT = 6;
/** 場上的店員網格；換分店久了會累積很多張臉，沒人用的就清掉 */
const live = new Set<THREE.SkinnedMesh>(), KEEP = 260;
function sweep(m: Loaded): void {
  if (m.geo.size < KEEP) return;
  const used = new Set([...live].map((s) => s.geometry.userData.group as string | undefined));
  for (const [k, g] of m.geo) if (g.userData.group && !used.has(g.userData.group as string)) { g.dispose(); m.geo.delete(k); }
}
/** 臉＋頭皮＋頭髮合成一個網格，每人只多一次繪製 */
function headBase(m: Loaded, lod: number, face: number, style: number, hat: boolean): THREE.BufferGeometry {
  const key = `head|${lod}|${face}|${style}|${hat ? 1 : 0}`, hit = m.geo.get(key);
  if (hit) return hit;
  const h = m.head, b = m.headBytes, part = (a: number[]) => unpack(b, h.min, h.max, a[0]!, a[1]!, a[2]!, boneAt(m.data, "chest").y);
  const skin = part(lod ? h.far : h.faces[face]!);
  if (lod && face) for (let i = 0; i < skin.kind.length; i += 1) {   // 遠看共用同一張臉的網格，只換貼圖位置
    if (skin.kind[i] === 1) { skin.uv[i * 2]! += (face % 4) * 0.25; skin.uv[i * 2 + 1]! += Math.floor(face / 4) * 0.5; }
    else skin.uv[i * 2 + 1]! += (face * 148) / 2048;
  }
  const [off, count, ...tie] = h.hairs[style]! as [number, number, ...number[]], hair = growHair(h, b, off, count, lod === 1, m.data.bones.fit![0]! + 0.026);
  if (hat) tuckHair(hair.pos, m.data.bones.fit!);
  const list = [skin, part(h.cap)];
  if (tie.length) list.push(part(tie));
  if (!lod && !h.covered.includes(style)) list.push(part(h.ring));   // 頭髮蓋住耳朵的款式不畫耳環
  const g = toGeometry(merge([...list, hair]));
  g.userData.hidden = hair.hidden; g.userData.shared = true; g.userData.group = key;
  sweep(m); m.geo.set(key, g);
  return g;
}
/** 同一個模型換膚色、髮色、識別證顏色；只有顏色屬性不同，其餘共用 */
function tinted(m: Loaded, sex: Sex, key: string, base: THREE.BufferGeometry, look: StaffLook, tier: BadgeTier, hat: boolean): THREE.BufferGeometry {
  let g = m.geo.get(key);
  if (g) return g;
  const kind = base.userData.kind as Uint8Array, white = [1, 1, 1];
  const target = new THREE.Color(look.skin), from = new THREE.Color(SKIN_BASE[sex]), hair = new THREE.Color(look.hair), metal = new THREE.Color(TIER[tier]);
  // 深色頭髮保留一點亮度，髮絲才看得出來
  const tints = [white, [target.r / from.r, target.g / from.g, target.b / from.b], [hair.r * 2.5 + 0.02, hair.g * 2.5 + 0.02, hair.b * 2.5 + 0.02], [metal.r, metal.g, metal.b]];
  const col = new Float32Array(kind.length * 3);
  for (let i = 0; i < kind.length; i += 1) col.set(tints[kind[i]!] ?? white, i * 3);
  g = new THREE.BufferGeometry();
  for (const k of ["position", "normal", "uv", "skinIndex", "skinWeight"]) g.setAttribute(k, base.getAttribute(k));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setIndex(base.index); g.boundingSphere = base.boundingSphere; g.userData.shared = true; g.userData.group = base.userData.group;
  // 頭頂的髮束排在索引最後，戴帽子時不畫，頭髮就不會穿出帽子
  if (hat) g.setDrawRange(0, base.index!.count - ((base.userData.hidden as number | undefined) ?? 0));
  m.geo.set(key, g);
  return g;
}

export interface UniformPerson {
  group: THREE.Group; body: THREE.Group;
  legL: THREE.Mesh; legR: THREE.Mesh; armL: THREE.Mesh; armR: THREE.Mesh;
  walkPhase: number;
  setUniformRole: (role: string | null) => void;
  /** 每格更新姿勢：依實際移動走路；站定時做 act，手上拿著 carry 時邊走邊拿 */
  act: (dt: number, act: ActId | null, carry: ActId | null) => void;
  gait: () => Gait;
  setDetail: (distance: number) => void;
  /** 換成另一位員工的外觀（可換男女），動作與骨架沿用 */
  setLook: (look: StaffLook, seed: number) => void;
}
/** 等著長頭髮、換外觀的店員。每格只做一位，換班時多人同時上場也不會頓一下 */
const waiting = new Set<() => void>();
export function pumpStaffModels(limit = 1): void {
  for (const build of waiting) { if (limit <= 0) return; limit -= 1; waiting.delete(build); build(); }
}
const HIDDEN = new THREE.BufferGeometry(); HIDDEN.userData.shared = true;
export function makeUniformPerson(look: StaffLook, seed: number, hats: (role: string, fit: number[]) => THREE.Object3D | null): UniformPerson {
  let sex: Sex = look.female ? "female" : "male";
  const group = new THREE.Group(), body = new THREE.Group();
  group.add(body);
  const bones = Object.fromEntries(BONES.map((b) => [b, new THREE.Bone()])) as Record<BoneName, THREE.Bone>;
  for (const b of BONES) { const p = PARENT[b]; if (p) bones[p].add(bones[b]); else body.add(bones[b]); }
  // 遊戲其他程式會轉動 legL 等物件的父節點，所以在骨頭底下放一個空網格當作把手
  const handle = (b: BoneName) => { const h = new THREE.Mesh(HIDDEN); h.visible = false; bones[b].add(h); return h; };
  const resize = () => group.scale.setScalar(SCALE * (0.975 + (seed % 5) * 0.0125));
  resize();
  const pick = (v: number | undefined, n: number, auto: number) => (((v ?? auto) % n) + n) % n;
  const faceOf = () => pick(look.face, FACE_COUNT, seed), styleOf = () => pick(look.style, STYLE_COUNT, seed * 5 + Math.floor(seed / 6));
  let role: string | null = null, meshes: THREE.SkinnedMesh[] = [], hat: THREE.Object3D | null = null, detail = 0, wanted = 0;
  const hatCache = new Map<string, THREE.Object3D | null>();
  const motion = createStaffMotion(group, body, bones);
  let rigged = "";
  const refresh = () => { if (loaded[sex]) waiting.add(build); };
  const build = () => {
    const m = loaded[sex];
    if (!m || (role === null && !group.visible)) return;   // 沒上場的店員先不長頭髮，省記憶體與載入時間
    if (!meshes.length) {
      for (const b of BONES) { const at = boneAt(m.data, b), p = PARENT[b]; if (p) at.sub(boneAt(m.data, p)); bones[b].position.copy(at); }
      const skeleton = new THREE.Skeleton(BONES.map((b) => bones[b]), m.inverses);
      meshes = [0, 1, 2, 3].map((i) => {   // 0、1＝身體近／遠，2、3＝頭部近／遠
        const lod = i % 2, s = new THREE.SkinnedMesh(HIDDEN, i < 2 ? m.material : m.headMaterial);
        s.bind(skeleton, new THREE.Matrix4()); s.castShadow = lod === 0; s.visible = lod === detail; // 遠處的人不投影
        s.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.5); // 固定範圍，省下每人逐點計算
        body.add(s); live.add(s); return s;
      });
    }
    if (rigged !== `${sex}|${seed}`) { rigged = `${sex}|${seed}`; motion.setRig((b) => boneAt(m.data, b), sex === "female", seed); }
    if (hat) hat.visible = false;
    const k = role ?? "";
    if (!hatCache.has(k)) { const h = role ? hats(role, m.data.bones.fit!) : null; if (h) { h.position.sub(boneAt(m.data, "head")); bones.head.add(h); } hatCache.set(k, h); }
    hat = hatCache.get(k) ?? null;
    if (hat) hat.visible = true;
    const covers = Boolean(hat && hat.userData.covers);
    detail = wanted;
    const tier = badgeTierOf(role), face = faceOf(), style = styleOf();
    meshes.forEach((s, i) => {
      const lod = i % 2;
      s.visible = lod === detail;
      if (lod !== detail) return;
      s.geometry = i < 2 ? tinted(m, sex, `${lod}|${look.skin}|${tier}`, baseGeometry(m, lod), look, tier, false)
        : tinted(m, sex, `${lod}|${face}|${style}|${look.skin}|${look.hair}|${covers ? 1 : 0}`, headBase(m, lod, face, style, covers), look, tier, covers);
    });
  };
  refresh();
  if (!loaded[sex]) void loading?.then(refresh, () => undefined);
  return {
    group, body, legL: handle("thighR"), legR: handle("thighL"), armL: handle("armR"), armR: handle("armL"), walkPhase: Math.random() * 6,
    setUniformRole(next) { if (next === role && meshes.length) return; role = next; refresh(); },
    setLook(next, nextSeed) {
      const to: Sex = next.female ? "female" : "male";
      look = next; seed = nextSeed; resize();
      if (to !== sex) {   // 男女的骨架位置與頭圍不同：網格與帽子重做
        for (const s of meshes) { body.remove(s); live.delete(s); s.skeleton.dispose(); }
        for (const h of hatCache.values()) if (h) bones.head.remove(h);
        meshes = []; hat = null; hatCache.clear(); sex = to;
      }
      refresh();
    },
    setDetail(distance) {
      const next = distance > (wanted ? 15 : 18) ? 1 : 0;   // 留一點緩衝，站在交界處才不會來回換
      if (next === wanted) return;
      wanted = next; refresh();
    },
    act(dt, act, carry) { motion.update(dt, act, carry); },
    gait: () => motion.gait(),
  };
}
