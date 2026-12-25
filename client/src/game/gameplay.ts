// 核心玩法規則（純計算，不讀寫存檔）。
//
// 存檔原則：這裡的所有規則都由現有存檔欄位即時推算，不新增、不改名、
// 不換算任何存檔欄位。裝置端的小紀錄（當天時刻、每週挑戰）只放在
// localStorage，遺失時只影響當天時刻與個人挑戰紀錄，不影響正式進度。

import type { RoleId, StaffingMode } from "./data";

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// ---------------------------------------------------------------- 售價定位
// 精品要靠裝潢與公司聲譽支撐；條件不足時客人會變少。平價適合剛起步
// 的分店，但單筆毛利薄、吃庫存也吃結帳能力。
export const PRICE_LABELS = ["平價", "標準", "精品"] as const;
export const PRICE_TICKET = [0.9, 1, 1.22] as const;
export function brandQuality(renovation: number, reputation: number): number {
  return clamp((renovation / 5) * 0.6 + ((reputation - 40) / 60) * 0.4, 0, 1);
}
/** 目前所在分店：售價對進店客流的倍率 */
export function priceTraffic(price: number, quality: number): number {
  return price === 0 ? 1.32 - 0.12 * quality : price === 2 ? 0.55 + 0.25 * quality : 1;
}
/** 其他分店：售價對每日營收潛力的倍率 */
export function branchPriceFactor(price: number, quality: number): number {
  return 1.04 * (price === 0 ? 1.08 - 0.2 * quality : price === 2 ? 0.8 + 0.35 * quality : 1);
}
export function bestBranchPrice(quality: number): 0 | 1 | 2 {
  return ([0, 1, 2] as const).reduce((best, p) =>
    branchPriceFactor(p, quality) > branchPriceFactor(best, quality) + 1e-9 ? p : best, 1);
}

// ---------------------------------------------------------------- 在地宣傳
// 費用跟著分店規模走；宣傳帶來的客人要有人接待，每班 6 人的精簡店
// 幾乎接不住，每班 11 人才能完全發揮。
export const LOCAL_PROMO_LIFT = 0.28;
export function promoStaffFit(perShift: number): number {
  return clamp((perShift - 6) / 5, 0, 1);
}
export function promoLift(perShift: number): number {
  return 1 + LOCAL_PROMO_LIFT * promoStaffFit(perShift);
}
export function localPromoCost(potentialWithoutPromo: number): number {
  return Math.max(800, Math.round((potentialWithoutPromo * 0.1) / 100) * 100);
}

// ---------------------------------------------------------------- 團體招募
export const GROUP_HIRE_FEE = 1500;

// ---------------------------------------------------------------- 結帳能力
/** 每分鐘可完成的結帳人數。沒有收銀員也沒有自助結帳機時，沒人能結帳 */
export function checkoutCapacity(cashiersOnDuty: number, selfCheckoutLevel: number): number {
  return (cashiersOnDuty > 0 ? 5 : 0) + cashiersOnDuty * 3 + selfCheckoutLevel * 2;
}

// ---------------------------------------------------------------- 店員接待
/** 需要銷售員介紹才會決定買不買的客人比例；其餘自己逛 */
export const HELP_SHARE = 0.6;
/** 結完帳還要到客服櫃台辦事（退換貨、送貨）的客人比例 */
export const DESK_SHARE = 0.08;
/** 一位銷售員每分鐘大約能接待幾位（含走過去的時間，由實際運行量得） */
export const SALES_PER_MIN = 4;
/** 能力越好，服務越快：70 分為標準 */
export const servicePace = (skill: number): number => clamp(0.75 + skill / 280, 0.75, 1.15);
/** 等不到銷售員而離開的客人，占全部進店客人的比例 */
export function helpLoss(arrivals: number, salesPower: number): number {
  const need = arrivals * HELP_SHARE;
  return need > 0 ? HELP_SHARE * (1 - Math.min(1, (salesPower * SALES_PER_MIN) / need)) : 0;
}
/** 要接得住所有需要介紹的客人，還差幾位銷售員 */
export function salesShort(arrivals: number, salesPower: number): number {
  return Math.max(0, Math.ceil((arrivals * HELP_SHARE) / SALES_PER_MIN - salesPower - 0.05));
}
/** 要結帳的人超過結帳能力時，成交機率依比例下降 */
export function checkoutFactor(arrivals: number, conversion: number, capacity: number): number {
  const demand = arrivals * conversion;
  return demand > capacity && demand > 0 ? capacity / demand : 1;
}

/** 每分鐘最多進店人數：店面大小與店內 100 人上限決定 */
export const MAX_ARRIVALS = 30;

// ---------------------------------------------------------------- 其他分店：和所在店用同一套接待與結帳標準
/** 分店每分鐘進店人數，基礎部分和所在店相同；宣傳帶來更多客人，也就需要更多人手 */
export function branchArrivals(input: { level: number; ads: number; expand: number; satisfaction: number; branchCount: number; dailyIncome: number; lift: number }): number {
  const base = 5 + input.level * 0.8 + input.ads * 1.4 + input.expand + input.satisfaction / 28 + (input.branchCount - 1) * 0.9 + Math.min(2.2, input.dailyIncome / 16000);
  return Math.min(MAX_ARRIVALS, base * input.lift);
}
const BUY_RATE = 0.8; // 接待到的客人裡，想結帳的比例
/** 這一班接得住多少生意（0–1）：等不到銷售員、等不到結帳的都算流失 */
export function servedShare(arrivals: number, salesPower: number, cashiers: number, selfCheckout: number): number {
  const want = arrivals * BUY_RATE;
  if (want <= 0) return 1;
  return Math.min(want * (1 - helpLoss(arrivals, salesPower)), checkoutCapacity(cashiers, selfCheckout)) / want;
}
export interface FrontMix { sales: number; cashier: number; others: number; share: number }
const mixCache = new Map<string, FrontMix>();
/** 一班 perShift 人時，銷售與收銀各排幾位最好。其他崗位（餐廳、送貨、警衛等）也要有人 */
export function frontMix(perShift: number, arrivals: number, selfCheckout: number): FrontMix {
  const key = `${perShift}|${arrivals.toFixed(1)}|${selfCheckout}`, hit = mixCache.get(key);
  if (hit) return hit;
  let sales = 0, cashier = 0;
  const share = (s: number, c: number) => servedShare(arrivals, s, c, selfCheckout);
  const room = Math.max(1, perShift - Math.min(9, Math.max(4, Math.ceil(perShift / 2)))); // 其他九個崗位：人少時留一半，每班 18 人起全都有人
  while (sales + cashier < room && share(sales, cashier) < 0.999) {
    const now = share(sales, cashier), s = share(sales + 1, cashier), c = share(sales, cashier + 1);
    if (s > now && s >= c) sales += 1;
    else if (c > now) cashier += 1;
    // 單補一種沒有用時，兩種都缺：先補相對較少的那種
    else if (sales <= cashier) sales += 1; else cashier += 1;
  }
  const mix = { sales, cashier, others: Math.max(0, perShift - sales - cashier), share: share(sales, cashier) };
  if (mixCache.size > 4000) mixCache.clear();
  mixCache.set(key, mix);
  return mix;
}
const OTHER_POSTS: RoleId[] = ["manager", "service", "warehouse", "cleaning", "driver", "server", "chef", "security", "assembly"];
type RoleCount = Partial<Record<RoleId, number>>;
/** 每班與整份名冊（含備用）各職位要幾人 */
export function roleTargets(reserve: number, mix: FrontMix): { shift: RoleCount; roster: RoleCount } {
  const fill = (n: number): RoleCount => {
    const out: RoleCount = {};
    for (let i = 0; i < n; i += 1) { const r = OTHER_POSTS[i < OTHER_POSTS.length ? i : 1 + (i % (OTHER_POSTS.length - 1))]!; out[r] = (out[r] ?? 0) + 1; }
    return out;
  };
  const shift: RoleCount = { ...fill(mix.others), sales: mix.sales, cashier: mix.cashier };
  const spareSales = Math.min(Math.round(reserve * 0.3), mix.sales), spareCashier = Math.min(Math.round(reserve * 0.3), mix.cashier);
  const roster: RoleCount = {}, spare = fill(Math.max(0, reserve - spareSales - spareCashier));
  for (const r of ["sales", "cashier", ...OTHER_POSTS] as RoleId[])
    roster[r] = (shift[r] ?? 0) * 2 + (r === "sales" ? spareSales : r === "cashier" ? spareCashier : spare[r] ?? 0);
  return { shift, roster };
}
/** 名冊怎麼變成目標編制：新招的人補哪些職位、誰要改任。每個職位留績效最好的，多出來的才改任 */
export function planRoles(staff: { id: number; role: RoleId; performance?: number }[], hires: number, target: RoleCount): { moves: { id: number; role: RoleId }[]; hireRoles: RoleId[] } {
  const lacking: RoleId[] = [], surplus: { id: number; performance: number }[] = [];
  for (const r of ["sales", "cashier", ...OTHER_POSTS] as RoleId[]) {
    const have = staff.filter((x) => x.role === r).sort((a, b) => (b.performance ?? 70) - (a.performance ?? 70)), want = target[r] ?? 0;
    for (let i = have.length; i < want; i += 1) lacking.push(r);
    surplus.push(...have.slice(want).map((x) => ({ id: x.id, performance: x.performance ?? 70 })));
  }
  surplus.sort((a, b) => b.performance - a.performance);
  // 能改任的先改任（不花錢），剩下的缺額給新人
  const moves = lacking.slice(0, surplus.length).map((role, i) => ({ id: surplus[i]!.id, role }));
  const rest = lacking.slice(moves.length);
  return { moves, hireRoles: Array.from({ length: hires }, (_, i) => rest[i] ?? (i % 2 ? "cashier" : "sales")) };
}
export type BottleneckId = "traffic" | "checkout" | "stock" | "staff";
export interface FlowInput {
  arrivals: number; conversion: number; capacity: number;
  /** 庫存補滿時的成交率，用來算真正少賺多少 */
  conversionStocked: number;
  /** 值班銷售員的接待能力（一位標準能力＝1） */
  salesPower: number;
  /** 客人想買的東西裡，有貨的比例（依熱賣程度加權） */
  stockRatio: number;
}
export function bottleneckLosses(input: FlowInput): { checkout: number; stock: number; staff: number } {
  return {
    checkout: 1 - checkoutFactor(input.arrivals * (1 - helpLoss(input.arrivals, input.salesPower)), input.conversion, input.capacity),
    stock: input.stockRatio <= 0 ? 1 : clamp(1 - input.conversion / Math.max(0.1, input.conversionStocked), 0, 1),
    staff: helpLoss(input.arrivals, input.salesPower),
  };
}
export interface Bottleneck { id: BottleneckId; loss: number; label: string; detail: string }
export function findBottleneck(input: FlowInput): Bottleneck {
  const { checkout: checkoutLoss, stock: stockLoss, staff: staffLoss } = bottleneckLosses(input);
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const list: Bottleneck[] = [
    { id: "checkout", loss: checkoutLoss, label: "結帳排隊",
      detail: `想結帳的客人比結帳能力多，照目前人手，約 ${pct(checkoutLoss)} 會等不到結帳而離開。` },
    { id: "stock", loss: stockLoss, label: "商品缺貨",
      detail: `客人想買的東西有 ${pct(1 - input.stockRatio)} 賣完了，遇到缺貨的客人約六成會直接離開。` },
    { id: "staff", loss: staffLoss, label: "缺銷售員",
      detail: `每分鐘約 ${(input.arrivals * HELP_SHARE).toFixed(1)} 位客人需要介紹，目前的銷售員接不完，約 ${pct(staffLoss)} 的客人會等不到而離開。建議再加 ${salesShort(input.arrivals, input.salesPower)} 位銷售員。` },
  ];
  const worst = list.sort((a, b) => b.loss - a.loss)[0]!;
  if (worst.loss >= 0.03) return worst;
  if (input.arrivals >= MAX_ARRIVALS - 0.05) return { id: "traffic", loss: 0, label: "這間店客流已滿",
    detail: "進店人數已到這間店的上限，再打廣告也不會更多。想賺更多，可以提高每位客人的消費，或把力氣放到其他分店。" };
  return { id: "traffic", loss: 0, label: "客流",
    detail: "目前人手、庫存和結帳都跟得上，想賺更多就要吸引更多客人。" };
}

// ---------------------------------------------------------------- 缺貨與補貨
/** 想買的東西賣完時，直接離開的機率；其餘的人改買別的 */
export const SOLD_OUT_LEAVE = 0.6;
/** 缺貨對成交率的影響；stocked = 想買的東西有貨的比例 */
export function stockFactor(stocked: number): number {
  return stocked <= 0 ? 0 : 1 - SOLD_OUT_LEAVE * (1 - clamp(stocked, 0, 1));
}
/** 其他分店也賣共用庫存：全部有貨時營收不變，全部缺貨時剩六成（靠訂單與餐飲） */
export function branchStockFactor(stocked: number): number {
  return 0.6 + 0.4 * clamp(stocked, 0, 1);
}
/** 一間分店一天出貨幾件：每 A$30,000 營收一件，至少一件 */
export function branchDailyUnits(gross: number): number {
  return gross > 0 ? Math.max(1, Math.round(gross / 30000)) : 0;
}
/** 依熱賣程度從共用庫存扣貨，不會扣成負數；回傳實際出貨件數 */
export function drainStock(stock: Record<string, number>, products: { id: string; weight: number }[], units: number): number {
  const total = products.reduce((a, p) => a + p.weight, 0);
  if (units <= 0 || total <= 0) return 0;
  let carry = 0, shipped = 0;
  for (const p of products) {
    carry += (units * p.weight) / total;
    const want = Math.floor(carry + 1e-9);
    carry -= want;
    const out = Math.min(stock[p.id] ?? 0, want);
    if (out > 0) { stock[p.id] = (stock[p.id] ?? 0) - out; shipped += out; }
  }
  return shipped;
}
/** 工廠每晚補貨：幾項、每項幾件。只夠救急，主要庫存要自己補 */
export const NIGHT_RESTOCK = { items: 3, qty: 2 } as const;

// ---------------------------------------------------------------- 上櫃上市
export const LISTING = {
  otc: { raise: 200000, fee: 50000, level: 5, branches: 3, satisfaction: 68 },
  listed: { raise: 800000, fee: 150000, level: 10, branches: 6, satisfaction: 75 },
} as const;
/** 每次增發的股數，以及正面消息吸引認購的股數倍率 */
export const ISSUE_SHARES = 5000;
export const NEWS_SHARE_SCALE = 0.35;

/** 股價的合理水準：階段、分店數提高它，股數變多會稀釋 */
export function shareAnchor(stage: string, branchCount: number, shares: number): number {
  return (stage === "listed" ? 65 : 28) * (1 + 0.04 * Math.max(0, branchCount - 1))
    * Math.sqrt(100000 / Math.max(10000, shares));
}
/** 股價偏離合理水準越多，每天被拉回越多；拉力一定大過利多的總和 */
export function priceReversion(price: number, stage: string, branchCount: number, shares: number): number {
  return clamp(0.06 * Math.log(shareAnchor(stage, branchCount, shares) / Math.max(0.01, price)), -0.15, 0.01);
}
/** 增發後的股價倍率：新股稀釋，再加短期賣壓 3%；sharesAfter 含新股 */
export function issuePriceFactor(shares: number, sharesAfter: number): number {
  return 0.97 * (1 - shares / Math.max(shares * 2, sharesAfter));
}

// ---------------------------------------------------------------- 物流調度
// 量大貨款有折扣，但貨款一定要付；運費固定，商品越多越划算。
export type LogisticsMode = "road" | "air" | "container";
export const LOGISTICS_LABEL: Record<LogisticsMode, string> = { road: "陸運車隊", air: "空運貨機", container: "貨櫃海運" };
export const LOGISTICS_LOW_STOCK = 14;
const LOGISTICS = {
  road: { fee: 1000, qty: 4, price: 1 }, air: { fee: 5000, qty: 8, price: 0.92 }, container: { fee: 12000, qty: 12, price: 0.85 },
} as const;
export function logisticsPlan(mode: LogisticsMode, products: { id: string; cost: number }[], stock: Record<string, number>) {
  const rule = LOGISTICS[mode];
  const lines = products.filter((p) => (stock[p.id] ?? 0) < LOGISTICS_LOW_STOCK)
    .sort((a, b) => (stock[a.id] ?? 0) - (stock[b.id] ?? 0)).slice(0, 8).map((p) => ({ id: p.id, qty: rule.qty, cost: p.cost }));
  const goods = Math.round(lines.reduce((a, x) => a + x.qty * x.cost, 0) * rule.price);
  return { lines, units: lines.length * rule.qty, goods, fee: rule.fee, total: goods + rule.fee };
}

// ---------------------------------------------------------------- 公司規模
/** 媒體宣傳與裝潢費用：每多一間店 +6% */
export function companyCostScale(branchCount: number): number {
  return 1 + Math.max(0, branchCount - 1) * 0.06;
}
export function mediaCost(base: number, branchCount: number): number {
  return Math.round((base * companyCostScale(branchCount)) / 100) * 100;
}
export function renovationCost(level: number, branchCount: number): number {
  return Math.round((20000 * (level + 1) * companyCostScale(branchCount)) / 100) * 100;
}
/** 每日任務：獎勵每多一間店 +15%；客人數與營業額目標同步提高 */
export function questReward(base: number, branchCount: number): number {
  return Math.round((base * (1 + Math.max(0, branchCount - 1) * 0.15)) / 100) * 100;
}
export function questTarget(id: string, base: number, branchCount: number): number {
  const extra = Math.max(0, branchCount - 1);
  return id === "customers" ? Math.min(60, base + extra * 2)
    : id === "sales" ? Math.min(150000, base + extra * 5000) : base;
}

// ---------------------------------------------------------------- 補貨
/** 建議庫存：依商品熱賣程度備約三天份，冷門高價品只備少量 */
export function restockTarget(popularityShare: number, unitsPerDay: number): number {
  return clamp(Math.round(popularityShare * unitsPerDay * 3), 3, 120);
}

// ---------------------------------------------------------------- 現場成果
/** 同一天重複同一職位，效果遞減 */
export function repeatFactor(timesDoneToday: number): number {
  return [1, 0.6, 0.35, 0.2][timesDoneToday] ?? 0.1;
}
/** 職位任務獎金隨公司規模提高 */
export function jobRewardScale(branchCount: number): number {
  return 1 + Math.max(0, branchCount - 1) * 0.25;
}
/** 現場成果換成各店成長點：本店最多，同地區次之，其餘分店少量 */
export const ONSITE_GROWTH = { here: 1.5, region: 1, others: 0.8 } as const;

// ---------------------------------------------------------------- 擴張
export const GROWTH_FULL_POINTS = 12;
/** 前 12 點完整計算，之後效果遞減但不封頂 */
export function effectiveGrowth(points: number): number {
  const p = Math.max(0, Number.isFinite(points) ? points : 0);
  return p <= GROWTH_FULL_POINTS ? p
    : GROWTH_FULL_POINTS + 10 * Math.log(1 + (p - GROWTH_FULL_POINTS) / 10);
}
/** 開店費：已開的店越多，下一間越貴 */
export function openCostMultiplier(ownedBranches: number): number {
  return 2 + Math.max(0, ownedBranches - 1) * 1.3;
}
// ---------------------------------------------------------------- 三星分店
export interface BranchStars { revenue: boolean; service: boolean; feature: boolean; total: number }
/** 三星條件隨公司規模提高；revenue = 一致營收標準的倍數 */
export function starNeeds(branchCount: number): { revenue: number; performance: number; renovation: number } {
  const extra = Math.max(0, branchCount - 1);
  return { revenue: 1 + extra * 0.02, performance: Math.min(84, Math.round(78 + extra * 0.15)),
    renovation: branchCount >= 30 ? 5 : branchCount >= 15 ? 4 : 3 };
}
export function branchStars(input: {
  revenueProgress: number; avgPerformance: number; fullCoverage: boolean;
  renovation: number; hasCampaign: boolean; branchCount: number;
}): BranchStars {
  const need = starNeeds(input.branchCount);
  const revenue = input.revenueProgress >= need.revenue;
  const service = input.avgPerformance >= need.performance && input.fullCoverage;
  const feature = input.renovation >= need.renovation && input.hasCampaign;
  return { revenue, service, feature, total: Number(revenue) + Number(service) + Number(feature) };
}

// ---------------------------------------------------------------- 季節
export interface Season {
  id: "spring" | "summer" | "autumn" | "winter"; name: string; theme: string;
  zones: readonly string[]; tip: string;
}
export const SEASONS: readonly Season[] = [
  { id: "spring", name: "春季換新", theme: "臥室與收納", zones: ["bedroom", "office"], tip: "床具、衣櫃與收納特別好賣，先備足庫存。" },
  { id: "summer", name: "夏日居家", theme: "燈具、植物與浴室", zones: ["lighting", "bathroom"], tip: "燈具、植物與浴室用品熱賣。" },
  { id: "autumn", name: "開學換新", theme: "兒童與書房", zones: ["kids", "office"], tip: "兒童家具、書桌與辦公椅需求上升。" },
  { id: "winter", name: "暖冬團聚", theme: "客廳與餐廚", zones: ["living", "kitchen"], tip: "沙發、餐桌與廚具是主角。" },
];
export const SEASON_DAYS = 28;
export const FESTIVAL_TRAFFIC = 1.15;
export function seasonOf(day: number): { season: Season; dayInSeason: number; festival: boolean; daysToFestival: number } {
  const d = Math.max(0, Math.trunc(day) - 1);
  const dayInSeason = (d % SEASON_DAYS) + 1;
  return {
    season: SEASONS[Math.floor(d / SEASON_DAYS) % SEASONS.length]!,
    dayInSeason, festival: dayInSeason > 21, daysToFestival: Math.max(0, 22 - dayInSeason),
  };
}
export function seasonDemand(zone: string, day: number): number {
  return seasonOf(day).season.zones.includes(zone) ? 1.6 : 1;
}

// ---------------------------------------------------------------- 章節解鎖
export type LockablePanel = "dashboard" | "hr" | "company" | "branches" | "hq" | "promo";
export interface ChapterInput {
  day: number; level: number; branchCount: number; usedAdvanced: boolean;
}
/** 回傳鎖定原因；null = 已開放。已有進度的存檔一律全部開放。 */
export function panelLock(panel: string, s: ChapterInput): string | null {
  if (s.day >= 8 || s.branchCount >= 3 || s.usedAdvanced) return null;
  switch (panel) {
    case "branches": case "hr": case "promo":
      return s.level >= 2 || s.branchCount >= 2 ? null : "升到 Lv.2（或第 8 天）開放";
    case "dashboard": case "company": case "hq":
      return s.branchCount >= 2 ? null : "開第 2 間店（或第 8 天）開放";
    default: return null;
  }
}

// ---------------------------------------------------------------- 財務重整
export interface RescueOption { id: "rush" | "clearance" | "cut"; title: string; gain: number; cost: string }
/** 方案的代價集中寫在這裡，畫面說明與實際執行用同一份 */
export const RESCUE = {
  rush: { energy: 40, satisfaction: 12, traffic: 0.7 },
  clearance: { price: 0.5 },
  cut: { mood: 30, skill: 5 },
} as const;
export function rescueOptions(debt: number, stockCost: number): RescueOption[] {
  const d = Math.max(0, debt);
  return [
    { id: "rush", title: "接緊急大訂單", gain: Math.round(d * 0.5 + 10000),
      cost: `本店員工體力 −${RESCUE.rush.energy}、滿意度 −${RESCUE.rush.satisfaction}，今天客流 −30%` },
    { id: "clearance", title: "清倉換現金", gain: Math.round(stockCost * RESCUE.clearance.price), cost: "全部商品庫存減半，以成本五折賣出" },
    { id: "cut", title: "縮減總部開支", gain: Math.round(d * 0.3 + 10000),
      cost: `總部員工心情 −${RESCUE.cut.mood}、能力 −${RESCUE.cut.skill}` },
  ];
}

// ---------------------------------------------------------------- 裝置端紀錄
const readLocal = (key: string): unknown => {
  try { const raw = window.localStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch { return null; }
};
const writeLocal = (key: string, value: unknown): void => {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* 無法使用時略過 */ }
};
const num = (v: unknown, fallback = 0) => typeof v === "number" && Number.isFinite(v) ? v : fallback;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** 當天的統計；cash = 今天現場收入中，尚在「待結算營利」裡、打烊要入帳的金額 */
export interface TodayStats {
  customers: number; sales: number; converted: number; cash: number; lost: number;
  jobs: Record<string, number>; solved: BottleneckId[];
  promoCost: number; // 今天到目前為止累計的本店在地宣傳費
  stay: Record<string, number>; // 今天在各分店待了幾個遊戲分鐘
  soldOut: number; // 想買的東西賣完而離開的客人
  traffic: number; // 今天的客流倍率（趕緊急訂單時會變少）
  lostBy: { sales: number; checkout: number; service: number }; // 流失的客人在等誰
  worked: string[]; // 今天已上班、後來停職或改成備用的人（薪水照付）
}
export const emptyToday = (): TodayStats =>
  ({ customers: 0, sales: 0, converted: 0, cash: 0, lost: 0, jobs: {}, solved: [], promoCost: 0, stay: {}, soldOut: 0, traffic: 1, lostBy: { sales: 0, checkout: 0, service: 0 }, worked: [] });

export interface DayStamp { day: number; totalSales: number; totalCustomers: number; pendingProfit: number }
const dayKey = (slot: string) => `gdragon-furniture-day-v1:${slot}`;
const sameStamp = (a: unknown, b: DayStamp): boolean => isObj(a) && a.day === b.day &&
  a.totalSales === b.totalSales && a.totalCustomers === b.totalCustomers && a.pendingProfit === b.pendingProfit;
const dayEntries = (slot: string): Record<string, unknown>[] => {
  const raw = readLocal(dayKey(slot));
  return (Array.isArray(raw) ? raw as unknown[] : []).filter(isObj);
};
export function saveDayProgress(slot: string, stamp: DayStamp, clock: number, today: TodayStats): void {
  // 送出存檔前就先寫：離開頁面時存檔可能已送達、但來不及收到回覆，
  // 載入時再挑與存檔相符的那一筆。伺服器確認過的最後一筆永遠保留，
  // 斷網期間累積再多次失敗的存檔也不會把它擠掉。
  const old = dayEntries(slot);
  const confirmed = old.find((e) => e.ok === true);
  const recent = [{ stamp, clock, today }, ...old.filter((e) => e !== confirmed)].slice(0, 5);
  writeLocal(dayKey(slot), confirmed ? [...recent, confirmed] : recent);
}
export function confirmDayProgress(slot: string, stamp: DayStamp): void {
  writeLocal(dayKey(slot), dayEntries(slot).map((e) => ({ ...e, ok: sameStamp(e.stamp, stamp) }))
    .filter((e, i, all) => !e.ok || all.findIndex((x) => x.ok) === i));
}
/** 只有與載入的存檔完全對得上才使用，避免套到別的進度 */
export function loadDayProgress(slot: string, stamp: DayStamp): { clock: number; today: TodayStats } | null {
  const raw = dayEntries(slot).find((e) => sameStamp(e.stamp, stamp));
  if (!raw || !isObj(raw.today)) return null;
  const clock = num(raw.clock, -1);
  if (clock < 9 * 60 || clock >= 21 * 60) return null;
  const t = raw.today;
  const counts = (v: unknown): Record<string, number> => Object.fromEntries(
    (isObj(v) ? Object.entries(v) : []).slice(0, 60).map(([k, n]) => [k, Math.max(0, Math.trunc(num(n)))]));
  const jobs = counts(t.jobs);
  const ids: BottleneckId[] = ["traffic", "checkout", "stock", "staff"];
  return { clock, today: {
    customers: Math.max(0, Math.trunc(num(t.customers))), sales: Math.max(0, num(t.sales)),
    converted: Math.max(0, Math.trunc(num(t.converted))), cash: Math.max(0, num(t.cash)),
    lost: Math.max(0, Math.trunc(num(t.lost))), jobs,
    promoCost: Math.max(0, num(t.promoCost)), stay: counts(t.stay),
    soldOut: Math.max(0, Math.trunc(num(t.soldOut))), traffic: clamp(num(t.traffic, 1), 0.3, 1),
    lostBy: { sales: counts(t.lostBy).sales ?? 0, checkout: counts(t.lostBy).checkout ?? 0, service: counts(t.lostBy).service ?? 0 },
    worked: Array.isArray(t.worked) ? t.worked.filter((x): x is string => typeof x === "string").slice(0, 6000) : [],
    solved: Array.isArray(t.solved) ? ids.filter((id) => (t.solved as unknown[]).includes(id)) : [],
  } };
}

// 次數限制（同樣只存在裝置端）：避免靠重複按按鈕無限拿錢。
export type LimitKey = "issue" | "mystery" | "orders" | "meeting";
export const LIMITS: Record<LimitKey, { days: number; max: number }> = {
  issue: { days: 7, max: 1 }, mystery: { days: 1, max: 1 }, orders: { days: 1, max: 3 }, meeting: { days: 1, max: 5 },
};
const limitKey = (slot: string) => `gdragon-furniture-limits-v1:${slot}`;
const limitMemory = new Map<string, Record<string, { day: number; count: number }>>();
const limitState = (slot: string): Record<string, { day: number; count: number }> => {
  const kept = limitMemory.get(slot);
  if (kept) return kept;
  const raw = readLocal(limitKey(slot));
  const state: Record<string, { day: number; count: number }> = {};
  if (isObj(raw)) for (const k of Object.keys(LIMITS)) {
    const v = raw[k];
    if (isObj(v)) state[k] = { day: num(v.day), count: num(v.count) };
  }
  limitMemory.set(slot, state);
  return state;
};
/** 還可以用幾次 */
export function limitLeft(slot: string, key: LimitKey, day: number): number {
  const v = limitState(slot)[key];
  const { days, max } = LIMITS[key];
  return !v || v.day > day || day - v.day >= days ? max : Math.max(0, max - v.count);
}
export function useLimit(slot: string, key: LimitKey, day: number): boolean {
  if (limitLeft(slot, key, day) <= 0) return false;
  const state = limitState(slot), v = state[key];
  const fresh = !v || v.day > day || day - v.day >= LIMITS[key].days;
  state[key] = fresh ? { day, count: 1 } : { day: v.day, count: v.count + 1 };
  writeLocal(limitKey(slot), state);
  return true;
}
// 上次選的人事編排方式，只影響建議數字，存在這台裝置
export const STAFF_MODE_TEXT: Record<StaffingMode, { label: string; note: string }> = {
  lean: { label: "省人事", note: "值班人數與薪資都最低" },
  balanced: { label: "平衡", note: "多請的人要明顯賺回薪資才請" },
  max: { label: "最大淨利", note: "淨利最高，但人數與薪資也最多" },
};
const staffModeKey = (slot: string): string => `gdragon-furniture-staffmode-v1:${slot}`;
export function loadStaffMode(slot: string): StaffingMode {
  const v = readLocal(staffModeKey(slot));
  return v === "lean" || v === "max" ? v : "balanced";
}
export function saveStaffMode(slot: string, mode: StaffingMode): void {
  writeLocal(staffModeKey(slot), mode);
}
export function clearLimits(slot: string): void {
  limitMemory.set(slot, {});
  writeLocal(limitKey(slot), {});
  writeLocal(weekCashKey(slot), {});
}

// 本週已經每日入帳的現場營業額。週結算判斷盈虧時要加回；紀錄遺失就當
// 0，最多少算，絕不會把還在待結算裡的錢重複計算。
const weekCashKey = (slot: string) => `gdragon-furniture-weekcash-v1:${slot}`;
export const weekOf = (day: number): number => Math.floor((day - 1) / 7) + 1;
export function weekCash(slot: string, day: number): number {
  const r = readLocal(weekCashKey(slot));
  return isObj(r) && r.week === weekOf(day) && num(r.lastDay) <= day ? Math.max(0, num(r.amount)) : 0;
}
export function addWeekCash(slot: string, day: number, amount: number): void {
  const r = readLocal(weekCashKey(slot));
  if (isObj(r) && r.week === weekOf(day) && r.lastDay === day) return; // 同一天只記一次
  writeLocal(weekCashKey(slot), { week: weekOf(day), lastDay: day, amount: weekCash(slot, day) + amount });
}

// 每週挑戰：只跟自己比，只存在這台裝置，不進存檔、不給現金。
export type ChallengeKind = "revenue" | "customers" | "jobs";
export interface ChallengeState {
  week: number; kind: ChallengeKind; baseline: number; target: number; done: boolean;
  medals: number; best: Record<ChallengeKind, number>;
}
export interface ChallengeTotals { totalSales: number; totalCustomers: number; tasksDone: number }
const CHALLENGE_KINDS: readonly ChallengeKind[] = ["customers", "jobs", "revenue"];
const CHALLENGE_START: Record<ChallengeKind, number> = { customers: 350, jobs: 6, revenue: 900000 };
export const CHALLENGE_LABEL: Record<ChallengeKind, string> =
  { customers: "本週迎接客人", jobs: "本週完成職位任務", revenue: "本週現場營業額" };
const totalOf = (k: ChallengeKind, t: ChallengeTotals) =>
  k === "revenue" ? t.totalSales : k === "customers" ? t.totalCustomers : t.tasksDone;
export const challengeProgress = (c: ChallengeState, t: ChallengeTotals): number =>
  Math.max(0, totalOf(c.kind, t) - c.baseline);
/** 換週時結束上一週並開始新的一週；目標是自己最佳紀錄再多 5% */
export function rollChallenge(prev: ChallengeState | null, day: number, totals: ChallengeTotals): ChallengeState {
  const week = Math.floor((day - 1) / 7) + 1;
  const valid = prev && prev.week <= week && totalOf(prev.kind, totals) >= prev.baseline ? prev : null;
  const best = { customers: 0, jobs: 0, revenue: 0, ...(prev?.best ?? {}) };
  let medals = prev?.medals ?? 0;
  if (valid) {
    const p = challengeProgress(valid, totals);
    const done = valid.done || p >= valid.target;
    if (done && !valid.done) medals += 1;
    best[valid.kind] = Math.max(best[valid.kind], p);
    if (valid.week === week) return { ...valid, done, medals, best };
  }
  const kind = CHALLENGE_KINDS[(week - 1) % CHALLENGE_KINDS.length]!;
  const raw = Math.max(CHALLENGE_START[kind], best[kind] * 1.05);
  const step = kind === "revenue" ? 10000 : kind === "customers" ? 10 : 1;
  return { week, kind, baseline: totalOf(kind, totals), target: Math.ceil(raw / step) * step, done: false, medals, best };
}
const challengeKey = (slot: string) => `gdragon-furniture-challenge-v1:${slot}`;
export function loadChallenge(slot: string): ChallengeState | null {
  const r = readLocal(challengeKey(slot));
  if (!isObj(r) || !CHALLENGE_KINDS.includes(r.kind as ChallengeKind)) return null;
  const b = isObj(r.best) ? r.best : {};
  return { week: Math.trunc(num(r.week, 1)), kind: r.kind as ChallengeKind, baseline: num(r.baseline),
    target: Math.max(1, num(r.target, 1)), done: r.done === true, medals: Math.max(0, Math.trunc(num(r.medals))),
    best: { customers: num(b.customers), jobs: num(b.jobs), revenue: num(b.revenue) } };
}
export const saveChallenge = (slot: string, c: ChallengeState): void => writeLocal(challengeKey(slot), c);

// ---------- 店員外觀：跟著員工本人 ----------
const FEMALE_NAMES = new Set((
  "Emma Olivia Ava Sophia Lily Mia Charlotte Amelia Evelyn Harper Ella Grace Aria Scarlett Violet Luna Stella Sofia Chloe Zoe Ruby Nora Ivy Maya Lena Tara Wendy Priya Anya "
  + "Nina Rosa Tina Vera Xena Yara Beth Dana Faye Hana Jade Lara Bella Daisy Fiona Hannah Jasmine Paula Xenia Zara Bianca Delia Farah Helena Julia Livia Nadia Petra Selin Uma Wanda "
  + "Alma Celia Elin Greta Ines Katja Mira Olga Ruth Tilda").split(" "));
const MALE_NAMES = new Set((
  "Alex Ryan Ethan Lucas Noah James Kevin Benjamin Henry Jack Leo Owen Mason Logan Caleb Isaac Aaron Marco Adam Luke Max Sam Eli Hugo Felix Oscar Victor Yusuf Kenji Omar Paul Simon "
  + "Umar Will Zane Alan Carl Eric Glen Ivan Kyle Gavin Ian Marcus Quinn Walter Andre Cedric Emil Gustav Igor Kaspar Mateo Otto Ramon Tomas Viktor Xander Zoltan Boris Dario Fabio "
  + "Henrik Jonas Lars Nils Pavel Soren").split(" "));
export interface StaffAppearance { female: boolean; face: number; style: number; hair: number; skin: number; seed: number }
/** 由名字算出固定外觀，不必存檔。員工編號在讀檔時會重排，所以不能用編號；不在名單上的名字由算式決定男女 */
export function staffAppearance(name: string): StaffAppearance {
  let h = 2166136261;
  for (const c of name.trim()) h = Math.imul(h ^ c.codePointAt(0)!, 16777619) >>> 0;
  const roll = (n: number) => { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = (h ^ (h >>> 13)) >>> 0; return h % n; };
  const first = name.trim().split(/\s+/)[0] ?? "", coin = roll(2) === 1;
  const female = FEMALE_NAMES.has(first) || (!MALE_NAMES.has(first) && coin);
  return { female, face: roll(6), style: roll(6), hair: roll(6), skin: roll(4), seed: roll(1000) };
}
/** 總部每個部門只顯示一位代表：第 1、3、5、7 個部門優先男生，其餘優先女生；沒有合適的人就用原本那位 */
export function hqRepresentative<T extends { name: string }>(index: number, present: T[], fallback: T): T {
  return present.find((x) => staffAppearance(x.name).female === (index % 2 === 1)) ?? fallback;
}

/** 休息通知：誰在休息、共幾位、原崗位有沒有人 */
export function restNotice(names: string[], emptyPosts: string[]): string {
  const shown = names.slice(0, 4).join("、") + (names.length > 4 ? "…" : "");
  return `休息中 ${names.length} 位：${shown}｜${emptyPosts.length ? `無人崗位：${emptyPosts.join("、")}` : "原崗位都有人"}`;
}
