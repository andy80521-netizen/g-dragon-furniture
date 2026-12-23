// 核心玩法規則（純計算，不讀寫存檔）。
//
// 存檔原則：這裡的所有規則都由現有存檔欄位即時推算，不新增、不改名、
// 不換算任何存檔欄位。裝置端的小紀錄（當天時刻、每週挑戰）只放在
// localStorage，遺失時只影響當天時刻與個人挑戰紀錄，不影響正式進度。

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
/** 每分鐘可完成的結帳人數 */
export function checkoutCapacity(cashiersOnDuty: number, selfCheckoutLevel: number): number {
  return 5 + cashiersOnDuty * 3 + selfCheckoutLevel * 2;
}
/** 要結帳的人超過結帳能力時，成交機率依比例下降 */
export function checkoutFactor(arrivals: number, conversion: number, capacity: number): number {
  const demand = arrivals * conversion;
  return demand > capacity && demand > 0 ? capacity / demand : 1;
}

export type BottleneckId = "traffic" | "checkout" | "stock" | "staff";
export interface FlowInput {
  arrivals: number; conversion: number; capacity: number; stockRatio: number; coverage: number;
}
export function bottleneckLosses(input: FlowInput): { checkout: number; stock: number; staff: number } {
  return {
    checkout: 1 - checkoutFactor(input.arrivals, input.conversion, input.capacity),
    stock: clamp((1 - input.stockRatio) * 0.8, 0, 1),
    staff: clamp(((1 - input.coverage) * 0.22) / Math.max(0.1, input.conversion), 0, 1),
  };
}
export interface Bottleneck { id: BottleneckId; loss: number; label: string; detail: string }
export function findBottleneck(input: FlowInput): Bottleneck {
  const { checkout: checkoutLoss, stock: stockLoss, staff: staffLoss } = bottleneckLosses(input);
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const list: Bottleneck[] = [
    { id: "checkout", loss: checkoutLoss, label: "結帳排隊",
      detail: `想結帳的客人比結帳能力多，約 ${pct(checkoutLoss)} 的客人沒買就離開。` },
    { id: "stock", loss: stockLoss, label: "商品缺貨",
      detail: `有 ${pct(1 - input.stockRatio)} 的商品賣完了，客人找不到想買的東西。` },
    { id: "staff", loss: staffLoss, label: "人手不足",
      detail: `現場接待人手不夠，成交約少 ${pct(staffLoss)}。` },
  ];
  const worst = list.sort((a, b) => b.loss - a.loss)[0]!;
  if (worst.loss >= 0.03) return worst;
  return { id: "traffic", loss: 0, label: "客流",
    detail: "目前人手、庫存和結帳都跟得上，想賺更多就要吸引更多客人。" };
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
export const ONSITE_GROWTH = { here: 1.2, region: 0.6, others: 0.35 } as const;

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
/** 跨城市管理成本占分店營收的比例：前 3 間免費，之後逐間提高，最高 28% */
export function managementRate(ownedBranches: number): number {
  return Math.min(0.28, Math.max(0, ownedBranches - 3) * 0.008);
}
export function managementCostPerDay(ownedBranches: number, branchIncomePerDay: number): number {
  return Math.round(Math.max(0, branchIncomePerDay) * managementRate(ownedBranches));
}

// ---------------------------------------------------------------- 三星分店
export interface BranchStars { revenue: boolean; service: boolean; feature: boolean; total: number }
export function branchStars(input: {
  revenueProgress: number; avgPerformance: number; fullCoverage: boolean;
  renovation: number; hasCampaign: boolean;
}): BranchStars {
  const revenue = input.revenueProgress >= 1;
  const service = input.avgPerformance >= 78 && input.fullCoverage;
  const feature = input.renovation >= 3 && input.hasCampaign;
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
export type LockablePanel = "dashboard" | "hr" | "delivery" | "company" | "branches" | "hq" | "promo";
export interface ChapterInput {
  day: number; level: number; branchCount: number; usedAdvanced: boolean;
}
/** 回傳鎖定原因；null = 已開放。已有進度的存檔一律全部開放。 */
export function panelLock(panel: string, s: ChapterInput): string | null {
  if (s.day >= 8 || s.branchCount >= 3 || s.usedAdvanced) return null;
  switch (panel) {
    case "branches": case "delivery": case "hr": case "promo":
      return s.level >= 2 || s.branchCount >= 2 ? null : "升到 Lv.2 開放";
    case "dashboard": case "company": case "hq":
      return s.branchCount >= 2 ? null : "開第 2 間店開放";
    default: return null;
  }
}

// ---------------------------------------------------------------- 財務重整
export interface RescueOption { id: "rush" | "clearance" | "cut"; title: string; gain: number; cost: string }
export function rescueOptions(debt: number, stockValue: number): RescueOption[] {
  const d = Math.max(0, debt);
  return [
    { id: "rush", title: "接緊急大訂單", gain: Math.round(d * 0.6 + 30000), cost: "本店員工體力 −30、滿意度 −8" },
    { id: "clearance", title: "清倉換現金", gain: Math.round(stockValue), cost: "全部商品庫存減半，以成本七折賣出" },
    { id: "cut", title: "縮減總部開支", gain: Math.round(d * 0.4 + 20000), cost: "總部員工心情 −20、能力 −3" },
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
}
export const emptyToday = (): TodayStats =>
  ({ customers: 0, sales: 0, converted: 0, cash: 0, lost: 0, jobs: {}, solved: [] });

export interface DayStamp { day: number; totalSales: number; totalCustomers: number; pendingProfit: number }
const dayKey = (slot: string) => `gdragon-furniture-day-v1:${slot}`;
export function saveDayProgress(slot: string, stamp: DayStamp, clock: number, today: TodayStats): void {
  // 送出存檔前就先寫，並保留最近幾筆：離開頁面時存檔可能已送達、但
  // 來不及收到回覆，載入時再挑與存檔相符的那一筆。
  const raw = readLocal(dayKey(slot));
  writeLocal(dayKey(slot), [{ stamp, clock, today }, ...(Array.isArray(raw) ? raw : [])].slice(0, 5));
}
/** 只有與載入的存檔完全對得上才使用，避免套到別的進度 */
export function loadDayProgress(slot: string, stamp: DayStamp): { clock: number; today: TodayStats } | null {
  const list = readLocal(dayKey(slot));
  const raw = (Array.isArray(list) ? list as unknown[] : []).find((r) => isObj(r) && isObj(r.stamp) &&
    r.stamp.day === stamp.day && r.stamp.totalSales === stamp.totalSales &&
    r.stamp.totalCustomers === stamp.totalCustomers && r.stamp.pendingProfit === stamp.pendingProfit);
  if (!isObj(raw) || !isObj(raw.today)) return null;
  const clock = num(raw.clock, -1);
  if (clock < 9 * 60 || clock >= 21 * 60) return null;
  const t = raw.today;
  const jobs: Record<string, number> = {};
  if (isObj(t.jobs)) for (const [k, v] of Object.entries(t.jobs).slice(0, 30)) jobs[k] = Math.max(0, Math.trunc(num(v)));
  const ids: BottleneckId[] = ["traffic", "checkout", "stock", "staff"];
  return { clock, today: {
    customers: Math.max(0, Math.trunc(num(t.customers))), sales: Math.max(0, num(t.sales)),
    converted: Math.max(0, Math.trunc(num(t.converted))), cash: Math.max(0, num(t.cash)),
    lost: Math.max(0, Math.trunc(num(t.lost))), jobs,
    solved: Array.isArray(t.solved) ? ids.filter((id) => (t.solved as unknown[]).includes(id)) : [],
  } };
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
