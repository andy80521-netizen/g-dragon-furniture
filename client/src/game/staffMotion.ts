// 店員的動作：六種走路方式（男女各三種）、站姿、各種工作動作。
// 走路依實際移動距離推進步伐，腳踩在地上不打滑；工作時用反向運動學算手臂，手真的會碰到工具與桌面。
// 只影響畫面，不影響收入、人數與存檔。
import * as THREE from "three";
import { staffProp, staffPropMaterial } from "./staffProps";

// ---------- 走路 ----------
export interface Gait {
  name: string; speed: number;   // 自然步速（公尺／秒，遊戲尺度）
  hip: number; lift: number;     // 大腿擺幅、抬腿高度
  lean: number; sway: number;    // 前傾、重心左右移
  turn: number; roll: number;    // 骨盆轉動與傾斜；肩膀反向
  arm: number; elbow: number; armOut: number; // 擺臂、手肘彎度、手臂離身
  width: number; toe: number;    // 兩腳間距、腳尖外八
}
export const MALE_GAITS: Gait[] = [
  { name: "穩健步", speed: 1.6, hip: 0.94, lift: 1, lean: 0.03, sway: 0.022, turn: 0.09, roll: 0.03, arm: 0.36, elbow: 0.24, armOut: 0.07, width: 0.085, toe: 0.11 },
  { name: "俐落快步", speed: 1.88, hip: 1.06, lift: 1.06, lean: 0.075, sway: 0.016, turn: 0.11, roll: 0.025, arm: 0.46, elbow: 0.4, armOut: 0.05, width: 0.07, toe: 0.05 },
  { name: "從容步", speed: 1.4, hip: 0.84, lift: 0.9, lean: -0.01, sway: 0.034, turn: 0.07, roll: 0.045, arm: 0.26, elbow: 0.16, armOut: 0.11, width: 0.11, toe: 0.19 },
];
export const FEMALE_GAITS: Gait[] = [
  { name: "優雅步", speed: 1.48, hip: 0.92, lift: 0.96, lean: 0.01, sway: 0.032, turn: 0.15, roll: 0.07, arm: 0.3, elbow: 0.22, armOut: 0.1, width: 0.022, toe: 0.04 },
  { name: "輕快步", speed: 1.72, hip: 0.98, lift: 1.05, lean: 0.045, sway: 0.02, turn: 0.12, roll: 0.045, arm: 0.4, elbow: 0.5, armOut: 0.09, width: 0.045, toe: 0.03 },
  { name: "柔和步", speed: 1.3, hip: 0.76, lift: 0.85, lean: 0.02, sway: 0.024, turn: 0.08, roll: 0.05, arm: 0.17, elbow: 0.26, armOut: 0.08, width: 0.05, toe: 0.08 },
];
export const gaitOf = (female: boolean, seed: number): Gait => (female ? FEMALE_GAITS : MALE_GAITS)[(((seed * 7 + (seed >> 3)) % 3) + 3) % 3]!;

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const ease = (v: number) => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };
const STANCE = 0.62; // 一個步態週期裡，腳踩在地上的比例
/**
 * 腳踝的位置與腳掌角度。p：這隻腳的週期（0＝腳跟著地）；stride：一個週期前進的距離。
 * 踩地時接觸點跟著地面等速往後，先以腳跟、再以整個腳掌、最後以前腳掌為支點；離地後往前擺。
 * 回傳 [前後位置, 離地高度, 腳掌角度（腳尖朝上為正）]，都相對於身體。
 */
export function footPath(p: number, stride: number, ankle: number, lift: number): [number, number, number] {
  const HEEL_Z = -0.05, BALL_Z = 0.125, planted = (f: number): [number, number, number] => {
    const flat = stride * (0.285 - f);
    if (f < 0.12) { const t = 0.34 * (1 - ease(f / 0.12)); return [flat + HEEL_Z - HEEL_Z * Math.cos(t) - ankle * Math.sin(t), ankle * Math.cos(t) - HEEL_Z * Math.sin(t), t]; }
    const t = -0.82 * ease((f - 0.36) / 0.3);
    return [flat + BALL_Z - BALL_Z * Math.cos(t) - ankle * Math.sin(t), ankle * Math.cos(t) - BALL_Z * Math.sin(t), t];
  };
  const f = p - Math.floor(p);
  if (f <= STANCE) return planted(f);
  const u = (f - STANCE) / (1 - STANCE), from = planted(STANCE), to = planted(0), m = -stride * (1 - STANCE);
  const h = (x: number, y: number) => x + (y - x) * u * u * (3 - 2 * u) + m * u * (1 - u) * (1 - 2 * u);
  return [h(from[0], to[0]), from[1] + (to[1] - from[1]) * ease(u * 1.25) + 0.05 * lift * Math.sin(Math.PI * u) ** 2, from[2] + (to[2] - from[2]) * ease(u * 1.15)];
}
/** 0→1→0：在 a 開始、b 結束，兩側各用 r 過渡 */
const bump = (p: number, a: number, b: number, r = 0.12) => ease((p - a) / r) * ease((b - p) / r);

// ---------- 工作動作 ----------
// 參數位置（都以男生模型、公尺、腳底為 0 計；女生自動依身高縮小）
const LEAN = 0, SIDE = 1, TWIST = 2, DROP = 3, FLZ = 4, FRZ = 5, HEEL = 6, HX = 7, HY = 8, HZ = 9, WL = 10, LX = 11, WR = 14, RX = 15, POLE = 18, SIZE = 19;
export interface PropPlace { id: string; x: number; y: number; z: number; rx: number; ry: number; rz: number }
export class PoseWriter {
  q = new Float32Array(SIZE); props: PropPlace[] = [{ id: "", x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 }, { id: "", x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 }]; count = 0;
  clear() { this.q.fill(0); this.count = 0; }
  body(lean: number, twist = 0, side = 0) { this.q[LEAN] = lean; this.q[TWIST] = twist; this.q[SIDE] = side; }
  head(down: number, yaw = 0, tilt = 0) { this.q[HX] = down; this.q[HY] = yaw; this.q[HZ] = tilt; }
  left(x: number, y: number, z: number) { this.q[WL] = 1; this.q[LX] = x; this.q[LX + 1] = y; this.q[LX + 2] = z; }
  right(x: number, y: number, z: number) { this.q[WR] = 1; this.q[RX] = -x; this.q[RX + 1] = y; this.q[RX + 2] = z; }
  both(x: number, y: number, z: number) { this.left(x, y, z); this.right(x, y, z); }
  squat(drop: number, left = 0, right = 0, heel = 0) { this.q[DROP] = drop; this.q[FLZ] = left; this.q[FRZ] = right; this.q[HEEL] = heel; }
  /** 單膝跪地 */
  kneel() { this.squat(0.44, 0.25, -0.3, 0.13); }
  elbowsOut(v: number) { this.q[POLE] = v; }
  prop(id: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
    const p = this.props[this.count]; if (!p) return;
    this.count += 1; p.id = id; p.x = x; p.y = y; p.z = z; p.rx = rx; p.ry = ry; p.rz = rz;
  }
  /** 長柄工具：從地面一點指向手握處 */
  pole(id: string, bx: number, bz: number, tx: number, ty: number, tz: number, low: number, high: number) {
    const dx = tx - bx, dz = tz - bz, at = (k: number): [number, number, number] => [bx + dx * k, ty * k, bz + dz * k];
    const l = at(high), r = at(low);
    this.left(...l); this.right(-r[0], r[1], r[2]);
    this.prop(id, bx, 0, bz, Math.atan2(dz, ty), 0, -Math.atan2(dx, Math.hypot(ty, dz)));
  }
}
type Act = (t: number, w: PoseWriter) => void;
const s = Math.sin, c = Math.cos;
const loop = (t: number, T: number) => (t % T) / T;
/** 所有動作。x 為離身體中線的距離（左手用左、右手用右），y 高度，z 前方 */
export const ACTS = {
  // 接待
  bow: (t, w) => { const b = bump(loop(t, 4), 0.1, 0.62, 0.2); w.body(0.06 + 0.46 * b); w.head(0.16 * b); w.left(0.03, 0.95 - 0.05 * b, 0.2 + 0.16 * b); w.right(0.03, 0.97 - 0.05 * b, 0.225 + 0.16 * b); },
  wave: (t, w) => { w.body(0, 0.08); w.head(0, 0, s(t * 1.6) * 0.06); w.right(0.34 + 0.08 * s(t * 8), 1.63, 0.2); w.left(0.1, 1, 0.24); },
  present: (t, w) => { const k = ease(0.5 + 0.7 * s(t * 1.3)); w.body(0.08, -0.22 * k); w.head(0.06, 0.35 - 0.75 * k); w.right(0.2 + 0.3 * k, 1.08 + 0.07 * k, 0.36 + 0.06 * k); w.left(0.1, 1.02, 0.24); },
  point: (t, w) => { const k = 0.94 + 0.06 * s(t * 3); w.body(0.03, 0.18); w.head(0, -0.45 + 0.3 * s(t * 0.9)); w.right(0.3, 1.34 * k, 0.5); w.left(0.12, 1, 0.22); },
  guide: (t, w) => { w.body(0.05, -0.12); w.head(0, 0.3 * s(t * 0.8)); w.right(0.42, 1.06 + 0.03 * s(t * 2), 0.34); w.left(0.05, 0.98, 0.2); },
  catalog: (t, w) => { const p = loop(t, 2.6), k = bump(p, 0.45, 0.95, 0.2); w.body(0.05); w.head(0.32 - 0.22 * bump(loop(t, 7), 0.5, 0.9), 0); w.prop("book", 0.03, 1.1, 0.34, -0.75); w.left(0.12, 1.07, 0.33); w.right(-0.1 + 0.26 * p, 1.12 + 0.07 * k, 0.35); },
  tablet: (t, w) => { w.body(0.04); w.head(0.3); w.prop("tablet", 0.05, 1.12, 0.33, -0.8); w.left(0.14, 1.07, 0.32); w.right(-0.02 + 0.06 * s(t * 1.7), 1.15 + 0.012 * s(t * 9), 0.36); },
  measure: (t, w) => { const k = ease(0.5 + 0.6 * s(t * 1.1)); w.body(0.3); w.head(0.3, 0.2 * s(t * 1.1)); w.left(0.27, 0.86, 0.44); w.right(0.27, 0.86, 0.44); w.q[RX]! += 0.05 * k; w.prop("tape", 0, 0.87, 0.46); },
  arrange: (t, w) => { const k = s(t * 3.2); w.body(0.34); w.head(0.22, 0.15 * s(t)); w.prop("cushion", 0, 0.86, 0.5, -0.3, 0, 0.06 * k); w.left(0.2 + 0.02 * k, 0.88, 0.46); w.right(0.2 - 0.02 * k, 0.88, 0.46); },
  talk: (t, w) => { const a = s(t * 2.1), b = s(t * 1.3 + 1); w.body(0.04, 0.05 * b); w.head(0.05 + 0.06 * s(t * 3.1), 0.12 * b); w.right(0.2 + 0.05 * a, 1.1 + 0.06 * a, 0.32); w.left(0.19 + 0.04 * b, 1.06 + 0.05 * b, 0.3); },
  listen: (t, w) => { w.body(0.05); w.head(0.1 + 0.09 * Math.max(0, s(t * 2.6)), 0, 0.09); w.right(0.05, 1.47, 0.17); w.left(0.02, 1.08, 0.2); },
  handover: (t, w) => { const k = bump(loop(t, 3.2), 0.15, 0.9, 0.25); w.body(0.08 + 0.18 * k); w.head(0.08); w.prop("bag", 0, 0.78, 0.36 + 0.16 * k); w.both(0.05, 1.08, 0.36 + 0.16 * k); },
  // 收銀
  checkoutScan: (t, w) => { const p = loop(t, 1.7), k = ease(p * 1.4); w.body(0.12, 0.25 - 0.5 * k); w.head(0.3, 0.3 - 0.6 * k); w.prop("carton", 0.28 - 0.5 * k, 0.92, 0.42, 0, k * 0.8); w.left(0.36 - 0.42 * k, 0.94, 0.4); w.right(-0.18 + 0.46 * k, 0.94, 0.4); },
  bagging: (t, w) => { const p = loop(t, 2), k = bump(p, 0.1, 0.8, 0.25); w.body(0.14); w.head(0.3); w.prop("bag", 0.08, 0.76, 0.44); w.left(0.16, 1.02, 0.4); w.right(0.28 - 0.3 * k, 0.98 + 0.16 * k, 0.4); w.prop("jar", -0.28 + 0.3 * k, 1 + 0.12 * k, 0.43); },
  payment: (t, w) => { w.body(0.08); w.head(0.26 - 0.24 * bump(loop(t, 3.4), 0.55, 0.95), 0); w.prop("terminal", 0.06, 1.06, 0.4, -0.5); w.left(0.12, 1.02, 0.38); w.right(0.02 + 0.03 * s(t * 5), 1.11 + 0.015 * s(t * 10), 0.41); },
  countCash: (t, w) => { const k = Math.abs(s(t * 5)); w.body(0.1); w.head(0.34); w.prop("cash", 0.05, 1.03, 0.34, -0.4); w.left(0.1, 1, 0.32); w.right(-0.02 + 0.14 * k, 1.05 + 0.03 * k, 0.35); },
  // 倉庫與搬運
  boxHold: (_t, w) => { w.body(-0.03); w.prop("box", 0, 0.92, 0.41); w.both(0.2, 1, 0.36); },
  shelfHigh: (t, w) => { const p = loop(t, 3.6), k = ease(p < 0.5 ? p * 2.6 - 0.15 : 2.35 - p * 2.6); w.body(0.05 - 0.05 * k); w.head(0.1 - 0.45 * k); w.prop("carton", 0, 1.08 + 0.62 * k, 0.4 + 0.08 * k); w.both(0.17, 1.12 + 0.6 * k, 0.38 + 0.08 * k); },
  shelfLow: (t, w) => { const p = loop(t, 3.8), k = ease(p < 0.5 ? p * 2.6 - 0.15 : 2.35 - p * 2.6); w.squat(0.36 * k, 0.06 * k, -0.12 * k, 0.05 * k); w.body(0.1 + 0.42 * k); w.head(0.15); w.prop("carton", 0, 0.98 - 0.68 * k, 0.4 + 0.12 * k); w.both(0.17, 1.02 - 0.66 * k, 0.38 + 0.12 * k); },
  scanCode: (t, w) => { const k = s(t * 1.4); w.body(0.08, 0.12 * k); w.head(0.12, -0.2 * k); w.prop("scanner", -0.12 - 0.12 * k, 1.22 + 0.08 * s(t * 2.3), 0.46, 0, -0.2 * k); w.right(0.12 + 0.12 * k, 1.17 + 0.08 * s(t * 2.3), 0.42); w.left(0.16, 1.02, 0.28); },
  count: (t, w) => { const a = t * 1.2; w.body(0.04); w.head(0.24 - 0.34 * bump(loop(t, 3), 0, 0.5, 0.15), -0.15); w.prop("clipboard", 0.08, 1.1, 0.32, -0.7); w.left(0.14, 1.06, 0.3); w.right(-0.02 + 0.03 * s(a * 5), 1.14, 0.35 + 0.012 * c(a * 7)); w.prop("pen", 0.03 - 0.03 * s(a * 5), 1.15, 0.36 + 0.012 * c(a * 7)); },
  tapeBox: (t, w) => { const p = loop(t, 2.4), k = ease(p * 1.5); w.body(0.3); w.head(0.22, 0.2 - 0.4 * k); w.prop("box", 0, 0.56, 0.5); w.left(0.21, 0.84, 0.46); w.right(-0.18 + 0.38 * k, 0.94 + 0.06 * bump(p, 0.66, 1, 0.15), 0.48); w.prop("tapegun", 0.18 - 0.38 * k, 0.94 + 0.06 * bump(p, 0.66, 1, 0.15), 0.5); },
  strap: (t, w) => { const k = 0.5 + 0.5 * s(t * 3); w.squat(0.1, 0.18, -0.16, 0.02); w.body(0.14 - 0.24 * k); w.head(0.05); w.left(0.06, 1.2 - 0.08 * k, 0.48 - 0.16 * k); w.right(0.08, 1.02 - 0.1 * k, 0.42 - 0.18 * k); },
  shutter: (t, w) => { const k = ease(0.5 + 0.7 * s(t * 1.2)); w.body(0.25 - 0.25 * k); w.head(0.15 - 0.45 * k); w.both(0.2, 0.92 + 0.9 * k, 0.4); },
  // 組裝
  screwLow: (t, w) => { const a = t * 6; w.kneel(); w.body(0.36); w.head(0.3, -0.1); w.prop("stool", 0, 0, 0.66); w.left(0.15, 0.48, 0.54); w.right(0.1 + 0.012 * c(a), 0.6 + 0.012 * s(a), 0.5); w.prop("driver", -0.1 - 0.012 * c(a), 0.53, 0.55, 0, a); },
  hammerLow: (t, w) => { const p = loop(t, 0.9), k = p < 0.62 ? ease(p / 0.62) : 1 - ease((p - 0.62) / 0.16); w.kneel(); w.body(0.32 - 0.06 * k); w.head(0.3, -0.08); w.prop("stool", 0, 0, 0.66); w.left(0.16, 0.48, 0.55); w.right(0.12, 0.52 + 0.3 * k, 0.44 - 0.06 * k); w.prop("hammer", -0.12, 0.54 + 0.3 * k, 0.46 - 0.06 * k, 0.9 - 1.2 * k); },
  alignPanel: (t, w) => { const k = s(t * 1.5); w.kneel(); w.body(0.34, 0.08 * k); w.head(0.28, 0.2 * k); w.prop("panel", 0.03 * k, 0.12, 0.62, -0.12); w.left(0.27 + 0.03 * k, 0.55, 0.58); w.right(0.27 - 0.03 * k, 0.55, 0.58); },
  manual: (t, w) => { w.body(0.05); w.head(0.36 - 0.2 * bump(loop(t, 5), 0.6, 0.95), 0.1 * s(t * 0.9)); w.prop("paper", 0, 1.13, 0.36, -0.65); w.both(0.16, 1.08, 0.34); },
  shakeTest: (t, w) => { const k = s(t * 7) * bump(loop(t, 2.4), 0, 0.75, 0.1); w.body(0.55); w.squat(0.08, 0.05, -0.08); w.head(0.15); w.prop("stool", 0.02 * k, 0, 0.56, 0, Math.PI, 0.05 * k); w.left(0.17 - 0.03 * k, 0.74, 0.4); w.right(0.17 + 0.03 * k, 0.74, 0.4); },
  // 櫃台與辦公
  type: (t, w) => { w.body(0.1); w.head(0.18, 0.1 * s(t * 0.7)); w.prop("laptop", 0, 0.88, 0.46); w.left(0.09 + 0.03 * s(t * 2.3), 0.95 + 0.012 * s(t * 13), 0.4); w.right(0.09 + 0.03 * s(t * 1.9), 0.95 + 0.012 * s(t * 15 + 1), 0.4); },
  phone: (t, w) => { w.body(0.06, 0.05 * s(t)); w.head(0.08 + 0.05 * s(t * 2.7), -0.05, -0.12); w.prop("phone", 0.115, 1.6, 0.06, 0.2); w.left(0.15, 1.56, 0.08); w.elbowsOut(0.4); w.right(0.18 + 0.05 * s(t * 1.7), 1.06 + 0.05 * s(t * 2.2), 0.32); },
  inspect: (t, w) => { const a = s(t * 1.2); w.body(0.06); w.head(0.3, 0, 0.1 * a); w.prop("lamp", 0, 1.08, 0.36, 0.25 * a, t * 0.9); w.both(0.09, 1.12, 0.33); },
  sign: (t, w) => { w.body(0.26); w.head(0.3); w.prop("paper", 0, 0.88, 0.44, 0); w.left(0.14, 0.91, 0.4); w.right(0.02 + 0.05 * s(t * 1.1), 0.94 + 0.008 * s(t * 9), 0.42); w.prop("pen", -0.02 - 0.05 * s(t * 1.1), 0.95, 0.44); },
  stamp: (t, w) => { const p = loop(t, 1.5), k = bump(p, 0.05, 0.6, 0.22); w.body(0.24); w.head(0.3); w.prop("paper", 0, 0.88, 0.44, 0); w.left(0.15, 0.91, 0.4); w.right(0.04 + 0.12 * k, 0.95 + 0.14 * k, 0.42); w.prop("stamp", -0.04 - 0.12 * k, 0.93 + 0.14 * k, 0.44); },
  calculate: (t, w) => { w.body(0.2); w.head(0.3, 0.25 * bump(loop(t, 3), 0.5, 0.9)); w.prop("calculator", -0.1, 0.9, 0.44); w.right(0.1 + 0.025 * s(t * 5), 0.95 + 0.014 * s(t * 12), 0.42); w.left(0.17, 0.93, 0.4); w.prop("paper", 0.17, 0.88, 0.46, 0); },
  whiteboard: (t, w) => { const x = 0.12 + 0.24 * (0.5 + 0.5 * s(t * 0.7)); w.body(0.02, -0.08); w.head(-0.05, -0.2); w.right(x, 1.5 + 0.06 * s(t * 4), 0.44); w.prop("pen", -x, 1.52 + 0.06 * s(t * 4), 0.47, 1.2); w.left(0.12, 1.02, 0.22); },
  briefing: (t, w) => { const k = ease(0.5 + 0.7 * s(t * 1.1)); w.body(0.02, 0.12 - 0.3 * k); w.head(0, 0.4 - 0.7 * k); w.right(0.25 + 0.16 * k, 1.25 + 0.15 * k, 0.4); w.left(0.14, 1.06, 0.3); w.prop("clipboard", 0.1, 1.08, 0.32, -0.7); },
  swatch: (t, w) => { const k = ease(0.5 + 0.7 * s(t * 1.4)); w.body(0.04); w.head(0.24, 0.12 * s(t)); w.prop("swatch", 0, 1.16, 0.38, -0.5, 0, 0.1 * k); w.left(0.1 + 0.05 * k, 1.1, 0.36); w.right(0.08, 1.1, 0.36); },
  camera: (t, w) => { w.body(0.03, 0.3 * s(t * 0.6)); w.head(0.02); w.prop("camera", 0, 1.56, 0.24); w.both(0.085, 1.52, 0.2); w.elbowsOut(0.25); },
  coffee: (t, w) => { const k = bump(loop(t, 5), 0.25, 0.7, 0.16); w.body(-0.03 * k); w.head(-0.12 * k); w.prop("cup", -0.12 + 0.09 * k, 1.12 + 0.33 * k, 0.32 - 0.1 * k, -0.5 * k); w.right(0.14 - 0.08 * k, 1.1 + 0.34 * k, 0.3 - 0.1 * k); },
  // 清潔
  sweep: (t, w) => { const k = s(t * 2.6); w.body(0.14, 0.16 * k); w.head(0.3, 0.12 * k); w.pole("broom", 0.02 + 0.3 * k, 0.62, 0.04, 1.36, 0.2, 0.62, 0.92); },
  mop: (t, w) => { const k = s(t * 2), h = c(t * 1); w.body(0.2 + 0.06 * k, 0.1 * h); w.head(0.28); w.squat(0.03, 0.12, -0.12); w.pole("mop", 0.16 * h, 0.6 + 0.2 * k, 0.03, 1.36, 0.18 + 0.05 * k, 0.6, 0.92); },
  wipeTable: (t, w) => { const a = t * 4; w.body(0.4); w.head(0.18); const x = 0.06 + 0.15 * c(a), z = 0.5 + 0.08 * s(a); w.right(x, 0.86, z); w.prop("cloth", -x, 0.83, z + 0.04); w.left(0.22, 0.86, 0.4); },
  wipeGlass: (t, w) => { const spray = loop(t, 5) < 0.2, x = 0.05 + 0.2 * s(t * 3.4), y = 1.42 + 0.14 * s(t * 0.9); w.body(0.05, 0.08 * s(t * 3.4)); w.head(-0.02); w.right(spray ? 0.22 : x, spray ? 1.1 : y, 0.42); w.prop("cloth", spray ? -0.22 : -x, spray ? 1.08 : y, 0.46, 1.4); w.left(0.17, spray ? 1.32 : 1.08, spray ? 0.42 : 0.28); w.prop("spray", 0.17, spray ? 1.3 : 1.06, spray ? 0.45 : 0.31, 0, Math.PI); },
  scrubFloor: (t, w) => { const a = t * 5, x = 0.06 + 0.13 * c(a), z = 0.52 + 0.07 * s(a); w.kneel(); w.body(1.02); w.head(-0.2); w.right(x, 0.09, z); w.prop("cloth", -x, 0.03, z + 0.03); w.left(0.2, 0.12, 0.42); },
  binBag: (t, w) => { const k = bump(loop(t, 3), 0.15, 0.9, 0.25); w.body(0.62 - 0.4 * k); w.head(0.15); w.prop("sack", 0, 0.02 + 0.2 * k, 0.46); w.left(0.04, 0.46 + 0.2 * k, 0.45); w.right(0.04, 0.46 + 0.2 * k, 0.45); },
  sackCarry: (_t, w) => { w.body(0.02, 0, -0.04); w.prop("sack", -0.36, 0.33, 0.08); w.right(0.34, 0.77, 0.07); },
  waterPlant: (t, w) => { const k = 0.5 + 0.5 * s(t * 1.2); w.body(0.18, 0.12 * s(t * 0.8)); w.head(0.26); w.prop("wateringcan", -0.14, 0.98, 0.44, 0.3 + 0.35 * k); w.right(0.14, 1.12, 0.38); w.left(0.12, 1.02, 0.26); },
  pickup: (t, w) => { const k = bump(loop(t, 1.8), 0.05, 0.8, 0.25); w.squat(0.34 * k, 0.12 * k, -0.18 * k, 0.07 * k); w.body(0.08 + 0.6 * k); w.head(0.2); w.right(0.1, 0.82 - 0.62 * k, 0.3 + 0.24 * k); w.left(0.24, 0.8 - 0.2 * k, 0.2); w.prop("sack", 0.29, 0.36 - 0.22 * k, 0.22); },
  // 警衛
  guard: (t, w) => { w.body(-0.03); w.head(0.02, 0.55 * s(t * 0.55)); w.left(0.02, 0.98, -0.15); w.right(0.02, 1, -0.18); w.elbowsOut(0.5); },
  radio: (t, w) => { w.body(0, 0.06); w.head(0.06, -0.12 + 0.25 * s(t * 0.7)); w.prop("radio", -0.09, 1.42, 0.2, -0.2); w.right(0.1, 1.4, 0.18); w.left(0.1, 1, 0.18); },
  salute: (t, w) => { const k = bump(loop(t, 3.4), 0.08, 0.75, 0.12); w.body(-0.02 + 0.04 * k); w.head(0.04 * k); w.right(0.27 - 0.13 * k, 0.86 + 0.8 * k, 0.08 + 0.06 * k); w.elbowsOut(1.2 * k); },
  flashlight: (t, w) => { const k = s(t * 0.9); w.body(0.08, 0.2 * k); w.head(0.12, 0.25 * k); w.prop("torch", -0.18, 1.18, 0.42, 0.15, 0.3 * k); w.right(0.18, 1.16, 0.38); },
  monitor: (t, w) => { w.body(0.14); w.head(0.06, 0.45 * s(t * 0.8)); w.right(0.16 + 0.03 * s(t * 1.6), 0.93, 0.42); w.left(0.14, 0.93, 0.4); },
  // 餐飲
  chop: (t, w) => { const k = Math.abs(s(t * 7)); w.body(0.2); w.head(0.34); w.prop("board", 0, 0.84, 0.46); w.left(0.1 + 0.02 * s(t), 0.92, 0.42); w.right(0.09, 0.93 + 0.08 * k, 0.4); w.prop("knife", -0.08, 0.92 + 0.08 * k, 0.46, 0.18 * k); },
  stirFry: (t, w) => { const k = Math.max(0, s(t * 4.4)); w.body(0.12, 0.05 * s(t * 2.2)); w.head(0.3); w.prop("pan", -0.08, 0.96 + 0.07 * k, 0.52, -0.35 * k); w.right(0.12, 1 + 0.06 * k, 0.3); w.left(0.06 + 0.06 * s(t * 5), 1.08, 0.44); w.prop("ladle", 0.05 + 0.06 * s(t * 5), 1.05, 0.48, 0.5); },
  soup: (t, w) => { const a = t * 2.6; w.body(0.14); w.head(0.32); w.prop("pot", 0, 0.78, 0.5); w.right(0.05 + 0.06 * c(a), 1.18, 0.44 + 0.05 * s(a)); w.prop("ladle", -0.05 - 0.06 * c(a), 1.12, 0.48 + 0.05 * s(a), 0.12); w.left(0.2, 0.96, 0.42); },
  plating: (t, w) => { const k = 0.5 + 0.5 * s(t * 2.4); w.body(0.26); w.head(0.34); w.prop("plate", 0, 0.88, 0.44); w.right(0.05 + 0.04 * s(t * 1.2), 0.99 + 0.08 * k, 0.42); w.left(0.17, 0.9, 0.4); },
  taste: (t, w) => { const k = bump(loop(t, 3.6), 0.35, 0.8, 0.16); w.body(0.1 - 0.1 * k); w.head(0.22 - 0.3 * k); w.prop("spoon", -0.08 + 0.06 * k, 1.05 + 0.42 * k, 0.42 - 0.19 * k, 0.3); w.right(0.12 - 0.05 * k, 1.03 + 0.42 * k, 0.38 - 0.17 * k); w.left(0.14, 1.08, 0.3); w.prop("bowl", 0.1, 1.04, 0.36); },
  takeOrder: (t, w) => { w.body(0.1); w.head(0.28 - 0.26 * bump(loop(t, 3.2), 0.1, 0.55), 0); w.prop("notepad", 0.06, 1.12, 0.32, -0.7); w.left(0.12, 1.08, 0.3); w.right(-0.02 + 0.03 * s(t * 6), 1.15, 0.34); w.prop("pen", 0.03 - 0.03 * s(t * 6), 1.16, 0.35); },
  trayHold: (_t, w) => { w.body(-0.02); w.prop("tray", 0, 1.06, 0.4); w.both(0.19, 1.05, 0.36); },
  serveMeal: (t, w) => { const k = bump(loop(t, 3), 0.15, 0.7, 0.22); w.body(0.1 + 0.26 * k, 0.12 * k); w.head(0.16); w.left(0.22, 1.08, 0.26); w.prop("tray", 0.2, 1.1, 0.3); w.right(0.12 - 0.04 * k, 1.12 - 0.22 * k, 0.3 + 0.24 * k); w.prop("plate", -0.1 + 0.04 * k, 1.13 - 0.23 * k, 0.36 + 0.22 * k); },
  pourWater: (t, w) => { const k = bump(loop(t, 3.4), 0.2, 0.8, 0.2); w.body(0.14); w.head(0.28); w.left(0.12, 0.98, 0.42); w.prop("glass", 0.09, 0.95, 0.46); w.right(0.14, 1.14 + 0.08 * k, 0.38); w.prop("jug", -0.1 + 0.05 * k, 1.05 + 0.1 * k, 0.44, 0, 0, -0.9 * k); },
  clearTable: (t, w) => { const k = bump(loop(t, 2.2), 0.1, 0.75, 0.22); w.body(0.18 + 0.22 * k); w.head(0.2, -0.15 * k); w.left(0.19, 1.04, 0.28); w.prop("dishes", 0.17, 1.03, 0.34); w.right(0.16 - 0.24 * (1 - k), 1.08 - 0.2 * k, 0.34 + 0.18 * k); },
  // 工廠
  draw: (t, w) => { const a = t * 1.3; w.body(0.34); w.head(0.26); w.prop("blueprint", 0, 0.86, 0.48); w.left(0.2, 0.89, 0.42); w.right(0.05 + 0.12 * s(a), 0.92, 0.46 + 0.05 * s(a * 2.3)); w.prop("pen", -0.05 - 0.12 * s(a), 0.93, 0.48 + 0.05 * s(a * 2.3)); },
  model: (t, w) => { const k = s(t * 2.6); w.body(0.2); w.head(0.32, 0.1 * s(t * 0.8)); w.prop("minichair", 0, 0.86, 0.46, 0, t * 0.35); w.left(0.1 + 0.015 * k, 0.98, 0.42); w.right(0.09 - 0.015 * k, 1 + 0.02 * k, 0.42); },
  caliper: (t, w) => { const k = 0.5 + 0.5 * s(t * 1.6); w.body(0.12); w.head(0.38); w.prop("caliper", 0, 1.06, 0.38); w.left(0.1 + 0.03 * k, 1.05, 0.35); w.right(0.12, 1.05, 0.35); },
  drill: (t, w) => { const k = bump(loop(t, 2.4), 0.15, 0.85, 0.2), v = 0.004 * s(t * 60) * k; w.body(0.24 + 0.05 * k); w.head(0.28); w.prop("plank", 0, 0.84, 0.5); w.left(0.2, 0.9, 0.44); w.right(0.05 + v, 1.12 - 0.08 * k, 0.42); w.prop("drill", -0.05 - v, 1.1 - 0.08 * k, 0.48); },
  saw: (t, w) => { const k = s(t * 5); w.body(0.32 + 0.04 * k); w.head(0.22); w.prop("plank", 0.05, 0.84, 0.5); w.left(0.24, 0.9, 0.42); w.right(0.12, 0.98 - 0.03 * k, 0.36 + 0.12 * k); w.prop("saw", -0.12, 0.96 - 0.03 * k, 0.44 + 0.12 * k, 0.2); },
  sand: (t, w) => { const k = s(t * 5.5); w.body(0.3); w.head(0.28); w.prop("plank", 0, 0.84, 0.5); w.right(0.02 + 0.16 * k, 0.91, 0.46); w.prop("block", -0.02 - 0.16 * k, 0.89, 0.49); w.left(0.24, 0.9, 0.42); },
  screwTable: (t, w) => { const a = t * 7; w.body(0.26); w.head(0.32); w.prop("minichair", 0, 0.86, 0.47); w.left(0.1, 0.95, 0.43); w.right(0.05 + 0.01 * c(a), 1.12, 0.43 + 0.01 * s(a)); w.prop("driver", -0.05 - 0.01 * c(a), 1.04, 0.46, 0, a); },
  hammerTable: (t, w) => { const p = loop(t, 0.85), k = p < 0.62 ? ease(p / 0.62) : 1 - ease((p - 0.62) / 0.16); w.body(0.24 - 0.05 * k); w.head(0.3); w.prop("plank", 0, 0.84, 0.5); w.left(0.16, 0.9, 0.45); w.right(0.08, 0.96 + 0.26 * k, 0.4 - 0.08 * k); w.prop("hammer", -0.08, 0.97 + 0.26 * k, 0.43 - 0.08 * k, 0.9 - 1.2 * k); },
  buttons: (t, w) => { const p = loop(t, 1.6), k = bump(p, 0.1, 0.6, 0.15); w.body(0.08); w.head(0.12, 0.2 * s(t * 0.7)); w.right(0.08 + 0.09 * s(Math.floor(t / 1.6) * 2.1), 1.14, 0.36 + 0.1 * k); w.left(0.12, 1, 0.24); },
  loadTest: (t, w) => { const k = 0.5 + 0.5 * s(t * 2.4); w.squat(0.05 * k, 0.1, -0.1); w.body(0.6 + 0.1 * k); w.head(0.05); w.prop("stool", 0, 0, 0.54); w.both(0.1, 0.5 - 0.02 * k, 0.5); },
  stopwatch: (t, w) => { w.body(0.05); w.head(0.3 - 0.2 * bump(loop(t, 3), 0.6, 0.95), -0.05); w.prop("clipboard", 0.1, 1.08, 0.32, -0.7); w.left(0.15, 1.04, 0.3); w.right(0.12, 1.16 + 0.01 * s(t * 4), 0.34); w.prop("watch", -0.1, 1.19, 0.37, -0.6); },
  // 休息
  sit: (t, w) => { w.squat(0.44, 0.3, 0.26); w.body(-0.05 + 0.02 * s(t * 0.8)); w.head(0.08, 0.3 * s(t * 0.4)); w.both(0.15, 0.62, 0.32); },
  sitPhone: (t, w) => { w.squat(0.44, 0.28, 0.32); w.body(0.08); w.head(0.42); w.prop("phone", 0, 0.94, 0.3, -0.8); w.left(0.05, 0.9, 0.27); w.right(0.05, 0.9 + 0.01 * s(t * 5), 0.27); },
  stretch: (t, w) => { const k = ease(0.5 + 0.8 * s(t * 0.9)); w.body(-0.06 * k, 0, 0.12 * s(t * 0.6) * k); w.head(-0.12 * k); w.both(0.05 + 0.1 * (1 - k), 1.1 + 0.84 * k, 0.24 - 0.2 * k); w.elbowsOut(0.7); },
} satisfies Record<string, Act>;
export type ActId = keyof typeof ACTS;
/** 可以邊走邊做的動作：上半身照做，腳照常走路 */
export const CARRY_ACTS = new Set<ActId>(["boxHold", "trayHold", "sackCarry"]);

// ---------- 骨架 ----------
export type MotionBone = "root" | "chest" | "head" | "armL" | "foreL" | "armR" | "foreR" | "thighL" | "shinL" | "footL" | "thighR" | "shinR" | "footR";
interface Arm { arm: THREE.Bone; fore: THREE.Bone; side: 1 | -1; at: THREE.Vector3; l1: number; l2: number; uInv: THREE.Quaternion; fInv: THREE.Quaternion }
interface Leg { thigh: THREE.Bone; shin: THREE.Bone; foot: THREE.Bone; side: 1 | -1; hipX: number; hipY: number; hipZ: number; ankleX: number; ankleY: number; ankleZ: number; l1: number; l2: number; a1: number; a2: number }

const X = new THREE.Vector3(1, 0, 0), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), basis = new THREE.Matrix4();
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), q4 = new THREE.Quaternion(), e1 = new THREE.Euler();
/** 以「骨頭方向」與「關節轉軸」決定旋轉，手肘永遠往正確方向彎 */
function basisOf(out: THREE.Quaternion, dir: THREE.Vector3, axis: THREE.Vector3): THREE.Quaternion {
  v4.crossVectors(dir, axis);
  return out.setFromRotationMatrix(basis.makeBasis(dir, axis, v4));
}

export interface StaffMotion {
  setRig: (at: (b: string) => THREE.Vector3, female: boolean, seed: number) => void;
  /** act：站著做的動作；carry：邊走邊拿的東西。detail：遠處的人少算一些 */
  update: (dt: number, act: ActId | null, carry: ActId | null) => void;
  gait: () => Gait;
}
export function createStaffMotion(group: THREE.Object3D, body: THREE.Object3D, bones: Record<MotionBone, THREE.Bone>): StaffMotion {
  let gait = MALE_GAITS[0]!, fit = 1, ready = false, seed = 0;
  let rootAt = new THREE.Vector3(), chestAt = new THREE.Vector3(), legs: Leg[] = [], arms: Arm[] = [], stride = 1.2;
  let phase = Math.random(), walk = 0, speed = 0, clock = 0, lastX = NaN, lastZ = NaN;
  let current: ActId | null = null, since = 9, actClock = 0;
  const writer = new PoseWriter(), from = new Float32Array(SIZE), out = new Float32Array(SIZE);
  const props: THREE.Mesh[] = [];
  return {
    gait: () => gait,
    setRig(at, female, nextSeed) {
      seed = nextSeed; gait = gaitOf(female, seed); fit = at("armL").y / 1.4131;
      rootAt = at("root"); chestAt = at("chest").sub(rootAt);
      legs = (["L", "R"] as const).map((k) => {
        const t = at(`thigh${k}`), sh = at(`shin${k}`), f = at(`foot${k}`);
        return { thigh: bones[`thigh${k}`], shin: bones[`shin${k}`], foot: bones[`foot${k}`], side: k === "L" ? 1 : -1,
          hipX: t.x - rootAt.x, hipY: t.y - rootAt.y, hipZ: t.z - rootAt.z, ankleX: f.x, ankleY: f.y, ankleZ: f.z,
          l1: Math.hypot(sh.y - t.y, sh.z - t.z), l2: Math.hypot(f.y - sh.y, f.z - sh.z),
          a1: Math.atan2(sh.z - t.z, t.y - sh.y), a2: Math.atan2(f.z - sh.z, sh.y - f.y) };
      });
      arms = (["L", "R"] as const).map((k) => {
        const a = at(`arm${k}`), f = at(`fore${k}`), h = at(`hand${k}`), u = f.clone().sub(a), w = h.sub(f), axis = new THREE.Vector3().crossVectors(u, w).normalize();
        const l1 = u.length(), l2 = w.length();
        return { arm: bones[`arm${k}`], fore: bones[`fore${k}`], side: k === "L" ? 1 : -1, at: a.sub(at("chest")), l1, l2,
          uInv: basisOf(new THREE.Quaternion(), u.normalize(), axis).invert(), fInv: basisOf(new THREE.Quaternion(), w.normalize(), axis).invert() };
      });
      stride = 1.44 * (legs[0]!.l1 + legs[0]!.l2) * gait.hip; // 自然步速時，一個完整步態（兩步）的長度
      ready = true;
    },
    update(dt, act, carry) {
      if (!ready) return;
      clock += dt; since += dt; actClock += dt;
      // 實際移動速度
      const p = group.position, scale = group.scale.x;
      const moved = Number.isNaN(lastX) ? 0 : Math.hypot(p.x - lastX, p.z - lastZ);
      lastX = p.x; lastZ = p.z;
      const v = moved > 0.6 ? 0 : Math.min(6, moved / Math.max(dt, 0.001));
      speed += (v - speed) * Math.min(1, dt * 10);
      walk += (ease((speed - 0.12) / 0.5) - walk) * Math.min(1, dt * 9);
      const natural = gait.speed, step = stride * clamp(Math.pow(Math.max(speed, 0.2) / natural, 0.5), 0.55, 1.2);
      phase = (phase + (moved > 0.6 ? 0 : moved) / (step * scale)) % 1;

      // 動作切換：從目前姿勢平順帶過去
      const wanted = walk > 0.55 ? carry : act ?? carry;
      if (wanted !== current) { from.set(out); current = wanted; since = 0; actClock = seed % 3; }
      writer.clear();
      if (current) ACTS[current](actClock, writer);
      const k = ease(since / 0.42), q = writer.q;
      for (let i = 0; i < SIZE; i += 1) out[i] = from[i]! + (q[i]! - from[i]!) * k;
      for (const [w, x] of [[WL, LX], [WR, RX]] as const) {   // 手一開始沒有目標時，直接用新的目標位置
        if (from[w]! < 0.02) for (let i = 0; i < 3; i += 1) out[x + i] = q[x + i]!;
        else if (q[w]! < 0.02) for (let i = 0; i < 3; i += 1) out[x + i] = from[x + i]!;
      }
      const o = out as unknown as number[], still = 1 - walk, a = phase * TAU, breathe = s(clock * 1.5 + seed);

      // 骨盆與上半身
      const shift = s(clock * 0.45 + seed) * 0.012 * still * (current ? 0.3 : 1);
      const swayX = gait.sway * c(a - 0.3 * TAU) * walk + shift, roll = gait.roll * c(a - 0.22 * TAU) * walk + shift * 1.6;
      const yaw = -gait.turn * c(a) * walk, lean = o[LEAN]! + gait.lean * walk * (0.6 + 0.4 * speed / natural);
      const hinge = Math.max(0, lean) * 0.55, spine = lean - hinge;
      q1.setFromEuler(e1.set(hinge, yaw + o[TWIST]! * 0.3 * still, roll, "YXZ")); bones.root.quaternion.copy(q1);
      q2.setFromEuler(e1.set(spine + breathe * 0.006, -yaw * 1.75 + o[TWIST]! * (1 - 0.3 * still), -roll * 1.25 + o[SIDE]!, "YXZ")); bones.chest.quaternion.copy(q2);

      // 腳：先決定腳踝在哪裡，再反推膝蓋與大腿，踩地的腳才不會滑
      const drop = o[DROP]! * fit * still, back = -Math.sin(hinge) * 0.12 * still, L = legs[0]!, reach = (L.l1 + L.l2) * 0.994, front = step * 0.285 - 0.035;
      const low = L.ankleY + 0.012 + Math.sqrt(reach * reach - front * front) - L.hipY, high = low + (rootAt.y - 0.006 - low) * 0.86;
      const walkY = low + (high - low) * (0.5 - 0.5 * c(2 * a - 0.35)), rootY = rootAt.y - drop + (walkY - rootAt.y + drop) * walk;
      bones.root.position.set(rootAt.x + swayX, rootY, rootAt.z + back);
      q3.copy(q1).invert();
      for (const [i, l] of legs.entries()) {
        const [wz, wy, wt] = footPath(phase + i * 0.5, step, l.ankleY, gait.lift);
        const heel = i === 1 ? o[HEEL]! : 0, sz = (i === 0 ? o[FLZ]! : o[FRZ]!) * fit + l.ankleZ, sy = l.ankleY + heel * fit, stilt = heel > 0 ? -Math.min(1.1, heel * 7) : 0;
        const az = sz + (wz + l.ankleZ - sz) * walk, ay = sy + (wy - sy) * walk, tilt = stilt + (wt - stilt) * walk;
        // 骨盆轉動與傾斜會帶著髖關節走，要先扣掉
        const dy = rootY + l.hipY + l.hipX * Math.sin(roll) - ay, dz = az - (rootAt.z + back + l.hipZ - l.hipX * Math.sin(yaw));
        const d = Math.min(Math.hypot(dy, dz), l.l1 + l.l2 - 0.0008), bend = Math.PI - Math.acos(clamp((l.l1 * l.l1 + l.l2 * l.l2 - d * d) / (2 * l.l1 * l.l2), -1, 1));
        const t = Math.atan2(dz, dy) + Math.acos(clamp((l.l1 * l.l1 + d * d - l.l2 * l.l2) / (2 * l.l1 * d), -1, 1)), sh = t - bend;
        const want = l.side * (gait.width * walk + Math.abs(l.ankleX) * still) - swayX - l.hipX, side = Math.asin(clamp(want / (l.l1 + l.l2), -0.5, 0.5));
        q4.setFromEuler(e1.set(l.a1 - t, 0, side, "ZYX")); l.thigh.quaternion.copy(q3).multiply(q4);
        l.shin.quaternion.setFromAxisAngle(X, (l.a2 - sh) - (l.a1 - t));
        q4.multiply(l.shin.quaternion).invert(); q2.setFromEuler(e1.set(-tilt, l.side * (0.09 * still + gait.toe * walk), 0, "YXZ")); l.foot.quaternion.copy(q4).multiply(q2);
      }

      // 手臂：走路自然擺動，工作時改由手的位置反推
      v1.copy(chestAt).applyQuaternion(q1).add(bones.root.position); q4.copy(q1).multiply(bones.chest.quaternion).invert();
      for (const m of arms) {
        const left = m.side === 1, w = o[left ? WL : WR]!, x = left ? LX : RX;
        const swing = (left ? 1 : -1) * c(a), front = (1 - swing) / 2;
        const ax = (gait.arm * swing * (speed / natural > 1.15 ? 1.12 : 1) + 0.05) * walk + 0.03 * still + breathe * 0.008, fx = 0.14 * still + (0.2 - gait.elbow - gait.arm * 0.6 * front) * walk; // 模型原本手肘就微彎
        m.arm.quaternion.setFromEuler(e1.set(ax, 0, m.side * (gait.armOut * (0.7 + 0.3 * walk) + 0.02), "ZXY")); m.fore.quaternion.setFromAxisAngle(X, fx);
        if (w < 0.01) continue;
        const target = v2.set(o[x]! * (0.4 + 0.6 * fit), o[x + 1]! * fit, o[x + 2]! * (0.35 + 0.65 * fit)).sub(v1).applyQuaternion(q4).sub(m.at);
        const reach = clamp(target.length(), Math.abs(m.l1 - m.l2) + 0.03, (m.l1 + m.l2) * 0.985); target.normalize();
        const along = (m.l1 * m.l1 + reach * reach - m.l2 * m.l2) / (2 * reach), high = Math.sqrt(Math.max(0.0001, m.l1 * m.l1 - along * along));
        const pole = v3.set(m.side * (0.42 + o[POLE]!), -1, -0.4); pole.addScaledVector(target, -pole.dot(target)).normalize();
        const ux = target.x * along + pole.x * high, uy = target.y * along + pole.y * high, uz = target.z * along + pole.z * high;
        const u = pole.set(ux, uy, uz), fore = v2.multiplyScalar(reach).sub(u).normalize(); u.normalize();
        const axis = new THREE.Vector3().crossVectors(u, fore).normalize();
        basisOf(q1, u, axis).multiply(m.uInv); basisOf(q2, fore, axis).multiply(m.fInv);
        q3.copy(q1).invert().multiply(q2);
        m.arm.quaternion.slerp(q1, w); m.fore.quaternion.slerp(q3, w);
      }
      // 頭：抵銷身體晃動，視線保持平穩
      const glance = current ? 0 : still * s(clock * 0.37 + seed) * 0.16;
      bones.head.quaternion.setFromEuler(e1.set(o[HX]! - spine * 0.35 - hinge * 0.25 + s(clock * 0.9) * 0.012 + Math.abs(s(a)) * 0.012 * walk, o[HY]! + yaw * 0.75 + glance, o[HZ]! + roll * 0.25, "YXZ"));

      // 手上與地上的工具
      const show = current && k > 0.55 ? writer.count : 0;
      for (let i = 0; i < 2; i += 1) {
        if (i >= show) { if (props[i]) props[i]!.visible = false; continue; }
        const place = writer.props[i]!, geometry = staffProp(place.id);
        let m = props[i];
        if (!m) { m = props[i] = new THREE.Mesh(geometry, staffPropMaterial()); m.receiveShadow = false; body.add(m); }
        m.geometry = geometry; m.visible = true;
        m.position.set(place.x * (0.4 + 0.6 * fit), place.y * fit, place.z * (0.35 + 0.65 * fit)); m.rotation.set(place.rx, place.ry, place.rz, "YXZ");
      }
    },
  };
}
