// 台北店黑金夜景內裝：天花板燈帶、落地窗夜景、台北 101 圓台、雛菊牆、霓虹、中島與休息區。
// 只加裝飾，不移動原本的家具與服務位置。發光的零件合成一個，地板倒影用同一份零件鏡射，手機負擔小。
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { lazyCanvasTexture } from "./lazyTexture";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export interface LuxCollider { x1: number; x2: number; z1: number; z2: number }
export interface TaipeiInterior {
  /** 固定的實體零件，交給賣場的合併流程 */
  solids: THREE.Group;
  /** 發光、窗景與倒影 */
  glows: THREE.Group;
  colliders: LuxCollider[];
  environment: THREE.Texture;
  setTime: (night: number, power: boolean) => void;
  setReflections: (on: boolean) => void;
  /** 離開台北店時把專用貼圖退出顯示卡，回來會自動重新上傳 */
  releaseTextures: () => void;
  /** 顯示卡重置後重建金屬反光用的環境圖 */
  rebuildEnvironment: () => THREE.Texture;
}

const CEILING = 7.6, FLOOR = 0.03;
const GOLD = "#d6ae6c", BLACK = "#17161a", CREAM = "#e8dcc6", WARM = "#ffb765";
const NEON = { cyan: "#19d3ff", pink: "#ff2f8e", purple: "#9a4bff" };
type V3 = [number, number, number];

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, srgb = true): THREE.CanvasTexture {
  const t = lazyCanvasTexture(() => {
    const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
    const c = canvas.getContext("2d"); if (c) draw(c);
    return canvas;
  });
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const random = (seed: number) => () => { seed = (Math.imul(seed ^ (seed >>> 15), 2246822507) + 0x9e3779b9) | 0; return ((seed ^ (seed >>> 13)) >>> 0) / 4294967296; };

/** 完整花瓣的雛菊（10 瓣） */
export function paintDaisy(c: CanvasRenderingContext2D, x: number, y: number, r: number, petal = "#fbf6ea", centre = "#17161a", edge = "#c99a3f") {
  c.save(); c.translate(x, y);
  for (let i = 0; i < 10; i++) {
    c.save(); c.rotate((i / 10) * Math.PI * 2);
    c.beginPath(); c.ellipse(0, -r * 0.62, r * 0.2, r * 0.37, 0, 0, Math.PI * 2);
    c.fillStyle = petal; c.fill(); c.lineWidth = Math.max(0.8, r * 0.022); c.strokeStyle = edge; c.stroke(); c.restore();
  }
  c.beginPath(); c.arc(0, 0, r * 0.27, 0, Math.PI * 2); c.fillStyle = centre; c.fill(); c.stroke(); c.restore();
}
/** 黑金花紋：黑底或米白底的雛菊布 */
export function paintDaisyCloth(c: CanvasRenderingContext2D, s: number, base: string) {
  const light = base !== "#19181b", r = random(base.length + (light ? 3 : 11));
  c.fillStyle = base; c.fillRect(0, 0, s, s);
  for (const [x, y, k] of [[0.26, 0.28, 0.2], [0.74, 0.72, 0.2], [0.74, 0.24, 0.12], [0.24, 0.76, 0.12]] as const)
    paintDaisy(c, x * s, y * s, k * s, light ? "#1b1a1d" : "#fbf6ea", light ? GOLD : "#17161a");
  for (let i = 0; i < 26; i++) { c.fillStyle = "rgba(201,154,63,.5)"; c.fillRect(r() * s, r() * s, 1.6, 1.6); }
}
/** 倉庫紙箱：米白盒身、黑帶、金字 */
export function paintLuxBox(c: CanvasRenderingContext2D, s: number, base: string) {
  c.fillStyle = base; c.fillRect(0, 0, s, s); c.fillStyle = "#1b1a1d"; c.fillRect(s * 0.45, 0, s * 0.1, s); c.fillRect(0, s * 0.85, s, s * 0.15);
  c.fillStyle = "#b98f4a"; c.fillRect(s * 0.44, 0, s * 0.012, s); c.fillRect(s * 0.55, 0, s * 0.012, s); c.fillRect(0, s * 0.84, s, s * 0.012);
  c.fillStyle = "#e9c988"; c.font = `900 ${s * 0.072}px "Noto Sans TC", sans-serif`; c.textAlign = "center"; c.fillText("G-Dragon FURNITURE", s / 2, s * 0.95);
  paintDaisy(c, s * 0.23, s * 0.36, s * 0.17, "#1b1a1d", "#d6ae6c"); paintDaisy(c, s * 0.78, s * 0.58, s * 0.13, "#fffaf0", "#17161a");
}
/** 大理石：深底細脈，或米白底金脈 */
export function paintMarble(c: CanvasRenderingContext2D, s: number, base: string, vein: string) {
  const r = random(base.length * 97 + vein.length), dark = base === "#121114";
  c.fillStyle = base; c.fillRect(0, 0, s, s);
  for (let i = 0; i < 26; i++) {
    const x = r() * s, y = r() * s, k = s * (0.08 + r() * 0.2), g = c.createRadialGradient(x, y, 0, x, y, k);
    g.addColorStop(0, dark ? "rgba(74,64,58,.26)" : "rgba(190,170,140,.18)"); g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g; c.fillRect(x - k, y - k, k * 2, k * 2);
  }
  const line = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
    const pts: [number, number][] = [[x, y]];
    for (let i = 0; i < len; i++) { a += (r() - 0.5) * 1.15; x += Math.cos(a) * s * 0.022; y += Math.sin(a) * s * 0.022; pts.push([x, y]); if (depth && r() < 0.1) line(x, y, a + (r() - 0.5) * 2, len * 0.45, w * 0.6, depth - 1); }
    c.globalAlpha = 0.18 + r() * 0.42; c.strokeStyle = r() < 0.22 ? "#b98a48" : vein;
    for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) {
      c.beginPath(); pts.forEach(([px, py], i) => i ? c.lineTo(px + ox, py + oy) : c.moveTo(px + ox, py + oy)); c.lineWidth = w; c.stroke();
    }
    c.globalAlpha = 1;
  };
  for (let i = 0; i < 13; i++) line(r() * s, r() * s, 0.6 + (r() - 0.5) * 1.6, 16 + r() * 26, s / 512 * (0.3 + r() * r() * 1.1), 2);
}

/** 窗外的台北：同一個構圖畫日景與夜景，依遊戲時間混合 */
function paintTaipei(c: CanvasRenderingContext2D, W: number, H: number, night: boolean) {
  const M = W / 204.8, base = H - 8 * M, Y = (m: number) => base - m * M, r = random(4242);
  const sky = c.createLinearGradient(0, 0, 0, Y(1));
  (night ? [[0, "#0b1030"], [0.45, "#232a63"], [0.78, "#4b4a86"], [1, "#a8747f"]] : [[0, "#5d9bd6"], [0.6, "#a9cdea"], [1, "#e8eef0"]]).forEach(([k, v]) => sky.addColorStop(k as number, v as string));
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 46; i++) {
    const x = r() * W, y = Y(12 + r() * 36), w = (8 + r() * 26) * M, h = w * (0.05 + r() * 0.07);
    c.save(); c.translate(x, y); c.scale(1, h / w); const g = c.createRadialGradient(0, 0, 0, 0, 0, w);
    g.addColorStop(0, night ? "rgba(34,36,84,.55)" : "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(-w, -w, w * 2, w * 2); c.restore();
  }
  for (const [k, top, col] of [[0, 5.4, night ? "#2d3160" : "#93abc4"], [1, 3.9, night ? "#1d2148" : "#6d8d96"]] as const) {
    c.fillStyle = col; c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) { const u = (x / W) * Math.PI * 2; c.lineTo(x, Y(top + Math.sin(u * 3 + k) * 0.9 + Math.sin(u * 7 + k * 2) * 0.55 + Math.sin(u * 17) * 0.22)); }
    c.lineTo(W, H); c.fill();
  }
  const lights = ["#ffd48a", "#ffb35c", "#fff0cf", "#ff8f4a", "#a9d5ff"];
  const tower = (x: number, w: number, top: number, far: number) => {
    const y = Y(top), v = night ? 14 + (1 - far) * 14 : 120 + far * 70 + r() * 34;
    c.fillStyle = night ? `rgb(${v + 8},${v + 8},${v + 30})` : `rgb(${v},${v + 4},${v + 10})`; c.fillRect(x, y, w, H - y);
    if (!night) { c.fillStyle = "rgba(255,255,255,.22)"; c.fillRect(x, y, w * 0.3, H - y); }
    const step = Math.max(2.2, M * 0.36 * (1.3 - far * 0.55));
    for (let yy = y + step; yy < H; yy += step) for (let xx = x + 1.4; xx < x + w - 1.4; xx += step) {
      const on = r(); if (night ? on < 0.42 : on < 0.6) { c.globalAlpha = night ? 0.45 + r() * 0.55 : 0.22; c.fillStyle = night ? lights[(r() * 5) | 0]! : "#38506a"; c.fillRect(xx, yy, step * 0.5, step * 0.42); }
    }
    c.globalAlpha = 1;
  };
  for (let l = 0; l < 4; l++) {
    const far = 1 - l / 3;
    for (let x = -10; x < W; ) { const w = (1.1 + r() * 2.2) * M * (1.2 - far * 0.5); tower(x, w, (l === 0 ? 1.8 : l === 1 ? 0.8 : l === 2 ? -1 : -3.4) + r() * r() * (l < 2 ? 3.6 : 2.4), far); x += w + r() * 3; }
    if (night) { const g = c.createLinearGradient(0, Y(4), 0, Y(-6)); g.addColorStop(0, "rgba(255,140,70,0)"); g.addColorStop(1, "rgba(255,140,70,.1)"); c.fillStyle = g; c.fillRect(0, Y(4), W, H); }
  }
  // 台北 101
  for (const cx of [0.5 * W]) {
    const seg = (y0: number, y1: number, w0: number, w1: number) => {
      const g = c.createLinearGradient(cx - w1 * M, 0, cx + w1 * M, 0);
      (night ? ["#173a42", "#4b8f8f", "#1b3f48"] : ["#4f7f86", "#a5cfcd", "#55868c"]).forEach((v, i) => g.addColorStop(i / 2, v)); c.fillStyle = g;
      c.beginPath(); c.moveTo(cx - w0 * M, Y(y0)); c.lineTo(cx - w1 * M, Y(y1)); c.lineTo(cx + w1 * M, Y(y1)); c.lineTo(cx + w0 * M, Y(y0)); c.fill();
      c.fillStyle = night ? "#ffd79a" : "#dfeceb"; c.fillRect(cx - w1 * M, Y(y1) - 0.6, w1 * M * 2, night ? 1.8 : 1.1);
      if (night) for (let y = y0; y < y1; y += 0.22) for (let x = -w0; x < w0; x += 0.2) if (r() < 0.4) { c.globalAlpha = 0.35 + r() * 0.4; c.fillRect(cx + x * M, Y(y), 1, 0.9); }
      c.globalAlpha = 1;
    };
    if (night) { const g = c.createRadialGradient(cx, Y(8), 0, cx, Y(8), 11 * M); g.addColorStop(0, "rgba(120,215,205,.3)"); g.addColorStop(1, "rgba(120,215,205,0)"); c.fillStyle = g; c.fillRect(cx - 12 * M, Y(20), 24 * M, 26 * M); }
    seg(-5, 0.4, 1.72, 1.12);
    for (let i = 0; i < 8; i++) seg(0.4 + i * 1.18, 0.4 + (i + 1) * 1.18 - 0.06, 0.98, 1.24);
    seg(9.9, 10.5, 0.72, 0.72); seg(10.5, 11.5, 0.5, 0.42); seg(11.5, 12.1, 0.3, 0.24);
    c.fillStyle = night ? "#ffcf86" : "#8fa7ab"; c.fillRect(cx - 0.07 * M, Y(14.4), 0.14 * M, 2.4 * M);
  }
  // 高架捷運與車燈
  c.strokeStyle = night ? "#3a3440" : "#a9adb0"; c.lineWidth = 0.9 * M; c.beginPath(); c.moveTo(0, Y(-3.6)); c.bezierCurveTo(W * 0.3, Y(-2.2), W * 0.7, Y(-5), W, Y(-3.6)); c.stroke();
  if (night) for (const [o, col] of [[0.18, "#ffd9a0"], [-0.16, "#ff6a3c"]] as const) { c.strokeStyle = col; c.lineWidth = 0.13 * M; c.globalAlpha = 0.85; c.beginPath(); c.moveTo(0, Y(-3.6 + o)); c.bezierCurveTo(W * 0.3, Y(-2.2 + o), W * 0.7, Y(-5 + o), W, Y(-3.6 + o)); c.stroke(); }
  c.globalAlpha = 1;
  for (let i = 0; i < 260; i++) { const x = r() * W, y = Y(-7 + r() * 2.6), k = (0.5 + r() * 0.9) * M; c.fillStyle = night ? `rgb(${8 + r() * 14},${16 + r() * 18},${16 + r() * 12})` : `rgb(${40 + r() * 40},${84 + r() * 50},${50 + r() * 20})`; c.beginPath(); c.arc(x, y, k, 0, 7); c.fill(); }
}

const MIRROR_VERTEX = `
#ifdef MIRROR
  p.y = ${(FLOOR * 2).toFixed(3)} - p.y;
#endif
`;
const MIRROR_FRAGMENT = `
#ifdef MIRROR
  // 倒影只畫在地板上：算出視線碰到地板的位置，用那裡的深度比較，前面的家具會自然擋住
  vec3 ray = vWorld - cameraPosition; float k = (${FLOOR.toFixed(3)} - cameraPosition.y) / ray.y;
  if (k <= 0. || k >= 1.) discard;
  vec3 f = cameraPosition + ray * k; if (abs(f.x) > 90.5 || abs(f.z) > 66.) discard;
  vec4 q = viewProjection * vec4(f, 1.); gl_FragDepth = q.z / q.w * .5 + .5;
  float graze = 1. - abs(normalize(ray).y); float wave = .8 + .2 * sin(f.x * 3.1 + sin(f.z * 2.3) * 2.);
  strength = mix(.1, .7, graze * graze) * wave * exp(-(${(FLOOR).toFixed(3)} - vWorld.y) * .05);
#endif
`;

/** 賣場原有的展示牆與櫃台位置（公尺），用來加燈帶 */
export interface LuxPlaces { walls: { x: number; z: number; w: number; ry: number }[]; counters: { x: number; z: number; w: number; ry: number }[] }
export function buildTaipeiInterior(renderer: THREE.WebGLRenderer, places: LuxPlaces): TaipeiInterior {
  const solids = new THREE.Group(), glows = new THREE.Group(), colliders: LuxCollider[] = [];
  solids.name = "taipei-solids"; glows.name = "taipei-glows";
  const mats = new Map<string, THREE.MeshStandardMaterial>();
  const paint = (color: string, rough = 0.5, metal = 0) => {
    const key = `${color}${rough}${metal}`; let m = mats.get(key);
    if (!m) mats.set(key, m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
    return m;
  };
  const gold = paint(GOLD, 0.28, 0.85), black = paint(BLACK, 0.32), matte = paint("#1c1a1e", 0.75), cream = paint(CREAM, 0.85), petal = paint("#f6efe0", 0.55);
  const blackMarble = new THREE.MeshStandardMaterial({ map: canvasTexture(512, 512, (c) => paintMarble(c, 512, "#121114", "#d8c39a")), roughness: 0.2 });
  const creamMarble = new THREE.MeshStandardMaterial({ map: canvasTexture(512, 512, (c) => paintMarble(c, 512, "#efe6d6", "#b89a68")), roughness: 0.25 });
  for (const m of [blackMarble, creamMarble]) m.map!.wrapS = m.map!.wrapT = THREE.RepeatWrapping;
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = solids, rot?: V3) => {
    const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); if (rot) mesh.rotation.set(...rot); mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };
  const carpet = new THREE.MeshLambertMaterial({ color: "#1a181b" });
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, parent?: THREE.Object3D, rot?: V3) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, parent, rot);
  const soft = (w: number, h: number, d: number, r: number, m: THREE.Material, x: number, y: number, z: number, parent?: THREE.Object3D, rot?: V3) => add(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m, x, y, z, parent, rot);
  const cyl = (rt: number, rb: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 24, parent?: THREE.Object3D, rot?: V3) => add(new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y, z, parent, rot);
  const ball = (r: number, m: THREE.Material, x: number, y: number, z: number, parent?: THREE.Object3D, s: V3 = [1, 1, 1], seg = 14) => { const o = add(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)), m, x, y, z, parent); o.scale.set(...s); return o; };
  const at = (x: number, y: number, z: number, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; solids.add(g); return g; };

  // ---- 發光零件：頂點顏色可大於 1，看起來才像燈 ----
  const lit: THREE.BufferGeometry[] = [], hazeLine: THREE.BufferGeometry[] = [], hazeDot: THREE.BufferGeometry[] = [];
  const tint = (g: THREE.BufferGeometry, hex: string, power: number) => {
    const c = new THREE.Color(hex), n = g.attributes.position!.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r * power; a[i * 3 + 1] = c.g * power; a[i * 3 + 2] = c.b * power; }
    g.setAttribute("color", new THREE.BufferAttribute(a, 3)); return g;
  };
  const glow = (geo: THREE.BufferGeometry, hex: string, power: number, m?: THREE.Matrix4) => { let g = geo.index ? geo.toNonIndexed() : geo; if (m) g = g.applyMatrix4(m); g.deleteAttribute("uv"); g.deleteAttribute("normal"); lit.push(tint(g, hex, power)); };
  const place = (x: number, y: number, z: number, rot: V3 = [0, 0, 0], s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(s, s, s));
  /** 光暈片：a 邊最亮，b 邊全暗 */
  const haze = (a: THREE.Vector3[], b: THREE.Vector3[], hex: string, power: number, closed = false) => {
    const p: number[] = [], u: number[] = [], n = a.length - (closed ? 0 : 1);
    for (let i = 0; i < n; i++) { const j = (i + 1) % a.length; for (const [v, k] of [[a[i]!, 0], [a[j]!, 0], [b[j]!, 1], [a[i]!, 0], [b[j]!, 1], [b[i]!, 1]] as const) { p.push(v.x, v.y, v.z); u.push(0.5, 1 - k); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2)); hazeLine.push(tint(g, hex, power));
  };
  const spot = (x: number, y: number, z: number, size: number, hex: string, power: number, rot: V3 = [0, 0, 0]) => {
    const g = new THREE.PlaneGeometry(size, size).toNonIndexed().applyMatrix4(place(x, y, z, rot)); g.deleteAttribute("normal"); hazeDot.push(tint(g, hex, power));
  };
  const tube = (pts: THREE.Vector3[], r: number, closed = false, seg = pts.length * 2, sides = 6) => {
    const path = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) path.add(new THREE.LineCurve3(pts[i]!, pts[(i + 1) % pts.length]!));
    return new THREE.TubeGeometry(path as unknown as THREE.Curve<THREE.Vector3>, seg, r, sides, closed);
  };
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const stick = (a: V3, b: V3, hex: string, r = 0.035, power = 2.6) => {
    const p = V(...a), q = V(...b), len = p.distanceTo(q), g = new THREE.CylinderGeometry(r, r, len, 6);
    g.applyMatrix4(new THREE.Matrix4().compose(p.clone().add(q).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), q.clone().sub(p).normalize()), V(1, 1, 1))); glow(g, hex, power);
  };
  const roundRect = (cx: number, cz: number, w: number, d: number, r: number, y: number, grow = 0) => {
    const pts: THREE.Vector3[] = [], hw = w / 2 + grow, hd = d / 2 + grow, rr = r + grow;
    for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const) for (let i = 0; i <= 8; i++) { const a = (a0 + i / 8) * Math.PI / 2; pts.push(V(cx + sx * (hw - rr) + Math.cos(a) * rr, y, cz + sz * (hd - rr) + Math.sin(a) * rr)); }
    return pts;
  };
  const slab = (pts: THREE.Vector3[]) => { const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, -p.z))); return s; };

  // ================= 天花板 =================
  const ceilingMap = canvasTexture(256, 256, (c) => {
    c.fillStyle = "#121015"; c.fillRect(0, 0, 256, 256);
    c.strokeStyle = "#070608"; c.lineWidth = 3; c.strokeRect(0, 0, 256, 256);
    const g = c.createRadialGradient(128, 128, 2, 128, 128, 74); g.addColorStop(0, "rgba(255,190,120,.75)"); g.addColorStop(0.14, "rgba(255,170,90,.3)"); g.addColorStop(1, "rgba(255,160,80,0)");
    c.fillStyle = g; c.fillRect(0, 0, 256, 256); c.fillStyle = "#fff2d8"; c.beginPath(); c.arc(128, 128, 5, 0, 7); c.fill();
  });
  ceilingMap.wrapS = ceilingMap.wrapT = THREE.RepeatWrapping; ceilingMap.repeat.set(26, 19);
  const ceilingMat = new THREE.MeshBasicMaterial({ map: ceilingMap, fog: false });
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(182, 134), ceilingMat); ceiling.rotation.x = Math.PI / 2; ceiling.position.set(0, CEILING, 0); glows.add(ceiling);
  const beige = new THREE.MeshBasicMaterial({ color: "#594537", fog: false });
  const coveGeo: THREE.BufferGeometry[] = [];
  const cove = (cx: number, cz: number, w: number, d: number, r: number, y = CEILING - 0.32) => {
    const edge = roundRect(cx, cz, w, d, r, y), up = edge.map((p) => V(p.x, CEILING, p.z));
    const face = new THREE.ShapeGeometry(slab(edge), 1); face.rotateX(-Math.PI / 2); face.translate(0, y, 0); // 由下往上看
    const idx = face.index!; for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i); idx.setX(i, idx.getX(i + 1)); idx.setX(i + 1, a); }
    coveGeo.push(face.toNonIndexed());
    add(tube(edge, 0.09, true, edge.length, 5), gold, 0, 0, 0);
    glow(tube(roundRect(cx, cz, w, d, r, y + 0.16, 0.1), 0.05, true, edge.length, 5), WARM, 2.6);
    haze(roundRect(cx, cz, w, d, r, CEILING - 0.02, 0.1), roundRect(cx, cz, w, d, r, CEILING - 0.02, 2.3), WARM, 0.75, true);
    haze(edge.map((p) => V(p.x, y - 0.015, p.z)), roundRect(cx, cz, w, d, r, y - 0.015, -1.5), WARM, 0.3, true);
    void up;
    for (let x = cx - w / 2 + 4; x <= cx + w / 2 - 4; x += 6) for (let z = cz - d / 2 + 4; z <= cz + d / 2 - 4; z += 6) {
      glow(new THREE.CircleGeometry(0.13, 10).toNonIndexed(), "#ffe2b0", 3.2, place(x, y - 0.03, z, [Math.PI / 2, 0, 0])); spot(x, y - 0.02, z, 2.6, WARM, 0.5, [Math.PI / 2, 0, 0]);
    }
  };
  cove(-56, 38, 20, 48, 9);           // 入口大廳右側
  cove(-69, 0, 32, 30, 10); cove(-22, 0, 36, 32, 12); cove(22, 0, 36, 32, 12); cove(67, 0, 34, 32, 12);
  for (const x of [-67, -22, 22, 67]) cove(x, -44, 34, 32, 10);
  for (const x of [-20, 22, 67]) cove(x, 43, 36, 36, 12);
  glows.add(new THREE.Mesh(mergeGeometries(coveGeo)!, beige));

  // ================= 西面落地窗與台北夜景 =================
  const size = [2048, 640] as const;
  const day = canvasTexture(...size, (c) => paintTaipei(c, ...size, false)), dusk = canvasTexture(...size, (c) => paintTaipei(c, ...size, true));
  for (const t of [day, dusk]) { t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
  const uniforms = { day: { value: day }, dusk: { value: dusk }, night: { value: 0 }, power: { value: 1 }, viewProjection: { value: new THREE.Matrix4() } };
  const cityMaterial = (mirror: boolean) => new THREE.ShaderMaterial({
    uniforms, defines: mirror ? { MIRROR: "" } : {}, transparent: mirror, depthWrite: !mirror, blending: mirror ? THREE.AdditiveBlending : THREE.NormalBlending, side: mirror ? THREE.DoubleSide : THREE.FrontSide,
    vertexShader: `varying vec3 vWorld; void main(){ vec3 p = (modelMatrix * vec4(position, 1.)).xyz; ${MIRROR_VERTEX} vWorld = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform sampler2D day, dusk; uniform float night; uniform mat4 viewProjection; varying vec3 vWorld;
      void main(){ float strength = 1.; ${MIRROR_FRAGMENT}
        vec3 eye = cameraPosition, w = vWorld;
        #ifdef MIRROR
          eye.y = ${(FLOOR * 2).toFixed(3)} - eye.y; w.y = ${(FLOOR * 2).toFixed(3)} - w.y;
        #endif
        vec3 d = w - eye; vec3 h = w + d * (40. / max(.4, abs(d.x)));
        vec2 uv = vec2(.5 + (16. - h.z) / 204.8 * -1., clamp((h.y + 8.) / 64., .002, .998));
        vec3 c = mix(texture2D(day, uv).rgb * .8, texture2D(dusk, uv).rgb * 1.25, night);
        #ifdef MIRROR
          c *= strength * .75;
        #endif
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const X = -90.55, panes: THREE.BufferGeometry[] = [];
  const window_ = (z1: number, z2: number) => {
    const w = z2 - z1, cz = (z1 + z2) / 2, y1 = 0.75, y2 = 6.9;
    panes.push(new THREE.PlaneGeometry(w, y2 - y1).applyMatrix4(place(X, (y1 + y2) / 2, cz, [0, Math.PI / 2, 0])));
    const bars = Math.round(w / 5.5);
    for (let i = 0; i <= bars; i++) { const z = z1 + (w * i) / bars; box(0.24, y2 - y1 + 0.2, 0.2, black, X + 0.1, (y1 + y2) / 2, z); box(0.03, y2 - y1, 0.05, gold, X + 0.235, (y1 + y2) / 2, z); }
    for (const y of [y1, y2]) { box(0.34, 0.2, w + 0.3, black, X + 0.14, y, cz); box(0.04, 0.05, w + 0.3, gold, X + 0.32, y + (y === y1 ? 0.08 : -0.08), cz); }
  };
  window_(43, 65); window_(11, 32.5); window_(-20, 8);
  const pane = mergeGeometries(panes)!; glows.add(new THREE.Mesh(pane, cityMaterial(false)));

  // ---- 窗邊雛菊花台 ----
  const flowerTex = canvasTexture(128, 128, (c) => { c.clearRect(0, 0, 128, 128); paintDaisy(c, 64, 64, 60, "#fffaf0", "#e3a62c", "#d9cfb8"); });
  const flower = new THREE.MeshStandardMaterial({ map: flowerTex, alphaTest: 0.2, side: THREE.DoubleSide, roughness: 0.8, emissive: "#fff3dc", emissiveMap: flowerTex, emissiveIntensity: 0.12 });
  const r = random(77), leafA = paint("#1f4526", 0.9), leafB = paint("#2f6236", 0.9);
  const bloom = (x: number, y: number, z: number, s: number, parent: THREE.Object3D = solids, tilt = 0.9) => add(new THREE.PlaneGeometry(s, s), flower, x, y, z, parent, [-Math.PI / 2 + (r() - 0.5) * tilt, (r() - 0.5) * tilt, r() * 6]);
  const planter = (z1: number, z2: number) => {
    const w = z2 - z1, cz = (z1 + z2) / 2; box(0.8, 0.62, w, blackMarble, X + 0.75, 0.31, cz); box(0.86, 0.05, w + 0.06, gold, X + 0.75, 0.6, cz); box(0.86, 0.04, w + 0.06, gold, X + 0.75, 0.05, cz);
    colliders.push({ x1: X, x2: X + 1.2, z1, z2 });
    for (let z = z1 + 0.25; z < z2 - 0.1; z += 0.42) {
      ball(0.3, r() < 0.5 ? leafA : leafB, X + 0.62 + r() * 0.3, 0.72, z, undefined, [1, 0.75, 1], 8);
      for (let i = 0; i < 2; i++) bloom(X + 0.5 + r() * 0.65, 0.94 + r() * 0.24, z + (r() - 0.5) * 0.4, 0.24 + r() * 0.1, solids, 1.5).rotateX(0.5);
    }
  };
  planter(54.5, 65); planter(43.3, 50.5); planter(20.5, 32);

  // ================= 立體雛菊、拱門燈帶 =================
  const petalGeo = new THREE.SphereGeometry(0.5, 10, 6);
  const daisy = (g: THREE.Object3D, x: number, y: number, z: number, R: number, golden = false) => {
    const f = new THREE.Group(); f.position.set(x, y, z); f.rotation.z = r() * 0.5; g.add(f);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, px = Math.sin(a) * R * 0.61, py = Math.cos(a) * R * 0.61;
      const rim = add(petalGeo, gold, px, py, 0.02, f); rim.rotation.z = -a; rim.scale.set(R * 0.44, R * 0.83, 0.07);
      const top = add(petalGeo, golden ? paint("#c09a5c", 0.42, 0.5) : petal, px, py, 0.05, f); top.rotation.z = -a; top.scale.set(R * 0.39, R * 0.78, 0.13); }
    ball(R * 0.27, gold, 0, 0, 0.05, f, [1, 1, 0.28]); ball(R * 0.245, golden ? paint("#6f4d1c", 0.5, 0.4) : black, 0, 0, 0.08, f, [1, 1, 0.34]);
  };
  const archLine = (w: number, h: number, rr: number, grow = 0) => {
    const p: THREE.Vector2[] = [new THREE.Vector2(-w / 2 - grow, 0)];
    for (let i = 0; i <= 10; i++) { const a = Math.PI - (i / 20) * Math.PI; p.push(new THREE.Vector2(-w / 2 + rr + Math.cos(a) * (rr + grow), h - rr + Math.sin(a) * (rr + grow))); }
    for (let i = 10; i <= 20; i++) { const a = Math.PI - (i / 20) * Math.PI; p.push(new THREE.Vector2(w / 2 - rr + Math.cos(a) * (rr + grow), h - rr + Math.sin(a) * (rr + grow))); }
    p.push(new THREE.Vector2(w / 2 + grow, 0)); return p;
  };
  /** 發光拱框：貼在朝 +z 的牆面上，g 是牆的群組 */
  const arch = (g: THREE.Group, x: number, y: number, z: number, w: number, h: number, rr: number, power = 2.4) => {
    g.updateWorldMatrix(true, false); const M = g.matrixWorld, to = (p: THREE.Vector2, dz: number) => V(x + p.x, y + p.y, z + dz).applyMatrix4(M);
    const line = archLine(w, h, rr); add(tube(archLine(w, h, rr, 0.1).map((p) => V(x + p.x, y + p.y, z + 0.05)), 0.06, false, 44, 5), gold, 0, 0, 0, g);
    glow(tube(line.map((p) => to(p, 0.03)), 0.045, false, 44, 5), WARM, power);
    haze(line.map((p) => to(p, 0.035)), archLine(w, h, rr, -Math.min(1.1, w * 0.3)).map((p) => to(p, 0.035)), WARM, 0.55);
    haze(archLine(w, h, rr, 0.12).map((p) => to(p, 0.035)), archLine(w, h, rr, 0.75).map((p) => to(p, 0.035)), WARM, 0.32);
  };
  const mirrorMat = paint("#4a4654", 0.06, 1);
  const mirror = (g: THREE.Group, x: number, w: number, h: number) => { const s = new THREE.Shape(archLine(w, h, w / 2 - 0.01)); add(new THREE.ShapeGeometry(s, 8), mirrorMat, x, 0.05, 0.12, g); arch(g, x, 0.05, 0.12, w, h, w / 2 - 0.01, 2); };

  const cap = (g: THREE.Object3D, x: number, y: number, z: number, light: boolean) => {
    const c = light ? cream : matte, dome = add(new THREE.SphereGeometry(0.15, 14, 8, 0, 6.3, 0, 1.6), c, x, y, z, g); dome.scale.set(1, 0.95, 1.1);
    const brim = cyl(0.13, 0.13, 0.018, c, x, y + 0.012, z + 0.15, 16, g); brim.scale.set(1, 1, 1.1); add(new THREE.PlaneGeometry(0.13, 0.13), flower, x, y + 0.075, z + 0.166, g, [-0.35, 0, 0]);
  };
  const hoodie = (g: THREE.Object3D, x: number, y: number, z: number, light: boolean) => {
    const c = light ? cream : matte, d = light ? matte : cream; soft(0.46, 0.62, 0.18, 0.08, c, x, y, z, g);
    for (const s of [-1, 1]) { soft(0.15, 0.6, 0.15, 0.07, d, x + s * 0.29, y - 0.02, z, g, [0, 0, s * 0.13]); }
    add(new THREE.TorusGeometry(0.12, 0.05, 6, 14), c, x, y + 0.31, z, g, [1.2, 0, 0]); box(0.48, 0.05, 0.19, d, x, y - 0.29, z, g); box(0.02, 0.5, 0.01, gold, x, y, z + 0.093, g);
    add(new THREE.PlaneGeometry(0.17, 0.17), flower, x - 0.11, y + 0.08, z + 0.1, g); cyl(0.012, 0.012, 0.18, gold, x, y + 0.45, z, 6, g);
  };
  const figure = (g: THREE.Object3D, x: number, y: number, z: number, k: number, s = 1) => {
    const cols = [matte, cream, gold, paint("#7b2f4f", 0.6), paint("#2f5a6b", 0.6)]; cyl(0.05 * s, 0.055 * s, 0.02 * s, gold, x, y + 0.01 * s, z, 12, g);
    soft(0.07 * s, 0.1 * s, 0.05 * s, 0.02, cols[k % 5]!, x, y + 0.14 * s, z, g); for (const d of [-1, 1]) { box(0.026 * s, 0.09 * s, 0.035 * s, cols[(k + 1) % 5]!, x + d * 0.019 * s, y + 0.06 * s, z, g); box(0.022 * s, 0.09 * s, 0.03 * s, cols[k % 5]!, x + d * 0.048 * s, y + 0.14 * s, z, g, [0, 0, d * 0.25]); }
    ball(0.042 * s, cream, x, y + 0.235 * s, z, g, [1, 1, 1], 10); ball(0.045 * s, cols[(k + 2) % 5]!, x, y + 0.25 * s, z - 0.006, g, [1, 0.8, 1], 10);
  };
  /** 展示櫃：背板打光、金邊層板 */
  const niche = (g: THREE.Group, x: number, y: number, w: number, h: number, rows: number, fill: (row: number, y: number) => void) => {
    g.updateWorldMatrix(true, false); box(w, h, 0.05, paint("#3a2b1e", 0.6), x, y + h / 2, 0.14, g); arch(g, x, y, 0.16, w, h, 0.22, 1.8);
    for (const s of [-1, 1]) box(0.09, h, 0.5, black, x + s * w / 2, y + h / 2, 0.35, g);
    for (let i = 0; i <= rows; i++) { const yy = y + (h * i) / rows; box(w, 0.05, 0.5, black, x, yy, 0.35, g); box(w, 0.03, 0.02, gold, x, yy, 0.605, g);
      if (i < rows) { fill(i, yy + 0.025); const a = V(x - w / 2 + 0.06, yy + h / rows - 0.05, 0.19).applyMatrix4(g.matrixWorld), b = V(x + w / 2 - 0.06, yy + h / rows - 0.05, 0.19).applyMatrix4(g.matrixWorld), a2 = V(x - w / 2 + 0.06, yy, 0.18).applyMatrix4(g.matrixWorld), b2 = V(x + w / 2 - 0.06, yy, 0.18).applyMatrix4(g.matrixWorld); stick([a.x, a.y, a.z], [b.x, b.y, b.z], WARM, 0.018, 2); haze([a, b], [a2, b2], WARM, 0.7); } }
  };

  // ================= 雛菊主牆（入口大廳東側，中間留通道） =================
  const wall = (z1: number, z2: number, x: number) => {
    const w = z2 - z1, g = at(x, 0, (z1 + z2) / 2, -Math.PI / 2), h = CEILING - 0.02;
    box(w, h, 0.26, matte, 0, h / 2, 0, g); for (const s of [-1, 1]) { box(0.12, h, 0.32, gold, (s * w) / 2, h / 2, 0, g); box(w, 0.1, 0.32, gold, 0, 0.06, 0, g); }
    colliders.push({ x1: x - 0.2, x2: x + 0.2, z1, z2 });
    // 背面（市集側）
    const back = at(x, 0, (z1 + z2) / 2, Math.PI / 2); for (let i = 0; i < 3; i++) daisy(back, -w / 3 + (i * w) / 3, 3.4 + (i % 2) * 1.6, 0.15, 0.85 - (i % 2) * 0.3, i === 1);
    arch(back, 0, 0.1, 0.14, w - 1.2, 6.3, 2);
    return g;
  };
  { // 南段：帽 T、帽子展示與大雛菊
    const g = wall(46.6, 59, -46.1); arch(g, 0, 0.1, 0.14, 11.4, 6.75, 2.6, 2.8);
    niche(g, 2.9, 0.35, 4.2, 3, 3, (row, y) => { for (let i = 0; i < 6; i++) { const x = 1.2 + i * 0.68; if (row === 0) figure(g, x, y, 0.38, i, 2.1); else if (row === 1) hoodie(g, x, y + 0.42, 0.36, i % 2 === 1); else cap(g, x, y + 0.02, 0.32, i % 2 === 0); } });
    colliders.push({ x1: -47, x2: -46, z1: 47, z2: 59 });
    mirror(g, -2.6, 1.7, 3.1);
    daisy(g, -1, 4.9, 0.16, 1.05); daisy(g, -3.9, 4.35, 0.16, 0.75); daisy(g, 1.9, 5.2, 0.16, 0.62); daisy(g, 4, 4.6, 0.16, 0.8); daisy(g, -2.6, 5.95, 0.16, 0.36, true); daisy(g, 0.6, 3.95, 0.16, 0.34, true); daisy(g, 3, 5.95, 0.16, 0.34, true); daisy(g, -4.7, 3, 0.16, 0.42, true); daisy(g, 0.55, 6.1, 0.16, 0.24);
  }
  { // 北段：休息區背景
    const g = wall(28, 41, -46.1); arch(g, 0, 0.1, 0.14, 12, 6.75, 2.6, 2.8);
    daisy(g, 0.6, 4.4, 0.16, 1.35); daisy(g, -2.6, 3.3, 0.16, 0.95); daisy(g, 3.6, 3.1, 0.16, 0.85); daisy(g, -3.9, 5.2, 0.16, 0.62); daisy(g, 3.7, 5.3, 0.16, 0.6); daisy(g, -1.6, 5.6, 0.16, 0.36, true); daisy(g, 1.5, 2.3, 0.16, 0.42, true); daisy(g, -4.7, 2, 0.16, 0.42, true); daisy(g, 5, 4.3, 0.16, 0.34, true); daisy(g, -0.6, 2.4, 0.16, 0.34);
  }

  // ================= 霓虹天際線＋電競展示列（入口大廳北側） =================
  {
    const curve = (t: number, y: number, off = 0) => { const x = -90 + t * 19; return V(x, y, 21.2 + 0.018 * (x + 80.5) ** 2 + off); };
    const strip = (y1: number, y2: number, m: THREE.Material, off = 0, flip = false) => {
      const p: number[] = [], u: number[] = [], id: number[] = []; for (let i = 0; i <= 24; i++) { const a = curve(i / 24, y1, off), b = curve(i / 24, y2, off); p.push(a.x, a.y, a.z, b.x, b.y, b.z); u.push(i / 6, 0, i / 6, 1); if (i < 24) { const k = i * 2; id.push(...(flip ? [k, k + 1, k + 2, k + 1, k + 3, k + 2] : [k, k + 2, k + 1, k + 1, k + 2, k + 3])); } }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2)); g.setIndex(id); g.computeVertexNormals(); add(g, m, 0, 0, 0);
    };
    strip(0, 3.5, black); strip(3.5, CEILING, matte, 0.35); strip(0, CEILING, matte, -0.12, true);
    const rail = (y: number, off: number) => Array.from({ length: 25 }, (_, i) => curve(i / 24, y, off));
    add(tube(rail(3.5, 0.37), 0.07, false, 24, 5), gold, 0, 0, 0); add(tube(rail(7.2, 0.37), 0.04, false, 24, 5), gold, 0, 0, 0);
    glow(tube(rail(3.44, 0.2), 0.05, false, 24, 5), WARM, 2.2); haze(rail(3.44, 0.03), rail(1.7, 0.03), WARM, 0.55);
    for (let x = -90; x < -71; x += 6) colliders.push({ x1: x, x2: Math.min(-71, x + 6), z1: 20.9, z2: 22.9 });
    const neon = (pts: [number, number][], hex: string, power = 2.5) => { const p = pts.map(([t, y]) => curve(t, y, 0.42)); glow(tube(p, 0.028, false, p.length * 2, 5), hex, power); haze(p, p.map((q) => V(q.x, q.y - 0.4, q.z - 0.01)), hex, 0.26); haze(p, p.map((q) => V(q.x, q.y + 0.4, q.z - 0.01)), hex, 0.26); };
    const sky: [number, number][] = [[0.04, 4.6]]; let t = 0.05;
    for (const [w, h] of [[0.05, 5.2], [0.03, 5.7], [0.05, 5.05], [0.04, 6], [0.03, 5.5], [0.05, 5.2]] as const) { sky.push([t, h], [t + w, h]); t += w; } sky.push([t, 4.9], [0.4, 4.9]);
    neon(sky, NEON.pink);
    const tw: [number, number][] = []; for (let i = 0; i < 6; i++) tw.push([0.455 - 0.006, 4.7 + i * 0.32], [0.455 - 0.016, 4.7 + (i + 0.95) * 0.32]); tw.push([0.452, 6.7], [0.46, 7.05], [0.468, 6.7]); for (let i = 5; i >= 0; i--) tw.push([0.465 + 0.016, 4.7 + (i + 0.95) * 0.32], [0.465 + 0.006, 4.7 + i * 0.32]); neon(tw, NEON.cyan, 3);
    neon([[0.52, 4.9], [0.55, 4.9], [0.55, 5.9], [0.59, 6.1], [0.59, 5.2], [0.64, 5.2], [0.64, 5.75], [0.7, 5.75], [0.7, 5], [0.76, 5], [0.76, 5.45], [0.83, 5.6], [0.83, 4.9], [0.96, 4.9]], NEON.pink);
    neon(Array.from({ length: 26 }, (_, i) => [0.03 + i * 0.0375, 4.45 + Math.sin(i * 0.8) * 0.16] as [number, number]), NEON.cyan); neon(Array.from({ length: 26 }, (_, i) => [0.03 + i * 0.0375, 4.12 + Math.sin(i * 0.62 + 1) * 0.17] as [number, number]), NEON.purple); neon(Array.from({ length: 24 }, (_, i) => [0.06 + i * 0.0375, 3.86 + Math.sin(i * 0.5 + 2) * 0.1] as [number, number]), "#ff7a45", 1.8);
    neon([[0.03, 4.75], [0.07, 5.0], [0.12, 4.8], [0.17, 5.25], [0.17, 5.45], [0.2, 5.45], [0.2, 4.95], [0.27, 4.95], [0.27, 5.6], [0.285, 5.95], [0.3, 5.6], [0.3, 5], [0.36, 5.15], [0.42, 4.75]], "#ff8a3c", 1.7);
    neon([[0.5, 4.75], [0.535, 5.3], [0.57, 5.3], [0.57, 5], [0.615, 5], [0.615, 5.95], [0.63, 6.35], [0.645, 5.95], [0.645, 5.1], [0.73, 5.1], [0.73, 5.65], [0.79, 5.65], [0.79, 5.05], [0.88, 5.2], [0.94, 4.75]], NEON.cyan, 1.6);
    neon([[0.05, 6.6], [0.11, 6.6]], NEON.purple); neon([[0.86, 6.5], [0.94, 6.5]], NEON.purple); neon([[0.15, 6.85], [0.24, 6.85]], NEON.cyan, 1.8); neon([[0.7, 6.8], [0.82, 6.8]], NEON.pink, 1.8);
    // 三張電競桌
    const screen = canvasTexture(256, 160, (c) => { const g = c.createRadialGradient(128, 80, 4, 128, 80, 150); g.addColorStop(0, "#4a4038"); g.addColorStop(1, "#08080a"); c.fillStyle = g; c.fillRect(0, 0, 256, 160); paintDaisy(c, 128, 80, 92, "#e9e2d4", "#1a1712"); });
    const screenMat = new THREE.MeshBasicMaterial({ map: screen });
    box(9.6, 0.07, 0.95, blackMarble, -83.4, 0.78, 23.05); box(9.7, 0.04, 0.03, gold, -83.4, 0.78, 23.54); for (const x of [-88.1, -85, -81.8, -78.7]) box(0.08, 0.78, 0.8, black, x, 0.39, 23.05);
    colliders.push({ x1: -88.2, x2: -78.6, z1: 22.5, z2: 25 });
    glow(new THREE.BoxGeometry(9.4, 0.025, 0.025), WARM, 2, place(-83.4, 0.72, 23.5));
    for (const x of [-86.6, -83.4, -80.2]) {
      const g = at(x, 0, 23); soft(1.25, 0.76, 0.05, 0.03, black, 0, 1.35, 0, g); add(new THREE.PlaneGeometry(1.18, 0.69), screenMat, 0, 1.35, 0.03, g); box(0.08, 0.2, 0.06, gold, 0, 0.9, -0.02, g); cyl(0.17, 0.19, 0.02, black, 0, 0.83, 0, 20, g);
      box(0.62, 0.025, 0.2, cream, -0.1, 0.83, 0.3, g); ball(0.05, cream, 0.42, 0.84, 0.3, g, [0.8, 0.5, 1.2]);
      const c = at(x + 0.1, 0, 24.35, Math.PI + (x + 83.4) * 0.08); // 椅背朝外
      cyl(0.03, 0.03, 0.36, gold, 0, 0.26, 0, 8, c); for (let i = 0; i < 5; i++) { const a = i * 1.257; box(0.06, 0.05, 0.36, black, Math.sin(a) * 0.17, 0.09, Math.cos(a) * 0.17, c, [0, a, 0]); ball(0.04, black, Math.sin(a) * 0.34, 0.04, Math.cos(a) * 0.34, c, [1, 1, 1], 8); }
      soft(0.54, 0.14, 0.54, 0.06, black, 0, 0.5, 0.03, c); soft(0.38, 0.05, 0.4, 0.02, cream, 0, 0.57, 0.04, c);
      soft(0.54, 0.86, 0.13, 0.06, black, 0, 1.03, -0.26, c, [-0.12, 0, 0]); for (const s of [-1, 1]) { soft(0.09, 0.62, 0.18, 0.04, cream, s * 0.26, 0.98, -0.22, c, [-0.12, 0, 0]); soft(0.07, 0.05, 0.3, 0.02, black, s * 0.33, 0.73, 0, c); }
      soft(0.3, 0.17, 0.09, 0.04, cream, 0, 1.37, -0.24, c, [-0.12, 0, 0]); add(new THREE.PlaneGeometry(0.26, 0.26), flower, 0, 1.1, -0.345, c, [0.12, Math.PI, 0]);
    }
    const g = at(-75.2, 0, 21.55); niche(g, 0, 0.7, 3.2, 2.5, 3, (row, y) => { for (let i = 0; i < 5; i++) figure(g, -1.2 + i * 0.6, y, 0.36, i + row * 2, 2); });
  }

  // ================= 霓虹燈管、燈籠 =================
  for (const [a, b, c] of [[[-88, 7.1, 62], [-76, 7.1, 46], NEON.cyan], [[-84, 6.9, 63], [-79, 6.9, 56], NEON.cyan], [[-88, 7, 50], [-78, 7, 36], NEON.purple], [[-89, 6.8, 42], [-81, 6.8, 30], NEON.cyan], [[-80, 6.95, 40], [-72, 6.95, 29], NEON.pink], [[-86, 7.2, 34], [-75, 7.2, 26], NEON.purple]] as [V3, V3, string][]) {
    stick(a, b, c, 0.05, 2.8); const p = V(...a), q = V(...b); for (const s of [-1, 1]) haze([p, q], [p.clone().add(V(s * 0.8, 0.25, s * 0.6)), q.clone().add(V(s * 0.8, 0.25, s * 0.6))], c, 0.4);
    for (const e of [p, q]) cyl(0.01, 0.01, CEILING - e.y, black, e.x, (CEILING + e.y) / 2, e.z, 4);
  }
  { const p: THREE.Vector3[] = []; for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; p.push(V(-79.5 + 0.05 * 16 * Math.sin(a) ** 3, 6.1 + 0.05 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)), 41)); } glow(tube(p, 0.035, true, 80, 6), NEON.pink, 2.8); spot(-79.5, 6.1, 40.95, 3.4, NEON.pink, 0.3); }
  const lanternColors = ["#ff3b2a", "#ff7a1f", "#ff2f6e", "#ffb02e", "#b04bff", "#ff5a3c", "#28d6d0", "#ffe2bd"];
  const lantern = (x: number, y: number, z: number, k: number) => {
    const hex = lanternColors[k % 8]!, s = 0.85 + ((k * 7) % 5) * 0.08, round = k % 3 === 0;
    glow(round ? new THREE.SphereGeometry(0.25 * s, 12, 8) : new THREE.CylinderGeometry(0.2 * s, 0.2 * s, 0.46 * s, 12, 1), hex, 1.15, place(x, y, z)); spot(x, y, z, 1.5 * s, hex, 0.35, [0, Math.PI * 0.25, 0]);
    for (const d of [-1, 1]) cyl(0.12 * s, 0.12 * s, 0.05, gold, x, y + d * 0.25 * s, z, 10); cyl(0.012, 0.012, 0.22, paint("#a8322a", 0.8), x, y - 0.38 * s, z, 5); cyl(0.008, 0.008, CEILING - y - 0.25, black, x, (CEILING + y + 0.25) / 2, z, 4);
  };
  for (let i = 0; i < 26; i++) lantern(-88.2 + (i % 2) * 1.5 + (i % 3) * 0.5, 5.75 + Math.sin(i * 1.7) * 0.35, 27.5 + i * 1.4, i * 5 + 1);
  for (let i = 0; i < 9; i++) lantern(-73.5 + i * 0.9, 5.7 + Math.sin(i * 2.1) * 0.35, 31 + Math.sin(i) * 0.8, i * 3);

  // ================= 台北 101 圓台 =================
  {
    const g = at(-77.5, 0, 50.5), W = (x: number, y: number, z: number) => place(-77.5 + x, y, 50.5 + z);
    cyl(3.25, 3.25, 0.5, blackMarble, 0, 0.33, 0, 56, g); cyl(2.95, 2.95, 0.42, blackMarble, 0, 0.8, 0, 56, g); cyl(2.75, 2.75, 0.06, black, 0, 1.03, 0, 56, g);
    for (const [R, y] of [[3.27, 0.58], [2.97, 1.0], [3.27, 0.1]] as const) add(new THREE.TorusGeometry(R, 0.035, 6, 64), gold, 0, y, 0, g, [Math.PI / 2, 0, 0]);
    for (const [R, y] of [[3.02, 0.62], [3.2, 0.05]] as const) glow(new THREE.TorusGeometry(R, 0.04, 6, 64), WARM, 2.6, W(0, y, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)));
    const ring = (R: number, y: number) => Array.from({ length: 48 }, (_, i) => V(-77.5 + Math.cos(i * 0.1309) * R, y, 50.5 + Math.sin(i * 0.1309) * R));
    haze(ring(3.25, 0.045), ring(4.9, 0.045), WARM, 0.5, true); haze(ring(2.97, 0.64), ring(2.97, 0.98), WARM, 0.5, true); haze(ring(3.27, 0.12), ring(3.27, 0.5), WARM, 0.4, true);
    // 塔身：八節往外開的斗形，切角
    const glass = canvasTexture(256, 128, (c) => { const q = random(5); c.fillStyle = "#1d4a4c"; c.fillRect(0, 0, 256, 128); for (let x = 0; x < 256; x += 8) { c.fillStyle = x % 16 ? "#2f6f6e" : "#163a3d"; c.fillRect(x, 0, 6, 128); } for (let y = 0; y < 128; y += 16) { c.fillStyle = "#0e2426"; c.fillRect(0, y, 256, 3); } for (let i = 0; i < 90; i++) { c.fillStyle = "#ffd693"; c.globalAlpha = 0.35 + q() * 0.6; c.fillRect(((q() * 32) | 0) * 8 + 1, ((q() * 8) | 0) * 16 + 5, 5, 7); } });
    glass.wrapS = THREE.RepeatWrapping;
    const glassMat = new THREE.MeshStandardMaterial({ map: glass, emissiveMap: glass, emissive: "#ffffff", emissiveIntensity: 0.75, roughness: 0.25, metalness: 0.35 });
    const loft = (a: number, b: number, h: number, y: number, m: THREE.Material = glassMat) => {
      const n = 0.2, o: [number, number][] = [[1, 1 - n], [1 - n, 1 - n], [1 - n, 1], [-(1 - n), 1], [-(1 - n), 1 - n], [-1, 1 - n], [-1, -(1 - n)], [-(1 - n), -(1 - n)], [-(1 - n), -1], [1 - n, -1], [1 - n, -(1 - n)], [1, -(1 - n)]], p: number[] = [], u: number[] = [];
      for (let i = 0; i < 12; i++) { const [x1, z1] = o[i]!, [x2, z2] = o[(i + 1) % 12]!, l = Math.hypot(x2 - x1, z2 - z1) * 0.5, q = [[x1 * a, 0, z1 * a, 0, 0], [x1 * b, h, z1 * b, 0, 1], [x2 * b, h, z2 * b, l, 1], [x1 * a, 0, z1 * a, 0, 0], [x2 * b, h, z2 * b, l, 1], [x2 * a, 0, z2 * a, l, 0]]; for (const v of q) { p.push(v[0]!, v[1]!, v[2]!); u.push(v[3]!, v[4]!); } }
      const e = new THREE.BufferGeometry(); e.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); e.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2)); e.computeVertexNormals(); add(e, m, 0, y, 0, g);
    };
    let y = 1.05; loft(0.86, 0.6, 1.15, y); y += 1.15; box(1.24, 0.05, 1.24, gold, 0, y, 0, g);
    for (let i = 0; i < 8; i++) { loft(0.5, 0.63, 0.44, y); y += 0.44; box(1.28, 0.03, 1.28, gold, 0, y, 0, g); for (const [x, z] of [[0, 0.645], [0, -0.645], [0.645, 0], [-0.645, 0]] as const) glow(new THREE.BoxGeometry(x ? 0.02 : 1.05, 0.022, x ? 1.05 : 0.02), "#ffd28a", 2.1, W(x, y - 0.03, z)); }
    loft(0.38, 0.38, 0.22, y); y += 0.22; loft(0.27, 0.23, 0.3, y); y += 0.3; loft(0.15, 0.13, 0.16, y, gold); y += 0.16; cyl(0.015, 0.045, 0.7, gold, 0, y + 0.35, 0, 8, g); glow(new THREE.SphereGeometry(0.05, 8, 6), "#ffe0a0", 3, W(0, y + 0.72, 0)); glow(new THREE.BoxGeometry(0.4, 0.05, 0.4), WARM, 1.6, W(0, y - 0.46, 0));
    // 迷你城市、樹與金橋
    const q = random(9); for (let i = 0; i < 74; i++) { const a = q() * 6.283, d = 1.15 + q() * 1.35, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.12 + q() * q() * 0.72; if (z > 1.1 && x > 0) continue; box(0.12 + q() * 0.1, h, 0.12 + q() * 0.1, q() < 0.55 ? gold : paint("#5a4326", 0.5, 0.3), x, 1.06 + h / 2, z, g); for (let k = 0; k < 3; k++) glow(new THREE.BoxGeometry(0.03, 0.03, 0.24), "#ffb45e", 1.8, W(x + (q() - 0.5) * 0.12, 1.1 + q() * h, z)); }
    for (let i = 0; i < 80; i++) { const a = q() * 6.283, d = 1.9 + q() * 0.7; ball(0.05 + q() * 0.05, q() < 0.5 ? leafA : paint("#1c3d24", 0.9), Math.cos(a) * d, 1.1, Math.sin(a) * d, g, [1, 1.2, 1], 7); }
    for (const s of [-1, 1]) { const p = Array.from({ length: 13 }, (_, i) => V(0.45 + i * 0.11, 1.1 + Math.sin((i / 12) * Math.PI) * 0.42, 1.85 - i * 0.05 + s * 0.12)); add(tube(p, 0.025, false, 24, 5), gold, 0, 0, 0, g); for (let i = 1; i < 12; i += 2) cyl(0.01, 0.01, p[i]!.y - 1.14, gold, p[i]!.x, (p[i]!.y + 1.14) / 2, p[i]!.z, 5, g); } box(1.4, 0.04, 0.26, gold, 1.1, 1.15, 1.55, g, [0, 0.42, 0]);
    // 圍欄
    const P = Array.from({ length: 10 }, (_, i) => [Math.cos(i * 0.6283 + 0.3) * 4, Math.sin(i * 0.6283 + 0.3) * 4] as const), rope = paint("#8f6a2c", 0.5, 0.4);
    P.forEach(([x, z], i) => { cyl(0.17, 0.2, 0.05, black, x, 0.05, z, 18, g); cyl(0.03, 0.03, 0.92, black, x, 0.5, z, 10, g); ball(0.055, gold, x, 1, z, g, [1, 1, 1], 10); cyl(0.05, 0.05, 0.05, gold, x, 0.88, z, 10, g); const [x2, z2] = P[(i + 1) % 10]!; add(tube(Array.from({ length: 9 }, (_, k) => V(x + ((x2 - x) * k) / 8, 0.88 - Math.sin((k / 8) * Math.PI) * 0.22, z + ((z2 - z) * k) / 8)), 0.018, false, 16, 5), rope, 0, 0, 0, g); });
    colliders.push({ x1: -81.6, x2: -73.4, z1: 47.4, z2: 53.6 }, { x1: -80, x2: -75, z1: 46.4, z2: 54.6 });
    // 圓環吊燈
    for (const [R, h] of [[3.3, 6.95], [2.45, 6.65], [1.5, 6.95]] as const) { add(new THREE.TorusGeometry(R, 0.09, 8, 72), gold, 0, h, 0, g, [Math.PI / 2, 0, 0]); glow(new THREE.TorusGeometry(R - 0.02, 0.06, 6, 72), "#ffc67c", 2.9, W(0, h - 0.07, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))); haze(ring(R, h - 0.02), ring(R + 0.9, h + 0.02), WARM, 0.35, true); for (let i = 0; i < 4; i++) cyl(0.01, 0.01, CEILING - h, gold, Math.cos(i * 1.57) * R, (CEILING + h) / 2, Math.sin(i * 1.57) * R, 4, g); }
  }

  // ================= 中島展示台 =================
  const rug = (cx: number, cz: number, w: number, d: number) => { box(w, 0.03, d, carpet, cx, 0.055, cz); for (const s of [-1, 1]) { box(w - 0.5, 0.008, 0.07, gold, cx, 0.074, cz + s * (d / 2 - 0.25)); box(0.07, 0.008, d - 0.43, gold, cx + s * (w / 2 - 0.25), 0.074, cz); } };
  const bouquet = (g: THREE.Object3D, x: number, y: number, z: number, s = 1) => { cyl(0.11 * s, 0.09 * s, 0.24 * s, black, x, y + 0.12 * s, z, 18, g); cyl(0.113 * s, 0.113 * s, 0.02, gold, x, y + 0.2 * s, z, 18, g); for (let i = 0; i < 9; i++) { const a = i * 2.4, d = 0.05 + (i % 3) * 0.075, hx = x + Math.cos(a) * d * s * 1.5, hz = z + Math.sin(a) * d * s * 1.5, hy = y + (0.5 - (i % 3) * 0.055) * s; const f = add(new THREE.PlaneGeometry(0.17 * s, 0.17 * s), flower, hx, hy, hz, g); f.rotation.set(-1.1 + Math.sin(a) * 0.6, Math.cos(a) * 0.7, 0); if (i < 6) { cyl(0.006, 0.006, 0.3 * s, leafB, (x + hx) / 2, y + 0.34 * s, (z + hz) / 2, 4, g); ball(0.05 * s, leafA, x + Math.cos(a + 1) * 0.09 * s, y + 0.3 * s, z + Math.sin(a + 1) * 0.09 * s, g, [1, 0.5, 1], 6); } } };
  {
    rug(-60.6, 52.4, 4.4, 8.6);
    const g = at(-60.6, 0, 52.4), pill = (w: number, d: number, h: number, rr: number) => { const s = slab(roundRect(0, 0, w, d, rr, 0)); const e = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 4 }); e.rotateX(-Math.PI / 2); return e; };
    add(pill(1.9, 5.4, 0.1, 0.5), black, 0, 0.07, 0, g); add(pill(2.05, 5.55, 0.66, 0.6), black, 0, 0.17, 0, g); add(pill(2.1, 5.6, 0.05, 0.62), gold, 0, 0.2, 0, g); add(pill(2.1, 5.6, 0.06, 0.62), gold, 0, 0.78, 0, g); add(pill(2.02, 5.52, 0.09, 0.58), black, 0, 0.83, 0, g);
    const under = roundRect(-60.6, 52.4, 1.9, 5.4, 0.5, 0.1, 0.04); glow(tube(under, 0.025, true, 36, 4), WARM, 2); haze(roundRect(-60.6, 52.4, 1.9, 5.4, 0.5, 0.085, 0.05), roundRect(-60.6, 52.4, 1.9, 5.4, 0.5, 0.085, 0.8), WARM, 0.4, true);
    add(pill(1.6, 1.9, 0.07, 0.25), creamMarble, 0, 0.92, 1.55, g); add(pill(1.6, 1.5, 0.07, 0.25), creamMarble, 0, 0.92, -1.75, g); soft(1.45, 0.14, 1.1, 0.05, black, 0, 0.99, -0.15, g); soft(1.2, 0.16, 0.8, 0.05, black, 0, 1.07, -1.85, g); soft(1.25, 0.05, 0.85, 0.02, creamMarble, 0, 1.17, -1.85, g);
    for (let i = 0; i < 7; i++) figure(g, -0.48 + i * 0.16, 1.195, -1.85 + (i % 2) * 0.24, i, 1.25); for (const [x, z] of [[-0.3, -2.1], [0.12, -2.12]] as const) { box(0.24, 0.3, 0.12, paint("#5b2b63", 0.5), x, 1.345, z, g); box(0.18, 0.2, 0.01, paint("#2f7f93", 0.4), x, 1.35, z + 0.066, g); }
    // 手把、耳機
    { const c = at(-61, 1.09, 52.15, 0.5); soft(0.24, 0.05, 0.13, 0.025, cream, 0, 0, 0, c); for (const s of [-1, 1]) { ball(0.055, cream, s * 0.105, -0.005, 0.05, c, [0.8, 0.7, 1.5], 10); cyl(0.02, 0.02, 0.03, black, s * 0.05, 0.035, 0.02, 10, c); } }
    { const c = at(-60.25, 1.06, 52.25, 0.4); cyl(0.09, 0.1, 0.02, gold, 0, 0.01, 0, 20, c); cyl(0.012, 0.012, 0.34, gold, 0, 0.18, 0, 8, c); add(new THREE.TorusGeometry(0.13, 0.017, 8, 24, Math.PI), black, 0, 0.27, 0, c); for (const s of [-1, 1]) { cyl(0.06, 0.06, 0.05, black, s * 0.13, 0.22, 0, 18, c, [0, 0, Math.PI / 2]); cyl(0.045, 0.045, 0.053, gold, s * 0.135, 0.22, 0, 18, c, [0, 0, Math.PI / 2]); } }
    // 黑熊玩偶：頭上別一朵雛菊
    { const c = at(-60.95, 1, 53.55, 0.15), fur = paint("#1d1b1f", 0.95); ball(0.16, fur, 0, 0.15, 0, c, [1, 1.05, 0.9]); ball(0.135, fur, 0, 0.39, 0, c); for (const s of [-1, 1]) { ball(0.05, fur, s * 0.1, 0.5, 0, c); ball(0.055, fur, s * 0.15, 0.2, 0.05, c, [1, 1.5, 1]); ball(0.07, fur, s * 0.1, 0.05, 0.12, c); ball(0.045, cream, s * 0.1, 0.05, 0.175, c, [1, 1, 0.5]); ball(0.012, gold, s * 0.045, 0.41, 0.127, c); } ball(0.05, cream, 0, 0.36, 0.115, c, [1.1, 0.8, 0.7]); ball(0.016, black, 0, 0.375, 0.152, c); add(new THREE.PlaneGeometry(0.15, 0.15), flower, 0.1, 0.5, 0.075, c, [-0.2, 0.2, 0]); add(new THREE.PlaneGeometry(0.17, 0.17), flower, 0, 0.17, 0.148, c); }
    bouquet(g, 0.35, 0.99, 1.9, 1.15);
    colliders.push({ x1: -61.8, x2: -59.4, z1: 49.5, z2: 55.3 });
  }

  // ================= 休息區：黑米沙發、圓桌、地毯 =================
  const pillow = (g: THREE.Object3D, x: number, y: number, z: number, light: boolean, ry = 0) => { const p = soft(0.44, 0.44, 0.16, 0.08, light ? cream : matte, x, y, z, g, [-0.22, ry, 0]); add(new THREE.PlaneGeometry(0.3, 0.3), flower, 0, 0, 0.083, p); };
  {
    cyl(2.7, 2.7, 0.03, carpet, -55.6, 0.055, 38.2, 48); add(new THREE.TorusGeometry(2.6, 0.02, 4, 60), gold, -55.6, 0.07, 38.2, solids, [Math.PI / 2, 0, 0]);
    const s = at(-53.4, 0, 38.2, -Math.PI / 2); // 面向西
    soft(3.5, 0.34, 1.05, 0.14, black, 0, 0.27, 0, s); box(3.3, 0.03, 0.95, gold, 0, 0.1, 0, s); soft(3.5, 0.62, 0.3, 0.14, black, 0, 0.68, -0.42, s);
    for (const k of [-1, 1]) { soft(0.32, 0.5, 1.05, 0.15, black, k * 1.62, 0.52, 0, s); soft(1.42, 0.2, 0.76, 0.08, cream, k * 0.73, 0.52, 0.08, s); } box(3.3, 0.02, 0.02, gold, 0, 0.44, 0.535, s);
    pillow(s, -1.15, 0.8, -0.16, true, 0.2); pillow(s, -0.7, 0.8, -0.12, false, -0.1); pillow(s, 1.1, 0.8, -0.16, true, -0.2);
    const shawl = box(0.75, 0.03, 0.8, matte, 0.45, 0.635, 0.09, s); for (const [x, z] of [[-0.2, -0.2], [0.18, 0.08], [-0.12, 0.27]] as const) add(new THREE.PlaneGeometry(0.2, 0.2), flower, x, 0.02, z, shawl, [-Math.PI / 2, 0, 0]);
    colliders.push({ x1: -54, x2: -52.8, z1: 36.4, z2: 40 });
    const t = at(-55.9, 0, 38.2); cyl(0.78, 0.78, 0.06, blackMarble, 0, 0.45, 0, 40, t); add(new THREE.TorusGeometry(0.78, 0.028, 6, 48), gold, 0, 0.45, 0, t, [Math.PI / 2, 0, 0]); for (let i = 0; i < 4; i++) cyl(0.018, 0.018, 0.42, gold, Math.cos(i * 1.57 + 0.78) * 0.6, 0.21, Math.sin(i * 1.57 + 0.78) * 0.6, 8, t); add(new THREE.TorusGeometry(0.6, 0.015, 5, 40), gold, 0, 0.09, 0, t, [Math.PI / 2, 0, 0]);
    bouquet(t, 0.18, 0.48, -0.15, 0.95); cyl(0.11, 0.09, 0.015, black, -0.3, 0.49, 0.2, 20, t); cyl(0.05, 0.035, 0.07, black, -0.3, 0.53, 0.2, 16, t); bloom(0.35, 0.49, 0.4, 0.17, t, 0.1); colliders.push({ x1: -56.6, x2: -55.2, z1: 37.5, z2: 38.9 });
    const chair = (x: number, z: number, ry: number) => { const c = at(x, 0, z, ry); cyl(0.5, 0.46, 0.34, black, 0, 0.27, 0, 32, c); cyl(0.47, 0.47, 0.03, gold, 0, 0.09, 0, 32, c); const back = add(new THREE.CylinderGeometry(0.58, 0.52, 0.62, 28, 1, true, Math.PI * 0.55, Math.PI * 0.9 + 0.6), new THREE.MeshStandardMaterial({ color: BLACK, roughness: 0.6, side: THREE.DoubleSide }), 0, 0.6, 0, c); back.name = "back"; const inner = add(new THREE.CylinderGeometry(0.52, 0.47, 0.6, 28, 1, true, Math.PI * 0.55, Math.PI * 0.9 + 0.6), paint("#e8dcc6", 0.86), 0, 0.61, 0, c); inner.material = new THREE.MeshStandardMaterial({ color: CREAM, roughness: 0.9, side: THREE.DoubleSide }); cyl(0.46, 0.46, 0.14, cream, 0, 0.49, 0, 32, c); pillow(c, 0, 0.74, -0.28, false); colliders.push({ x1: x - 0.55, x2: x + 0.55, z1: z - 0.55, z2: z + 0.55 }); };
    chair(-58, 36.7, 1.1); chair(-58, 39.7, 2.05);
    // 窗邊單椅與小金塔
    chair(-85.6, 62.5, 1.3); chair(-85.9, 59.6, 1.7); const k = at(-86.9, 0, 61.1); cyl(0.42, 0.42, 0.05, black, 0, 0.55, 0, 32, k); add(new THREE.TorusGeometry(0.42, 0.02, 5, 36), gold, 0, 0.55, 0, k, [Math.PI / 2, 0, 0]); cyl(0.05, 0.05, 0.5, gold, 0, 0.28, 0, 12, k); cyl(0.26, 0.28, 0.04, black, 0, 0.05, 0, 28, k); bouquet(k, 0.14, 0.575, 0.12, 0.8); box(0.11, 0.1, 0.11, gold, -0.12, 0.62, -0.08, k); for (let i = 0; i < 7; i++) { const c = add(new THREE.CylinderGeometry(0.06, 0.045, 0.05, 4), gold, -0.12, 0.695 + i * 0.05, -0.08, k); c.rotation.y = 0.785; } cyl(0.004, 0.018, 0.14, gold, -0.12, 1.09, -0.08, 6, k);
  }

  // ================= 迎賓台：發光雛菊與金邊 =================
  {
    const g = at(-67.5, 0, 43.09); box(4.44, 0.05, 0.04, gold, 0, 0.98, 0, g); box(4.44, 0.05, 0.04, gold, 0, 0.12, 0, g); daisy(g, -1.65, 0.55, 0.03, 0.34); daisy(g, 1.65, 0.55, 0.03, 0.34);
    glow(new THREE.BoxGeometry(4.4, 0.03, 0.03), WARM, 2.4, place(-67.5, 0.07, 43.12)); haze([V(-69.7, 0.05, 43.12), V(-65.3, 0.05, 43.12)], [V(-70, 0.05, 44.3), V(-65, 0.05, 44.3)], WARM, 0.6);
    for (const s of [-1, 1]) spot(-67.5 + s * 1.65, 0.55, 43.11, 1.2, WARM, 0.5);
  }

  // ================= 內牆飾板、地上的雛菊 =================
  box(182, 3.9, 0.1, matte, 0, 5.65, 67.2); // 店面玻璃上方的內側
  const wallDaisies = (g: THREE.Group, w: number, k: number) => { for (let i = 0; i < k; i++) { const x = -w / 2 + ((i + 0.5) * w) / k; daisy(g, x, 5.4 + Math.sin(i * 2.3) * 0.7, 0, i % 3 === 0 ? 0.95 : 0.55, i % 4 === 2); } };
  wallDaisies(at(-22, 0, 67.12, Math.PI), 80, 12); 
  // 北牆與東牆：一格一格的發光拱框，雛菊大小錯落
  const bay = (g: THREE.Group, x: number, w: number, k: number) => { arch(g, x, 0.1, 0.02, w, 6.8, 2.2, 2.2); if (k % 2) { daisy(g, x - w * 0.18, 5, 0.05, 1); daisy(g, x + w * 0.24, 4.1, 0.05, 0.62); daisy(g, x + w * 0.12, 5.9, 0.05, 0.36, true); } else { daisy(g, x + w * 0.2, 4.9, 0.05, 0.85); daisy(g, x - w * 0.24, 5.4, 0.05, 0.6, true); daisy(g, x - w * 0.08, 4, 0.05, 0.42); } };
  const north = at(0, 0, -66.45); [-84, -72.5, -61, -29.5, -17.7, -5.9, 5.9, 17.7, 29.5, 61, 72.5, 84].forEach((x, i) => bay(north, x, 10.2, i));
  const east = at(90.65, 0, 0, -Math.PI / 2); for (let i = 0; i < 10; i++) bay(east, -56.7 + i * 12.6, 11.2, i);
  // 通往展示館的兩個開口：補滿黑金門楣，不再露出上方天空
  for (const x of [-45.2, 45.2]) { box(18.8, 4.1, 0.2, matte, x, 5.6, -66.75); box(18.8, 0.1, 0.3, gold, x, 3.55, -66.7); stick([x - 9.3, 3.48, -66.55], [x + 9.3, 3.48, -66.55], WARM, 0.04, 2.4); haze([V(x - 9.3, 3.5, -66.6), V(x + 9.3, 3.5, -66.6)], [V(x - 9.3, 4.8, -66.6), V(x + 9.3, 4.8, -66.6)], WARM, 0.5); }

  // ================= 各區：淺色金邊地毯、燈環、重點打光 =================
  const pale = new THREE.MeshLambertMaterial({ color: "#40362f" });
  const stage = (cx: number, cz: number, w: number, d: number, lamp = true) => {
    const s = slab(roundRect(cx, cz, w, d, 1.2, 0)), face = new THREE.ShapeGeometry(s, 4); face.rotateX(-Math.PI / 2); add(face, pale, 0, 0.052, 0);
    for (const g of [-0.12, -0.55]) add(tube(roundRect(cx, cz, w, d, 1.2, 0.06, g), g === -0.12 ? 0.05 : 0.022, true, 150, 4), gold, 0, 0, 0);
    const k = Math.max(1, Math.round(w / 11)); for (let i = 0; i < k; i++) { const x = cx - w / 2 + ((i + 0.5) * w) / k; spot(x, 0.075, cz, Math.min(d, w / k) * 1.25, "#ffcf96", 0.13, [-Math.PI / 2, 0, 0]);
      if (!lamp) continue; const R = Math.min(2.6, d * 0.2); for (const [q, h] of [[R, 6.6], [R * 0.6, 6.35]] as const) { add(new THREE.TorusGeometry(q, 0.07, 6, 44), gold, x, h, cz, solids, [Math.PI / 2, 0, 0]); glow(new THREE.TorusGeometry(q, 0.05, 5, 44), "#ffc67c", 2.6, place(x, h - 0.06, cz).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))); for (let j = 0; j < 3; j++) cyl(0.01, 0.01, CEILING - h, gold, x + Math.cos(j * 2.09) * q, (CEILING + h) / 2, cz + Math.sin(j * 2.09) * q, 4); } }
  };
  for (const [x, z, w, d, lamp] of [[-69.5, 1, 20, 18, 1], [-67.5, -45, 24, 17, 1], [-31.5, -57, 15, 10, 1], [-18, -39.8, 14, 9, 1], [12.5, -50, 19, 18, 1], [32, -34, 12, 10, 1], [59, -36, 18, 18, 1], [79, -41, 10, 14, 1], [-25.5, -4.5, 20, 15, 1], [-7, 3.5, 11, 8, 1], [13, -13, 9, 8, 1], [33, -14.5, 11, 8, 1], [66, 2, 28, 17, 1], [-22, 33.2, 34, 6, 0], [-24, 47.6, 38, 12.6, 1], [12, 34, 14, 10, 0], [36, 59, 16, 8, 0], [68.5, 32.6, 34, 6, 1]] as const) stage(x, z, w, d, lamp === 1);

  // 展示牆：上緣燈帶往下洗牆；櫃台：底部燈帶
  for (const p of places.walls) { const g = at(p.x, 0, p.z, p.ry); g.updateWorldMatrix(true, false); const T = (x: number, y: number, z: number) => V(x, y, z).applyMatrix4(g.matrixWorld), h = p.w / 2;
    box(p.w + 0.1, 0.07, 0.34, gold, 0, 3.02, 0, g); for (const s of [-1, 1]) { box(0.07, 2.95, 0.24, gold, s * h, 1.5, 0, g); const z = s * 0.13, a = T(-h + 0.1, 2.9, z), b = T(h - 0.1, 2.9, z); stick([a.x, a.y, a.z], [b.x, b.y, b.z], WARM, 0.022, 2.2); haze([a, b], [T(-h + 0.1, 1.1, z), T(h - 0.1, 1.1, z)], WARM, 0.62); } }
  for (const p of places.counters) { const g = at(p.x, 0, p.z, p.ry); g.updateWorldMatrix(true, false); const T = (x: number, y: number, z: number) => V(x, y, z).applyMatrix4(g.matrixWorld), h = p.w / 2;
    for (const s of [-1, 1]) { const a = T(-h, 0.08, s * 0.49), b = T(h, 0.08, s * 0.49); stick([a.x, a.y, a.z], [b.x, b.y, b.z], WARM, 0.02, 2.2); haze([a, b], [T(-h, 0.08, s * 1.4), T(h, 0.08, s * 1.4)], WARM, 0.45); } }
  // 柱子：上下各一圈金環燈
  for (const x of [-45, 0, 45]) for (const z of [-43.5, 0, 43.5]) for (const y of [1.45, 6.7]) { box(0.66, 0.07, 0.66, gold, x, y, z); glow(new THREE.BoxGeometry(0.63, 0.04, 0.63), WARM, 2, place(x, y + 0.06, z)); }

  // ================= 店外門面：入口與出口的發光大拱、上下燈帶 =================
  { const f = at(0, 0, 69.1); for (const x of [-67.5, 67.5]) { arch(f, x, 0, 0, 12.4, 8.2, 3, 3); arch(f, x, 0, -0.02, 13.6, 8.7, 3.6, 1.6); }
    for (const [y, x1, x2] of [[8.75, -91, 91], [4.35, -60, 60]] as const) { stick([x1, y, 68.35], [x2, y, 68.35], WARM, 0.05, 2.4); haze([V(x1, y, 68.3), V(x2, y, 68.3)], [V(x1, y + (y > 6 ? -1.6 : 1.4), 68.3), V(x2, y + (y > 6 ? -1.6 : 1.4), 68.3)], WARM, 0.55); }
    for (const [x, y, R, g] of [[-52, 6.5, 1.3, 0], [-39, 6.2, 0.8, 1], [39, 6.2, 0.8, 1], [52, 6.5, 1.3, 0], [-84, 6.5, 1.2, 0], [84, 6.5, 1.2, 0]] as const) daisy(f, x, y, -0.75, R, g === 1); }

  for (let i = 0; i < 34; i++) { const x = -88 + r() * 40, z = 14 + r() * 50; if (Math.hypot(x + 77.5, z - 50.5) < 4.6 || (Math.abs(x + 60.6) < 2.6 && Math.abs(z - 52.4) < 4.8) || (Math.abs(x + 67.5) < 6 && z > 44)) continue; bloom(x, 0.05, z, 0.6 + r() * 0.4, solids, 0.02); }

  // ================= 收成少數幾個可一次畫完的零件 =================
  const lightGeo = mergeGeometries(lit)!; lightGeo.computeBoundingSphere();
  const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }); glows.add(new THREE.Mesh(lightGeo, lightMat));
  const lineTex = canvasTexture(4, 64, (c) => { const g = c.createLinearGradient(0, 0, 0, 64); for (let i = 0; i <= 8; i++) { const k = (1 - i / 8) ** 2.4; g.addColorStop(i / 8, `rgba(255,255,255,${k})`); } c.clearRect(0, 0, 4, 64); c.fillStyle = g; c.fillRect(0, 0, 4, 64); });
  const dotTex = canvasTexture(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(255,255,255,${(1 - i / 8) ** 2.6})`); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const hazeMat = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false });
  const hazes = [hazeMat(lineTex), hazeMat(dotTex)]; [hazeLine, hazeDot].forEach((list, i) => { const m = new THREE.Mesh(mergeGeometries(list)!, hazes[i]); m.renderOrder = 3; glows.add(m); });
  const lightMirror = new THREE.ShaderMaterial({
    uniforms, defines: { MIRROR: "" }, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vWorld; varying vec3 vTone; void main(){ vec3 p = (modelMatrix * vec4(position, 1.)).xyz; ${MIRROR_VERTEX} vWorld = p; vTone = color; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform mat4 viewProjection; uniform float power; varying vec3 vWorld; varying vec3 vTone; void main(){ float strength = 1.; ${MIRROR_FRAGMENT} gl_FragColor = vec4(vTone * strength * power * .3, 1.);\n#include <colorspace_fragment>\n}`,
  });
  const cityMirror = cityMaterial(true), mirrors = [new THREE.Mesh(lightGeo, lightMirror), new THREE.Mesh(pane, cityMirror)];
  for (const m of mirrors) { m.frustumCulled = false; m.renderOrder = 2; m.onBeforeRender = (_r, _s, cam) => { uniforms.viewProjection.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); }; glows.add(m); }

  // ---- 金屬要有東西可以映：暗室加幾條暖光帶 ----
  const room = new THREE.Scene(); room.background = new THREE.Color("#0c0a0b");
  const strip = (w: number, h: number, hex: string, power: number, x: number, y: number, z: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(power), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  strip(9, 1, "#ffc98a", 9, 0, 6, -3); strip(9, 1, "#ffc98a", 9, 0, 6, 4); strip(1, 7, "#ffb765", 7, 7, 1, 0); strip(7, 4, "#5a6cc0", 0.8, -7, 1, 0); strip(6, 0.6, "#ffe0b0", 6, 0, 2.5, 7); strip(14, 14, "#2a2019", 1, 0, -6, 0);
  const bake = () => { const pmrem = new THREE.PMREMGenerator(renderer), texture = pmrem.fromScene(room, 0.03).texture; pmrem.dispose(); return texture; };

  return { solids, glows, colliders, environment: bake(),
    setTime(night, power) {
      uniforms.night.value = night; uniforms.power.value = power ? 1 : 0; const k = power ? 1 : 0.04;
      lightMat.color.setScalar(k); ceilingMat.color.setScalar(power ? 1 : 0.12); beige.color.set("#594537").multiplyScalar(power ? 1 : 0.15); for (const m of hazes) m.color.setScalar(power ? 1 : 0);
    },
    setReflections(on) { for (const m of mirrors) m.visible = on; },
    releaseTextures() {
      day.dispose(); dusk.dispose();
      for (const root of [solids, glows]) root.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; m?.map?.dispose(); m?.emissiveMap?.dispose();
      });
    },
    rebuildEnvironment() { this.environment = bake(); return this.environment; },
  };
}
