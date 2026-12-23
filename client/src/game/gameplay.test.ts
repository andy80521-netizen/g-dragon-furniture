import { beforeEach, expect, test } from "bun:test";
import {
  bestBranchPrice, branchPriceFactor, checkoutFactor, clearLimits, limitLeft, restockTarget, useLimit, effectiveGrowth, emptyToday, findBottleneck,
  loadDayProgress, openCostMultiplier, panelLock, priceTraffic, PRICE_TICKET,
  promoLift, rescueOptions, rollChallenge, saveDayProgress, seasonOf,
} from "./gameplay";

beforeEach(() => {
  const m = new Map<string, string>();
  (globalThis as unknown as { window: unknown }).window = { localStorage: {
    getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); },
  } };
});

test("三種售價都有適合的條件，且沒有一面倒的最佳解", () => {
  const qs = Array.from({ length: 101 }, (_, i) => i / 100);
  expect(new Set(qs.map(bestBranchPrice)).size).toBe(3);
  for (const q of qs) {
    const [a, b] = [0, 1, 2].map((p) => branchPriceFactor(p, q)).sort((x, y) => y - x);
    expect(a! / b!).toBeLessThanOrEqual(1.151);
    // 現場毛利（成本約售價 53%）也不能一面倒
    const live = [0, 1, 2].map((p) => priceTraffic(p, q) * (PRICE_TICKET[p]! - 0.53)).sort((x, y) => y - x);
    expect(live[0]! / live[1]!).toBeLessThanOrEqual(1.2);
  }
});
test("人手不足時宣傳無效，滿編才完整", () => {
  expect(promoLift(6)).toBe(1); expect(promoLift(11)).toBeCloseTo(1.28);
});
test("瓶頸會依狀況切換，少賺比例等於真實成交差距", () => {
  const base = { arrivals: 8, conversion: 0.8, capacity: 20, stockRatio: 1, conversionStocked: 0.8, conversionStaffed: 0.8 };
  expect(findBottleneck(base).id).toBe("traffic");
  expect(findBottleneck({ ...base, arrivals: 30, capacity: 7 }).id).toBe("checkout");
  const stock = findBottleneck({ ...base, conversion: 0.75, stockRatio: 0.5 });
  expect(stock.id).toBe("stock"); expect(stock.loss).toBeCloseTo(1 - 0.75 / 0.8);
  expect(findBottleneck({ ...base, stockRatio: 0, conversionStocked: 0.9 }).loss).toBe(1);
  expect(findBottleneck({ ...base, conversion: 0.6, conversionStocked: 0.6 }).id).toBe("staff");
  expect(findBottleneck({ ...base, arrivals: 30, capacity: 40 }).label).toContain("已滿");
  expect(checkoutFactor(0, 0.8, 7)).toBe(1);
});
test("次數限制：同一期間不能重複，過期恢復，換存檔格互不影響", () => {
  clearLimits("a"); clearLimits("b");
  expect(useLimit("a", "issue", 10)).toBe(true); expect(useLimit("a", "issue", 16)).toBe(false);
  expect(useLimit("a", "issue", 17)).toBe(true); expect(useLimit("b", "issue", 10)).toBe(true);
  for (let i = 0; i < 3; i++) expect(useLimit("a", "orders", 5)).toBe(true);
  expect(useLimit("a", "orders", 5)).toBe(false); expect(limitLeft("a", "orders", 6)).toBe(3);
});
test("建議補貨量：熱門多、冷門少，有上下限", () => {
  expect(restockTarget(0.05, 60)).toBe(9); expect(restockTarget(0.0001, 60)).toBe(3); expect(restockTarget(0.9, 60)).toBe(40);
});
test("擴張成本遞增、成長遞減但不封頂", () => {
  expect(openCostMultiplier(10)).toBeGreaterThan(openCostMultiplier(2));
  expect(effectiveGrowth(12)).toBe(12);
  expect(effectiveGrowth(60)).toBeGreaterThan(effectiveGrowth(40));
  expect(effectiveGrowth(60)).toBeLessThan(60);
});
test("當天時刻只在與存檔完全相符時使用", () => {
  const stamp = { day: 3, totalSales: 100, totalCustomers: 5, pendingProfit: 100 };
  saveDayProgress("hu", stamp, 800, { ...emptyToday(), customers: 5, cash: 100 });
  expect(loadDayProgress("hu", stamp)?.clock).toBe(800);
  expect(loadDayProgress("hu", { ...stamp, day: 4 })).toBeNull();
  expect(loadDayProgress("hu", { ...stamp, totalSales: 101 })).toBeNull();
  expect(loadDayProgress("sunny", stamp)).toBeNull();
  saveDayProgress("hu", stamp, 21 * 60, emptyToday());
  expect(loadDayProgress("hu", stamp)?.clock).not.toBe(21 * 60);
});
test("新手逐步開放，已有進度全部開放", () => {
  const fresh = { day: 1, level: 1, branchCount: 1, usedAdvanced: false };
  expect(panelLock("hq", fresh)).not.toBeNull(); expect(panelLock("products", fresh)).toBeNull();
  for (const s of [{ ...fresh, day: 8 }, { ...fresh, branchCount: 8 }, { ...fresh, usedAdvanced: true }])
    for (const p of ["hq", "company", "promo", "hr", "branches", "dashboard"]) expect(panelLock(p, s)).toBeNull();
});
test("季節四週輪替", () => {
  expect(seasonOf(1).season.id).toBe("spring"); expect(seasonOf(29).season.id).toBe("summer");
  expect(seasonOf(113).season.id).toBe("spring");
  expect(seasonOf(21).festival).toBe(false); expect(seasonOf(22).festival).toBe(true);
});
test("每週挑戰只跟自己比，換週才結算，獎章不重複給", () => {
  const t = (n: number) => ({ totalSales: 0, totalCustomers: n, tasksDone: 0 });
  let c = rollChallenge(null, 1, t(0));
  c = rollChallenge(c, 3, t(400)); expect(c.medals).toBe(1);
  c = rollChallenge(c, 4, t(500)); expect(c.medals).toBe(1);
  c = rollChallenge(c, 8, t(500)); expect(c.week).toBe(2); expect(c.best.customers).toBe(500);
  c = rollChallenge(c, 22, t(500)); expect(c.kind).toBe("customers"); expect(c.target).toBe(530);
});
test("財務重整三個方案都能增加資金", () => {
  for (const o of rescueOptions(100000, 5000)) expect(o.gain).toBeGreaterThan(0);
});
