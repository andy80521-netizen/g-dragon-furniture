// 店員制服（黑金雛菊）：黑色開領短袖襯衫、白色內搭、工裝束口褲、雛菊球鞋、識別證。
// 每位店員合併成 6 個網格（身體、頭髮、四肢），所有店員共用同一個材質與一張圖集，
// 細節比舊模型多，但繪製次數少很多。骨架位置與舊模型相同，走路與坐下動作不用改。
import * as THREE from "three";

export type BadgeTier = "gold" | "silver" | "bronze";
export interface StaffLook { skin: string; hair: string; female: boolean; hairStyle: number }

const C = {
  cloth: "#212127", clothLight: "#303038", clothEdge: "#484853", white: "#f3f1ec", gold: "#d9a93c",
  goldDark: "#a87a22", silver: "#c3c8cf", strap: "#101013", sole: "#efede8", lip: "#c2606f",
};
const BADGE: Record<BadgeTier, string> = { gold: "#d9a93c", silver: "#c3c8cf", bronze: "#8f7f6e" };

// ---------- 圖集：背後大雛菊、胸章、名牌、識別證、鞋面雛菊 ----------
const ATLAS_W = 1024, ATLAS_H = 512;
type Rect = readonly [x: number, y: number, w: number, h: number];
const CELL = {
  back: [0, 0, 512, 512], chest: [524, 6, 160, 160], tag: [524, 180, 256, 80], shoe: [700, 6, 128, 128],
  pocket: [842, 6, 96, 96], badge: [524, 276, 160, 224], blank: [960, 448, 64, 64],
} satisfies Record<string, Rect>;

/** 黑花瓣、金色描邊、金色花心；stem 時加上花莖與兩片葉子 */
function daisy(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, line: number,
  petal: string, outline: string, stem = false): void {
  ctx.save(); ctx.translate(x, y);
  ctx.strokeStyle = outline; ctx.lineWidth = line; ctx.lineJoin = "round"; ctx.lineCap = "round";
  if (stem) {
    ctx.beginPath(); ctx.moveTo(r * 0.06, r * 0.9); ctx.quadraticCurveTo(r * 0.02, r * 1.6, -r * 0.42, r * 2.3); ctx.stroke();
    for (const [sx, sy, dx, dy] of [[-0.12, 1.86, -0.72, -0.36], [-0.06, 1.7, 0.78, -0.34]] as const) {
      ctx.beginPath(); ctx.moveTo(sx * r, sy * r);
      ctx.quadraticCurveTo((sx + dx * 0.35) * r, (sy + dy * 1.35) * r, (sx + dx) * r, (sy + dy) * r);
      ctx.quadraticCurveTo((sx + dx * 0.8) * r, (sy + dy * 0.05) * r, sx * r, sy * r); ctx.stroke();
    }
  }
  // 大圖有前後兩層花瓣；小圖只畫一層，遠看才不會糊成一個圓
  const petals = r > 100 ? 13 : 12;
  for (const half of r > 100 ? [0.5, 0] : [0]) for (let i = 0; i < petals; i += 1) {
    ctx.save(); ctx.rotate(((i + half) / petals) * Math.PI * 2); if (half) ctx.scale(0.93, 0.93);
    ctx.beginPath(); ctx.moveTo(0, -r * 0.24);
    ctx.bezierCurveTo(-r * 0.24, -r * 0.55, -r * 0.2, -r * 0.98, 0, -r);
    ctx.bezierCurveTo(r * 0.2, -r * 0.98, r * 0.24, -r * 0.55, 0, -r * 0.24);
    ctx.fillStyle = petal; ctx.fill(); ctx.stroke(); ctx.restore();
  }
  ctx.fillStyle = C.gold; ctx.beginPath(); ctx.arc(0, 0, r * 0.29, 0, Math.PI * 2); ctx.fill();
  if (r > 40) {
    ctx.fillStyle = C.goldDark;
    for (let i = 1; i < 90; i += 1) {
      const a = i * 2.39996, d = Math.sqrt(i / 90) * r * 0.27;
      ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.012, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}
function makeAtlas(): THREE.Texture | null {
  const canvas = document.createElement("canvas"); canvas.width = ATLAS_W; canvas.height = ATLAS_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null; // 沒有畫布時只少了圖案，衣服顏色仍正確
  const fill = (r: Rect, color: string) => { ctx.fillStyle = color; ctx.fillRect(r[0] - 5, r[1] - 5, r[2] + 10, r[3] + 10); }; // 多塗 5px，縮小時不會滲出白邊
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, ATLAS_W, ATLAS_H);
  fill(CELL.back, C.cloth); daisy(ctx, 268, 160, 142, 6, "#101014", C.gold, true);
  fill(CELL.chest, C.cloth); daisy(ctx, 604, 86, 70, 4.5, "#101014", C.gold);
  fill(CELL.tag, C.gold); ctx.strokeStyle = C.goldDark; ctx.lineWidth = 5; ctx.strokeRect(528, 184, 248, 72);
  daisy(ctx, 564, 220, 22, 2, C.cloth, C.cloth);
  ctx.fillStyle = C.cloth; ctx.font = "800 24px Arial, sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillText("GD FURNITURE", 596, 222, 170);
  fill(CELL.shoe, C.sole); daisy(ctx, 764, 70, 56, 2, "#15151a", "#15151a");
  fill(CELL.pocket, C.clothLight); daisy(ctx, 890, 54, 42, 2, "#ffffff", "#d8d6d0");
  fill(CELL.badge, "#141418"); daisy(ctx, 608, 346, 46, 3.5, "#141418", C.gold, true);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

// ---------- 合併幾何：位置、法線、圖集座標、頂點顏色 ----------
const blankUV: [number, number] = [(CELL.blank[0] + 32) / ATLAS_W, 1 - (CELL.blank[1] + 32) / ATLAS_H];
interface Ring { y: number; rx: number; rz: number; cx?: number; cz?: number }
type Surface = (theta: number, y: number, off?: number) => THREE.Vector3;

class Builder {
  private pos: number[] = []; private nor: number[] = []; private uv: number[] = []; private col: number[] = [];
  private index: number[] = [];
  private static colors = new Map<string, THREE.Color>();
  private static color(hex: string): THREE.Color {
    let c = Builder.colors.get(hex);
    if (!c) { c = new THREE.Color(hex); Builder.colors.set(hex, c); }
    return c;
  }
  private vertex(p: THREE.Vector3, n: THREE.Vector3, u: number, v: number, c: THREE.Color): number {
    this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.uv.push(u, v); this.col.push(c.r, c.g, c.b);
    return this.pos.length / 3 - 1;
  }
  /** 加入一般幾何；rot 為弧度 */
  add(geo: THREE.BufferGeometry, color: string, at: [number, number, number], scale: [number, number, number] = [1, 1, 1],
    rot: [number, number, number] = [0, 0, 0]): this {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...at),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale));
    const nm = new THREE.Matrix3().getNormalMatrix(m), c = Builder.color(color), base = this.pos.length / 3;
    const p = geo.getAttribute("position"), n = geo.getAttribute("normal");
    for (let i = 0; i < p.count; i += 1) {
      this.vertex(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m),
        new THREE.Vector3().fromBufferAttribute(n, i).applyMatrix3(nm).normalize(), blankUV[0], blankUV[1], c);
    }
    for (let i = 0; i < geo.index!.count; i += 1) this.index.push(base + geo.index!.getX(i));
    geo.dispose();
    return this;
  }
  ball(r: number, color: string, at: [number, number, number], scale?: [number, number, number], seg = 10, rot?: [number, number, number]): this {
    return this.add(new THREE.SphereGeometry(r, seg, Math.max(5, Math.round(seg * 0.7))), color, at, scale, rot);
  }
  box(w: number, h: number, d: number, color: string, at: [number, number, number], rot?: [number, number, number]): this {
    return this.add(new THREE.BoxGeometry(w, h, d), color, at, [1, 1, 1], rot);
  }
  /** 兩點之間的扁帶，寬面朝前 */
  bar(p: [number, number, number], q: [number, number, number], w: number, d: number, color: string): this {
    const a = new THREE.Vector3(...p), y = new THREE.Vector3(...q).sub(a), len = y.length(), at = a.addScaledVector(y, 0.5);
    y.normalize();
    const x = new THREE.Vector3().crossVectors(y, new THREE.Vector3(0, 0, 1)).normalize(), z = new THREE.Vector3().crossVectors(x, y);
    const e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    return this.box(w, len, d, color, [at.x, at.y, at.z], [e.x, e.y, e.z]);
  }
  /** 沿曲面貼一塊格子；有 cell 時貼圖集圖案，否則用純色 */
  patch(s: Surface, t0: number, t1: number, y0: number, y1: number, off: number,
    paint: string | Rect, nt = 4, ny = 3, skew: (v: number) => [number, number] = () => [t0, t1],
    tint?: (theta: number, y: number) => string): this {
    const cell = typeof paint === "string" ? null : paint, c = Builder.color(cell ? "#ffffff" : paint as string);
    const base = this.pos.length / 3, e = 0.004;
    for (let j = 0; j <= ny; j += 1) for (let i = 0; i <= nt; i += 1) {
      const u = i / nt, v = j / ny, [a, b] = skew(v), t = a + (b - a) * u, y = y0 + (y1 - y0) * v;
      const n = s(t + e, y).sub(s(t - e, y)).cross(s(t, y + e).sub(s(t, y - e))).normalize();
      this.vertex(s(t, y, off), n, cell ? (cell[0] + 1 + (cell[2] - 2) * u) / ATLAS_W : blankUV[0],
        cell ? 1 - (cell[1] + cell[3] - 1 - (cell[3] - 2) * v) / ATLAS_H : blankUV[1], tint ? Builder.color(tint(t, y)) : c);
    }
    for (let j = 0; j < ny; j += 1) for (let i = 0; i < nt; i += 1) {
      const a = base + j * (nt + 1) + i, d = a + nt + 1;
      this.index.push(a, a + 1, d + 1, a, d + 1, d);
    }
    return this;
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Int8BufferAttribute(this.nor.map((v) => Math.round(v * 127)), 3, true));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.index);
    g.computeBoundingSphere();
    return g;
  }
}
/** 由橫切面疊成的曲面。theta=0 是正前方，+π/2 是模型的 +x 側；power 越大越方 */
function surface(rings: Ring[], power = 2, smooth = false): Surface {
  const e = 2 / power;
  return (theta, y, off = 0) => {
    let i = 0;
    while (i < rings.length - 2 && y > rings[i + 1]!.y) i += 1;
    const a = rings[i]!, b = rings[i + 1]!, k = Math.min(1, Math.max(0, (y - a.y) / (b.y - a.y)));
    const h = smooth ? [rings[i - 1] ?? a, rings[i + 2] ?? b] as const : null;
    // smooth：Catmull-Rom 曲線，臉部才不會有一圈圈的折痕
    const mix = (key: "rx" | "rz" | "cx" | "cz") => {
      const p = a[key] ?? 0, q = b[key] ?? 0;
      if (!h) return p + (q - p) * k;
      const o = h[0][key] ?? 0, n = h[1][key] ?? 0;
      return Math.max(key[0] === "r" ? 0.004 : -1, 0.5 * (2 * p + (q - o) * k + (2 * o - 5 * p + 4 * q - n) * k * k + (3 * p - o - 3 * q + n) * k ** 3));
    };
    const s = Math.sin(theta), c = Math.cos(theta);
    return new THREE.Vector3(
      mix("cx") + Math.sign(s) * Math.abs(s) ** e * (mix("rx") + off), y,
      mix("cz") + Math.sign(c) * Math.abs(c) ** e * (mix("rz") + off));
  };
}
const PI = Math.PI;

// ---------- 身體 ----------
const JACKET = surface([
  { y: 0.79, rx: 0.318, rz: 0.212 }, { y: 1.0, rx: 0.318, rz: 0.208 }, { y: 1.25, rx: 0.325, rz: 0.205 },
  { y: 1.4, rx: 0.335, rz: 0.194 }, { y: 1.465, rx: 0.33, rz: 0.178 }, { y: 1.525, rx: 0.255, rz: 0.15 },
  { y: 1.57, rx: 0.14, rz: 0.118 }, { y: 1.6, rx: 0.1, rz: 0.1 },
], 2.5);
const TEE = surface([
  { y: 0.93, rx: 0.29, rz: 0.182 }, { y: 1.25, rx: 0.3, rz: 0.184 }, { y: 1.4, rx: 0.3, rz: 0.174 },
  { y: 1.5, rx: 0.22, rz: 0.14 }, { y: 1.555, rx: 0.108, rz: 0.106 },
], 2.4);
const HIPS = surface([
  { y: 0.76, rx: 0.2, rz: 0.13 }, { y: 0.84, rx: 0.252, rz: 0.168 }, { y: 0.96, rx: 0.252, rz: 0.172 },
], 2.3);
/** 襯衫前襟的開口（弧度），下擺窄、胸口寬 */
const openAt = (y: number) => 0.17 + 0.13 * Math.min(1, Math.max(0, (y - 0.79) / 0.5));

function addShirt(b: Builder, tier: BadgeTier): void {
  // 褲腰、皮帶、白色內搭
  b.patch(HIPS, -PI, PI, 0.76, 0.96, 0, C.cloth, 20, 3);
  b.patch(HIPS, -0.8, 0.8, 0.915, 0.955, 0.012, C.strap, 8, 1);
  b.box(0.066, 0.046, 0.014, C.silver, [0, 0.935, 0.19]).box(0.042, 0.026, 0.016, C.strap, [0, 0.935, 0.191]);
  b.patch(TEE, -1.2, 1.2, 0.95, 1.555, 0, C.white, 12, 9);
  // 襯衫：前片黑、腋下白色側片、背後黑，左右各半
  const side0 = 1.3, side1 = 1.72;
  for (const s of [1, -1]) {
    const strip = (t0: number, t1: number, y0: number, y1: number, off: number, paint: string, nt: number, ny: number) =>
      b.patch(JACKET, s > 0 ? t0 : -t1, s > 0 ? t1 : -t0, y0, y1, off, paint, nt, ny);
    b.patch(JACKET, 0, 0, 0.79, 1.6, 0, C.cloth, 8, 20,
      (v) => { const o = openAt(0.79 + 0.81 * v); return s > 0 ? [o, side0] : [-side0, -o]; });
    strip(side0, side1, 0.79, 1.3, 0, C.white, 3, 6);
    strip(side0, side1, 1.3, 1.6, 0, C.cloth, 3, 9);
    strip(side1, PI, 0.905, 1.6, 0, C.cloth, 8, 18);
    strip(side1, PI, 0.79, 0.905, 0, C.white, 8, 2);
    strip(side1, PI, 0.9, 0.908, 0.003, C.gold, 8, 1);           // 背後金色滾邊
    strip(side0 - 0.012, side0 + 0.012, 0.79, 1.3, 0.003, C.clothEdge, 1, 5);
    strip(0.2, PI, 0.752, 0.795, -0.012, C.white, 14, 1);          // 露出的內搭下擺
    // 前襟車線
    b.patch(JACKET, 0, 0, 0.8, 1.3, 0.003, C.clothEdge, 1, 8,
      (v) => { const o = openAt(0.8 + 0.5 * v) + 0.09; return s > 0 ? [o, o + 0.012] : [-o - 0.012, -o]; });
    // 開領：下片翻領與上片後領
    b.patch(JACKET, 0, 0, 1.3, 1.5, 0.013, C.clothLight, 4, 7, (v) => {
      const o = openAt(1.3 + 0.2 * v) - 0.02, w = v < 0.72 ? 0.02 + 0.4 * (v / 0.72) : 0.42 - 0.3 * ((v - 0.72) / 0.28);
      return s > 0 ? [o, o + w] : [-o - w, -o];
    });
    b.patch(JACKET, 0, 0, 1.515, 1.605, 0.02, C.clothLight, 12, 4, (v) => {
      const o = 0.5 + 0.1 * v; return s > 0 ? [o, PI] : [-PI, -o];
    });
    // 胸前口袋與袋蓋
    const p0 = 0.46, p1 = 1.0;
    strip(p0, p1, 1.12, 1.3, 0.006, C.clothEdge, 5, 1); strip(p0 + 0.012, p1 - 0.012, 1.124, 1.3, 0.009, C.cloth, 5, 1);
    strip(p0 - 0.02, p1 + 0.02, 1.255, 1.3, 0.016, C.clothEdge, 5, 1); strip(p0 - 0.008, p1 + 0.008, 1.26, 1.3, 0.019, C.clothLight, 5, 1);
  }
  for (const y of [0.88, 0.99, 1.1, 1.21]) {
    const p = JACKET(openAt(y) + 0.045, y, 0.004); b.ball(0.0085, "#50505a", [p.x, p.y, p.z], [1, 1, 0.5], 6);
  }
  // 左胸雛菊與金色名牌（在 +x 側，和設計圖相同）
  b.patch(JACKET, 0.55, 0.98, 1.305, 1.415, 0.006, CELL.chest, 5, 4);
  b.patch(JACKET, 0.5, 0.94, 1.262, 1.296, 0.023, CELL.tag, 5, 1);
  // 背後大雛菊
  b.patch(JACKET, PI - 0.86, PI + 0.86, 0.945, 1.435, 0.004, CELL.back, 12, 10);
  // 項鍊、掛繩與識別證
  b.add(new THREE.TorusGeometry(0.105, 0.006, 5, 24), C.gold, [0, 1.535, 0.035], [1, 1, 1], [1.15, 0, 0]);
  for (const s of [1, -1]) {
    const a: [number, number, number] = [s * 0.092, 1.55, 0.112], mid: [number, number, number] = [s * 0.05, 1.4, 0.186];
    b.bar(a, mid, 0.017, 0.005, C.strap).bar(mid, [s * 0.007, 1.262, 0.203], 0.017, 0.005, C.strap);
  }
  const metal = BADGE[tier];
  b.box(0.02, 0.034, 0.012, metal, [0, 1.25, 0.208]);
  b.box(0.106, 0.15, 0.01, metal, [0, 1.157, 0.206]).box(0.098, 0.142, 0.012, "#141418", [0, 1.159, 0.208]);
  b.patch((t, y, off = 0) => new THREE.Vector3(t, y, 0.2145 + off), -0.045, 0.045, 1.096, 1.222, 0, CELL.badge, 1, 1);
}

const FACE = surface([
  { y: 1.612, rx: 0.02, rz: 0.03, cz: 0.08 }, { y: 1.628, rx: 0.07, rz: 0.075, cz: 0.066 }, { y: 1.67, rx: 0.122, rz: 0.13, cz: 0.042 },
  { y: 1.735, rx: 0.163, rz: 0.172, cz: 0.018 }, { y: 1.81, rx: 0.184, rz: 0.194, cz: 0.004 }, { y: 1.88, rx: 0.19, rz: 0.198 },
  { y: 1.95, rx: 0.178, rz: 0.186 }, { y: 2.02, rx: 0.12, rz: 0.13 }, { y: 2.05, rx: 0.02, rz: 0.02 },
], 2.1, true);
function addHead(b: Builder, look: StaffLook): void {
  const { skin, hair, female } = look, base = new THREE.Color(skin), warm = new THREE.Color("#e8848f");
  const tone = (f: number) => `#${base.clone().multiplyScalar(f).getHexString()}`;
  b.add(new THREE.CylinderGeometry(0.068, 0.084, 0.2, 12), tone(0.93), [0, 1.59, 0]);
  // 腮紅直接畫在臉的頂點顏色上
  b.patch(FACE, -PI, PI, 1.612, 2.05, 0, skin, 36, 24, undefined, (t, y) => {
    const d = ((Math.abs(t) - 0.66) / 0.2) ** 2 + ((y - 1.765) / 0.034) ** 2;
    return d > 4 ? skin : `#${base.clone().lerp(warm, 0.34 * Math.exp(-d)).getHexString()}`;
  });
  for (const s of [1, -1]) {
    b.ball(0.046, skin, [s * 0.184, 1.805, -0.004], [0.45, 1, 0.75], 9).ball(0.026, tone(0.82), [s * 0.199, 1.808, 0.002], [0.3, 1, 0.7], 7);
    b.add(new THREE.TorusGeometry(0.016, 0.0042, 5, 12), C.silver, [s * 0.196, 1.748, 0], [1, 1, 1], [0, PI / 2, 0]);
    const e = FACE(s * 0.41, 1.842), turn: [number, number, number] = [0, s * 0.36, 0];
    b.ball(0.036, "#fbfaf8", [e.x, e.y, e.z - 0.008], [1.05, 0.95, 0.42], 12, turn);
    b.ball(0.024, "#2f1d13", [e.x, e.y, e.z + 0.0015], [1, 1.12, 0.36], 10, turn);
    b.ball(0.0072, "#ffffff", [e.x - 0.007, e.y + 0.011, e.z + 0.0105], [1, 1, 0.5], 6);
    b.add(new THREE.TorusGeometry(0.036, female ? 0.0062 : 0.0048, 5, 14, PI), "#1f1511", [e.x, e.y + 0.003, e.z + 0.0035], [1.05, 0.92, 1], turn);
    const w = FACE(s * 0.43, 1.912, 0.002);
    b.box(0.076, female ? 0.011 : 0.016, 0.012, hair, [w.x, w.y, w.z], [-0.15, s * 0.42, s * 0.03]);
  }
  b.ball(0.024, tone(0.95), [0, 1.782, 0.196], [0.8, 1.3, 0.8], 10);
  const m = FACE(0, 1.715);
  b.add(new THREE.TorusGeometry(0.034, 0.0058, 6, 14, PI * 0.8), female ? C.lip : tone(0.55), [0, m.y + 0.022, m.z + 0.001], [1.1, 0.75, 1], [-0.12, 0, PI * 1.1]);
  // 後腦與鬢角：戴帽子時也看得到
  b.ball(0.2, hair, [0, 1.83, -0.052], [0.96, 1.04, 0.86], 16);
  for (const s of [1, -1]) b.ball(0.036, hair, [s * 0.176, 1.87, 0.045], [0.5, 1.7, 0.9], 8);
  if (female && look.hairStyle === 2) {
    b.ball(0.2, hair, [0, 1.62, -0.135], [0.96, 1.35, 0.46], 14);
    for (const s of [1, -1]) b.ball(0.062, hair, [s * 0.178, 1.7, 0.0], [0.6, 2.6, 0.9], 9);
  } else if (!female) {
    for (const x of [-0.11, -0.055, 0, 0.055, 0.11]) lock(b, hair, [x, 1.76, -0.16 + Math.abs(x) * 0.35], [x * 0.7, -1, -0.02], 0.16, 0.044);
  }
}
/** 一束頭髮：從 root 沿 dir 長出，前端收尖 */
function lock(b: Builder, color: string, root: [number, number, number], dir: [number, number, number], len: number, w: number): void {
  const profile = [[0.0, 0], [0.75, 0.16], [1, 0.38], [0.72, 0.7], [0.32, 0.9], [0.01, 1]].map(([r, y]) => new THREE.Vector2(r! * w, y! * len));
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize()));
  b.add(new THREE.LatheGeometry(profile, 7), color, root, [1, 1, 1], [e.x, e.y, e.z]);
}
/** 頭頂頭髮獨立一塊，戴廚師帽、安全帽時隱藏，避免穿出帽子 */
function addHairTop(b: Builder, look: StaffLook): void {
  const { hair, female, hairStyle } = look;
  b.ball(0.215, hair, [0, 1.912, -0.038], [1, 0.88, 1], 20);
  if (female) {
    for (const s of [1, -1]) b.ball(0.1, hair, [s * 0.088, 1.985, 0.108], [1.15, 0.46, 0.6], 12, [0.55, s * 0.45, -s * 0.55]);
    if (hairStyle !== 2) b.ball(0.092, hair, [0, 2.115, -0.085], [1, 0.9, 1], 14)
      .add(new THREE.TorusGeometry(0.055, 0.013, 6, 18), C.gold, [0, 2.058, -0.075], [1, 1, 1], [PI / 2 - 0.3, 0, 0]);
    return;
  }
  // 凌亂短髮：瀏海往下、兩側蓋住耳朵上緣、頭頂往外散開
  const k = hairStyle === 3 ? 1 : 0.74;
  for (const [x, dx, len] of [[-0.14, -0.35, 0.15], [-0.092, 0.12, 0.165], [-0.045, -0.22, 0.15], [0.01, 0.28, 0.165], [0.06, -0.15, 0.15], [0.105, 0.2, 0.165], [0.148, 0.4, 0.15]] as const)
    lock(b, hair, [x, 2.035 - Math.abs(x) * 0.25, 0.128 - x * x * 2.4], [dx, -1, 0.36], len * k, 0.04);
  for (const s of [1, -1]) for (const [z, y, dz] of [[0.075, 1.99, 0.25], [0.02, 1.99, -0.1], [-0.045, 1.98, -0.3], [-0.11, 1.96, -0.45]] as const)
    lock(b, hair, [s * 0.166, y, z], [s * 0.2, -1, dz], 0.19 * k, 0.04);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * PI * 2 + 0.25, q = i % 2 ? 0.05 : 0.105;
    lock(b, hair, [Math.sin(a) * q, 2.075 - q * 0.35, Math.cos(a) * q - 0.045], [Math.sin(a + 0.35), i % 2 ? 0.28 : -0.12, Math.cos(a + 0.35)], 0.15 * k, 0.046);
  }
}

// ---------- 四肢（座標以肩膀、髖關節為原點，與舊模型相同） ----------
function addArm(b: Builder, side: 1 | -1, skin: string): void {
  const sleeve = surface([
    { y: -0.345, rx: 0.12, rz: 0.13 }, { y: -0.2, rx: 0.112, rz: 0.126 }, { y: -0.09, rx: 0.1, rz: 0.124, cx: -side * 0.006 },
    { y: -0.02, rx: 0.08, rz: 0.112, cx: -side * 0.02 }, { y: 0.025, rx: 0.048, rz: 0.084, cx: -side * 0.045 }, { y: 0.045, rx: 0.01, rz: 0.02, cx: -side * 0.06 },
  ], 2.2);
  const arm = surface([
    { y: -0.655, rx: 0.038, rz: 0.043 }, { y: -0.56, rx: 0.047, rz: 0.052 }, { y: -0.45, rx: 0.056, rz: 0.06 }, { y: -0.3, rx: 0.062, rz: 0.066 },
  ]);
  b.patch(sleeve, -PI, PI, -0.345, 0.045, 0, C.cloth, 18, 12);
  b.patch(sleeve, -PI, PI, -0.382, -0.335, -0.007, C.white, 16, 1);
  b.patch(sleeve, -PI, PI, -0.325, -0.319, 0.002, C.clothEdge, 16, 1);
  b.patch(arm, -PI, PI, -0.655, -0.3, 0, skin, 12, 6);
  // 袖襻與金釦
  const o = side * PI / 2;
  b.patch(sleeve, o - 0.17, o + 0.17, -0.345, -0.235, 0.004, C.clothLight, 4, 3);
  b.ball(0.017, C.gold, [side * 0.122, -0.262, 0], [0.5, 1, 1], 9);
  // 手掌、手指、拇指
  b.ball(0.05, skin, [0, -0.69, 0.004], [0.62, 1.1, 0.95], 10);
  for (let i = 0; i < 4; i += 1)
    b.add(new THREE.CapsuleGeometry(0.0125, 0.055, 2, 6), skin, [-side * 0.006, -0.757 + Math.abs(i - 1.4) * 0.006, 0.036 - i * 0.0235], [1, 1, 1], [0, 0, -side * 0.12]);
  b.add(new THREE.CapsuleGeometry(0.0135, 0.045, 2, 6), skin, [-side * 0.016, -0.7, 0.056], [1, 1, 1], [-0.45, 0, 0]);
  if (side > 0) { // 智慧手錶
    b.patch(arm, -PI, PI, -0.635, -0.603, 0.006, C.strap, 12, 1);
    b.box(0.016, 0.054, 0.05, C.silver, [0.045, -0.619, 0]).box(0.018, 0.046, 0.042, "#08080a", [0.0462, -0.619, 0]);
  }
}
function addLeg(b: Builder, side: 1 | -1): void {
  const leg = surface([
    { y: -0.81, rx: 0.07, rz: 0.076 }, { y: -0.765, rx: 0.073, rz: 0.08 }, { y: -0.735, rx: 0.106, rz: 0.114 },
    { y: -0.62, rx: 0.112, rz: 0.12 }, { y: -0.4, rx: 0.112, rz: 0.124 }, { y: -0.1, rx: 0.12, rz: 0.142 }, { y: 0.03, rx: 0.112, rz: 0.14 },
  ], 2.15);
  b.patch(leg, -PI, PI, -0.81, 0.03, 0, C.cloth, 16, 14);
  const out = side * PI / 2;
  b.patch(leg, out - 0.08, out + 0.08, -0.735, 0.0, 0.004, C.white, 1, 8);  // 側邊白線
  b.patch(leg, -PI, PI, -0.752, -0.746, 0.004, C.clothEdge, 16, 1);
  // 工裝口袋：略朝前，正面與側面都看得到
  const dir = side * 1.12, m = (x: number, y: number, z: number): [number, number, number] =>
    [Math.sin(dir) * z * 1 + Math.cos(dir) * x, y, Math.cos(dir) * z - Math.sin(dir) * x];
  const r: [number, number, number] = [0, dir, 0];
  b.box(0.15, 0.25, 0.05, C.clothLight, m(0, -0.39, 0.122), r);
  b.box(0.158, 0.006, 0.055, C.clothEdge, m(0, -0.516, 0.122), r);
  b.box(0.164, 0.068, 0.062, C.cloth, m(0, -0.285, 0.122), r).box(0.166, 0.005, 0.064, C.clothEdge, m(0, -0.32, 0.122), r);
  b.box(0.02, 0.19, 0.052, C.white, m(-side * 0.068, -0.42, 0.122), r);  // 白色風琴褶
  b.box(0.018, 0.25, 0.006, C.strap, m(side * 0.034, -0.44, 0.152), r).box(0.028, 0.02, 0.01, C.silver, m(side * 0.034, -0.35, 0.155), r);
  b.box(0.02, 0.022, 0.009, C.gold, m(side * 0.034, -0.572, 0.151), r);
  if (side > 0) b.patch((t, y, off = 0) => new THREE.Vector3(...m(t, y, 0.1475 + off)), -0.054, 0.018, -0.505, -0.433, 0.001, CELL.pocket, 1, 1);
  // 襪子與厚底球鞋
  b.add(new THREE.CylinderGeometry(0.056, 0.056, 0.07, 10), C.white, [0, -0.815, 0]);
  const sole = surface([{ y: -0.925, rx: 0.078, rz: 0.168, cz: 0.05 }, { y: -0.895, rx: 0.086, rz: 0.178, cz: 0.05 }, { y: -0.868, rx: 0.08, rz: 0.17, cz: 0.05 }], 2.3);
  const upper = surface([
    { y: -0.87, rx: 0.076, rz: 0.163, cz: 0.05 }, { y: -0.84, rx: 0.07, rz: 0.14, cz: 0.035 }, { y: -0.81, rx: 0.062, rz: 0.1, cz: 0.008 },
    { y: -0.785, rx: 0.06, rz: 0.074, cz: -0.008 },
  ], 2.2);
  b.patch(sole, -PI, PI, -0.925, -0.868, 0, C.sole, 18, 2);
  b.patch(upper, -PI, PI, -0.87, -0.785, 0, C.white, 18, 4);
  b.patch(upper, -0.75, 0.75, -0.87, -0.838, 0.004, C.cloth, 8, 2).patch(upper, PI - 0.8, PI + 0.8, -0.87, -0.79, 0.004, C.cloth, 8, 3);
  for (const s of [1, -1]) b.patch(upper, s > 0 ? 1.05 : -1.3, s > 0 ? 1.3 : -1.05, -0.87, -0.8, 0.004, C.cloth, 1, 3);
  b.ball(0.052, C.cloth, [0, -0.828, 0.1], [0.8, 0.45, 1.25], 9);
  for (let i = 0; i < 3; i += 1) b.box(0.066, 0.008, 0.012, "#ffffff", [0, -0.803 - i * 0.006, 0.09 + i * 0.026], [0.45, 0, 0]);
  b.patch((t, y, off = 0) => new THREE.Vector3(side * (0.087 + off), y, 0.02 - side * t), -0.03, 0.03, -0.886, -0.826, 0, CELL.shoe, 1, 1);
}

// ---------- 組裝 ----------
const geoCache = new Map<string, THREE.BufferGeometry>();
function cached(key: string, make: (b: Builder) => void): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (!g) { const b = new Builder(); make(b); g = b.build(); g.userData.shared = true; geoCache.set(key, g); }
  return g;
}
let material: THREE.MeshStandardMaterial | null = null;
function uniformMaterial(): THREE.MeshStandardMaterial {
  if (!material) {
    material = new THREE.MeshStandardMaterial({ map: makeAtlas(), vertexColors: true, roughness: 0.78, metalness: 0.02, side: THREE.DoubleSide, shadowSide: THREE.BackSide });
    material.userData.shared = true;
  }
  return material;
}
/** 識別證：店長與總部金色、門市與餐廳銀色、後勤與工廠古銅色 */
export function badgeTierOf(role: string | null): BadgeTier {
  if (!role) return "silver";
  if (role === "boss" || role === "manager" || role.startsWith("hq")) return "gold";
  return ["sales", "cashier", "service", "chef", "server"].includes(role) ? "silver" : "bronze";
}
const HAT_ROLES = new Set(["assembly", "chef", "driver", "designer", "developer", "production", "manufacturing", "tester"]);

export interface UniformPerson {
  group: THREE.Group; body: THREE.Group;
  legL: THREE.Mesh; legR: THREE.Mesh; armL: THREE.Mesh; armR: THREE.Mesh;
  walkPhase: number;
  setUniformRole: (role: string | null) => void;
}
export function makeUniformPerson(look: StaffLook, seed: number): UniformPerson {
  const group = new THREE.Group(), body = new THREE.Group(), mat = uniformMaterial();
  group.add(body);
  const mesh = (parent: THREE.Object3D, geo: THREE.BufferGeometry) => {
    const m = new THREE.Mesh(geo, mat); m.castShadow = true; parent.add(m); return m;
  };
  const key = `${look.skin}|${look.hair}|${look.female ? 1 : 0}|${look.hairStyle}`;
  const bodyGeo = (tier: BadgeTier) => cached(`body|${key}|${tier}`, (b) => { addShirt(b, tier); addHead(b, look); });
  const torso = mesh(body, bodyGeo("silver"));
  const hairTop = mesh(body, cached(`hair|${key}`, (b) => addHairTop(b, look)));
  const limb = (x: number, y: number, rz: number, geo: THREE.BufferGeometry) => {
    const pivot = new THREE.Group(); pivot.position.set(x, y, 0); pivot.rotation.z = rz; body.add(pivot);
    return mesh(pivot, geo);
  };
  const arm = (s: 1 | -1) => limb(s * 0.335, 1.46, s * 0.11, cached(`arm|${s}|${look.skin}`, (b) => addArm(b, s, look.skin)));
  const leg = (s: 1 | -1) => limb(s * 0.125, 0.92, 0, cached(`leg|${s}`, (b) => addLeg(b, s)));
  const legL = leg(-1), legR = leg(1), armL = arm(-1), armR = arm(1);
  group.scale.setScalar(0.97 + (seed % 5) * 0.02);
  return {
    group, body, legL, legR, armL, armR, walkPhase: Math.random() * 6,
    setUniformRole(role) {
      torso.geometry = bodyGeo(badgeTierOf(role));
      hairTop.visible = !(role && HAT_ROLES.has(role));
    },
  };
}
