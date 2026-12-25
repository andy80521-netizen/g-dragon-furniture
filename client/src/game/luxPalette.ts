// 台北店「黑金夜景」配色表：把賣場原本的顏色換成黑、米白、金。
// 只決定顏色，不碰位置與大小；其他分店用原本的顏色。
export interface MatSpec { color: string; rough: number; kind?: string; accent?: string; repeat: number; metal: number }

export const LUX = { black: "#232126", coal: "#2a2829", cream: "#e8dcc6", white: "#f4ecdd", gold: "#d6ae6c", wall: "#151417", wood: "#43352a" } as const;

function hsl(color: string): [number, number, number] | null {
  let r = 0, g = 0, b = 0;
  const hex = color.match(/^#([0-9a-f]{6})$/i), rgb = color.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
  if (hex) { const n = parseInt(hex[1]!, 16); r = n >> 16; g = (n >> 8) & 255; b = n & 255; }
  else if (rgb) { r = +rgb[1]!; g = +rgb[2]!; b = +rgb[3]!; } else return null;
  r /= 255; g /= 255; b /= 255;
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2;
  if (!d) return [0, 0, l];
  const h = hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
}
const pick = (color: string, from: readonly string[]) => {
  let h = 7;
  for (const c of color) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return from[h % from.length]!;
};
const SOFT = new Set(["fabric", "leather", "weave", "stripe"]);

/** size：零件最長的一邊（公尺）。回傳 null 代表維持原樣。 */
export function luxSpec(s: MatSpec, size: number): MatSpec | null {
  const c = hsl(s.color);
  if (!c || s.kind === "grass" || s.kind === "asphalt") return null;
  const [h, sat, l] = c, solid = (color: string, rough = s.rough, metal = s.metal): MatSpec => ({ ...s, color, rough, metal, accent: s.accent ? LUX.gold : undefined });
  // 盆栽的綠葉照舊
  if (h > 95 && h < 150 && sat > 0.25 && l < 0.6 && size < 3 && (!s.kind || s.kind === "speckle")) return null;
  if (s.kind === "screen") return { ...s, color: "#0b0b0e", kind: "luxscreen", accent: undefined, repeat: 1 };
  if (s.kind === "floral" || s.kind === "rug") return { ...s, color: l > 0.85 && size < 3 ? LUX.cream : LUX.black, kind: "daisy", accent: undefined };
  if (s.kind === "cardboard") return { ...s, color: "#e3d5bb", kind: "luxcard", accent: undefined };
  if (s.kind === "stripe" && size > 5) return { ...s, color: LUX.black, accent: LUX.gold };
  if (s.kind === "marble") return size < 3 && l > 0.5 ? { ...s, color: LUX.white, kind: "luxmarble", accent: "#b89a68", rough: 0.22 } : { ...s, color: "#121114", kind: "luxmarble", accent: "#d8c39a", rough: 0.18 };
  // 牆、柱、大面板一律黑
  if (size > 5) return h > 38 && h < 56 && sat > 0.7 ? solid(LUX.gold, 0.32, 0.8) : { ...solid(LUX.wall, 0.55), kind: undefined, accent: undefined };
  if (SOFT.has(s.kind ?? "")) {
    const cloth = (color: string): MatSpec => ({ ...solid(color), accent: s.accent && (color === LUX.cream ? "#cfc0a3" : "#3b373d") }); // 條紋用同色系，不搶眼
    if (sat < 0.3 || (h > 300 && l > 0.7)) return cloth(l > 0.55 ? LUX.cream : l > 0.3 ? LUX.coal : LUX.black);
    return cloth(pick(s.color, [LUX.black, LUX.black, LUX.cream, LUX.coal]));
  }
  if (s.kind === "wood" || s.kind === "plank") return size < 1.2 && l < 0.55 && sat > 0.2 ? { ...solid(LUX.gold, 0.32, 0.8), kind: undefined, accent: undefined } : solid(l > 0.88 ? LUX.cream : LUX.wood, 0.42);
  if (h > 36 && h < 56 && sat > 0.55) return { ...solid(LUX.gold, 0.32, 0.8), kind: undefined, accent: undefined };
  if (s.metal >= 0.5) return l > 0.2 ? solid(LUX.gold, 0.34, 0.8) : null;
  if (l < 0.16) return solid(LUX.black);
  if (sat < 0.3 || l > 0.88) return solid(l > 0.7 ? (size > 1.6 ? LUX.black : LUX.white) : LUX.coal);
  return solid(pick(s.color, [LUX.black, LUX.cream, LUX.coal, "#8f7238"]));
}
