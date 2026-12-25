// 店員手上的工具與工作物：每樣合成一個小網格，全店共用一種材質。
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type P = THREE.BufferGeometry;
const tint = (g: P, color: string): P => {
  const h = g.index ? g.toNonIndexed() : g; h.deleteAttribute("uv");
  const k = new THREE.Color(color), n = h.attributes.position!.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 1) a.set([k.r, k.g, k.b], i * 3);
  h.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return h;
};
const place = (g: P, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): P => g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
const box = (w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => tint(place(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz), color);
const cyl = (r1: number, r2: number, h: number, color: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 14) => tint(place(new THREE.CylinderGeometry(r1, r2, h, seg), x, y, z, rx, ry, rz), color);
const ball = (r: number, color: string, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => tint(place(new THREE.SphereGeometry(r, 12, 8).scale(sx, sy, sz), x, y, z), color);
const ring = (r: number, t: number, color: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, arc = Math.PI * 2) => tint(place(new THREE.TorusGeometry(r, t, 6, 16, arc), x, y, z, rx, ry, rz), color);

const CARD = "#c79a6b", TAPE = "#e0c498", INK = "#1b1b1f", PAPER = "#f6f3ea", STEEL = "#aeb6bd", WOOD = "#b98552", PINK = "#ec8fb0", YELLOW = "#f2bf2b", TEAL = "#2a9d8f";
const legs = (h: number, w: number, d: number, t: number, color: string) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => box(t, h, t, color, x! * w, h / 2, z! * d));
const chair = (k: number) => [...legs(0.42 * k, 0.17 * k, 0.17 * k, 0.035 * k, WOOD), box(0.42 * k, 0.035 * k, 0.42 * k, PINK, 0, 0.44 * k, 0), box(0.4 * k, 0.2 * k, 0.03 * k, WOOD, 0, 0.72 * k, 0.19 * k), ...[1, -1].map((x) => box(0.03 * k, 0.4 * k, 0.03 * k, WOOD, x * 0.17 * k, 0.62 * k, 0.19 * k))];
const pillow = (r: number, color: string) => {
  const g = new THREE.SphereGeometry(1, 20, 14), p = g.attributes.position!, q = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;
  for (let i = 0; i < p.count; i += 1) p.setXYZ(i, q(p.getX(i), 0.55) * r, q(p.getY(i), 0.55) * r, p.getZ(i) * r * 0.42);
  g.computeVertexNormals();
  return tint(g, color);
};
/** 原點放在手握處，或物品底部中央 */
const PROPS: Record<string, () => P[]> = {
  book: () => [box(0.17, 0.012, 0.25, PINK, 0.087, 0, 0, 0, 0, 0.14), box(0.17, 0.012, 0.25, PINK, -0.087, 0, 0, 0, 0, -0.14), box(0.155, 0.01, 0.23, PAPER, 0.08, 0.011, 0, 0, 0, 0.14), box(0.155, 0.01, 0.23, PAPER, -0.08, 0.011, 0, 0, 0, -0.14), box(0.1, 0.004, 0.08, YELLOW, 0.08, 0.019, 0.05, 0, 0, 0.14)],
  tablet: () => [box(0.19, 0.012, 0.26, INK), box(0.165, 0.004, 0.225, "#8fd3f0", 0, 0.008, 0), box(0.12, 0.003, 0.05, "#ffffff", 0, 0.011, -0.05)],
  tape: () => [box(0.54, 0.018, 0.004, YELLOW), box(0.055, 0.055, 0.035, INK, -0.27, 0, 0)],
  cushion: () => [pillow(0.19, PINK), ball(0.045, YELLOW, 0, 0, 0.07, 1, 1, 0.4)],
  bag: () => [box(0.27, 0.27, 0.14, YELLOW, 0, 0.135, 0), box(0.275, 0.03, 0.145, INK, 0, 0.2, 0), ring(0.06, 0.007, INK, 0, 0.27, 0.05, 0, 0, 0, Math.PI), ring(0.06, 0.007, INK, 0, 0.27, -0.05, 0, 0, 0, Math.PI)],
  carton: () => [box(0.26, 0.17, 0.2, CARD, 0, 0.085, 0), box(0.045, 0.172, 0.202, TAPE, 0, 0.086, 0), box(0.07, 0.05, 0.003, PAPER, 0.08, 0.09, 0.101)],
  box: () => [box(0.38, 0.29, 0.31, CARD, 0, 0.145, 0), box(0.055, 0.293, 0.313, TAPE, 0, 0.146, 0), box(0.1, 0.07, 0.003, PAPER, 0.11, 0.16, 0.156), box(0.1, 0.07, 0.003, PAPER, -0.11, 0.16, -0.156)],
  jar: () => [cyl(0.035, 0.035, 0.1, PINK, 0, 0.05, 0), cyl(0.037, 0.037, 0.02, INK, 0, 0.11, 0)],
  terminal: () => [box(0.085, 0.03, 0.17, INK), box(0.065, 0.005, 0.06, "#9fe3c4", 0, 0.017, -0.04), box(0.06, 0.006, 0.07, STEEL, 0, 0.017, 0.04), box(0.055, 0.004, 0.06, YELLOW, 0, 0.008, 0.1)],
  cash: () => [box(0.07, 0.014, 0.15, "#7fb08a"), box(0.071, 0.015, 0.02, PAPER), box(0.07, 0.006, 0.15, "#96c2a0", 0.015, 0.012, 0.005, 0, 0.15)],
  scanner: () => [box(0.05, 0.055, 0.11, INK, 0, 0.02, 0.03), box(0.035, 0.12, 0.04, YELLOW, 0, -0.05, -0.01, 0.2), box(0.04, 0.03, 0.005, "#ff5a4d", 0, 0.02, 0.087)],
  clipboard: () => [box(0.21, 0.01, 0.29, WOOD), box(0.185, 0.005, 0.25, PAPER, 0, 0.008, 0.01), box(0.07, 0.016, 0.03, STEEL, 0, 0.012, -0.135), box(0.13, 0.002, 0.012, INK, -0.01, 0.0115, -0.05), box(0.13, 0.002, 0.012, INK, -0.01, 0.0115, 0), box(0.13, 0.002, 0.012, INK, -0.01, 0.0115, 0.05)],
  notepad: () => [box(0.11, 0.012, 0.16, INK), box(0.1, 0.006, 0.145, PAPER, 0, 0.009, 0)],
  pen: () => [cyl(0.005, 0.005, 0.13, INK, 0, 0.03, 0, 0.5), cyl(0.0055, 0.0055, 0.03, YELLOW, 0, 0.085, 0.031, 0.5)],
  tapegun: () => [cyl(0.05, 0.05, 0.05, TAPE, 0, 0.03, 0, 0, 0, Math.PI / 2), box(0.055, 0.02, 0.12, "#c8453a", 0, 0.0, 0.03), box(0.03, 0.09, 0.03, "#c8453a", 0, 0.05, -0.06, 0.4)],
  stool: () => chair(0.94),
  minichair: () => chair(0.42),
  driver: () => [cyl(0.018, 0.014, 0.09, YELLOW, 0, 0.055, 0), cyl(0.004, 0.004, 0.12, STEEL, 0, -0.045, 0)],
  hammer: () => [cyl(0.012, 0.014, 0.26, WOOD, 0, 0, 0.07, Math.PI / 2), box(0.035, 0.1, 0.04, STEEL, 0, 0, 0.2)],
  panel: () => [box(0.56, 0.5, 0.025, WOOD, 0, 0.25, 0), box(0.5, 0.02, 0.028, PINK, 0, 0.42, 0)],
  paper: () => [box(0.24, 0.004, 0.32, PAPER), box(0.17, 0.002, 0.014, INK, 0, 0.003, -0.1), box(0.17, 0.002, 0.01, STEEL, 0, 0.003, -0.05), box(0.17, 0.002, 0.01, STEEL, 0, 0.003, 0), box(0.09, 0.002, 0.07, PINK, 0.03, 0.003, 0.08)],
  blueprint: () => [box(0.52, 0.004, 0.36, "#3f6fae"), box(0.2, 0.002, 0.2, "#dbe8f7", -0.1, 0.0032, 0), box(0.18, 0.002, 0.18, "#3f6fae", -0.1, 0.0042, 0), box(0.12, 0.002, 0.008, "#dbe8f7", 0.13, 0.0032, 0.08), box(0.12, 0.002, 0.008, "#dbe8f7", 0.13, 0.0032, 0.05)],
  laptop: () => [box(0.3, 0.012, 0.21, STEEL), box(0.26, 0.004, 0.11, INK, 0, 0.008, -0.03), box(0.3, 0.2, 0.01, INK, 0, 0.1, 0.12, 0.25), box(0.275, 0.175, 0.004, "#8fd3f0", 0, 0.1, 0.113, 0.25)],
  phone: () => [box(0.022, 0.15, 0.07, INK), box(0.003, 0.13, 0.062, "#8fd3f0", 0.0125, 0, 0)],
  lamp: () => [cyl(0.045, 0.05, 0.015, INK, 0, 0, 0), cyl(0.006, 0.006, 0.13, STEEL, 0, 0.07, 0), cyl(0.04, 0.075, 0.09, YELLOW, 0, 0.17, 0)],
  stamp: () => [box(0.05, 0.025, 0.04, "#c8453a"), cyl(0.012, 0.015, 0.05, WOOD, 0, 0.035, 0), ball(0.02, WOOD, 0, 0.07, 0)],
  calculator: () => [box(0.1, 0.018, 0.15, INK), box(0.08, 0.004, 0.035, "#b9d8a8", 0, 0.011, 0.045), box(0.08, 0.005, 0.08, STEEL, 0, 0.011, -0.025)],
  swatch: () => ["#ec8fb0", "#f2bf2b", "#2a9d8f", "#5b7fb0", "#e07b1a"].map((k, i) => place(box(0.06, 0.004, 0.2, k, 0, i * 0.004, 0.08), 0, 0, -0.05, 0, (i - 2) * 0.24)),
  camera: () => [box(0.14, 0.09, 0.07, INK), cyl(0.038, 0.042, 0.08, INK, 0, 0, 0.07, Math.PI / 2), cyl(0.032, 0.032, 0.005, "#6d8fb8", 0, 0, 0.112, Math.PI / 2), box(0.045, 0.025, 0.04, STEEL, 0, 0.055, 0)],
  cup: () => [cyl(0.036, 0.028, 0.095, PAPER, 0, 0, 0.03), cyl(0.0365, 0.033, 0.045, PINK, 0, 0, 0.03), cyl(0.038, 0.038, 0.01, INK, 0, 0.05, 0.03)],
  broom: () => [cyl(0.012, 0.012, 1.3, YELLOW, 0, 0.78, 0, 0, 0, 0, 8), box(0.32, 0.05, 0.05, INK, 0, 0.14, 0), box(0.33, 0.12, 0.06, "#c9b27c", 0, 0.06, 0)],
  mop: () => [cyl(0.012, 0.012, 1.34, STEEL, 0, 0.74, 0, 0, 0, 0, 8), box(0.4, 0.035, 0.12, TEAL, 0, 0.05, 0), box(0.42, 0.035, 0.15, PAPER, 0, 0.018, 0)],
  cloth: () => [box(0.15, 0.022, 0.12, YELLOW), box(0.13, 0.02, 0.1, "#f7d673", 0.01, 0.018, 0.005, 0, 0.25)],
  spray: () => [cyl(0.034, 0.038, 0.14, "#5fc1ea", 0, -0.02, 0), box(0.025, 0.05, 0.03, PAPER, 0, 0.07, 0), box(0.03, 0.03, 0.1, INK, 0, 0.105, -0.02)],
  sack: () => [tint(place(new THREE.LatheGeometry([[0.001, 0], [0.12, 0.005], [0.155, 0.07], [0.15, 0.17], [0.11, 0.27], [0.05, 0.35], [0.03, 0.39], [0.06, 0.45], [0.001, 0.44]].map(([x, y]) => new THREE.Vector2(x, y)), 9), 0, 0, 0), "#565b68"), ring(0.034, 0.008, YELLOW, 0, 0.39, 0, Math.PI / 2)],
  wateringcan: () => [cyl(0.075, 0.085, 0.15, TEAL, 0, 0, 0), cyl(0.012, 0.018, 0.22, TEAL, 0, 0.03, 0.15, 1.05), cyl(0.035, 0.014, 0.03, YELLOW, 0, 0.09, 0.25, 1.05), ring(0.07, 0.009, TEAL, 0, 0.08, -0.02, 0, Math.PI / 2, 0, Math.PI)],
  radio: () => [box(0.055, 0.12, 0.035, INK), cyl(0.005, 0.005, 0.1, INK, 0.018, 0.1, 0), box(0.035, 0.02, 0.004, "#58d68d", 0, 0.03, -0.019)],
  torch: () => [cyl(0.018, 0.018, 0.14, INK, 0, 0, 0, Math.PI / 2), cyl(0.032, 0.02, 0.05, INK, 0, 0, 0.09, Math.PI / 2), cyl(0.028, 0.028, 0.004, "#fff3b8", 0, 0, 0.117, Math.PI / 2)],
  board: () => [box(0.42, 0.022, 0.26, WOOD), cyl(0.03, 0.03, 0.12, "#e67a2e", 0.05, 0.035, 0.0, 0, 0, Math.PI / 2), box(0.03, 0.02, 0.05, "#5fae57", -0.1, 0.02, 0.05), box(0.03, 0.02, 0.05, "#5fae57", -0.14, 0.02, 0), cyl(0.022, 0.022, 0.01, "#e67a2e", -0.06, 0.018, -0.03)],
  knife: () => [box(0.005, 0.045, 0.17, STEEL, 0, 0, 0.08), box(0.018, 0.028, 0.1, INK, 0, 0.01, -0.05)],
  pan: () => [cyl(0.14, 0.11, 0.045, INK, 0, 0, 0.02, 0, 0, 0, 20), box(0.025, 0.018, 0.2, INK, -0.02, 0.015, -0.18), ball(0.03, "#a8643a", 0.03, 0.035, 0.03), ball(0.03, "#a8643a", -0.05, 0.035, 0.05), ball(0.03, "#5fae57", -0.01, 0.035, -0.03)],
  pot: () => [cyl(0.15, 0.15, 0.2, STEEL, 0, 0.1, 0, 0, 0, 0, 20), cyl(0.14, 0.14, 0.01, "#d98a45", 0, 0.195, 0, 0, 0, 0, 20), ring(0.035, 0.009, INK, 0.16, 0.15, 0, 0, 0, 0), ring(0.035, 0.009, INK, -0.16, 0.15, 0, 0, 0, 0)],
  ladle: () => [cyl(0.007, 0.007, 0.26, STEEL, 0, -0.03, 0), ball(0.035, STEEL, 0, -0.16, 0.02, 1, 0.6, 1)],
  spoon: () => [cyl(0.005, 0.005, 0.14, STEEL, 0, 0, 0, 1.2), ball(0.018, STEEL, 0, -0.025, 0.075, 1, 0.5, 1.3)],
  bowl: () => [cyl(0.07, 0.04, 0.055, PAPER, 0, 0, 0), cyl(0.062, 0.062, 0.005, "#d98a45", 0, 0.027, 0)],
  plate: () => [cyl(0.115, 0.07, 0.018, PAPER, 0, 0, 0, 0, 0, 0, 20), ...[0, 1, 2, 3].map((i) => ball(0.026, "#8a5230", Math.cos(i * 1.6) * 0.04, 0.03, Math.sin(i * 1.6) * 0.04)), ball(0.03, "#f1dfae", 0.01, 0.028, 0.0, 1.2, 0.8, 1), ball(0.018, "#5fae57", -0.06, 0.022, 0.05)],
  tray: () => [box(0.38, 0.014, 0.27, INK), box(0.38, 0.03, 0.01, INK, 0, 0.012, 0.13), box(0.38, 0.03, 0.01, INK, 0, 0.012, -0.13), cyl(0.1, 0.065, 0.018, PAPER, -0.07, 0.018, 0), ball(0.028, "#8a5230", -0.09, 0.045, 0.02), ball(0.028, "#8a5230", -0.05, 0.045, -0.02), ball(0.03, "#f1dfae", -0.06, 0.04, 0.05), cyl(0.032, 0.026, 0.1, "#d9574b", 0.11, 0.058, 0.03)],
  dishes: () => [0, 1, 2, 3].map((i) => cyl(0.105, 0.065, 0.016, i % 2 ? PAPER : "#e9e4d8", 0.004 * i, i * 0.02, 0, 0, 0, 0, 18)),
  glass: () => [cyl(0.032, 0.026, 0.1, "#cfe9f5", 0, 0.02, 0)],
  jug: () => [cyl(0.05, 0.062, 0.18, "#cfe9f5", 0, 0, 0), cyl(0.045, 0.056, 0.1, "#8fcbe6", 0, -0.035, 0), ring(0.05, 0.009, "#cfe9f5", -0.06, 0.01, 0, 0, 0, Math.PI / 2, Math.PI)],
  caliper: () => [box(0.24, 0.02, 0.006, STEEL), box(0.014, 0.07, 0.006, STEEL, 0.1, -0.03, 0), box(0.014, 0.07, 0.006, STEEL, 0.02, -0.03, 0), box(0.06, 0.035, 0.012, INK, -0.0, 0.005, 0), box(0.06, 0.03, 0.06, WOOD, 0.06, -0.045, 0)],
  drill: () => [cyl(0.028, 0.03, 0.12, YELLOW, 0, 0.02, 0), box(0.04, 0.04, 0.13, INK, 0, 0.05, -0.08), cyl(0.012, 0.016, 0.04, INK, 0, -0.06, 0), cyl(0.004, 0.004, 0.1, STEEL, 0, -0.12, 0)],
  plank: () => [box(0.62, 0.035, 0.15, WOOD), box(0.6, 0.003, 0.02, "#a06f3f", 0, 0.0185, 0.03), box(0.6, 0.003, 0.012, "#a06f3f", 0, 0.0185, -0.035)],
  saw: () => [box(0.004, 0.07, 0.34, STEEL, 0, -0.03, 0.1), box(0.022, 0.09, 0.1, "#c8453a", 0, 0, -0.11)],
  block: () => [box(0.1, 0.04, 0.07, "#c8453a"), box(0.1, 0.008, 0.07, "#8d7a5c", 0, -0.024, 0)],
  watch: () => [cyl(0.032, 0.032, 0.014, STEEL), cyl(0.027, 0.027, 0.004, PAPER, 0, 0.009, 0), box(0.003, 0.003, 0.022, "#c8453a", 0, 0.012, -0.008), box(0.012, 0.014, 0.014, INK, 0, 0, -0.037)],
};
export const PROP_IDS = Object.keys(PROPS);
const cache = new Map<string, THREE.BufferGeometry>();
export function staffProp(id: string): THREE.BufferGeometry {
  let g = cache.get(id);
  if (!g) {
    g = mergeGeometries(PROPS[id]!())!;
    g.computeBoundingSphere(); g.userData.shared = true; cache.set(id, g);
  }
  return g;
}
let material: THREE.MeshStandardMaterial | null = null;
export function staffPropMaterial(): THREE.MeshStandardMaterial {
  if (!material) { material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.08 }); material.userData.shared = true; }
  return material;
}
