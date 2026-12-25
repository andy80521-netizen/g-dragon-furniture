// 各職位的帽子：靠帽子就能認出職位。尺寸依模型頭圍（fit）計算，和制服同一套黑金配色。
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type P2 = [scale: number, y: number];
const PI = Math.PI, BLACK = "#1d1d21", GOLD = "#cf9f3c";
/** 頭圍資料：帽緣高度、頭中心 z、左右半徑、前後半徑、頭頂高度 */
type Fit = [y: number, z: number, rx: number, rz: number, top: number];

function paint(g: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const c = new THREE.Color(color), n = g.getAttribute("position").count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 1) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  g.deleteAttribute("uv");
  return g;
}
/** 橢圓旋轉面；wave 讓半徑隨角度起伏（廚師帽打褶、毛帽羅紋） */
function shell(f: Fit, profile: P2[], color: string, wave?: (theta: number, v: number) => number, seg = 40): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [], rows = profile.length;
  profile.forEach(([s, y], j) => {
    for (let i = 0; i <= seg; i += 1) {
      const t = (i / seg) * PI * 2, w = s * (1 + (wave ? wave(t, j / (rows - 1)) : 0));
      pos.push(Math.sin(t) * (f[2] + 0.017) * w, f[0] + y, f[1] + Math.cos(t) * (f[3] + 0.014) * w);
    }
  });
  for (let j = 0; j < rows - 1; j += 1) for (let i = 0; i < seg; i += 1) {
    const a = j * (seg + 1) + i, b = a + seg + 1;
    idx.push(a, a + 1, b + 1, a, b + 1, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // 接縫處的法線兩邊取平均，才不會有一條線
  const n = g.getAttribute("normal") as THREE.BufferAttribute;
  for (let j = 0; j < rows; j += 1) {
    const a = j * (seg + 1), b = a + seg, v = new THREE.Vector3().fromBufferAttribute(n, a).add(new THREE.Vector3().fromBufferAttribute(n, b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z);
  }
  return paint(g, color);
}
/** 圓滑的帽身：rim 帽口、h 高度、square 越大頂越平 */
function dome(h: number, rim = 1, square = 2.4, from = -0.012): P2[] {
  const out: P2[] = [[rim * 0.985, from]];
  for (let i = 0; i <= 12; i += 1) { const a = (i / 12) * (PI / 2); out.push([rim * Math.cos(a) ** (2 / square), h * Math.sin(a) ** (2 / square)]); }
  return out;
}
/** 帽舌：前方弧形、兩側往下彎 */
function brim(f: Fit, len: number, color: string, drop = 0.018, half = 1.12, y = 0): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [], n = 20, m = 5, side = (up: number) => {
    const base = pos.length / 3;
    for (let j = 0; j <= m; j += 1) for (let i = 0; i <= n; i += 1) {
      const t = -half + (2 * half * i) / n, k = j / m, reach = len * Math.cos((t / half) * (PI / 2)) ** 0.55 * k;
      const x = Math.sin(t) * (f[2] + 0.018), z = Math.cos(t) * (f[3] + 0.015);
      pos.push(x + Math.sin(t) * reach * 0.35, f[0] + y - drop * k - (x / 0.09) ** 2 * 0.016 * k + up, f[1] + z + reach);
    }
    for (let j = 0; j < m; j += 1) for (let i = 0; i < n; i += 1) {
      const a = base + j * (n + 1) + i, b = a + n + 1;
      if (up > 0) idx.push(a, b, b + 1, a, b + 1, a + 1); else idx.push(a, b + 1, b, a, a + 1, b + 1);
    }
  };
  side(0.0016); side(-0.0016);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return paint(g, color);
}
/** 金色小雛菊別針 */
function pin(at: THREE.Vector3, facing: THREE.Vector3, r: number, petal = GOLD, core = BLACK): THREE.BufferGeometry[] {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), facing.clone().normalize()), out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 11; i += 1) {
    const a = (i / 11) * PI * 2, g = new THREE.SphereGeometry(r * 0.42, 8, 5);
    g.scale(0.52, 1, 0.22); g.translate(0, r * 0.6, 0); g.rotateZ(a); g.applyQuaternion(q); g.translate(at.x, at.y, at.z);
    out.push(paint(g, petal));
  }
  const c = new THREE.SphereGeometry(r * 0.3, 10, 7); c.scale(1, 1, 0.55); c.applyQuaternion(q); c.translate(at.x, at.y, at.z);
  out.push(paint(c, core));
  return out;
}
const front = (f: Fit, y: number, s = 1, out = 0.001) => new THREE.Vector3(0, f[0] + y, f[1] + (f[3] + 0.014) * s + out);
const FORWARD = new THREE.Vector3(0, 0.12, 1);
const ring = (f: Fit, y0: number, y1: number, color: string, s = 1.012) => shell(f, [[s * 0.99, y0], [s, y0 + 0.001], [s, y1 - 0.001], [s * 0.99, y1]], color);

function cap(f: Fit, color: string, emblem = true): THREE.BufferGeometry[] {
  const h = f[4] - f[0] + 0.032, out = [shell(f, dome(h, 1.02, 2.25), color), brim(f, 0.072, color), ring(f, -0.012, -0.004, GOLD, 1.03)];
  const b = new THREE.SphereGeometry(0.006, 8, 6); b.translate(0, f[0] + h, f[1]); out.push(paint(b, GOLD));
  if (emblem) out.push(...pin(front(f, 0.045, 0.975), new THREE.Vector3(0, 0.28, 1), 0.019));
  return out;
}
function hardHat(f: Fit, color: string): THREE.BufferGeometry[] {
  const h = f[4] - f[0] + 0.05, out = [shell(f, dome(h, 1.1, 2.3, -0.004), color), brim(f, 0.045, color, 0.012, 1.25, 0.002)];
  out.push(shell(f, [[1.09, -0.006], [1.2, -0.010], [1.205, -0.007], [1.1, 0.002]], color));
  for (const x of [-0.026, 0, 0.026]) { // 頂部補強肋
    const pts = Array.from({ length: 13 }, (_, i) => { const a = -1.15 + (2.3 * i) / 12, k = 1 - (x / 0.1) ** 2 * 0.5; return new THREE.Vector3(x, f[0] + h * Math.cos(a) ** 0.87 * k + 0.0005, f[1] + Math.sin(a) * (f[3] + 0.014) * 1.1 * 0.985); });
    out.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0055, 6), color));
  }
  out.push(...pin(front(f, 0.042, 1.075), new THREE.Vector3(0, 0.2, 1), 0.017, "#ffffff", BLACK));
  return out;
}
function headset(f: Fit): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [], r = f[2] + 0.022, ear = f[0] - 0.062, top = f[4] + 0.021, z = f[1] - 0.012;
  const arc = Array.from({ length: 17 }, (_, i) => { const a = -PI / 2 + (PI * i) / 16; return new THREE.Vector3(Math.sin(a) * r, ear + (top - ear) * Math.cos(a) ** 0.8, z); });
  out.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arc), 32, 0.0046, 8), "#18181b"));
  for (const s of [1, -1]) {
    const pad = new THREE.CylinderGeometry(0.025, 0.027, 0.016, 20); pad.rotateZ(PI / 2); pad.translate(s * (r - 0.002), ear, z); out.push(paint(pad, "#18181b"));
    const plate = new THREE.CylinderGeometry(0.016, 0.016, 0.004, 18); plate.rotateZ(PI / 2); plate.translate(s * (r + 0.007), ear, z); out.push(paint(plate, GOLD));
  }
  const mic = new THREE.CatmullRomCurve3([[r, ear - 0.01, z + 0.012], [r - 0.004, ear - 0.045, z + 0.05], [r - 0.028, ear - 0.066, z + 0.098], [0.026, ear - 0.066, f[1] + f[3] + 0.026]].map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  out.push(paint(new THREE.TubeGeometry(mic, 20, 0.0022, 6), "#18181b"));
  const tip = new THREE.SphereGeometry(0.0075, 10, 8); tip.translate(0.024, ear - 0.066, f[1] + f[3] + 0.026); out.push(paint(tip, "#0c0c0e"));
  return out;
}
const HATS: Record<string, { covers: boolean; make: (f: Fit) => THREE.BufferGeometry[] }> = {
  // 銷售：斜戴貝雷帽
  sales: { covers: true, make: (f) => {
    const g = shell(f, [[1.0, -0.008], [1.03, 0.006], [1.28, 0.022], [1.4, 0.036], [1.34, 0.054], [1.02, 0.072], [0.5, 0.083], [0.02, 0.086]], BLACK);
    const p = pin(new THREE.Vector3(0.052, f[0] + 0.012, f[1] + (f[3] + 0.014) * 0.98), new THREE.Vector3(0.5, 0.1, 1), 0.015);
    return [g, ring(f, -0.010, 0.002, "#121215", 1.02), ...p].map((q) => { q.translate(0, -f[0], -f[1]); q.rotateZ(-0.16); q.rotateX(-0.06); q.translate(0.006, f[0] + 0.006, f[1]); return q; });
  } },
  // 收銀：金邊鴨舌帽；司機：黑色鴨舌帽
  cashier: { covers: true, make: (f) => [...cap(f, "#f0ede6"), brim(f, 0.074, BLACK, 0.0185, 1.12, 0.0024)] },
  driver: { covers: true, make: (f) => cap(f, BLACK) },
  service: { covers: false, make: headset },
  // 倉庫：羅紋毛帽
  warehouse: { covers: true, make: (f) => {
    const rib = (t: number) => Math.sin(t * 34) * 0.012, h = f[4] - f[0] + 0.042;
    return [shell(f, dome(h, 1.03, 2.2, 0.01), "#26262b", rib, 136), shell(f, [[1.02, -0.022], [1.075, -0.020], [1.085, 0.002], [1.075, 0.026], [1.02, 0.029]], "#303037", rib, 136), ...pin(front(f, 0.003, 1.085), FORWARD, 0.013)];
  } },
  assembly: { covers: true, make: (f) => hardHat(f, "#f0b71f") },
  // 警衛：大盤帽
  security: { covers: true, make: (f) => [
    ring(f, -0.012, 0.026, "#121215", 1.03), ring(f, 0.022, 0.027, GOLD, 1.045), shell(f, [[1.03, 0.026], [1.2, 0.040], [1.33, 0.058], [1.31, 0.066], [1.1, 0.070], [0.6, 0.074], [0.02, 0.076]], BLACK),
    brim(f, 0.052, "#0b0b0d", 0.026, 1.05), ...pin(front(f, 0.044, 1.2), new THREE.Vector3(0, -0.2, 1), 0.019)] },
  // 清潔：漁夫帽
  cleaning: { covers: true, make: (f) => [shell(f, [...dome(f[4] - f[0] + 0.030, 1.03, 3.2, 0)].reverse().concat([[1.12, -0.012], [1.36, -0.034], [1.365, -0.037], [1.11, -0.016]]).reverse(), "#2a2a30"), ring(f, 0.0, 0.010, "#eceae4", 1.045), ...pin(front(f, 0.030, 1.02), FORWARD, 0.014)] },
  // 廚師：打褶高帽
  chef: { covers: true, make: (f) => [ring(f, -0.012, 0.052, "#f6f4ef", 1.03), ring(f, -0.012, -0.006, GOLD, 1.036),
    shell(f, [[1.03, 0.050], [1.12, 0.062], [1.27, 0.098], [1.30, 0.128], [1.18, 0.156], [0.86, 0.172], [0.45, 0.178], [0.02, 0.174]], "#fbfaf6", (t, v) => Math.sin(t * 15) * 0.045 * Math.sin(PI * Math.min(1, v * 1.15)), 120), ...pin(front(f, 0.020, 1.035), FORWARD, 0.014)] },
  // 餐廳服務：報童帽
  server: { covers: true, make: (f) => [shell(f, [[1.0, -0.010], [1.05, 0.004], [1.22, 0.022], [1.26, 0.036], [1.16, 0.056], [0.8, 0.074], [0.4, 0.081], [0.02, 0.083]], "#2a2a30", (t, v) => (Math.abs(Math.sin(t * 4)) - 0.6) * 0.03 * v, 64), brim(f, 0.045, "#202025", 0.018, 1.0, 0.004), ...pin(new THREE.Vector3(0.045, f[0] + 0.012, f[1] + (f[3] + 0.014) * 1.02), new THREE.Vector3(0.4, 0.1, 1), 0.012)] },
  designer: { covers: true, make: (f) => hardHat(f, "#e889ab") }, developer: { covers: true, make: (f) => hardHat(f, "#2a9d8f") },
  production: { covers: true, make: (f) => hardHat(f, "#e07b1a") }, manufacturing: { covers: true, make: (f) => hardHat(f, "#26262b") },
  tester: { covers: true, make: (f) => hardHat(f, "#f2f0ea") },
};
let material: THREE.MeshStandardMaterial | null = null;
const cache = new Map<string, THREE.BufferGeometry>();
/** 店長與總部不戴帽，靠金色識別證與掛繩分辨 */
export function makeStaffHat(role: string, fit: number[]): THREE.Object3D | null {
  const spec = HATS[role];
  if (!spec) return null;
  const f = fit as Fit, key = `${role}|${f.join()}`;
  let g = cache.get(key);
  if (!g) {
    g = mergeGeometries(spec.make(f).map((q) => { const p = q.index ? q.toNonIndexed() : q; p.deleteAttribute("uv"); return p; }))!;
    g.userData.shared = true; cache.set(key, g);
  }
  if (!material) { material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.05, side: THREE.DoubleSide }); material.userData.shared = true; }
  const mesh = new THREE.Mesh(g, material);
  mesh.castShadow = true; mesh.userData.covers = spec.covers;
  return mesh;
}
