import { expect, test } from "bun:test";
import { LUX, luxSpec } from "./luxPalette";

const spec = (color: string, kind?: string, metal = 0.02) => ({ color, kind, metal, rough: 0.8, repeat: 1 });

test("台北店配色：牆面變黑、粉紅沙發變米白、金屬變金、盆栽維持綠色", () => {
  expect(luxSpec(spec("#f4f1ea", "speckle"), 40)?.color).toBe(LUX.wall);
  expect(luxSpec(spec("#f7a8c4", "fabric"), 3.4)?.color).toBe(LUX.cream);
  expect(luxSpec(spec("#94a3b8", undefined, 0.6), 1)?.color).toBe(LUX.gold);
  expect(luxSpec(spec("#2f9e44", "speckle"), 0.5)).toBeNull();
});
test("同一種顏色每次都換成同一種顏色，沙發各部位才會一致", () => {
  expect(luxSpec(spec("#7d9bb3", "fabric"), 2)).toEqual(luxSpec(spec("#7d9bb3", "fabric"), 2));
});
