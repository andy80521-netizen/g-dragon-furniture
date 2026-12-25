import { beforeEach, expect, test } from "bun:test";
import {
  bestBranchPrice, branchPriceFactor, checkoutFactor, clearLimits, limitLeft, restockTarget, useLimit, effectiveGrowth, emptyToday, findBottleneck,
  loadDayProgress, openCostMultiplier, panelLock, priceTraffic, PRICE_TICKET,
  branchDailyUnits, branchStockFactor, drainStock, loadStaffMode, saveStaffMode, LISTING, ISSUE_SHARES, issuePriceFactor, logisticsPlan, priceReversion, shareAnchor, companyCostScale, mediaCost, questReward, questTarget, renovationCost, starNeeds, branchStars, stockFactor,
  promoLift, rescueOptions, rollChallenge, saveDayProgress, seasonOf, staffAppearance, hqRepresentative, restNotice,
  checkoutCapacity, helpLoss, HELP_SHARE, salesShort, servicePace, branchArrivals, frontMix, planRoles, roleTargets, servedShare,
} from "./gameplay";
import { ACTS, CARRY_ACTS, FEMALE_GAITS, footPath, gaitOf, MALE_GAITS, PoseWriter } from "./staffMotion";
import { PROP_IDS } from "./staffProps";
import { planRest, planWork, ROLE_ACTS, type Guest, type WorkContext } from "./staffWork";
import { HQ_DEPARTMENTS, makeBranchStaff, makeHqStaff, planBranchStaffing, STAFF_NAMES } from "./data";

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
  const base = { arrivals: 8, conversion: 0.8, capacity: 20, stockRatio: 1, conversionStocked: 0.8, salesPower: 9 };
  expect(findBottleneck(base).id).toBe("traffic");
  expect(findBottleneck({ ...base, arrivals: 30, capacity: 7 }).id).toBe("checkout");
  const stock = findBottleneck({ ...base, conversion: 0.75, stockRatio: 0.5 });
  expect(stock.id).toBe("stock"); expect(stock.loss).toBeCloseTo(1 - 0.75 / 0.8);
  expect(findBottleneck({ ...base, stockRatio: 0, conversionStocked: 0.9 }).loss).toBe(1);
  expect(findBottleneck({ ...base, arrivals: 20, salesPower: 1, capacity: 40 }).id).toBe("staff");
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
  expect(restockTarget(0.05, 60)).toBe(9); expect(restockTarget(0.0001, 60)).toBe(3); expect(restockTarget(0.9, 60)).toBe(120);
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
test("缺貨時六成客人離開，全部賣完就沒有成交", () => {
  expect(stockFactor(1)).toBe(1); expect(stockFactor(0.5)).toBeCloseTo(0.7); expect(stockFactor(0)).toBe(0);
});
test("規模越大費用、獎勵與目標越高；只有一間店時與原價相同", () => {
  expect(companyCostScale(1)).toBe(1); expect(mediaCost(12000, 1)).toBe(12000); expect(renovationCost(0, 1)).toBe(20000);
  expect(renovationCost(4, 50)).toBeGreaterThan(renovationCost(4, 8));
  expect(questReward(2400, 1)).toBe(2400); expect(questReward(2400, 8)).toBeGreaterThan(2400);
  expect(questTarget("customers", 12, 1)).toBe(12); expect(questTarget("customers", 12, 50)).toBe(60);
  expect(questTarget("rating", 2, 50)).toBe(2);
});
test("三星條件隨規模提高但做得到", () => {
  const s = { revenueProgress: 1, avgPerformance: 78, fullCoverage: true, renovation: 3, hasCampaign: true };
  expect(branchStars({ ...s, branchCount: 1 }).total).toBe(3); expect(branchStars({ ...s, branchCount: 50 }).total).toBe(0);
  expect(starNeeds(50).performance).toBeLessThanOrEqual(84); expect(starNeeds(50).renovation).toBe(5);
});
test("上櫃上市募資高於費用；重整方案補不滿全部負債", () => {
  for (const x of [LISTING.otc, LISTING.listed]) expect(x.raise).toBeGreaterThan(x.fee);
  for (const o of rescueOptions(500000, 0)) expect(o.gain).toBeLessThan(500000);
});
test("趕緊急訂單的客流減少，當天重開遊戲仍有效", () => {
  const stamp = { day: 9, totalSales: 1, totalCustomers: 1, pendingProfit: 0 };
  saveDayProgress("hu", stamp, 700, { ...emptyToday(), traffic: 0.7, soldOut: 4 });
  expect(loadDayProgress("hu", stamp)?.today.traffic).toBe(0.7); expect(loadDayProgress("hu", stamp)?.today.soldOut).toBe(4);
});
test("物流調度一定要付貨款；沒有低庫存就沒有東西可運", () => {
  const p = [...Array(12)].map((_, i) => ({ id: `p${i}`, cost: 1000 + i }));
  const low = logisticsPlan("container", p, {});
  expect(low.lines.length).toBe(8); expect(low.units).toBe(96); expect(low.total).toBeGreaterThan(96 * 1000 * 0.85);
  expect(logisticsPlan("road", p, Object.fromEntries(p.map((x) => [x.id, 20]))).lines.length).toBe(0);
});
test("股價長期不會無限上漲；增發會稀釋", () => {
  let price = 65; let top = 0;
  for (let day = 0; day < 1000; day++) {
    price *= 1 + 0.034 + 0.01 + 0.016 + 0.0175 + priceReversion(price, "listed", 50, 100000); // 每項都最好的情況
    top = Math.max(top, price);
  }
  expect(top).toBeLessThan(shareAnchor("listed", 50, 100000) * 6); expect(Number.isFinite(price)).toBe(true);
  expect(issuePriceFactor(ISSUE_SHARES, 105000)).toBeLessThan(0.93);
  expect(priceReversion(1e5, "listed", 50, 100000)).toBeGreaterThanOrEqual(-0.15);
});
test("其他分店共用庫存：有貨時營收不變，缺貨最低六成，扣貨不會變負數", () => {
  expect(branchStockFactor(1)).toBe(1); expect(branchStockFactor(0)).toBeCloseTo(0.6);
  expect(branchDailyUnits(200000)).toBe(7); expect(branchDailyUnits(5000)).toBe(1); expect(branchDailyUnits(0)).toBe(0);
  const stock: Record<string, number> = { a: 10, b: 1, c: 0 };
  const list = [{ id: "a", weight: 2 }, { id: "b", weight: 1 }, { id: "c", weight: 1 }];
  expect(drainStock(stock, list, 12)).toBe(7); expect(stock).toEqual({ a: 4, b: 0, c: 0 });
  expect(drainStock({ a: 100, b: 100, c: 100 }, list, 13)).toBe(13);
});
test("三種編排方式：省人事人最少，最大淨利淨利最高；按第二次不再變動", () => {
  const plan = (mode: "lean" | "balanced" | "max", currentOnDuty = 24, wage = 480) => planBranchStaffing({
    mode, potentialGrossDay: 278000, promoCostDay: 0, avgWage: wage, currentOnDuty, currentGrossDay: 260000,
    currentWagesDay: currentOnDuty * wage, currentNetDay: 260000 - currentOnDuty * wage });
  const [lean, mid, max] = [plan("lean"), plan("balanced"), plan("max")];
  expect(lean.perShift).toBeLessThan(mid.perShift); expect(mid.perShift).toBeLessThan(max.perShift);
  expect(lean.projectedPayrollRatio).toBeLessThan(max.projectedPayrollRatio); expect(max.projectedNetDay).toBeGreaterThan(lean.projectedNetDay);
  expect(plan("max", max.recommendedOnDuty, 465).action).toBe("keep");
  expect(loadStaffMode("sunny")).toBe("balanced"); saveStaffMode("sunny", "lean"); expect(loadStaffMode("sunny")).toBe("lean");
});

test("店員外觀跟著名字：同名永遠一樣、男女符合名字、各款都用得到", () => {
  expect(staffAppearance("Emma Chen")).toEqual(staffAppearance("Emma Chen"));
  for (const n of ["Emma", "Charlotte", "Sofia Rossi", "Tilda Wu"]) expect(staffAppearance(n).female).toBe(true);
  for (const n of ["Alex", "Kevin", "Marco Kim", "Soren Tang"]) expect(staffAppearance(n).female).toBe(false);
  const names = [...STAFF_NAMES, ...makeHqStaff(0).map((x) => x.name)];
  for (let i = 1; i < 12; i += 1) names.push(...makeBranchStaff(`b${i}`, i, new Set(names), i * 100).map((x) => x.name));
  const looks = names.map(staffAppearance), women = looks.filter((a) => a.female).length / looks.length;
  expect(women).toBeGreaterThan(0.35); expect(women).toBeLessThan(0.65);
  for (const female of [true, false]) for (const k of ["face", "style", "hair"] as const) {
    const group = looks.filter((a) => a.female === female);
    for (let v = 0; v < 6; v += 1) expect(group.filter((a) => a[k] === v).length / group.length).toBeGreaterThan(0.06);
  }
});

test("總部八個部門代表男女各半，沒有合適的人就用原本那位", () => {
  const hq = makeHqStaff(0), reps = HQ_DEPARTMENTS.map((d, i) => {
    const members = hq.filter((x) => x.dept === d.name);
    return hqRepresentative(i, members, members[0]!);
  });
  expect(reps.map((x) => x.dept)).toEqual(HQ_DEPARTMENTS.map((d) => d.name));
  expect(reps.filter((x) => staffAppearance(x.name).female).length).toBe(4);
  const alex = { name: "Alex" };
  expect(hqRepresentative(1, [alex], alex)).toBe(alex);
  expect(hqRepresentative(0, [], alex)).toBe(alex);
});

test("休息通知只說誰在休息、幾位、原崗位有沒有人", () => {
  expect(restNotice(["林小美", "陳大文"], [])).toBe("休息中 2 位：林小美、陳大文｜原崗位都有人");
  expect(restNotice(["A", "B", "C", "D", "E"], ["收銀員"])).toBe("休息中 5 位：A、B、C、D…｜無人崗位：收銀員");
});

const workContext = (turn: number, guests: Guest[] = [], rank = 0): WorkContext => ({
  rank, turn, here: { x: 0, z: 0 }, random: () => 0.5, guests, displays: [{ at: { x: 1, z: 1 }, look: { x: 1, z: 3 } }, { at: { x: 9, z: 1 }, look: { x: 9, z: 3 } }, { at: { x: 5, z: 5 }, look: { x: 5, z: 9 } }],
  lane: (i) => ({ at: { x: i * 5, z: 0 }, look: { x: i * 5, z: 4 }, open: i < 3, waiting: turn % 2 === 0 }), counterWaiting: turn % 4 === 1, diners: turn % 2 ? [{ x: 3, z: 3 }] : [], hqDepartment: 0,
});
test("每個部門真的會做到至少五種工作動作", () => {
  const roles = ["manager", "sales", "warehouse", "cashier", "assembly", "service", "cleaning", "security", "chef", "server", "driver", "designer", "developer", "production", "manufacturing", "tester",
    ...HQ_DEPARTMENTS.map((_, i) => `hq${i}`)];
  for (const role of roles) {
    const done = new Set<string>();
    for (let rank = 0; rank < 4; rank += 1) for (let turn = 0; turn < 24; turn += 1) {
      const guests: Guest[] = turn % 3 ? [{ x: 4, z: 4, ref: {}, kind: role === "service" ? "queue" : role === "sales" ? "help" : "browse", waited: 0 }] : [];
      const steps = planWork(role, workContext(turn, guests, rank));
      expect(steps.length).toBeGreaterThan(0);
      expect(Boolean(steps[0]!.at || steps[0]!.guest || role === "manager" || role === "sales")).toBe(true);
      for (const s of steps) { done.add(s.act); expect(ACTS[s.act]).toBeDefined(); expect(s.seconds).toBeGreaterThan(1); if (s.carry) expect(CARRY_ACTS.has(s.carry)).toBe(true); }
    }
    expect({ role, enough: done.size >= 5 }).toEqual({ role, enough: true });
    expect(ROLE_ACTS[role]!.length).toBeGreaterThanOrEqual(5);
  }
  expect(new Set(Array.from({ length: 12 }, (_, i) => planRest(i, i)[0]!.act)).size).toBeGreaterThanOrEqual(4);
});
test("有客人時，銷售員會去服務客人", () => {
  const guest: Guest = { x: 6, z: 2, ref: {}, kind: "help", waited: 5 };
  const steps = planWork("sales", workContext(1, [guest]));
  expect(steps.every((s) => s.guest === guest)).toBe(true);
  expect(steps[0]!.act).toBe("bow");
  // 等很久的客人排在稍近的人前面；自己逛的客人不需要接待
  const old: Guest = { ...guest, x: 14, waited: 50, ref: {} };
  expect(planWork("sales", workContext(1, [guest, old]))[0]!.guest).toBe(old);
  expect(planWork("sales", workContext(1, [{ ...guest, kind: "browse" }])).some((s) => s.guest)).toBe(false);
  // 客服櫃台有人在等時，任何一位客服都會去處理
  expect(planWork("service", workContext(1, [{ ...guest, kind: "desk" }])).every((s) => s.guest)).toBe(true);
});
test("所有動作都算得出姿勢，用到的工具也都有", () => {
  const w = new PoseWriter();
  for (const [id, act] of Object.entries(ACTS)) for (let t = 0; t < 9; t += 0.37) {
    w.clear(); act(t, w);
    expect({ id, ok: w.q.every(Number.isFinite) }).toEqual({ id, ok: true });
    for (let i = 0; i < w.count; i += 1) expect(PROP_IDS).toContain(w.props[i]!.id);
  }
});
test("男女各三種走路方式，踩地的腳不會滑", () => {
  for (const [female, list] of [[false, MALE_GAITS], [true, FEMALE_GAITS]] as const) {
    expect(list.length).toBe(3);
    expect(new Set(Array.from({ length: 60 }, (_, i) => gaitOf(female, i + 1).name)).size).toBe(3);
  }
  // 整個腳掌貼地時，腳往後的速度＝身體前進的速度
  const [a] = footPath(0.15, 1.2, 0.07, 1), [b, y, tilt] = footPath(0.3, 1.2, 0.07, 1);
  expect(a - b).toBeCloseTo(1.2 * 0.15, 5); expect(y).toBeCloseTo(0.07, 5); expect(tilt).toBeCloseTo(0, 5);
  // 週期頭尾相接，不會跳一下
  expect(footPath(0.9999, 1.2, 0.07, 1)[0]).toBeCloseTo(footPath(0, 1.2, 0.07, 1)[0], 2);
});

test("沒有店員就不能往下走：結帳與接待都看實際在崗的人", () => {
  expect(checkoutCapacity(0, 0)).toBe(0); expect(checkoutCapacity(1, 0)).toBe(8); expect(checkoutCapacity(0, 2)).toBe(4); expect(checkoutCapacity(3, 1)).toBe(16);
  expect(helpLoss(20, 0)).toBeCloseTo(HELP_SHARE); expect(helpLoss(20, 9)).toBe(0); expect(helpLoss(0, 0)).toBe(0);
  expect(helpLoss(20, 1)).toBeGreaterThan(helpLoss(20, 2));
  const short = salesShort(20, 1); expect(short).toBeGreaterThan(0); expect(helpLoss(20, 1 + short)).toBeCloseTo(0, 1);
  expect(salesShort(5, 3)).toBe(0); expect(servicePace(70)).toBeCloseTo(1); expect(servicePace(95)).toBeGreaterThan(servicePace(60));
});

test("其他分店和所在店同一套標準：沒有銷售或收銀就接不住生意", () => {
  expect(servedShare(20, 9, 0, 0)).toBe(0); expect(servedShare(20, 9, 9, 0)).toBe(1); expect(servedShare(0, 0, 0, 0)).toBe(1);
  expect(servedShare(20, 0, 9, 0)).toBeCloseTo(1 - HELP_SHARE);
  expect(servedShare(20, 1, 1, 0)).toBeLessThan(servedShare(20, 2, 2, 0)); expect(servedShare(20, 2, 2, 0)).toBeLessThan(servedShare(20, 3, 4, 0));
  const small = { level: 1, ads: 0, expand: 0, satisfaction: 80, branchCount: 1, dailyIncome: 8000, lift: 1 };
  expect(branchArrivals(small)).toBeGreaterThan(8); expect(branchArrivals(small)).toBeLessThan(12);
  expect(branchArrivals({ ...small, level: 20, ads: 5, expand: 5, branchCount: 50 })).toBe(30);
});
test("每班職位分配：人越多接得越多，人夠時每個崗位都有人", () => {
  let last = 0;
  for (let n = 5; n <= 40; n += 1) {
    const mix = frontMix(n, 30, 0);
    expect(mix.sales + mix.cashier + mix.others).toBe(n); expect(mix.others).toBeGreaterThanOrEqual(Math.min(9, Math.max(4, Math.floor(n / 2))));
    expect(mix.share).toBeGreaterThanOrEqual(last - 1e-9); last = mix.share;
  }
  expect(last).toBeCloseTo(1, 1); expect(frontMix(40, 30, 3).cashier).toBeLessThan(frontMix(40, 30, 0).cashier);
});
test("改任：總人數不變、留下績效好的，排到剛好後不再變動", () => {
  const roster = makeBranchStaff("tokyo", 3, new Set(), 1).map((x, i) => ({ ...x, performance: 60 + i }));
  const mix = frontMix(10, 14, 0), target = roleTargets(4, mix);
  expect(Object.values(target.roster).reduce((a, n) => a + (n ?? 0), 0)).toBe(24);
  const first = planRoles(roster, 0, target.roster), changed = new Map(first.moves.map((m) => [m.id, m.role]));
  expect(first.moves.length).toBeGreaterThan(0); expect(new Set(first.moves.map((m) => m.id)).size).toBe(first.moves.length);
  const after = roster.map((x) => ({ ...x, role: changed.get(x.id) ?? x.role }));
  expect(planRoles(after, 0, target.roster).moves.length).toBe(0);
  expect(after.filter((x) => x.role === "sales").length).toBeGreaterThanOrEqual(target.roster.sales!);
  const hire = planRoles(roster.slice(0, 12), 12, target.roster); expect(hire.hireRoles.length).toBe(12);
});
