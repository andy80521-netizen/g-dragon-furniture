import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Armchair, Boxes, Building2, Coins, Expand, GraduationCap, HelpCircle, Map as MapIcon,
  ChevronDown, ChevronUp, Eye, Megaphone, Pause, Play, RotateCcw, RotateCw, Save, ScanBarcode, ShoppingBag,
  Sparkles, Trash2, Trophy, Users, Volume2, VolumeX, X, Briefcase, Heart,
  Shield, ChefHat, UtensilsCrossed, Siren, UserCheck, Tv, Globe, ShoppingCart, Newspaper, Factory,
  Sun, Cloud, CloudRain, Snowflake, CloudFog, ArrowLeft, Sunset, Moon, Menu, Bell, LineChart,
  Truck, Star, Music, Mic, BarChart3, Backpack, EyeOff, Hand,
} from "lucide-react";
import { api } from "./api";
import {
  BRANCHES, DELIVERY_BATCH_MAX, DELIVERY_BATCH_MIN, DELIVERY_FEE, DELIVERY_FREE_OVER, DELIVERY_TRIP_COST,
  deliveryBatchCost, deliverySeparateCost, HQ_DEPARTMENTS, HQ_OPS_COST_PER_PERSON_DAY,
  HQ_STAFF_COUNT, HQ_STAFF_PER_DEPT, hqDeptOpsCostPerDay, hqDeptOutputPerDay,
  hqDeptPayrollPerDay, hqShiftForSlot, shiftOnDuty,
  BREAK_DUE_ENERGY, BREAK_DUE_WORKED_MINUTES,
  ENERGY_DRAIN_PER_MINUTE, HALF_DAY_ENERGY_LOSS_CAP, REST_MAX_MINUTES,
  REST_MIN_MINUTES, REST_RECOVERY_PER_MINUTE, REST_ROOM_CAPACITY,
  REST_TARGET_ENERGY, halfDayKeyOf, halfDayLabelOf, staffPostKey,
  FACTORY_STAFF_COUNT, INITIAL_PRODUCTS, INTERACTABLES, STAFF_SAVE_SAFETY_LIMIT,
  ROLES, ROLE_TASKS, ROLE_ZONE, STAFF_PER_BRANCH, UPGRADES, WEATHER_LABEL, ZONES, BRANCH_REVENUE_STANDARD_DAY,
  ATTENDANCE_LOW, ATTENDANCE_SEVERE, attendanceBaseline, attendanceFireSuggested, attendanceSeedCounts, staffAttendance,
  balancedBranchDailyIncome, branchCoverageFactor, branchCoverageGaps, branchGrowthPotential, branchRegionalWage, staffDailyWageCost, staffLeaveReason, branchSkin, branchStandardProgress, candidateFit, celebritiesFor, defaultPrState, fmt, initialStaff, makeBranchStaff, makeBranchStaffBatch, makeCandidates, planBranchStaffing, type StaffingMode, staffTotalForBranches,
  PR_POSITIVE_COOLDOWN_DAYS, PR_RESPONSES, PR_TOPICS,
  type BenefitId, type Branch, type Candidate, type Celebrity, type CompanyState, type DeliveryChannel,
  type DeliveryOrder, type Endorsement, type RoleId, type RoleTaskDef,
  type PrResponseId, type PrState, type PrTopicId,
  type Shift, type Staff, type StaffRequest, type WeatherKind, type WeeklyLedger, type ZoneId
} from "./game/data";
import { createScene, type PerfStats, type SceneApi, type StaffMode } from "./game/scene";
import { WorkstationExperience, type WorkstationResult, type WorkstationRole } from "./game/workstation";
import {
  BENEFIT_MAX_LEVEL, CompanyPanel, ExpandableText, HrPanel, PrPanel, TOP_PERFORMER_BONUS, benefitWeeklyCost, staffPerformance,
  type DisciplineKind,
} from "./game/management";
import { CITY_EVENTS, cityEventsFor, type CityEventDef } from "./game/cityEvents";
import {
  DashboardPanel, type BranchMetric, type DashboardData, type DeclineReason,
  type StrategyOption, type Suggestion, type WeeklyStaffingLine,
} from "./game/dashboard";
import {
  CHALLENGE_LABEL, LIMITS, addWeekCash, confirmDayProgress, weekCash, MAX_ARRIVALS, clearLimits, restockTarget, useLimit as takeLimit, FESTIVAL_TRAFFIC, GROUP_HIRE_FEE, ONSITE_GROWTH, PRICE_LABELS, PRICE_TICKET,
  bottleneckLosses, bestBranchPrice, branchPriceFactor, branchStars, brandQuality, challengeProgress,
  checkoutCapacity, checkoutFactor, HELP_SHARE, helpLoss, salesShort, servicePace, branchArrivals, frontMix, planRoles, roleTargets, servedShare, effectiveGrowth, emptyToday, findBottleneck, jobRewardScale, ISSUE_SHARES, LISTING, mediaCost, NEWS_SHARE_SCALE,
  NIGHT_RESTOCK, branchDailyUnits, branchStockFactor, drainStock, loadStaffMode, saveStaffMode, STAFF_MODE_TEXT, LOGISTICS_LABEL, LOGISTICS_LOW_STOCK, logisticsPlan, issuePriceFactor, priceReversion, type LogisticsMode, questReward, questTarget, renovationCost, RESCUE, starNeeds, stockFactor,
  loadChallenge, loadDayProgress, localPromoCost,
  openCostMultiplier, panelLock, priceTraffic, promoLift, promoStaffFit, repeatFactor, rescueOptions,
  hqRepresentative, restNotice, rollChallenge, saveChallenge, saveDayProgress, seasonDemand, seasonOf,
  type BottleneckId, type BranchStars, type ChallengeState, type DayStamp, type RescueOption, type TodayStats,
} from "./game/gameplay";
import {
  LATE_DEDUCT, LEAVE_PENDING_MAX, canGrantLeave, hasWorkedToday, wageFloor, workedKey, endLeaveIfDue, offKind, OFF_LABEL, offSummary, setPost, startLeave, suspendToday, trimPlan,
} from "./game/staffLeave";
import { SAVE_HARD_LIMIT, SAVE_SOFT_LIMIT, STAFF_WARN_COUNT, slimStaff } from "./game/saveFormat";
import {
  gameAudio, audioProfileOf, loadAudioSettings, type AudioSettings,
} from "./game/audio";

/** 主畫面按鈕共用的黑底金邊圓形 */
const HUD_ROUND = "flex items-center justify-center rounded-full border-2 border-[#c9a05a] bg-[#100f12]/85 text-[#f4e3bf] shadow-lg";
type Panel = "menu" | "notices" | "overview" | "dashboard" | "products" | "staff" | "hr" | "company" | "upgrades" | "branches" | "roles" | "promo" | "cart" | "delivery" | "hq" | null;

// Sunny 與 Hu 各自獨立的存檔格，分開測試、互不覆蓋。開始畫面選好存檔格
// 之後，之後所有自動／手動存檔都只寫進選定的那一格。
type SaveSlot = "sunny" | "hu";
/** 客人要靠這些職位處理才能往下走 */
const FRONT_POSTS = new Set<RoleId>(["sales", "cashier", "service", "server", "chef"]);
const SAVE_SLOTS: SaveSlot[] = ["sunny", "hu"];
const SLOT_LABEL: Record<SaveSlot, string> = { sunny: "Sunny", hu: "Hu" };

interface BranchSetting { price: number; staff: number; promo: boolean; renovation: number }
// Per-branch media campaign （電視／網路／廣告牌）: the promo page multi-selects
// branches and applies a campaign to every selected branch at once.
interface PromoCampaign { tvUntilDay: number; internetUntilDay: number; billboardUntilDay: number }
const emptyPromoCampaign = (): PromoCampaign =>
  ({ tvUntilDay: 0, internetUntilDay: 0, billboardUntilDay: 0 });
interface CustomDesign {
  id: string; title: string; category: string; color: string; size: string;
  budget: number; desc: string; status: "審核中" | "製作中" | "已完成"; day: number; price: number;
}
interface MysteryReport {
  day: number; score: number; headline: string;
  cats: { label: string; stars: number; comment: string }[];
  effect: string;
}
// 總部營運部數據規劃師每日打烊產出的營運報告：記錄當日客流、
// 營收、成交率與客流減少原因（因子歸因），並給增加營收的指引。
// 保留最近 7 天，在「營運儀表板」查看。
interface DailyOpsReport {
  day: number;
  analystName: string; // 營運部數據規劃師
  city: string; // 當日所在分店
  footfall: number; // 打烊時客流指數（人/分鐘）
  prevFootfall: number; // 前一份報告的客流指數（0 = 無前日紀錄）
  customers: number;
  sales: number;
  conversionRate: number; // 成交率 0-1
  headline: string;
  declineReasons: { label: string; effectPct: number; note: string }[];
  findings: string[];
  guidance: string[];
}
// 總部營運部數據規劃師每週結算產出的人事編制報告：依各分店當地
// 盈利分析需求員工（精簡／擴編／維持）、推估每週薪資增減與淨利
// 變化，保留最近 4 週，在「營運儀表板」點選查看並一鍵重新編排。
interface WeeklyStaffingReport {
  week: number;
  day: number; // 產出日（每週結算日）
  plannerName: string; // 營運部數據規劃師
  headline: string;
  branchCount: number;
  leanCount: number;
  expandCount: number;
  keepCount: number;
  currentOnDuty: number;
  recommendedOnDuty: number;
  currentWagesWeek: number;
  projectedWagesWeek: number;
  weeklyWageSaving: number; // 正數 = 每週省薪資
  weeklyNetDelta: number; // 正數 = 每週淨利增加
  lines: WeeklyStaffingLine[];
}
// 人事考勤控管每週定期分析（結算日產出）：低考勤人數、週薪成本與
// 建議解除職務名單，保留最近 4 週，在「員工集中管理」考勤控管查看，
// 可多選一鍵解除職務並開除，嚴格控管不必要的人事支出。
interface AttendanceReport {
  week: number;
  day: number;
  avgScore: number;
  lowCount: number;
  severeCount: number;
  lowWageWeek: number;
  suggestedCount: number;
  headline: string;
}
interface BranchGrowthMeta {
  day: number; // 行動成長點的每日上限計算日
  total: number; // 當日已由玩家行動取得的成長點
  planner: boolean; // 當日是否已因聽規劃師建議編排取得成長
  promo: boolean; // 當日是否已因開啟在地宣傳取得成長
}
interface GameState {
  staffVersion: number; // 11 = branch staffing unlimited (opening 26/branch, planner adjusts by local profit) + factory (10) + HQ hybrid 8 depts x 6 (48, 9-18, service 9-21, incl. PR/news dept)
  branchId: string; // branch the player is currently visiting
  branchSettings: Record<string, BranchSetting>;
  // Legacy global campaign, kept as a mirror of the visited branch's
  // campaign so older saves/tools still read a sane value.
  promo: PromoCampaign;
  branchPromos: Record<string, PromoCampaign>; // branchId -> media campaign
  hasCart: boolean;
  cart: string[]; // product ids in the shopping cart
  mysteryReports: MysteryReport[];
  mediaScore: number; // latest mystery-shopper media score (0 = none yet)
  mysteryBuffUntilDay: number;
  mysteryBuffMult: number;
  ratings: Record<string, number>; // productId -> 1-5 stars from experience ratings
  wallet: number; // customer-mode wallet
  bag: string[]; // customer-mode purchases
  money: number;
  day: number;
  level: number;
  xp: number;
  satisfaction: number;
  totalCustomers: number;
  totalSales: number;
  tasksDone: number;
  upgrades: Record<string, number>;
  branches: string[];
  stock: Record<string, number>;
  staff: Staff[];
  customDesigns: CustomDesign[];
  factoryDemoClaimed: string[]; // "day-session" keys for the periodic manufacturing demo
  quests: QuestState;
  benefits: Record<string, number>; // BenefitId -> level 0-5
  requests: StaffRequest[]; // staff-initiated meetings (pay / leave / transfer…)
  company: CompanyState; // private -> OTC -> listed
  weekly: WeeklyLedger; // profit & payroll settle weekly (AUD)
  deliveryOrders: DeliveryOrder[]; // 網上購物／現場購物送貨到付訂單
  endorsements: Record<string, Endorsement[]>; // branchId -> 明星代言合約（可多選，多位同時代言）
  nextBigEventDay: number; // 隨機大事件二週發生一次的下次日期
  bigEventCount: number;
  deliveryStats: { completed: number; codCollected: number; transportSaved: number; batchRuns: number };
  hqLastActionDay: Record<string, number>; // deptId -> last enterprise-management action day
  factoryQuality: { score: number; defectRate: number; day: number } | null; // last 巡視勘查品質 report
  logisticsRuns: { road: number; air: number; container: number }; // CIS fleet dispatch counts
  dailyReports: DailyOpsReport[]; // 營運部數據規劃師每日營運報告（最近 7 天）
  weeklyReports: WeeklyStaffingReport[]; // 數據規劃師每週人事編制報告（最近 4 週）
  attendanceReports: AttendanceReport[]; // 考勤控管每週定期分析（最近 4 週）
  branchGrowth: Record<string, number>; // branchId -> 成長點（無上限，努力累積，推高營收潛力）
  branchGrowthMeta: Record<string, BranchGrowthMeta>; // 行動成長每日上限／防重複刷取
  pr: PrState; // 總部公關新聞部：聲譽／投資人熱度／正面發布／負面危機
}
interface QuestState {
  day: number;
  baseTasks: number; // tasksDone at day start
  counts: { experience: number; rating: number; dialogue: number; interview: number; incident: number; meal: number; cart: number; mystery: number; delivery: number };
  claimed: string[];
}
function freshQuests(day: number, baseTasks: number): QuestState {
  return { day, baseTasks, counts: { experience: 0, rating: 0, dialogue: 0, interview: 0, incident: 0, meal: 0, cart: 0, mystery: 0, delivery: 0 }, claimed: [] };
}
interface QuestDef { id: string; title: string; desc: string; target: number; reward: number; xp: number }
const BASE_QUESTS: QuestDef[] = [
  { id: "customers", title: "迎接客人", desc: "今日迎接 12 位客人進店", target: 12, reward: 2400, xp: 10 },
  { id: "sales", title: "今日業績", desc: "今日營業額達到 A$25,000", target: 25000, reward: 4500, xp: 16 },
  { id: "roletasks", title: "職位任務達人", desc: "完成 3 次職位任務", target: 3, reward: 3000, xp: 14 },
  { id: "experience", title: "商品體驗家", desc: "體驗 3 件商品（試坐/試躺/試用）", target: 3, reward: 2100, xp: 10 },
  { id: "rating", title: "評分回饋", desc: "給 2 件商品星級評分", target: 2, reward: 1800, xp: 8 },
  { id: "dialogue", title: "親切接待", desc: "與 2 位客人對話回覆", target: 2, reward: 1800, xp: 8 },
  { id: "meal", title: "餐廳美食", desc: "在餐廳排隊櫃檯或開車得來速完成 1 次點餐取餐", target: 1, reward: 2100, xp: 10 },
  { id: "delivery", title: "送貨到府", desc: "完成 1 張送貨訂單（網上購物或現場購物送貨到付）", target: 1, reward: 3300, xp: 14 },
  { id: "interview", title: "招募新血", desc: "面試並錄取 1 位新員工", target: 1, reward: 3000, xp: 14 },
  { id: "cart", title: "推車購物", desc: "推推車取商品並到收銀區結帳 1 次", target: 1, reward: 2700, xp: 12 },
  { id: "mystery", title: "神秘顧客好評", desc: "神秘顧客評鑑達到 4 星以上", target: 1, reward: 4500, xp: 18 },
];
/** 今天的任務：公司越大，獎勵越高，迎客與業績目標也越高 */
const questsFor = (branchCount: number): QuestDef[] => BASE_QUESTS.map((q) => {
  const target = questTarget(q.id, q.target, branchCount);
  return { ...q, target, reward: questReward(q.reward, branchCount),
    desc: q.id === "customers" ? `今日迎接 ${target} 位客人進店`
      : q.id === "sales" ? `今日營業額達到 ${fmt(target)}` : q.desc };
});

function defaultGame(): GameState {
  return {
    staffVersion: 11, ratings: {}, wallet: 20000, bag: [], customDesigns: [], factoryDemoClaimed: [],
    branchId: "taipei", branchSettings: {},
    promo: emptyPromoCampaign(), branchPromos: {},
    hasCart: false, cart: [], mysteryReports: [], mediaScore: 0,
    mysteryBuffUntilDay: 0, mysteryBuffMult: 1,
    money: 30000, day: 1, level: 1, xp: 0, satisfaction: 72,
    totalCustomers: 0, totalSales: 0, tasksDone: 0,
    upgrades: {}, branches: ["taipei"],
    stock: Object.fromEntries(INITIAL_PRODUCTS.map((p) => [p.id, p.stock])),
    staff: initialStaff(),
    quests: freshQuests(1, 0),
    benefits: {},
    requests: [],
    company: {
      stage: "private", sharePrice: 12, sharesOutstanding: 100000,
      employeeSharePool: 10000, ipoDay: 0, priceHistory: [12], totalRaised: 0,
    },
    weekly: {
      weekStartDay: 1, pendingProfit: 0, pendingPayroll: 0, pendingOps: 0, weekRevenue: 0,
      lastSettledDay: 0, lastProfit: 0, lastPayroll: 0, lastOps: 0,
      settledWeeks: 0, totalSettledRevenue: 0, totalSettledProfit: 0,
      totalSettledPayroll: 0, totalSettledOps: 0,
    },
    deliveryOrders: [],
    endorsements: {},
    nextBigEventDay: 15, // 隨機大事件二週發生一次
    bigEventCount: 0,
    deliveryStats: { completed: 0, codCollected: 0, transportSaved: 0, batchRuns: 0 },
    hqLastActionDay: {},
    factoryQuality: null,
    logisticsRuns: { road: 0, air: 0, container: 0 },
    dailyReports: [],
    weeklyReports: [],
    attendanceReports: [],
    branchGrowth: {},
    branchGrowthMeta: {},
    pr: defaultPrState(1),
  };
}


// ---------- Save-state sanitisation (crash / corruption guard) ----------
// A damaged or very old save must never crash render/tick/scene sync, and
// must never be silently replaced by a fresh default game. Every field is
// rebuilt from validated primitives; unknown keys are dropped.
type UnknownRecord = Record<string, unknown>;
const isRecord = (value: unknown): value is UnknownRecord =>
  !!value && typeof value === "object" && !Array.isArray(value);
const clampNumber = (value: unknown, fallback: number, min: number, max: number, integer = false) => {
  const n = typeof value === "number" && Number.isFinite(value) ? value : fallback;
  const clamped = Math.min(max, Math.max(min, n));
  return integer ? Math.trunc(clamped) : clamped;
};
const cleanString = (value: unknown, fallback: string, maxLength: number) =>
  typeof value === "string" && value.trim() ? value.trim().slice(0, maxLength) : fallback;
const cleanOptionalString = (value: unknown, maxLength: number) =>
  typeof value === "string" && value.trim() ? value.trim().slice(0, maxLength) : undefined;
const VALID_BRANCH_IDS = new Set(BRANCHES.map((b) => b.id));
const VALID_PRODUCT_IDS = new Set(INITIAL_PRODUCTS.map((p) => p.id));
const VALID_ROLE_IDS = new Set<RoleId>(ROLES.map((r) => r.id).filter((id) => id !== "boss"));
const VALID_ZONE_IDS = new Set<ZoneId>(ZONES.map((z) => z.id));
const VALID_SHIFTS = new Set<Shift>(["morning", "evening", "off", "office", "serviceLate"]);
const HQ_DEPT_NAMES = new Set(HQ_DEPARTMENTS.map((d) => d.name));
const FACTORY_ROLE_IDS = new Set<RoleId>(["designer", "developer", "production", "manufacturing", "tester"]);
const BENEFIT_IDS = ["travel", "transfer", "training", "shares", "bonus", "promotion"] as const;
const QUEST_COUNT_KEYS = ["experience", "rating", "dialogue", "interview", "incident", "meal", "cart", "mystery", "delivery"] as const;

function cleanNumberRecord(
  value: unknown,
  allowed: Map<string, number> | Set<string>,
  fallback: Record<string, number>,
  min: number,
  max: number,
): Record<string, number> {
  const out: Record<string, number> = { ...fallback };
  if (!isRecord(value)) return out;
  for (const [key, raw] of Object.entries(value)) {
    const cap = allowed instanceof Map ? allowed.get(key) : allowed.has(key) ? max : undefined;
    if (cap === undefined) continue;
    out[key] = clampNumber(raw, fallback[key] ?? min, min, Math.min(max, cap), true);
  }
  return out;
}

function sanitizeStaffCandidate(raw: unknown): Staff | null {
  if (!isRecord(raw)) return null;
  const name = cleanString(raw.name, "", 60);
  if (!name) return null;
  const role = typeof raw.role === "string" && VALID_ROLE_IDS.has(raw.role as RoleId)
    ? raw.role as RoleId : "sales";
  const rawDept = typeof raw.dept === "string" && HQ_DEPT_NAMES.has(raw.dept) ? raw.dept : undefined;
  let branchId = typeof raw.branchId === "string" ? raw.branchId : "";
  if (branchId !== "taipei-factory" && branchId !== "taipei-hq" && !VALID_BRANCH_IDS.has(branchId)) {
    branchId = rawDept ? "taipei-hq" : FACTORY_ROLE_IDS.has(role) ? "taipei-factory" : "taipei";
  }
  const dept = branchId === "taipei-hq"
    ? rawDept ?? HQ_DEPARTMENTS.find((d) => d.role === role)?.name ?? HQ_DEPARTMENTS[0]?.name
    : undefined;
  const zone = branchId === "taipei-hq" ? "hq" as ZoneId
    : branchId === "taipei-factory" ? "factory" as ZoneId
    : typeof raw.zone === "string" && VALID_ZONE_IDS.has(raw.zone as ZoneId)
      ? raw.zone as ZoneId : ROLE_ZONE[role];
  return {
    id: clampNumber(raw.id, -1, -1, 1000000, true),
    branchId,
    dept,
    name,
    role,
    zone,
    shift: (() => {
      const rawShift = typeof raw.shift === "string" && VALID_SHIFTS.has(raw.shift as Shift)
        ? raw.shift as Shift : "morning";
      // 總部無晚班：舊存檔的早／晚班先收斂，實際時段由 sanitizeRoster
      // 依混搭制度（9-18／客服 9-21 輪班）重新排定；分店不吃總部班別。
      if (branchId === "taipei-hq")
        return rawShift === "off" ? "off" : rawShift === "serviceLate" ? "serviceLate" : "office";
      return rawShift === "office" || rawShift === "serviceLate" ? "morning" : rawShift;
    })(),
    energy: clampNumber(raw.energy, 85, 0, 100),
    mood: clampNumber(raw.mood, 80, 0, 100),
    skill: clampNumber(raw.skill, 70, 0, 100),
    wage: clampNumber(raw.wage, 450, 0, 100000),
    trait: cleanOptionalString(raw.trait, 300),
    background: cleanOptionalString(raw.background, 800),
    rank: clampNumber(raw.rank, 1, 1, 5, true),
    trainingLv: clampNumber(raw.trainingLv, 0, 0, 20, true),
    performance: clampNumber(raw.performance, 70, 0, 100),
    bonusTotal: clampNumber(raw.bonusTotal, 0, 0, 1000000000),
    shares: clampNumber(raw.shares, 0, 0, 100000000, true),
    leaveBalance: clampNumber(raw.leaveBalance, 2, 0, 365),
    trips: clampNumber(raw.trips, 0, 0, 10000, true),
    lastRaiseDay: clampNumber(raw.lastRaiseDay, 0, 0, 100000, true),
    warnings: clampNumber(raw.warnings, 0, 0, 1000, true),
    lastDisciplineDay: clampNumber(raw.lastDisciplineDay, 0, 0, 100000, true),
    // 考勤控管：舊存檔無欄位時依姓名／績效／警告決定性種子分數與次數
    ...(() => {
      const score = clampNumber(raw.attendanceScore,
        attendanceBaseline({
          id: clampNumber(raw.id, 0, 0, 1000000, true), name,
          performance: clampNumber(raw.performance, 70, 0, 100),
          mood: clampNumber(raw.mood, 80, 0, 100),
          warnings: clampNumber(raw.warnings, 0, 0, 1000, true),
        }), 0, 100, true);
      const seed = attendanceSeedCounts(score, clampNumber(raw.id, 0, 0, 1000000, true));
      return {
        attendanceScore: score,
        lateCount: clampNumber(raw.lateCount, seed.lateCount, 0, 100000, true),
        absentCount: clampNumber(raw.absentCount, seed.absentCount, 0, 100000, true),
        earlyLeaveCount: clampNumber(raw.earlyLeaveCount, seed.earlyLeaveCount, 0, 100000, true),
        lastAttendanceDay: clampNumber(raw.lastAttendanceDay, 0, 0, 100000, true),
      };
    })(),
    restUntilDay: clampNumber(raw.restUntilDay, 0, 0, 100000, true),
    leaveScheduledDay: clampNumber(raw.leaveScheduledDay, 0, 0, 100000, true),
    leavePendingDays: clampNumber(raw.leavePendingDays, 0, 0, 365, true),
    leaveReturnShift: typeof raw.leaveReturnShift === "string" && VALID_SHIFTS.has(raw.leaveReturnShift as Shift)
      ? raw.leaveReturnShift as Shift : undefined,
    halfDayKey: typeof raw.halfDayKey === "string" && /^\d+:(am|pm)$/.test(raw.halfDayKey)
      ? raw.halfDayKey : undefined,
    halfDayEnergyLoss: clampNumber(raw.halfDayEnergyLoss, 0, 0, HALF_DAY_ENERGY_LOSS_CAP),
    workedSinceBreak: clampNumber(raw.workedSinceBreak, 0, 0, 720, true),
  };
}

function sanitizeRoster(rawStaff: unknown, branches: string[], legacyHqRotation = false, currentRoster = false): {
  staff: Staff[];
  oldIdToNewId: Map<number, number>;
} {
  const oldStaff = (Array.isArray(rawStaff) ? rawStaff.slice(0, STAFF_SAVE_SAFETY_LIMIT) : [])
    .map(sanitizeStaffCandidate)
    .filter((s): s is Staff => !!s);
  const oldIdCounts = new Map<number, number>();
  for (const s of oldStaff) {
    if (s.id >= 0) oldIdCounts.set(s.id, (oldIdCounts.get(s.id) ?? 0) + 1);
  }
  const matched = new Set<Staff>();
  const oldPairs: { old: Staff; row: Staff }[] = [];
  // 現行版本的存檔記著每間分店、總部與工廠實際有誰：照實載入，被開除或離職的人
  // 不會免費補回來。沒有名冊的舊存檔／復原存檔仍補開幕編制。
  const keepAsSaved = currentRoster && oldStaff.length > 0;
  // 總部混搭制遷移：每部門只留 6 人。舊存檔（每部門 10 人）依職級／
  // 績效保留最強的 6 位進新編制，其餘離開名冊；保留者依新制度排班
  // （非客服全員 9-18，客服 3 人 9-18＋3 人 12-21，休假者維持休假）。
  const hqKeptByDept = new Map<string, Staff[]>();
  for (const dept of HQ_DEPARTMENTS) {
    const members = oldStaff
      .filter((o) => o.branchId === "taipei-hq" && o.dept === dept.name)
      .sort((a, b) => (b.rank ?? 1) - (a.rank ?? 1)
        || (b.performance ?? 70) - (a.performance ?? 70)
        || (b.skill ?? 70) - (a.skill ?? 70))
      .slice(0, HQ_STAFF_PER_DEPT);
    hqKeptByDept.set(dept.name, members);
    for (const m of members) matched.add(m);
  }
  const hqSlotOf = new Map<Staff, number>();
  for (const members of hqKeptByDept.values()) {
    let slot = 0;
    // 舊版總部 off 是輪休排班、不是休假：遷移混搭制時全員依新制度
    // 排班（9-18／客服 3+3 輪班）；新版存檔的休假／停職則保留。
    for (const m of members) if (legacyHqRotation || m.shift !== "off") hqSlotOf.set(m, slot++);
  }
  const roster: Staff[] = initialStaff().flatMap((baseStaff, rosterIndex): Staff[] => {
    if (baseStaff.branchId === "taipei-hq" && baseStaff.dept) {
      const kept = hqKeptByDept.get(baseStaff.dept) ?? [];
      const slotInDept = rosterIndex - (STAFF_PER_BRANCH + FACTORY_STAFF_COUNT)
        - HQ_DEPARTMENTS.findIndex((d) => d.name === baseStaff.dept) * HQ_STAFF_PER_DEPT;
      const old = kept[slotInDept];
      if (!old) return keepAsSaved ? [] : [baseStaff];
      const row: Staff = {
        ...baseStaff,
        name: old.name,
        role: keepAsSaved ? old.role : baseStaff.role,
        shift: keepAsSaved ? (baseStaff.dept !== "客服部" && old.shift === "serviceLate" ? "office" as Shift : old.shift)
          : !legacyHqRotation && old.shift === "off" ? "off" as Shift
          : hqShiftForSlot(HQ_DEPARTMENTS.find((d) => d.name === baseStaff.dept)?.id ?? "",
              hqSlotOf.get(old) ?? slotInDept),
        energy: old.energy, mood: old.mood, skill: old.skill, wage: old.wage,
        trait: old.trait, background: old.background, rank: old.rank,
        trainingLv: old.trainingLv, performance: old.performance,
        bonusTotal: old.bonusTotal, shares: old.shares,
        leaveBalance: old.leaveBalance, trips: old.trips,
        lastRaiseDay: old.lastRaiseDay, warnings: old.warnings,
        lastDisciplineDay: old.lastDisciplineDay, restUntilDay: old.restUntilDay,
        attendanceScore: old.attendanceScore, lateCount: old.lateCount,
        absentCount: old.absentCount, earlyLeaveCount: old.earlyLeaveCount,
        lastAttendanceDay: old.lastAttendanceDay,
        leaveScheduledDay: old.leaveScheduledDay, leavePendingDays: old.leavePendingDays,
        leaveReturnShift: old.leaveReturnShift,
        halfDayKey: old.halfDayKey, halfDayEnergyLoss: old.halfDayEnergyLoss,
        workedSinceBreak: old.workedSinceBreak,
      };
      oldPairs.push({ old, row });
      return [row];
    }
    const old = oldStaff.find((o) => !matched.has(o) && o.name === baseStaff.name &&
      o.branchId === baseStaff.branchId && o.dept === baseStaff.dept)
      ?? (keepAsSaved ? undefined : oldStaff.find((o) => !matched.has(o) && o.name === baseStaff.name
        && o.branchId !== "taipei-hq"));
    if (!old) return keepAsSaved ? [] : [baseStaff];
    matched.add(old);
    const row: Staff = {
      ...baseStaff,
      role: keepAsSaved ? old.role : baseStaff.role,
      shift: old.shift,
      zone: baseStaff.branchId === "taipei-hq" ? "hq" as ZoneId
        : baseStaff.branchId === "taipei-factory" ? "factory" as ZoneId : old.zone,
      energy: old.energy, mood: old.mood, skill: old.skill, wage: old.wage,
      trait: old.trait, background: old.background, rank: old.rank,
      trainingLv: old.trainingLv, performance: old.performance,
      bonusTotal: old.bonusTotal, shares: old.shares,
      leaveBalance: old.leaveBalance, trips: old.trips,
      lastRaiseDay: old.lastRaiseDay, warnings: old.warnings,
      lastDisciplineDay: old.lastDisciplineDay, restUntilDay: old.restUntilDay,
      attendanceScore: old.attendanceScore, lateCount: old.lateCount,
      absentCount: old.absentCount, earlyLeaveCount: old.earlyLeaveCount,
      lastAttendanceDay: old.lastAttendanceDay,
      leaveScheduledDay: old.leaveScheduledDay, leavePendingDays: old.leavePendingDays,
      leaveReturnShift: old.leaveReturnShift,
      halfDayKey: old.halfDayKey, halfDayEnergyLoss: old.halfDayEnergyLoss,
      workedSinceBreak: old.workedSinceBreak,
    };
    oldPairs.push({ old, row });
    return [row];
  });
  const rosterNames = new Set(roster.map((r) => r.name));
  const owned = new Set(branches);
  const countOf = (bid: string) => roster.reduce((n, r) => n + (r.branchId === bid ? 1 : 0), 0);
  for (const old of oldStaff) {
    if (matched.has(old)) continue;
    // 照實載入時，同事同名也各自保留，不能因此少一個人
    if (!keepAsSaved
        && (rosterNames.has(old.name) || !/^[A-Za-z]/.test(old.name))) continue;
    if (old.branchId !== "taipei-factory" && old.branchId !== "taipei-hq" && !owned.has(old.branchId)) continue;
    // 工廠（16）與總部（48）滿編就不能再招；但存檔裡已經有的人一律保留，不會因為超編而消失。
    const cap = keepAsSaved ? Infinity : old.branchId === "taipei-factory" ? 16
      : old.branchId === "taipei-hq" ? HQ_STAFF_COUNT : Infinity;
    if (countOf(old.branchId) >= cap) continue;
    const row: Staff = { ...old, id: roster.length };
    oldPairs.push({ old, row });
    roster.push(row);
    rosterNames.add(old.name);
  }
  for (const bid of keepAsSaved ? [] : branches) {
    if (bid === "taipei") continue;
    const have = countOf(bid);
    if (have >= STAFF_PER_BRANCH) continue;
    const idx = BRANCHES.findIndex((b) => b.id === bid);
    const haveRoles = new Set(roster.filter((r) => r.branchId === bid).map((r) => r.role));
    const fresh = makeBranchStaff(bid, Math.max(0, idx), rosterNames, roster.length)
      .sort((a, b) => Number(haveRoles.has(a.role)) - Number(haveRoles.has(b.role)));
    for (const st of fresh.slice(0, STAFF_PER_BRANCH - have)) {
      roster.push({ ...st, id: roster.length });
      rosterNames.add(st.name);
    }
  }
  const oldIdToNewId = new Map<number, number>();
  const indexOfRow = new Map(roster.map((row, idx) => [row, idx]));
  for (const { old, row } of oldPairs) {
    if (old.id >= 0 && oldIdCounts.get(old.id) === 1) oldIdToNewId.set(old.id, indexOfRow.get(row)!);
  }
  return { staff: roster.map((r, idx) => ({ ...r, id: idx })), oldIdToNewId };
}

function sanitizeGameState(parsed: unknown): GameState | null {
  if (!isRecord(parsed)) return null;
  const base = defaultGame();
  const day = clampNumber(parsed.day, 1, 1, 100000, true);
  const tasksDone = clampNumber(parsed.tasksDone, 0, 0, 1000000000, true);
  const branchIds = Array.isArray(parsed.branches)
    ? [...new Set(parsed.branches.filter((id): id is string =>
        typeof id === "string" && VALID_BRANCH_IDS.has(id)))].slice(0, 50)
    : [];
  const branches = branchIds.includes("taipei") ? branchIds : ["taipei", ...branchIds].slice(0, 50);
  const branchId = typeof parsed.branchId === "string" && branches.includes(parsed.branchId)
    ? parsed.branchId : "taipei";
  const { staff, oldIdToNewId } = sanitizeRoster(
    parsed.staff, branches,
    clampNumber(parsed.staffVersion, 0, 0, 100, true) < 9,
    clampNumber(parsed.staffVersion, 0, 0, 100, true) >= 11);
  const staffByName = new Map<string, Staff[]>();
  for (const s of staff) staffByName.set(s.name, [...(staffByName.get(s.name) ?? []), s]);

  const branchSettings: Record<string, BranchSetting> = {};
  if (isRecord(parsed.branchSettings)) {
    for (const bid of branches) {
      const raw = parsed.branchSettings[bid];
      if (!isRecord(raw)) continue;
      branchSettings[bid] = {
        price: clampNumber(raw.price, 1, 0, 2, true),
        staff: clampNumber(raw.staff, STAFF_PER_BRANCH, 0, STAFF_SAVE_SAFETY_LIMIT, true), // 目標編制無上限（安全上限防損壞存檔）
        promo: raw.promo === true,
        renovation: clampNumber(raw.renovation, 0, 0, 5, true),
      };
    }
  }
  const promoRaw = isRecord(parsed.promo) ? parsed.promo : {};
  const cleanCampaign = (raw: UnknownRecord): PromoCampaign => ({
    tvUntilDay: clampNumber(raw.tvUntilDay, 0, 0, day + 3650, true),
    internetUntilDay: clampNumber(raw.internetUntilDay, 0, 0, day + 3650, true),
    billboardUntilDay: clampNumber(raw.billboardUntilDay, 0, 0, day + 3650, true),
  });
  const legacyPromo = cleanCampaign(promoRaw);
  const branchPromos: Record<string, PromoCampaign> = {};
  if (isRecord(parsed.branchPromos)) {
    for (const bid of branches) {
      const raw = parsed.branchPromos[bid];
      if (isRecord(raw)) branchPromos[bid] = cleanCampaign(raw);
    }
  } else {
    // Pre-multi-select saves had one global campaign that boosted whichever
    // branch was visited: carry it onto every open branch so no running
    // campaign silently disappears on upgrade.
    for (const bid of branches) branchPromos[bid] = { ...legacyPromo };
  }
  const cart = Array.isArray(parsed.cart)
    ? parsed.cart.filter((id): id is string => typeof id === "string" && VALID_PRODUCT_IDS.has(id)).slice(0, 8)
    : [];
  const mysteryReports: MysteryReport[] = (Array.isArray(parsed.mysteryReports) ? parsed.mysteryReports : [])
    .filter(isRecord).slice(-5).map((r) => ({
      day: clampNumber(r.day, day, 1, 100000, true),
      score: clampNumber(r.score, 0, 0, 5),
      headline: cleanString(r.headline, "神秘顧客評鑑", 160),
      cats: (Array.isArray(r.cats) ? r.cats : []).filter(isRecord).slice(0, 10).map((c) => ({
        label: cleanString(c.label, "評鑑", 40),
        stars: clampNumber(c.stars, 0, 0, 5),
        comment: cleanString(c.comment, "", 300),
      })),
      effect: cleanString(r.effect, "", 300),
    }));
  const customDesigns: CustomDesign[] = (Array.isArray(parsed.customDesigns) ? parsed.customDesigns : [])
    .filter(isRecord).slice(-12).map((d, i) => ({
      id: cleanString(d.id, `design-restored-${i}`, 80),
      title: cleanString(d.title, "投稿設計", 30),
      category: cleanString(d.category, "沙發", 30),
      color: cleanString(d.color, "北歐原木", 30),
      size: cleanString(d.size, "標準尺寸", 30),
      budget: clampNumber(d.budget, 15000, 0, 10000000),
      desc: cleanString(d.desc, "", 160),
      status: d.status === "製作中" || d.status === "已完成" ? d.status : "審核中" as const,
      day: clampNumber(d.day, day, 1, 100000, true),
      price: clampNumber(d.price, 0, 0, 10000000),
    }));
  const questsRaw = isRecord(parsed.quests) ? parsed.quests : null;
  const quests: QuestState = questsRaw && clampNumber(questsRaw.day, -1, -1, 100000, true) === day
    ? {
        day,
        baseTasks: clampNumber(questsRaw.baseTasks, tasksDone, 0, 1000000000, true),
        counts: Object.fromEntries(QUEST_COUNT_KEYS.map((key) => [
          key,
          clampNumber(isRecord(questsRaw.counts) ? questsRaw.counts[key] : 0, 0, 0, 1000000, true),
        ])) as QuestState["counts"],
        claimed: Array.isArray(questsRaw.claimed)
          ? [...new Set(questsRaw.claimed.filter((id): id is string =>
              typeof id === "string" && BASE_QUESTS.some((q) => q.id === id)))]
          : [],
      }
    : freshQuests(day, tasksDone);
  const requests: StaffRequest[] = (Array.isArray(parsed.requests) ? parsed.requests : [])
    .filter(isRecord).slice(-100).flatMap((r, i) => {
      const staffName = cleanString(r.staffName, "", 60);
      const oldStaffId = clampNumber(r.staffId, -1, -1, 1000000, true);
      const remapped = oldIdToNewId.get(oldStaffId);
      const byName = staffByName.get(staffName);
      const staffId = remapped ?? (byName?.length === 1 ? byName[0]?.id : undefined);
      if (staffId === undefined || !staffName) return [];
      const type = r.type === "leave" || r.type === "transfer" || r.type === "promotion" || r.type === "training"
        ? r.type : "salary" as const;
      const request: StaffRequest = {
        id: cleanString(r.id, `req-restored-${i}`, 100),
        staffId,
        staffName,
        type,
        amount: clampNumber(r.amount, 0, 0, 1000000),
        branchId: typeof r.branchId === "string" && branches.includes(r.branchId) ? r.branchId : undefined,
        reason: cleanString(r.reason, "想找店長面談。", 500),
        day: clampNumber(r.day, day, 1, 100000, true),
        status: r.status === "approved" || r.status === "rejected" ? r.status : "pending" as const,
      };
      return [request];
    }).slice(-30);
  const companyRaw = isRecord(parsed.company) ? parsed.company : {};
  const weeklyRaw = isRecord(parsed.weekly) ? parsed.weekly : {};
  // 到府送貨完成後訂單不再顯示：舊存檔已送達訂單載入時直接移除。
  const deliveryOrders: DeliveryOrder[] = (Array.isArray(parsed.deliveryOrders) ? parsed.deliveryOrders : [])
    .filter(isRecord).filter((o) => o.status !== "delivered").slice(-40).map((o, i) => ({
      id: cleanString(o.id, `del-restored-${i}`, 100),
      branchId: typeof o.branchId === "string" && branches.includes(o.branchId) ? o.branchId : "taipei",
      channel: o.channel === "instore" ? "instore" as const : "online" as const,
      productName: cleanString(o.productName, "家具", 100),
      qty: clampNumber(o.qty, 1, 1, 99, true),
      amount: clampNumber(o.amount, 0, 0, 10000000),
      fee: clampNumber(o.fee, 0, 0, 100000),
      cod: o.cod === true,
      status: o.status === "loaded" ? "loaded" as const : "pending" as const,
      customer: cleanString(o.customer, "客人", 60),
      address: cleanString(o.address, "", 200),
      day: clampNumber(o.day, day, 1, 100000, true),
      driverName: cleanOptionalString(o.driverName, 60),
      batchId: cleanOptionalString(o.batchId, 80),
    }));
  // Multi-select endorsements: a branch can sign several local stars at
  // once. Old saves stored one object per branch; new saves store a list.
  // Accept both shapes so existing contracts survive the upgrade.
  const endorsements: Record<string, Endorsement[]> = {};
  if (isRecord(parsed.endorsements)) {
    for (const bid of branches) {
      const raw = parsed.endorsements[bid];
      const list = Array.isArray(raw) ? raw : isRecord(raw) ? [raw] : [];
      const seen = new Set<string>();
      const cleaned: Endorsement[] = [];
      for (const item of list) {
        if (!isRecord(item)) continue;
        // 舊首爾合約姓名是 G-Dragon，新名單是 G-Dragon（老闆）：正規化
        // 避免同一人出現兩份合約、重複收費。
        const rawCelebrity = cleanString(item.celebrity, "明星代言", 60);
        const celebrity = rawCelebrity === "G-Dragon" ? "G-Dragon（老闆）" : rawCelebrity;
        if (seen.has(celebrity)) continue;
        seen.add(celebrity);
        cleaned.push({
          celebrity,
          product: cleanString(item.product, "家具", 80),
          slogan: cleanString(item.slogan, "", 160),
          color: cleanString(item.color, "#17171c", 32),
          untilDay: clampNumber(item.untilDay, day, 0, day + 3650, true),
        });
        if (cleaned.length >= 6) break;
      }
      if (cleaned.length) endorsements[bid] = cleaned;
    }
  }
  const deliveryStatsRaw = isRecord(parsed.deliveryStats) ? parsed.deliveryStats : {};
  const factoryQualityRaw = isRecord(parsed.factoryQuality) ? parsed.factoryQuality : null;
  const logisticsRaw = isRecord(parsed.logisticsRuns) ? parsed.logisticsRuns : {};
  const upgradeCaps = new Map(UPGRADES.map((u) => [u.id, u.maxLevel]));
  // 分店成長點：舊存檔沒有此欄位時由 0 開始，當地收入只是起點；
  // 之後靠玩家努力與團隊業績累積，無上限推高營收潛力。安全上限
  // 只防損壞存檔寫入天文數字，不是遊戲內的營收／成長上限。
  const branchGrowth: Record<string, number> = {};
  if (isRecord(parsed.branchGrowth)) {
    for (const bid of branches) {
      const points = clampNumber(parsed.branchGrowth[bid], 0, 0, 1000000);
      if (points > 0) branchGrowth[bid] = Math.round(points * 100) / 100;
    }
  }
  const branchGrowthMeta: Record<string, BranchGrowthMeta> = {};
  if (isRecord(parsed.branchGrowthMeta)) {
    for (const bid of branches) {
      const raw = parsed.branchGrowthMeta[bid];
      if (!isRecord(raw)) continue;
      branchGrowthMeta[bid] = {
        day: clampNumber(raw.day, 0, 0, 100000, true),
        total: clampNumber(raw.total, 0, 0, 100),
        planner: raw.planner === true,
        promo: raw.promo === true,
      };
    }
  }

  return {
    ...base,
    staffVersion: 11,
    branchId,
    branchSettings,
    promo: branchPromos[branchId] ?? legacyPromo,
    branchPromos,
    hasCart: parsed.hasCart === true || cart.length > 0,
    cart,
    mysteryReports,
    mediaScore: clampNumber(parsed.mediaScore, 0, 0, 5),
    mysteryBuffUntilDay: clampNumber(parsed.mysteryBuffUntilDay, 0, 0, day + 3650, true),
    mysteryBuffMult: clampNumber(parsed.mysteryBuffMult, 1, 0.5, 3),
    ratings: cleanNumberRecord(parsed.ratings, VALID_PRODUCT_IDS, {}, 1, 5),
    wallet: clampNumber(parsed.wallet, 20000, 0, 100000000),
    bag: Array.isArray(parsed.bag)
      ? parsed.bag.filter((x): x is string => typeof x === "string").map((x) => x.slice(0, 100)).slice(-200)
      : [],
    money: clampNumber(parsed.money, 30000, -1000000000, 1000000000000),
    day,
    level: clampNumber(parsed.level, 1, 1, 100, true),
    xp: clampNumber(parsed.xp, 0, 0, 1000000),
    satisfaction: clampNumber(parsed.satisfaction, 72, 0, 100),
    totalCustomers: clampNumber(parsed.totalCustomers, 0, 0, 1000000000, true),
    totalSales: clampNumber(parsed.totalSales, 0, 0, 1000000000000),
    tasksDone,
    upgrades: cleanNumberRecord(parsed.upgrades, upgradeCaps, {}, 0, 5),
    branches,
    stock: cleanNumberRecord(parsed.stock, VALID_PRODUCT_IDS, base.stock, 0, 100000),
    staff,
    customDesigns,
    factoryDemoClaimed: Array.isArray(parsed.factoryDemoClaimed)
      ? [...new Set(parsed.factoryDemoClaimed.filter((x): x is string => typeof x === "string")
          .map((x) => x.slice(0, 40)))].slice(-60)
      : [],
    quests,
    benefits: cleanNumberRecord(parsed.benefits, new Set<string>(BENEFIT_IDS), {}, 0, BENEFIT_MAX_LEVEL),
    requests,
    company: {
      stage: companyRaw.stage === "otc" || companyRaw.stage === "listed" ? companyRaw.stage : "private",
      sharePrice: clampNumber(companyRaw.sharePrice, 12, 0.01, 100000),
      sharesOutstanding: clampNumber(companyRaw.sharesOutstanding, 100000, 0, 1000000000, true),
      employeeSharePool: clampNumber(companyRaw.employeeSharePool, 10000, 0, 1000000000, true),
      ipoDay: clampNumber(companyRaw.ipoDay, 0, 0, 100000, true),
      priceHistory: Array.isArray(companyRaw.priceHistory)
        ? companyRaw.priceHistory.filter((v): v is number => typeof v === "number" && Number.isFinite(v) && v > 0)
            .map((v) => Math.min(100000, v)).slice(-30)
        : [12],
      totalRaised: clampNumber(companyRaw.totalRaised, 0, 0, 1000000000000),
    },
    weekly: {
      // Operating days accumulate forever; the settlement week is derived
      // from the cumulative day count (days 1-7 = week 1, 8-14 = week 2…),
      // so a weekly settlement can never reset or drift the day count.
      weekStartDay: day - ((day - 1) % 7),
      pendingProfit: clampNumber(weeklyRaw.pendingProfit, 0, -1000000000000, 1000000000000),
      pendingPayroll: clampNumber(weeklyRaw.pendingPayroll, 0, 0, 1000000000000),
      pendingOps: clampNumber(weeklyRaw.pendingOps, 0, 0, 1000000000000),
      weekRevenue: clampNumber(weeklyRaw.weekRevenue, 0, 0, 1000000000000),
      lastSettledDay: clampNumber(weeklyRaw.lastSettledDay, 0, 0, 100000, true),
      lastProfit: clampNumber(weeklyRaw.lastProfit, 0, -1000000000000, 1000000000000),
      lastPayroll: clampNumber(weeklyRaw.lastPayroll, 0, 0, 1000000000000),
      lastOps: clampNumber(weeklyRaw.lastOps, 0, 0, 1000000000000),
      settledWeeks: clampNumber(weeklyRaw.settledWeeks, Math.floor((clampNumber(weeklyRaw.lastSettledDay, 0, 0, 100000, true)) / 7), 0, 100000, true),
      totalSettledRevenue: clampNumber(weeklyRaw.totalSettledRevenue, 0, 0, 1000000000000),
      totalSettledProfit: clampNumber(weeklyRaw.totalSettledProfit, 0, -1000000000000, 1000000000000),
      totalSettledPayroll: clampNumber(weeklyRaw.totalSettledPayroll, 0, 0, 1000000000000),
      totalSettledOps: clampNumber(weeklyRaw.totalSettledOps, 0, 0, 1000000000000),
    },
    deliveryOrders,
    endorsements,
    nextBigEventDay: clampNumber(parsed.nextBigEventDay, day + 14, 1, day + 365, true),
    bigEventCount: clampNumber(parsed.bigEventCount, 0, 0, 1000000, true),
    deliveryStats: {
      completed: clampNumber(deliveryStatsRaw.completed, 0, 0, 1000000000, true),
      codCollected: clampNumber(deliveryStatsRaw.codCollected, 0, 0, 1000000000000),
      transportSaved: clampNumber(deliveryStatsRaw.transportSaved, 0, 0, 1000000000000),
      batchRuns: clampNumber(deliveryStatsRaw.batchRuns, 0, 0, 1000000000, true),
    },
    hqLastActionDay: cleanNumberRecord(
      parsed.hqLastActionDay,
      new Set(HQ_DEPARTMENTS.map((d) => d.id)),
      {},
      0,
      100000,
    ),
    factoryQuality: factoryQualityRaw ? {
      score: clampNumber(factoryQualityRaw.score, 0, 0, 100),
      defectRate: clampNumber(factoryQualityRaw.defectRate, 0, 0, 100),
      day: clampNumber(factoryQualityRaw.day, day, 1, 100000, true),
    } : null,
    logisticsRuns: {
      road: clampNumber(logisticsRaw.road, 0, 0, 1000000000, true),
      air: clampNumber(logisticsRaw.air, 0, 0, 1000000000, true),
      container: clampNumber(logisticsRaw.container, 0, 0, 1000000000, true),
    },
    pr: (() => {
      const raw = isRecord(parsed.pr) ? parsed.pr : {};
      const fallback = defaultPrState(day);
      const pendingNegative = (Array.isArray(raw.pendingNegative) ? raw.pendingNegative : [])
        .filter(isRecord).slice(0, 5).map((n, i) => ({
          id: cleanString(n.id, `neg-restored-${i}`, 80),
          title: cleanString(n.title, "負面消息", 120),
          detail: cleanString(n.detail, "", 400),
          severity: clampNumber(n.severity, 1, 1, 3, true),
          day: clampNumber(n.day, day, 1, 100000, true),
          deadlineDay: clampNumber(n.deadlineDay, day + 3, 1, day + 365, true),
          source: cleanString(n.source, "媒體報導", 60),
        }));
      return {
        reputation: clampNumber(raw.reputation, fallback.reputation, 0, 100),
        investorInterest: clampNumber(raw.investorInterest, fallback.investorInterest, 0, 100),
        investors: clampNumber(raw.investors, 0, 0, 100000000, true),
        investorFundsRaised: clampNumber(raw.investorFundsRaised, 0, 0, 1000000000000),
        positiveReleases: clampNumber(raw.positiveReleases, 0, 0, 1000000, true),
        lastPositiveDay: clampNumber(raw.lastPositiveDay, 0, 0, 100000, true),
        lastTopic: cleanString(raw.lastTopic, "", 40),
        positiveUntilDay: clampNumber(raw.positiveUntilDay, 0, 0, day + 365, true),
        pendingNegative,
        newsLog: (Array.isArray(raw.newsLog) ? raw.newsLog : [])
          .filter(isRecord).slice(0, 12).map((n) => ({
            day: clampNumber(n.day, day, 1, 100000, true),
            kind: n.kind === "positive" || n.kind === "handled" || n.kind === "expired" || n.kind === "investor"
              ? n.kind : "negative" as const,
            title: cleanString(n.title, "公關消息", 160),
            detail: cleanString(n.detail, "", 400),
          })),
        nextNegativeDay: clampNumber(raw.nextNegativeDay, fallback.nextNegativeDay, 1, day + 365, true),
        crisisHandled: clampNumber(raw.crisisHandled, 0, 0, 1000000, true),
        crisisMissed: clampNumber(raw.crisisMissed, 0, 0, 1000000, true),
      };
    })(),
    branchGrowth,
    branchGrowthMeta,
    dailyReports: (Array.isArray(parsed.dailyReports) ? parsed.dailyReports : [])
      .filter(isRecord).slice(0, 7).map((r) => ({
        day: clampNumber(r.day, day, 1, 100000, true),
        analystName: cleanString(r.analystName, "營運部數據規劃師", 60),
        city: cleanString(r.city, "台北", 40),
        footfall: clampNumber(r.footfall, 0, 0, 100),
        prevFootfall: clampNumber(r.prevFootfall, 0, 0, 100),
        customers: clampNumber(r.customers, 0, 0, 1000000000, true),
        sales: clampNumber(r.sales, 0, 0, 1000000000000),
        conversionRate: clampNumber(r.conversionRate, 0, 0, 1),
        headline: cleanString(r.headline, "每日營運報告", 200),
        declineReasons: (Array.isArray(r.declineReasons) ? r.declineReasons : [])
          .filter(isRecord).slice(0, 8).map((d) => ({
            label: cleanString(d.label, "客流因子", 80),
            effectPct: clampNumber(d.effectPct, 0, -100, 500),
            note: cleanString(d.note, "", 240),
          })),
        findings: (Array.isArray(r.findings) ? r.findings : [])
          .filter((x): x is string => typeof x === "string").map((x) => x.slice(0, 300)).slice(0, 8),
        guidance: (Array.isArray(r.guidance) ? r.guidance : [])
          .filter((x): x is string => typeof x === "string").map((x) => x.slice(0, 300)).slice(0, 8),
      })),
    weeklyReports: (Array.isArray(parsed.weeklyReports) ? parsed.weeklyReports : [])
      .filter(isRecord).slice(0, 4).map((r) => ({
        week: clampNumber(r.week, 1, 1, 100000, true),
        day: clampNumber(r.day, day, 1, 100000, true),
        plannerName: cleanString(r.plannerName, "營運部數據規劃師", 60),
        headline: cleanString(r.headline, "每週人事編制報告", 240),
        branchCount: clampNumber(r.branchCount, 0, 0, 50, true),
        leanCount: clampNumber(r.leanCount, 0, 0, 50, true),
        expandCount: clampNumber(r.expandCount, 0, 0, 50, true),
        keepCount: clampNumber(r.keepCount, 0, 0, 50, true),
        currentOnDuty: clampNumber(r.currentOnDuty, 0, 0, STAFF_SAVE_SAFETY_LIMIT, true),
        recommendedOnDuty: clampNumber(r.recommendedOnDuty, 0, 0, STAFF_SAVE_SAFETY_LIMIT, true),
        currentWagesWeek: clampNumber(r.currentWagesWeek, 0, 0, 1000000000000),
        projectedWagesWeek: clampNumber(r.projectedWagesWeek, 0, 0, 1000000000000),
        weeklyWageSaving: clampNumber(r.weeklyWageSaving, 0, -1000000000000, 1000000000000),
        weeklyNetDelta: clampNumber(r.weeklyNetDelta, 0, -1000000000000, 1000000000000),
        lines: (Array.isArray(r.lines) ? r.lines : [])
          .filter(isRecord).slice(0, 50).map((l) => ({
            branchId: cleanString(l.branchId, "taipei", 40),
            city: cleanString(l.city, "分店", 40),
            action: l.action === "lean" || l.action === "expand" ? l.action : "keep" as const,
            currentRoster: clampNumber(l.currentRoster, 0, 0, STAFF_SAVE_SAFETY_LIMIT, true),
            currentOnDuty: clampNumber(l.currentOnDuty, 0, 0, STAFF_SAVE_SAFETY_LIMIT, true),
            recommendedRoster: clampNumber(l.recommendedRoster, 0, 0, STAFF_SAVE_SAFETY_LIMIT, true),
            recommendedPerShift: clampNumber(l.recommendedPerShift, 0, 0, 1000, true),
            grossDay: clampNumber(l.grossDay, 0, -1000000000000, 1000000000000),
            netDay: clampNumber(l.netDay, 0, -1000000000000, 1000000000000),
            projectedNetDay: clampNumber(l.projectedNetDay, 0, -1000000000000, 1000000000000),
            weeklyWageSaving: clampNumber(l.weeklyWageSaving, 0, -1000000000000, 1000000000000),
            weeklyNetDelta: clampNumber(l.weeklyNetDelta, 0, -1000000000000, 1000000000000),
            growthPoints: clampNumber(l.growthPoints, 0, 0, 1000000),
            standardProgress: clampNumber(l.standardProgress, 0, 0, 1000000),
            reason: cleanString(l.reason, "", 300),
          })),
      })),
    attendanceReports: (Array.isArray(parsed.attendanceReports) ? parsed.attendanceReports : [])
      .filter(isRecord).slice(0, 4).map((r) => ({
        week: clampNumber(r.week, 1, 1, 100000, true),
        day: clampNumber(r.day, day, 1, 100000, true),
        avgScore: clampNumber(r.avgScore, 0, 0, 100, true),
        lowCount: clampNumber(r.lowCount, 0, 0, STAFF_SAVE_SAFETY_LIMIT, true),
        severeCount: clampNumber(r.severeCount, 0, 0, STAFF_SAVE_SAFETY_LIMIT, true),
        lowWageWeek: clampNumber(r.lowWageWeek, 0, 0, 1000000000000),
        suggestedCount: clampNumber(r.suggestedCount, 0, 0, STAFF_SAVE_SAFETY_LIMIT, true),
        headline: cleanString(r.headline, "每週考勤分析", 240),
      })),
  };
}

function pruneGameState(state: GameState): void {
  state.cart = state.cart.slice(-8);
  state.bag = state.bag.slice(-200);
  state.factoryDemoClaimed = [...new Set(state.factoryDemoClaimed)].slice(-60);
  state.requests = state.requests.slice(-30);
  state.deliveryOrders = state.deliveryOrders.filter((o) => o.status !== "delivered").slice(-40);
  state.customDesigns = state.customDesigns.slice(-12);
  state.mysteryReports = state.mysteryReports.slice(-5);
  state.dailyReports = state.dailyReports.slice(0, 7);
  state.weeklyReports = state.weeklyReports.slice(0, 4);
  state.attendanceReports = (state.attendanceReports ?? []).slice(0, 4);
  state.pr.pendingNegative = state.pr.pendingNegative.slice(0, 5);
  state.pr.newsLog = state.pr.newsLog.slice(0, 12);
  state.company.priceHistory = state.company.priceHistory
    .filter((v) => Number.isFinite(v) && v > 0).slice(-30);
}

function serializeGameState(state: GameState): string | null {
  pruneGameState(state);
  try {
    const slim: GameState = { ...state, staff: state.staff.map(slimStaff) };
    const json = JSON.stringify(slim);
    if (json.length <= SAVE_SOFT_LIMIT) return json;
    // Emergency compaction for a full 50-branch roster: trim optional
    // history first, then staff prose, rather than failing the save.
    const compact: GameState = {
      ...slim,
      bag: state.bag.slice(-50),
      requests: state.requests.slice(0, 20), // 新的在前
      deliveryOrders: state.deliveryOrders.slice(0, 20),
      customDesigns: state.customDesigns.slice(-6),
      mysteryReports: state.mysteryReports.slice(0, 2),
      staff: slim.staff.map((s) => ({ ...s, trait: undefined, background: undefined })),
    };
    const compactJson = JSON.stringify(compact);
    return compactJson.length <= SAVE_HARD_LIMIT ? compactJson : null;
  } catch {
    return null;
  }
}

const payShare = (x: { wages: number; gross: number }): string => x.gross > 0 ? `${(x.wages / x.gross * 100).toFixed(1)}%` : "—";
/** 客人想買的東西裡，有貨的比例：熱賣品缺貨影響大，冷門品影響小 */
const stockedShare = (g: GameState): number => {
  let wanted = 0, inStock = 0;
  for (const pr of INITIAL_PRODUCTS) {
    const w = demandWeight(g, pr);
    wanted += w;
    if ((g.stock[pr.id] ?? 0) > 0) inStock += w;
  }
  return inStock / wanted;
};
/** 客人想買某商品的相對機率：熱門度、評分、價位與季節 */
const demandWeight = (g: GameState, p: (typeof INITIAL_PRODUCTS)[number]): number =>
  p.popularity * (0.65 + (g.ratings[p.id] ?? 3) * 0.18)
  * Math.pow(1200 / (p.price + 600), 0.55) * seasonDemand(p.zone, g.day);

/** 20:15 停止進客，讓店裡的人在 21:00 前買完 */
const LAST_ENTRY = 20 * 60 + 15;
const dayStampOf = (g: GameState): DayStamp => ({
  day: g.day, totalSales: g.totalSales, totalCustomers: g.totalCustomers,
  pendingProfit: g.weekly.pendingProfit,
});

const nextStaffId = (staff: Staff[]) =>
  staff.reduce((max, s) => Math.max(max, Number.isFinite(s.id) ? s.id : -1), -1) + 1;

const SHIFT_LABEL: Record<Shift, string> = {
  morning: "早班 9-15", evening: "晚班 15-21", off: "備用（未排班）",
  office: "總部固定班 9-18", serviceLate: "客服晚段 12-21",
};
// 總部員工的班別標籤依部門區分：客服部 office 是早段 9-18、
// serviceLate 是晚段 12-21，兩段交疊覆蓋 9-21；其餘部門固定 9-18。
function staffShiftLabel(st: Staff, day: number): string {
  const off = offKind(st, day);
  if (off) return OFF_LABEL[off];
  if (st.branchId === "taipei-hq") {
    if (st.dept === "客服部")
      return st.shift === "serviceLate" ? "客服晚段 12-21（輪班）" : "客服早段 9-18（輪班）";
    return "固定班 9-18";
  }
  return SHIFT_LABEL[st.shift];
}
// 依混搭制度給一位總部員工排班：非客服一律固定班 9-18；客服依目前
// 早段人數決定早段（9-18）或晚段（12-21），維持 3+3 交疊覆蓋 9-21。
function hqInstitutionalShift(g: GameState, st: Staff): Shift {
  if (st.dept !== "客服部") return "office";
  const early = g.staff.filter((x) => x.branchId === "taipei-hq" && x.dept === "客服部"
    && x.id !== st.id && x.shift === "office").length;
  return early < 3 ? "office" : "serviceLate";
}
// 體驗商品對應的販售商品（評分與客人購買用）
const PRODUCT_OF: Record<string, string> = {
  sofa: "sofa3", armchair: "armchair", bed: "mattress", wardrobe: "wardrobe",
  duvet: "duvet", kitchen: "kitchenCab", dining: "dining", kidsbed: "kidsbed",
  plush: "plush", desk: "officechair", shelf: "shelf", bathtub: "bathcab",
  mirror: "bathcab", lamp: "floorlamp", plant: "plant", marketShelf: "candle",
  warehousePick: "flatpack", cornerSofa: "cornersofa", rocking: "rocking",
  vanity: "vanity", gamingChair: "gamingchair",
  clearance: "clearanceChair", designer: "designerSofa",
};
// 每個職位的任務引導說明（選擇職位時彈出）

type IncidentType = "conflict" | "couple" | "kid" | "thief" | "earthquake" | "typhoon" | "power" | "water";
const INCIDENTS: Record<IncidentType, {
  title: string; desc: string;
  choices: { id: string; label: string; desc: string }[];
}> = {
  conflict: {
    title: "突發狀況：客人發生衝突",
    desc: "兩位客人在賣場裡大聲爭吵，圍觀的人越來越多，需要盡快平息。",
    choices: [
      { id: "persuade", label: "上前勸導雙方", desc: "店長親自勸導、傾聽雙方訴求，成功率較高" },
      { id: "stop", label: "嚴正制止", desc: "明確要求停止爭吵，可能讓客人覺得被冒犯" },
      { id: "police", label: "報警處理", desc: "警方到場平息，但影響店譽並支出 A$500" },
    ],
  },
  couple: {
    title: "突發狀況：情侶吵架",
    desc: "一對情侶在展示間裡吵了起來，氣氛尷尬，周邊客人紛紛側目。",
    choices: [
      { id: "persuade", label: "溫和勸導", desc: "輕聲勸導並引導到休息區冷靜" },
      { id: "stop", label: "請他們降低音量", desc: "直接制止，可能火上加油" },
      { id: "police", label: "報警處理", desc: "警方到場，但影響店譽並支出 A$500" },
    ],
  },
  kid: {
    title: "突發狀況：小孩在賣場狂奔",
    desc: "小朋友在走道上奔跑嬉戲，差點撞倒陳列商品，家長還沒發現。",
    choices: [
      { id: "persuade", label: "勸導家長看顧", desc: "友善提醒家長，並引導到兒童遊戲區" },
      { id: "stop", label: "直接制止小孩", desc: "立刻攔下，可能嚇到小孩" },
      { id: "police", label: "廣播尋找家長", desc: "廣播協尋並由員工陪同等待，支出 A$500" },
    ],
  },
  thief: {
    title: "突發狀況：扒手行竊",
    desc: "有扒手偷了客人的錢包，正往出口逃跑！",
    choices: [
      { id: "guard", label: "警衛攔截追捕", desc: "值班警衛能力越強，攔截成功率越高" },
      { id: "police", label: "報警封鎖出口", desc: "警方封鎖抓人，但影響店譽並支出 A$500" },
      { id: "comfort", label: "安撫賠償客人", desc: "賠償受害客人 A$800，扒手可能逃走" },
    ],
  },
  earthquake: {
    title: "天災：地震發生",
    desc: "地面劇烈搖晃，貨架商品開始掉落，客人驚慌失措！",
    choices: [
      { id: "evacuate", label: "引導客人疏散", desc: "員工引導到停車場集合，清理支出 A$1,500" },
      { id: "shelter", label: "就地掩護", desc: "躲在堅固家具旁，搖晃停止後恢復營業" },
      { id: "patrol", label: "警衛巡查各區", desc: "扶起倒落商品並協助客人，支出 A$1,000" },
    ],
  },
  typhoon: {
    title: "天災：颱風來襲",
    desc: "颱風接近，風雨越來越大，入口玻璃被吹得嘎嘎作響。",
    choices: [
      { id: "closeEntrance", label: "暫時關閉入口", desc: "防風防雨，店內客人安心繼續逛，客流下降" },
      { id: "earlyClose", label: "提前打烊", desc: "疏散客人回家，支出 A$2,000" },
      { id: "reinforce", label: "加固門窗招牌", desc: "維持營業，支出 A$1,200，有損壞風險" },
    ],
  },
  power: {
    title: "突發狀況：電力故障停電",
    desc: "賣場突然停電，燈光熄滅、收銀機停擺，客人開始不安。",
    choices: [
      { id: "generator", label: "啟動備用發電機", desc: "約 20 秒恢復，燃料支出 A$1,500" },
      { id: "repair", label: "請電力公司搶修", desc: "停電約 50 秒，客流與成交下降" },
      { id: "close", label: "暫停營業疏散", desc: "支出 A$1,000，滿意度下降" },
    ],
  },
  water: {
    title: "突發狀況：供水故障停水",
    desc: "賣場停水，餐廳廚房與廁所都無法使用，客人開始抱怨。",
    choices: [
      { id: "waterRepair", label: "水車＋維修搶修", desc: "約 25 秒恢復，支出 A$1,800" },
      { id: "bottled", label: "發放瓶裝水", desc: "安撫客人，支出 A$400，停水約 45 秒" },
      { id: "close", label: "暫停餐廳與廁所", desc: "張貼公告，滿意度下降" },
    ],
  },
};

interface MealOrder {
  itemId: string; name: string; price: number;
  stage: "queue" | "order" | "cooking" | "ready";
  queuePos: number; progress: number;
  channel: "counter" | "drive";
}
const MEAL_MENU = [
  { id: "beef-meatball", name: "牛肉丸料理套餐", desc: "牛肉丸＋馬鈴薯泥＋越橘醬＋時蔬", price: 149 },
  { id: "swedish-meatball", name: "瑞典肉丸套餐", desc: "經典肉丸＋奶油醬＋薯泥", price: 139 },
  { id: "salmon", name: "香烤鮭魚餐", desc: "烤鮭魚＋時蔬＋檸檬奶油醬", price: 199 },
  { id: "kids", name: "兒童餐", desc: "小肉丸＋薯條＋果汁，附玩具", price: 99 },
  { id: "salad", name: "田園沙拉＋湯品", desc: "新鮮沙拉配每日濃湯", price: 119 },
  { id: "dessert", name: "杏仁蛋糕＋咖啡", desc: "招牌杏仁蛋糕配熱咖啡", price: 89 },
];

const UPGRADE_ICONS: Record<string, typeof Sparkles> = {
  expand: Expand, sofa: Armchair, boxes: Boxes, megaphone: Megaphone,
  graduation: GraduationCap, scan: ScanBarcode,
};
const WEATHER_ICON: Record<WeatherKind, typeof Sun> = {
  sunny: Sun, cloudy: Cloud, rain: CloudRain, snow: Snowflake, fog: CloudFog,
};

function pickWeather(branch: Branch): WeatherKind {
  return branch.weathers[Math.floor(Math.random() * branch.weathers.length)] ?? "sunny";
}
function phaseOf(hour: number): { label: string; Icon: typeof Sun } {
  if (hour < 11) return { label: "上午", Icon: Sun };
  if (hour < 14) return { label: "中午", Icon: Sun };
  if (hour < 17.2) return { label: "下午", Icon: Sun };
  if (hour < 18.8) return { label: "夕陽", Icon: Sunset };
  if (hour < 19.7) return { label: "黃昏", Icon: Sunset };
  return { label: "夜晚", Icon: Moon };
}
function branchThemeOf(b: Branch) {
  // 說話泡泡文字一律中文（場景內豐富的客人／職位台詞），發音維持
  // 當地城市國家語言（見 gameAudio.speakBubble）。
  return {
    branchId: b.id, city: b.city, style: b.style, accent: b.accent,
    secondary: b.secondary, wall: b.wall, landmark: b.landmark, decor: b.decor,
  };
}
function displayTemp(branch: Branch, hour: number, weather: WeatherKind): number {
  const dayCurve = Math.sin(Math.max(0, Math.min(1, (hour - 9) / 12)) * Math.PI) * 4 - 2.5;
  const adj = weather === "sunny" ? 1 : weather === "rain" ? -2 : weather === "snow" ? -5 : weather === "fog" ? -1 : 0;
  return Math.round(branch.baseTemp + dayCurve + adj);
}

// 面板錯誤邊界：任一功能面板渲染出錯時只顯示該面板的錯誤與關閉鈕，
// 遊戲本體與存檔不受影響，不再整頁白屏閃退（例如選物流送貨）。
class PanelErrorBoundary extends Component<
  { panelKey: string; onClose: () => void; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override componentDidUpdate(prev: { panelKey: string }) {
    if (prev.panelKey !== this.props.panelKey && this.state.failed) {
      this.setState({ failed: false });
    }
  }
  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="rounded-3xl bg-white p-5 text-center shadow-sm" role="alert">
        <p className="text-base font-black text-[#17171c]">這個功能暫時打不開</p>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
          載入時發生錯誤，遊戲進度與存檔沒有受影響。關閉後重新開啟一次，
          或先使用其他功能。
        </p>
        <button type="button" aria-label="關閉出錯的面板回到遊戲"
          onClick={this.props.onClose}
          className="mt-3 w-full rounded-2xl bg-[#17171c] py-3 font-black text-white">
          關閉面板，回到遊戲
        </button>
      </div>
    );
  }
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<SceneApi | null>(null);
  const gameRef = useRef<GameState>(defaultGame());
  const clockRef = useRef(9 * 60); // minutes
  const todayRef = useRef<TodayStats>(emptyToday());
  // 開選單／暫停時整個遊戲時間一起停；工作站體驗期間照常營業。
  const heldRef = useRef(false);
  const lastTickMsRef = useRef(Date.now());
  // 光影預覽只改畫面，不動時鐘與天氣（ticks = 關閉面板後還要顯示幾個 tick）
  const previewRef = useRef<{ hour?: number; weather?: WeatherKind; ticks: number } | null>(null);
  const solvingRef = useRef<{ shift: string; /* 分店＋班別 */ checkout: number | null; stock: number | null }>(
    { shift: "", checkout: null, stock: null });
  const challengeRef = useRef<ChallengeState | null>(null);
  const [closedDay, setClosedDay] = useState(false);
  const [rescue, setRescue] = useState<RescueOption[] | null>(null);
  const [bottleneckOpen, setBottleneckOpen] = useState(false);
  // 這台裝置載入或上次存檔時的版本；伺服器版本不同就代表別的裝置存過
  const saveBaseRef = useRef<string | null>(null);
  const unconfirmedSavesRef = useRef<string[]>([]); // 送出後沒收到回覆的存檔，可能其實已寫入
  const saveBlockedRef = useRef(false);
  const overwriteSaveRef = useRef(false);
  const [saveConflict, setSaveConflict] = useState<null | {
    remote: { day: number; money: number; branchCount: number; updatedAt: string } | null;
  }>(null);
  const choosingSlotRef = useRef(false);
  const sizeWarnedDayRef = useRef(0); // 存檔空間提醒，每個營業日最多一次
  const [staffChoice, setStaffChoice] = useState<null | {
    ids: string[]; title: string;
    now: { onDuty: number; wages: number; gross: number; net: number };
    options: { mode: StaffingMode; moved: number; hire: number; onDuty: number; wages: number; gross: number; net: number }[];
  }>(null);
  const staffChoiceDoneRef = useRef<object | null>(null);
  const movedTodayRef = useRef(new Set<string>()); // 今天已因調職加過心情的人
  const confirmedRef = useRef<object | null>(null); // 同一個確認視窗只執行一次
  const [confirmAction, setConfirmAction] = useState<null | { title: string; body: string; onYes: () => void }>(null);
  const startedRef = useRef(false);
  const dayEndRef = useRef(false);
  const restingRef = useRef<Set<number>>(new Set());
  // 輪流休息排程狀態：restCoverRef 是「休息者 -> 代班留守者」（崗位
  // 只有 1 人時才需要代班），restStartedRef 記休息開始的絕對分鐘
  // （day*1440+時鐘分鐘），restPriorityRef 是玩家手動指定要先休息
  // 但當下被休息室額滿／崗位留守擋下的人，排程會優先安排。
  const restCoverRef = useRef<Map<number, number>>(new Map());
  const restStartedRef = useRef<Map<number, number>>(new Map());
  const restPriorityRef = useRef<Set<number>>(new Set());
  // 疲勞／輪休通知節流：多人先後輪休只彙總成一則，避免整天洗版。
  const restToastRef = useRef({ lastTick: -999, key: "" });
  const interactCooldownRef = useRef<Map<string, number>>(new Map());
  const taskRef = useRef<RoleTaskDef | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const lastCoinRef = useRef(0);

  const [version, setVersion] = useState(0);
  const bump = useCallback(() => setVersion((v) => v + 1), []);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [panelHistory, setPanelHistory] = useState<Panel[]>([]);
  const [workstation, setWorkstation] = useState<null | { role: WorkstationRole; taskTitle: string }>(null);
  const [selectedStaffId, setSelectedStaffId] = useState<number | null>(null);
  const [nearId, setNearId] = useState<string | null>(null);
  const [zoneId, setZoneId] = useState<ZoneId>("entrance");
  const zoneIdRef = useRef<ZoneId>("entrance");
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);
  const [noticeHistory, setNoticeHistory] = useState<{
    id: number; text: string; at: string;
    staffId?: number; staffName?: string; kind?: "slack" | "diligent";
  }[]>([]);
  const [hrFocusNonce, setHrFocusNonce] = useState(0); // 通知點選員工後捲到該員工獎懲區
  const conductNotifiedRef = useRef<Set<string>>(new Set());
  const [noticeUnread, setNoticeUnread] = useState(0);
  const panelRef = useRef<Panel>(null);
  const [daySummary, setDaySummary] = useState<null | {
    sales: number; customers: number; wages: number; branchIncome: number; factoryOutput: number; profit: number;
    hqOutput: number; hqOpsCost: number;
    weeklySettled: boolean; weeklyProfit: number; weeklyPayroll: number; weeklyBenefits: number; weeklyOps: number; nextSettlementDay: number;
    weeklyReportHeadline: string; liveCash: number; stillBrowsing: number; soldOut: number; branchUnits: number; lateDeduct: number;
  }>(null);
  const [role, setRole] = useState<RoleId>("boss"); // 開始遊戲的原角色就是 G-Dragon 老闆本人
  const [task, setTask] = useState<RoleTaskDef | null>(null);
  const [muted, setMuted] = useState(false);
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() => loadAudioSettings());
  const audioSettingsRef = useRef(audioSettings);
  audioSettingsRef.current = audioSettings;
  const lastDoorChimeRef = useRef(0);
  const workstationRef = useRef<null | { role: WorkstationRole; taskTitle: string }>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [startConfirmReset, setStartConfirmReset] = useState<SaveSlot | null>(null);
  const [confirmRestore, setConfirmRestore] = useState<SaveSlot | null>(null);
  const [startError, setStartError] = useState("");
  const [activeSlot, setActiveSlot] = useState<SaveSlot | null>(null);
  const activeSlotRef = useRef<SaveSlot | null>(null);
  // 選擇存檔不用選擇人名，直接點選即可：身分由伺服器自動辨識
  // （擁有者 = Sunny、Hu 的 Muse ID = Hu）。玩對方的存檔仍是暫時
  // 測試遊玩——不自動存檔、手動存檔先詢問。辨識不到身分（公開分享
  // 連結訪客）只能暫時遊玩，伺服器與畫面都不允許寫入任一存檔。
  const [guestMode, setGuestMode] = useState(false);
  const guestRef = useRef(false);
  const [unknownGuestMode, setUnknownGuestMode] = useState(false);
  const unknownGuestRef = useRef(false);
  const [sceneError, setSceneError] = useState("");
  // 換店載入圖片時的過場；最少顯示半秒避免閃一下，最多 8 秒一定收起
  const [loadingCity, setLoadingCity] = useState("");
  const [travelCity, setTravelCity] = useState("");
  useEffect(() => {
    if (loadingCity) setTravelCity(loadingCity);
    const timer = window.setTimeout(() => setTravelCity(""), loadingCity ? 8000 : 500);
    return () => window.clearTimeout(timer);
  }, [loadingCity]);
  const [confirmManualSave, setConfirmManualSave] = useState(false);
  const pendingSwitchRef = useRef(false);
  const [expandedBranch, setExpandedBranch] = useState<string | null>(null);
  // 宣傳管理多選分店：null = 尚未選過，預設只選目前所在分店，避免一進
  // 頁面就誤投全部分店；之後保留玩家勾選的組合。
  const [promoSelected, setPromoSelected] = useState<string[] | null>(null);
  // 代言人依地區城市選擇：先在宣傳頁依地區（台灣／亞洲／歐洲…）點選
  // 城市，再勾選該城市當地人氣明星（不同城市名單不同），可多選同時
  // 簽約，不必先前往該分店。endorseBranchId = 目前正在挑代言人的城市
  // （null = 目前所在分店）；勾選以「分店:姓名」保存，可跨城市累積勾選
  // 後一次簽約。
  const [endorseBranchId, setEndorseBranchId] = useState<string | null>(null);
  const [celebSelected, setCelebSelected] = useState<string[]>([]);
  const panelScrollRef = useRef<HTMLDivElement>(null);
  const [expandedCampus, setExpandedCampus] = useState<string | null>(null);
  // 企業管理系統：詳細說明改點選列出，預設全部收起，點哪一項才展開哪一項。
  const [hqExpanded, setHqExpanded] = useState<string | null>(null);
  const loadedRef = useRef(false); // true once the chosen slot's save is loaded
  const dirtyRef = useRef(false); // unsaved progress waiting for saveSoon
  const dirtyVersionRef = useRef(0);
  const savedVersionRef = useRef(0);
  const saveInFlightRef = useRef(false);
  const saveAgainRef = useRef(false);
  const savePromiseRef = useRef<Promise<boolean> | null>(null);
  const saveErrorAtRef = useRef(0);
  const [showHelp, setShowHelp] = useState(false);
  const [experience, setExperience] = useState<null | { id: string; name: string; verb: string; instructions: string; effect: string }>(null);
  const [mode, setMode] = useState<"manager" | "customer">("manager");
  const [rated, setRated] = useState(0);
  const napTimerRef = useRef<number | null>(null);
  const [customerNear, setCustomerNear] = useState(false);
  const [dialogue, setDialogue] = useState<null | { line: string; sub?: string }>(null);
  interface ActiveIncident { type: IncidentType; cityEvent?: { defId: string; branchId: string; city: string } }
  const [incident, setIncident] = useState<null | ActiveIncident>(null);
  const incidentRef = useRef<null | ActiveIncident>(null);
  const deliveryOrderTimerRef = useRef(75); // seconds until the next ambient online-shopping order
  const incidentBagRef = useRef<IncidentType[]>([]);
  // utility / disaster effects with expiry timestamps (ms)
  const effectsRef = useRef<{ powerUntil: number; waterUntil: number; typhoonUntil: number }>(
    { powerUntil: 0, waterUntil: 0, typhoonUntil: 0 });
  const [weather, setWeather] = useState<WeatherKind>("sunny");
  const weatherRef = useRef<WeatherKind>("sunny");
  const weatherTimerRef = useRef(55); // seconds until the city weather shifts
  const [staffBranchId, setStaffBranchId] = useState("taipei");
  const [designForm, setDesignForm] = useState({ title: "", category: "沙發", color: "北歐原木", size: "標準尺寸", budget: 15000, desc: "" });
  const [deliveryForm, setDeliveryForm] = useState<{ channel: DeliveryChannel; productId: string; qty: number; cod: boolean }>(
    { channel: "online", productId: "sofa3", qty: 1, cod: true });
  const [designError, setDesignError] = useState("");
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [interviewRole, setInterviewRole] = useState<RoleId>("security");
  const [asked, setAsked] = useState<Record<string, string[]>>({});
  const [meal, setMeal] = useState<MealOrder | null>(null);
  const [mystery, setMystery] = useState<null | { phase: "visiting" | "report"; report?: MysteryReport }>(null);
  const mysteryRef = useRef<null | { phase: "visiting" | "report"; report?: MysteryReport }>(null);
  mysteryRef.current = mystery;
  const mysteryTimerRef = useRef(100); // seconds until the mystery shopper arrives
  const mysteryVisitRef = useRef(0);   // seconds left of the visit
  const mealRef = useRef<MealOrder | null>(null);
  mealRef.current = meal;
  const thiefAutoRef = useRef<((caught: boolean) => void) | null>(null);
  const mutedRef = useRef(false);
  mutedRef.current = muted;

  const toast = useCallback((input: string) => {
    const text = input.length > 500 ? `${input.slice(0, 500)}…` : input;
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-1), { id, text }]);
    setNoticeHistory((h) => [{ id, text, at: new Date().toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" }) }, ...h].slice(0, 60));
    if (panelRef.current !== "notices") setNoticeUnread((n) => Math.min(99, n + 1));
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600);
  }, []);
  // 員工行為通知（偷懶／認真）：通知歷史保留員工連結，點選直接開
  // 該員工的人事資訊獎懲，不用再去名冊裡找人。
  const toastStaff = useCallback((text: string, staffId: number, staffName: string, kind: "slack" | "diligent") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-1), { id, text }]);
    setNoticeHistory((h) => [{
      id, text, staffId, staffName, kind,
      at: new Date().toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" }),
    }, ...h].slice(0, 60));
    if (panelRef.current !== "notices") setNoticeUnread((n) => Math.min(99, n + 1));
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5200);
  }, []);

  const beep = useCallback((freq: number, dur = 0.12, type: OscillatorType = "sine", gain = 0.05) => {
    if (mutedRef.current) return;
    gameAudio.tone(freq, dur, type, gain);
  }, []);

  // 聲音設定（音樂／音效／語音／音量）同步到聲音引擎並存本機
  useEffect(() => { gameAudio.setSettings(audioSettings); }, [audioSettings]);
  useEffect(() => { gameAudio.setMuted(muted); }, [muted]);
  const updateAudio = (patch: Partial<AudioSettings>) => {
    gameAudio.unlock();
    const prev = audioSettingsRef.current;
    const next: AudioSettings = {
      ...prev,
      ...patch,
      volume: patch.volume === undefined ? prev.volume
        : Number.isFinite(patch.volume) ? Math.min(1, Math.max(0, patch.volume)) : prev.volume,
    };
    audioSettingsRef.current = next;
    setAudioSettings(next);
    if (patch.music && startedRef.current) gameAudio.playBranchMusic(gameRef.current.branchId);
    if (patch.voice && startedRef.current) {
      window.setTimeout(() => gameAudio.speakRandom(gameRef.current.branchId, "staff", true), 150);
    }
    if (patch.sfx) window.setTimeout(() => gameAudio.sfx("ding"), 60);
  };

  const reportSaveError = useCallback((error: unknown) => {
    const now = Date.now();
    if (now - saveErrorAtRef.current < 30000) return;
    saveErrorAtRef.current = now;
    const message = error instanceof Error ? error.message : "";
    toast(message.includes("存檔保護") || message.includes("存檔衝突") || message.includes("訪客") || message.includes("存檔資料")
      ? message
      : "存檔失敗：目前進度尚未保存，請檢查網路後到「經營總覽」按手動存檔。");
  }, [toast]);

  // Serialised saves: at most one request in flight. Changes made while a
  // save is running bump dirtyVersion and are saved again afterwards, so an
  // older request can never overwrite newer progress or clear dirty early.
  const requestSaveNow = useCallback((options?: { allowGuestManual?: boolean }): Promise<boolean> => {
    const slot = activeSlotRef.current;
    if (!loadedRef.current || !slot || unknownGuestRef.current) return Promise.resolve(false);
    if (guestRef.current && !options?.allowGuestManual) return Promise.resolve(false);
    if (saveBlockedRef.current && !overwriteSaveRef.current) return Promise.resolve(false);
    if (saveInFlightRef.current) {
      saveAgainRef.current = true;
      return savePromiseRef.current ?? Promise.resolve(false);
    }
    const run = async (): Promise<boolean> => {
      saveInFlightRef.current = true;
      try {
        for (;;) {
          saveAgainRef.current = false;
          const versionAtSave = dirtyVersionRef.current;
          const stateJson = serializeGameState(gameRef.current);
          const stamp = dayStampOf(gameRef.current);
          const clockAtSave = clockRef.current;
          const todayAtSave: TodayStats = {
            ...todayRef.current, jobs: { ...todayRef.current.jobs }, solved: [...todayRef.current.solved],
          };
          if (!stateJson) {
            reportSaveError(new Error("員工人數太多，存檔放不下，尚未保存！請到「員工集中管理」精簡備用人力，再手動存檔。"));
            return false;
          }
          if (gameRef.current.staff.length > STAFF_WARN_COUNT && sizeWarnedDayRef.current !== gameRef.current.day) {
            sizeWarnedDayRef.current = gameRef.current.day;
            toast(`全公司 ${gameRef.current.staff.length} 人，快到存檔上限 ${STAFF_SAVE_SAFETY_LIMIT} 人。超過會無法存檔，請先到「員工集中管理」精簡備用人力，暫停招募。`);
          }
          // 當天時刻只存在這台裝置，不寫進存檔；玩對方存檔時不記錄。
          if (!guestRef.current) saveDayProgress(slot, stamp, clockAtSave, todayAtSave);
          try {
            const r = await api.saveGame({
              slot, stateJson, baseUpdatedAt: saveBaseRef.current, overwrite: overwriteSaveRef.current || undefined,
            });
            saveBaseRef.current = r.updatedAt;
            unconfirmedSavesRef.current = [];
            overwriteSaveRef.current = false;
            saveBlockedRef.current = false;
            savedVersionRef.current = versionAtSave;
            if (!guestRef.current) confirmDayProgress(slot, stamp);
            if (dirtyVersionRef.current === versionAtSave) dirtyRef.current = false;
            setSavedAt(new Date(r.updatedAt).toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" }));
          } catch (error) {
            const overwriting = overwriteSaveRef.current;
            overwriteSaveRef.current = false;
            if (!(error instanceof Error && error.message.includes("存檔衝突"))) {
              // 可能已寫入、只是沒收到回覆：記下內容，下次衝突時比對
              unconfirmedSavesRef.current = [...unconfirmedSavesRef.current.slice(-2), stateJson];
              reportSaveError(error);
              return false;
            }
            try {
              const remote = (await api.getSave({}))[slot];
              if (remote.stateJson && unconfirmedSavesRef.current.includes(remote.stateJson)) {
                saveBaseRef.current = remote.updatedAt; // 就是這台剛才送出的那一份
                unconfirmedSavesRef.current = [];
                overwriteSaveRef.current = overwriting;
                continue;
              }
              saveBaseRef.current = remote.updatedAt;
              saveBlockedRef.current = true;
              setSaveConflict({ remote: remote.summary && remote.updatedAt
                ? { ...remote.summary, updatedAt: remote.updatedAt } : null });
            } catch {
              reportSaveError(error);
            }
            return false;
          }
          if (!saveAgainRef.current &&
              (dirtyVersionRef.current === versionAtSave || guestRef.current)) return true;
        }
      } finally {
        saveInFlightRef.current = false;
        savePromiseRef.current = null;
      }
    };
    const promise = run();
    savePromiseRef.current = promise;
    return promise;
  }, [reportSaveError]);

  const saveSoon = useCallback(() => {
    // Never save before a slot is chosen and its save loaded: the in-memory
    // default game would overwrite real progress (in the wrong slot).
    const slot = activeSlotRef.current;
    if (!loadedRef.current || !slot) return;
    dirtyVersionRef.current += 1;
    dirtyRef.current = true;
    // Guest test-play marks unsaved changes so leaving can ask, but never
    // autosaves. Unknown share-link guests cannot write at all.
    if (guestRef.current || unknownGuestRef.current) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => { void requestSaveNow(); }, 2500);
  }, [requestSaveNow]);

  // Best-effort flush when the page is hidden/closed. Periodic autosave is
  // the durable safety net because browsers do not guarantee pagehide work.
  useEffect(() => {
    const flush = () => {
      if (guestRef.current || unknownGuestRef.current || !loadedRef.current ||
          !dirtyRef.current || !startedRef.current || !activeSlotRef.current) return;
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      void requestSaveNow();
    };
    const onVisibility = () => { if (document.visibilityState === "hidden") flush(); };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
    };
  }, [requestSaveNow]);

  const addXp = useCallback((amount: number) => {
    const g = gameRef.current;
    g.xp += amount;
    const need = g.level * 120;
    if (g.xp >= need) {
      g.xp -= need;
      g.level += 1;
      const bonus = 3000 * g.level;
      g.money += bonus;
      toast(`店鋪升級到 Lv.${g.level}！獎勵 ${fmt(bonus)}，客流量增加！`);
      gameAudio.sfx("levelup");
    }
  }, [toast, beep]);

  // ---- load save ----
  // Both slots are fetched for the start screen, but nothing is loaded into
  // the game (and nothing can be saved) until the player picks a slot.
  const saveQuery = useQuery({ queryKey: ["save"], queryFn: () => api.getSave({}) });
  const applySaveState = (stateJson: string): boolean => {
    try {
      const parsed: unknown = JSON.parse(stateJson);
      const sanitized = sanitizeGameState(parsed);
      if (!sanitized) return false;
      gameRef.current = sanitized;
      clearRestState();
      bump();
      return true;
    } catch {
      return false;
    }
  };

  // Panel navigation with a back stack: every menu option opens a page that
  // can return to the previous page (回到上一頁).
  const navigatePanel = (next: Panel) => {
    setPanelHistory((h) => [...h.slice(-7), panel]);
    setPanel(next);
  };
  const backPanel = () => {
    const previous = panelHistory[panelHistory.length - 1] ?? "menu";
    setPanelHistory(panelHistory.slice(0, -1));
    setPanel(previous);
  };
  const closePanel = () => { setPanel(null); setPanelHistory([]); };

  // ---- 員工輪流休息排程 ----
  // 規則：休息室每個工作地點（分店／工廠／總部各一間）同時最多
  // REST_ROOM_CAPACITY（10）人；每個崗位至少 1 人留守——崗位還有
  // 其他同事值班時可直接去休息，崗位只有本人時必須先安排同地點
  // 同事代班留守（總部限同部門），代班者最多代 1 個崗位且代班
  // 期間不能自己去休息。排不進去的人留在佇列，下一輪自動補上。
  const clearRestState = useCallback(() => {
    restingRef.current.clear();
    restCoverRef.current.clear();
    restStartedRef.current.clear();
    restPriorityRef.current.clear();
  }, []);
  const endRest = useCallback((id: number) => {
    const wasResting = restingRef.current.has(id);
    restingRef.current.delete(id);
    restCoverRef.current.delete(id);
    restStartedRef.current.delete(id);
    restPriorityRef.current.delete(id);
    if (wasResting) {
      const st = gameRef.current.staff.find((x) => x.id === id);
      if (st) st.workedSinceBreak = 0;
    }
    // 若離開的人正是某位休息者的代班留守者（開除／停職／改班），
    // 把休息者叫回崗位，確保該崗位不空缺。
    for (const [restId, coverId] of [...restCoverRef.current]) {
      if (coverId === id) {
        restingRef.current.delete(restId);
        restCoverRef.current.delete(restId);
        restStartedRef.current.delete(restId);
        const resting = gameRef.current.staff.find((x) => x.id === restId);
        if (resting) resting.workedSinceBreak = 0;
      }
    }
  }, []);
  const restRoomCount = useCallback((branchId: string): number =>
    gameRef.current.staff.filter(
      (st) => st.branchId === branchId && restingRef.current.has(st.id)).length, []);
  const coveringRestId = useCallback((coverId: number): number | undefined => {
    for (const [restId, cid] of restCoverRef.current) if (cid === coverId) return restId;
    return undefined;
  }, []);
  const postLabelOf = useCallback((st: Staff): string =>
    st.branchId === "taipei-hq"
      ? (st.dept ?? ROLES.find((r) => r.id === st.role)?.name ?? st.role)
      : (ROLES.find((r) => r.id === st.role)?.name ?? st.role), []);
  const tryStartRest = useCallback((st: Staff):
    | { ok: true; cover: Staff | null }
    | { ok: false; reason: "full" | "cover" | "covering" | "offduty"; message: string } => {
    const g = gameRef.current;
    const hour = clockRef.current / 60;
    if (restingRef.current.has(st.id)) return { ok: true, cover: null };
    if (!shiftOnDuty(st.shift, hour))
      return { ok: false, reason: "offduty", message: `${st.name} 目前不在值班時段，不需要進休息室。` };
    const covering = coveringRestId(st.id);
    if (covering !== undefined) {
      const resting = g.staff.find((x) => x.id === covering);
      return { ok: false, reason: "covering",
        message: `${st.name} 正在代班留守${resting ? ` ${resting.name} 的` : ""}${postLabelOf(st)}崗位，等對方休息回來才能輪到他休息。` };
    }
    if (restRoomCount(st.branchId) >= REST_ROOM_CAPACITY)
      return { ok: false, reason: "full",
        message: `休息室已滿（同時最多 ${REST_ROOM_CAPACITY} 人），${st.name} 已排入輪休佇列，有空位會自動安排。` };
    const postKey = staffPostKey(st);
    const postMatesOnDuty = g.staff.filter((x) =>
      x.id !== st.id && staffPostKey(x) === postKey &&
      shiftOnDuty(x.shift, hour) && !restingRef.current.has(x.id) && coveringRestId(x.id) === undefined);
    // 客人要靠這些崗位才能往下走：同時最多三分之一的人休息，其餘排隊輪流
    if (FRONT_POSTS.has(st.role) && postMatesOnDuty.length > 0) {
      const away = g.staff.filter((x) => staffPostKey(x) === postKey && shiftOnDuty(x.shift, hour) && restingRef.current.has(x.id)).length;
      if (away >= Math.max(1, Math.floor((postMatesOnDuty.length + 1 + away) / 3)))
        return { ok: false, reason: "cover", message: `${postLabelOf(st)}已有 ${away} 人在休息，等他們回來再輪到 ${st.name}。` };
    }
    let cover: Staff | null = null;
    if (postMatesOnDuty.length === 0) {
      // 崗位只有本人：找同地點同事代班留守（總部限同部門，部門
      // 至少留 1 位本部門同事）。代班者不能正在休息、不能已代班。
      cover = g.staff
        .filter((x) => x.id !== st.id && x.branchId === st.branchId &&
          (st.branchId !== "taipei-hq" || x.dept === st.dept) &&
          shiftOnDuty(x.shift, hour) && !restingRef.current.has(x.id) &&
          coveringRestId(x.id) === undefined &&
          // 銷售與收銀不調去代別人的班；其他前線的人只代前線，自己崗位只剩他一人時也不能走
          x.role !== "sales" && x.role !== "cashier" &&
          (!FRONT_POSTS.has(x.role) || FRONT_POSTS.has(st.role) && g.staff.some((y) => y.id !== x.id && staffPostKey(y) === staffPostKey(x) &&
            shiftOnDuty(y.shift, hour) && !restingRef.current.has(y.id) && coveringRestId(y.id) === undefined)))
        .sort((a, b) =>
          Number(FRONT_POSTS.has(a.role)) - Number(FRONT_POSTS.has(b.role)) ||
          Number(b.zone === st.zone) - Number(a.zone === st.zone) ||
          b.energy - a.energy ||
          (a.workedSinceBreak ?? 0) - (b.workedSinceBreak ?? 0))[0] ?? null;
      if (!cover)
        return { ok: false, reason: "cover",
          message: `${postLabelOf(st)}崗位目前只有 ${st.name} 一人留守，且沒有同事可代班，已排入輪休佇列，等有人能代班再安排休息，確保崗位不空缺。` };
    }
    restingRef.current.add(st.id);
    restStartedRef.current.set(st.id, g.day * 1440 + clockRef.current);
    if (cover) restCoverRef.current.set(st.id, cover.id);
    restPriorityRef.current.delete(st.id);
    return { ok: true, cover };
  }, [coveringRestId, postLabelOf, restRoomCount]);
  const isBreakDue = useCallback((st: Staff): boolean =>
    restPriorityRef.current.has(st.id) ||
    (st.workedSinceBreak ?? 0) >= BREAK_DUE_WORKED_MINUTES ||
    st.energy <= BREAK_DUE_ENERGY, []);
  // 每遊戲分鐘跑一輪：到點（連續值班滿 150 分鐘或體力 <=58）的
  // 員工依體力低、連續值班久優先排入休息室，受 10 人上限與崗位
  // 留守規則約束；排不進去的留在佇列下一輪再試。
  const scheduleRestRotation = useCallback((): { admitted: Staff[]; waiting: Staff[] } => {
    const g = gameRef.current;
    const hour = clockRef.current / 60;
    const candidates = g.staff
      .filter((st) => shiftOnDuty(st.shift, hour) && !restingRef.current.has(st.id) && isBreakDue(st))
      .sort((a, b) =>
        Number(restPriorityRef.current.has(b.id)) - Number(restPriorityRef.current.has(a.id)) ||
        a.energy - b.energy ||
        (b.workedSinceBreak ?? 0) - (a.workedSinceBreak ?? 0) ||
        a.id - b.id);
    const admitted: Staff[] = [];
    const waiting: Staff[] = [];
    for (const st of candidates) {
      const result = tryStartRest(st);
      if (result.ok) admitted.push(st);
      // 正在代班留守的人不算排隊等待：等休息者回來後下一輪再安排。
      else if (result.reason !== "covering") waiting.push(st);
    }
    return { admitted, waiting };
  }, [isBreakDue, tryStartRest]);

  // ---- derived helpers (read refs) ----
  // 客流因子歸因：把客流量拆成基礎值與每個乘數因子（天氣／售價／
  // 宣傳／代言／口碑／災害／公司品牌），營運部數據規劃師用它找出
  // 「店內客人流量減少原因」並記錄在每日營運報告與儀表板。
  // footfall() 本身的數值與舊公式完全相同。
  /** 這個人現在實際站哪個職位：代班時算在休息者的崗位 */
  const postRole = useCallback((st: Staff): RoleId => {
    const restId = st.branchId === "taipei-hq" ? undefined : coveringRestId(st.id);
    return (restId !== undefined && gameRef.current.staff.find((x) => x.id === restId)?.role) || st.role;
  }, [coveringRestId]);
  const footfallBreakdown = useCallback(() => {
    const g = gameRef.current;
    const up = g.upgrades;
    const now = Date.now();
    const factors: { id: string; label: string; mult: number; note: string }[] = [];
    const add = (id: string, label: string, mult: number, note: string) =>
      factors.push({ id, label, mult, note });
    if (effectsRef.current.typhoonUntil > now)
      add("typhoon", "颱風影響", 0.35, "颱風期間客人大幅減少，等颱風遠離自動恢復");
    if (effectsRef.current.powerUntil > now)
      add("power", "停電影響", 0.55, "停電讓賣場燈光與收銀受影響，客人減少");
    if (effectsRef.current.waterUntil > now)
      add("water", "停水影響", 0.88, "停水影響餐廳與廁所，客人停留意願下降");
    const herePromo = g.branchPromos[g.branchId];
    if (herePromo) {
      if (herePromo.tvUntilDay >= g.day) add("tv", "電視廣告", 1.35, "電視 CM 檔期中，客流 +35%");
      if (herePromo.internetUntilDay >= g.day) add("internet", "網路廣告", 1.2, "網路廣告檔期中，客流 +20%");
      if (herePromo.billboardUntilDay >= g.day) add("billboard", "廣告牌", 1.25, "路邊廣告牌檔期中，客流 +25%");
    }
    const weatherMult = { sunny: 1.08, cloudy: 1, rain: 0.82, snow: 0.78, fog: 0.88 }[weatherRef.current];
    add("weather", `當地天氣（${WEATHER_LABEL[weatherRef.current]}）`, weatherMult,
      weatherMult < 1 ? "雨／雪／霧天出門購物的人變少，天氣轉好會回升"
        : weatherMult > 1 ? "晴天出門購物的人多" : "天氣對客流影響中性");
    if (g.mysteryBuffUntilDay >= g.day)
      add("mystery", "神秘顧客口碑", g.mysteryBuffMult,
        g.mysteryBuffMult < 1 ? "媒體評分偏低，口碑效應拉低客流" : "媒體好評帶來口碑客流");
    const hereSetting = g.branchSettings[g.branchId];
    const quality = brandQuality(hereSetting?.renovation ?? 0, g.pr.reputation);
    const priceMult = priceTraffic(hereSetting?.price ?? 1, quality);
    add("price", `本店售價（${["平價", "標準", "精品"][hereSetting?.price ?? 1]}）`, priceMult,
      priceMult < 1 ? `精品單筆金額較高，但客人較少；目前精品條件 ${Math.round(quality * 100)}%，升級裝潢與聲譽可拉回客人`
        : priceMult > 1 ? "平價拉高進店客流，但毛利較薄、補貨與結帳壓力較大" : "標準售價，客流中性");
    if (hereSetting?.promo) {
      const here = g.staff.filter((st) => st.branchId === g.branchId);
      const perShift = Math.min(here.filter((st) => st.shift === "morning").length,
        here.filter((st) => st.shift === "evening").length);
      const lift = promoLift(perShift);
      add("localPromo", "在地宣傳", lift, promoStaffFit(perShift) < 1
        ? `每班只有 ${perShift} 人接待，宣傳效果只發揮 ${Math.round(promoStaffFit(perShift) * 100)}%`
        : "人手充足，在地宣傳效果完整發揮");
    }
    const seasonNow = seasonOf(g.day);
    if (seasonNow.festival)
      add("season", `${seasonNow.season.name}・城市活動週`, FESTIVAL_TRAFFIC,
        `${seasonNow.season.theme}熱賣中，記得備足庫存`);
    const activeStars = (g.endorsements[g.branchId] ?? []).filter((e) => e.untilDay >= g.day).length;
    if (activeStars)
      add("endorsement", `明星代言（${activeStars} 位）`,
        1 + Math.min(0.54, activeStars * 0.18), "當地明星代言廣告拉高客流（上限 +54%）");
    const companyBoost = (g.company.stage === "listed" ? 1.15 : g.company.stage === "otc" ? 1.08 : 1)
      * (1 + (g.benefits.training ?? 0) * 0.02 + (g.benefits.travel ?? 0) * 0.015);
    add("company", "公司品牌與福利", companyBoost,
      g.company.stage === "private" ? "未上市，品牌曝光還沒放大；培訓／旅遊福利也能拉客流"
        : "上市上櫃品牌曝光與企業福利帶動客流");
    // 總部公關新聞部：聲譽拉高／拉低客流，待處理負面消息直接扣客流，
    // 正面消息效應期間再加成；數據規劃師報告會記錄這些因子。
    const reputationMult = 0.9 + g.pr.reputation / 500;
    add("reputation", `公司聲譽（公關新聞部・${Math.round(g.pr.reputation)} 分）`, reputationMult,
      reputationMult < 1 ? "聲譽偏低拉低客流：發布正面消息、處理負面消息可回升"
        : "聲譽良好帶來口碑客流，公關新聞部持續維護中");
    if (todayRef.current.traffic < 1)
      add("rush", "趕緊急訂單", todayRef.current.traffic, "人手在趕緊急大訂單，今天客流減少，明天恢復");
    if (g.pr.positiveUntilDay >= g.day)
      add("positiveNews", "正面消息效應", 1.08, "公關新聞部正面消息發布中，媒體曝光拉高客流 +8%");
    if (g.pr.pendingNegative.length) {
      const worstSeverity = Math.max(...g.pr.pendingNegative.map((n) => n.severity));
      add("negativeNews", `負面消息待處理（${g.pr.pendingNegative.length} 則）`,
        [1, 0.93, 0.86, 0.78][worstSeverity] ?? 0.86,
        "負面消息未處理前客人觀望減少；到總部企業管理／公司上市上櫃的公關新聞部處理");
    }
    const visiting = BRANCHES.find((b) => b.id === g.branchId);
    const branchBonus = visiting ? Math.min(2.2, visiting.dailyIncome / 16000) : 0;
    const baseParts = [
      { label: "基礎客流", value: 5 },
      { label: `店鋪等級 Lv.${g.level}`, value: g.level * 0.8 },
      { label: `廣告升級 Lv.${up.ads ?? 0}`, value: (up.ads ?? 0) * 1.4 },
      { label: `擴大經營 Lv.${up.expand ?? 0}`, value: (up.expand ?? 0) * 1.0 },
      { label: `顧客滿意度 ${Math.round(g.satisfaction)}%`, value: g.satisfaction / 28 },
      { label: `分店網絡 ${g.branches.length} 間`, value: (g.branches.length - 1) * 0.9 },
      { label: "本店市場規模", value: branchBonus },
    ];
    const base = baseParts.reduce((a, x) => a + x.value, 0);
    const mult = factors.reduce((a, f) => a * f.mult, 1);
    const value = Math.min(MAX_ARRIVALS, base * mult);
    // 成交率估算（與客人結帳判定同一公式）：客流進來後能不能成交，
    // 受值班覆蓋、庫存、展示升級、滿意度與災害影響。
    const hour = clockRef.current / 60;
    const period: Shift = hour < 15 ? "morning" : "evening";
    const onDutyStaff = g.staff.filter((st) =>
      st.branchId === g.branchId && st.shift === period && !restingRef.current.has(st.id));
    const avgSkill = onDutyStaff.length
      ? onDutyStaff.reduce((a, st) => a + (st.skill ?? 70), 0) / onDutyStaff.length : 70;
    const coverage = Math.min(1.25, (onDutyStaff.length / 10) * (0.75 + avgSkill / 280));
    const stockRatio = stockedShare(g);
    const utilityPenalty = (effectsRef.current.powerUntil > now ? 0.18 : 0)
      + (effectsRef.current.typhoonUntil > now ? 0.1 : 0);
    const conversionAt = (cover: number, stocked: number) => stockFactor(stocked) * Math.min(0.92,
      0.52 + cover * 0.22 + (g.upgrades.showroom ?? 0) * 0.035 +
      g.satisfaction / 600 - utilityPenalty);
    // 有銷售員介紹過的客人比較會買；自己逛的客人成交率略低
    const helpedCover = 1.25, selfCover = 1;
    const mean = (stocked: number) => conversionAt(helpedCover, stocked) * HELP_SHARE + conversionAt(selfCover, stocked) * (1 - HELP_SHARE);
    const conversion = mean(stockRatio);
    // 代班的人算在代班的職位；正在休息的人不算
    const doing = (role: RoleId) => onDutyStaff.filter((st) => postRole(st) === role);
    const cashiers = doing("cashier").length;
    const sellers = doing("sales"), salesPower = sellers.reduce((a, st) => a + servicePace(st.skill ?? 70), 0);
    const capacity = checkoutCapacity(cashiers, g.upgrades.selfcheckout ?? 0);
    const checkout = checkoutFactor(value * (1 - helpLoss(value, salesPower)), conversion, capacity);
    const flowInput = { arrivals: value, conversion, capacity, stockRatio, conversionStocked: mean(1), salesPower };
    return {
      cashiers, capacity, checkout, period, sellers: sellers.length, salesPower, helpLost: helpLoss(value, salesPower),
      buyRate: (helped: boolean) => ({ all: conversionAt(helped ? helpedCover : selfCover, 1), now: conversionAt(helped ? helpedCover : selfCover, stockRatio) }),
      losses: bottleneckLosses(flowInput), bottleneck: findBottleneck(flowInput),
      value, base, baseParts, factors, mult, activeStars,
      priceLevel: hereSetting?.price ?? 1, localPromoOn: Boolean(hereSetting?.promo),
      mediaActive: Boolean(herePromo && (herePromo.tvUntilDay >= g.day ||
        herePromo.internetUntilDay >= g.day || herePromo.billboardUntilDay >= g.day)),
      conversion, conversionStocked: flowInput.conversionStocked, coverage, onDutyCount: onDutyStaff.length, avgSkill, stockRatio,
      lowStockCount: INITIAL_PRODUCTS.filter((pr) => (g.stock[pr.id] ?? 0) <= 3).length,
    };
  }, []);
  const footfall = useCallback(() => footfallBreakdown().value, [footfallBreakdown]);
  // 輪到櫃檯的客人結帳。每一筆都來自店裡真的在排隊的客人。
  const sellOne = (tier: number): { converted: boolean; amount: number; productName: string } => {
    const g = gameRef.current;
    const none = { converted: false, amount: 0, productName: "" };
    const available = INITIAL_PRODUCTS.filter((p) => (g.stock[p.id] ?? 0) > 0);
    if (!available.length) return none;
    const weights = available.map((p) => demandWeight(g, p));
    let roll = Math.random() * weights.reduce((a, b) => a + b, 0);
    let product = available[0]!;
    for (let i = 0; i < available.length; i++) {
      roll -= weights[i]!;
      if (roll <= 0) { product = available[i]!; break; }
    }
    const qty = Math.min(g.stock[product.id] ?? 0, Math.random() < 0.22 ? 2 : 1);
    const ticket = PRICE_TICKET[tier as 0 | 1 | 2] ?? 1;
    const amount = Math.round(product.price * qty * ticket * (1 + (g.upgrades.variety ?? 0) * 0.06));
    g.stock[product.id] = Math.max(0, (g.stock[product.id] ?? 0) - qty);
    bookStoreRevenue(amount);
    g.totalSales += amount;
    todayRef.current.sales += amount;
    todayRef.current.converted += 1;
    addXp(3);
    const now = Date.now();
    if (now - lastCoinRef.current > 1400) { lastCoinRef.current = now; gameAudio.sfx("register"); }
    bump();
    saveSoon();
    return { converted: true, amount, productName: product.name };
  };
  const sellOneRef = useRef(sellOne);
  sellOneRef.current = sellOne;
  // 現場營業額：先記在本週帳本，今天打烊時轉成現金（見打烊結算）。
  const bookStoreRevenue = (amount: number): void => {
    const g = gameRef.current;
    g.weekly.pendingProfit += amount;
    g.weekly.weekRevenue += amount;
    todayRef.current.cash += amount;
  };
  // 總部營運部數據規劃師：營運部 6 人編制中專任分析的那一位
  // （主管之後的第二位成員），負責全方位數據分析與每日營運報告。
  const dataAnalyst = useCallback((): Staff | null => {
    const members = gameRef.current.staff.filter(
      (st) => st.branchId === "taipei-hq" && st.dept === "營運部");
    return members[1] ?? members[0] ?? null;
  }, []);


  // ---- 總部公關新聞部：正面消息吸引投資人／負面消息危機處理 ----
  const prMembers = useCallback(() => gameRef.current.staff.filter(
    (st) => st.branchId === "taipei-hq" && st.dept === "公關新聞部"), []);
  const prSkill = useCallback(() => {
    const members = prMembers();
    return members.length
      ? members.reduce((a, st) => a + (st.skill ?? 70), 0) / members.length : 70;
  }, [prMembers]);
  const pushPrLog = useCallback((kind: PrState["newsLog"][number]["kind"], title: string, detail: string) => {
    const g = gameRef.current;
    g.pr.newsLog = [{ day: g.day, kind, title, detail }, ...g.pr.newsLog].slice(0, 12);
  }, []);
  // 負面消息出現：立即扣聲譽／滿意度／股價，3 天內要處理，待處理
  // 期間客流下降（見 footfallBreakdown）。來源包含定期輿情、事件
  // 處理失敗、神秘顧客低分與滿意度低迷。
  const spawnNegativeNews = useCallback((source: string, severityBoost = 0) => {
    const g = gameRef.current;
    if (g.pr.pendingNegative.length >= 3) return null;
    const hasEndorsement = Object.values(g.endorsements)
      .some((list) => list.some((e) => e.untilDay >= g.day));
    const templates: { title: string; detail: string; severity: number }[] = [
      { title: "客人投訴影片在網路瘋傳", detail: "一段客人投訴服務態度的影片被大量轉發，網友質疑分店服務品質，媒體開始跟進報導。", severity: 2 },
      { title: "媒體質疑商品品質", detail: "媒體報導部分家具耐用度不如預期，要求公司說明品檢流程與售後保障。", severity: 2 },
      { title: "員工匿名爆料工時爭議", detail: "匿名員工向媒體爆料排班與休息安排，引發外界對勞動條件的討論。", severity: 2 },
      { title: "分店排隊動線被批評", detail: "客人抱怨結帳與餐廳排隊太久、動線混亂，負評在社群擴散。", severity: 1 },
      { title: "餐廳餐點品質遭負評", detail: "餐廳餐點被客人評為品質不穩定，美食帳號轉發負評。", severity: 1 },
      { title: "送貨延遲客訴增加", detail: "多位客人反映送貨到府延遲，客服電話被打爆，媒體詢問物流安排。", severity: 1 },
      ...(hasEndorsement ? [{ title: "代言人言行引發討論", detail: "代言明星的公開言行引發網友討論，品牌是否受牽連成為媒體焦點。", severity: 2 }] : []),
      ...(g.company.stage !== "private" ? [
        { title: "市場傳言股價波動", detail: "市場出現公司擴張過快的傳言，投資人觀望，股價受壓。", severity: 2 },
        { title: "投資人質疑擴張速度", detail: "分析師質疑分店擴張速度與獲利品質，要求公司提出說明。", severity: 1 },
      ] : []),
      ...(g.satisfaction < 60 ? [{ title: "顧客滿意度低迷被媒體點名", detail: `顧客滿意度只有 ${Math.round(g.satisfaction)}%，媒體點名服務品質待改善。`, severity: 2 }] : []),
    ];
    const fresh = templates.filter((t) => !g.pr.pendingNegative.some((n) => n.title === t.title));
    const pool = fresh.length ? fresh : templates;
    const picked = pool[Math.floor(Math.random() * pool.length)]!;
    const severity = Math.max(1, Math.min(3, picked.severity + severityBoost
      + (Math.random() < 0.18 ? 1 : 0)));
    const news = {
      id: `neg-${g.day}-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
      title: picked.title, detail: picked.detail, severity,
      day: g.day, deadlineDay: g.day + 3, source,
    };
    g.pr.pendingNegative = [news, ...g.pr.pendingNegative].slice(0, 5);
    g.pr.reputation = Math.max(0, g.pr.reputation - 3 * severity);
    g.pr.investorInterest = Math.max(0, g.pr.investorInterest - 2 * severity);
    g.satisfaction = Math.max(0, g.satisfaction - severity);
    if (g.company.stage !== "private") {
      g.company.sharePrice = Math.max(2, Math.round(g.company.sharePrice * (1 - 0.02 * severity) * 100) / 100);
      g.company.priceHistory = [...g.company.priceHistory.slice(-29), g.company.sharePrice];
    }
    g.pr.nextNegativeDay = g.day + 6 + Math.floor(Math.random() * 6);
    pushPrLog("negative", news.title,
      `嚴重度 ${severity}・${source}・請在第 ${news.deadlineDay} 天前到公關新聞部處理，逾期聲譽與股價再跌。`);
    toast(`【公關新聞部警報】負面消息：${news.title}（嚴重度 ${severity}）！聲譽下降、客流受影響，請在第 ${news.deadlineDay} 天前到「總部企業管理」或「公司上市上櫃」的公關新聞部處理。`);
    gameAudio.sfx("alarm");
    saveSoon(); bump();
    return news;
  }, [toast, saveSoon, bump, pushPrLog]);
  // 發布正面消息：依主題可信度（營收／滿意度／分店數／代言現況）與
  // 公關部能力計算效果。未上市累積投資人熱度（上櫃上市募資加成）；
  // 已上櫃上市吸引投資人認購新股募資並推升股價。
  const releasePositiveNews = useCallback((topicId: PrTopicId) => {
    const g = gameRef.current;
    const topic = PR_TOPICS.find((t) => t.id === topicId);
    if (!topic) return;
    const cooldownLeft = g.pr.lastPositiveDay + PR_POSITIVE_COOLDOWN_DAYS - g.day;
    if (cooldownLeft > 0) { toast(`正面消息冷卻中：第 ${g.pr.lastPositiveDay + PR_POSITIVE_COOLDOWN_DAYS} 天才能再發布，避免媒體洗版。`); return; }
    if (g.money < topic.cost) { toast(`資金不足，發布${topic.name}需要 ${fmt(topic.cost)}。`); return; }
    g.money -= topic.cost;
    const activeStars = Object.values(g.endorsements)
      .reduce((a, list) => a + list.filter((e) => e.untilDay >= g.day).length, 0);
    const credibility: Record<PrTopicId, number> = {
      revenue: g.weekly.pendingProfit > 0 || g.totalSales > 100000 ? 1.15 : 0.8,
      expansion: 0.85 + Math.min(0.45, g.branches.length * 0.03),
      design: 0.95 + (g.upgrades.showroom ?? 0) * 0.05,
      service: 0.7 + g.satisfaction / 150,
      endorsement: activeStars > 0 ? 1.1 : 0.65,
      listing: g.company.stage === "private" ? 0.9 + g.pr.investorInterest / 250 : 1.05,
    };
    const repeatPenalty = g.pr.lastTopic === topicId ? 0.5 : 1;
    const power = credibility[topicId] * repeatPenalty * (0.75 + prSkill() / 200);
    const reputationGain = Math.max(1, Math.round(4 * power));
    const interestGain = Math.max(2, Math.round(9 * power));
    g.pr.reputation = Math.min(100, g.pr.reputation + reputationGain);
    g.pr.investorInterest = Math.min(100, g.pr.investorInterest + interestGain);
    g.pr.positiveReleases += 1;
    g.pr.lastPositiveDay = g.day;
    g.pr.lastTopic = topicId;
    g.pr.positiveUntilDay = g.day + 2;
    g.satisfaction = Math.min(100, g.satisfaction + 1);
    addXp(10);
    let investorNote: string;
    if (g.company.stage === "private") {
      const newInvestors = Math.round(interestGain * 14 * power);
      g.pr.investors += newInvestors;
      investorNote = `吸引約 ${newInvestors.toLocaleString()} 位投資人關注，投資人熱度 ${Math.round(g.pr.investorInterest)}/100，上櫃／上市時募資加成約 +${Math.round(g.pr.investorInterest / 2)}%。`;
      pushPrLog("positive", topic.name, `聲譽 +${reputationGain}・投資人熱度 +${interestGain}・${investorNote}`);
    } else {
      // 投資人認購新股：認購股數依熱度與聲譽，募資進公司資金，
      // 股價同步上漲；金額有上限，避免無限刷錢。
      const shares = Math.round(NEWS_SHARE_SCALE * Math.min(9000, 900 + g.pr.investorInterest * 55 * power));
      const raised = Math.round(shares * g.company.sharePrice * 0.95);
      const priceGain = Math.min(0.06, 0.018 * power + g.pr.investorInterest / 4000);
      g.company.sharesOutstanding += shares;
      g.company.totalRaised += raised;
      g.money += raised;
      g.company.sharePrice = Math.round(g.company.sharePrice * (1 + priceGain) * 100) / 100;
      g.company.priceHistory = [...g.company.priceHistory.slice(-29), g.company.sharePrice];
      const newInvestors = Math.round(shares / 9);
      g.pr.investors += newInvestors;
      g.pr.investorFundsRaised += raised;
      investorNote = `吸引約 ${newInvestors.toLocaleString()} 位投資人認購新股 ${shares.toLocaleString()} 股，募資 ${fmt(raised)}，股價上漲到 ${fmt(g.company.sharePrice)}。`;
      pushPrLog("investor", topic.name, `聲譽 +${reputationGain}・投資人熱度 +${interestGain}・${investorNote}`);
    }
    toast(`【公關新聞部】${topic.name}已發布！聲譽 +${reputationGain}（${Math.round(g.pr.reputation)}/100）、投資人熱度 +${interestGain}。${investorNote}${repeatPenalty < 1 ? "（同一主題連續發布，效果減半）" : ""}`);
    gameAudio.sfx("success");
    sceneRef.current?.setFootfall(footfall());
    saveSoon(); bump();
  }, [toast, saveSoon, bump, addXp, prSkill, pushPrLog, footfall]);
  // 處理負面消息：成功率 = 方式基礎率 + 公關部能力加成 - 嚴重度懲罰。
  const handleNegativeNews = useCallback((newsId: string, method: PrResponseId) => {
    const g = gameRef.current;
    const news = g.pr.pendingNegative.find((n) => n.id === newsId);
    const response = PR_RESPONSES.find((r) => r.id === method);
    if (!news || !response) return;
    const cost = response.costPerSeverity * news.severity;
    if (g.money < cost) { toast(`資金不足，${response.name}需要 ${fmt(cost)}。`); return; }
    g.money -= cost;
    const chance = Math.max(0.05, Math.min(0.98,
      response.baseChance + (prSkill() - 70) / 220 - (news.severity - 1) * 0.07));
    const success = Math.random() < chance;
    g.pr.pendingNegative = g.pr.pendingNegative.filter((n) => n.id !== newsId);
    if (success) {
      const reputationGain = method === "press" ? 4 + news.severity * 2
        : method === "apologize" ? 3 + news.severity : method === "clarify" ? 2 + news.severity : 1;
      g.pr.reputation = Math.min(100, g.pr.reputation + reputationGain);
      g.pr.investorInterest = Math.min(100, g.pr.investorInterest + (method === "press" ? 5 : 2));
      g.satisfaction = Math.min(100, g.satisfaction + news.severity);
      g.pr.crisisHandled += 1;
      if (g.company.stage !== "private") {
        g.company.sharePrice = Math.round(g.company.sharePrice * (1 + 0.012 * news.severity) * 100) / 100;
        g.company.priceHistory = [...g.company.priceHistory.slice(-29), g.company.sharePrice];
      }
      addXp(14);
      pushPrLog("handled", news.title, `${response.name}成功（花費 ${fmt(cost)}）：聲譽 +${reputationGain}，投資人信心恢復。`);
      toast(`【公關新聞部】「${news.title}」以${response.name}處理成功（成功率 ${Math.round(chance * 100)}%，花費 ${fmt(cost)}）！聲譽 +${reputationGain}（${Math.round(g.pr.reputation)}/100），客流恢復，投資人信心回穩。`);
      gameAudio.sfx("success");
    } else {
      const reputationLoss = method === "ignore" ? 4 + news.severity * 2 : 2 + news.severity;
      g.pr.reputation = Math.max(0, g.pr.reputation - reputationLoss);
      g.pr.investorInterest = Math.max(0, g.pr.investorInterest - 3 * news.severity);
      g.satisfaction = Math.max(0, g.satisfaction - news.severity);
      g.pr.crisisMissed += 1;
      if (g.company.stage !== "private") {
        g.company.sharePrice = Math.max(2, Math.round(g.company.sharePrice * (1 - 0.015 * news.severity) * 100) / 100);
        g.company.priceHistory = [...g.company.priceHistory.slice(-29), g.company.sharePrice];
      }
      addXp(6);
      pushPrLog("expired", news.title, `${response.name}未奏效（花費 ${fmt(cost)}）：聲譽 -${reputationLoss}，負面消息擴大後才平息。`);
      toast(`【公關新聞部】「${news.title}」以${response.name}處理未奏效（成功率 ${Math.round(chance * 100)}%），聲譽 -${reputationLoss}（${Math.round(g.pr.reputation)}/100）。下次可提高公關部能力或用記者會＋改善計畫。`);
      gameAudio.sfx("error");
    }
    sceneRef.current?.setFootfall(footfall());
    saveSoon(); bump();
  }, [toast, saveSoon, bump, addXp, prSkill, pushPrLog, footfall]);
  // 每日跨日：負面消息逾期結算、聲譽向 60 回歸、投資人熱度衰減、
  // 定期輿情排程到期時產生新的負面消息。
  const processPrDayRollover = useCallback((): string => {
    const g = gameRef.current;
    const notes: string[] = [];
    const expired = g.pr.pendingNegative.filter((n) => n.deadlineDay < g.day);
    if (expired.length) {
      g.pr.pendingNegative = g.pr.pendingNegative.filter((n) => n.deadlineDay >= g.day);
      for (const news of expired) {
        g.pr.reputation = Math.max(0, g.pr.reputation - (3 + news.severity * 2));
        g.pr.investorInterest = Math.max(0, g.pr.investorInterest - 4 * news.severity);
        g.satisfaction = Math.max(0, g.satisfaction - news.severity);
        g.pr.crisisMissed += 1;
        if (g.company.stage !== "private") {
          g.company.sharePrice = Math.max(2, Math.round(g.company.sharePrice * (1 - 0.02 * news.severity) * 100) / 100);
          g.company.priceHistory = [...g.company.priceHistory.slice(-29), g.company.sharePrice];
        }
        pushPrLog("expired", news.title, "逾期未處理：聲譽、滿意度與股價再跌，公關新聞部事後補救平息。");
        notes.push(`負面消息「${news.title}」逾期未處理，聲譽再跌`);
      }
    }
    g.pr.reputation += Math.sign(60 - g.pr.reputation) * Math.min(1, Math.abs(60 - g.pr.reputation));
    if (g.pr.positiveUntilDay < g.day)
      g.pr.investorInterest = Math.max(0, g.pr.investorInterest - 1);
    if (g.day >= g.pr.nextNegativeDay && g.pr.pendingNegative.length < 2) {
      const spawned = spawnNegativeNews("定期輿情監測", g.satisfaction < 55 || (g.mediaScore > 0 && g.mediaScore <= 2.4) ? 1 : 0);
      if (spawned) notes.push(`公關新聞部警報：${spawned.title}`);
    }
    return notes.join("；");
  }, [pushPrLog, spawnNegativeNews]);

  // Staff visible / on duty at the branch being visited (Taipei also
  // includes the separate showroom+factory building's factory staff).
  const localStaff = useCallback(() => {
    const g = gameRef.current;
    if (g.branchId !== "taipei") return g.staff.filter((st) => st.branchId === g.branchId);
    // Taipei: store roster + independent-factory staff + one on-duty
    // representative per HQ department standing in the headquarters
    // (full 48 are in the roster / enterprise panel; rendering all 48
    // would hurt phone performance). HQ works 9-18 with no evening
    // shift, so after 18:00 only the customer-service late rotation
    // (12-21) still has a representative in the building.
    const hour = clockRef.current / 60;
    const hqHeads = HQ_DEPARTMENTS.map((d) => {
      const members = g.staff.filter((st) => st.branchId === "taipei-hq" && st.dept === d.name);
      return members.find((st) => shiftOnDuty(st.shift, hour) && !restingRef.current.has(st.id))
        ?? members[0];
    }).filter(Boolean) as Staff[];
    return [...g.staff.filter((st) => st.branchId === "taipei" || st.branchId === "taipei-factory"), ...hqHeads];
  }, []);
  const roleOnDuty = useCallback((roleId: RoleId) => {
    const hour = clockRef.current / 60;
    return localStaff().filter(
      (st) => st.role === roleId && shiftOnDuty(st.shift, hour) && !restingRef.current.has(st.id));
  }, [localStaff]);

  const staffModes = useCallback((): { id: number; zone: ZoneId; mode: StaffMode; role: string; key: string; name: string; pace?: number }[] => {
    const hour = clockRef.current / 60;
    // Scene pool slots are sequential (54 NPCs). Branch rosters are
    // unlimited, so the visited branch renders at most 36 representative
    // staff (on-duty/resting first, one per role+shift first) plus the
    // factory staff and HQ department heads in Taipei — the full roster
    // still counts for payroll, coverage and management. HQ
    // representatives follow office hours: 9-18 fixed, customer
    // service rotation covers until 21:00, nobody works an HQ evening
    // shift.
    const all = localStaff();
    const branchId = gameRef.current.branchId;
    const branchStaff = all.filter((s) => s.branchId === branchId);
    const others = all.filter((s) => s.branchId !== branchId);
    const ranked = [...branchStaff].sort((a, c) =>
      Number(shiftOnDuty(c.shift, hour) || restingRef.current.has(c.id))
      - Number(shiftOnDuty(a.shift, hour) || restingRef.current.has(a.id))
      || Number(FRONT_POSTS.has(postRole(c))) - Number(FRONT_POSTS.has(postRole(a)))   // 客人要靠這些人才能往下走，優先出現
      || (c.performance ?? 70) - (a.performance ?? 70));
    const representatives: Staff[] = [];
    const seenPost = new Set<string>();
    for (const s of ranked) {
      if (representatives.length >= 36) break;
      const post = `${s.role}:${s.shift}`;
      if (seenPost.has(post)) continue;
      seenPost.add(post);
      representatives.push(s);
    }
    for (const s of ranked) {
      if (representatives.length >= 36) break;
      if (!representatives.includes(s)) representatives.push(s);
    }
    // 總部代表有男有女。只換畫面上站的人，值班人數與各項計算仍用 localStaff
    const hqPresent = gameRef.current.staff.filter((s) =>
      s.branchId === "taipei-hq" && shiftOnDuty(s.shift, hour) && !restingRef.current.has(s.id));
    const shown = others.map((s) => {
      const dept = s.branchId === "taipei-hq" ? HQ_DEPARTMENTS.findIndex((d) => d.name === s.dept) : -1;
      return dept < 0 || !shiftOnDuty(s.shift, hour) ? s : hqRepresentative(dept, hqPresent.filter((x) => x.dept === s.dept), s);
    });
    // 銷售員太多、畫面排不下時，場上的人加快，接待能力仍等於全部值班人數
    const selling = (list: Staff[]) => list.filter((x) => postRole(x) === "sales" && shiftOnDuty(x.shift, hour) && !restingRef.current.has(x.id)).length;
    const crowdPace = Math.max(1, selling(branchStaff) / Math.max(1, selling(representatives)));
    return [...representatives, ...shown].map((s, slot) => {
      const who = { key: `${s.id}|${s.name}`, name: s.name };   // 外觀與位置跟著員工本人
      if (!shiftOnDuty(s.shift, hour)) return { id: slot, zone: s.zone, mode: "off" as StaffMode, role: s.role, ...who };
      if (restingRef.current.has(s.id)) return { id: slot, zone: s.zone, mode: "rest" as StaffMode, role: s.role, ...who };
      const hqIdx = s.branchId === "taipei-hq" ? HQ_DEPARTMENTS.findIndex((d) => d.name === s.dept) : -1;
      return { id: slot, zone: s.zone, mode: "work" as StaffMode, role: hqIdx >= 0 ? `hq${hqIdx}` : postRole(s), ...who,
        pace: servicePace(s.skill ?? 70) * (postRole(s) === "sales" ? crowdPace : 1) };
    });
  }, [localStaff, postRole]);

  // ---- scene setup (once) ----
  useEffect(() => {
    if (!canvasRef.current || sceneRef.current) return;
    let scene: SceneApi;
    try {
      scene = createScene(canvasRef.current, {
      onNear: (id) => setNearId(id),
      onZone: (z) => {
        setZoneId(z);
        gameAudio.setAmbience(z, weatherRef.current, startedRef.current);
      },
      // 說話泡泡出現：泡泡是中文，發音用當地語言朗讀同意思台詞
      // （引擎節流，每 7 秒最多一句）
      onSpeechBubble: (kind, line) => {
        if (!startedRef.current || panelRef.current || workstationRef.current) return;
        gameAudio.speakBubble(gameRef.current.branchId, line, kind);
      },
      onFootstep: (outdoor, cart) => {
        if (!startedRef.current || panelRef.current) return;
        gameAudio.sfx(outdoor ? "footstepOut" : "footstepIn");
        if (cart) gameAudio.sfx("cartRoll");
      },
      onCustomerNear: (near) => setCustomerNear(near),
      onBranchLoading: (city) => setLoadingCity(city),
      onContextLost: () => setSceneError("3D 畫面暫時中斷（GPU 或記憶體壓力），存檔沒有受影響。請稍等自動恢復，或重新載入遊戲。"),
      onContextRestored: () => setSceneError(""),
      onSceneError: () => setSceneError("3D 場景連續發生錯誤，已暫停畫面避免閃退；存檔沒有受影響，請重新載入遊戲。"),
      onTrashCleaned: () => {
        gameAudio.sfx("splash");
        gameRef.current.satisfaction = Math.min(100, gameRef.current.satisfaction + 1);
        toast("打掃人員把垃圾清理乾淨了，賣場恢復整潔！");
        bump();
      },
      onThiefCaught: () => thiefAutoRef.current?.(true),
      onThiefEscaped: () => thiefAutoRef.current?.(false),
      onCustomerEnter: () => {
        const tier = gameRef.current.branchSettings[gameRef.current.branchId]?.price ?? 1;
        todayRef.current.customers += 1;
        gameRef.current.totalCustomers += 1;
        // 客人推門進店：迎賓鈴（節流，避免連續吵雜）
        const nowMs = Date.now();
        if (startedRef.current && nowMs - lastDoorChimeRef.current > 9000 && Math.random() < 0.7) {
          lastDoorChimeRef.current = nowMs;
          gameAudio.sfx("doorChime");
        }
        return tier; // 以進店時看到的售價結帳，中途改價不影響已進店的人
      },
      wantsToBuy: (helped) => {
        const rate = footfallBreakdown().buyRate(helped);
        if (Math.random() >= rate.all) return "no";
        if (Math.random() < rate.now / Math.max(0.01, rate.all)) return "buy";
        todayRef.current.soldOut += 1;
        return "soldout";
      },
      requestSale: (tier) => sellOneRef.current(tier),
      onCustomerGaveUp: (reason) => {
        todayRef.current.lost += 1;
        todayRef.current.lostBy[reason] += 1;
        gameRef.current.satisfaction = Math.max(0, gameRef.current.satisfaction - (reason === "service" ? 0.3 : 0.05));
      },
      });
    } catch {
      setSceneError("這台裝置暫時無法建立 3D 畫面（WebGL 不可用或記憶體不足），存檔沒有受影響。請關閉其他分頁後重新載入。");
      return;
    }
    scene.setPaused(true);
    sceneRef.current = scene;
    return () => { scene.dispose(); sceneRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 任何覆蓋層（選單面板／工作站／體驗說明／幫助／日結算／突發事件）
  // 開啟時暫停 3D 場景全速渲染：場景在面板後繼續全速跑會吃滿手機
  // 主執行緒，點「網上購物・送貨到付」等面板會卡死甚至閃退。暫停時
  // 場景只以低幀率畫背景（見 scene.ts），關閉覆蓋層自動恢復。
  useEffect(() => {
    const stopped = paused || !started || panel !== null || showHelp || daySummary !== null || incident !== null
      || bottleneckOpen || confirmAction !== null || mystery?.phase === "report" || rescue !== null || closedDay || saveConflict !== null || staffChoice !== null;
    sceneRef.current?.setPaused(
      paused || !started || panel !== null || workstation !== null
      || experience !== null || showHelp || daySummary !== null || incident !== null
      || bottleneckOpen || confirmAction !== null || mystery?.phase === "report" || rescue !== null || closedDay || saveConflict !== null || staffChoice !== null,
      !stopped);
  }, [paused, started, panel, workstation, experience, showHelp, daySummary, incident, bottleneckOpen, confirmAction, mystery, rescue, closedDay, saveConflict, staffChoice]);

  // Every panel page starts at the top: the shared scroll container kept
  // the menu's scroll position, so e.g. the promo manager opened halfway
  // down its branch list with the quick-select controls off-screen.
  useEffect(() => {
    if (panelScrollRef.current) panelScrollRef.current.scrollTop = 0;
  }, [panel]);

  // ---- game clock tick ----
  const tickCountRef = useRef(0);
  const staffSyncKeyRef = useRef("");
  useEffect(() => {
    const timer = window.setInterval(() => {
      tickCountRef.current += 1;
      const tickMs = Date.now();
      const sinceLast = Math.max(0, Math.min(5000, tickMs - lastTickMsRef.current));
      lastTickMsRef.current = tickMs;
      if (!startedRef.current || dayEndRef.current) return;
      const g = gameRef.current;
      if (heldRef.current || document.hidden) {
        // 暫停期間，停電／停水／颱風的倒數也停住。
        const e = effectsRef.current;
        for (const key of ["powerUntil", "waterUntil", "typhoonUntil"] as const)
          if (e[key] > tickMs - sinceLast) e[key] += sinceLast;
        return;
      }
      clockRef.current += 1; // 1 game minute per 0.5s => day = 6 min
      const hour = clockRef.current / 60;
      const training = g.upgrades.training ?? 0;
      let onDuty = 0;
      // 體力消耗：每遊戲分鐘 0.075 點（每小時 4.5 點，培訓升級
      // 再放慢），且每位員工在單一半天（上半天 9-15／下半天
      // 15-21）累計損失硬上限 40 點——扣到上限就不再扣，任何
      // 班別都不會半天掉超過 40 點。連續值班滿 150 分鐘或體力
      // <=58 就排入輪休佇列，由排程依休息室 10 人上限與崗位
      // 留守規則輪流安排休息（見 scheduleRestRotation）。
      const halfKey = halfDayKeyOf(g.day, clockRef.current);
      const drainRate = Math.max(0.04, ENERGY_DRAIN_PER_MINUTE - training * 0.006);
      const absMinute = g.day * 1440 + clockRef.current;
      for (const s of g.staff) {
        if (s.halfDayKey !== halfKey) {
          s.halfDayKey = halfKey;
          s.halfDayEnergyLoss = 0;
        }
        if (shiftOnDuty(s.shift, hour)) {
          if (restingRef.current.has(s.id)) {
            s.energy = Math.min(100, s.energy + REST_RECOVERY_PER_MINUTE);
            const startedAt = restStartedRef.current.get(s.id) ?? absMinute;
            const restedMinutes = absMinute - startedAt;
            if ((restedMinutes >= REST_MIN_MINUTES && s.energy >= REST_TARGET_ENERGY) ||
                restedMinutes >= REST_MAX_MINUTES) {
              endRest(s.id);
            }
          } else {
            if (s.branchId === g.branchId || (g.branchId === "taipei" && s.branchId === "taipei-factory")) onDuty += 1;
            s.workedSinceBreak = Math.min(720, (s.workedSinceBreak ?? 0) + 1);
            const lossSoFar = Math.min(HALF_DAY_ENERGY_LOSS_CAP, s.halfDayEnergyLoss ?? 0);
            const drain = Math.min(drainRate, HALF_DAY_ENERGY_LOSS_CAP - lossSoFar, s.energy);
            s.energy = Math.max(0, s.energy - drain);
            s.halfDayEnergyLoss = lossSoFar + drain;
          }
        } else {
          if (restingRef.current.has(s.id)) endRest(s.id); // 班別結束，離開休息室
          s.workedSinceBreak = 0;
          s.energy = Math.min(100, s.energy + 0.3);
        }
        s.mood = Math.max(20, Math.min(100, s.mood + (g.satisfaction - s.mood) * 0.004));
      }
      scheduleRestRotation();
      // 休息通知只講三件事：誰在休息、共幾位、原崗位有沒有人。名單有變才通知，最多每 180 個遊戲分鐘一次
      const isLocalStaff = (st: Staff) => st.branchId === g.branchId ||
        (g.branchId === "taipei" && (st.branchId === "taipei-factory" || st.branchId === "taipei-hq"));
      const restingHere = g.staff.filter((st) => isLocalStaff(st) && restingRef.current.has(st.id));
      const restKey = restingHere.map((st) => st.id).join();
      const rt = restToastRef.current;
      if (restingHere.length > 0 && restKey !== rt.key && tickCountRef.current - rt.lastTick >= 180) {
        const present = (st: Staff | undefined) => st !== undefined && shiftOnDuty(st.shift, hour) && !restingRef.current.has(st.id);
        const empty = restingHere.filter((st) => !present(g.staff.find((x) => x.id === restCoverRef.current.get(st.id))) &&
          !g.staff.some((x) => x.id !== st.id && staffPostKey(x) === staffPostKey(st) && present(x)));
        toast(restNotice(restingHere.map((st) => st.name), [...new Set(empty.map(postLabelOf))]));
        rt.lastTick = tickCountRef.current;
        rt.key = restKey;
      }
      // 員工行為巡查：定期列出認真（績效>=90）或偷懶（績效<=70 且
      // 不是體力不支）的本店值班員工，通知可點選直達人事獎懲。
      // 每 240 個遊戲分鐘巡查一次、認真與偷懶輪流通知，同一人
      // 同一天同類只通知一次，避免洗版。
      if (tickCountRef.current % 240 === 120) {
        const localOnDuty = g.staff.filter((st) =>
          shiftOnDuty(st.shift, hour) && !restingRef.current.has(st.id) &&
          (st.branchId === g.branchId ||
            (g.branchId === "taipei" && (st.branchId === "taipei-factory" || st.branchId === "taipei-hq"))));
        const roleLabel = (st: Staff) => st.dept
          ? `總部・${st.dept}` : ROLES.find((r) => r.id === st.role)?.name ?? st.role;
        const diligent = localOnDuty
          .filter((st) => staffPerformance(st) >= 90 &&
            !conductNotifiedRef.current.has(`${g.day}:${st.id}:diligent`))
          .sort((a, b) => staffPerformance(b) - staffPerformance(a))[0];
        const slack = localOnDuty
          .filter((st) => staffPerformance(st) <= 70 && st.energy >= 35 &&
            !conductNotifiedRef.current.has(`${g.day}:${st.id}:slack`))
          .sort((a, b) => staffPerformance(a) - staffPerformance(b))[0];
        const preferDiligent = Math.floor(tickCountRef.current / 240) % 2 === 0;
        const pick = preferDiligent
          ? (diligent ? { st: diligent, kind: "diligent" as const } : slack ? { st: slack, kind: "slack" as const } : null)
          : (slack ? { st: slack, kind: "slack" as const } : diligent ? { st: diligent, kind: "diligent" as const } : null);
        if (pick) {
          conductNotifiedRef.current.add(`${g.day}:${pick.st.id}:${pick.kind}`);
          const perf = staffPerformance(pick.st);
          toastStaff(pick.kind === "diligent"
            ? `認真員工：${pick.st.name}（${roleLabel(pick.st)}・績效 ${perf}）表現出色，服務客人很用心。點開通知歷史可直接獎勵他。`
            : `偷懶提醒：${pick.st.name}（${roleLabel(pick.st)}・績效 ${perf}）上班不專心、效率偏低。點開通知歷史可直接懲戒或培訓他。`,
            pick.st.id, pick.st.name, pick.kind);
        }
      }
      // satisfaction drift
      const stockRatio = INITIAL_PRODUCTS.filter((p) => (g.stock[p.id] ?? 0) > 0).length / INITIAL_PRODUCTS.length;
      const nowMs = Date.now();
      const eff = effectsRef.current;
      // utility / disaster effects expire -> restore scene + announce
      let utilityChanged = false;
      if (eff.powerUntil && eff.powerUntil <= nowMs) { eff.powerUntil = 0; utilityChanged = true; toast("電力恢復了，賣場燈光重新亮起！"); }
      if (eff.waterUntil && eff.waterUntil <= nowMs) { eff.waterUntil = 0; utilityChanged = true; toast("供水恢復了，餐廳與廁所重新開放！"); }
      if (eff.typhoonUntil && eff.typhoonUntil <= nowMs) { eff.typhoonUntil = 0; utilityChanged = true; toast("颱風遠離，天氣放晴，客人回來了！"); }
      if (utilityChanged) {
        sceneRef.current?.setUtilityState({
          powerOut: eff.powerUntil > nowMs, waterOut: eff.waterUntil > nowMs, typhoon: eff.typhoonUntil > nowMs,
        });
      }
      const utilityPenalty = (eff.powerUntil > nowMs ? 14 : 0) + (eff.waterUntil > nowMs ? 8 : 0)
        + (eff.typhoonUntil > nowMs ? 6 : 0);
      // 在地宣傳費依實際開啟的時間累計，打烊前關掉也要付已經用掉的部分；
      // 今天待最久的分店，收入以現場實際銷售為準。
      const spent = todayRef.current;
      spent.stay[g.branchId] = (spent.stay[g.branchId] ?? 0) + 1;
      if (g.branchSettings[g.branchId]?.promo) spent.promoCost += promoCostRef.current(g.branchId) / 720;
      const flowNow = footfallBreakdown();
      // 開幾條收銀線＝收銀員＋自助結帳機；總結帳速度由結帳能力決定。
      const lanes = Math.min(6, flowNow.cashiers + (g.upgrades.selfcheckout ?? 0));
      sceneRef.current?.setCheckout(lanes, 60 * Math.max(1, lanes) / Math.max(1, flowNow.capacity), flowNow.cashiers);
      // 排隊太久會拖累滿意度：宣傳帶來客人，也要有人結帳。
      const queuePenalty = Math.min(5, (1 - flowNow.checkout) * 10) + Math.min(5, flowNow.helpLost * 10);
      const target = 52 + Math.min(1.2, onDuty / 14) * 26 + stockRatio * 14 +
        (g.upgrades.showroom ?? 0) * 2 + (g.upgrades.selfcheckout ?? 0) * 2 - utilityPenalty - queuePenalty;
      g.satisfaction += (Math.min(98, target) - g.satisfaction) * 0.02;
      sceneRef.current?.setFootfall(flowNow.value);
      sceneRef.current?.setDoorsOpen(clockRef.current < LAST_ENTRY);
      if (tickCountRef.current % 20 === 0) {
        checkSolvedRef.current(flowNow);
        updateChallengeRef.current();
      }
      // Only re-sync the NPC roster when shift/rest/role actually changed
      // (or every ~10s as a safety net): avoids rebuilding staff state
      // twice a second and keeps the main thread free for movement.
      const modes = staffModes();
      const syncKey = modes.map((m) => `${m.key}:${m.mode}:${m.role}`).join("|");
      if (syncKey !== staffSyncKeyRef.current || tickCountRef.current % 20 === 0) {
        staffSyncKeyRef.current = syncKey;
        sceneRef.current?.setStaff(modes);
      }
      // Refresh performance scores + benefit-driven growth occasionally.
      if (tickCountRef.current % 24 === 0) {
        for (const st of g.staff) {
          st.performance = Math.max(0, Math.min(100, Math.round(
            (st.skill ?? 70) * 0.55 + st.mood * 0.25 + st.energy * 0.2 + (st.trainingLv ?? 0) * 1.5)));
          if ((g.benefits.training ?? 0) > 0 && shiftOnDuty(st.shift, hour))
            st.skill = Math.min(99, (st.skill ?? 70) + 0.02 * (g.benefits.training ?? 0));
          if ((g.benefits.travel ?? 0) > 0)
            st.mood = Math.min(100, st.mood + 0.01 * (g.benefits.travel ?? 0));
        }
      }
      // 光影變化：太陽位置/夕陽/夜晚燈光跟著營業時間走，天氣依城市氣候輪換
      const preview = previewRef.current;
      if (preview && --preview.ticks <= 0) previewRef.current = null;
      sceneRef.current?.setEnvironment({
        hour: preview?.hour ?? hour, weather: preview?.weather ?? weatherRef.current,
      });
      weatherTimerRef.current -= 0.5;
      if (weatherTimerRef.current <= 0) {
        weatherTimerRef.current = 55 + Math.random() * 50;
        const branch = BRANCHES.find((b) => b.id === g.branchId) ?? BRANCHES[0]!;
        const next = pickWeather(branch);
        if (next !== weatherRef.current) {
          weatherRef.current = next;
          setWeather(next);
          sceneRef.current?.setEnvironment({ hour, weather: next });
          gameAudio.setAmbience(zoneIdRef.current, next, true);
          if (next === "rain") gameAudio.sfx("thunder");
          toast(`${branch.city}天氣變化：${WEATHER_LABEL[next]}（${branch.climate}）`);
        }
      }
      // 神秘顧客：定期進店消費評鑑，評分發佈在媒體影響口碑與客流
      if (!mysteryRef.current) {
        mysteryTimerRef.current -= 0.5;
        if (mysteryTimerRef.current <= 0) startMysteryVisit();
      } else if (mysteryRef.current.phase === "visiting") {
        mysteryVisitRef.current -= 0.5;
        if (mysteryVisitRef.current <= 0) publishMysteryReport();
      }
      // 隨機大事件：二週發生一次。突發狀況（扒手/衝突/天災/停電停水）
      // 與各分店城市時事挑戰輪流出現，營業中 11:00 後觸發；「經營」
      // 面板的手動演練不受影響，也不會重置排程。
      if (!incidentRef.current && !dayEndRef.current && g.day >= g.nextBigEventDay && hour >= 11) {
        g.nextBigEventDay = g.day + 14;
        g.bigEventCount += 1;
        if (g.bigEventCount % 2 === 1) {
          triggerRandomCityEvent();
        } else {
          if (!incidentBagRef.current.length) {
            incidentBagRef.current = ["thief", "conflict", "power", "couple", "earthquake", "water", "kid", "typhoon"]
              .sort(() => Math.random() - 0.5) as IncidentType[];
          }
          const type = incidentBagRef.current.pop()!;
          incidentRef.current = { type };
          setIncident({ type });
          sceneRef.current?.spawnIncident(type);
          gameAudio.sfx(type === "earthquake" || type === "typhoon" ? "thunder" : "alarm");
          gameAudio.setDucked(true);
          toast(`隨機大事件（二週一次）：${INCIDENTS[type].title}！請選擇處理方法。`);
        }
        saveSoon();
      }
      // 網上購物訂單陸續進來，累積在送貨服務區等待貨車司機出車
      deliveryOrderTimerRef.current -= 0.5;
      if (deliveryOrderTimerRef.current <= 0) {
        deliveryOrderTimerRef.current = 90 + Math.random() * 70;
        maybeAmbientOnlineOrder();
      }
      if (clockRef.current >= 21 * 60) {
        dayEndRef.current = true;
        const stillBrowsing = sceneRef.current?.closeStore() ?? 0;
        sceneRef.current?.setPaused(true);
        gameAudio.stopMusic();
        gameAudio.setAmbience(zoneIdRef.current, weatherRef.current, false);
        gameAudio.sfx("bell");
        // 每週結算（澳幣）：分店毛利、工廠產值、客製設計收入累計為
        // 待結算營利；全公司薪資（所有分店＋台北工廠）累計為待結算
        // 人事支出。每 7 天打烊時統一結算入帳／扣款。
        // 考勤控管每日結算：值班員工依考勤分數／心情／體力／警告
        // 決定性判定遲到／早退／缺勤；缺勤當日不支薪，嚴格控管
        // 不必要的人事支出。休假／停職（off）不計考勤。
        const absentToday = new Set<number>();
        let lateToday = 0, earlyToday = 0;
        const lateIds = new Set<number>(); // 遲到或早退，當天薪資扣一部分
        for (const st of g.staff) {
          if (st.shift === "off" || (st.restUntilDay ?? 0) >= g.day) continue;
          if (st.lastAttendanceDay === g.day) continue;
          st.lastAttendanceDay = g.day;
          const score = staffAttendance(st);
          let h = 2166136261;
          const key = `${st.id}:${st.name}:${g.day}`;
          for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
          const roll = (Math.abs(h) % 1000) / 1000;
          const risk = Math.max(0.01, Math.min(0.55,
            (88 - score) / 130 + (70 - st.mood) / 500 + (60 - st.energy) / 600 + (st.warnings ?? 0) * 0.015));
          if (roll < risk * 0.22) {
            st.absentCount = (st.absentCount ?? 0) + 1;
            st.attendanceScore = Math.max(0, score - 6);
            absentToday.add(st.id);
          } else if (roll < risk) {
            st.lateCount = (st.lateCount ?? 0) + 1;
            st.attendanceScore = Math.max(0, score - 2.5);
            lateToday += 1; lateIds.add(st.id);
          } else if (roll < risk + 0.04) {
            st.earlyLeaveCount = (st.earlyLeaveCount ?? 0) + 1;
            st.attendanceScore = Math.max(0, score - 1.5);
            earlyToday += 1; lateIds.add(st.id);
          } else {
            st.attendanceScore = Math.min(99, score + 0.6);
          }
        }
        const lateDeduct = g.staff.reduce((a, st) =>
          a + (lateIds.has(st.id) ? Math.round(staffDailyWageCost(st, g.day) * LATE_DEDUCT) : 0), 0);
        if (absentToday.size > 0 || lateToday >= 5) {
          const lowNow = g.staff.filter((st) => staffAttendance(st) < ATTENDANCE_LOW).length;
          toast(`考勤結算：缺勤 ${absentToday.size} 人（當日不支薪）・遲到 ${lateToday} 人・早退 ${earlyToday} 人（各扣 ${LATE_DEDUCT * 100}%，共 ${fmt(lateDeduct)}）；低考勤共 ${lowNow} 人，到「員工集中管理」考勤控管多選處理。`);
        }
        const wages = -lateDeduct + g.staff.reduce((a, st) =>
          a + (absentToday.has(st.id) ? 0 : staffDailyWageCost(st, g.day)
            || (todayRef.current.worked.includes(workedKey(st)) ? st.wage ?? 450 : 0)), 0);
        // 今天待最久的分店由玩家現場經營，其餘分店才算分店收入。
        const homeBranch = Object.entries(todayRef.current.stay)
          .filter(([id]) => g.branches.includes(id)).sort((a, b) => b[1] - a[1])[0]?.[0] ?? g.branchId;
        const otherIncome = BRANCHES.filter((b) => b.id !== homeBranch && g.branches.includes(b.id))
          .map((b) => branchGrossIncome(b.id));
        const branchIncome = otherIncome.reduce((a, v) => a + v, 0);
        // 其他分店也從共用庫存出貨
        const branchUnits = drainStock(g.stock, INITIAL_PRODUCTS.map((p) => ({ id: p.id, weight: demandWeight(g, p) })),
          otherIncome.reduce((a, v) => a + branchDailyUnits(v), 0));
        // 投稿客製設計進度：審核中 -> 製作中 -> 已完成（完成收尾款）
        let customIncome = 0;
        for (const d of g.customDesigns) {
          if (d.status === "審核中") d.status = "製作中";
          else if (d.status === "製作中") { d.status = "已完成"; customIncome += Math.round(d.price * 0.6); }
        }
        if (customIncome > 0) toast(`客製化投稿設計完成，收到尾款 ${fmt(customIncome)}！`);
        // 工廠五部門產出（只在台北獨立棟）：能力越高產值與補貨越多
        const factoryStaff = g.staff.filter((st) => st.branchId === "taipei-factory");
        const factoryOutput = Math.round(factoryStaff.filter((st) => st.shift !== "off").reduce((a, st) => a + (st.skill ?? 70), 0) * 14);
        // 總部混搭制產值與運營成本：八部門每部門 6 人，研發／設計
        // Google 扁平小隊、其餘 Apple 功能型，產值依部門係數與能力
        // 計算；運營成本 = 每人每日辦公室／IT／茶水＋部門固定成本，
        // 與人事成本一起進每週結算。
        const hqStaff = g.staff.filter((st) => st.branchId === "taipei-hq");
        const hqOutput = HQ_DEPARTMENTS.reduce((a, dept) =>
          a + hqDeptOutputPerDay(dept, hqStaff.filter((st) => st.dept === dept.name)), 0);
        const hqOpsCost = HQ_DEPARTMENTS.reduce((a, dept) =>
          a + hqDeptOpsCostPerDay(dept, hqStaff.filter((st) => st.dept === dept.name).length), 0);
        // 本店在地宣傳每日成本（其他分店已含在 branchGrossIncome 內）
        const herePromoCost = Math.round(todayRef.current.promoCost);
        // 現場營業額每日入帳：把今天的現場收入從待結算轉成現金。以前
        // 累積的待結算金額不動，下次每週結算照發。
        const liveCash = Math.max(0, Math.min(todayRef.current.cash, g.weekly.pendingProfit));
        g.weekly.pendingProfit -= liveCash;
        g.money += liveCash;
        todayRef.current.cash = 0;
        const cashSlot = guestRef.current ? null : activeSlotRef.current;
        if (cashSlot) addWeekCash(cashSlot, g.day, liveCash);
        const restockPool = INITIAL_PRODUCTS.filter((pr) => (g.stock[pr.id] ?? 0) < 12);
        for (let i = 0; i < Math.min(NIGHT_RESTOCK.items, restockPool.length); i++) {
          const pr = restockPool[Math.floor(Math.random() * restockPool.length)]!;
          g.stock[pr.id] = (g.stock[pr.id] ?? 0) + NIGHT_RESTOCK.qty;
        }
        g.weekly.pendingProfit += branchIncome + factoryOutput + hqOutput + customIncome - herePromoCost;
        g.weekly.pendingPayroll += wages;
        g.weekly.pendingOps += hqOpsCost;
        // 每日團隊業績成長點：盈利＋編制對齊＋落後追趕加成，
        // 讓每間分店靠努力朝一致營收標準前進，達標後無上限。
        const growthToday = accrueDailyBranchGrowth();
        // 總部營運部數據規劃師每日營運報告：全方位分析當日客流／
        // 營收／成交／成本，記錄客流減少原因並給增加營收指引，
        // 存進存檔保留最近 7 天，在「營運儀表板」查看。
        const dailyReport = buildDailyOpsReport();
        g.dailyReports = [dailyReport, ...g.dailyReports.filter((r) => r.day !== g.day)].slice(0, 7);
        toast(`每日營運報告（第 ${dailyReport.day} 天）：${dailyReport.headline}今日團隊業績成長 +${growthToday.total} 點，${growthToday.reached}/${g.branches.length} 間達到一致營收標準。到「營運儀表板」點選報告看詳細。`);
        const isSettlementDay = g.day % 7 === 0;
        let weeklyProfit = 0, weeklyPayroll = 0, weeklyBenefits = 0, weeklyOps = 0;
        let weeklyReportHeadline = "";
        if (isSettlementDay) {
          weeklyProfit = g.weekly.pendingProfit;
          weeklyPayroll = g.weekly.pendingPayroll;
          weeklyOps = g.weekly.pendingOps;
          weeklyBenefits = benefitWeeklyCost(g.benefits);
          let bonusPool = 0;
          // 判斷本週盈虧時，要加回已經每日入帳的現場營業額。
          const weekTotal = weeklyProfit + (cashSlot ? weekCash(cashSlot, g.day) : liveCash);
          if ((g.benefits.bonus ?? 0) > 0 && weekTotal > weeklyPayroll) {
            bonusPool = Math.round((weekTotal - weeklyPayroll) * 0.04 * (g.benefits.bonus ?? 0));
            const excellent = [...g.staff].sort((a, b) => staffPerformance(b) - staffPerformance(a)).slice(0, 10);
            for (const st of excellent) {
              st.bonusTotal = (st.bonusTotal ?? 0) + Math.round(bonusPool / Math.max(1, excellent.length));
              st.mood = Math.min(100, st.mood + 6);
            }
          }
          g.money += weeklyProfit - weeklyPayroll - weeklyOps - weeklyBenefits - bonusPool;
          g.weekly.lastSettledDay = g.day;
          g.weekly.lastProfit = weekTotal; // 含已每日入帳的現場營業額
          g.weekly.lastPayroll = weeklyPayroll + weeklyBenefits + bonusPool;
          g.weekly.lastOps = weeklyOps;
          g.weekly.settledWeeks = (g.weekly.settledWeeks ?? 0) + 1;
          g.weekly.totalSettledRevenue = (g.weekly.totalSettledRevenue ?? 0) + g.weekly.weekRevenue;
          g.weekly.totalSettledProfit = (g.weekly.totalSettledProfit ?? 0) + weekTotal;
          g.weekly.totalSettledPayroll = (g.weekly.totalSettledPayroll ?? 0) + weeklyPayroll + weeklyBenefits + bonusPool;
          g.weekly.totalSettledOps = (g.weekly.totalSettledOps ?? 0) + weeklyOps;
          // Only the pending weekly amounts clear. Operating days (g.day)
          // keep accumulating — next day is g.day + 1, never back to 1.
          g.weekly.pendingProfit = 0;
          g.weekly.pendingPayroll = 0;
          g.weekly.pendingOps = 0;
          g.weekly.weekRevenue = 0;
          g.weekly.weekStartDay = g.day + 1;
          if (g.company.stage !== "private") {
            const delta = weekTotal > weeklyPayroll ? 0.04 : -0.05;
            g.company.sharePrice = Math.max(2, Math.round(g.company.sharePrice * (1 + delta) * 100) / 100);
            g.company.priceHistory = [...g.company.priceHistory.slice(-29), g.company.sharePrice];
          }
          toast(`第 ${g.weekly.settledWeeks} 週結算完成（營運累積第 ${g.day} 天）：其他收入結算 ${fmt(weeklyProfit)}（現場營業額已每日入帳）、人事成本 ${fmt(weeklyPayroll)}、總部運營成本 ${fmt(weeklyOps)}、企業福利 ${fmt(weeklyBenefits)}${bonusPool ? `、員工獎金池 ${fmt(bonusPool)}` : ""}（澳幣）。營運天數繼續累積，明天是第 ${g.day + 1} 天，不會歸零。`);
          // 數據規劃師每週人事編制報告：依各分店當地盈利分析需求
          // 員工並給精簡／擴編建議，存進存檔保留最近 4 週。
          const weeklyReport = buildWeeklyStaffingReport(g.weekly.settledWeeks ?? 1);
          g.weeklyReports = [weeklyReport,
            ...g.weeklyReports.filter((r) => r.week !== weeklyReport.week)].slice(0, 4);
          weeklyReportHeadline = weeklyReport.headline;
          toast(`每週人事報告已產出：${weeklyReport.headline}`);
          // 考勤控管定期分析（每週結算）：低考勤名單與週薪成本，
          // 建議解除職務者可在人事頁多選一鍵解除並開除。
          const lowAtt = g.staff.filter((st) => staffAttendance(st) < ATTENDANCE_LOW);
          const severeAtt = lowAtt.filter((st) => staffAttendance(st) < ATTENDANCE_SEVERE);
          const suggestedAtt = g.staff.filter((st) => attendanceFireSuggested(st));
          const attReport: AttendanceReport = {
            week: g.weekly.settledWeeks ?? 1,
            day: g.day,
            avgScore: g.staff.length
              ? Math.round(g.staff.reduce((a, st) => a + staffAttendance(st), 0) / g.staff.length) : 0,
            lowCount: lowAtt.length,
            severeCount: severeAtt.length,
            lowWageWeek: lowAtt.reduce((a, st) => a + (st.wage ?? 450), 0) * 7,
            suggestedCount: suggestedAtt.length,
            headline: `平均考勤 ${g.staff.length ? Math.round(g.staff.reduce((a, st) => a + staffAttendance(st), 0) / g.staff.length) : 0} 分・低考勤 ${lowAtt.length} 人（嚴重 ${severeAtt.length} 人）・週薪成本 ${fmt(lowAtt.reduce((a, st) => a + (st.wage ?? 450), 0) * 7)}・建議解除 ${suggestedAtt.length} 人`,
          };
          g.attendanceReports = [attReport,
            ...(g.attendanceReports ?? []).filter((r) => r.week !== attReport.week)].slice(0, 4);
          toast(`考勤定期分析（第 ${attReport.week} 週）：${attReport.headline}。到「員工集中管理」考勤控管多選一鍵解除職務並開除。`);
        }
        setDaySummary({
          sales: todayRef.current.sales, customers: todayRef.current.customers,
          wages, branchIncome, factoryOutput,
          profit: todayRef.current.sales + branchIncome + factoryOutput + hqOutput + customIncome - herePromoCost - wages - hqOpsCost,
          hqOutput, hqOpsCost,
          weeklySettled: isSettlementDay, weeklyProfit, weeklyPayroll, weeklyBenefits, weeklyOps,
          nextSettlementDay: g.day + ((7 - (g.day % 7)) % 7 || 7),
          weeklyReportHeadline, liveCash, stillBrowsing, soldOut: todayRef.current.soldOut, branchUnits, lateDeduct,
        });
        if (isSettlementDay && g.money < 0) {
          g.pr.reputation = Math.max(0, g.pr.reputation - 4);
          toast("本週結算後資金為負，公司進入重整週：聲譽 -4，開店前可以選一個重整方案。");
        }
        saveSoon();
        // 打烊結算是最重要的一次存檔，不等 2.5 秒；訪客模式一樣不自動存。
        if (!guestRef.current) void requestSaveNow();
      }
      // Autosave about once a minute while playing, so progress is stored
      // even during quiet stretches with no purchases or panel actions.
      if (tickCountRef.current % 120 === 0) saveSoon();
      // Re-render HUD every 4th tick (2s): the 3D scene and taps stay
      // responsive while clock/stats still update promptly.
      if (tickCountRef.current % 4 === 0 || dayEndRef.current) bump();
    }, 500);
    return () => window.clearInterval(timer);
  }, [bump, footfall, staffModes, toast, saveSoon, requestSaveNow, endRest, scheduleRestRotation, restRoomCount]);

  const startGame = (fresh: boolean, slot: SaveSlot) => {
    if (fresh) {
      gameRef.current = defaultGame();
      clockRef.current = 9 * 60;
      todayRef.current = emptyToday();
      sceneRef.current?.clearCustomers();
      if (!guestRef.current) clearLimits(slot);
      clearRestState();
      effectsRef.current = { powerUntil: 0, waterUntil: 0, typhoonUntil: 0 };
      sceneRef.current?.setUtilityState({ powerOut: false, waterOut: false, typhoon: false });
      setCandidates(null); setMeal(null); setMystery(null);
      mysteryTimerRef.current = 100;
    }
    if (!fresh && !guestRef.current) {
      // 接續今天玩到的時刻：只有裝置紀錄與存檔完全相符才使用。
      const resumed = loadDayProgress(slot, dayStampOf(gameRef.current));
      if (resumed) { clockRef.current = resumed.clock; todayRef.current = resumed.today; }
    }
    startedRef.current = true;
    const curBranch = BRANCHES.find((b) => b.id === gameRef.current.branchId) ?? BRANCHES[0]!;
    sceneRef.current?.setBranchTheme(branchThemeOf(curBranch));
    weatherRef.current = pickWeather(curBranch);
    setWeather(weatherRef.current);
    weatherTimerRef.current = 55 + Math.random() * 40;
    sceneRef.current?.setEnvironment({ hour: clockRef.current / 60, weather: weatherRef.current });
    syncPromoScene();
    syncCelebrityScene();
    syncCartScene();
    setStarted(true);
    setPaused(false);
    sceneRef.current?.setPaused(false);
    sceneRef.current?.setFootfall(footfall());
    sceneRef.current?.setStaff(staffModes());
    // 開始遊戲的原角色就是 G-Dragon 老闆本人（黑金裝＋雛菊胸針）
    setRole("boss");
    setMode("manager");
    sceneRef.current?.setPlayerMode("manager");
    sceneRef.current?.setPlayerRole("boss");
    // 聲音：解鎖音訊、播放本店當地流行音樂、員工用當地語言迎賓
    gameAudio.unlock();
    gameAudio.setSettings(audioSettings);
    gameAudio.setMuted(muted);
    gameAudio.playBranchMusic(curBranch.id);
    gameAudio.setAmbience(zoneIdRef.current, weatherRef.current, true);
    gameAudio.sfx("doorChime");
    const startAudio = audioProfileOf(curBranch.id);
    window.setTimeout(() => gameAudio.speakRandom(curBranch.id, "staff", true), 700);
    toast(unknownGuestRef.current
      ? `【訪客暫時遊玩】你正在看 ${SLOT_LABEL[slot]} 的存檔：不會存檔，也不能重置或恢復。${curBranch.city}店播放${startAudio.genre}，泡泡中文、發音${startAudio.languageName}。`
      : guestRef.current
        ? `【暫時測試遊玩】你正在玩 ${SLOT_LABEL[slot]} 的存檔：不會自動存檔；想保存時到「經營總覽」按手動存檔，會先詢問確認再存。${curBranch.city}店播放${startAudio.genre}，泡泡中文、發音${startAudio.languageName}。`
        : `【${SLOT_LABEL[slot]} 的存檔】你是 G-Dragon 老闆本人，開店了！${curBranch.city}店播放${startAudio.genre}，泡泡中文、發音${startAudio.languageName}。拖動畫面轉頭、搖桿走動，靠近商品按「體驗」。`);
    challengeRef.current = guestRef.current ? null : loadChallenge(slot);
    // 今天已經打烊結算過（結算後離開遊戲）：不重玩、不重複結算，等玩家
    // 按下「開始下一天」才前進，不會一載入就自己改動進度。
    if (gameRef.current.dailyReports.some((rep) => rep.day === gameRef.current.day)) {
      dayEndRef.current = true;
      setClosedDay(true);
    }
    updateChallengeRef.current();
    bump();
  };

  // Start screen slot pick: direct click, identity recognised by server.
  // A corrupt save blocks entry instead of starting a default game that
  // autosave could write over the real progress.
  const chooseSlot = async (slot: SaveSlot, fresh: boolean) => {
    if (choosingSlotRef.current) return;
    choosingSlotRef.current = true;
    try { await enterSlot(slot, fresh); } finally { choosingSlotRef.current = false; }
  };
  const enterSlot = async (slot: SaveSlot, fresh: boolean) => {
    gameAudio.unlock(); // 手機要在點擊當下解鎖聲音，不能等網路
    // 開始畫面可能開很久了：先拿最新存檔。網路慢就用畫面上的，之後存檔仍有衝突保護。
    const latest = await Promise.race([
      saveQuery.refetch().then((q) => q.data),
      new Promise<undefined>((done) => window.setTimeout(done, 4000)),
    ]).catch(() => undefined);
    const saves = latest ?? saveQuery.data;
    const data = saves?.[slot];
    if (!saves || !data) return;
    const identity = saves.viewerSlot ?? null;
    const unknownGuest = identity === null;
    const guest = unknownGuest || identity !== slot;
    if (!unknownGuest && guest && (fresh || !data.stateJson)) {
      setStartError(`${SLOT_LABEL[slot]} 還沒有存檔，暫時測試遊玩不能替對方建立或重置存檔。請 ${SLOT_LABEL[slot]} 本人先開始自己的存檔。`);
      return;
    }
    if (fresh && data.stateJson && !guest) {
      try {
        await api.resetGame({ slot });
      } catch (error) {
        setStartError(error instanceof Error ? error.message : "重新開始失敗，原存檔已保留，請再試一次。");
        return;
      }
    }
    if (!fresh && data.stateJson && !applySaveState(data.stateJson)) {
      setStartError(`${SLOT_LABEL[slot]} 的存檔資料損壞，已保留原存檔且沒有開始遊戲，避免覆蓋進度。請從備份恢復，或聯絡 Muse 檢查。`);
      return;
    }
    setStartError("");
    setStartConfirmReset(null);
    saveBaseRef.current = fresh ? null : data.updatedAt;
    guestRef.current = guest;
    setGuestMode(guest);
    unknownGuestRef.current = unknownGuest;
    setUnknownGuestMode(unknownGuest);
    activeSlotRef.current = slot;
    setActiveSlot(slot);
    dirtyRef.current = false;
    dirtyVersionRef.current = 0;
    savedVersionRef.current = 0;
    loadedRef.current = true;
    startGame(fresh || !data.stateJson, slot);
    if (!guest && (fresh || !data.stateJson)) saveSoon();
  };

  const resetAndStart = async (slot: SaveSlot) => {
    if (guestRef.current || unknownGuestRef.current) {
      toast(unknownGuestRef.current ? "訪客暫時遊玩不能重置存檔。" : "暫時測試遊玩不能重置對方的存檔。");
      return;
    }
    try {
      await api.resetGame({ slot });
    } catch (error) {
      toast(error instanceof Error ? error.message : "重新開始失敗，原存檔已保留，請再試一次。");
      return;
    }
    dirtyRef.current = false;
    dirtyVersionRef.current = 0;
    savedVersionRef.current = 0;
    saveBaseRef.current = null;
    unconfirmedSavesRef.current = [];
    loadedRef.current = true;
    startGame(true, slot);
    saveSoon();
  };

  // Back to the start screen to switch slots: save the current slot first,
  // then reload so the other slot loads through the normal start path.
  const switchSlot = async () => {
    if (unknownGuestRef.current) {
      window.location.reload();
      return;
    }
    if (guestRef.current) {
      if (dirtyRef.current) { pendingSwitchRef.current = true; setConfirmManualSave(true); return; }
      window.location.reload();
      return;
    }
    if (activeSlotRef.current && !(await requestSaveNow())) {
      toast("存檔失敗，先不要切換存檔，請檢查網路後再試一次。");
      return;
    }
    window.location.reload();
  };

  // ---- 獎勵休假輪流排休 ----
  // Reward leave is scheduled in rotation, never all at once: each unit
  // (branch / HQ department / factory) has a daily cap, leave starts from
  // tomorrow at the earliest, and extra people queue onto following days
  // in order. On the scheduled day the person rests (shift off); the next
  // day they automatically return to their original shift.
  const leaveUnitKey = (st: Staff) =>
    st.branchId === "taipei-hq" ? `hq:${st.dept ?? ""}` : st.branchId;
  const leaveDailyCap = (st: Staff) => (st.branchId === "taipei-hq" ? 1 : 2);
  const findLeaveSlot = (st: Staff, earliest: number): number => {
    const g = gameRef.current;
    const unit = leaveUnitKey(st);
    for (let day = earliest; day < earliest + 365; day++) {
      let unitCount = 0;
      let roleCount = 0;
      for (const other of g.staff) {
        if (other === st) continue;
        const scheduled = (other.leavePendingDays ?? 0) > 0 && other.leaveScheduledDay === day;
        const resting = (other.restUntilDay ?? 0) >= day && other.shift === "off"
          && (other.leaveReturnShift !== undefined || (other.leavePendingDays ?? 0) > 0);
        if (!scheduled && !resting) continue;
        if (leaveUnitKey(other) !== unit) continue;
        unitCount += 1;
        if (other.role === st.role) roleCount += 1;
      }
      // Daily cap per unit, and at most one person per role per day in
      // the same unit, so a whole shift/role never disappears together.
      if (unitCount < leaveDailyCap(st) && roleCount < 1) return day;
    }
    return earliest + 365;
  };
  // Grant one reward-leave day and put it into the rotation. Returns the
  // scheduled day (the day they will actually rest).
  // 待休已滿 LEAVE_PENDING_MAX 天就不再增加，回傳 null。
  const scheduleRewardLeave = (st: Staff): number | null => {
    const g = gameRef.current;
    if (!canGrantLeave(st)) return null;
    st.leaveBalance = (st.leaveBalance ?? 0) + 1;
    st.leavePendingDays = (st.leavePendingDays ?? 0) + 1;
    st.mood = Math.min(100, st.mood + 10);
    if ((st.leaveScheduledDay ?? 0) > g.day) return st.leaveScheduledDay!;
    const day = findLeaveSlot(st, g.day + 1);
    st.leaveScheduledDay = day;
    return day;
  };
  const leaveScheduleSummary = (entries: { st: Staff; day: number }[]): string => {
    const byDay = new Map<number, string[]>();
    for (const { st, day } of entries) {
      const list = byDay.get(day) ?? [];
      list.push(st.name);
      byDay.set(day, list);
    }
    return [...byDay.entries()].sort((a, b) => a[0] - b[0])
      .slice(0, 5)
      .map(([day, names]) => `第 ${day} 天 ${names.slice(0, 4).join("、")}${names.length > 4 ? `等 ${names.length} 人` : ""}`)
      .join("；") + (byDay.size > 5 ? `；其後 ${byDay.size - 5} 天依序輪休` : "");
  };
  // Run at day rollover: return yesterday's leave-takers to their shift,
  // start today's scheduled reward leave, queue any remaining pending
  // days back into the rotation.
  const processLeaveSchedule = (): string => {
    const g = gameRef.current;
    const returned: string[] = [];
    const restingToday: string[] = [];
    for (const st of g.staff) {
      if (endLeaveIfDue(st, g.day)) returned.push(st.name);
    }
    for (const st of g.staff) {
      if ((st.leavePendingDays ?? 0) <= 0) continue;
      if ((st.leaveScheduledDay ?? 0) > g.day) continue;
      if ((st.restUntilDay ?? 0) >= g.day) continue; // 正在休別的假，輪到隔天再排
      startLeave(st, g.day); // 原本是備用的人，休完仍回備用，不會變成早班
      st.energy = 100;
      st.mood = Math.min(100, st.mood + 14);
      st.leavePendingDays = Math.max(0, (st.leavePendingDays ?? 0) - 1);
      st.leaveBalance = Math.max(0, (st.leaveBalance ?? 0) - 1);
      restingToday.push(st.name);
      st.leaveScheduledDay = st.leavePendingDays > 0
        ? findLeaveSlot(st, g.day + 1)
        : 0;
    }
    const parts: string[] = [];
    if (restingToday.length) {
      parts.push(`獎勵休假輪排：${restingToday.slice(0, 5).join("、")}${restingToday.length > 5 ? `等 ${restingToday.length} 人` : ""}今天輪休`);
    }
    if (returned.length) {
      parts.push(`${returned.slice(0, 5).join("、")}${returned.length > 5 ? `等 ${returned.length} 人` : ""}休假結束回崗位`);
    }
    return parts.join("；");
  };

  const nextDay = () => {
    setClosedDay(false);
    const g = gameRef.current;
    g.day += 1;
    clockRef.current = 9 * 60;
    todayRef.current = emptyToday();
    sceneRef.current?.clearCustomers();
    solvingRef.current = { shift: "", checkout: null, stock: null };
    previewRef.current = null;
    clearRestState();
    for (const s of g.staff) {
      s.energy = Math.min(100, Math.max(s.energy + 45, 88)); // 睡一晚體力恢復到至少 88
      s.workedSinceBreak = 0;
      s.halfDayKey = halfDayKeyOf(g.day, clockRef.current);
      s.halfDayEnergyLoss = 0;
    }
    const leaveNote = processLeaveSchedule();
    const prNote = processPrDayRollover();
    dayEndRef.current = false;
    g.quests = freshQuests(g.day, g.tasksDone);
    // 股價每日波動：營收、滿意度、分店數與隨機市場情緒
    if (g.company.stage !== "private") {
      const drift = (g.satisfaction - 68) / 900 + Math.min(0.01, (g.branches.length - 2) * 0.004)
        + priceReversion(g.company.sharePrice, g.company.stage, g.branches.length, g.company.sharesOutstanding)
        + (g.pr.reputation - 60) / 2500 + (g.pr.investorInterest - 30) / 4000
        - g.pr.pendingNegative.length * 0.008
        + (Math.random() - 0.46) * 0.05;
      g.company.sharePrice = Math.max(2, Math.round(g.company.sharePrice * (1 + drift) * 100) / 100);
      g.company.priceHistory = [...g.company.priceHistory.slice(-29), g.company.sharePrice];
    }
    // 員工主動找店長面談：每天 1-3 件薪資/休假/調職/升職/培訓請求
    const pendingCount = g.requests.filter((r) => r.status === "pending").length;
    if (pendingCount < 5) {
      const n = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) generateStaffRequest();
      if (n > 0) toast(`有 ${n} 位員工想找店長面談（薪資／休假／調職），到「員工集中管理」處理。`);
    }
    setDaySummary(null);
    const branch = BRANCHES.find((b) => b.id === g.branchId) ?? BRANCHES[0]!;
    weatherRef.current = pickWeather(branch);
    setWeather(weatherRef.current);
    sceneRef.current?.setEnvironment({ hour: 9, weather: weatherRef.current });
    syncCelebrityScene();
    sceneRef.current?.setPaused(false);
    sceneRef.current?.setStaff(staffModes());
    gameAudio.unlock();
    gameAudio.playBranchMusic(g.branchId);
    gameAudio.setAmbience(zoneIdRef.current, weatherRef.current, true);
    gameAudio.sfx("doorChime");
    window.setTimeout(() => gameAudio.speakRandom(g.branchId, "staff", true), 600);
    // 昨天剛週結算而且資金為負：開店前先選重整方案。重新載入也會走到這裡。
    if (g.money < 0 && g.weekly.lastSettledDay === g.day - 1)
      setRescue(rescueOptions(-g.money, INITIAL_PRODUCTS.reduce((a, p) =>
        a + Math.floor((g.stock[p.id] ?? 0) / 2) * p.cost, 0)));
    const seasonToday = seasonOf(g.day);
    if (seasonToday.dayInSeason === 1)
      toast(`新的一季：${seasonToday.season.name}！${seasonToday.season.tip}第 22 天起是城市活動週，客流 +15%。`);
    else if (seasonToday.dayInSeason === 20)
      toast(`城市活動週後天開始：${seasonToday.season.theme}會熱賣，先備貨並排好收銀人手。`);
    updateChallengeRef.current();
    toast(`第 ${g.day} 天，開店營業！${leaveNote ? `${leaveNote}。` : ""}${prNote ? `${prNote}。` : ""}`);
    saveSoon();
    bump();
  };

  const togglePause = () => {
    const next = !paused;
    setPaused(next);
    sceneRef.current?.setPaused(next || !startedRef.current);
    if (next) {
      gameAudio.stopMusic();
      gameAudio.setAmbience(zoneIdRef.current, weatherRef.current, false);
    } else if (startedRef.current) {
      gameAudio.unlock();
      gameAudio.playBranchMusic(gameRef.current.branchId);
      gameAudio.setAmbience(zoneIdRef.current, weatherRef.current, true);
    }
  };

  // ---- interaction ----
  const near = nearId ? INTERACTABLES.find((i) => i.id === nearId) ?? null : null;
  const doInteract = useCallback(() => {
    if (!near || !startedRef.current || dayEndRef.current) return;
    // Standing at the active role task's workstation opens the first-person
    // workstation experience (real tools, both hands, challenge steps).
    const activeTask = taskRef.current;
    if (activeTask && activeTask.targetId === near.id) {
      openWorkstation(activeTask.role, activeTask.title);
      return;
    }
    // 角色實際坐/躺/站到商品本身的位置，並彈出使用說明與體驗效果視窗
    sceneRef.current?.playPose(near.pose, near.spot);
    gameRef.current.quests.counts.experience += 1;
    setRated(0);
    setExperience({ id: near.id, name: near.name, verb: near.verb, instructions: near.instructions, effect: near.effect });
    // 依互動對象的場景動作音效
    gameAudio.sfx(
      near.id === "checkoutDesk" || near.id === "serviceDesk" ? "register"
      : near.id === "restaurantKitchen" ? "sizzle"
      : near.id === "restaurant" || near.id === "restaurantCounter" || near.id === "driveThru" ? "ding"
      : near.id === "warehousePick" || near.id === "marketShelf" ? "paper"
      : near.id === "cart" ? "cartRoll"
      : near.id === "bathtub" || near.id === "wc" ? "splash"
      : near.id === "factoryProduction" ? "saw"
      : near.id.startsWith("factory") || near.id === "wardrobe" || near.id === "desk" ? "screwdriver"
      : near.id === "pickup" ? "truckHorn"
      : near.id === "entranceDesk" ? "bell"
      : "pop");
    const g = gameRef.current;
    const now = Date.now();
    const lastAt = interactCooldownRef.current.get(near.id) ?? 0;
    const onCooldown = now - lastAt < 20000;
    if (!onCooldown) {
      interactCooldownRef.current.set(near.id, now);
      g.satisfaction = Math.min(100, g.satisfaction + near.satisfaction);
      addXp(4);
      if (near.id === "staffSofa") {
        for (const s of g.staff) s.energy = Math.min(100, s.energy + 6);
      }
    }
    toast(near.toast);
    saveSoon();
    bump();
  }, [near, toast, beep, addXp, saveSoon, bump]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "e" || k === " ") { e.preventDefault(); doInteract(); }
      if (k === "q") sceneRef.current?.rotateCamera(0.45);
      if (k === "r") sceneRef.current?.rotateCamera(-0.45);
      if (k === "+" || k === "=") sceneRef.current?.pitchCamera(0.3);
      if (k === "-" || k === "_") sceneRef.current?.pitchCamera(-0.3);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doInteract]);

  // ---- first-person workstation experience (all roles + customer) ----
  // Reference-photo view: stand at the counter, both hands hold the real
  // tool (scanner / spatula / hex key…), order card on top, joystick
  // bottom-left, big action button bottom-right, challenge steps inside.
  const FACTORY_ROLES: RoleId[] = ["designer", "developer", "production", "manufacturing", "tester"];
  const syncTaskTarget = (t: RoleTaskDef | null) => {
    // 工廠工作站在全新廠區地圖：在其他分店體驗工廠職位時不顯示遠處的
    // 任務光標，直接進入第一人稱工作站。
    if (!t || (FACTORY_ROLES.includes(t.role) && gameRef.current.branchId !== "taipei")) {
      sceneRef.current?.setTaskTarget(null);
      return;
    }
    const target = INTERACTABLES.find((i) => i.id === t.targetId);
    sceneRef.current?.setTaskTarget(target ? { x: target.x, z: target.z } : null);
  };
  const openWorkstation = (wsRole: WorkstationRole, taskTitle: string) => {
    // Guard every scene/audio call: a failure here must never crash the
    // whole game back to the start screen (reported for delivery).
    try {
      const factoryAway = wsRole !== "customer" && FACTORY_ROLES.includes(wsRole)
        && gameRef.current.branchId !== "taipei";
      const target = factoryAway ? undefined
        : taskRef.current && wsRole !== "customer"
          ? INTERACTABLES.find((i) => i.id === taskRef.current!.targetId)
          : INTERACTABLES.find((i) => i.id === "checkoutDesk");
      if (wsRole === "driver") {
        // Stand south-west of the staging yard looking north-east so the
        // warehouse and the CIS trucks are both in frame with clear space
        // between them (previously teleported between the warehouse wall
        // and the trucks, so they overlapped and filled the screen).
        sceneRef.current?.teleportFacing(102, 86, Math.atan2(-(126 - 102), -(52 - 86)), -0.1);
      } else if (target) {
        const yaw = Math.atan2(-(target.x - target.spot.x), -(target.z - target.spot.z));
        sceneRef.current?.teleportFacing(target.spot.x, target.spot.z, yaw, -0.22);
      }
      sceneRef.current?.setWorkstationHands(wsRole);
      gameAudio.setDucked(true);
      gameAudio.sfx("whoosh");
    } catch { /* workstation overlay still opens below */ }
    setExperience(null);
    closePanel();
    setWorkstation({ role: wsRole, taskTitle });
  };
  const chooseRole = (r: RoleId) => {
    // 全部職位都能第一人稱體驗，包含 G-Dragon 老闆本人、工廠五部門
    // 與貨車司機。老闆體驗先前往總部專屬辦公室；工廠在全新廠區地圖，
    // 在台北時直接到該部門工作站，其他分店也能進入工作站體驗。
    setRole(r);
    if (r === "boss") goTaipeiCampus(-109.5, 34.5, Math.PI);
    if (mode === "customer") { setMode("manager"); sceneRef.current?.setPlayerMode("manager"); }
    const pool = ROLE_TASKS.filter((t) => t.role === r);
    const t = pool[Math.floor(Math.random() * pool.length)]!;
    taskRef.current = t;
    setTask(t);
    syncTaskTarget(t);
    sceneRef.current?.setPlayerRole(r);
    const roleName = ROLES.find((x) => x.id === r)?.name ?? "";
    toast(r === "boss"
      ? `開始實際體驗「${roleName}」：你就是老闆本人，先到總部專屬辦公室，再巡視八部門、簽核新品與主持主管會議。`
      : FACTORY_ROLES.includes(r) && g.branchId !== "taipei"
        ? `開始實際體驗「${roleName}」：獨立製造廠在全新廠區地圖，這裡直接進入第一人稱工廠工作站，雙手拿真實工具操作。`
        : `開始實際體驗「${roleName}」：${t.title}。第一人稱站在工作站前，雙手拿真實工具操作。`);
    openWorkstation(r, t.title);
  };
  const chooseCustomerExperience = () => {
    if (mode !== "customer") { setMode("customer"); sceneRef.current?.setPlayerMode("customer"); }
    sceneRef.current?.setPlayerRole(null);
    toast("開始實際體驗「客人」：照購物清單在貨架選商品、推車、排隊結帳付款。");
    openWorkstation("customer", "客人購物結帳體驗");
  };
  const exitWorkstation = () => {
    sceneRef.current?.setWorkstationHands(null);
    gameAudio.setDucked(false);
    setWorkstation(null);
  };
  const backToRolesFromWorkstation = () => {
    sceneRef.current?.setWorkstationHands(null);
    gameAudio.setDucked(false);
    setWorkstation(null);
    setPanelHistory(["menu"]);
    setPanel("roles");
  };
  const completeWorkstation = (result: WorkstationResult) => {
    const g2 = gameRef.current;
    if (result.role === "customer") {
      const total = Math.min(g2.wallet, result.total);
      g2.wallet -= total;
      bookStoreRevenue(total);
      g2.totalSales += total;
      todayRef.current.sales += total;
      g2.bag = [...g2.bag, ...result.items].slice(-200);
      g2.quests.counts.cart += 1;
      g2.satisfaction = Math.min(100, g2.satisfaction + 2);
      addXp(10);
      toast(`客人體驗完成（${result.grade} 級 ${result.score} 分）：買了 ${result.items.length} 件商品共 ${fmt(total)}，已放入購物袋。`);
    } else {
      const currentTask = taskRef.current;
      const taskReward = currentTask && currentTask.role === result.role ? currentTask.reward : 0;
      const doneToday = todayRef.current.jobs[result.role] ?? 0;
      const repeat = repeatFactor(doneToday);
      todayRef.current.jobs[result.role] = doneToday + 1;
      const reward = Math.round((taskReward + result.reward) * jobRewardScale(g2.branches.length) * repeat / 5) * 5;
      g2.money += reward;
      const gradeBonus = result.grade === "S" ? 1.2 : result.grade === "A" ? 1 : result.grade === "B" ? 0.8 : 0.5;
      const growth = awardOnsiteGrowth(repeat * gradeBonus);
      g2.tasksDone += 1;
      g2.quests.counts.experience += 1;
      g2.satisfaction = Math.min(100, g2.satisfaction + (result.grade === "S" || result.grade === "A" ? 2 : 1));
      addXp(Math.round(((currentTask?.xp ?? 10) + result.score / 8) * Math.max(0.35, repeat)));
      toast(`職位體驗完成（${result.grade} 級 ${result.score} 分）：${workstation?.taskTitle ?? "工作站任務"}，獎勵 ${fmt(reward)}${growth > 0 ? `・本店成長 +${growth}${g2.branches.length > 1 ? "，其他分店也學到做法" : ""}` : ""}。${doneToday >= 1 ? "同職位今天重複做，效果會遞減，換個職位更划算。" : ""}`);
      const pool = ROLE_TASKS.filter((t) => t.role === result.role && t.title !== currentTask?.title);
      const next = pool[Math.floor(Math.random() * pool.length)] ?? currentTask;
      if (next) {
        taskRef.current = next;
        setTask(next);
        syncTaskTarget(next);
      }
    }
    gameAudio.setDucked(false);
    gameAudio.sfx(result.grade === "S" || result.grade === "A" ? "levelup" : "success");
    if (result.role === "customer") gameAudio.sfx("register");
    saveSoon(); bump();
  };

  // ---- incident resolution (conflicts, thief, disasters, utilities) ----
  const applyUtilityScene = useCallback(() => {
    const now = Date.now();
    const eff = effectsRef.current;
    sceneRef.current?.setUtilityState({
      powerOut: eff.powerUntil > now, waterOut: eff.waterUntil > now, typhoon: eff.typhoonUntil > now,
    });
  }, []);

  const finishIncident = useCallback((result: string, good: boolean) => {
    gameRef.current.quests.counts.incident += 1;
    toast(result);
    gameAudio.sfx(good ? "success" : "error");
    gameAudio.setDucked(false);
    sceneRef.current?.clearIncident();
    applyUtilityScene();
    incidentRef.current = null;
    setIncident(null);
    saveSoon(); bump();
  }, [toast, beep, applyUtilityScene, saveSoon, bump]);

  // Guard catches / thief escapes on their own while the popup is open
  thiefAutoRef.current = (caught: boolean) => {
    if (incidentRef.current?.type !== "thief") return;
    const g = gameRef.current;
    const guard = roleOnDuty("security")[0];
    if (caught) {
      g.satisfaction = Math.min(100, g.satisfaction + 4);
      g.money += 800;
      addXp(20);
      finishIncident(`警衛 ${guard?.name ?? ""} 成功攔截扒手，錢包物歸原主，客人鼓掌叫好！滿意度 +4，獎勵 A$800。`, true);
    } else {
      g.satisfaction = Math.max(0, g.satisfaction - 5);
      g.money -= 1200;
      finishIncident("扒手逃出賣場了…店家賠償受害客人 A$1,200，滿意度 -5。安排警衛值班能提高攔截率。", false);
    }
  };

  // Close option for the incident popup: staff keep order on site for now,
  // the situation is rescheduled instead of forcing a choice.
  const dismissIncident = useCallback(() => {
    if (!incidentRef.current) return;
    const g = gameRef.current;
    g.satisfaction = Math.max(0, g.satisfaction - 1);
    toast("已關閉突發狀況視窗，員工先在現場維持秩序，稍後再處理（滿意度 -1）。");
    sceneRef.current?.clearIncident();
    applyUtilityScene();
    incidentRef.current = null;
    setIncident(null);
    saveSoon(); bump();
  }, [toast, applyUtilityScene, saveSoon, bump]);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (mystery?.phase === "report") setMystery(null);
      else if (incident) dismissIncident();
      else if (workstation) exitWorkstation();
      else if (dialogue) setDialogue(null);
      else if (experience) { setExperience(null); sceneRef.current?.cancelPose(); }
      else if (showHelp) setShowHelp(false);
      else if (panel) backPanel();
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [incident, workstation, dialogue, experience, showHelp, panel, dismissIncident, mystery]);

  const triggerIncident = (type: IncidentType) => {
    if (incidentRef.current || !startedRef.current) return;
    incidentRef.current = { type };
    setIncident({ type });
    closePanel();
    sceneRef.current?.spawnIncident(type);
    gameAudio.sfx(type === "earthquake" || type === "typhoon" ? "thunder" : "alarm");
    gameAudio.setDucked(true);
    toast(`${INCIDENTS[type].title}！請選擇處理方法。`);
  };

  const resolveIncident = (choiceId: string) => {
    if (!incident) return;
    if (incident.cityEvent) { resolveCityEvent(choiceId); return; }
    const g = gameRef.current;
    const type = incident.type;
    const roll = Math.random();
    const now = Date.now();
    const guard = roleOnDuty("security")[0];
    if (type === "thief") {
      if (choiceId === "guard") {
        sceneRef.current?.boostGuard();
        const chance = guard ? 0.55 + (guard.skill ?? 70) / 220 : 0.18;
        if (roll < chance) {
          g.satisfaction = Math.min(100, g.satisfaction + 4);
          g.money += 800; addXp(20);
          finishIncident(`警衛 ${guard?.name ?? "（店長親自）"} 攔截成功，奪回錢包！滿意度 +4，獎勵 A$800。`, true);
        } else {
          g.satisfaction = Math.max(0, g.satisfaction - 4);
          g.money -= 1000;
          finishIncident("扒手掙脫逃走了…賠償客人 A$1,000，滿意度 -4。警衛值班時攔截成功率更高。", false);
        }
      } else if (choiceId === "police") {
        g.satisfaction = Math.max(0, g.satisfaction - 2);
        g.money -= 500; addXp(10);
        finishIncident("警方封鎖出口抓到扒手，但店譽受影響並支出 A$500，滿意度 -2。", roll < 0.6);
      } else {
        g.satisfaction = Math.max(0, g.satisfaction - 1);
        g.money -= 800; addXp(8);
        finishIncident("你安撫並賠償受害客人 A$800，客人情緒平復；扒手趁亂逃走，滿意度 -1。", false);
      }
      return;
    }
    if (type === "earthquake") {
      if (choiceId === "evacuate") {
        g.satisfaction = Math.min(100, g.satisfaction + 2);
        g.money -= 1500; addXp(18);
        finishIncident("警衛與員工引導客人有序疏散到停車場，全員平安！清理倒落商品支出 A$1,500，滿意度 +2。", true);
      } else if (choiceId === "shelter") {
        if (roll < 0.7) { g.satisfaction = Math.min(100, g.satisfaction + 1); g.money -= 800; addXp(14); finishIncident("客人躲在堅固家具旁避開倒落物，搖晃停止後恢復營業，清理支出 A$800，滿意度 +1。", true); }
        else { g.satisfaction = Math.max(0, g.satisfaction - 4); g.money -= 2500; finishIncident("倒落商品砸傷客人，送醫與賠償支出 A$2,500，滿意度 -4。", false); }
      } else {
        g.satisfaction = Math.min(100, g.satisfaction + 1);
        g.money -= 1000; addXp(16);
        finishIncident(`警衛 ${guard?.name ?? ""} 巡查各區貨架，扶起倒落商品並協助客人，支出 A$1,000，滿意度 +1。`, true);
      }
      return;
    }
    if (type === "typhoon") {
      if (choiceId === "closeEntrance") {
        effectsRef.current.typhoonUntil = now + 45000;
        g.satisfaction = Math.min(100, g.satisfaction + 1); addXp(14);
        finishIncident("入口暫時關閉防風防雨，店內客人安心繼續逛。颱風期間客流量下降，約 45 秒後遠離。", true);
      } else if (choiceId === "earlyClose") {
        effectsRef.current.typhoonUntil = now + 60000;
        g.satisfaction = Math.max(0, g.satisfaction - 2);
        g.money -= 2000; addXp(10);
        finishIncident("提前打烊疏散客人回家，安全第一。今日營業受影響，支出 A$2,000，滿意度 -2。", false);
      } else {
        effectsRef.current.typhoonUntil = now + 40000;
        g.money -= 1200;
        if (roll < 0.75) { g.satisfaction = Math.min(100, g.satisfaction + 2); addXp(16); finishIncident("門窗招牌加固完成，維持營業，客人稱讚應變得宜！支出 A$1,200，滿意度 +2。", true); }
        else { g.satisfaction = Math.max(0, g.satisfaction - 3); g.money -= 1800; finishIncident("強風吹壞入口玻璃，維修支出共 A$3,000，滿意度 -3。", false); }
      }
      return;
    }
    if (type === "power") {
      if (choiceId === "generator") {
        effectsRef.current.powerUntil = now + 20000;
        g.money -= 1500; addXp(16);
        g.satisfaction = Math.min(100, g.satisfaction + 1);
        finishIncident("備用發電機啟動中，約 20 秒後恢復供電。燃料支出 A$1,500，客人安心等待，滿意度 +1。", true);
      } else if (choiceId === "repair") {
        effectsRef.current.powerUntil = now + 50000;
        addXp(10);
        finishIncident("已請電力公司搶修，停電約 50 秒。期間緊急照明引導，客流與成交下降，餐廳暫停出餐。", false);
      } else {
        effectsRef.current.powerUntil = now + 35000;
        g.satisfaction = Math.max(0, g.satisfaction - 3);
        g.money -= 1000; addXp(8);
        finishIncident("暫停營業並疏散客人，支出 A$1,000，滿意度 -3。電力約 35 秒後恢復。", false);
      }
      return;
    }
    if (type === "water") {
      if (choiceId === "waterRepair") {
        effectsRef.current.waterUntil = now + 25000;
        g.money -= 1800; addXp(16);
        g.satisfaction = Math.min(100, g.satisfaction + 1);
        finishIncident("水車與維修人員趕到，約 25 秒後恢復供水。支出 A$1,800，滿意度 +1。", true);
      } else if (choiceId === "bottled") {
        effectsRef.current.waterUntil = now + 45000;
        g.money -= 400; addXp(12);
        finishIncident("免費發放瓶裝水安撫客人，支出 A$400。餐廳與廁所暫停約 45 秒直到供水恢復。", roll < 0.6);
      } else {
        effectsRef.current.waterUntil = now + 40000;
        g.satisfaction = Math.max(0, g.satisfaction - 3); addXp(8);
        finishIncident("餐廳與廁所暫停使用並張貼公告，客人抱怨，滿意度 -3。約 40 秒後恢復供水。", false);
      }
      return;
    }
    // conflict / couple / kid
    if (choiceId === "persuade") {
      if (roll < 0.75) { g.satisfaction = Math.min(100, g.satisfaction + 3); addXp(15); finishIncident("勸導成功！客人冷靜下來道歉，圍觀客人給了好評，滿意度 +3。", true); }
      else { g.satisfaction = Math.max(0, g.satisfaction - 2); addXp(6); finishIncident("勸導了好一陣子才平息，客人悻悻離開，滿意度 -2。", false); }
    } else if (choiceId === "stop") {
      if (roll < 0.5) { g.satisfaction = Math.min(100, g.satisfaction + 1); addXp(10); finishIncident("及時阻止，狀況解除，滿意度 +1。", true); }
      else { g.satisfaction = Math.max(0, g.satisfaction - 4); finishIncident("客人覺得被冒犯，大聲抱怨後離開，滿意度 -4。", false); }
    } else {
      g.satisfaction = Math.max(0, g.satisfaction - 2);
      g.money -= 500; addXp(8);
      finishIncident("警方到場處理，狀況平息，但店譽受影響並支出 A$500，滿意度 -2。", false);
    }
  };


  // ---- city current-affairs events (random mission challenges) ----
  const triggerCityEvent = (def: CityEventDef, branchId: string) => {
    if (incidentRef.current || !startedRef.current) return;
    const branch = BRANCHES.find((b) => b.id === branchId);
    const city = branch?.city ?? branchId;
    const here = branchId === gameRef.current.branchId;
    incidentRef.current = { type: def.visual, cityEvent: { defId: def.id, branchId, city } };
    setIncident(incidentRef.current);
    closePanel();
    if (here) sceneRef.current?.spawnIncident(def.visual);
    gameAudio.sfx("alarm");
    gameAudio.setDucked(true);
    toast(`時事挑戰：${def.title}${here ? "" : `（${city}店傳來緊急通報）`}！請選擇處理方法。`);
  };
  const triggerRandomCityEvent = () => {
    const g2 = gameRef.current;
    if (incidentRef.current || !g2.branches.length) return;
    const branchId = g2.branches[Math.floor(Math.random() * g2.branches.length)]!;
    const pool = cityEventsFor(branchId);
    const def = pool[Math.floor(Math.random() * pool.length)]!;
    triggerCityEvent(def, branchId);
  };
  const resolveCityEvent = (choiceId: string) => {
    const active = incidentRef.current;
    if (!active?.cityEvent) return;
    const def = CITY_EVENTS.find((e) => e.id === active.cityEvent!.defId);
    const choice = def?.choices.find((c) => c.id === choiceId);
    if (!def || !choice) return;
    const g2 = gameRef.current;
    const guards = roleOnDuty("security");
    const guardBoost = guards.length ? Math.min(0.14, guards.reduce((a, x) => a + (x.skill ?? 70), 0) / guards.length / 700) : 0;
    const trainingBoost = (g2.benefits.training ?? 0) * 0.03
      + Math.min(0.06, g2.staff.reduce((a, x) => a + (x.trainingLv ?? 0), 0) / 400);
    const chance = Math.min(0.97, choice.chance + guardBoost + trainingBoost);
    const success = Math.random() < chance;
    g2.money -= choice.cost;
    if (success) {
      g2.satisfaction = Math.min(100, g2.satisfaction + choice.sat);
      addXp(18 + def.severity * 6);
      if (g2.company.stage !== "private") {
        g2.company.sharePrice = Math.max(2, Math.round(g2.company.sharePrice * 1.015 * 100) / 100);
        g2.company.priceHistory = [...g2.company.priceHistory.slice(-29), g2.company.sharePrice];
      }
      finishIncident(`${def.title}處理完成：${choice.success}（支出 ${fmt(choice.cost)}，滿意度 +${choice.sat}）`, true);
    } else {
      const extra = Math.round(choice.cost * 0.6);
      g2.money -= extra;
      g2.satisfaction = Math.max(0, g2.satisfaction - (2 + def.severity));
      addXp(8);
      if (g2.company.stage !== "private") {
        g2.company.sharePrice = Math.max(2, Math.round(g2.company.sharePrice * 0.97 * 100) / 100);
        g2.company.priceHistory = [...g2.company.priceHistory.slice(-29), g2.company.sharePrice];
      }
      finishIncident(`${def.title}處理不順：${choice.fail}（支出 ${fmt(choice.cost + extra)}，滿意度 -${2 + def.severity}）`, false);
      if (Math.random() < 0.5) spawnNegativeNews("事件處理不順被媒體報導", def.severity >= 3 ? 1 : 0);
    }
  };

  // ---- employee training & HR management ----
  const generateStaffRequest = (specificId?: number) => {
    const g2 = gameRef.current;
    const pool = g2.staff.filter((st) => !g2.requests.some((r) => r.staffId === st.id && r.status === "pending"));
    const staff = (specificId != null ? g2.staff.find((st) => st.id === specificId) : undefined)
      ?? pool[Math.floor(Math.random() * pool.length)];
    if (!staff || !pool.includes(staff)) return;
    const otherBranches = g2.branches.filter((id) => id !== staff.branchId);
    const types: StaffRequest["type"][] = ["salary", "salary", "leave", "leave", "training", "promotion",
      ...(otherBranches.length ? ["transfer" as const] : [])];
    const type = types[Math.floor(Math.random() * types.length)]!;
    const roleName = ROLES.find((r) => r.id === staff.role)?.name ?? staff.role;
    const reasons: Record<StaffRequest["type"], string> = {
      salary: `店長，我在${roleName}崗位表現穩定（績效 ${staffPerformance(staff)}），希望能面談調薪，反映我的工作成果。`,
      leave: "店長，我最近身心有點疲累，希望能申請休假調整狀態，回來會更有精神服務客人。",
      transfer: "店長，我想申請調職到其他分店學習不同城市的經營方式，也方便照顧家人。",
      promotion: `店長，我自認已能獨當一面（績效 ${staffPerformance(staff)}），希望爭取升職機會，帶領團隊。`,
      training: "店長，我想參加員工培訓課程提升專業能力，未來能服務更多客人、處理更複雜的工作。",
    };
    const req: StaffRequest = {
      id: `req-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
      staffId: staff.id, staffName: staff.name, type,
      amount: type === "salary" ? 30 + Math.floor(Math.random() * 5) * 10
        : type === "leave" ? 1 + Math.floor(Math.random() * 3) : 0,
      branchId: type === "transfer" ? otherBranches[Math.floor(Math.random() * otherBranches.length)] : undefined,
      reason: reasons[type], day: g2.day, status: "pending",
    };
    g2.requests = [req, ...g2.requests].slice(0, 30);
    return req;
  };
  const staffById = (id: number) => gameRef.current.staff.find((st) => st.id === id);
  const hrActions = {
    onRaise: (id: number, pct: number) => {
      const st = staffById(id); if (!st) return;
      const delta = Math.max(10, Math.round((st.wage ?? 450) * pct));
      st.wage = (st.wage ?? 450) + delta;
      st.lastRaiseDay = gameRef.current.day;
      st.mood = Math.min(100, st.mood + 10);
      toast(`為 ${st.name} 加薪 ${Math.round(pct * 100)}%：日薪 +${fmt(delta)}，現在 ${fmt(st.wage)}（每週結算）。心情大增！`);
      saveSoon(); bump();
    },
    onAdjustWage: (id: number, delta: number) => {
      const st = staffById(id); if (!st) return;
      const floor = wageFloor(branchRegionalWage(BRANCHES.find((b) => b.id === st.branchId)?.dailyIncome ?? BRANCHES[0]!.dailyIncome));
      if (delta < 0 && (st.wage ?? 450) <= floor) {
        toast(`${st.name} 的日薪已在當地最低標準 ${fmt(floor)}，不能再調降。`);
        return;
      }
      if (delta < 0) delta = Math.max(delta, floor - (st.wage ?? 450));
      st.wage = (st.wage ?? 450) + delta;
      st.mood = Math.max(10, Math.min(100, st.mood + (delta > 0 ? 6 : -12)));
      if (delta > 0) st.lastRaiseDay = gameRef.current.day;
      toast(delta > 0
        ? `${st.name} 日薪調高 ${fmt(delta)}，現在 ${fmt(st.wage)}。`
        : `${st.name} 日薪調降 ${fmt(-delta)}，現在 ${fmt(st.wage)}。員工心情明顯受影響，請留意留任。`);
      saveSoon(); bump();
    },
    onFire: (id: number) => {
      const g2 = gameRef.current;
      const st = staffById(id); if (!st) return;
      const severance = (st.wage ?? 450) * 7;
      g2.money -= severance;
      const fireIndex = g2.staff.findIndex((x) => x === st);
      if (fireIndex >= 0) g2.staff = g2.staff.filter((_, i) => i !== fireIndex);
      g2.requests = g2.requests.filter((r) => r.staffId !== id);
      endRest(id);
      for (const x of g2.staff) x.mood = Math.max(10, x.mood - 3);
      setSelectedStaffId(null);
      sceneRef.current?.setStaff(staffModes());
      toast(`已解除職務並開除 ${st.name}（考勤 ${staffAttendance(st)} 分），支付資遣費 ${fmt(severance)}，之後每週省 ${fmt((st.wage ?? 450) * 7)} 週薪。`);
      saveSoon(); bump();
    },
    // 點休假員工旁邊選項「排班」：直接排回崗位（總部依制度班），
    // 並結束目前休假狀態，之後照支日薪。
    onAssignShift: (id: number, shift: "morning" | "evening" | "off") => {
      const g2 = gameRef.current;
      const st = staffById(id); if (!st) return;
      postStaff(st, st.branchId === "taipei-hq" && shift !== "off" ? hqInstitutionalShift(g2, st) : shift);
      endRest(id);
      sceneRef.current?.setStaff(staffModes());
      toast(`${st.name} 已排班：${staffShiftLabel(st, g2.day)}，回崗位值班。`);
      saveSoon(); bump();
    },
    // 考勤控管多選：一鍵解除職務並開除勾選員工，嚴格控管人事支出。
    onBatchFire: (ids: number[]) => {
      const g2 = gameRef.current;
      const targets = [...new Set(ids)].map((id) => staffById(id)).filter((st): st is Staff => Boolean(st));
      if (!targets.length) return;
      const severance = targets.reduce((a, st) => a + (st.wage ?? 450) * 7, 0);
      const wageDay = targets.reduce((a, st) => a + (st.wage ?? 450), 0);
      const targetIds = new Set(targets.map((st) => st.id));
      g2.money -= severance;
      g2.staff = g2.staff.filter((st) => !targetIds.has(st.id));
      g2.requests = g2.requests.filter((r) => !targetIds.has(r.staffId));
      for (const st of targets) endRest(st.id);
      const moodHit = Math.min(12, 2 + targets.length);
      for (const x of g2.staff) x.mood = Math.max(10, x.mood - moodHit);
      setSelectedStaffId(null);
      sceneRef.current?.setStaff(staffModes());
      toast(`考勤控管：一鍵解除職務並開除 ${targets.length} 位低考勤員工（${targets.slice(0, 5).map((st) => `${st.name} 考勤${staffAttendance(st)}`).join("、")}${targets.length > 5 ? `等 ${targets.length} 人` : ""}），資遣費 ${fmt(severance)}，之後每週省人事成本 ${fmt(wageDay * 7)}。缺口可在集中管理「人員缺失」一鍵補齊。`);
      beep(240, 0.18, "sawtooth", 0.04);
      saveSoon(); bump();
    },
    onBonus: (id: number, amount: number) => {
      const g2 = gameRef.current; const st = staffById(id); if (!st) return;
      if (g2.money < amount) { toast(`資金不足，獎金需要 ${fmt(amount)}。`); return; }
      g2.money -= amount;
      st.bonusTotal = (st.bonusTotal ?? 0) + amount;
      st.mood = Math.min(100, st.mood + 12);
      st.energy = Math.min(100, st.energy + 8);
      toast(`發給優秀員工 ${st.name} 獎金 ${fmt(amount)}！累計獎金 ${fmt(st.bonusTotal)}，士氣大振。`);
      beep(1175, 0.14, "triangle", 0.05);
      saveSoon(); bump();
    },
    onRewardLeave: (id: number) => {
      const st = staffById(id); if (!st) return;
      // 輪流排休：排進輪排表（每店每天最多 2 人、總部每部門 1 人，
      // 從明天起依序），不是馬上全部休假。
      const day = scheduleRewardLeave(st);
      if (day === null) { toast(`${st.name} 已有 ${st.leavePendingDays} 天待休（最多累積 ${LEAVE_PENDING_MAX} 天），先休完再獎勵。`); return; }
      toast(`獎勵 ${st.name} 休假 1 天，已排入輪流排休：第 ${day} 天輪休（待休 ${st.leavePendingDays} 天），當天好好休息，隔天自動回原本的班別或備用。`);
      saveSoon(); bump();
    },
    onTraining: (id: number) => {
      const g2 = gameRef.current; const st = staffById(id); if (!st) return;
      if (g2.money < 2500) { toast("資金不足，員工培訓需要 A$2,500。"); return; }
      g2.money -= 2500;
      st.trainingLv = (st.trainingLv ?? 0) + 1;
      st.skill = Math.min(99, (st.skill ?? 70) + 4 + Math.floor(Math.random() * 4));
      st.mood = Math.min(100, st.mood + 6);
      toast(`${st.name} 完成員工培訓（Lv.${st.trainingLv}），能力提升到 ${st.skill}，服務品質與事件處理成功率上升。`);
      saveSoon(); bump();
    },
    onTravel: (id: number) => {
      const g2 = gameRef.current; const st = staffById(id); if (!st) return;
      if (g2.money < 6000) { toast("資金不足，員工旅遊需要 A$6,000。"); return; }
      g2.money -= 6000;
      st.trips = (st.trips ?? 0) + 1;
      st.mood = 100; st.energy = 100;
      toast(`招待 ${st.name} 員工旅遊（第 ${st.trips} 次）！心情與體力全滿，團隊向心力提升。`);
      saveSoon(); bump();
    },
    onTransfer: (id: number, branchId: string) => {
      const st = staffById(id); if (!st || !branchId) return;
      const city = BRANCHES.find((b) => b.id === branchId)?.city ?? branchId;
      st.branchId = branchId;
      // 總部調出分店：離開部門編制，改回分店早班（總部班別不帶進分店）
      st.dept = undefined;
      st.zone = ROLE_ZONE[st.role];
      if (st.shift === "office" || st.shift === "serviceLate") st.shift = "morning";
      endRest(id);
      const moveKey = `${gameRef.current.day}:${id}`;
      if (!movedTodayRef.current.has(moveKey)) { movedTodayRef.current.add(moveKey); st.mood = Math.min(100, st.mood + 8); }
      sceneRef.current?.setStaff(staffModes());
      toast(`${st.name} 已調職到${city}店，開始在新城市學習經營。`);
      saveSoon(); bump();
    },
    onGrantShares: (id: number) => {
      const g2 = gameRef.current; const st = staffById(id); if (!st) return;
      const grant = Math.min(100, g2.company.employeeSharePool);
      if (grant <= 0) { toast("員工持股池已用完，可在公司面板增發股份補充。"); return; }
      g2.company.employeeSharePool -= grant;
      st.shares = (st.shares ?? 0) + grant;
      st.mood = Math.min(100, st.mood + 12);
      toast(`授予 ${st.name} 公司股份 ${grant} 股（市值約 ${fmt(grant * g2.company.sharePrice)}），共持有 ${st.shares} 股。${g2.company.stage === "private" ? "上市上櫃後價值可望成長。" : "股價上漲時員工一起分享紅利。"}`);
      saveSoon(); bump();
    },
    onPromote: (id: number) => {
      const st = staffById(id); if (!st) return;
      if ((st.rank ?? 1) >= 5) { toast(`${st.name} 已是最高職級。`); return; }
      if (staffPerformance(st) < 65) { toast(`${st.name} 績效 ${staffPerformance(st)}，先培訓或獎勵提升到 65 以上再升職。`); return; }
      st.rank = (st.rank ?? 1) + 1;
      st.wage = Math.round((st.wage ?? 450) * 1.15);
      st.mood = Math.min(100, st.mood + 14);
      const labels = ["", "基層員工", "資深員工", "組長", "副店長", "店長／主管"];
      toast(`${st.name} 升職為「${labels[st.rank]}」，日薪調高到 ${fmt(st.wage)}！升職機會是重要的企業福利。`);
      saveSoon(); bump();
    },
    onInviteMeeting: (id?: number) => {
      if (id != null && gameRef.current.requests.some((r) => r.staffId === id && r.status === "pending")) {
        toast("這位員工已有待處理的面談，請先批准或婉拒。");
        return;
      }
      if (!takeLimit(limitSlot(), "meeting", gameRef.current.day)) {
        toast(`今天已主動約談 ${LIMITS.meeting.max} 位員工，明天再約；員工自己提出的面談不受影響。`);
        return;
      }
      const req = generateStaffRequest(id);
      if (!req) { toast("目前沒有可面談的員工（可能都已提出請求）。"); return; }
      toast(`${req.staffName} 來找店長面談：${req.type === "salary" ? "薪資" : req.type === "leave" ? "休假" : req.type === "transfer" ? "調職" : req.type === "promotion" ? "升職" : "培訓"}請求已列在上方，請批准或婉拒。`);
      saveSoon(); bump();
    },
    onResolveRequest: (req: StaffRequest, approve: boolean) => {
      const g2 = gameRef.current;
      const st = staffById(req.staffId);
      g2.requests = g2.requests.map((r) => r.id === req.id ? { ...r, status: approve ? "approved" as const : "rejected" as const } : r);
      if (!st) { bump(); return; }
      if (!approve) {
        st.mood = Math.max(10, st.mood - 8);
        toast(`婉拒了 ${st.name} 的${req.type === "salary" ? "薪資" : req.type === "leave" ? "休假" : "面談"}請求，員工有些失望，心情下降。`);
        saveSoon(); bump(); return;
      }
      if (req.type === "salary") {
        st.wage = (st.wage ?? 450) + req.amount;
        st.lastRaiseDay = g2.day;
        st.mood = Math.min(100, st.mood + 12);
        toast(`批准 ${st.name} 調薪：日薪 +${fmt(req.amount)}，現在 ${fmt(st.wage)}（每週結算）。員工非常感謝！`);
      } else if (req.type === "leave") {
        startLeave(st, Math.max(g2.day, (st.restUntilDay ?? 0) + 1) + Math.max(0, req.amount - 1)); // 已在休假就接著休
        endRest(st.id);
        st.energy = 100;
        st.mood = Math.min(100, st.mood + 14);
        sceneRef.current?.setStaff(staffModes());
        toast(`批准 ${st.name} 休假 ${req.amount} 天，今天起休到第 ${st.restUntilDay} 天，之後自動${st.leaveReturnShift === "off" ? "回到備用" : "回原班別"}。`);
      } else if (req.type === "transfer" && req.branchId) {
        const city = BRANCHES.find((b) => b.id === req.branchId)?.city ?? req.branchId;
        st.branchId = req.branchId;
        st.dept = undefined;
        st.zone = ROLE_ZONE[st.role];
        if (st.shift === "office" || st.shift === "serviceLate") st.shift = "morning";
        st.mood = Math.min(100, st.mood + 12);
        sceneRef.current?.setStaff(staffModes());
        toast(`批准 ${st.name} 調職到${city}店，員工開心準備搬遷。`);
      } else if (req.type === "promotion") {
        if ((st.rank ?? 1) < 5) {
          st.rank = (st.rank ?? 1) + 1;
          st.wage = Math.round((st.wage ?? 450) * 1.15);
        }
        st.mood = Math.min(100, st.mood + 14);
        toast(`批准 ${st.name} 升職，日薪調高到 ${fmt(st.wage ?? 450)}，團隊士氣上升！`);
      } else {
        st.trainingLv = (st.trainingLv ?? 0) + 1;
        st.skill = Math.min(99, (st.skill ?? 70) + 5);
        st.mood = Math.min(100, st.mood + 10);
        toast(`批准 ${st.name} 參加員工培訓（公司補助），能力提升到 ${st.skill}。`);
      }
      addXp(6);
      saveSoon(); bump();
    },
    onBenefit: (id: BenefitId) => {
      const g2 = gameRef.current;
      const lv = g2.benefits[id] ?? 0;
      if (lv >= BENEFIT_MAX_LEVEL) return;
      const cost = 8000 * (lv + 1);
      if (g2.money < cost) { toast(`資金不足，啟用／升級福利需要 ${fmt(cost)}。`); return; }
      g2.money -= cost;
      g2.benefits = { ...g2.benefits, [id]: lv + 1 };
      for (const st of g2.staff) st.mood = Math.min(100, st.mood + 3);
      const names: Record<BenefitId, string> = {
        travel: "員工旅遊", transfer: "調職分店", training: "員工培訓",
        shares: "員工持股", bonus: "獎金制度", promotion: "升職機會",
      };
      if (id === "shares") g2.company.employeeSharePool += 5000;
      toast(`企業福利「${names[id]}」${lv === 0 ? "啟用" : `升級到 Lv.${lv + 1}`}！成本在每週結算扣除，全公司心情上升。`);
      saveSoon(); bump();
    },
    onRewardTopPerformers: () => {
      const g2 = gameRef.current;
      const top = g2.staff.filter((st) => staffPerformance(st) > 90);
      if (!top.length) {
        toast("目前沒有績效高於 90 分的員工。員工培訓、獎勵休假與員工旅遊能提升能力與心情，績效就會上升。");
        return;
      }
      const total = top.length * TOP_PERFORMER_BONUS;
      if (g2.money < total) { toast(`資金不足，一鍵獎勵績效高於 90 分的 ${top.length} 位員工需要 ${fmt(total)}。`); return; }
      g2.money -= total;
      let sharesGiven = 0;
      const leaveEntries: { st: Staff; day: number }[] = [];
      for (const st of top) {
        st.bonusTotal = (st.bonusTotal ?? 0) + TOP_PERFORMER_BONUS;
        const day = scheduleRewardLeave(st);
        if (day !== null) leaveEntries.push({ st, day });
        st.mood = Math.min(100, st.mood + 14);
        st.energy = Math.min(100, st.energy + 8);
        if (g2.company.stage !== "private" && g2.company.employeeSharePool >= 50) {
          g2.company.employeeSharePool -= 50;
          st.shares = (st.shares ?? 0) + 50;
          sharesGiven += 1;
        }
      }
      toast(`一鍵獎勵績效高於 90 分的 ${top.length} 位員工（${top.slice(0, 5).map((st) => st.name).join("、")}${top.length > 5 ? `等 ${top.length} 人` : ""}）：每人獎金 ${fmt(TOP_PERFORMER_BONUS)}${leaveEntries.length ? `＋獎勵休假 1 天（${leaveEntries.length} 人，待休滿 ${LEAVE_PENDING_MAX} 天的不再增加）` : ""}${sharesGiven ? "＋股份 50 股" : ""}，共 ${fmt(total)}！${leaveEntries.length ? `休假輪流排休：${leaveScheduleSummary(leaveEntries)}。` : ""}`);
      beep(1319, 0.16, "triangle", 0.05);
      saveSoon(); bump();
    },
    onDiscipline: (id: number, kind: DisciplineKind) => {
      const g2 = gameRef.current;
      const st = staffById(id); if (!st) return;
      st.warnings = (st.warnings ?? 0) + 1;
      if (kind === "verbal") {
        st.mood = Math.max(10, st.mood - 4);
        st.performance = Math.max(0, (st.performance ?? staffPerformance(st)) - 2);
        toast(`對 ${st.name} 口頭警告（累計警告 ${st.warnings} 次）：提醒改善工作態度，心情略受影響。`);
      } else if (kind === "written") {
        st.mood = Math.max(10, st.mood - 9);
        st.performance = Math.max(0, (st.performance ?? staffPerformance(st)) - 5);
        toast(`對 ${st.name} 書面警告（累計警告 ${st.warnings} 次）：正式記錄在案，再犯可能停職或開除。`);
      } else {
        noteWorked(st);
        suspendToday(st, g2.day);
        st.mood = Math.max(10, st.mood - 12);
        st.energy = 100;
        endRest(id);
        sceneRef.current?.setStaff(staffModes());
        toast(`讓 ${st.name} 停職一天反省（累計警告 ${st.warnings} 次），${todayRef.current.worked.includes(workedKey(st)) ? "今天已上班，薪水照付" : "今天不支薪"}，${(st.restUntilDay ?? 0) > g2.day ? "之後接著休假，結束後" : "明天"}自動${st.leaveReturnShift === "off" ? "回到備用" : "回原班別"}，記得安排其他人補位。`);
      }
      beep(240, 0.16, "sawtooth", 0.04);
      saveSoon(); bump();
    },
    // ---- 全部分店集中管理：勾選多人批次處理（績效低於 80／高於 90） ----
    onBatchDiscipline: (ids: number[], kind: DisciplineKind) => {
      const g2 = gameRef.current;
      const targets = ids.map((id) => staffById(id)).filter((st): st is Staff => Boolean(st));
      if (!targets.length) return;
      for (const st of targets) {
        st.warnings = (st.warnings ?? 0) + 1;
        if (kind === "verbal") {
          st.mood = Math.max(10, st.mood - 4);
          st.performance = Math.max(0, (st.performance ?? staffPerformance(st)) - 2);
        } else if (kind === "written") {
          st.mood = Math.max(10, st.mood - 9);
          st.performance = Math.max(0, (st.performance ?? staffPerformance(st)) - 5);
        } else {
          noteWorked(st);
          suspendToday(st, g2.day);
          st.mood = Math.max(10, st.mood - 12);
          st.energy = 100;
          endRest(st.id);
        }
      }
      if (kind === "suspend") sceneRef.current?.setStaff(staffModes());
      const label = kind === "verbal" ? "口頭警告" : kind === "written" ? "書面警告" : "停職一天反省";
      toast(`批次懲戒完成：已對勾選的 ${targets.length} 位績效低於 80 分員工${label}（${targets.slice(0, 5).map((st) => st.name).join("、")}${targets.length > 5 ? `等 ${targets.length} 人` : ""}），警告次數已記錄。${kind === "suspend" ? "停職造成的人員缺失可在集中管理一鍵補齊。" : ""}`);
      beep(240, 0.16, "sawtooth", 0.04);
      saveSoon(); bump();
    },
    onBatchTraining: (ids: number[]) => {
      const g2 = gameRef.current;
      const targets = ids.map((id) => staffById(id)).filter((st): st is Staff => Boolean(st));
      if (!targets.length) return;
      const cost = targets.length * 2500;
      if (g2.money < cost) { toast(`資金不足，批次培訓 ${targets.length} 人需要 ${fmt(cost)}。`); return; }
      g2.money -= cost;
      for (const st of targets) {
        st.trainingLv = (st.trainingLv ?? 0) + 1;
        st.skill = Math.min(99, (st.skill ?? 70) + 4 + Math.floor(Math.random() * 4));
        st.mood = Math.min(100, st.mood + 6);
      }
      toast(`批次培訓完成：勾選的 ${targets.length} 位員工完成培訓（共 ${fmt(cost)}），能力提升，績效將逐步回升到 80 分以上。`);
      saveSoon(); bump();
    },
    onBatchBonus: (ids: number[], amount: number) => {
      const g2 = gameRef.current;
      const targets = ids.map((id) => staffById(id)).filter((st): st is Staff => Boolean(st));
      if (!targets.length) return;
      const total = targets.length * amount;
      if (g2.money < total) { toast(`資金不足，批次獎金 ${targets.length} 人需要 ${fmt(total)}。`); return; }
      g2.money -= total;
      for (const st of targets) {
        st.bonusTotal = (st.bonusTotal ?? 0) + amount;
        st.mood = Math.min(100, st.mood + 12);
        st.energy = Math.min(100, st.energy + 8);
      }
      toast(`批次獎勵完成：勾選的 ${targets.length} 位績效高於 90 分員工每人獎金 ${fmt(amount)}，共 ${fmt(total)}，士氣大振！`);
      beep(1175, 0.14, "triangle", 0.05);
      saveSoon(); bump();
    },
    onBatchRewardLeave: (ids: number[]) => {
      const targets = ids.map((id) => staffById(id)).filter((st): st is Staff => Boolean(st));
      if (!targets.length) return;
      // 輪流排休：依分店／部門每日名額從明天起依序排，不一次全部休。
      const entries: { st: Staff; day: number }[] = [];
      for (const st of targets) {
        const day = scheduleRewardLeave(st);
        if (day !== null) entries.push({ st, day });
      }
      if (!entries.length) { toast(`勾選的員工都已有 ${LEAVE_PENDING_MAX} 天以上待休，先休完再獎勵。`); return; }
      toast(`批次獎勵休假完成：勾選的 ${entries.length} 位績效高於 90 分員工每人獎勵休假 1 天${entries.length < targets.length ? `（另 ${targets.length - entries.length} 人待休已滿 ${LEAVE_PENDING_MAX} 天，不再增加）` : ""}，已輪流排休（每店每天最多 2 人、總部每部門 1 人、同職位每天最多 1 人）：${leaveScheduleSummary(entries)}。休假當天自動排休，隔天回原本的班別或備用。`);
      saveSoon(); bump();
    },
  };

  // ---- company listing (OTC / IPO) ----
  const companyIpo = (stage: "otc" | "listed") => {
    const g2 = gameRef.current;
    const rule = LISTING[stage];
    const fee = rule.fee;
    if (g2.level < rule.level || g2.branches.length < rule.branches || g2.satisfaction < rule.satisfaction) return;
    // 公關新聞部累積的投資人熱度提高募資：熱度 100 時 +50%。
    const raised = Math.round(rule.raise
      * (1 + gameRef.current.pr.investorInterest / 200));
    if (g2.money < fee) { toast(`資金不足，${stage === "otc" ? "上櫃" : "上市"}費用需要 ${fmt(fee)}。`); return; }
    g2.money += raised - fee;
    g2.company.stage = stage;
    g2.company.ipoDay = g2.day;
    g2.company.totalRaised += raised;
    g2.company.sharePrice = stage === "otc" ? 28 : 65;
    g2.company.sharesOutstanding += stage === "otc" ? 50000 : 120000;
    g2.company.employeeSharePool += stage === "otc" ? 8000 : 20000;
    g2.company.priceHistory = [...g2.company.priceHistory.slice(-29), g2.company.sharePrice];
    g2.satisfaction = Math.min(100, g2.satisfaction + 3);
    for (const st of g2.staff) st.mood = Math.min(100, st.mood + 6);
    addXp(stage === "otc" ? 60 : 120);
    toast(`恭喜！G-Dragon FURNITURE 成功${stage === "otc" ? "上櫃" : "上市"}，募資 ${fmt(raised)} 擴大經營（費用 ${fmt(fee)}，含公關新聞部投資人熱度 ${Math.round(g2.pr.investorInterest)}/100 的募資加成）。開分店成本降低、客流上升，員工持股池增加！之後可用正面消息吸引投資人認購新股。`);
    beep(1047, 0.2, "triangle", 0.06);
    saveSoon(); bump();
  };
  const limitSlot = (): string => activeSlotRef.current ?? "guest";
  const issueShares = () => {
    const g2 = gameRef.current;
    if (!takeLimit(limitSlot(), "issue", g2.day)) {
      toast(`增發股份每 ${LIMITS.issue.days} 天只能一次，投資人需要時間消化新股。`);
      return;
    }
    const shares = ISSUE_SHARES;
    const raised = Math.round(shares * g2.company.sharePrice * 0.92);
    g2.company.sharesOutstanding += shares;
    g2.company.employeeSharePool += 500;
    g2.company.totalRaised += raised;
    g2.money += raised;
    g2.company.sharePrice = Math.max(2, Math.round(g2.company.sharePrice * issuePriceFactor(shares, g2.company.sharesOutstanding) * 100) / 100);
    toast(`增發股份 ${shares.toLocaleString()} 股，募資 ${fmt(raised)} 擴大經營；股數變多，股價回落到 ${fmt(g2.company.sharePrice)}，員工持股池 +500 股。`);
    saveSoon(); bump();
  };
  const buybackShares = () => {
    const g2 = gameRef.current;
    const cost = Math.round(g2.company.sharePrice * 1000);
    if (g2.money < cost) { toast(`資金不足，回購需要 ${fmt(cost)}。`); return; }
    g2.money -= cost;
    g2.company.sharesOutstanding = Math.max(10000, g2.company.sharesOutstanding - 1000);
    g2.company.sharePrice = Math.round(g2.company.sharePrice * 1.04 * 100) / 100;
    g2.company.priceHistory = [...g2.company.priceHistory.slice(-29), g2.company.sharePrice];
    toast(`回購股份 1,000 股（${fmt(cost)}），股價提振到 ${fmt(g2.company.sharePrice)}，員工持股市值上升。`);
    saveSoon(); bump();
  };
  const payBonusPool = () => {
    const g2 = gameRef.current;
    if (g2.money < 20000) { toast("資金不足，員工獎金池需要 A$20,000。"); return; }
    g2.money -= 20000;
    const top = [...g2.staff].sort((a, b) => staffPerformance(b) - staffPerformance(a)).slice(0, 10);
    for (const st of top) {
      st.bonusTotal = (st.bonusTotal ?? 0) + 2000;
      st.mood = Math.min(100, st.mood + 10);
    }
    toast(`發放員工獎金池 A$20,000：績效前 ${top.length} 名每人 A$2,000，士氣大振！`);
    saveSoon(); bump();
  };

  // ---- manager interviews ----
  const startInterview = (vacancy: RoleId) => {
    setInterviewRole(vacancy);
    const used = new Set(gameRef.current.staff.map((st) => st.name));
    setCandidates(makeCandidates(vacancy, used));
    setAsked({});
    toast(`經理面試開始：${ROLES.find((r) => r.id === vacancy)?.name}職缺有 3 位應徵者，請提問評估後選擇適合的人錄取。`);
  };
  const askCandidate = (c: Candidate, topic: "skill" | "team" | "pressure") => {
    const key = `${c.id}:${topic}`;
    if (asked[key]) return;
    const roleName = ROLES.find((r) => r.id === interviewRole)?.name ?? "";
    let answer = "";
    if (topic === "skill") {
      answer = c.skill >= 80 ? `「我做${roleName}相關工作 ${c.experience} 年，流程和突發狀況都處理過，可以馬上上手。」`
        : c.skill >= 60 ? `「我有 ${c.experience} 年經驗，基本工作沒問題，進階的還在學習。」`
        : `「我經驗不多（${c.experience} 年），但願意學，可能需要有人帶。」`;
    } else if (topic === "team") {
      answer = c.teamwork >= 78 ? "「我喜歡和同事互相支援，忙的時候會主動補位。」"
        : c.teamwork >= 58 ? "「我可以配合排班和分工，不太喜歡起衝突。」"
        : "「我習慣自己做自己的事，不太喜歡被指揮。」";
    } else {
      answer = c.reliability >= 78 ? "「遇到扒手、天災或停電停水，我會先確保客人安全再通報經理。」"
        : c.reliability >= 58 ? "「突發狀況我會盡量冷靜，照流程處理。」"
        : "「人一多我會有點慌，可能需要同事幫忙。」";
    }
    setAsked((prev) => ({ ...prev, [key]: [answer] }));
    beep(660, 0.09, "sine", 0.04);
  };
  const hireCandidate = (c: Candidate) => {
    const g = gameRef.current;
    const rosterCount = g.staff.filter((x) => x.branchId === staffBranchId).length;
    // 分店員工人數無限制，可一直招募；只有工廠／總部維持固定編制。
    const cap = staffBranchId === "taipei-factory" ? 16
      : staffBranchId === "taipei-hq" ? HQ_STAFF_COUNT : Infinity;
    if (rosterCount >= cap) { toast(`員工已達固定編制上限 ${cap} 人（分店人數無限制）`); return; }
    const signingFee = 2500 + c.skill * 55;
    if (g.money < signingFee) { toast(`金錢不足，錄取 ${c.name} 需要簽約金 ${fmt(signingFee)}`); return; }
    const fit = candidateFit(c, interviewRole);
    const morningCount = g.staff.filter((x) => x.branchId === staffBranchId && x.shift === "morning").length;
    const eveningCount = g.staff.filter((x) => x.branchId === staffBranchId && x.shift === "evening").length;
    const hqDept = staffBranchId === "taipei-hq"
      ? HQ_DEPARTMENTS.find((d) => d.role === interviewRole
          && g.staff.filter((x) => x.branchId === "taipei-hq" && x.dept === d.name).length < HQ_STAFF_PER_DEPT)
        ?? HQ_DEPARTMENTS.find((d) => g.staff.filter((x) => x.branchId === "taipei-hq" && x.dept === d.name).length < HQ_STAFF_PER_DEPT)
      : undefined;
    // 新人排到這個職位比較缺人的那一班；一樣缺時先補現在這一班。
    const roleCount = (shift: Shift) => g.staff.filter((x) =>
      x.branchId === staffBranchId && x.role === interviewRole && x.shift === shift).length;
    const roleGap = roleCount("morning") - roleCount("evening");
    const hireShift: Shift = roleGap !== 0 ? (roleGap < 0 ? "morning" : "evening")
      : interviewRole === "cashier" ? (clockRef.current < 15 * 60 ? "morning" : "evening")
        : morningCount <= eveningCount ? "morning" : "evening";
    const hire: Staff = {
      id: nextStaffId(g.staff),
      branchId: staffBranchId,
      dept: hqDept?.name,
      name: c.name,
      role: interviewRole,
      zone: staffBranchId === "taipei-hq" ? "hq" : ROLE_ZONE[interviewRole],
      // 總部無晚班：錄取進總部一律固定班 9-18，只有客服部依早段
      // 人數排早段 9-18 或晚段 12-21 輪班。
      shift: staffBranchId === "taipei-hq"
        ? (hqDept?.id === "service"
            && g.staff.filter((x) => x.branchId === "taipei-hq" && x.dept === "客服部" && x.shift === "office").length >= 3
            ? "serviceLate" : "office")
        : hireShift,
      energy: 92,
      mood: 72 + Math.round(c.teamwork / 5),
      skill: c.desiredRole === interviewRole ? c.skill : Math.max(35, c.skill - 14),
      wage: c.wage,
      trait: c.trait,
      background: c.background,
      // 應徵店長錄取後直接是店長／主管職級；其他職務從基層開始。
      rank: interviewRole === "manager" ? 5 : 1,
      trainingLv: 0,
      performance: Math.max(0, Math.min(100, Math.round(
        (c.desiredRole === interviewRole ? c.skill : Math.max(35, c.skill - 14)) * 0.55 + 72 * 0.25 + 92 * 0.2))),
      bonusTotal: 0,
      shares: 0,
      leaveBalance: 2,
      trips: 0,
      warnings: 0,
      attendanceScore: Math.max(45, Math.min(99, Math.round(58 + c.reliability * 0.42))),
      lateCount: 0, absentCount: 0, earlyLeaveCount: 0, lastAttendanceDay: 0,
    };
    g.money -= signingFee;
    g.quests.counts.interview += 1;
    g.staff = [...g.staff, hire];
    if (fit >= 78) { g.satisfaction = Math.min(100, g.satisfaction + 2); addXp(18); }
    else if (fit < 55) { g.satisfaction = Math.max(0, g.satisfaction - 1); }
    sceneRef.current?.setStaff(staffModes());
    setCandidates(null);
    setAsked({});
    toast(`面試錄取：${hire.name} 加入${staffBranchId === "taipei-factory" ? "獨立製造廠" : staffBranchId === "taipei-hq" ? `總部${hqDept?.name ?? ""}` : `${BRANCHES.find((b) => b.id === staffBranchId)?.city ?? ""}店`}${ROLES.find((r) => r.id === interviewRole)?.name}（${staffShiftLabel(hire, g.day)}，適合度 ${fit}），共 ${rosterCount + 1} 人、全公司共 ${g.staff.length} 位員工！`);
    beep(784, 0.15, "triangle", 0.06);
    saveSoon(); bump();
  };
  const rejectCandidate = (c: Candidate) => {
    const prev = candidates;
    if (prev) {
      const rest = prev.filter((x) => x.id !== c.id);
      const used = new Set([...gameRef.current.staff.map((st) => st.name), ...rest.map((x) => x.name), c.name]);
      const [replacement] = makeCandidates(interviewRole, used);
      setCandidates(replacement ? [...rest, replacement] : rest);
    }
    toast(`經理婉拒了 ${c.name}，下一位應徵者進來面試。`);
  };

  // 回到上一頁：從應徵者列表退回選擇職缺（保留員工面板，不關閉）
  const backFromInterview = () => {
    setCandidates(null);
    setAsked({});
    toast("回到上一頁：重新選擇要面試的職缺。");
  };

  // ---- restaurant queue ordering ----
  const joinMealQueue = (item: (typeof MEAL_MENU)[number], channel: "counter" | "drive" = "counter") => {
    const g = gameRef.current;
    const now = Date.now();
    if (effectsRef.current.waterUntil > now) { toast("停水中，餐廳廚房暫停出餐，請等供水恢復。"); return; }
    if (effectsRef.current.powerUntil > now) { toast("停電中，餐廳設備無法運作，請等電力恢復。"); return; }
    if (mode === "customer" && g.wallet < item.price) { toast(`錢包不足，${item.name} 需要 ${fmt(item.price)}`); return; }
    if (mealRef.current && mealRef.current.stage !== "ready") { toast("你已經在排隊點餐了，請稍候取餐。"); return; }
    const serverOn = roleOnDuty("server").length > 0;
    setMeal({ itemId: item.id, name: item.name, price: item.price, stage: "queue", queuePos: serverOn ? 2 : 3, progress: 0, channel });
    toast(channel === "drive"
      ? `開車得來速點餐「${item.name}」外帶，沿車道開到取餐窗。${serverOn ? "餐廳服務員正在出餐…" : "目前沒有餐廳服務員值班，出餐會比較慢。"}`
      : `加入排隊櫃檯隊伍，點了「${item.name}」。${serverOn ? "餐廳服務員正在消化隊伍…" : "目前沒有餐廳服務員值班，排隊會比較慢。"}`);
    beep(740, 0.1, "sine", 0.045);
  };
  useEffect(() => {
    if (!meal || meal.stage === "ready") return;
    const timer = window.setInterval(() => {
      const current = mealRef.current;
      if (!current || current.stage === "ready" || heldRef.current) return;
      const now = Date.now();
      if (effectsRef.current.waterUntil > now || effectsRef.current.powerUntil > now) return; // kitchen halted
      const serverOn = roleOnDuty("server").length > 0;
      const chefOn = roleOnDuty("chef").length > 0;
      const next = { ...current };
      if (next.stage === "queue") {
        next.progress += serverOn ? 34 : 17;
        if (next.progress >= 100) {
          if (next.queuePos > 1) { next.queuePos -= 1; next.progress = 0; }
          else { next.stage = "order"; next.progress = 0; }
        }
      } else if (next.stage === "order") {
        next.progress += serverOn ? 50 : 25;
        if (next.progress >= 100) {
          const g = gameRef.current;
          if (mode === "customer") g.wallet -= next.price;
          bookStoreRevenue(next.price);
          todayRef.current.sales += next.price;
          next.stage = "cooking"; next.progress = 0;
          gameAudio.sfx("register");
          window.setTimeout(() => gameAudio.sfx("sizzle"), 350);
          toast(`${next.channel === "drive" ? "得來速點餐機" : "櫃檯"}付款完成 ${fmt(next.price)}，廚房${chefOn ? "廚師" : "（無廚師值班，較慢）"}開始製作「${next.name}」…`);
          saveSoon(); bump();
        }
      } else if (next.stage === "cooking") {
        next.progress += chefOn ? 30 : 14;
        if (next.progress >= 100) {
          next.stage = "ready"; next.progress = 100;
          const g = gameRef.current;
          g.quests.counts.meal += 1;
          g.satisfaction = Math.min(100, g.satisfaction + 1.5);
          addXp(6);
          toast(next.channel === "drive"
            ? `得來速取餐窗：「${next.name}」外帶好了，餐袋遞上車，滿意度上升。`
            : `取餐口叫號：「${next.name}」好了！端到座位享用吧，滿意度上升。`);
          gameAudio.sfx("ding");
          gameAudio.speakLine(gameRef.current.branchId,
            audioProfileOf(gameRef.current.branchId).staffLines[2]!, "staff", true);
          saveSoon(); bump();
        }
      }
      setMeal(next);
    }, 650);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meal?.stage, mode]);

  // ---- branches: manage + visit ----
  // 今天已經上過班的人，打烊前停職或改成備用，當天薪水照付。
  const noteWorked = (st: Staff): void => {
    const key = workedKey(st);
    if (hasWorkedToday(st.shift, clockRef.current) && !todayRef.current.worked.includes(key)) todayRef.current.worked.push(key);
  };
  const postStaff = (st: Staff, shift: Shift): void => {
    if (shift === "off") noteWorked(st);
    setPost(st, shift, gameRef.current.day);
  };
  const branchSetting = useCallback((id: string): BranchSetting =>
    gameRef.current.branchSettings[id] ?? { price: 1, staff: STAFF_PER_BRANCH, promo: false, renovation: 0 }, []);
  const branchRoster = useCallback((id: string) =>
    gameRef.current.staff.filter((st) => st.branchId === id), []);
  // 分店成長點：當地收入只是起點，不封頂、不一昧壓低營收。玩家
  // 努力（裝潢／宣傳／代言／媒體／升級／聽規劃師編排）與每日團隊
  // 業績累積成長點；每點對每間分店增加相同營收潛力，讓所有分店
  // 都有空間達到一致標準，達標後仍無上限超越，平衡競爭。
  const branchGrowthOf = useCallback((id: string): number =>
    Math.max(0, gameRef.current.branchGrowth[id] ?? 0), []);
  // 玩家行動成長點：每店每日最多 4 點，規劃師編排與開啟在地宣傳
  // 各每日一次，避免反覆開關／重排刷點；真正的投資行動照常累積。
  const awardBranchGrowth = (
    id: string, points: number, once?: "planner" | "promo",
  ): number => {
    const g = gameRef.current;
    if (!g.branches.includes(id) || points <= 0) return 0;
    const meta = g.branchGrowthMeta[id]?.day === g.day
      ? { ...g.branchGrowthMeta[id]! }
      : { day: g.day, total: 0, planner: false, promo: false };
    if (once && meta[once]) return 0;
    // 創始台北店成長加成 1.3 倍：創始店也能持續增長、不被後開店甩開。
    const boosted = id === "taipei" ? points * 1.3 : points;
    const awarded = Math.min(boosted, Math.max(0, 4 - meta.total));
    if (awarded <= 0) return 0;
    meta.total = Math.round((meta.total + awarded) * 100) / 100;
    if (once) meta[once] = true;
    g.branchGrowthMeta = { ...g.branchGrowthMeta, [id]: meta };
    g.branchGrowth = {
      ...g.branchGrowth,
      [id]: Math.round(((g.branchGrowth[id] ?? 0) + awarded) * 100) / 100,
    };
    return awarded;
  };
  // 現場成果帶動全公司：本店最多，同地區分店次之，其餘分店少量。
  const awardOnsiteGrowth = (strength: number): number => {
    const g = gameRef.current;
    const region = BRANCHES.find((b) => b.id === g.branchId)?.region;
    let here = 0;
    for (const id of g.branches) {
      const share = id === g.branchId ? ONSITE_GROWTH.here
        : BRANCHES.find((b) => b.id === id)?.region === region ? ONSITE_GROWTH.region : ONSITE_GROWTH.others;
      const got = awardBranchGrowth(id, Math.round(share * strength * 100) / 100);
      if (id === g.branchId) here = Math.round(got * 100) / 100;
    }
    return here;
  };
  // 玩家真的提高了結帳能力或補足庫存、把瓶頸解開時給成長獎勵
  // （每種瓶頸每天一次；換班或客人自然變少不算）。
  const checkSolved = (flow: ReturnType<typeof footfallBreakdown>): void => {
    const track = solvingRef.current;
    const at = `${gameRef.current.branchId}:${flow.period}`;
    if (track.shift !== at) solvingRef.current = { shift: at, checkout: null, stock: null };
    const t = solvingRef.current;
    const reward = (id: BottleneckId, label: string) => {
      if (todayRef.current.solved.includes(id)) return;
      todayRef.current.solved.push(id);
      const got = awardOnsiteGrowth(0.8);
      addXp(20);
      toast(`瓶頸解除：${label}！${got > 0 ? `本店成長 +${got}，做法也傳到其他分店。` : ""}經驗 +20。`);
      gameAudio.sfx("success");
      saveSoon();
    };
    if (flow.losses.checkout >= 0.08) t.checkout ??= flow.capacity;
    else if (t.checkout !== null && flow.losses.checkout < 0.03) {
      if (flow.capacity > t.checkout) reward("checkout", "結帳不再大排長龍");
      t.checkout = null;
    }
    if (flow.losses.stock >= 0.04) t.stock = Math.min(t.stock ?? 1, flow.stockRatio);
    else if (t.stock !== null && flow.losses.stock < 0.02) {
      reward("stock", "商品補齊了");
      t.stock = null;
    }
  };
  const checkSolvedRef = useRef(checkSolved);
  checkSolvedRef.current = checkSolved;
  const updateChallenge = (): void => {
    const slot = activeSlotRef.current;
    if (!slot || guestRef.current) return;
    const g = gameRef.current;
    const before = challengeRef.current;
    const next = rollChallenge(before, g.day,
      { totalSales: g.totalSales, totalCustomers: g.totalCustomers, tasksDone: g.tasksDone });
    challengeRef.current = next;
    if (JSON.stringify(before) !== JSON.stringify(next)) saveChallenge(slot, next);
    if (before && next.medals > before.medals)
      toast(`每週挑戰達成！獲得第 ${next.medals} 枚獎章，刷新自己的紀錄。`);
  };
  const updateChallengeRef = useRef(updateChallenge);
  updateChallengeRef.current = updateChallenge;
  const awardAllBranchGrowth = (points: number): void => {
    for (const id of gameRef.current.branches) awardBranchGrowth(id, points);
  };
  // Weekly settlement (AUD): branch gross profit and ALL staff wages
  // accumulate into the weekly ledger and settle once a week.
  // branchNetIncome is only a per-day estimate for display (x7 = weekly).
  // 該店營收潛力：當地收入起點＋成長點潛力，再乘售價／宣傳／
  // 裝潢／代言／媒體；不乘值班覆蓋係數、不扣在地宣傳成本。
  // 數據規劃師用它依當地盈利試算需求員工；實際營收 = 潛力 ×
  // 覆蓋係數（每班值班人數，邊際遞減但不封頂，人數無限制）－
  // 宣傳成本。平衡基準×2.35 讓初始編制薪資佔營收約三成多，
  // 收入與支出不相差太大；成長點讓每店靠努力追上一致標準並
  // 無上限超越，創始台北店成長再加成。
  const branchPotentialBase = useCallback((id: string): number => {
    const b = BRANCHES.find((x) => x.id === id);
    if (!b || b.dailyIncome === 0) return 0;
    const st = branchSetting(id);
    const activeStars = (gameRef.current.endorsements[id] ?? [])
      .filter((e) => e.untilDay >= gameRef.current.day).length;
    const endorsementBoost = activeStars ? 1 + Math.min(0.36, activeStars * 0.12) : 1;
    // Media campaigns bought per branch in the promo manager also lift that
    // branch's settled income while they run (the visited branch gets the
    // larger live-footfall effect on top).
    const campaign = gameRef.current.branchPromos[id];
    const mediaBoost = campaign
      ? (campaign.tvUntilDay >= gameRef.current.day ? 1.14 : 1)
        * (campaign.internetUntilDay >= gameRef.current.day ? 1.08 : 1)
        * (campaign.billboardUntilDay >= gameRef.current.day ? 1.1 : 1)
      : 1;
    // 匯率合理化：用平衡基準（差距壓縮）而非當地名目收入直接換算，
    // 歐洲／亞洲盈利差距合理；成長點潛力對每店相同金額、無上限。
    return (balancedBranchDailyIncome(b.dailyIncome) * 2.35
        + branchGrowthPotential(effectiveGrowth(branchGrowthOf(id))))
      * branchPriceFactor(st.price, brandQuality(st.renovation, gameRef.current.pr.reputation))
      * (1 + st.renovation * 0.13) * endorsementBoost * mediaBoost;
  }, [branchSetting, branchGrowthOf]);
  /** 分店每分鐘進店人數；宣傳與媒體帶來的客人也要有人接 */
  const branchTraffic = useCallback((id: string): number => {
    const g = gameRef.current, b = BRANCHES.find((x) => x.id === id), media = g.branchPromos[id];
    const roster = branchRoster(id), perShift = Math.min(...(["morning", "evening"] as const).map((sh) => roster.filter((x) => x.shift === sh).length));
    const lift = (branchSetting(id).promo ? promoLift(perShift) : 1)
      * (media && media.tvUntilDay >= g.day ? 1.14 : 1) * (media && media.internetUntilDay >= g.day ? 1.08 : 1) * (media && media.billboardUntilDay >= g.day ? 1.1 : 1);
    return branchArrivals({ level: g.level, ads: g.upgrades.ads ?? 0, expand: g.upgrades.expand ?? 0, satisfaction: g.satisfaction,
      branchCount: g.branches.length, dailyIncome: b?.dailyIncome ?? 0, lift });
  }, [branchSetting, branchRoster]);
  /** 早晚班各接得住多少生意，以及還缺幾位銷售與收銀 */
  const branchService = useCallback((id: string): { share: number; sales: number; cashier: number } => {
    const arrivals = branchTraffic(id), self = gameRef.current.upgrades.selfcheckout ?? 0, need = frontMix(60, arrivals, self);
    const out = { share: 0, sales: 0, cashier: 0 };
    for (const sh of ["morning", "evening"] as const) {
      const team = branchRoster(id).filter((x) => x.shift === sh), sellers = team.filter((x) => x.role === "sales"), cashiers = team.filter((x) => x.role === "cashier").length;
      out.share += servedShare(arrivals, sellers.reduce((a, x) => a + servicePace(x.skill ?? 70), 0), cashiers, self) / 2;
      out.sales += Math.max(0, need.sales - sellers.length); out.cashier += Math.max(0, need.cashier - cashiers);
    }
    return out;
  }, [branchRoster, branchTraffic]);
  // 分店星級：營收、服務、特色三項即時計算，不寫入存檔；每顆星收入 +2%。
  const starsOf = useCallback((id: string): BranchStars => {
    const g = gameRef.current;
    const st = branchSetting(id);
    const roster = branchRoster(id);
    const count = (shift: Shift) => roster.filter((x) => x.shift === shift).length;
    const morning = count("morning"), evening = count("evening");
    const media = g.branchPromos[id];
    return branchStars({
      revenueProgress: branchStandardProgress(branchPotentialBase(id)
        * (st.promo ? promoLift(Math.min(morning, evening)) : 1) * branchCoverageFactor(morning, evening) * branchService(id).share),
      avgPerformance: roster.length ? roster.reduce((a, x) => a + staffPerformance(x), 0) / roster.length : 0,
      fullCoverage: (["manager", "sales", "cashier", "service", "warehouse", "cleaning"] as const)
        .every((role) => roster.some((x) => x.role === role && x.shift !== "off")),
      branchCount: g.branches.length,
      renovation: st.renovation,
      hasCampaign: st.promo || (g.endorsements[id] ?? []).some((e) => e.untilDay >= g.day)
        || (!!media && Math.max(media.tvUntilDay, media.internetUntilDay, media.billboardUntilDay) >= g.day),
    });
  }, [branchSetting, branchRoster, branchPotentialBase, branchService]);
  /** 該店營收潛力（含星級，未含在地宣傳與值班覆蓋） */
  const branchPotentialGross = useCallback((id: string): number =>
    branchPotentialBase(id) * (1 + starsOf(id).total * 0.02) * branchStockFactor(stockedShare(gameRef.current)),
  [branchPotentialBase, starsOf]);
  const promoCostQuote = (id: string): number => localPromoCost(branchPotentialGross(id));
  const promoCostRef = useRef(promoCostQuote);
  promoCostRef.current = promoCostQuote;
  const branchPromoCost = (id: string): number => branchSetting(id).promo ? promoCostQuote(id) : 0;
  /** 依目前人手，開啟在地宣傳每天多賺（負數 = 倒賠） */
  const promoNetGain = (id: string): number => {
    const roster = branchRoster(id);
    const morning = roster.filter((x) => x.shift === "morning").length;
    const evening = roster.filter((x) => x.shift === "evening").length;
    return Math.round(branchPotentialGross(id) * branchCoverageFactor(morning, evening) * branchService(id).share
      * (promoLift(Math.min(morning, evening)) - 1) - promoCostQuote(id));
  };
  const promoResultText = (id: string): string => {
    const net = promoNetGain(id);
    return `每日費用 ${fmt(promoCostQuote(id))}，依目前人手每天${net >= 0 ? `多賺約 ${fmt(net)}` : `反而少賺約 ${fmt(-net)}，建議先增加值班`}`;
  };
  const branchGrossIncome = useCallback((id: string): number => {
    const st = branchSetting(id);
    const roster = branchRoster(id);
    const morning = roster.filter((x) => x.shift === "morning").length;
    const evening = roster.filter((x) => x.shift === "evening").length;
    const potential = branchPotentialGross(id);
    const gross = potential * (st.promo ? promoLift(Math.min(morning, evening)) : 1)
      * branchCoverageFactor(morning, evening) * branchService(id).share; // 沒有人接待或結帳的生意就是流失
    return Math.round(gross - (st.promo ? localPromoCost(potential) : 0));
  }, [branchSetting, branchRoster, branchPotentialGross, branchService]);
  const branchWages = useCallback((id: string): number =>
    branchRoster(id).reduce((a, x) => a + staffDailyWageCost(x, gameRef.current.day), 0),
  [branchRoster]);
  const branchNetIncome = useCallback((id: string): number =>
    branchGrossIncome(id) - branchWages(id), [branchGrossIncome, branchWages]);
  const branchOpenCost = useCallback((b: Branch): number =>
    Math.round(b.cost * openCostMultiplier(gameRef.current.branches.length) * (gameRef.current.company.stage === "listed" ? 0.8
      : gameRef.current.company.stage === "otc" ? 0.9 : 1)), []);
  const updateBranchSetting = (id: string, patch: Partial<BranchSetting>) => {
    const g = gameRef.current;
    g.branchSettings = { ...g.branchSettings, [id]: { ...branchSetting(id), ...patch } };
    saveSoon(); bump();
  };
  const visitBranch = (id: string) => {
    const b = BRANCHES.find((x) => x.id === id);
    if (!b || !gameRef.current.branches.includes(id)) return;
    if (gameRef.current.branchId !== id) sceneRef.current?.clearCustomers();
    gameRef.current.branchId = id;
    sceneRef.current?.setBranchTheme(branchThemeOf(b));
    weatherRef.current = pickWeather(b);
    setWeather(weatherRef.current);
    weatherTimerRef.current = 55 + Math.random() * 40;
    sceneRef.current?.setEnvironment({ hour: clockRef.current / 60, weather: weatherRef.current });
    sceneRef.current?.teleport(-67.5, 106.5); // parking lot, facing the facade
    syncCelebrityScene();
    syncPromoScene(); // media campaign visuals follow the visited branch
    setStaffBranchId(id);
    sceneRef.current?.setStaff(staffModes());
    closePanel();
    // 切換當地音樂與說話語言：下一個小節起播放當地流行風格，員工當地語言迎賓
    gameAudio.unlock();
    gameAudio.playBranchMusic(id);
    gameAudio.setAmbience(zoneIdRef.current, weatherRef.current, true);
    gameAudio.sfx("whoosh");
    window.setTimeout(() => gameAudio.sfx("doorChime"), 300);
    window.setTimeout(() => gameAudio.speakRandom(id, "staff", true), 800);
    toast(`抵達${b.city}店！員工 ${branchRoster(id).length} 人。`);
    saveSoon(); bump();
  };

  // ---- Taipei campus: HQ tower + independent factory (select like a branch) ----
  const goTaipeiCampus = (x: number, z: number, yaw: number) => {
    const g = gameRef.current;
    if (g.branchId !== "taipei") {
      const b = BRANCHES.find((v) => v.id === "taipei")!;
      sceneRef.current?.clearCustomers();
      g.branchId = "taipei";
      sceneRef.current?.setBranchTheme(branchThemeOf(b));
      weatherRef.current = pickWeather(b);
      setWeather(weatherRef.current);
      gameAudio.playBranchMusic("taipei");
      syncPromoScene();
      syncCelebrityScene();
    }
    sceneRef.current?.teleportFacing(x, z, yaw, -0.08);
    sceneRef.current?.setStaff(staffModes());
    closePanel();
    gameAudio.sfx("whoosh");
  };
  const visitHq = () => {
    // Spawn inside the open lobby (clear of the reception desk and gates)
    // so inspection starts immediately instead of pushing against the front door.
    goTaipeiCampus(-126, 55.5, Math.PI);
    toast("抵達總部！全部門全區域可巡視，含老闆辦公室。");
    saveSoon(); bump();
  };
  const visitBossOffice = () => {
    // Spawn in the middle of the boss office, clear of the desk, sofa,
    // meeting table and the (now open) south entrance — the old spawn sat
    // against the south glass wall and felt stuck on arrival.
    goTaipeiCampus(-109.5, 34.5, Math.PI);
    toast("抵達 G-Dragon 老闆專屬辦公室！黑金大辦公桌、雛菊藝術牆、會客沙發與小型會議桌都在這裡；你就是老闆本人，八部門就在辦公室外，全部門全區域都可以走動巡視。");
    saveSoon(); bump();
  };
  const visitFactory = (inspect: boolean) => {
    const g = gameRef.current;
    // 全新廠區地圖：從廠區大門進入，生產大樓五部門、成品倉庫、
    // 物流出貨區、貨櫃區、員工停車場與餐廳都在同一張地圖。
    goTaipeiCampus(0, -195, Math.PI);
    if (!inspect) {
      toast("抵達獨立製造廠全新廠區！從大門走進去：生產大樓有設計・開發・生產・製造・測試五部門與輸送帶，旁邊是成品倉庫、物流出貨區 CIS 車隊、貨櫃區、員工停車場與餐廳，全部區域都可以行走巡視。");
      saveSoon(); bump();
      return;
    }
    // 巡視勘查品質：依測試部能力與全廠狀態產出品檢報告
    const factoryStaff = g.staff.filter((st) => st.branchId === "taipei-factory");
    const testers = factoryStaff.filter((st) => st.role === "tester");
    const avgSkill = factoryStaff.length
      ? factoryStaff.reduce((a, st) => a + (st.skill ?? 70), 0) / factoryStaff.length : 70;
    const testerSkill = testers.length
      ? testers.reduce((a, st) => a + (st.skill ?? 70), 0) / testers.length : avgSkill;
    const score = Math.max(55, Math.min(99, Math.round(avgSkill * 0.55 + testerSkill * 0.45 + (Math.random() * 8 - 4))));
    const defectRate = Math.max(0.2, Math.round((100 - score) * 0.14 * 10) / 10);
    g.factoryQuality = { score, defectRate, day: g.day };
    if (score >= 85) g.satisfaction = Math.min(100, g.satisfaction + 2);
    else if (score < 70) g.satisfaction = Math.max(0, g.satisfaction - 1);
    addXp(12);
    gameAudio.sfx(score >= 85 ? "success" : "ding");
    toast(`品質巡視勘查完成（第 ${g.day} 天）：全新廠區品檢分數 ${score} 分・不良率 ${defectRate}%・測試部平均能力 ${Math.round(testerSkill)}。${score >= 85 ? "品質優秀，客人信心上升，滿意度 +2！" : score >= 70 ? "品質穩定，持續追蹤改善。" : "品質待加強，建議培訓測試部員工。"}從大門往北走進生產大樓巡視五部門，物流區 CIS 車隊、空運與貨櫃正把商品送往 ${g.branches.length} 間分店。`);
    saveSoon(); bump();
  };
  const logisticsQuote = (mode: LogisticsMode) => logisticsPlan(mode, INITIAL_PRODUCTS, gameRef.current.stock);
  const dispatchLogistics = (mode: LogisticsMode) => {
    const g = gameRef.current;
    const quote = logisticsQuote(mode);
    const label = LOGISTICS_LABEL[mode];
    if (!quote.lines.length) { toast(`目前沒有庫存低於 ${LOGISTICS_LOW_STOCK} 件的商品，不需要調度。`); return; }
    if (g.money < quote.total) { toast(`資金不足，${label}這一趟連同貨款需要 ${fmt(quote.total)}。`); return; }
    g.money -= quote.total;
    g.logisticsRuns = { ...g.logisticsRuns, [mode]: g.logisticsRuns[mode] + 1 };
    for (const line of quote.lines) g.stock[line.id] = (g.stock[line.id] ?? 0) + line.qty;
    g.satisfaction = Math.min(100, g.satisfaction + 1);
    addXp(8);
    gameAudio.sfx("truckHorn");
    toast(`${label}出發！${quote.lines.length} 項低庫存商品共補 ${quote.units} 件，貨款 ${fmt(quote.goods)}＋運費 ${fmt(quote.fee)}＝${fmt(quote.total)}，滿意度 +1。累計調度：陸運 ${g.logisticsRuns.road}・空運 ${g.logisticsRuns.air}・貨櫃 ${g.logisticsRuns.container} 次。`);
    saveSoon(); bump();
  };
  const hqDeptAction = (deptId: string) => {
    const g = gameRef.current;
    const dept = HQ_DEPARTMENTS.find((d) => d.id === deptId);
    if (!dept) return;
    if (g.hqLastActionDay[deptId] === g.day) { toast(`${dept.name}今天已執行過企業管理行動，明天再來。`); return; }
    const cost = 4000;
    if (g.money < cost) { toast(`資金不足，${dept.name}行動需要 ${fmt(cost)}。`); return; }
    g.money -= cost;
    g.hqLastActionDay = { ...g.hqLastActionDay, [deptId]: g.day };
    const members = g.staff.filter((st) => st.branchId === "taipei-hq" && st.dept === dept.name);
    for (const st of members) {
      st.skill = Math.min(100, (st.skill ?? 70) + 1);
      st.mood = Math.min(100, st.mood + 4);
      st.performance = Math.min(100, (st.performance ?? 70) + 2);
    }
    const effect: Record<string, () => string> = {
      rd: () => { g.satisfaction = Math.min(100, g.satisfaction + 1); return "新品研發進度推進，滿意度 +1"; },
      business: () => { addXp(15); return "事業企劃完成，經驗 +15"; },
      operations: () => { sceneRef.current?.setFootfall(footfall()); return "數據規劃師已更新客流歸因、營收標準競賽與各店人事編制規劃，每日報告打烊產出、每週人事報告結算產出"; },
      accounting: () => { g.money += 5500; return "財務稽核追回款項 A$5,500"; },
      design: () => { g.satisfaction = Math.min(100, g.satisfaction + 1); return "GD 系列設計更新，滿意度 +1"; },
      service: () => { g.satisfaction = Math.min(100, g.satisfaction + 2); return "全球客服回訪完成，滿意度 +2"; },
      sales: () => { g.weekly.pendingProfit += 9000; return "企業團購訂單入帳待結算 A$9,000"; },
      pr: () => {
        g.pr.reputation = Math.min(100, g.pr.reputation + 2);
        g.pr.investorInterest = Math.min(100, g.pr.investorInterest + 3);
        return g.pr.pendingNegative.length
          ? `輿情監測完成，聲譽 +2、投資人熱度 +3；仍有 ${g.pr.pendingNegative.length} 則負面消息待處理，請在本頁下方公關新聞部操作台處理`
          : "輿情監測與媒體關係維護完成，聲譽 +2、投資人熱度 +3；可在下方發布正面消息吸引投資人";
      },
    };
    const msg = effect[deptId]?.() ?? "";
    addXp(6);
    gameAudio.sfx("success");
    toast(`總部${dept.name}「${dept.actionLabel}」完成（${dept.model === "google" ? "Google 扁平小隊" : "Apple 功能型"}・${members.length} 人全員參與，花費 ${fmt(cost)}）：${msg}。${dept.metric}，部門能力與士氣提升。`);
    saveSoon(); bump();
  };
  // ---- 數據規劃師人事編制規劃（依當地盈利・縮減人事成本）----
  // 每間分店依營收潛力、目前淨利與平均日薪試算需求員工：低盈利店
  // 精簡值班省薪資，高盈利店擴編（人數無限制）衝服務與成交。
  // 建議寫入每週人事報告；玩家可單店或一鍵全部分店重新編排。
  const staffModeRef = useRef<StaffingMode | null>(null);
  const staffMode = (): StaffingMode => staffModeRef.current ??= loadStaffMode(activeSlotRef.current ?? "guest");
  const staffingPlanOf = (id: string, mode: StaffingMode = staffMode()) => {
    const roster = branchRoster(id);
    const onDutyStaff = roster.filter((st) => st.shift !== "off");
    const grossDay = branchGrossIncome(id);
    const wagesDay = branchWages(id);
    const netDay = grossDay - wagesDay;
    const avgWage = onDutyStaff.length
      ? onDutyStaff.reduce((a, st) => a + (st.wage ?? 450), 0) / onDutyStaff.length
      : roster.length
        ? roster.reduce((a, st) => a + (st.wage ?? 450), 0) / roster.length
        : 450;
    const arrivals = branchTraffic(id), self = gameRef.current.upgrades.selfcheckout ?? 0, service = branchService(id);
    const plan = planBranchStaffing({
      mode,
      serviceAt: (n) => frontMix(n, arrivals, self).share,
      potentialGrossDay: branchPotentialGross(id),
      promoCostDay: branchPromoCost(id),
      liftAt: branchSetting(id).promo ? promoLift : undefined,
      avgWage,
      currentOnDuty: onDutyStaff.length,
      currentGrossDay: grossDay,
      currentWagesDay: wagesDay,
      currentNetDay: netDay,
    });
    const margin = grossDay > 0 ? netDay / grossDay : 0;
    const payrollRatio = grossDay > 0 ? wagesDay / grossDay : 0;
    const growthPoints = branchGrowthOf(id);
    const standardProgress = branchStandardProgress(grossDay);
    const setting = branchSetting(id);
    const activeStars = (gameRef.current.endorsements[id] ?? [])
      .filter((e) => e.untilDay >= gameRef.current.day).length;
    const campaign = gameRef.current.branchPromos[id];
    const mediaActive = !!campaign && (
      campaign.tvUntilDay >= gameRef.current.day
      || campaign.internetUntilDay >= gameRef.current.day
      || campaign.billboardUntilDay >= gameRef.current.day);
    // 規劃師下一步努力建議：營收不因當地收入封頂，靠玩家行動與
    // 團隊業績累積成長點，逐步達到一致標準並繼續超越。
    const growthAction: "staffing" | "promo" | "renovation" | "endorsement" | "media" | "keep" =
      plan.action !== "keep" ? "staffing"
        : !setting.promo && promoNetGain(id) > 0 ? "promo"
          : setting.renovation < 5 ? "renovation"
            : activeStars === 0 ? "endorsement"
              : !mediaActive ? "media" : "keep";
    const growthAdvice = growthAction === "staffing"
      ? "依建議編排人事（成長 +0.5 點）"
      : growthAction === "promo"
        ? "增加宣傳：開啟在地宣傳（人手足夠時每天成長最多 +0.25 點）"
        : growthAction === "renovation"
          ? `裝潢升級 Lv.${setting.renovation + 1}（成長 +2.5 點）`
          : growthAction === "endorsement"
            ? "簽當地明星代言（成長 +1.5 點）"
            : growthAction === "media"
              ? "投放媒體宣傳（成長 +1 點）"
              : standardProgress >= 1
                ? "已達標：保持盈利，營收無上限"
                : "保持盈利，累積成長點追標準";
    const reason = plan.action === "lean"
      ? `淨利 ${fmt(netDay)}/日・人事率 ${Math.round(payrollRatio * 100)}%，依「${STAFF_MODE_TEXT[mode].label}」精簡值班。`
      : plan.action === "expand"
        ? `淨利 ${fmt(netDay)}/日・人事率 ${Math.round(payrollRatio * 100)}%，依「${STAFF_MODE_TEXT[mode].label}」擴編。`
        : `淨利 ${fmt(netDay)}/日，編制匹配，維持。`;
    // 值班已經合適時不再為了預備人力招人
    if (plan.action === "keep") {
      plan.recommendedRoster = Math.min(plan.recommendedRoster, Math.max(roster.length, plan.recommendedOnDuty));
    }
    // 職位要怎麼排：每班與整份名冊各職位幾人、誰改任、新人補哪裡
    const targets = roleTargets(Math.max(0, plan.recommendedRoster - plan.recommendedOnDuty), frontMix(plan.perShift, arrivals, self));
    const movable = roster.filter((st) => !offKind(st, gameRef.current.day) || offKind(st, gameRef.current.day) === "spare");
    const roles = planRoles(movable, Math.max(0, plan.recommendedRoster - roster.length), targets.roster);
    return { ...plan, service, targets, roles, rosterCount: roster.length, onDuty: onDutyStaff.length,
      grossDay, wagesDay, netDay, margin, payrollRatio, reason,
      growthPoints, standardProgress, growthAdvice, growthAction, mediaActive };
  };
  // 重新編排單店人事：名冊不足建議編制就招募補齊（人數無限制，
  // 依需求職位補人）；再挑績效佳且覆蓋關鍵崗位的人值早／晚班，
  // 其餘改為備用（不裁員、不計薪），薪資成本立即下降。
  const adjustStaffToRecommended = (id: string, quiet = false): boolean => {
    const g = gameRef.current;
    const b = BRANCHES.find((v) => v.id === id);
    const plan = staffingPlanOf(id);
    const beforeRoster = plan.rosterCount;
    const beforeOnDuty = plan.onDuty;
    const beforeWages = plan.wagesDay;
    let hired = 0;
    if (beforeRoster < plan.recommendedRoster) {
      const used = new Set(g.staff.map((x) => x.name));
      const idx = BRANCHES.findIndex((v) => v.id === id);
      const fresh = makeBranchStaffBatch(
        id, Math.max(0, idx), used, nextStaffId(g.staff),
        plan.recommendedRoster - beforeRoster);
      // 新人補改任之後仍缺的職位
      fresh.forEach((st, i) => {
        st.role = plan.roles.hireRoles[i] ?? "sales";
        st.zone = ROLE_ZONE[st.role];
        st.rank = st.role === "manager" ? 4 : st.rank;
        // 新人領當地行情，避免越補人平均薪資越低、建議編制又一直往上加。
        st.wage = Math.round(branchRegionalWage(b?.dailyIncome ?? 0) * (st.role === "manager" ? 1.4 : 1) / 5) * 5;
      });
      g.staff = [...g.staff, ...fresh];
      hired = fresh.length;
    }
    // 多出來的職位改任銷售、收銀等缺人的崗位
    const newRole = new Map(plan.roles.moves.map((m) => [m.id, m.role]));
    for (const st of branchRoster(id)) {
      const role = newRole.get(st.id);
      if (role) { st.role = role; st.zone = ROLE_ZONE[role]; endRest(st.id); }
    }
    const roster = branchRoster(id);
    const eligible = (st: Staff) =>
      st.lastDisciplineDay !== g.day && (st.restUntilDay ?? 0) < g.day
      && !(st.leavePendingDays && (st.leaveScheduledDay ?? 0) <= g.day);
    // 休假中與停職的人不排班，結束後自動回原位
    const byQuality = roster.filter((st) => !offKind(st, g.day) || offKind(st, g.day) === "spare").sort((a, c) =>
      Number(eligible(c)) - Number(eligible(a))
      || (c.performance ?? 70) - (a.performance ?? 70)
      || (c.skill ?? 70) - (a.skill ?? 70));
    const pickShift = (pool: Staff[], count: number): Staff[] => {
      const picked: Staff[] = [], usedIds = new Set<number>();
      const take = (st: Staff | undefined) => { if (st && picked.length < count) { picked.push(st); usedIds.add(st.id); } };
      // 先照每個職位要的人數挑績效最好的，銷售與收銀優先；還不夠再依績效補
      for (const [role, n] of Object.entries(plan.targets.shift).sort(([a], [c]) => Number(c === "sales" || c === "cashier") - Number(a === "sales" || a === "cashier")))
        for (const st of pool.filter((x) => x.role === role).slice(0, n)) take(st);
      for (const st of pool) if (!usedIds.has(st.id)) take(st);
      return picked;
    };
    const morning = pickShift(byQuality, plan.perShift);
    const morningIds = new Set(morning.map((st) => st.id));
    const evening = pickShift(
      byQuality.filter((st) => !morningIds.has(st.id)), plan.perShift);
    const eveningIds = new Set(evening.map((st) => st.id));
    let changed = hired > 0 || newRole.size > 0;
    for (const st of roster) {
      const next: Shift = morningIds.has(st.id) ? "morning"
        : eveningIds.has(st.id) ? "evening" : "off";
      if (offKind(st, g.day) === "leave" || offKind(st, g.day) === "suspended") continue;
      if (st.shift !== next) {
        postStaff(st, next);
        endRest(st.id);
        changed = true;
      }
    }
    updateBranchSetting(id, { staff: plan.recommendedRoster });
    // 聽數據規劃師建議重新編排＝玩家努力：每日一次成長 +0.5 點，
    // 推高該店營收潛力，朝一致標準前進（達標後仍無上限）。
    const growthAwarded = changed ? awardBranchGrowth(id, 0.5, "planner") : 0;
    if (!quiet) {
      const afterWages = branchWages(id);
      toast(changed
        ? `${b?.city}店依建議編排：值班 ${beforeOnDuty} → ${plan.recommendedOnDuty} 人${newRole.size ? `・改任 ${newRole.size} 人` : ""}${hired ? `・招募 ${hired} 人` : ""}・薪資 ${fmt(beforeWages)} → ${fmt(afterWages)}/日${growthAwarded ? `・成長 +${growthAwarded} 點` : ""}。`
        : `${b?.city}店編制已符合建議（值班 ${beforeOnDuty} 人）${growthAwarded ? `・成長 +${growthAwarded} 點` : ""}。`);
    }
    if (changed) {
      sceneRef.current?.setStaff(staffModes());
      saveSoon(); bump();
    }
    return changed;
  };
  // 手動人事調整：增加或縮減值班（每班 ±1 人、共 ±2 人）。
  // 增加先用休假員工，不足就招募新人（人數無限制）；縮減改休假
  // 不裁員，每班至少 6 人守關鍵崗位，不能再少。
  const adjustBranchOnDuty = (id: string, deltaPerShift: 1 | -1): void => {
    const g = gameRef.current;
    const b = BRANCHES.find((v) => v.id === id);
    if (!b || !g.branches.includes(id)) return;
    const roster = branchRoster(id);
    const beforeOnDuty = roster.filter((st) => st.shift !== "off").length;
    const beforeWages = branchWages(id);
    let hired = 0;
    if (deltaPerShift > 0) {
      const eligible = roster
        .filter((st) => st.shift === "off"
          && st.lastDisciplineDay !== g.day && (st.restUntilDay ?? 0) < g.day)
        .sort((a, c) => (c.performance ?? 70) - (a.performance ?? 70));
      const need = Math.max(0, 2 - eligible.length);
      if (need > 0) {
        const used = new Set(g.staff.map((x) => x.name));
        const idx = BRANCHES.findIndex((v) => v.id === id);
        const fresh = makeBranchStaffBatch(
          id, Math.max(0, idx), used, nextStaffId(g.staff), need);
        // 缺銷售或收銀就先招，都不缺才招服務人員
        const lack = branchService(id);
        const hireRoles: RoleId[] = lack.sales || lack.cashier ? (lack.sales >= lack.cashier ? ["sales", lack.cashier ? "cashier" : "sales"] : ["cashier", lack.sales ? "sales" : "cashier"]) : ["service", "server"];
        fresh.forEach((st, i) => {
          st.role = hireRoles[i % hireRoles.length]!;
          st.zone = ROLE_ZONE[st.role];
          st.rank = 1;
          st.wage = branchRegionalWage(b.dailyIncome);
        });
        g.staff = [...g.staff, ...fresh];
        hired = fresh.length;
        eligible.push(...fresh);
      }
      eligible.slice(0, 2).forEach((st, i) => {
        setPost(st, i === 0 ? "morning" : "evening", g.day);
        endRest(st.id);
      });
    } else {
      let reduced = 0;
      for (const shift of ["morning", "evening"] as const) {
        const onShift = branchRoster(id).filter((st) => st.shift === shift);
        if (onShift.length <= 6) continue;
        const soleRole = (st: Staff) =>
          onShift.filter((x) => x.role === st.role).length <= 1;
        const cand = [...onShift].sort((a, c) =>
          Number(soleRole(a)) - Number(soleRole(c))
          || Number(a.role === "sales" || a.role === "cashier") - Number(c.role === "sales" || c.role === "cashier")
          || Number(a.role === "manager") - Number(c.role === "manager")
          || (a.performance ?? 70) - (c.performance ?? 70))[0];
        if (cand) { postStaff(cand, "off"); endRest(cand.id); reduced += 1; }
      }
      if (!reduced) {
        toast(`${b.city}店每班已是最精簡 6 人（守關鍵崗位），不能再縮減。`);
        return;
      }
    }
    const after = branchRoster(id);
    const morning = after.filter((st) => st.shift === "morning").length;
    const evening = after.filter((st) => st.shift === "evening").length;
    const afterOnDuty = morning + evening;
    // 目標編制跟著手動調整走，集中管理不會把縮減又補回去。
    updateBranchSetting(id, {
      staff: afterOnDuty + Math.max(3, Math.round(Math.max(morning, evening) * 0.35)),
    });
    sceneRef.current?.setStaff(staffModes());
    toast(`${b.city}店${deltaPerShift > 0 ? "增加" : "縮減"}值班：${beforeOnDuty} → ${afterOnDuty} 人（早 ${morning}・晚 ${evening}）${hired ? `・招募 ${hired} 人` : deltaPerShift < 0 ? "・改為備用不裁員" : ""}・薪資 ${fmt(beforeWages)} → ${fmt(branchWages(id))}/日・淨利推估 ${fmt(branchNetIncome(id))}/日。`);
    gameAudio.sfx("success");
    saveSoon(); bump();
  };
  const applyRescue = (opt: RescueOption): void => {
    const g = gameRef.current;
    let gain = opt.gain;
    if (opt.id === "rush") {
      for (const st of g.staff) if (st.branchId === g.branchId) st.energy = Math.max(0, st.energy - RESCUE.rush.energy);
      g.satisfaction = Math.max(0, g.satisfaction - RESCUE.rush.satisfaction);
      todayRef.current.traffic = RESCUE.rush.traffic;
      sceneRef.current?.setFootfall(footfall());
    } else if (opt.id === "clearance") {
      gain = 0;
      for (const p of INITIAL_PRODUCTS) {
        const sold = Math.floor((g.stock[p.id] ?? 0) / 2);
        g.stock[p.id] = (g.stock[p.id] ?? 0) - sold;
        gain += sold * p.cost * RESCUE.clearance.price;
      }
      gain = Math.round(gain);
    } else {
      for (const st of g.staff) if (st.branchId === "taipei-hq") {
        st.mood = Math.max(20, st.mood - RESCUE.cut.mood);
        st.skill = Math.max(40, (st.skill ?? 70) - RESCUE.cut.skill);
      }
    }
    g.money += gain;
    setRescue(null);
    toast(`重整方案「${opt.title}」完成，入帳 ${fmt(gain)}，目前資金 ${fmt(g.money)}。`);
    gameAudio.sfx("success");
    saveSoon(); bump();
  };
  // 一鍵補人要付團體招募費：先告知人數與金額，同意才執行。
  const askGroupHire = (count: number, what: string, run: () => void): void => {
    if (count <= 0) { run(); return; }
    const fee = count * GROUP_HIRE_FEE;
    if (gameRef.current.money < fee) {
      toast(`資金不足：${what}要招募 ${count} 人，團體招募費 ${fmt(fee)}。`);
      return;
    }
    setConfirmAction({
      title: `${what}要招募 ${count} 人`,
      body: `團體招募費 ${fmt(fee)}（每人 ${fmt(GROUP_HIRE_FEE)}），之後每天另付薪資。比逐一面試便宜，但能力較普通。`,
      onYes: () => { gameRef.current.money -= fee; run(); },
    });
  };
  const missingFor = (id: string): number => {
    const plan = staffingPlanOf(id);
    return Math.max(0, plan.recommendedRoster - plan.rosterCount);
  };
  // 精簡備用人力：先顯示人數與資遣費，確認後才執行；資金不足時只處理付得起的人數。
  // 至少留到目前的建議編制，免得付完資遣費又要花錢招人。
  const trimTargetOf = (id: string): number => Math.max(branchSetting(id).staff, staffingPlanOf(id).recommendedRoster);
  const trimSpareOf = (id: string) => trimPlan(branchRoster(id), trimTargetOf(id), gameRef.current.day);
  const askTrimSpare = (id: string): void => {
    const g = gameRef.current;
    const full = trimSpareOf(id);
    const plan = trimPlan(branchRoster(id), trimTargetOf(id), g.day, Math.max(0, g.money));
    if (!full.remove.length) { toast(`${cityOf(id)}店目前沒有多餘的備用人力。`); return; }
    if (!plan.remove.length) { toast(`資金不足以支付資遣費，${cityOf(id)}店暫時不能精簡。`); return; }
    const ids = new Set(plan.remove.map((st) => st.id));
    const leaveDays = plan.remove.reduce((a, st) => a + (st.leavePendingDays ?? 0), 0);
    setConfirmAction({
      title: `${cityOf(id)}店精簡 ${ids.size} 位備用員工`,
      body: `資遣費 ${fmt(plan.severance)}（每人 7 天薪資）。${ids.size < full.remove.length ? `資金只夠精簡 ${ids.size} 人，全部共 ${full.remove.length} 人。` : ""}績效較低的先離開，${leaveDays ? `他們的 ${leaveDays} 天待休一併取消，` : ""}該店其他員工心情 -4。備用員工本來就不支薪，精簡後無法復原。`,
      onYes: () => {
        const g2 = gameRef.current;
        g2.money -= plan.severance;
        g2.staff = g2.staff.filter((st) => !ids.has(st.id));
        g2.requests = g2.requests.filter((r) => !ids.has(r.staffId));
        for (const st of branchRoster(id)) st.mood = Math.max(10, st.mood - 4);
        for (const x of ids) endRest(x);
        setSelectedStaffId(null);
        sceneRef.current?.setStaff(staffModes());
        toast(`${cityOf(id)}店已精簡 ${ids.size} 位備用員工，支付資遣費 ${fmt(plan.severance)}。`);
        saveSoon(); bump();
      },
    });
  };
  const cityOf = (id: string): string => BRANCHES.find((b) => b.id === id)?.city ?? id;
  // 人事編排：先比較三種方式的人數、薪資與淨利，選了才執行。
  const openStaffChoice = (ids: string[], title: string): void => {
    const sum = (f: (id: string) => number): number => ids.reduce((a, id) => a + f(id), 0);
    const now = {
      onDuty: sum((id) => branchRoster(id).filter((st) => st.shift !== "off").length),
      wages: sum(branchWages), gross: sum(branchGrossIncome), net: sum(branchNetIncome),
    };
    const options = (["lean", "balanced", "max"] as const).map((mode) => {
      const plans = ids.map((id) => {
        const plan = staffingPlanOf(id, mode);
        // 新人領當地行情，通常比現有平均高，預估要算進去
        const extra = Math.max(0, plan.recommendedRoster - plan.rosterCount)
          * Math.max(0, branchRegionalWage(BRANCHES.find((b) => b.id === id)?.dailyIncome ?? 0) - plan.projectedWagesDay / plan.recommendedOnDuty);
        return { ...plan, projectedWagesDay: plan.projectedWagesDay + extra, projectedNetDay: plan.projectedNetDay - extra };
      });
      const total = (f: (p: (typeof plans)[number]) => number): number => plans.reduce((a, p) => a + f(p), 0);
      return {
        mode, moved: total((p) => p.roles.moves.length), hire: total((p) => Math.max(0, p.recommendedRoster - p.rosterCount)),
        onDuty: total((p) => p.recommendedOnDuty), wages: total((p) => p.projectedWagesDay),
        gross: total((p) => p.projectedGrossDay), net: total((p) => p.projectedNetDay),
      };
    });
    setStaffChoice({ ids, title, now, options });
  };
  const applyStaffChoice = (mode: StaffingMode): void => {
    const choice = staffChoice;
    const option = choice?.options.find((x) => x.mode === mode);
    if (!choice || !option || staffChoiceDoneRef.current === choice) return;
    const fee = option.hire * GROUP_HIRE_FEE;
    if (gameRef.current.money < fee) return;
    staffChoiceDoneRef.current = choice;
    setStaffChoice(null);
    staffModeRef.current = mode;
    saveStaffMode(activeSlotRef.current ?? "guest", mode);
    gameRef.current.money -= fee;
    if (choice.ids.length === 1) adjustStaffToRecommended(choice.ids[0]!);
    else rearrangeAllStaffing();
    saveSoon(); bump();
  };
  /** 分店接不住生意時，說明少賺多少、早晚班合計還缺誰 */
  const serviceText = (id: string): string => {
    const v = branchService(id), lost = Math.round((1 - v.share) * 100);
    if (lost < 2) return "";
    return `客人等不到店員，少賺約 ${lost}%：早晚班合計缺銷售 ${v.sales} 位・收銀 ${v.cashier} 位`;
  };
  const askAdjustStaff = (id: string): void => openStaffChoice([id], `${cityOf(id)}店人事編排`);
  const askRearrangeAll = (): void =>
    openStaffChoice([...gameRef.current.branches], `全部 ${gameRef.current.branches.length} 間分店人事編排`);
  const askAdjustOnDuty = (id: string, delta: 1 | -1): void => {
    const g = gameRef.current;
    const spare = branchRoster(id).filter((st) => st.shift === "off"
      && st.lastDisciplineDay !== g.day && (st.restUntilDay ?? 0) < g.day).length;
    askGroupHire(delta > 0 ? Math.max(0, 2 - spare) : 0, `${cityOf(id)}店增加值班`,
      () => adjustBranchOnDuty(id, delta));
  };
  // 一鍵補貨：依熱賣程度補約三天份，不再把冷門高價品也囤到 20 件。
  const restockPlan = (): { id: string; qty: number; cost: number }[] => {
    const g = gameRef.current;
    const flow = footfallBreakdown();
    const elsewhere = g.branches.filter((id) => id !== g.branchId).reduce((a, id) => a + branchDailyUnits(branchGrossIncome(id)), 0);
    const units = Math.max(40, Math.min(flow.value * flow.conversionStocked, flow.capacity) * 4.8 * 1.22) + elsewhere;
    const total = INITIAL_PRODUCTS.reduce((a, p) => a + demandWeight(g, p), 0);
    return INITIAL_PRODUCTS.map((p) => ({ id: p.id, cost: p.cost,
      qty: Math.max(0, restockTarget(demandWeight(g, p) / total, units) - (g.stock[p.id] ?? 0)) }))
      .filter((x) => x.qty > 0).sort((a, b) => (g.stock[a.id] ?? 0) - (g.stock[b.id] ?? 0));
  };
  const restockAll = (): void => {
    const g = gameRef.current;
    const need = restockPlan();
    if (!need.length) { toast("庫存足夠全部分店賣約三天，不需要補貨。"); return; }
    let spent = 0;
    let items = 0;
    let qtyTotal = 0;
    for (const pr of need) {
      const want = pr.qty;
      const afford = pr.cost > 0 ? Math.floor(g.money / pr.cost) : want;
      const qty = Math.min(want, Math.max(0, afford));
      if (qty <= 0) continue;
      g.money -= qty * pr.cost;
      spent += qty * pr.cost;
      g.stock[pr.id] = (g.stock[pr.id] ?? 0) + qty;
      items += 1;
      qtyTotal += qty;
    }
    if (!items) { toast("資金不足，無法補貨。"); return; }
    toast(items < need.length
      ? `一鍵補貨（資金不足先補最低庫存）：${items}/${need.length} 項・共 ${qtyTotal} 件・花費 ${fmt(spent)}。`
      : `一鍵補貨完成：${items} 項備足全部分店約三天份・共 ${qtyTotal} 件・花費 ${fmt(spent)}。`);
    beep(880, 0.1, "sine", 0.04);
    saveSoon(); bump();
  };
  // 一鍵重新編排全部分店人事管理：逐店依當地盈利精簡／擴編／維持。
  const rearrangeAllStaffing = (): void => {
    const g = gameRef.current;
    const beforeWages = g.branches.reduce((a, id) => a + branchWages(id), 0);
    const beforeOnDuty = g.branches.reduce(
      (a, id) => a + branchRoster(id).filter((st) => st.shift !== "off").length, 0);
    let lean = 0, expand = 0, keep = 0, adjusted = 0;
    for (const id of [...g.branches]) {
      const plan = staffingPlanOf(id);
      if (plan.action === "lean") lean += 1;
      else if (plan.action === "expand") expand += 1;
      else keep += 1;
      if (adjustStaffToRecommended(id, true)) adjusted += 1;
    }
    const afterWages = g.branches.reduce((a, id) => a + branchWages(id), 0);
    const afterOnDuty = g.branches.reduce(
      (a, id) => a + branchRoster(id).filter((st) => st.shift !== "off").length, 0);
    sceneRef.current?.setStaff(staffModes());
    toast(adjusted
      ? `人事已重新編排：精簡 ${lean}・擴編 ${expand}・維持 ${keep} 間・值班 ${beforeOnDuty} → ${afterOnDuty} 人・薪資 ${fmt(beforeWages)} → ${fmt(afterWages)}/日。`
      : `全部分店編制已符合建議（精簡 ${lean}・擴編 ${expand}・維持 ${keep} 間）。`);
    gameAudio.sfx("success");
    saveSoon(); bump();
  };
  // 觀察報告／團隊業績建議選項直接執行：裝潢升級立即扣款生效。
  const renovateBranch = (id: string): void => {
    const g = gameRef.current;
    const setting = branchSetting(id);
    const city = BRANCHES.find((b) => b.id === id)?.city ?? id;
    if (setting.renovation >= 5) { toast(`${city}店裝潢已滿級。`); return; }
    const cost = renovationCost(setting.renovation, g.branches.length);
    if (g.money < cost) { toast(`資金不足，${city}店裝潢升級需要 ${fmt(cost)}。`); return; }
    g.money -= cost;
    updateBranchSetting(id, { renovation: setting.renovation + 1 });
    const grown = awardBranchGrowth(id, 2.5);
    sceneRef.current?.setFootfall(footfall());
    toast(`${city}店裝潢升級 Lv.${setting.renovation + 1}・花費 ${fmt(cost)}${grown > 0 ? `・成長 +${Math.round(grown * 100) / 100} 點` : "・今天的成長點已滿"}。`);
    beep(784, 0.15, "triangle", 0.06);
    saveSoon(); bump();
  };
  // 簽代言／投媒體需挑選：預選該分店再開宣傳管理，不必自己找店。
  const openPromoForBranch = (id: string): void => {
    setPromoSelected([id]);
    setEndorseBranchId(id);
    navigatePanel("promo");
    const city = BRANCHES.find((b) => b.id === id)?.city ?? id;
    toast(`已預選${city}店：勾選當地明星簽代言，或投放媒體宣傳。`);
  };
  // 直接執行規劃師給該分店的首選營收業績建議。
  const executeBranchAdvice = (id: string): void => {
    const plan = staffingPlanOf(id);
    const city = BRANCHES.find((b) => b.id === id)?.city ?? id;
    switch (plan.growthAction) {
      case "staffing":
        askAdjustStaff(id);
        return;
      case "promo": {
        updateBranchSetting(id, { promo: true });
        sceneRef.current?.setFootfall(footfall());
        toast(`${city}店開啟在地宣傳：${promoResultText(id)}。`);
        saveSoon(); bump();
        return;
      }
      case "renovation":
        renovateBranch(id);
        return;
      case "endorsement":
      case "media":
        openPromoForBranch(id);
        return;
      default:
        toast(`${city}店建議：${plan.growthAdvice}。`);
    }
  };
  // 每日團隊業績成長：打烊時依各店盈利、編制是否與規劃師建議
  // 對齊、滿意度與距一致標準的距離累積成長點。落後分店有團隊
  // 追趕加成（平衡競爭），但完整成長要靠玩家聽建議編排與經營
  // 努力；達標分店也繼續累積，營收無上限。
  const accrueDailyBranchGrowth = (): { total: number; reached: number } => {
    const g = gameRef.current;
    let total = 0;
    for (const id of g.branches) {
      const plan = staffingPlanOf(id);
      const aligned = Math.abs(plan.onDuty - plan.recommendedOnDuty) <= 2;
      const progress = plan.standardProgress;
      const catchUp = progress < 1 ? (1 - progress) * 0.28 : 0;
      let gain = 0;
      if (plan.netDay > 0 && aligned) {
        gain = 0.18 + Math.min(0.32, Math.max(0, plan.margin) * 0.4)
          + catchUp + (g.satisfaction >= 65 ? 0.05 : 0);
      } else if (plan.netDay > 0) {
        gain = 0.03 + catchUp * 0.25;
      } else if (branchSetting(id).promo || branchSetting(id).renovation > 0) {
        gain = 0.02 + catchUp * 0.15;
      }
      // 在地宣傳：打烊時仍開著、而且人手接得住客人，才累積宣傳成長。
      if (branchSetting(id).promo) {
        const roster = branchRoster(id);
        gain += 0.25 * promoStaffFit(Math.min(roster.filter((x) => x.shift === "morning").length,
          roster.filter((x) => x.shift === "evening").length));
      }
      if (id === "taipei") gain *= 1.3; // 創始店成長加成
      gain = Math.round(gain * 100) / 100;
      if (gain > 0) {
        g.branchGrowth = {
          ...g.branchGrowth,
          [id]: Math.round(((g.branchGrowth[id] ?? 0) + gain) * 100) / 100,
        };
        total += gain;
      }
    }
    const reached = g.branches.filter(
      (id) => branchStandardProgress(branchGrossIncome(id)) >= 1).length;
    return { total: Math.round(total * 100) / 100, reached };
  };
  // 數據規劃師每週人事編制報告：結算日時依各店盈利產出建議，
  // 寫入存檔保留最近 4 週，儀表板點選查看並可一鍵重新編排。
  const buildWeeklyStaffingReport = (week: number): WeeklyStaffingReport => {
    const g = gameRef.current;
    const lines: WeeklyStaffingLine[] = g.branches.map((id) => {
      const plan = staffingPlanOf(id);
      return {
        branchId: id,
        city: BRANCHES.find((b) => b.id === id)?.city ?? id,
        action: plan.action,
        currentRoster: plan.rosterCount,
        currentOnDuty: plan.onDuty,
        recommendedRoster: plan.recommendedRoster,
        recommendedPerShift: plan.perShift,
        grossDay: plan.grossDay,
        netDay: plan.netDay,
        projectedNetDay: plan.projectedNetDay,
        weeklyWageSaving: plan.weeklyWageSaving,
        weeklyNetDelta: plan.weeklyNetDelta,
        growthPoints: plan.growthPoints,
        standardProgress: plan.standardProgress,
        reason: plan.reason,
      };
    });
    const leanCount = lines.filter((l) => l.action === "lean").length;
    const expandCount = lines.filter((l) => l.action === "expand").length;
    const keepCount = lines.length - leanCount - expandCount;
    const weeklyWageSaving = lines.reduce((a, l) => a + l.weeklyWageSaving, 0);
    const weeklyNetDelta = lines.reduce((a, l) => a + l.weeklyNetDelta, 0);
    const reachedCount = lines.filter((l) => l.standardProgress >= 1).length;
    return {
      week,
      day: g.day,
      plannerName: dataAnalyst()?.name ?? "營運部數據規劃師",
      headline: `精簡 ${leanCount}・擴編 ${expandCount}・維持 ${keepCount} 間；${weeklyWageSaving >= 0 ? `省薪資 ${fmt(weeklyWageSaving)}/週` : `增薪 ${fmt(-weeklyWageSaving)}/週`}・淨利${weeklyNetDelta >= 0 ? "增" : "減"} ${fmt(Math.abs(weeklyNetDelta))}/週・達標 ${reachedCount}/${lines.length} 間。`,
      branchCount: lines.length,
      leanCount, expandCount, keepCount,
      currentOnDuty: lines.reduce((a, l) => a + l.currentOnDuty, 0),
      recommendedOnDuty: lines.reduce((a, l) => a + l.recommendedPerShift * 2, 0),
      currentWagesWeek: Math.round(g.branches.reduce((a, id) => a + branchWages(id), 0) * 7),
      projectedWagesWeek: Math.round(
        (g.branches.reduce((a, id) => a + branchWages(id), 0) - weeklyWageSaving / 7) * 7),
      weeklyWageSaving,
      weeklyNetDelta,
      lines,
    };
  };
  // ---- 營運儀表板數據與策略建議 ----
  // 全部數字來自既有公式：分店毛利 branchGrossIncome、薪資
  // branchWages、工廠／總部產值與運營成本、每週結算帳本。
  // 建議選項可直接執行（開關宣傳、調整編制、前往對應面板），
  // 讓玩家看懂營收盈利後馬上調整運用策略。
  const buildDashboardData = (): DashboardData => {
    const g = gameRef.current;
    const breakdown = footfallBreakdown();
    const analyst = dataAnalyst();
    const branches: BranchMetric[] = g.branches.map((id) => {
      const b = BRANCHES.find((x) => x.id === id);
      const setting = branchSetting(id);
      const plan = staffingPlanOf(id);
      return {
        id, city: b?.city ?? id,
        grossDay: plan.grossDay, wagesDay: plan.wagesDay, netDay: plan.netDay,
        margin: plan.margin,
        staffCount: plan.rosterCount,
        onDuty: plan.onDuty,
        recommended: plan.recommendedRoster,
        recommendedPerShift: plan.perShift,
        staffingAction: plan.action,
        weeklyWageSaving: plan.weeklyWageSaving,
        weeklyNetDelta: plan.weeklyNetDelta,
        projectedNetDay: plan.projectedNetDay,
        staffingReason: plan.reason,
        growthPoints: plan.growthPoints,
        standardProgress: plan.standardProgress,
        growthAdvice: plan.growthAdvice,
        growthAction: plan.growthAction,
        price: setting.price, promo: setting.promo, renovation: setting.renovation,
        renovationCost: setting.renovation >= 5 ? 0 : renovationCost(setting.renovation, g.branches.length),
        activeStars: (g.endorsements[id] ?? []).filter((e) => e.untilDay >= g.day).length,
        mediaActive: plan.mediaActive,
        promoCost: promoCostQuote(id), promoNet: setting.promo ? 0 : promoNetGain(id),
        quality: brandQuality(setting.renovation, g.pr.reputation),
        bestPrice: bestBranchPrice(brandQuality(setting.renovation, g.pr.reputation)),
        stars: starsOf(id).total,
        isCurrent: id === g.branchId,
      };
    });
    // 數據規劃師即時人事規劃摘要（每週報告的本週預覽）
    const staffingLines: WeeklyStaffingLine[] = branches.map((b) => ({
      branchId: b.id, city: b.city, action: b.staffingAction,
      currentRoster: b.staffCount, currentOnDuty: b.onDuty,
      recommendedRoster: b.recommended, recommendedPerShift: b.recommendedPerShift,
      grossDay: b.grossDay, netDay: b.netDay, projectedNetDay: b.projectedNetDay,
      weeklyWageSaving: b.weeklyWageSaving, weeklyNetDelta: b.weeklyNetDelta,
      growthPoints: b.growthPoints, standardProgress: b.standardProgress,
      reason: b.staffingReason,
    }));
    const branchWagesDay = branches.reduce((a, b) => a + b.wagesDay, 0);
    const branchGrossDay = branches.reduce((a, b) => a + b.grossDay, 0);
    const staffingWeeklySaving = branches.reduce((a, b) => a + b.weeklyWageSaving, 0);
    const staffingPlan = {
      plannerName: analyst?.name ?? "營運部數據規劃師",
      branchCount: branches.length,
      leanCount: branches.filter((b) => b.staffingAction === "lean").length,
      expandCount: branches.filter((b) => b.staffingAction === "expand").length,
      keepCount: branches.filter((b) => b.staffingAction === "keep").length,
      currentOnDuty: branches.reduce((a, b) => a + b.onDuty, 0),
      recommendedOnDuty: branches.reduce((a, b) => a + b.recommendedPerShift * 2, 0),
      currentWagesWeek: Math.round(branchWagesDay * 7),
      projectedWagesWeek: Math.round(branchWagesDay * 7 - staffingWeeklySaving),
      weeklyWageSaving: staffingWeeklySaving,
      weeklyNetDelta: branches.reduce((a, b) => a + b.weeklyNetDelta, 0),
      payrollRatio: branchGrossDay > 0 ? branchWagesDay / branchGrossDay : 0,
      projectedPayrollRatio: branchGrossDay > 0
        ? (branchWagesDay - staffingWeeklySaving / 7) / branchGrossDay : 0,
      nextReportDay: g.day + ((7 - (g.day % 7)) % 7 || 7),
      lines: staffingLines,
    };
    const dailyBranchGross = branches.reduce((a, b) => a + b.grossDay, 0);
    const factoryStaff = g.staff.filter((st) => st.branchId === "taipei-factory");
    const dailyFactoryOutput = Math.round(factoryStaff.filter((st) => st.shift !== "off").reduce((a, st) => a + (st.skill ?? 70), 0) * 14);
    const hqStaff = g.staff.filter((st) => st.branchId === "taipei-hq");
    const dailyHqOutput = HQ_DEPARTMENTS.reduce((a, dept) =>
      a + hqDeptOutputPerDay(dept, hqStaff.filter((st) => st.dept === dept.name)), 0);
    const dailyOps = HQ_DEPARTMENTS.reduce((a, dept) =>
      a + hqDeptOpsCostPerDay(dept, hqStaff.filter((st) => st.dept === dept.name).length), 0);
    const dailyPayroll = g.staff.reduce((a, st) => a + staffDailyWageCost(st, g.day), 0);
    const weeklyBenefits = benefitWeeklyCost(g.benefits);
    const dailyBenefits = Math.round(weeklyBenefits / 7);
    const dailyGross = dailyBranchGross + dailyFactoryOutput + dailyHqOutput;
    const dailyNet = dailyGross - dailyPayroll - dailyOps - dailyBenefits;
    const weekSoFar = g.weekly.pendingProfit + (activeSlotRef.current && !guestRef.current ? weekCash(activeSlotRef.current, g.day) : 0);
    const bonusPoolEstimate = (g.benefits.bonus ?? 0) > 0 && weekSoFar > g.weekly.pendingPayroll
      ? Math.round((weekSoFar - g.weekly.pendingPayroll) * 0.04 * (g.benefits.bonus ?? 0)) : 0;
    const projectedWeekNet = g.weekly.pendingProfit - g.weekly.pendingPayroll
      - g.weekly.pendingOps - weeklyBenefits - bonusPoolEstimate;
    // 客流減少原因：乘數因子 <1 的依影響大小排序，再加上成交面拖累。
    const declineReasons: DeclineReason[] = breakdown.factors
      .filter((f) => f.mult < 0.999)
      .sort((a, b) => a.mult - b.mult)
      .map((f) => ({ label: f.label, effectPct: (f.mult - 1) * 100, note: f.note }));
    if (breakdown.coverage < 0.9)
      declineReasons.push({
        label: "值班覆蓋不足（成交面）",
        effectPct: -Math.round((0.9 - breakdown.coverage) * 22),
        note: `本店目前值班 ${breakdown.onDutyCount} 人、平均能力 ${Math.round(breakdown.avgSkill)}，客人進來也較難成交；檢查輪休排隊與班別覆蓋`,
      });
    if (breakdown.stockRatio < 0.85)
      declineReasons.push({
        label: "庫存不足（成交面）",
        effectPct: -Math.round((1 - stockFactor(breakdown.stockRatio)) * 100),
        note: `${breakdown.lowStockCount} 項商品庫存偏低，客人找不到想買的商品就離開`,
      });
    if (g.satisfaction < 60)
      declineReasons.push({
        label: "顧客滿意度偏低",
        effectPct: -Math.round((60 - g.satisfaction) / 2),
        note: `滿意度 ${Math.round(g.satisfaction)}% 拉低基礎客流與成交率，優先處理客訴、補貨與服務品質`,
      });
    const boosters: DeclineReason[] = breakdown.factors
      .filter((f) => f.mult > 1.001)
      .sort((a, b) => b.mult - a.mult)
      .map((f) => ({ label: f.label, effectPct: (f.mult - 1) * 100, note: f.note }));
    const currentCity = BRANCHES.find((b) => b.id === g.branchId)?.city ?? "";
    const opportunities: string[] = [];
    if (!breakdown.localPromoOn)
      opportunities.push(`${currentCity}店未開在地宣傳：客流最多 +28%，每日費用 ${fmt(promoCostQuote(g.branchId))}；要有足夠人手才接得住`);
    if (!breakdown.mediaActive)
      opportunities.push(`${currentCity}店目前沒有電視／網路／廣告牌檔期：在宣傳管理投放可再拉高客流 20%-35%`);
    if (breakdown.activeStars === 0)
      opportunities.push(`${currentCity}店沒有當地明星代言：簽 1 位客流 +18%、收入 +12%，可多選疊加`);
    if (breakdown.priceLevel === 2)
      opportunities.push(`${currentCity}店是精品售價：裝潢與聲譽不足時客人會變少，可升級裝潢或改標準售價`);
    if ((g.upgrades.ads ?? 0) < 5)
      opportunities.push(`廣告升級 Lv.${g.upgrades.ads ?? 0}/5：每升 1 級基礎客流永久增加`);
    if (breakdown.lowStockCount > 0)
      opportunities.push(`${breakdown.lowStockCount} 項商品庫存偏低：補貨能直接提高成交率`);
    // ---- 策略選項（一鍵套用） ----
    const promoUplift = (b: BranchMetric) => b.promoNet;
    const profitableNoPromo = branches.filter((b) => b.netDay > 0 && !b.promo && promoUplift(b) > 0);
    const lossPromo = branches.filter((b) => b.promo && (b.netDay < 0 || b.margin < 0.1));
    const overStaffed = branches.filter((b) => b.onDuty > b.recommendedPerShift * 2 + 2);
    const applyPromoChanges = (ids: string[], on: boolean) => {
      for (const id of ids) {
        updateBranchSetting(id, { promo: on });
      }
      sceneRef.current?.setFootfall(footfall());
    };
    const strategies: StrategyOption[] = [
      {
        id: "growth",
        title: "衝刺成長：盈利店開宣傳",
        desc: profitableNoPromo.length
          ? `${profitableNoPromo.length} 間人手充足的盈利店開啟宣傳，最多增收 28%。`
          : "盈利店宣傳已開，或增收不抵成本；改投媒體／代言。",
        impact: profitableNoPromo.length
          ? `淨增收約 ${fmt(profitableNoPromo.reduce((a, b) => a + promoUplift(b), 0))}/日`
          : "到宣傳管理看媒體與代言",
        actionLabel: profitableNoPromo.length ? `開啟 ${profitableNoPromo.length} 間分店在地宣傳` : "前往宣傳管理",
        onApply: () => {
          if (!profitableNoPromo.length) { navigatePanel("promo"); return; }
          applyPromoChanges(profitableNoPromo.map((b) => b.id), true);
          toast(`已開啟 ${profitableNoPromo.length} 間分店宣傳・淨增收約 ${fmt(profitableNoPromo.reduce((a, b) => a + promoUplift(b), 0))}/日。`);
          saveSoon(); bump();
        },
      },
      {
        id: "cost",
        title: "成本控管：止血虧損店",
        desc: `關 ${lossPromo.length} 間虧損店宣傳；${overStaffed.length} 間超編店精簡值班（改為備用，不裁員）。`,
        impact: `省宣傳 ${fmt(lossPromo.reduce((a, b) => a + b.promoCost, 0))}/日，另降薪資`,
        actionLabel: "套用成本控管策略",
        onApply: () => {
          applyPromoChanges(lossPromo.map((b) => b.id), false); // 先關宣傳，再用新的建議編制報價
          askGroupHire(overStaffed.reduce((sum, b) => sum + missingFor(b.id), 0), "成本控管", () => {
            let adjusted = 0;
            for (const b of overStaffed) if (adjustStaffToRecommended(b.id, true)) adjusted += 1;
            sceneRef.current?.setStaff(staffModes());
            toast(`成本控管完成：關宣傳 ${lossPromo.length} 間・調整編制 ${adjusted} 間。`);
            saveSoon(); bump();
          });
        },
      },
      {
        id: "balanced",
        title: "重新編排人事：依盈利對齊",
        desc: `精簡 ${staffingPlan.leanCount} 間・擴編 ${staffingPlan.expandCount} 間・維持 ${staffingPlan.keepCount} 間；有調整的店成長 +0.5 點。`,
        impact: staffingPlan.weeklyWageSaving >= 0
          ? `每週省薪資 ${fmt(staffingPlan.weeklyWageSaving)}・淨利增 ${fmt(staffingPlan.weeklyNetDelta)}/週`
          : `擴編增薪 ${fmt(-staffingPlan.weeklyWageSaving)}/週・淨利增 ${fmt(staffingPlan.weeklyNetDelta)}/週`,
        actionLabel: "重新編排全部分店人事",
        onApply: () => askRearrangeAll(),
      },
    ];
    // ---- 個別建議（依目前數據產生，最多 6 項） ----
    const suggestions: Suggestion[] = [];
    const worst = [...branches].sort((a, b) => a.netDay - b.netDay)[0];
    const best = [...branches].sort((a, b) => b.netDay - a.netDay)[0];
    if (dailyNet < 0)
      suggestions.push({
        id: "daily-loss", tone: "bad",
        title: "每日推估虧損，先止血",
        reason: `淨利 ${fmt(dailyNet)}/日・人事成本率 ${dailyGross > 0 ? Math.round(dailyPayroll / dailyGross * 100) : 0}%。`,
        impact: "套用成本控管，檢查虧損店",
        actionLabel: "套用成本控管策略",
        onAction: () => strategies[1]?.onApply(),
      });
    if (worst && worst.netDay < 0)
      suggestions.push({
        id: "worst-branch", tone: "bad",
        title: `${worst.city}店每日虧損 ${fmt(Math.abs(worst.netDay))}`,
        reason: `營收 ${fmt(worst.grossDay)}/日・薪資 ${fmt(worst.wagesDay)}/日・值班 ${worst.onDuty} 人。`,
        impact: "依建議編排，先降薪資",
        actionLabel: `依建議編排${worst.city}店人事`,
        onAction: () => askAdjustStaff(worst.id),
      });
    if (best && !best.promo && promoUplift(best) > 0)
      suggestions.push({
        id: "best-promo", tone: "good",
        title: `${best.city}店獲利最高，未開宣傳`,
        reason: `淨利 ${fmt(best.netDay)}/日・毛利率 ${Math.round(best.margin * 100)}%。`,
        impact: `淨增收約 ${fmt(promoUplift(best))}/日`,
        actionLabel: `開啟${best.city}店在地宣傳`,
        onAction: () => {
          applyPromoChanges([best.id], true);
          toast(`${best.city}店宣傳開啟・淨增收約 ${fmt(promoUplift(best))}/日。`);
          saveSoon(); bump();
        },
      });
    const lagging = [...branches]
      .filter((b) => b.standardProgress < 0.5)
      .sort((a, b) => a.standardProgress - b.standardProgress)[0];
    if (lagging)
      suggestions.push({
        id: "revenue-standard", tone: "warn",
        title: `${lagging.city}店標準進度 ${Math.round(lagging.standardProgress * 100)}%`,
        reason: `營收 ${fmt(lagging.grossDay)}/日・建議：${lagging.growthAdvice}。`,
        impact: `標準 ${fmt(BRANCH_REVENUE_STANDARD_DAY)}/日，無上限`,
        actionLabel: `執行建議：${lagging.growthAdvice}`,
        onAction: () => executeBranchAdvice(lagging.id),
      });
    if (dailyGross > 0 && dailyPayroll / dailyGross > 0.65 && dailyNet >= 0)
      suggestions.push({
        id: "payroll-ratio", tone: "warn",
        title: "人事成本率偏高",
        reason: `人事成本率 ${Math.round(dailyPayroll / dailyGross * 100)}%・超編 ${overStaffed.length} 間。`,
        impact: "重新編排人事",
        actionLabel: "重新編排全部分店人事",
        onAction: () => askRearrangeAll(),
      });
    if (g.satisfaction < 65)
      suggestions.push({
        id: "satisfaction", tone: "warn",
        title: `顧客滿意度只有 ${Math.round(g.satisfaction)}%，拖累客流`,
        reason: "滿意度同時影響基礎客流、成交率與神秘顧客口碑。",
        impact: "升級展示與服務、補齊庫存、處理客訴可回升",
        actionLabel: "前往升級擴大經營",
        onAction: () => navigatePanel("upgrades"),
      });
    if (breakdown.lowStockCount >= 3)
      suggestions.push({
        id: "low-stock", tone: "warn",
        title: `${breakdown.lowStockCount} 項商品庫存偏低`,
        reason: "缺貨直接拉低成交率，客人進來也買不到。",
        impact: "依熱賣程度補約三天份，成交率回升",
        actionLabel: "一鍵補貨（備約三天份）",
        onAction: () => restockAll(),
      });
    if (g.pr.pendingNegative.length)
      suggestions.push({
        id: "pr-negative", tone: "bad",
        title: `${g.pr.pendingNegative.length} 則負面消息待處理，客流與股價受壓`,
        reason: `「${g.pr.pendingNegative[0]?.title ?? ""}」請在第 ${g.pr.pendingNegative[0]?.deadlineDay ?? g.day} 天前處理，逾期聲譽再跌。`,
        impact: "處理後客流恢復、聲譽與投資人信心回升",
        actionLabel: "前往公關新聞部處理負面消息",
        onAction: () => { setHqExpanded("dept-pr"); navigatePanel("hq"); },
      });
    else if (g.pr.lastPositiveDay + PR_POSITIVE_COOLDOWN_DAYS <= g.day)
      suggestions.push({
        id: "pr-positive", tone: "good",
        title: "可發布正面消息吸引投資人",
        reason: `聲譽 ${Math.round(g.pr.reputation)}/100、投資人熱度 ${Math.round(g.pr.investorInterest)}/100，${g.company.stage === "private" ? "熱度越高上櫃上市募資越多" : "發布後投資人認購新股募資、股價上漲"}。`,
        impact: "客流 +8% 效應 2 天，聲譽與熱度上升",
        actionLabel: "前往公關新聞部發布正面消息",
        onAction: () => { setHqExpanded("dept-pr"); navigatePanel("hq"); },
      });
    const pendingDelivery = g.deliveryOrders.filter((o) => o.status === "pending").length;
    if (pendingDelivery >= DELIVERY_BATCH_MIN)
      suggestions.push({
        id: "delivery-batch", tone: "good",
        title: `送貨訂單已累積 ${pendingDelivery} 張，可集中運輸`,
        reason: `滿 ${DELIVERY_BATCH_MIN} 張、最多 ${DELIVERY_BATCH_MAX} 張排同一台車，比逐張派車省運輸成本。`,
        impact: "一鍵集中運輸立刻收款並省成本",
        actionLabel: "前往送貨到付集中運輸",
        onAction: () => navigatePanel("delivery"),
      });
    const expiringStars = branches.filter((b) =>
      (g.endorsements[b.id] ?? []).some((e) => e.untilDay >= g.day && e.untilDay - g.day <= 1));
    if (expiringStars.length)
      suggestions.push({
        id: "star-expiring", tone: "warn",
        title: `${expiringStars.map((b) => b.city).join("、")}店代言合約即將到期`,
        reason: "代言到期後客流與收入加成會消失，續約要趁早。",
        impact: "續約維持客流 +18%/位、收入 +12%/位",
        actionLabel: "前往宣傳管理續約代言",
        onAction: () => navigatePanel("promo"),
      });
    const nextBranch = BRANCHES
      .filter((b) => !g.branches.includes(b.id) && g.level >= b.reqLevel)
      .sort((a, b) => branchOpenCost(a) - branchOpenCost(b))[0];
    if (nextBranch && g.money > branchOpenCost(nextBranch) + dailyPayroll * 14 && dailyNet > 0)
      suggestions.push({
        id: "expand", tone: "good",
        title: `現金充足，可考慮開${nextBranch.city}店`,
        reason: `開店成本 ${fmt(branchOpenCost(nextBranch))}，付完仍保留約兩週人事成本緩衝；新店預估營收規模高於現有平均。`,
        impact: "分店網絡擴大也拉高全公司基礎客流",
        actionLabel: "前往分店管理評估開店",
        onAction: () => navigatePanel("branches"),
      });
    if (suggestions.length < 3)
      suggestions.push({
        id: "media", tone: "good",
        title: "用媒體宣傳與代言放大獲利分店",
        reason: "電視／網路／廣告牌與當地明星代言可多選分店批次投放，疊加客流與收入。",
        impact: "獲利分店投放的增收通常高於成本",
        actionLabel: "前往宣傳管理",
        onAction: () => navigatePanel("promo"),
      });
    if (suggestions.length < 3)
      suggestions.push({
        id: "upgrade", tone: "good",
        title: "升級廣告與培訓，客流與體力一起改善",
        reason: `廣告升級 Lv.${g.upgrades.ads ?? 0}/5、培訓升級 Lv.${g.upgrades.training ?? 0}/5；培訓還能放慢員工體力消耗。`,
        impact: "基礎客流永久增加、輪休壓力下降",
        actionLabel: "前往升級",
        onAction: () => navigatePanel("upgrades"),
      });
    const halfKey = halfDayKeyOf(g.day, clockRef.current);
    return {
      day: g.day, week: Math.floor((g.day - 1) / 7) + 1,
      money: g.money, satisfaction: g.satisfaction,
      branchCount: g.branches.length, staffCount: g.staff.length,
      todaySales: todayRef.current.sales, todayCustomers: todayRef.current.customers,
      todayConversion: todayRef.current.customers > 0
        ? todayRef.current.converted / todayRef.current.customers : 0,
      avgTicket: todayRef.current.converted > 0
        ? Math.round(todayRef.current.sales / todayRef.current.converted) : 0,
      weekRevenue: g.weekly.weekRevenue,
      pendingGross: g.weekly.pendingProfit,
      pendingPayroll: g.weekly.pendingPayroll,
      pendingOps: g.weekly.pendingOps,
      weeklyBenefits, projectedWeekNet,
      projectedCashAfterSettlement: g.money + projectedWeekNet,
      nextSettlementDay: g.day + ((7 - (g.day % 7)) % 7 || 7),
      lastWeekNet: g.weekly.lastSettledDay > 0
        ? g.weekly.lastProfit - g.weekly.lastPayroll - g.weekly.lastOps : null,
      settledWeeks: g.weekly.settledWeeks ?? 0,
      cumulativeNet: (g.weekly.totalSettledProfit ?? 0)
        - (g.weekly.totalSettledPayroll ?? 0) - (g.weekly.totalSettledOps ?? 0),
      dailyGross, dailyBranchGross, dailyFactoryOutput, dailyHqOutput,
      dailyPayroll, dailyOps, dailyBenefits, dailyNet,
      netMargin: dailyGross > 0 ? dailyNet / dailyGross : 0,
      payrollRatio: dailyGross > 0 ? dailyPayroll / dailyGross : 0,
      branches, suggestions: suggestions.slice(0, 6), strategies,
      staffingPlan,
      weeklyReports: g.weeklyReports,
      analystName: analyst?.name ?? "營運部數據規劃師",
      analystSkill: Math.round(analyst?.skill ?? 70),
      footfall: breakdown.value, footfallBase: breakdown.base,
      declineReasons, boosters, opportunities,
      conversionEstimate: breakdown.conversion * breakdown.checkout,
      reports: g.dailyReports,
      avgEnergy: g.staff.length ? g.staff.reduce((a, st) => a + st.energy, 0) / g.staff.length : 0,
      lowestEnergy: g.staff.length ? Math.min(...g.staff.map((st) => st.energy)) : 0,
      maxHalfDayLoss: Math.max(0, ...g.staff
        .filter((st) => st.halfDayKey === halfKey)
        .map((st) => st.halfDayEnergyLoss ?? 0)),
      halfDayLabel: halfDayLabelOf(clockRef.current),
    };
  };
  // 每日打烊由營運部數據規劃師產出營運報告：全方位分析當日客流、
  // 營收、成交、成本與分店表現，記錄客流減少原因，給增加營收指引。
  const buildDailyOpsReport = (): DailyOpsReport => {
    const g = gameRef.current;
    const data = buildDashboardData();
    const prev = g.dailyReports[0];
    const city = BRANCHES.find((b) => b.id === g.branchId)?.city ?? "台北";
    const footfallDeltaPct = prev && prev.footfall > 0
      ? (data.footfall - prev.footfall) / prev.footfall * 100 : null;
    const worst = [...data.branches].sort((a, b) => a.netDay - b.netDay)[0];
    const best = [...data.branches].sort((a, b) => b.netDay - a.netDay)[0];
    const findings: string[] = [
      `今日${city}店：客人 ${data.todayCustomers} 人・營業額 ${fmt(data.todaySales)}・成交率 ${Math.round(data.todayConversion * 100)}%。`,
      `全公司推估：淨利 ${fmt(data.dailyNet)}/日・淨利率 ${Math.round(data.netMargin * 100)}%・人事成本率 ${Math.round(data.payrollRatio * 100)}%。`,
      best ? `最佳：${best.city}店淨利 ${fmt(best.netDay)}/日。` : "",
      worst && worst.id !== best?.id
        ? `最弱：${worst.city}店淨利 ${fmt(worst.netDay)}/日・值班 ${worst.onDuty} 人（建議每班 ${worst.recommendedPerShift} 人）。` : "",
      `人事：精簡 ${data.staffingPlan.leanCount}・擴編 ${data.staffingPlan.expandCount}・維持 ${data.staffingPlan.keepCount} 間，可一鍵重新編排或單店增減值班。`,
      `團隊：達標 ${data.branches.filter((b) => b.standardProgress >= 1).length}/${data.branches.length} 間・分店營收 ${fmt(data.dailyBranchGross)}/日。`,
      `本週待結算 ${fmt(data.projectedWeekNet)}・第 ${data.nextSettlementDay} 天結算。`,
    ].filter(Boolean);
    const guidance = [
      ...data.suggestions.slice(0, 3).map((s) => `${s.title}——${s.impact}`),
      ...data.opportunities.slice(0, 2),
    ].slice(0, 5);
    return {
      day: g.day,
      analystName: data.analystName,
      city,
      footfall: Math.round(data.footfall * 10) / 10,
      prevFootfall: prev?.footfall ?? 0,
      customers: data.todayCustomers,
      sales: data.todaySales,
      conversionRate: data.todayConversion,
      headline: footfallDeltaPct === null
        ? `客流 ${data.footfall.toFixed(1)}・營業額 ${fmt(data.todaySales)}。`
        : footfallDeltaPct < -3
          ? `客流 ${data.footfall.toFixed(1)}（較前日 -${Math.abs(Math.round(footfallDeltaPct))}%）・營業額 ${fmt(data.todaySales)}。`
          : footfallDeltaPct > 3
            ? `客流 ${data.footfall.toFixed(1)}（較前日 +${Math.round(footfallDeltaPct)}%）・營業額 ${fmt(data.todaySales)}。`
            : `客流 ${data.footfall.toFixed(1)}（持平）・營業額 ${fmt(data.todaySales)}。`,
      declineReasons: data.declineReasons,
      findings,
      guidance,
    };
  };

  // 全部分店集中管理：一鍵補齊指定分店的人員缺失。先把休假／重複班別的
  // 員工調回缺班，仍不足才招募新人補上缺的職位與班別（含店長），
  // 補到該店目標編制為止（分店人數無限制）；規劃師精簡店（目標
  // 編制小）只補整店缺的職位，不把合併值班的崗位又補回滿編。
  const fillBranchShortage = (branchIds: string[]) => {
    const g = gameRef.current;
    let hired = 0;
    let reassigned = 0;
    const handled: string[] = [];
    for (const id of branchIds) {
      if (!g.branches.includes(id)) continue;
      const target = Math.max(0, branchSetting(id).staff);
      const fullCoverage = target >= 22; // 目標編制夠大才要求每職位每班有人
      let changed = false;
      for (let guard = 0; guard < target + 80; guard++) {
        const roster = branchRoster(id);
        const gaps = branchCoverageGaps(roster);
        const missing = target - roster.length;
        const absentRole = gaps.map((gap) => gap.role)
          .find((role) => !roster.some((st) => st.role === role));
        if (missing <= 0 && !absentRole && (gaps.length === 0 || !fullCoverage)) break;
        const hireFor = (role: RoleId, shift: Shift) => {
          if (g.money < GROUP_HIRE_FEE) return false;
          const used = new Set(g.staff.map((x) => x.name));
          const idx = BRANCHES.findIndex((v) => v.id === id);
          const [fresh] = makeBranchStaff(id, Math.max(0, idx), used, nextStaffId(g.staff));
          if (!fresh) return false;
          fresh.role = role;
          fresh.zone = ROLE_ZONE[role];
          fresh.shift = shift;
          fresh.rank = role === "manager" ? 5 : 1;
          fresh.wage = Math.round(branchRegionalWage(BRANCHES[idx]?.dailyIncome ?? 0) * (role === "manager" ? 1.4 : 1) / 5) * 5;
          fresh.skill = 68 + Math.floor(Math.random() * 22);
          fresh.performance = 72 + Math.floor(Math.random() * 18);
          g.staff = [...g.staff, fresh];
          g.money -= GROUP_HIRE_FEE;
          hired += 1;
          changed = true;
          return true;
        };
        if (missing > 0) {
          // 人數不足：招募補上第一個缺的職位／班別；覆蓋完整時補人數最少的職位。
          const gap = gaps[0];
          const role = gap?.role ?? absentRole ?? ROLES
            .filter((r) => r.id !== "boss" && !["designer", "developer", "production", "manufacturing", "tester"].includes(r.id))
            .sort((a, b) => roster.filter((st) => st.role === a.id).length - roster.filter((st) => st.role === b.id).length)[0]?.id
            ?? "sales";
          const shift: Shift = gap?.shift
            ?? (roster.filter((st) => st.shift === "morning").length <= roster.filter((st) => st.shift === "evening").length
              ? "morning" : "evening");
          if (!hireFor(role, shift)) break;
        } else if (gaps.length > 0) {
          // 編制足但班別有缺口：先調休假員工回缺班，或調重複班別的人過去。
          const gap = gaps[0]!;
          const candidate = roster.find((st) => st.role === gap.role && st.shift === "off"
              && st.lastDisciplineDay !== g.day && (st.restUntilDay ?? 0) < g.day)
            ?? roster.find((st) => st.role === gap.role && st.shift !== "off" && st.shift !== gap.shift
              && roster.filter((x) => x.role === gap.role && x.shift === st.shift).length >= 2);
          if (candidate) {
            setPost(candidate, gap.shift, g.day);
            endRest(candidate.id);
            reassigned += 1;
            changed = true;
          } else {
            // 整店缺這個職位（或無人可調）：招募一人補上（人數無限制）。
            if (!hireFor(gap.role, gap.shift)) break;
          }
        } else break;
      }
      if (changed) handled.push(BRANCHES.find((b) => b.id === id)?.city ?? id);
    }
    if (!handled.length) {
      toast("所選分店目前編制完整，沒有人員缺失需要補齊。");
      return;
    }
    sceneRef.current?.setStaff(staffModes());
    toast(`人員缺失處理完成：${handled.slice(0, 6).join("、")}${handled.length > 6 ? `等 ${handled.length} 間分店` : ""}已補齊${hired ? `，招募新人 ${hired} 人補上缺的職位（招募費 ${fmt(hired * GROUP_HIRE_FEE)}）` : ""}${reassigned ? `，調班補位 ${reassigned} 人` : ""}，資金不足時會先補一部分。`);
    beep(784, 0.15, "triangle", 0.06);
    saveSoon(); bump();
  };
  // 從集中管理直接跳到該分店面試缺的職位（應徵職務含店長）。
  const recruitForBranch = (branchId: string, role: RoleId) => {
    setStaffBranchId(branchId);
    setCandidates(null);
    setAsked({});
    navigatePanel("staff");
    startInterview(role);
  };
  const openBranchStaff = (branchId: string) => {
    setStaffBranchId(branchId);
    setCandidates(null);
    setAsked({});
    navigatePanel("staff");
  };

  // ---- promotion management: multi-select branches on one page ----
  // Media campaigns （電視／網路／廣告牌）, local promo and endorsements are
  // per branch; the promo page checkboxes pick any set of open branches and
  // every action below applies to the whole selection at once.
  const PROMOS = [
    { id: "tv" as const, name: "電視廣告", desc: "黃金時段電視 CM，入口電視牆同步播放，本店客流量 +35%、分店收入 +14%", cost: 12000, days: 3, icon: Tv },
    { id: "internet" as const, name: "網路宣傳", desc: "社群貼文＋短影音＋打卡活動，宣傳牆亮起，本店客流量 +20%、分店收入 +8%", cost: 6000, days: 3, icon: Globe },
    { id: "billboard" as const, name: "路邊廣告牌", desc: "停車場旁大型廣告牌上刊，開車經過都看得到，本店客流量 +25%、分店收入 +10%", cost: 9000, days: 5, icon: Megaphone },
  ];
  type PromoId = (typeof PROMOS)[number]["id"];
  const promoKey = (id: PromoId): keyof PromoCampaign =>
    id === "tv" ? "tvUntilDay" : id === "internet" ? "internetUntilDay" : "billboardUntilDay";
  const campaignOf = useCallback((branchId: string): PromoCampaign =>
    gameRef.current.branchPromos[branchId] ?? emptyPromoCampaign(), []);
  // Until-day for one branch's campaign (0 = not running); defaults to the
  // visited branch for the menu/HUD summaries.
  const promoActive = (id: PromoId, branchId = gameRef.current.branchId) => {
    const g = gameRef.current;
    const until = campaignOf(branchId)[promoKey(id)];
    return until >= g.day ? until : 0;
  };
  // Effective multi-selection: only branches that are actually open, in
  // catalogue order; before the player picks anything it is just this store.
  const promoSelection = useCallback((): string[] => {
    const g = gameRef.current;
    const picked = promoSelected ?? [g.branchId];
    return BRANCHES.filter((b) => g.branches.includes(b.id) && picked.includes(b.id))
      .map((b) => b.id);
  }, [promoSelected]);
  const togglePromoBranch = (id: string) => {
    const current = promoSelection();
    setPromoSelected(current.includes(id)
      ? current.filter((x) => x !== id)
      : [...current, id]);
  };
  const syncPromoScene = useCallback(() => {
    const g = gameRef.current;
    const here = g.branchPromos[g.branchId] ?? emptyPromoCampaign();
    g.promo = { ...here }; // legacy mirror for older saves/tools
    sceneRef.current?.setPromo({
      tv: here.tvUntilDay >= g.day,
      internet: here.internetUntilDay >= g.day,
      billboard: here.billboardUntilDay >= g.day,
    });
  }, []);
  const buyPromo = (id: PromoId) => {
    const g = gameRef.current;
    const def = PROMOS.find((x) => x.id === id)!;
    const targets = promoSelection();
    if (!targets.length) { toast("先在上方勾選要投放宣傳的分店（可多選）。"); return; }
    const totalCost = mediaCost(def.cost, g.branches.length) * targets.length;
    if (g.money < totalCost) {
      toast(`金錢不足，${def.name}投放所選 ${targets.length} 間分店需要 ${fmt(totalCost)}（每間 ${fmt(mediaCost(def.cost, g.branches.length))}）。`);
      return;
    }
    g.money -= totalCost;
    const key = promoKey(id);
    const nextPromos = { ...g.branchPromos };
    let latestUntil = 0;
    for (const bid of targets) {
      const campaign = { ...(nextPromos[bid] ?? emptyPromoCampaign()) };
      campaign[key] = Math.max(campaign[key], g.day - 1) + def.days;
      latestUntil = Math.max(latestUntil, campaign[key]);
      nextPromos[bid] = campaign;
    }
    g.branchPromos = nextPromos;
    for (const bid of targets) awardBranchGrowth(bid, 1);
    g.satisfaction = Math.min(100, g.satisfaction + 1);
    addXp(10);
    syncPromoScene();
    sceneRef.current?.setFootfall(footfall());
    const cities = targets.map((bid) => BRANCHES.find((b) => b.id === bid)?.city ?? bid);
    toast(`${def.name}上線！已投放所選 ${targets.length} 間分店（${cities.slice(0, 6).join("、")}${cities.length > 6 ? ` 等 ${cities.length} 間` : ""}），每間延長 ${def.days} 天、最晚到第 ${latestUntil} 天，客流量明顯增加，每店成長 +1 點朝一致營收標準前進。`);
    beep(880, 0.15, "triangle", 0.06);
    saveSoon(); bump();
  };
  // Batch local promo （在地宣傳） on/off for the whole selection.
  const setLocalPromoForSelection = (on: boolean) => {
    const g = gameRef.current;
    const targets = promoSelection();
    if (!targets.length) { toast("先在上方勾選要管理的分店（可多選）。"); return; }
    const changed = targets.filter((bid) => branchSetting(bid).promo !== on);
    if (!changed.length) {
      toast(`所選 ${targets.length} 間分店的在地宣傳已經全部${on ? "開啟" : "關閉"}了。`);
      return;
    }
    const nextSettings = { ...g.branchSettings };
    for (const bid of changed) {
      nextSettings[bid] = { ...branchSetting(bid), promo: on };
    }
    g.branchSettings = nextSettings;
    sceneRef.current?.setFootfall(footfall());
    toast(on
      ? `已開啟 ${changed.length} 間分店的在地宣傳（所選共 ${targets.length} 間）：每日共 ${fmt(targets.reduce((a, bid) => a + branchPromoCost(bid), 0))}；每班 11 人以上效果才完整。`
      : `已關閉 ${changed.length} 間分店的在地宣傳（所選共 ${targets.length} 間），每日成本同步停止。`);
    beep(on ? 880 : 520, 0.13, "triangle", 0.05);
    saveSoon(); bump();
  };

  // ---- delivery service: 網上購物 + 現場購物送貨到付 ----
  // Orders wait at the delivery service area, are loaded at the standalone
  // staging warehouse by the exit onto logo trucks, and COD orders are
  // collected by the truck driver on delivery.
  const DELIVERY_CUSTOMERS = ["陳小姐", "林先生", "王太太", "張同學", "劉先生", "高小姐", "周先生", "吳太太", "鄭先生", "謝小姐"];
  const DELIVERY_STREETS = ["幸福路 128 號", "和平街 45 號", "中山路 300 號", "民生東路 88 號", "文化路 12 號", "光明街 66 號", "成功路 210 號", "自由路 9 號"];
  const makeDeliveryOrder = (
    channel: DeliveryChannel, productName: string, qty: number, amount: number, cod: boolean,
  ): DeliveryOrder => {
    const g2 = gameRef.current;
    const city = BRANCHES.find((b) => b.id === g2.branchId)?.city ?? "";
    return {
      id: `del-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
      branchId: g2.branchId, channel, productName, qty, amount,
      fee: amount >= DELIVERY_FREE_OVER ? 0 : DELIVERY_FEE,
      cod, status: "pending",
      customer: DELIVERY_CUSTOMERS[Math.floor(Math.random() * DELIVERY_CUSTOMERS.length)]!,
      address: `${city}・${DELIVERY_STREETS[Math.floor(Math.random() * DELIVERY_STREETS.length)]!}`,
      day: g2.day,
    };
  };
  const pushDeliveryOrder = (order: DeliveryOrder) => {
    const g2 = gameRef.current;
    if (!order.cod) {
      // 線上付款／櫃台付款：下單即入帳，打烊轉現金
      bookStoreRevenue(order.amount + order.fee);
      g2.totalSales += order.amount;
      todayRef.current.sales += order.amount;
    }
    g2.deliveryOrders = [order, ...g2.deliveryOrders].slice(0, 40);
  };
  const createDeliveryOrder = () => {
    const g2 = gameRef.current;
    const prod = INITIAL_PRODUCTS.find((x) => x.id === deliveryForm.productId);
    if (!prod) return;
    if ((g2.stock[prod.id] ?? 0) < deliveryForm.qty) {
      toast(`「${prod.name}」庫存不足（剩 ${g2.stock[prod.id] ?? 0} 件），請先補貨或選其他商品。`);
      return;
    }
    if (!takeLimit(limitSlot(), "orders", g2.day)) {
      toast(`今天主動接單已滿 ${LIMITS.orders.max} 張，客人自己下的網購訂單不受影響。`);
      return;
    }
    g2.stock[prod.id] = (g2.stock[prod.id] ?? 0) - deliveryForm.qty;
    const order = makeDeliveryOrder(
      deliveryForm.channel, prod.name, deliveryForm.qty,
      prod.price * deliveryForm.qty, deliveryForm.cod);
    pushDeliveryOrder(order);
    addXp(5);
    toast(order.channel === "online"
      ? `網上購物訂單成立：${order.customer} 訂了「${order.productName}」×${order.qty}，${order.cod ? `貨到付款 ${fmt(order.amount + order.fee)}` : `線上付款 ${fmt(order.amount + order.fee)}`}，包裹送到送貨暫存倉庫待出車。`
      : `現場購物送貨訂單成立：「${order.productName}」×${order.qty} 送到${order.address}，${order.cod ? `貨到付款 ${fmt(order.amount + order.fee)}，司機到府收款` : `櫃台已付款 ${fmt(order.amount + order.fee)}`}。`);
    beep(880, 0.13, "triangle", 0.05);
    saveSoon(); bump();
  };
  const cartToDelivery = () => {
    const g2 = gameRef.current;
    if (!g2.cart.length) { toast("推車是空的，先取商品放入推車，再改成送貨到付。"); return; }
    const need = new Map<string, number>();
    for (const id of g2.cart) need.set(id, (need.get(id) ?? 0) + 1);
    const short = [...need].find(([id, n]) => (g2.stock[id] ?? 0) < n);
    if (short) {
      toast(`「${INITIAL_PRODUCTS.find((x) => x.id === short[0])?.name ?? "商品"}」庫存不足，請先補貨或從推車拿掉。`);
      return;
    }
    if (!takeLimit(limitSlot(), "orders", g2.day)) {
      toast(`今天主動接單已滿 ${LIMITS.orders.max} 張，明天再改送貨，或直接到收銀區結帳。`);
      return;
    }
    for (const [id, n] of need) g2.stock[id] = (g2.stock[id] ?? 0) - n;
    const first = INITIAL_PRODUCTS.find((x) => x.id === g2.cart[0]);
    const order = makeDeliveryOrder(
      "instore", `${first?.name ?? "家具"} 等 ${g2.cart.length} 件`, g2.cart.length, cartTotal(), true);
    pushDeliveryOrder(order);
    g2.cart = [];
    syncCartScene();
    toast(`現場購物改送貨到付：推車 ${order.qty} 件商品送到${order.address}，貨到付款 ${fmt(order.amount + order.fee)}，不用自己扛回家！包裹已送往送貨暫存倉庫待出車。`);
    beep(880, 0.13, "triangle", 0.05);
    saveSoon(); bump();
  };
  const dispatchDeliveryOrder = (id: string) => {
    const g2 = gameRef.current;
    const order = g2.deliveryOrders.find((o) => o.id === id);
    if (!order || order.status !== "pending") return;
    const driver = roleOnDuty("driver")[0];
    if (!driver) {
      toast("目前沒有貨車司機值班，無法出車。請到員工面板把貨車司機排入早班或晚班。");
      return;
    }
    order.status = "loaded";
    order.driverName = driver.name;
    g2.weekly.pendingProfit -= DELIVERY_TRIP_COST; // 單張派車一趟運輸成本
    addXp(5);
    toast(`貨車司機 ${driver.name} 在送貨暫存倉庫裝車完成，開著印有 G-Dragon FURNITURE 商標的貨車出發，送「${order.productName}」到${order.address}！（本趟運輸成本 ${fmt(DELIVERY_TRIP_COST)}；累積滿 ${DELIVERY_BATCH_MIN} 張可集中一台車更省）`);
    gameAudio.sfx("truckStart");
    window.setTimeout(() => gameAudio.sfx("truckHorn"), 650);
    saveSoon(); bump();
  };
  // 一鍵集中運輸：累積滿 3 張、最多 8 張訂單排同一台車送貨，
  // 一趟成本遠低於逐張派車，節省的運輸成本累計顯示。
  const dispatchBatchDelivery = () => {
    const g2 = gameRef.current;
    const pending = g2.deliveryOrders
      .filter((o) => o.branchId === g2.branchId && o.status === "pending")
      // 最舊的訂單先送（依下單日、再依訂單編號），最多 8 張一台車，
      // 超過的留待下一車，不讓舊訂單被新訂單延後。
      .sort((a, b) => a.day - b.day || a.id.localeCompare(b.id))
      .slice(0, DELIVERY_BATCH_MAX);
    if (pending.length < DELIVERY_BATCH_MIN) {
      toast(`集中運輸要累積滿 ${DELIVERY_BATCH_MIN} 張訂單才排一台車，目前待出車 ${pending.length} 張，還差 ${DELIVERY_BATCH_MIN - pending.length} 張。`);
      return;
    }
    const driver = roleOnDuty("driver")[0];
    if (!driver) {
      toast("目前沒有貨車司機值班，無法集中出車。請到員工面板把貨車司機排入早班或晚班。");
      return;
    }
    const batchId = `batch-${Date.now()}`;
    for (const o of pending) { o.status = "loaded"; o.driverName = driver.name; o.batchId = batchId; }
    const cost = deliveryBatchCost(pending.length);
    const saved = deliverySeparateCost(pending.length) - cost;
    g2.weekly.pendingProfit -= cost;
    g2.deliveryStats.transportSaved += saved;
    g2.deliveryStats.batchRuns += 1;
    addXp(5 + pending.length);
    const remain = g2.deliveryOrders.filter(
      (o) => o.branchId === g2.branchId && o.status === "pending").length;
    toast(`一鍵集中運輸：${pending.length} 張訂單排同一台車，司機 ${driver.name} 一次裝車出發依序送貨到府！運輸成本 ${fmt(cost)}（逐張派車要 ${fmt(deliverySeparateCost(pending.length))}，省下 ${fmt(saved)}）。${remain ? `還有 ${remain} 張待下一車。` : ""}`);
    gameAudio.sfx("truckStart");
    window.setTimeout(() => gameAudio.sfx("truckHorn"), 650);
    saveSoon(); bump();
  };
  // 完成一張訂單的結算（收款／滿意度／任務），完成後訂單直接移除不再顯示。
  const settleDeliveredOrder = (order: DeliveryOrder) => {
    const g2 = gameRef.current;
    g2.deliveryStats.completed += 1;
    g2.quests.counts.delivery += 1;
    if (order.cod) {
      const collected = order.amount + order.fee;
      bookStoreRevenue(collected);
      g2.totalSales += order.amount;
      todayRef.current.sales += order.amount;
      g2.deliveryStats.codCollected += collected;
      return collected;
    }
    return 0;
  };
  const completeDeliveryOrder = (id: string) => {
    const g2 = gameRef.current;
    const order = g2.deliveryOrders.find((o) => o.id === id);
    if (!order || order.status !== "loaded") return;
    const collected = settleDeliveredOrder(order);
    g2.satisfaction = Math.min(100, g2.satisfaction + 1.5);
    addXp(9);
    // 到府送貨完成後訂單不再顯示，直接從列表移除。
    g2.deliveryOrders = g2.deliveryOrders.filter((o) => o.id !== id);
    toast(order.cod
      ? `送達簽收！${order.customer} 貨到付款 ${fmt(collected)}（商品 ${fmt(order.amount)}＋送貨費 ${fmt(order.fee)}），司機 ${order.driverName ?? ""} 收款完成，計入每週結算。訂單已完成，不再顯示。`
      : `送達簽收！「${order.productName}」已送到${order.address}，${order.customer} 很滿意，滿意度上升。訂單已完成，不再顯示。`);
    gameAudio.sfx(order.cod ? "coin" : "success");
    saveSoon(); bump();
  };
  // 整車送達：集中運輸的訂單一鍵全部完成並移除，貨到付款一次收款。
  const completeBatchDelivery = () => {
    const g2 = gameRef.current;
    const loaded = g2.deliveryOrders.filter(
      (o) => o.branchId === g2.branchId && o.status === "loaded");
    if (!loaded.length) return;
    let collected = 0;
    for (const o of loaded) collected += settleDeliveredOrder(o);
    g2.satisfaction = Math.min(100, g2.satisfaction + Math.min(6, loaded.length));
    addXp(9 + loaded.length * 2);
    const ids = new Set(loaded.map((o) => o.id));
    g2.deliveryOrders = g2.deliveryOrders.filter((o) => !ids.has(o.id));
    toast(`整車送達完成：${loaded.length} 張訂單全部到府簽收${collected ? `，貨到付款共收款 ${fmt(collected)} 今天打烊入帳` : ""}，滿意度上升。完成訂單已移除，不再顯示。`);
    gameAudio.sfx(collected ? "coin" : "success");
    saveSoon(); bump();
  };
  const maybeAmbientOnlineOrder = () => {
    const g2 = gameRef.current;
    const pendingHere = g2.deliveryOrders.filter(
      (o) => o.branchId === g2.branchId && o.status !== "delivered").length;
    if (pendingHere >= DELIVERY_BATCH_MAX || Math.random() > 0.78) return;
    const pool = INITIAL_PRODUCTS.filter((x) => x.price >= 900 && (g2.stock[x.id] ?? 0) > 0);
    if (!pool.length) return;
    const prod = pool[Math.floor(Math.random() * pool.length)]!;
    g2.stock[prod.id] = (g2.stock[prod.id] ?? 0) - 1;
    const order = makeDeliveryOrder("online", prod.name, 1, prod.price, Math.random() < 0.45);
    pushDeliveryOrder(order);
    gameAudio.sfx("bell");
    const pendingNow = g2.deliveryOrders.filter(
      (o) => o.branchId === g2.branchId && o.status === "pending").length;
    toast(pendingNow >= DELIVERY_BATCH_MIN
      ? `網上購物新訂單：${order.customer} 訂了「${order.productName}」。待出車已累積 ${pendingNow} 張（滿 ${DELIVERY_BATCH_MIN} 張、最多 ${DELIVERY_BATCH_MAX} 張），可到「網上購物・送貨到付」一鍵集中運輸排一台車，節省運輸成本！`
      : `網上購物新訂單：${order.customer} 在網上訂了「${order.productName}」${order.cod ? "（貨到付款）" : "（線上付款）"}，包裹已到送貨暫存倉庫，待出車 ${pendingNow}/${DELIVERY_BATCH_MIN} 張，累積滿 ${DELIVERY_BATCH_MIN} 張可集中一台車送貨。`);
    bump();
    saveSoon();
  };

  // ---- celebrity endorsement advertising (local stars per branch) ----
  // Endorsers are multi-select: one branch can sign several of its local
  // stars at the same time (e.g. Taipei 周杰倫＋蔡依林＋五月天， Seoul
  // BIGBANG＋G-Dragon 老闆）. Each contract keeps its own expiry day and
  // the footfall / income boosts stack (capped in footfall() and
  // branchGrossIncome()).
  const endorsementCost = (b: Branch) => Math.round(15000 + b.dailyIncome * 0.4);
  const activeEndorsements = (branchId: string): Endorsement[] =>
    (gameRef.current.endorsements[branchId] ?? []).filter((e) => e.untilDay >= gameRef.current.day);
  const syncCelebrityScene = useCallback(() => {
    const g2 = gameRef.current;
    const active = (g2.endorsements[g2.branchId] ?? []).filter((e) => e.untilDay >= g2.day);
    const branch = BRANCHES.find((b) => b.id === g2.branchId);
    const first = active[0];
    sceneRef.current?.setCelebrityAd(
      first && branch
        ? {
            name: active.map((e) => e.celebrity).join(" × "),
            product: active.map((e) => e.product).join("・"),
            slogan: first.slogan, color: first.color, city: branch.city,
          }
        : null);
  }, []);
  // Sign (or renew) the selected local endorsers of one chosen city at
  // once. The city is picked by region in the promo panel — it does not
  // have to be the branch the player is standing in.
  const applyEndorsementGroups = (groups: { branch: Branch; celebs: Celebrity[] }[]): string[] => {
    const g2 = gameRef.current;
    const next = { ...g2.endorsements };
    const signed: string[] = [];
    for (const { branch, celebs } of groups) {
      const existing = [...(next[branch.id] ?? [])];
      for (const celeb of celebs) {
        const idx = existing.findIndex((e) => e.celebrity === celeb.name);
        const untilDay = Math.max(existing[idx]?.untilDay ?? 0, g2.day - 1) + 7;
        const contract: Endorsement = {
          celebrity: celeb.name, product: celeb.product,
          slogan: celeb.slogan, color: celeb.color, untilDay,
        };
        if (idx >= 0) existing[idx] = contract; else existing.push(contract);
        signed.push(`${branch.city}店 ${celeb.name}（到第 ${untilDay} 天）`);
      }
      next[branch.id] = existing;
      awardBranchGrowth(branch.id, 1.5);
    }
    g2.endorsements = next;
    return signed;
  };
  const signSelectedEndorsements = (branch: Branch, celebs: Celebrity[]) => {
    const g2 = gameRef.current;
    if (!celebs.length) { toast(`先勾選${branch.city}店的當地代言人（可以多選，同時簽多位當地明星）。`); return; }
    const cost = endorsementCost(branch) * celebs.length;
    if (g2.money < cost) {
      toast(`資金不足，簽約${branch.city}店 ${celebs.map((c) => c.name).join("、")} 共 ${celebs.length} 位代言 7 天需要 ${fmt(cost)}。`);
      return;
    }
    g2.money -= cost;
    const signed = applyEndorsementGroups([{ branch, celebs }]);
    g2.satisfaction = Math.min(100, g2.satisfaction + 2);
    addXp(15 * celebs.length);
    syncCelebrityScene();
    sceneRef.current?.setFootfall(footfall());
    toast(`${branch.city}店代言簽約完成：${signed.join("、")}（${fmt(cost)}），海報已上刊。`);
    beep(1047, 0.16, "triangle", 0.06);
    saveSoon(); bump();
  };
  // Every ticked endorser across all cities (celebSelected keys are
  // "branchId:name"), grouped by city, so the player can tick Taipei's
  // 周杰倫＋蔡依林, Seoul's BIGBANG and Hong Kong's 陳奕迅 and sign them
  // all in one go.
  const pickedEndorsementGroups = (): { branch: Branch; celebs: Celebrity[] }[] => {
    const g2 = gameRef.current;
    const groups: { branch: Branch; celebs: Celebrity[] }[] = [];
    for (const branch of BRANCHES) {
      if (!g2.branches.includes(branch.id)) continue;
      const celebs = celebritiesFor(branch.id).filter(
        (c) => celebSelected.includes(`${branch.id}:${c.name}`));
      if (celebs.length) groups.push({ branch, celebs });
    }
    return groups;
  };
  const signAllPickedEndorsements = () => {
    const g2 = gameRef.current;
    const groups = pickedEndorsementGroups();
    const starCount = groups.reduce((n, gr) => n + gr.celebs.length, 0);
    if (!starCount) { toast("先依地區選城市，再勾選各城市的當地代言人（可跨城市多選）。"); return; }
    const cost = groups.reduce(
      (sum, gr) => sum + endorsementCost(gr.branch) * gr.celebs.length, 0);
    if (g2.money < cost) {
      toast(`資金不足，所勾選 ${groups.length} 個城市共 ${starCount} 位當地代言人簽約 7 天需要 ${fmt(cost)}。`);
      return;
    }
    g2.money -= cost;
    applyEndorsementGroups(groups);
    g2.satisfaction = Math.min(100, g2.satisfaction + 2);
    addXp(15 * starCount);
    syncCelebrityScene();
    sceneRef.current?.setFootfall(footfall());
    toast(`跨城市代言簽約完成：${groups.length} 城共 ${starCount} 位（${fmt(cost)}），海報已上刊。`);
    beep(1047, 0.16, "triangle", 0.06);
    saveSoon(); bump();
  };
  // Batch endorsement for the promo-page branch selection: every selected
  // branch signs/renews ALL of its local endorsers (multi-select per
  // branch), each contract extended by 7 days from its own expiry.
  const batchEndorsementCost = () => promoSelection().reduce((sum, bid) => {
    const branch = BRANCHES.find((b) => b.id === bid);
    return sum + (branch ? endorsementCost(branch) * celebritiesFor(bid).length : 0);
  }, 0);
  const signEndorsementsForSelection = () => {
    const g2 = gameRef.current;
    const targets = promoSelection();
    if (!targets.length) { toast("先在上方勾選要簽約代言的分店（可多選）。"); return; }
    const totalCost = batchEndorsementCost();
    if (g2.money < totalCost) {
      toast(`資金不足，所選 ${targets.length} 間分店批次簽約／續約全部當地代言人 7 天需要 ${fmt(totalCost)}。`);
      return;
    }
    g2.money -= totalCost;
    const next = { ...g2.endorsements };
    const signed: string[] = [];
    let starCount = 0;
    for (const bid of targets) {
      const branch = BRANCHES.find((b) => b.id === bid);
      if (!branch) continue;
      const existing = [...(next[bid] ?? [])];
      for (const celeb of celebritiesFor(bid)) {
        const idx = existing.findIndex((e) => e.celebrity === celeb.name);
        const untilDay = Math.max(existing[idx]?.untilDay ?? 0, g2.day - 1) + 7;
        const contract: Endorsement = {
          celebrity: celeb.name, product: celeb.product,
          slogan: celeb.slogan, color: celeb.color, untilDay,
        };
        if (idx >= 0) existing[idx] = contract; else existing.push(contract);
        starCount += 1;
      }
      next[bid] = existing;
      signed.push(`${branch.city}店 ${celebritiesFor(bid).map((c) => c.name).join("＋")}`);
    }
    g2.endorsements = next;
    for (const bid of targets) awardBranchGrowth(bid, 1.5);
    g2.satisfaction = Math.min(100, g2.satisfaction + 2);
    addXp(15);
    syncCelebrityScene();
    sceneRef.current?.setFootfall(footfall());
    toast(`批次代言完成：${targets.length} 間分店共 ${starCount} 位當地明星（${fmt(totalCost)}）。`);
    beep(1047, 0.16, "triangle", 0.06);
    saveSoon(); bump();
  };

  // ---- shopping cart: take a cart, pick products, check out ----
  const cartTotal = () => gameRef.current.cart.reduce((a, pid) =>
    a + (INITIAL_PRODUCTS.find((x) => x.id === pid)?.price ?? 0), 0);
  const syncCartScene = useCallback(() => {
    sceneRef.current?.setCart(gameRef.current.hasCart, gameRef.current.cart.length);
  }, []);
  const takeCart = () => {
    const g = gameRef.current;
    g.hasCart = true;
    syncCartScene();
    gameAudio.sfx("cartRoll");
    toast("推起購物推車！走到商品旁按「體驗」，在彈窗把商品放入推車，再推到收銀區結帳。");
    beep(740, 0.1, "sine", 0.045);
    saveSoon(); bump();
  };
  const returnCart = () => {
    const g = gameRef.current;
    if (g.cart.length) { toast("推車裡還有商品，先結帳或把商品放回去再歸還推車。"); return; }
    g.hasCart = false;
    syncCartScene();
    toast("推車歸還定位，謝謝使用！");
    saveSoon(); bump();
  };
  const addToCart = (pid: string) => {
    const g = gameRef.current;
    const prod = INITIAL_PRODUCTS.find((x) => x.id === pid);
    if (!prod) return;
    if (!g.hasCart) { toast("先到入口購物車區取用推車，才能把商品放進推車。"); return; }
    if (g.cart.length >= 8) { toast("推車滿了（最多 8 件），先去收銀區結帳吧。"); return; }
    const inCart = g.cart.filter((x) => x === pid).length;
    if ((g.stock[pid] ?? 0) <= inCart) { toast(`「${prod.name}」庫存不足，無法再放入推車。`); return; }
    g.cart = [...g.cart, pid];
    syncCartScene();
    gameAudio.sfx("scan");
    toast(`「${prod.name}」放入推車（${g.cart.length}/8 件・合計 ${fmt(cartTotal())}）`);
    beep(988, 0.1, "sine", 0.045);
    saveSoon(); bump();
  };
  const checkoutCart = () => {
    const g = gameRef.current;
    if (!g.cart.length) { toast("推車是空的，先去賣場取商品放入推車。"); return; }
    const total = cartTotal();
    if (g.wallet < total) { toast(`錢包不足：推車合計 ${fmt(total)}，錢包只有 ${fmt(g.wallet)}。可在推車面板領取購物金。`); return; }
    g.wallet -= total;
    bookStoreRevenue(total);
    g.totalSales += total;
    todayRef.current.sales += total;
    for (const pid of g.cart) {
      g.stock[pid] = Math.max(0, (g.stock[pid] ?? 0) - 1);
      const prod = INITIAL_PRODUCTS.find((x) => x.id === pid);
      if (prod) g.bag = [...g.bag, prod.name].slice(-200);
    }
    const count = g.cart.length;
    g.cart = [];
    g.quests.counts.cart += 1;
    g.satisfaction = Math.min(100, g.satisfaction + 1);
    addXp(8);
    syncCartScene();
    gameAudio.sfx("register");
    toast(`推車結帳完成：${count} 件商品共 ${fmt(total)}，錢包剩 ${fmt(g.wallet)}。謝謝光臨！`);
    beep(1245, 0.14, "sine", 0.05);
    saveSoon(); bump();
  };

  // ---- mystery shopper: visits, scores, publishes in the media ----
  const startMysteryVisit = useCallback((manual = false) => {
    if (mysteryRef.current) return;
    if (manual && !takeLimit(activeSlotRef.current ?? "guest", "mystery", gameRef.current.day)) {
      toast("今天已經邀請過神秘顧客了，明天再邀請；店裡平常也會有人不定時來評鑑。");
      return;
    }
    mysteryVisitRef.current = manual ? 10 : 28;
    setMystery({ phase: "visiting" });
    sceneRef.current?.spawnMysteryCustomer();
    toast("神秘顧客已進店消費評鑑中…保持賣場整潔、服務到位、庫存充足，評分會發佈在媒體上！");
    beep(587, 0.14, "triangle", 0.05);
  }, [toast, beep]);
  const publishMysteryReport = useCallback(() => {
    const g = gameRef.current;
    const hour = clockRef.current / 60;
    const period: Shift = hour < 15 ? "morning" : "evening";
    const onDuty = g.staff.filter((st) => st.branchId === g.branchId && st.shift === period && !restingRef.current.has(st.id));
    const stockRatio = INITIAL_PRODUCTS.filter((pr) => (g.stock[pr.id] ?? 0) > 0).length / INITIAL_PRODUCTS.length;
    const has = (r: RoleId) => onDuty.some((st) => st.role === r);
    const clamp5 = (v: number) => Math.max(1, Math.min(5, Math.round(v)));
    const cats = [
      { label: "服務態度", stars: clamp5(g.satisfaction / 22 + (has("sales") ? 0.6 : -0.6)),
        comment: has("sales") ? "銷售員主動介紹試用，親切專業" : "找不到銷售員介紹商品" },
      { label: "賣場整潔", stars: clamp5(2.6 + (has("cleaning") ? 1.6 : -0.8) + g.satisfaction / 60),
        comment: has("cleaning") ? "走道寬敞乾淨，陳列整齊" : "地面有垃圾沒人清理" },
      { label: "商品豐富度", stars: clamp5(1.8 + stockRatio * 3.2),
        comment: stockRatio > 0.85 ? "商品種類多、庫存充足，展示間漂亮" : "部分商品缺貨，選擇變少" },
      { label: "餐廳體驗", stars: clamp5(2.4 + (has("chef") ? 1.1 : -0.7) + (has("server") ? 1.1 : -0.7)),
        comment: has("chef") && has("server") ? "排隊櫃檯順暢，肉丸套餐美味" : "餐廳人手不足，排隊較久" },
      { label: "結帳與安全", stars: clamp5(2.6 + (has("cashier") ? 1.0 : -0.8) + (has("security") ? 1.0 : -0.8)),
        comment: has("security") ? "收銀線多、警衛巡邏，逛得安心" : "結帳排隊久，也沒看到警衛" },
    ];
    const score = Math.round((cats.reduce((a, c) => a + c.stars, 0) / cats.length) * 10) / 10;
    const headline = score >= 4.5 ? "媒體盛讚：城市最值得逛的家具賣場！"
      : score >= 3.8 ? "媒體好評：服務與陳列令人印象深刻"
      : score >= 3 ? "媒體報導：表現中規中矩，仍有進步空間"
      : "媒體批評：服務與整潔亟需改善";
    const bonus = Math.round((score - 3) * 2500);
    const buffMult = score >= 4 ? 1.22 : score <= 2.4 ? 0.85 : 1.05;
    const effect = `${bonus >= 0 ? `口碑帶來額外收入 ${fmt(bonus)}` : `負評造成損失 ${fmt(-bonus)}`}，未來 2 天客流量 ${buffMult >= 1 ? "+" : ""}${Math.round((buffMult - 1) * 100)}%。`;
    g.money += bonus;
    g.satisfaction = Math.max(0, Math.min(100, g.satisfaction + (score - 3) * 1.6));
    g.mediaScore = score;
    g.mysteryBuffUntilDay = g.day + 1;
    g.mysteryBuffMult = buffMult;
    if (score >= 4) g.quests.counts.mystery += 1;
    const report: MysteryReport = { day: g.day, score, headline, cats, effect };
    g.mysteryReports = [report, ...g.mysteryReports].slice(0, 5);
    setMystery({ phase: "report", report });
    addXp(score >= 4 ? 24 : 10);
    if (score >= 4) {
      g.pr.reputation = Math.min(100, g.pr.reputation + 3);
      g.pr.investorInterest = Math.min(100, g.pr.investorInterest + 3);
    }
    toast(`神秘顧客評鑑發佈：${score} 星！${headline}`);
    if (score <= 2.4) spawnNegativeNews("神秘顧客低分評鑑", 0);
    beep(score >= 4 ? 988 : 392, 0.18, "triangle", 0.06);
    mysteryTimerRef.current = 150 + Math.random() * 90;
    saveSoon(); bump();
  }, [toast, beep, addXp, saveSoon, bump]);

  // ---- joystick ----
  const joyBaseRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const joyPointer = useRef<number | null>(null);
  const joyMove = (clientX: number, clientY: number) => {
    const base = joyBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    let dx = clientX - (rect.left + rect.width / 2);
    let dy = clientY - (rect.top + rect.height / 2);
    const max = rect.width / 2 - 8;
    const len = Math.hypot(dx, dy);
    if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
    setKnob({ x: dx, y: dy });
    sceneRef.current?.setMove(dx / max, dy / max);
  };
  // 黑金圓形按鈕；hudHidden 只影響畫面，不進存檔
  const [hudHidden, setHudHidden] = useState(false);
  const [running, setRunning] = useState(false);
  const run = (on: boolean) => { setRunning(on); sceneRef.current?.setRun(on); };
  const joyEnd = () => {
    joyPointer.current = null;
    setKnob({ x: 0, y: 0 });
    sceneRef.current?.setMove(0, 0);
  };

  const g = gameRef.current;
  const clockMin = clockRef.current;
  const hh = Math.floor(clockMin / 60);
  const mm = Math.floor(clockMin % 60);
  const periodLabel = hh < 15 ? "早班" : "晚班";
  const onDutyCount = localStaff().filter((s) => shiftOnDuty(s.shift, hh + mm / 60) && !restingRef.current.has(s.id)).length;
  const zone = ZONES.find((z) => z.id === zoneId) ?? ZONES[8]!;
  const xpNeed = g.level * 120;
  // In-game backup offer follows the active slot only; the start screen
  // shows each slot's own backup inside its card.
  const activeSlotData = activeSlot ? saveQuery.data?.[activeSlot] : undefined;
  const backup = activeSlotData?.backup ?? null;
  // Offer the backup when it holds more progress than the current game
  // (e.g. after an accidental reset of this slot).
  const backupWorthRestoring = Boolean(backup) && (
    (backup!.summary.branchCount > g.branches.length) ||
    (backup!.summary.branchCount === g.branches.length && backup!.summary.day > g.day)
  );
  const restoreBackup = async (slot: SaveSlot) => {
    const slotBackup = saveQuery.data?.[slot]?.backup;
    if (!slotBackup) return;
    try {
      await api.restoreBackup({ slot, backupId: slotBackup.id });
      // Reload so the restored save goes through the normal load path
      // (staffing fill, scene theme, clock) exactly like a fresh open.
      window.location.reload();
    } catch {
      const message = `恢復 ${SLOT_LABEL[slot]} 的備份失敗，請稍後再試一次。`;
      toast(message);
      setStartError(message);
      setConfirmRestore(null);
    }
  };

  const questProgress = (q: QuestDef): number => {
    const counts = g.quests.counts;
    switch (q.id) {
      case "customers": return todayRef.current.customers;
      case "sales": return todayRef.current.sales;
      case "roletasks": return Math.max(0, g.tasksDone - g.quests.baseTasks);
      case "experience": return counts.experience;
      case "rating": return counts.rating;
      case "dialogue": return counts.dialogue;
      case "meal": return counts.meal;
      case "incident": return counts.incident;
      case "delivery": return counts.delivery;
      case "interview": return counts.interview;
      case "cart": return counts.cart;
      case "mystery": return counts.mystery;
      default: return 0;
    }
  };
  const claimQuest = (q: QuestDef) => {
    if (g.quests.claimed.includes(q.id) || questProgress(q) < q.target) return;
    g.quests.claimed = [...g.quests.claimed, q.id];
    g.money += q.reward;
    addXp(q.xp);
    toast(`每日任務完成：「${q.title}」獎勵 ${fmt(q.reward)}・經驗 +${q.xp}！`);
    beep(988, 0.16, "triangle", 0.06);
    saveSoon(); bump();
  };

  panelRef.current = panel;
  heldRef.current = paused || panel !== null || showHelp || incident !== null || bottleneckOpen || confirmAction !== null
    || mystery?.phase === "report" || rescue !== null || closedDay || saveConflict !== null || staffChoice !== null;
  workstationRef.current = workstation;
  zoneIdRef.current = zoneId;
  const openNotices = () => { navigatePanel("notices"); setNoticeUnread(0); };
  const switchMode = () => {
    const next = mode === "manager" ? "customer" : "manager";
    setMode(next);
    setExperience(null);
    sceneRef.current?.setPlayerMode(next);
    toast(next === "customer"
      ? `你現在是客人！錢包 ${fmt(g.wallet)}，可以試用、評分、買東西、去餐廳吃飯…也可以搗亂看看。`
      : "回到店長模式，繼續經營賣場！");
    bump();
  };

  // 新手分章節開放功能：只決定選單能不能點，不改任何資料；已有進度的
  // 存檔（第 8 天起、3 間店以上，或用過進階功能）全部開放。
  const lockOf = (p: Panel): string | null => p === null ? null : panelLock(p, {
    day: g.day, level: g.level, branchCount: g.branches.length,
    usedAdvanced: g.company.stage !== "private" || Object.keys(g.hqLastActionDay).length > 0
      || Object.values(g.benefits).some((v) => v > 0) || Object.keys(g.endorsements).length > 0
      || Object.values(g.branchPromos).some((c) => c.tvUntilDay + c.internetUntilDay + c.billboardUntilDay > 0),
  });
  const menuRow = (p: Panel, label: string, desc: string, Icon: typeof MapIcon) => {
    const lock = lockOf(p);
    return (
      <button key={label} type="button" aria-label={lock ? `${label}（${lock}）` : label} disabled={lock !== null}
        onClick={() => navigatePanel(p)}
        className="flex w-full items-center gap-3 rounded-2xl bg-white px-4 py-3 text-left shadow-sm active:bg-[#e8f2fb] disabled:bg-slate-200 disabled:shadow-none">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white ${lock ? "bg-slate-400" : "bg-[#17171c]"}`}><Icon size={20} /></span>
        <span className="min-w-0">
          <span className="block text-sm font-black text-[#17171c]">{label}</span>
          <span className="block text-xs leading-snug text-slate-500">{lock ?? desc}</span>
        </span>
      </button>
    );
  };


  return (
    <div className="fixed inset-0 overflow-hidden bg-[#fff1f5] font-sans select-none" style={{ fontFamily: '"Noto Sans TC", system-ui, sans-serif' }}>
      <div className="absolute inset-0">
        <canvas ref={canvasRef} className="block h-full w-full touch-none" aria-label="G-Dragon FURNITURE 3D 商場（第一人稱視角，拖動畫面轉頭）" />
      </div>
      {started && travelCity && (
        <div className="absolute inset-0 z-[55] flex flex-col items-center justify-center gap-4 bg-[#100f12] text-[#f4e3bf]" role="status">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#c9a05a]/30 border-t-[#d9b26a]" aria-hidden="true" />
          <p className="text-lg font-black">前往{travelCity}店</p>
        </div>
      )}
      {sceneError && (
        <div className="absolute inset-0 z-[60] flex items-center justify-center bg-black/55 px-4" role="alert">
          <div className="w-full max-w-md rounded-3xl bg-white p-5 text-center shadow-2xl">
            <h2 className="text-lg font-black text-[#17171c]">3D 畫面暫時中斷</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{sceneError}</p>
            <button type="button" aria-label="重新載入遊戲恢復 3D 畫面"
              onClick={() => window.location.reload()}
              className="mt-4 w-full rounded-2xl bg-[#17171c] py-3 font-black text-white">
              重新載入遊戲
            </button>
          </div>
        </div>
      )}
      {started && !panel && !workstation && !hudHidden && (
        <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2" aria-hidden="true">
          <div className="h-2 w-2 rounded-full bg-white/85 ring-2 ring-black/25" />
        </div>
      )}

      {/* Slim top strip: only realtime info stays resident (money,
          day/time, satisfaction); everything else lives in the menu. */}
      {/* 隱藏介面後只留眼睛按鈕，再按一次恢復 */}
      {started && !panel && !workstation && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[24] pt-safe">
          <div className="mx-3 mt-[62px] flex justify-between">
            {hudHidden ? <span /> : (
              <button type="button" aria-label={`背包：打開購物推車（${g.cart.length} 件）`} onClick={() => navigatePanel("cart")} className={`pointer-events-auto relative h-11 w-11 ${HUD_ROUND}`}>
                <Backpack size={20} />
                {g.cart.length > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#d9b26a] px-0.5 text-[9px] font-black text-[#100f12]">{g.cart.length}</span>}
              </button>
            )}
            <button type="button" aria-label={hudHidden ? "顯示介面" : "隱藏介面"} aria-pressed={hudHidden} onClick={() => { setHudHidden(!hudHidden); joyEnd(); run(false); }} className={`pointer-events-auto h-11 w-11 ${HUD_ROUND} ${hudHidden ? "opacity-60" : ""}`}>
              {hudHidden ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>
        </div>
      )}
      {started && (panel || workstation || !hudHidden) && (
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[25] pt-safe">
        <div className="mx-2 mt-2 flex items-center gap-2 rounded-full border border-[#c9a05a]/70 bg-[#100f12]/90 py-1.5 pl-3.5 pr-1.5 max-[349px]:gap-1.5 max-[349px]:pl-3 text-white shadow-xl backdrop-blur">
          <div className="min-w-0 shrink overflow-hidden leading-tight">
            <div className="flex items-center gap-1 whitespace-nowrap text-[13px] font-black text-[#f5c542]"
              aria-label={`資金 ${fmt(mode === "customer" ? g.wallet : g.money)}`}>
              <Coins size={14} className="shrink-0 max-[379px]:hidden" />{shortMoney(mode === "customer" ? g.wallet : g.money)}
            </div>
            <div className="whitespace-nowrap text-[9px] opacity-80">
              {mode === "customer" ? `購物袋 ${g.bag.length} 件・推車 ${g.cart.length} 件` : <>店內 {sceneRef.current?.getCrowd().inStore ?? 0} 人<span className="max-[379px]:hidden">・{shortMoney(todayRef.current.sales)}</span></>}
            </div>
          </div>
          <div className="min-w-[44px] shrink-0 flex-1 text-center leading-tight">
            <div className="whitespace-nowrap text-[11px] font-black tracking-tight"><span className="max-[379px]:hidden">營運</span>第{g.day}天</div>
            <div className="whitespace-nowrap text-[9px] opacity-80"><span className="max-[379px]:hidden">第{Math.floor((g.day - 1) / 7) + 1}週・</span>{String(hh).padStart(2, "0")}:{String(mm).padStart(2, "0")}</div>
          </div>
          <div className="flex shrink-0 items-center gap-1 whitespace-nowrap text-[12px] font-black" aria-label={`滿意度 ${Math.round(g.satisfaction)}%`}>
            <Heart size={14} className="text-[#ff8fab] max-[349px]:hidden" />{Math.round(g.satisfaction)}%
          </div>
          {started && (
            <div className="pointer-events-auto flex shrink-0 gap-1">
              <button type="button" aria-label={noticeUnread > 0 ? `查看通知歷史（${noticeUnread} 則未讀）` : "查看通知歷史"}
                onClick={openNotices}
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#c9a05a]/80 bg-white/5 text-[#f4e3bf]">
                <Bell size={17} />
                {noticeUnread > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#e11d48] px-0.5 text-[9px] font-black text-white">
                    {noticeUnread > 9 ? "9+" : noticeUnread}
                  </span>
                )}
              </button>
              <button type="button" aria-label={paused ? "繼續遊戲" : "暫停遊戲"} onClick={togglePause}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#c9a05a]/80 bg-white/5 text-[#f4e3bf]">
                {paused ? <Play size={17} /> : <Pause size={17} />}
              </button>
              <button type="button" aria-label="開啟選單" onClick={() => { setPanelHistory([]); setPanel("menu"); }}
                className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#d9b26a] bg-[#d9b26a] text-[#100f12]">
                <Menu size={18} />
              </button>
            </div>
          )}
        </div>
        {guestMode && activeSlot && (
          <div className="mx-2 mt-1.5 rounded-full bg-[#fef3c7]/95 px-3.5 py-1.5 text-center text-[11px] font-black text-[#92400e] shadow">
            {unknownGuestMode
              ? `訪客暫時遊玩 ${SLOT_LABEL[activeSlot]} 的存檔・不會存檔・不能重置或恢復`
              : `暫時測試遊玩 ${SLOT_LABEL[activeSlot]} 的存檔・不自動存檔・手動存檔會先詢問`}
          </div>
        )}
        {/* Conditional alert line: only while an incident/meal is active. */}
        {started && (() => {
          const now = Date.now();
          const eff = effectsRef.current;
          const alerts: string[] = [];
          if (eff.powerUntil > now) alerts.push(`停電中・剩 ${Math.ceil((eff.powerUntil - now) / 1000)} 秒`);
          if (eff.waterUntil > now) alerts.push(`停水中・剩 ${Math.ceil((eff.waterUntil - now) / 1000)} 秒`);
          if (eff.typhoonUntil > now) alerts.push(`颱風影響中・客流下降・剩 ${Math.ceil((eff.typhoonUntil - now) / 1000)} 秒`);
          if (meal && meal.stage !== "ready") alerts.push(meal.channel === "drive"
            ? meal.stage === "queue" ? `得來速排隊中・前面 ${meal.queuePos - 1} 台車` : meal.stage === "order" ? "得來速點餐機付款中…" : `廚房製作外帶「${meal.name}」中…`
            : meal.stage === "queue" ? `餐廳排隊中・前面 ${meal.queuePos - 1} 位` : meal.stage === "order" ? "櫃檯點餐付款中…" : `廚房製作「${meal.name}」中…`);
          if (!alerts.length) return null;
          return (
            <div className="mx-2 mt-1.5 flex justify-center">
              <span className="rounded-full bg-[#7c2d12]/92 px-3 py-1 text-[11px] font-black text-white shadow">{alerts.join("・")}</span>
            </div>
          );
        })()}
        {/* 目前瓶頸：一行說明最限制收入的一項，點開看解法。 */}
        {started && mode === "manager" && !panel && !workstation && (() => {
          const b = footfallBreakdown().bottleneck, crowd = sceneRef.current?.getCrowd();
          return (
            <div className="mx-2 mt-1.5 flex justify-center">
              <button type="button" aria-label={`目前瓶頸：${b.label}，點開看解法`} onClick={() => setBottleneckOpen(true)}
                className={`pointer-events-auto min-h-9 rounded-full px-3.5 py-1.5 text-xs font-black shadow ${b.id === "traffic" ? "border border-[#c9a05a]/70 bg-[#100f12]/85 text-[#f4e3bf]" : "bg-[#d9b26a] text-[#100f12]"}`}>
                {crowd && crowd.waitingSales > 0 && b.id === "staff" ? `${crowd.waitingSales} 位客人等銷售員・今天流失 ${todayRef.current.lostBy.sales} 位`
                  : crowd && crowd.queueing > 2 && b.id === "checkout" ? `${crowd.queueing} 位客人等結帳・今天流失 ${todayRef.current.lostBy.checkout} 位`
                    : `瓶頸：${b.label}${b.loss > 0 ? `・少賺約 ${Math.round(b.loss * 100)}%` : ""}`} ›
              </button>
            </div>
          );
        })()}
        {/* Notifications: merged under the top strip, auto-dismiss;
            tap one (or the bell) to see the full history. */}
        <div className="mx-2 mt-1.5 flex flex-col items-stretch gap-1.5" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} role="status" className="pointer-events-auto flex items-center gap-2 rounded-2xl bg-black/78 py-2 pl-3.5 pr-2 text-left text-[13px] font-medium leading-snug text-white shadow-lg backdrop-blur">
              <button type="button" aria-label="點選查看通知詳細內容" onClick={openNotices} className="min-w-0 flex-1 text-left">
                <span className="line-clamp-3">{t.text}</span>
                {t.text.length > 72 && <span className="mt-0.5 block text-[11px] font-black text-[#f5c542]">點選看詳細 ▼</span>}
              </button>
              <button type="button" aria-label="關閉通知"
                onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20 text-white">
                <X size={13} />
              </button>
            </div>
          ))}
        </div>
      </div>

      )}

      {/* Joystick */}
      {started && !panel && !workstation && !hudHidden && (
        <div className="absolute bottom-safe-offset-5 left-4">
          <div
            ref={joyBaseRef}
            role="application"
            aria-label="虛擬搖桿：拖動移動角色"
            className="relative h-28 w-28 touch-none rounded-full border-2 border-[#c9a05a]/75 bg-[#100f12]/45"
            onPointerDown={(e) => { joyPointer.current = e.pointerId; (e.target as HTMLElement).setPointerCapture(e.pointerId); joyMove(e.clientX, e.clientY); }}
            onPointerMove={(e) => { if (joyPointer.current === e.pointerId) joyMove(e.clientX, e.clientY); }}
            onPointerUp={joyEnd}
            onPointerCancel={joyEnd}
          >
            <div className="absolute left-1/2 top-1/2 flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#d9b26a] bg-[#f4e3bf]/30 text-[10px] font-black text-white shadow-xl"
              style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}>
              移動
            </div>
          </div>
        </div>
      )}

      {/* Action buttons: one big primary (體驗) + small secondary
          buttons, reference-style; everything else is in the menu. */}
      {started && !panel && !workstation && !hudHidden && (
        <div className="absolute bottom-safe-offset-5 right-4 flex flex-col items-end gap-2">
          {near && <div className="max-w-[170px] rounded-xl bg-black/65 px-2.5 py-1 text-center text-[11px] font-medium text-white">{near.name}</div>}
          <div className="flex gap-1.5">
            <button type="button" aria-label="向左轉頭" onClick={() => sceneRef.current?.rotateCamera(0.5)}
              className={`h-10 w-10 ${HUD_ROUND}`}>
              <RotateCcw size={17} />
            </button>
            <button type="button" aria-label="向右轉頭" onClick={() => sceneRef.current?.rotateCamera(-0.5)}
              className={`h-10 w-10 ${HUD_ROUND}`}>
              <RotateCw size={17} />
            </button>
            <button type="button" aria-label="抬頭看" onClick={() => sceneRef.current?.pitchCamera(0.32)}
              className={`h-10 w-10 ${HUD_ROUND}`}>
              <ChevronUp size={19} />
            </button>
            <button type="button" aria-label="低頭看" onClick={() => sceneRef.current?.pitchCamera(-0.32)}
              className={`h-10 w-10 ${HUD_ROUND}`}>
              <ChevronDown size={19} />
            </button>
          </div>
          <div className="flex items-end gap-2">
            <div className="flex flex-col items-end gap-2">
              {customerNear && !dialogue && (
                <button type="button" aria-label="與附近客人對話"
                  onClick={() => {
                    // 對話文字顯示中文，發音維持當地語言朗讀
                    const profile = audioProfileOf(g.branchId);
                    if (profile.lang === "zh-TW") {
                      const lines = [
                        "這張沙發坐起來好舒服，你們有其他顏色嗎？",
                        "請問廁所在哪裡？我逛到有點累了。",
                        "餐廳的肉丸套餐好吃嗎？我想先吃飯再逛。",
                        "兒童房的上下舖安全嗎？我想買給小孩。",
                        "這裡的動線很清楚，沿著藍色箭頭走就逛完了！",
                        "衣櫃的收納空間好大，有到府組裝服務嗎？",
                      ];
                      const line = lines[Math.floor(Math.random() * lines.length)]!;
                      setDialogue({ line });
                      gameAudio.speakLine(g.branchId, line, "customer", true);
                    } else {
                      const zh = ["這張沙發好舒服！", "請問肉丸套餐在哪裡？", "這個衣櫃收納好大", "可以送貨到府嗎？"];
                      const idx = Math.floor(Math.random() * profile.customerLines.length);
                      setDialogue({ line: zh[idx]! });
                      gameAudio.speakLine(g.branchId, profile.customerLines[idx]!, "customer", true);
                    }
                  }}
                  className={`h-12 w-12 flex-col text-[9px] font-black ${HUD_ROUND}`}>
                  <Users size={16} />對話
                </button>
              )}
              {mode === "customer" && (
                <button type="button" aria-label="亂丟垃圾（搗亂）"
                  onClick={() => {
                    sceneRef.current?.addTrash();
                    g.satisfaction = Math.max(0, g.satisfaction - 2);
                    toast("你把垃圾丟在地上了…打掃人員正趕來清理，滿意度 -2。");
                    beep(220, 0.15, "sawtooth", 0.04);
                    saveSoon(); bump();
                  }}
                  className="flex h-11 w-11 flex-col items-center justify-center rounded-full bg-[#b91c1c]/95 text-[9px] font-black text-white shadow-lg">
                  <Trash2 size={16} />搗亂
                </button>
              )}
              <button type="button" aria-label="按住跑步" aria-pressed={running}
                onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); run(true); }}
                onPointerUp={() => run(false)} onPointerCancel={() => run(false)} onLostPointerCapture={() => run(false)} onContextMenu={(e) => e.preventDefault()}
                className={`h-16 w-16 touch-none flex-col text-[10px] font-black ${HUD_ROUND} ${running ? "!bg-[#d9b26a] !text-[#100f12]" : ""}`}>
                <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="15.6" cy="4" r="1.7" fill="currentColor" /><path d="M13.4 8.2 10.6 13l3.8 2.6L12.8 21M10.6 13l-1.8 3.6H4.6M13.4 8.2 9.2 8 6.8 11M13.4 8.2l2.6 3h3.6" /></svg>
                跑步
              </button>
            </div>
            <button
              type="button"
              aria-label={near ? `${near.verb}：${near.name}` : "體驗按鈕（靠近商品時可用）"}
              disabled={!near}
              onClick={doInteract}
              className={`flex h-[88px] w-[88px] flex-col items-center justify-center rounded-full text-center shadow-2xl transition ${
                near ? "border-2 border-[#d9b26a] bg-[#100f12]/92 text-[#f4e3bf] ring-4 ring-[#d9b26a]/45" : "border-2 border-[#c9a05a]/45 bg-[#100f12]/45 text-[#f4e3bf]/70"
              }`}
            >
              <Hand size={28} />
              <span className="px-1 text-[13px] font-black leading-tight">{near ? near.verb : "體驗"}</span>
            </button>
          </div>
        </div>
      )}

      {/* First-person workstation experience: counter, both hands with the
          real tool, order card, joystick + big action button. */}
      {started && workstation && (
        <PanelErrorBoundary panelKey={`ws-${workstation.role}`} onClose={exitWorkstation}>
        <WorkstationExperience
          role={workstation.role}
          taskTitle={workstation.taskTitle}
          branchCity={BRANCHES.find((b) => b.id === g.branchId)?.city ?? ""}
          wallet={g.wallet}
          products={INITIAL_PRODUCTS}
          onAction={(ok) => {
            sceneRef.current?.pulseHands();
            gameAudio.workstationSfx(workstation.role, ok);
          }}
          onComplete={completeWorkstation}
          onExit={exitWorkstation}
          onBackToRoles={backToRolesFromWorkstation}
          onLook={(dx) => sceneRef.current?.rotateCamera(dx)}
        />
        </PanelErrorBoundary>
      )}

      {/* Panels */}
      {panel && started && (
        <div className="absolute inset-x-0 bottom-0 top-[calc(env(safe-area-inset-top,0px)+4.25rem)] z-20 flex justify-end">
          <button type="button" aria-label="關閉面板背景" className="absolute inset-0 bg-black/25" onClick={closePanel} />
          <section aria-label="遊戲面板" className="relative flex w-full max-w-md flex-col rounded-t-3xl bg-[#f7f7f2] shadow-2xl sm:m-3 sm:rounded-3xl">
            <header className="flex items-center gap-2 border-b border-slate-200 px-4 py-3.5">
              {(panel !== "menu" || panelHistory.length > 0) && (
                <button type="button" aria-label="回到上一頁" onClick={backPanel}
                  className="flex min-h-10 shrink-0 items-center gap-1 rounded-full bg-[#17171c] px-3 text-sm font-black text-white">
                  ←回到上一頁
                </button>
              )}
              <h2 className="min-w-0 flex-1 text-base font-black leading-tight text-[#17171c]">
                {panel === "menu" && "選單"}
                {panel === "notices" && "通知歷史"}
                {panel === "overview" && "經營總覽"}
                {panel === "dashboard" && "營運儀表板"}
                {panel === "products" && "商品與庫存"}
                {panel === "staff" && "員工輪班"}
                {panel === "hr" && "員工集中管理"}
                {panel === "company" && "公司上市上櫃"}
                {panel === "roles" && "體驗職位與客人"}
                {panel === "upgrades" && "升級"}
                {panel === "branches" && "分店管理"}
                {panel === "hq" && "總部企業管理"}
                {panel === "promo" && "宣傳管理"}
                {panel === "delivery" && "送貨到付"}
                {panel === "cart" && `購物推車（${g.cart.length}/8 件）`}
              </h2>
              <button type="button" aria-label="關閉面板" onClick={closePanel}
                className="flex h-10 items-center gap-1 rounded-full bg-slate-200 px-3 text-sm font-black text-slate-700">
                <X size={17} />關閉
              </button>
            </header>
            <div ref={panelScrollRef} className="min-h-0 flex-1 overflow-y-auto px-5 py-4 pb-safe">
              <PanelErrorBoundary panelKey={panel} onClose={closePanel}>
              {panel === "menu" && (() => {
                const cur = BRANCHES.find((b) => b.id === g.branchId) ?? BRANCHES[0]!;
                const promoOn = [promoActive("tv") && "電視", promoActive("internet") && "網路", promoActive("billboard") && "廣告牌"].filter(Boolean);
                return (
                  <div className="flex flex-col gap-2">
                    <div className="rounded-2xl bg-[#17171c] px-4 py-3 text-white">
                      <div className="text-sm font-black">{cur.city}店・{cur.style.split("・")[0]}・Lv.{g.level}（經驗 {g.xp}/{xpNeed}）</div>
                      <div className="mt-1 text-xs leading-relaxed opacity-90">
                        {zone.name}・{cur.city} {WEATHER_LABEL[weather]} {displayTemp(cur, clockMin / 60, weather)}°C・{periodLabel}<br />
                        店內 {sceneRef.current?.getCrowd().inStore ?? 0} 人・今日進店 {todayRef.current.customers} 人・營業額 {fmt(todayRef.current.sales)}・滿意度 {Math.round(g.satisfaction)}%
                        {g.mediaScore > 0 && <>・媒體 {g.mediaScore} 星</>}
                        {promoOn.length > 0 && <>・宣傳：{promoOn.join("＋")}</>}
                        {task && <><br />任務：{task.title}（{fmt(task.reward)}）</>}
                        {mode === "customer" && <><br />客人模式・錢包 {fmt(g.wallet)}・購物袋 {g.bag.length} 件</>}
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/25" aria-label={`經驗值 ${g.xp}/${xpNeed}`}>
                        <div className="h-full bg-[#f5c542]" style={{ width: `${Math.min(100, (g.xp / xpNeed) * 100)}%` }} />
                      </div>
                    </div>
                    {menuRow("overview", "經營總覽", "賣場地圖・每日任務・存檔", MapIcon)}
                    {menuRow("dashboard", "營運儀表板", "點選分店看營收利潤・人事增減", BarChart3)}
                    {menuRow("products", "商品與庫存", "一鍵補貨・查看庫存", ShoppingBag)}
                    {menuRow("staff", "員工輪班", `全公司 ${g.staff.length} 人・本店值班中 ${onDutyCount} 人`, Users)}
                    {menuRow("hr", "員工集中管理", `缺員補齊・績效獎懲・面談 ${g.requests.filter((r) => r.status === "pending").length} 件`, GraduationCap)}
                    {menuRow("roles", "體驗職位與客人", "第一人稱工作站挑戰", Briefcase)}
                    {menuRow("delivery", "網上購物・送貨到付", (() => { const n = g.deliveryOrders.filter((o) => o.branchId === g.branchId && o.status === "pending").length; return `待出車 ${n} 張${n >= DELIVERY_BATCH_MIN ? "・可一鍵集中運輸一台車" : `・滿 ${DELIVERY_BATCH_MIN} 張集中運輸`}・司機值班 ${roleOnDuty("driver").length} 人`; })(), Truck)}
                    {menuRow("company", "公司上市上櫃", `${g.company.stage === "listed" ? "已上市" : g.company.stage === "otc" ? "已上櫃" : "未上市"}・股價 ${fmt(g.company.sharePrice)}・聲譽 ${Math.round(g.pr.reputation)}・投資人熱度 ${Math.round(g.pr.investorInterest)}${g.pr.pendingNegative.length ? `・負面消息 ${g.pr.pendingNegative.length} 則待處理` : ""}`, LineChart)}
                    {menuRow("upgrades", "升級", "擴大經營・提升客流", Sparkles)}
                    {menuRow("branches", "分店", `已開 ${g.branches.length} 間・點開看詳細`, Building2)}
                    {menuRow("hq", "總部企業管理", `八部門 ${g.staff.filter((x) => x.branchId === "taipei-hq").length} 人・公關新聞部聲譽 ${Math.round(g.pr.reputation)}${g.pr.pendingNegative.length ? `・負面消息 ${g.pr.pendingNegative.length} 則待處理` : ""}・點開看詳細`, Building2)}
                    {menuRow("promo", "宣傳管理", "多選分店・媒體宣傳・依城市選代言人", Megaphone)}
                    {menuRow("cart", "購物推車", `${g.cart.length}/8 件・合計 ${fmt(cartTotal())}`, ShoppingCart)}
                    <button type="button" aria-label="查看通知歷史" onClick={openNotices}
                      className="flex w-full items-center gap-3 rounded-2xl bg-white px-4 py-3 text-left shadow-sm active:bg-[#e8f2fb]">
                      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#17171c] text-white">
                        <Bell size={20} />
                        {noticeUnread > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#e11d48] px-0.5 text-[9px] font-black text-white">{noticeUnread > 9 ? "9+" : noticeUnread}</span>}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-black text-[#17171c]">通知歷史</span>
                        <span className="block text-xs leading-snug text-slate-500">共 {noticeHistory.length} 則・點開查看</span>
                      </span>
                    </button>
                    <button type="button" aria-label={mode === "manager" ? "切換成客人模式進賣場買東西" : "切換回店長模式"}
                      onClick={() => { closePanel(); switchMode(); }}
                      className="flex w-full items-center gap-3 rounded-2xl bg-white px-4 py-3 text-left shadow-sm active:bg-[#e8f2fb]">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#b45309] text-white"><Users size={20} /></span>
                      <span className="min-w-0">
                        <span className="block text-sm font-black text-[#17171c]">{mode === "customer" ? "切換回店長模式" : "切換成客人模式"}</span>
                        <span className="block text-xs leading-snug text-slate-500">{mode === "customer" ? "繼續經營賣場" : "進賣場買東西・去餐廳吃飯"}</span>
                      </span>
                    </button>
                    <div className="rounded-2xl bg-white px-4 py-3 shadow-sm">
                      <div className="flex items-center gap-2 text-sm font-black text-[#17171c]">
                        <Music size={17} />聲音設定
                        <span className="min-w-0 text-[11px] font-bold leading-snug text-slate-500">
                          {cur.city}店・{audioProfileOf(cur.id).genre}・{audioProfileOf(cur.id).languageName}
                        </span>
                      </div>
                      <div className="mt-2.5 grid grid-cols-3 gap-2">
                        {([
                          { key: "music" as const, label: "背景音樂", Icon: Music },
                          { key: "sfx" as const, label: "動作音效", Icon: Volume2 },
                          { key: "voice" as const, label: "說話語音", Icon: Mic },
                        ]).map(({ key, label, Icon }) => (
                          <button key={key} type="button" aria-label={`${label}${audioSettings[key] ? "已開啟，點按關閉" : "已關閉，點按開啟"}`}
                            aria-pressed={audioSettings[key]}
                            onClick={() => updateAudio({ [key]: !audioSettings[key] })}
                            className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-[13px] font-black ${
                              audioSettings[key] ? "bg-[#17171c] text-[#f5c542]" : "bg-slate-200 text-slate-500"}`}>
                            <Icon size={15} />{label}{audioSettings[key] ? "開" : "關"}
                          </button>
                        ))}
                      </div>
                      <label className="mt-3 flex items-center gap-2 text-xs font-black text-slate-600">
                        音量
                        <input type="range" min={0} max={100} step={5}
                          aria-label="遊戲音量"
                          value={Math.round(audioSettings.volume * 100)}
                          onChange={(e) => updateAudio({ volume: Number(e.target.value) / 100 })}
                          className="min-w-0 flex-1 accent-[#d14d8b]" />
                        <span className="w-9 text-right tabular-nums">{Math.round(audioSettings.volume * 100)}%</span>
                      </label>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                        每間分店播放當地流行音樂風格的原創旋律；客人與員工頭上說話泡泡一律中文顯示，發音維持當地語言（依裝置語音庫）。
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" aria-label="玩法說明" onClick={() => { closePanel(); setShowHelp(true); }}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-white px-4 py-3 text-sm font-black text-[#17171c] shadow-sm">
                        <HelpCircle size={18} />玩法說明
                      </button>
                      <button type="button" aria-label={muted ? "開啟音效" : "靜音"} onClick={() => {
                        const next = !muted;
                        setMuted(next);
                        if (!next) {
                          gameAudio.unlock();
                          if (startedRef.current) gameAudio.playBranchMusic(gameRef.current.branchId);
                        }
                      }}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-white px-4 py-3 text-sm font-black text-[#17171c] shadow-sm">
                        {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}{muted ? "開啟音效" : "靜音"}
                      </button>
                    </div>
                    <p className="px-1 pt-1 text-center text-[11px] text-slate-400">第一人稱視角・拖動畫面轉頭・左下搖桿走動</p>
                  </div>
                );
              })()}
              {panel === "notices" && (() => {
                const localStaff = g.staff.filter((st) =>
                  st.branchId === g.branchId ||
                  (g.branchId === "taipei" && (st.branchId === "taipei-factory" || st.branchId === "taipei-hq")));
                const diligentList = localStaff
                  .filter((st) => staffPerformance(st) >= 90)
                  .sort((a, b) => staffPerformance(b) - staffPerformance(a)).slice(0, 5);
                const slackList = localStaff
                  .filter((st) => staffPerformance(st) <= 70 && st.energy >= 35 && st.shift !== "off")
                  .sort((a, b) => staffPerformance(a) - staffPerformance(b)).slice(0, 5);
                const openStaff = (id: number) => {
                  setSelectedStaffId(id);
                  setHrFocusNonce((n) => n + 1);
                  navigatePanel("hr");
                };
                const staffRow = (st: Staff, kind: "slack" | "diligent") => (
                  <button key={`${kind}-${st.id}`} type="button"
                    aria-label={`點選${kind === "diligent" ? "認真" : "偷懶"}員工 ${st.name} 的人事資訊直接${kind === "diligent" ? "獎勵" : "懲戒"}，績效 ${staffPerformance(st)}`}
                    onClick={() => openStaff(st.id)}
                    className="flex w-full items-center gap-2.5 rounded-2xl bg-white px-3.5 py-2.5 text-left shadow-sm">
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-black ${
                      kind === "diligent" ? "bg-[#dcfce7] text-[#166534]" : "bg-[#fee2e2] text-[#991b1b]"}`}>
                      {kind === "diligent" ? "認真" : "偷懶"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-black text-slate-800">{st.name}</span>
                      <span className="block text-xs font-bold text-slate-500">
                        {st.dept ? `總部・${st.dept}` : ROLES.find((r) => r.id === st.role)?.name ?? st.role}
                        ・績效 {staffPerformance(st)}・體力 {Math.round(st.energy)}
                      </span>
                    </span>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-black text-white ${
                      kind === "diligent" ? "bg-[#0a7a5c]" : "bg-[#b91c1c]"}`}>
                      {kind === "diligent" ? "獎勵" : "懲戒"}
                    </span>
                  </button>
                );
                return (
                <div className="flex flex-col gap-2">
                  <section aria-label="認真與偷懶員工名單" className="flex flex-col gap-1.5">
                    <h3 className="font-black text-[#17171c]">員工行為巡查（點選員工直接獎懲）</h3>
                    {diligentList.length === 0 && slackList.length === 0 ? (
                      <p className="rounded-2xl bg-white px-4 py-3 text-sm font-bold text-slate-500 shadow-sm">
                        目前本店沒有績效 90 分以上的認真員工，也沒有績效 70 分以下的偷懶員工。
                      </p>
                    ) : (
                      <>
                        {diligentList.map((st) => staffRow(st, "diligent"))}
                        {slackList.map((st) => staffRow(st, "slack"))}
                      </>
                    )}
                  </section>
                  <h3 className="mt-1 font-black text-[#17171c]">通知歷史</h3>
                  {noticeHistory.length === 0 ? (
                    <p className="rounded-2xl bg-white px-4 py-6 text-center text-sm text-slate-500 shadow-sm">還沒有通知。遊戲裡的重要訊息會出現在這裡，偷懶或認真員工的通知可點選直接獎懲。</p>
                  ) : (
                    <>
                      {noticeHistory.map((n) => n.staffId ? (
                        <button key={n.id} type="button"
                          aria-label={`點選${n.kind === "diligent" ? "認真" : "偷懶"}員工 ${n.staffName ?? ""} 的人事資訊直接獎懲`}
                          onClick={() => openStaff(n.staffId!)}
                          className="flex w-full items-start gap-3 rounded-2xl bg-white px-4 py-3 text-left shadow-sm ring-1 ring-[#f7a8c4]">
                          <span className="mt-0.5 shrink-0 rounded-full bg-[#e8f2fb] px-2 py-0.5 text-[11px] font-black text-[#17171c]">{n.at}</span>
                          <span className="min-w-0 flex-1 text-sm leading-snug text-slate-700"><span className="line-clamp-3">{n.text}</span>{n.text.length > 72 && <span className="mt-0.5 block text-[11px] font-black text-[#b45309]">點選看詳細 ▼</span>}</span>
                          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-black text-white ${
                            n.kind === "diligent" ? "bg-[#0a7a5c]" : "bg-[#b91c1c]"}`}>
                            {n.kind === "diligent" ? "點選獎勵" : "點選懲戒"}
                          </span>
                        </button>
                      ) : (
                        <div key={n.id} className="flex items-start gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm">
                          <span className="mt-0.5 shrink-0 rounded-full bg-[#e8f2fb] px-2 py-0.5 text-[11px] font-black text-[#17171c]">{n.at}</span>
                          <span className="min-w-0 flex-1"><ExpandableText text={n.text} label="通知" className="text-sm leading-snug text-slate-700" /></span>
                        </div>
                      ))}
                      <button type="button" aria-label="清除全部通知歷史"
                        onClick={() => { setNoticeHistory([]); setNoticeUnread(0); }}
                        className="mt-1 flex items-center justify-center gap-1.5 rounded-2xl bg-slate-200 px-4 py-3 text-sm font-black text-slate-600">
                        <Trash2 size={16} />清除全部通知
                      </button>
                    </>
                  )}
                </div>
                );
              })()}
              {panel === "overview" && (
                <OverviewPanel
                  g={g} footfall={footfall()} today={todayRef.current} savedAt={savedAt}
                  confirmReset={confirmReset} setConfirmReset={setConfirmReset}
                  onTeleport={(z) => {
                    if ((z === "origin" || z === "factory" || z === "hq") && g.branchId !== "taipei") {
                      toast("總部辦公大樓、展示館與獨立製造廠只在台北創始店旁，請先前往台北店再參觀。");
                      return;
                    }
                    const zn = ZONES.find((x) => x.id === z)!;
                    if (z === "hq") sceneRef.current?.teleportFacing(-126, 55.5, Math.PI, -0.08);
                    else if (z === "factory") sceneRef.current?.teleportFacing(0, -195, Math.PI, -0.08);
                    else sceneRef.current?.teleport((zn.x1 + zn.x2) / 2, (zn.z1 + zn.z2) / 2 + 2.5);
                    closePanel();
                    toast(`前往${zn.name}`);
                  }}
                  onTeleportSpecial={(label, x, z) => {
                    sceneRef.current?.teleport(x, z);
                    closePanel();
                    toast(`前往${label}`);
                  }}
                  onDrill={(type) => triggerIncident(type)}
                  starsTotal={g.branches.reduce((a, id) => a + starsOf(id).total, 0)}
                  challenge={challengeRef.current}
                  perf={sceneRef.current?.getPerfStats() ?? null}
                  weekly={g.weekly}
                  company={g.company}
                  onCityDrill={(def) => triggerCityEvent(def, def.cityId && g.branches.includes(def.cityId) ? def.cityId : g.branchId)}
                  mysteryReports={g.mysteryReports}
                  mediaScore={g.mediaScore}
                  onMystery={() => { closePanel(); startMysteryVisit(true); }}
                  mysteryBusy={Boolean(mystery)}
                  guardName={roleOnDuty("security")[0]?.name ?? null}
                  quests={questsFor(g.branches.length).map((q) => ({ def: q, progress: questProgress(q), claimed: g.quests.claimed.includes(q.id) }))}
                  onClaimQuest={claimQuest}
                  envBranch={BRANCHES.find((b) => b.id === g.branchId) ?? BRANCHES[0]!}
                  envWeather={weather}
                  envHour={clockMin / 60}
                  onSetTime={(hour) => {
                    previewRef.current = { ...previewRef.current, hour, ticks: 16 };
                    sceneRef.current?.setEnvironment({ hour, weather: previewRef.current.weather ?? weatherRef.current });
                    toast(`光影預覽：${phaseOf(hour).label}。關閉面板後顯示幾秒就恢復，營業時間不變。`);
                    bump();
                  }}
                  onSetWeather={(w) => {
                    previewRef.current = { ...previewRef.current, weather: w, ticks: 16 };
                    sceneRef.current?.setEnvironment({ hour: previewRef.current.hour ?? clockRef.current / 60, weather: w });
                    toast(`天氣預覽：${WEATHER_LABEL[w]}。關閉面板後顯示幾秒就恢復，不影響客流。`);
                    bump();
                  }}
                  onSave={() => {
                    const slot = activeSlotRef.current;
                    if (!slot) return;
                    if (unknownGuestRef.current) { toast("訪客暫時遊玩不會存檔；請用 Sunny 或 Hu 自己的 Muse 開啟遊戲再存檔。"); return; }
                    if (guestRef.current) { pendingSwitchRef.current = false; setConfirmManualSave(true); return; }
                    dirtyVersionRef.current += 1;
                    dirtyRef.current = true;
                    toast(`存檔中…（${SLOT_LABEL[slot]} 的存檔）`);
                    void requestSaveNow();
                  }}
                  onReset={() => {
                    const slot = activeSlotRef.current;
                    if (!slot || guestRef.current) {
                      toast(unknownGuestRef.current ? "訪客暫時遊玩不能重置存檔。" : "暫時測試遊玩不能重置對方的存檔。");
                      return;
                    }
                    setConfirmReset(false); closePanel(); void resetAndStart(slot);
                  }}
                  slotLabel={activeSlot ? SLOT_LABEL[activeSlot] : ""}
                  onSwitchSlot={() => void switchSlot()}
                  backup={!guestMode && backupWorthRestoring ? backup : null}
                  guestMode={guestMode}
                  unknownGuestMode={unknownGuestMode}
                  onRestoreBackup={() => { if (activeSlot && !guestRef.current) void restoreBackup(activeSlot); }}
                  currentZone={zoneId}
                />
              )}
              {panel === "dashboard" && (
                <DashboardPanel
                  data={buildDashboardData()}
                  onPrice={(branchId, price) => {
                    updateBranchSetting(branchId, { price });
                    sceneRef.current?.setFootfall(footfall());
                    const city = BRANCHES.find((b) => b.id === branchId)?.city ?? branchId;
                    toast(`${city}店售價改為${`${PRICE_LABELS[price as 0 | 1 | 2]}，目前最適合這間店的是${PRICE_LABELS[bestBranchPrice(brandQuality(branchSetting(branchId).renovation, gameRef.current.pr.reputation))]}`}，儀表板推估已更新。`);
                  }}
                  onTogglePromo={(branchId) => {
                    const on = !branchSetting(branchId).promo;
                    updateBranchSetting(branchId, { promo: on });
                    sceneRef.current?.setFootfall(footfall());
                    const city = BRANCHES.find((b) => b.id === branchId)?.city ?? branchId;
                    toast(on
                      ? `${city}店在地宣傳已開啟：${promoResultText(branchId)}。`
                      : `${city}店在地宣傳已關閉：每日省 ${fmt(promoCostQuote(branchId))}，客流加成停止。`);
                  }}
                  onAdjustStaff={(branchId) => askAdjustStaff(branchId)}
                  onAdjustOnDuty={(branchId, delta) => askAdjustOnDuty(branchId, delta)}
                  onRearrangeStaffing={() => askRearrangeAll()}
                  onExecuteAdvice={(branchId) => executeBranchAdvice(branchId)}
                  onRenovate={(branchId) => renovateBranch(branchId)}
                  onOpenPromoForBranch={(branchId) => openPromoForBranch(branchId)}
                  onVisit={(branchId) => visitBranch(branchId)}
                  onOpenPanel={(next) => navigatePanel(next)}
                />
              )}
              {panel === "products" && (
                <ProductsPanel g={g} plan={restockPlan()} onRestockAll={() => restockAll()} onRestock={(id) => {
                  const p = INITIAL_PRODUCTS.find((x) => x.id === id)!;
                  const qty = 10;
                  const cost = p.cost * qty;
                  if (g.money < cost) { toast(`金錢不足，補貨需要 ${fmt(cost)}`); return; }
                  g.money -= cost;
                  g.stock[id] = (g.stock[id] ?? 0) + qty;
                  toast(`${p.name} 補貨 ${qty} 件，花費 ${fmt(cost)}`);
                  beep(880, 0.1, "sine", 0.04);
                  saveSoon(); bump();
                }} />
              )}
              {panel === "staff" && (
                <StaffPanel key={staffBranchId} g={g} hour={hh} resting={restingRef.current}
                  restCover={restCoverRef.current} restPriority={restPriorityRef.current}
                  clockMinute={clockMin}
                  staffBranchId={staffBranchId}
                  onSelectBranch={(bid) => { setStaffBranchId(bid); setCandidates(null); setAsked({}); }}
                  candidates={candidates}
                  interviewRole={interviewRole}
                  asked={asked}
                  onStartInterview={startInterview}
                  onAsk={askCandidate}
                  onHireCandidate={hireCandidate}
                  onRejectCandidate={rejectCandidate}
                  onBackInterview={backFromInterview}
                  onSetShift={(id, shift) => {
                    const st = g.staff.find((x) => x.id === id)!;
                    // 總部無晚班：總部員工只能依混搭制度排班（9-18，
                    // 客服 9-21 輪班）或休假，不能排分店早／晚班。
                    postStaff(st, st.branchId === "taipei-hq" && shift !== "off" ? hqInstitutionalShift(g, st) : shift);
                    endRest(id);
                    sceneRef.current?.setStaff(staffModes());
                    toast(st.branchId === "taipei-hq" && shift !== "off"
                      ? `${st.name} 依總部制度排班：${staffShiftLabel(st, g.day)}（總部無晚班）`
                      : `${st.name} 排班改為${staffShiftLabel(st, g.day)}`);
                    saveSoon(); bump();
                  }}
                  onBulkShift={(ids, shift) => {
                    let hqCount = 0;
                    for (const id of ids) {
                      const st = g.staff.find((x) => x.id === id);
                      if (!st) continue;
                      if (st.branchId === "taipei-hq") {
                        hqCount += 1;
                        postStaff(st, shift === "off" ? "off" : hqInstitutionalShift(g, st));
                      } else {
                        postStaff(st, shift);
                      }
                      endRest(id);
                    }
                    sceneRef.current?.setStaff(staffModes());
                    toast(hqCount > 0 && shift !== "off"
                      ? `已依總部混搭制度排班 ${ids.length} 位員工：固定班 9-18，客服部輪班覆蓋 9-21（總部無晚班）`
                      : `已把選取的 ${ids.length} 位員工排為${SHIFT_LABEL[shift]}`);
                    saveSoon(); bump();
                  }}
                  onRest={(id) => {
                    const st = g.staff.find((x) => x.id === id)!;
                    if (restingRef.current.has(id)) {
                      endRest(id);
                      toast(`${st.name} 回到工作崗位（${postLabelOf(st)}）`);
                    } else if (restPriorityRef.current.has(id)) {
                      restPriorityRef.current.delete(id);
                      toast(`已取消 ${st.name} 的優先輪休排隊，回到一般輪流休息順序。`);
                    } else {
                      const result = tryStartRest(st);
                      if (result.ok) {
                        toast(`${st.name} 去休息，${postLabelOf(st)}崗位${result.cover ? `由 ${result.cover.name} 代班` : "有人"}`);
                      } else {
                        if (result.reason !== "offduty")
                          restPriorityRef.current.add(id);
                        toast(result.reason === "offduty" ? result.message
                          : `${result.message}（已排入優先輪休佇列）`);
                      }
                    }
                    sceneRef.current?.setStaff(staffModes());
                    bump();
                  }}
                  onManageStaff={(id) => { setSelectedStaffId(id); navigatePanel("hr"); }}
                  money={g.money}
                  hrActions={hrActions}
                  onExperienceRole={(r) => chooseRole(r)}
                  onOpenCentralHr={() => navigatePanel("hr")}
                />
              )}
              {panel === "hr" && (
                <HrPanel
                  staff={g.staff}
                  staffVersion={version}
                  ownedBranches={g.branches}
                  requests={g.requests}
                  benefits={g.benefits}
                  money={g.money}
                  day={g.day}
                  company={g.company}
                  selectedStaffId={selectedStaffId}
                  focusNonce={hrFocusNonce}
                  onSelectStaff={setSelectedStaffId}
                  branchStaffTargets={Object.fromEntries(
                    g.branches.map((id) => [id, branchSetting(id).staff]),
                  )}
                  staffingSummary={(() => {
                    const plans = g.branches.map((id) => staffingPlanOf(id));
                    return {
                      lean: plans.filter((x) => x.action === "lean").length,
                      expand: plans.filter((x) => x.action === "expand").length,
                      keep: plans.filter((x) => x.action === "keep").length,
                      weeklyWageSaving: plans.reduce((a, x) => a + x.weeklyWageSaving, 0),
                      weeklyNetDelta: plans.reduce((a, x) => a + x.weeklyNetDelta, 0),
                    };
                  })()}
                  spareTrim={g.branches.map((id) => ({ id, ...trimSpareOf(id) })).filter((x) => x.remove.length > 0)}
                  onRearrangeStaffing={() => askRearrangeAll()}
                  attendanceReport={g.attendanceReports?.[0] ?? null}
                  actions={{
                    ...hrActions,
                    onFillBranchShortage: (ids) => setConfirmAction({
                      title: `補齊 ${ids.length} 間分店的缺員`,
                      body: `先調度現有人員，不足才招募。預估要招募約 ${ids.reduce((a, id) => a + Math.max(0, branchSetting(id).staff - branchRoster(id).length), 0)} 人，每人 ${fmt(GROUP_HIRE_FEE)}；實際依補到的人數收費。`,
                      onYes: () => fillBranchShortage(ids),
                    }),
                    onRecruitForBranch: recruitForBranch,
                    onTrimSpare: askTrimSpare,
                    onOpenBranchStaff: openBranchStaff,
                  }}
                />
              )}
              {panel === "company" && (
                <CompanyPanel
                  company={g.company}
                  money={g.money}
                  level={g.level}
                  branches={g.branches.length}
                  satisfaction={g.satisfaction}
                  day={g.day}
                  weekly={g.weekly}
                  benefits={g.benefits}
                  employeeShares={g.staff.reduce((a, st) => a + (st.shares ?? 0), 0)}
                  onIpo={companyIpo}
                  onIssueShares={issueShares}
                  onBuyback={buybackShares}
                  onBonusPool={payBonusPool}
                  pr={g.pr}
                  prSkill={prSkill()}
                  onReleaseNews={releasePositiveNews}
                  onHandleNegative={handleNegativeNews}
                />
              )}
              {panel === "roles" && (
                <div>
                  <div className="mb-3">
                    <ExpandableText label="職位體驗說明" className="text-sm leading-relaxed text-slate-600"
                      text={`選一個職位或客人親自實際體驗：開始遊戲的原角色就是 G-Dragon 老闆本人，全部職位都能第一人稱體驗，包含老闆、工廠五部門與貨車司機。第一人稱站在櫃台／工作站前，看得到雙手拿真實工具操作（廚師煮牛肉丸、組裝員組裝真實傢俱、收銀員幫真實客人掃貨結帳、司機裝車送貨收款簽收），每個體驗都有計時小遊戲挑戰，依表現評級給獎勵。已完成任務 ${g.tasksDone} 次。`} />
                  </div>
                  <button type="button" aria-label="第一人稱體驗 G-Dragon 老闆本人工作"
                    onClick={() => chooseRole("boss")}
                    className="mb-2.5 flex w-full items-center gap-3 rounded-2xl border-2 border-[#17171c] bg-[#17171c] p-3.5 text-left">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#f5c542] text-base font-black text-[#17171c]">✿</span>
                    <span className="min-w-0">
                      <span className="block font-black text-[#f5c542]">G-Dragon 老闆本人（原角色）</span>
                      <span className="block text-xs leading-relaxed text-white/80">
                        總部有專屬辦公室：看全公司報表、巡視八部門、簽核新品與分店拓展、主持主管會議。
                      </span>
                    </span>
                  </button>
                  <button type="button" aria-label="實際體驗客人購物結帳"
                    onClick={chooseCustomerExperience}
                    className="mb-2.5 flex w-full items-center gap-3 rounded-2xl border-2 border-[#f5c542] bg-[#fff8d6] p-3.5 text-left">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#b45309] text-white">
                      <ShoppingCart size={19} />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-black text-slate-800">客人體驗</span>
                      <span className="block text-xs leading-relaxed text-slate-500">
                        照購物清單在貨架選真實商品、放入推車、選最短結帳通道、刷卡或付現找零。錢包 {fmt(g.wallet)}。
                      </span>
                    </span>
                  </button>
                  {([
                    { label: "賣場與餐廳職位", ids: ["manager", "sales", "warehouse", "cashier", "assembly", "service", "cleaning", "security", "chef", "server"] },
                    { label: "送貨服務職位", ids: ["driver"] },
                    { label: "工廠部職位（全新廠區地圖・任何分店都能第一人稱體驗）", ids: ["designer", "developer", "production", "manufacturing", "tester"] },
                  ] as const).map((group) => (
                    <div key={group.label} className="mb-3">
                      <h3 className="mb-1.5 text-sm font-black text-[#17171c]">{group.label}</h3>
                      <div className="grid grid-cols-2 gap-2.5">
                        {ROLES.filter((r) => (group.ids as readonly string[]).includes(r.id)).map((r) => (
                          <button key={r.id} type="button" aria-label={`第一人稱體驗${r.name}工作`}
                            onClick={() => chooseRole(r.id)}
                            className={`rounded-2xl border-2 p-3.5 text-left transition ${role === r.id && task ? "border-[#f5c542] bg-[#fff8d6]" : "border-slate-200 bg-white"}`}>
                            <div className="mb-1 flex items-center gap-2">
                              <span className="flex h-8 w-8 items-center justify-center rounded-full text-white" style={{ background: r.color }}>
                                {r.id === "driver" ? <Truck size={16} /> : <Briefcase size={16} />}
                              </span>
                              <span className="font-black text-slate-800">{r.name}</span>
                            </div>
                            <p className="text-xs leading-relaxed text-slate-500">{r.desc}</p>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                  {task && (
                    <div className="mt-4 rounded-2xl bg-[#17171c] p-4 text-white">
                      <div className="text-xs opacity-80">目前任務</div>
                      <div className="font-black">{task.title}</div>
                      <div className="text-sm opacity-90">獎勵 {fmt(task.reward)}・經驗 +{task.xp}</div>
                    </div>
                  )}
                </div>
              )}
              {panel === "upgrades" && (
                <div className="flex flex-col gap-2.5">
                  <p className="text-sm text-slate-600">用賺到的錢升級店面：客流量越多、滿意度越高，賺錢越快。</p>
                  {UPGRADES.map((u) => {
                    const lv = g.upgrades[u.id] ?? 0;
                    const cost = Math.round(u.baseCost * Math.pow(1.65, lv));
                    const maxed = lv >= u.maxLevel;
                    const Icon = UPGRADE_ICONS[u.icon] ?? Sparkles;
                    return (
                      <div key={u.id} className="flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-sm">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#ffe4ef] text-[#17171c]">
                          <Icon size={21} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-black text-slate-800">{u.name}</span>
                            <span className="text-xs font-bold text-[#0a7a5c]">Lv.{lv}/{u.maxLevel}</span>
                          </div>
                          <p className="text-xs leading-relaxed text-slate-500">{u.desc}</p>
                          <div className="mt-1 flex gap-1">
                            {Array.from({ length: u.maxLevel }).map((_, i) => (
                              <span key={i} className={`h-1.5 flex-1 rounded-full ${i < lv ? "bg-[#f5c542]" : "bg-slate-200"}`} />
                            ))}
                          </div>
                        </div>
                        <button type="button" disabled={maxed || g.money < cost}
                          aria-label={maxed ? `${u.name}已滿級` : `升級${u.name}，花費 ${fmt(cost)}`}
                          onClick={() => {
                            g.money -= cost;
                            g.upgrades[u.id] = lv + 1;
                            awardAllBranchGrowth(0.75);
                            toast(`${u.name} 升級到 Lv.${lv + 1}！全部分店成長 +0.75 點，團隊業績朝一致營收標準前進。`);
                            beep(784, 0.15, "triangle", 0.06);
                            sceneRef.current?.setFootfall(footfall());
                            saveSoon(); bump();
                          }}
                          className="shrink-0 rounded-xl bg-[#17171c] px-3 py-2.5 text-sm font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
                          {maxed ? "滿級" : fmt(cost)}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
              {panel === "hq" && (() => {
                const hqStaff = g.staff.filter((x) => x.branchId === "taipei-hq");
                const hqPayrollDay = hqDeptPayrollPerDay(hqStaff, g.day);
                const hqOpsDay = HQ_DEPARTMENTS.reduce((a, dept) =>
                  a + hqDeptOpsCostPerDay(dept, hqStaff.filter((x) => x.dept === dept.name).length), 0);
                const hqOutputDay = HQ_DEPARTMENTS.reduce((a, dept) =>
                  a + hqDeptOutputPerDay(dept, hqStaff.filter((x) => x.dept === dept.name)), 0);
                const hqOnDutyNow = hqStaff.filter((x) => shiftOnDuty(x.shift, hh + mm / 60)).length;
                // 詳細說明一律點選後再詳列：清單列只顯示標題與一句摘要，
                // 點開才展開完整說明；同時只開一項，版面保持簡化。
                const item = (id: string, title: string, sub: string, body: React.ReactNode) => {
                  const open = hqExpanded === id;
                  return (
                    <div key={id} className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
                      <button type="button" aria-expanded={open}
                        aria-label={`${open ? "收起" : "點開"}${title}詳細說明`}
                        onClick={() => setHqExpanded(open ? null : id)}
                        className="flex w-full items-center gap-3 px-3.5 py-3 text-left">
                        <span className="min-w-0 flex-1">
                          <span className="block font-black text-slate-800">{title}</span>
                          <span className="block text-xs font-bold leading-snug text-slate-500">{sub}</span>
                        </span>
                        {open ? <ChevronUp size={20} className="shrink-0 text-slate-400" /> : <ChevronDown size={20} className="shrink-0 text-slate-400" />}
                      </button>
                      {open && <div className="border-t border-slate-100 px-3.5 py-3">{body}</div>}
                    </div>
                  );
                };
                return (
                <div className="flex flex-col gap-2.5">
                  <p className="text-sm font-bold text-slate-600">
                    混搭制・八部門共 {hqStaff.length} 人・固定班 9-18（客服輪班 9-21）・目前在崗 {hqOnDutyNow} 人。
                    詳細說明點選下方項目再展開。
                  </p>
                  <div className="rounded-2xl bg-[#17171c] p-4 text-white shadow-sm">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-black">總部成本與產值（每週結算）</span>
                      <span className="text-xs font-bold text-[#f5c542]">在崗 {hqOnDutyNow}/{hqStaff.length} 人</span>
                    </div>
                    <div className="mt-2.5 grid grid-cols-2 gap-2 text-sm">
                      <div className="rounded-xl bg-white/10 px-3 py-2">
                        <div className="text-[11px] font-bold text-white/70">人事成本（薪資）</div>
                        <div className="font-black">{fmt(hqPayrollDay)}/日・{fmt(hqPayrollDay * 7)}/週</div>
                      </div>
                      <div className="rounded-xl bg-white/10 px-3 py-2">
                        <div className="text-[11px] font-bold text-white/70">運營成本</div>
                        <div className="font-black">{fmt(hqOpsDay)}/日・{fmt(hqOpsDay * 7)}/週</div>
                      </div>
                      <div className="rounded-xl bg-white/10 px-3 py-2">
                        <div className="text-[11px] font-bold text-white/70">總部總成本</div>
                        <div className="font-black">{fmt(hqPayrollDay + hqOpsDay)}/日・{fmt((hqPayrollDay + hqOpsDay) * 7)}/週</div>
                      </div>
                      <div className="rounded-xl bg-white/10 px-3 py-2">
                        <div className="text-[11px] font-bold text-white/70">部門產值・淨貢獻</div>
                        <div className="font-black">{fmt(hqOutputDay)}/日・淨 {fmt(hqOutputDay - hqPayrollDay - hqOpsDay)}/日</div>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" aria-label="前往總部辦公大樓走動巡視" onClick={visitHq}
                      className="rounded-full bg-[#17171c] px-3.5 py-2 text-sm font-black text-white">前往總部大樓</button>
                    <button type="button" aria-label="前往 G-Dragon 老闆專屬辦公室" onClick={visitBossOffice}
                      className="rounded-full bg-[#f5c542] px-3.5 py-2 text-sm font-black text-[#17171c]">老闆專屬辦公室</button>
                    <button type="button" aria-label="前往獨立製造廠全新廠區巡視勘查品質" onClick={() => visitFactory(true)}
                      className="rounded-full bg-[#0a7a5c] px-3.5 py-2 text-sm font-black text-white">巡視製造廠品質</button>
                    <button type="button" aria-label="管理總部員工排班，固定班九到十八，客服輪班九到二十一"
                      onClick={() => { setStaffBranchId("taipei-hq"); setCandidates(null); navigatePanel("staff"); }}
                      className="rounded-full bg-[#7c3aed] px-3.5 py-2 text-sm font-black text-white">總部員工排班</button>
                  </div>
                  {item("system", "總部制度說明", "混搭制・Google 扁平小隊＋Apple 功能型・全部門可走",
                    <div className="flex flex-col gap-2.5">
                      <p className="text-sm leading-relaxed text-slate-600">
                        台北創始店旁空地的<b>獨棟總部辦公大樓</b>（GD 系列設計：奶油白＋粉紅雛菊＋黑招牌金字），
                        整層辦公室<b>全部門全區域都可以行走</b>，東北角是 <b>G-Dragon 老闆專屬辦公室</b>。
                        每部門 {HQ_STAFF_PER_DEPT} 人、共 {hqStaff.length} 人，<b>固定上班 9-18、無晚班</b>；
                        只有<b>客服部輪班覆蓋 9-21</b>（3 人 9-18＋3 人 12-21 交疊）。
                      </p>
                      <div className="rounded-xl bg-[#eff6ff] p-3 ring-1 ring-[#bfdbfe]">
                        <div className="font-black text-[#1d4ed8]">Google 扁平小隊・研發／設計</div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          每部門 1 位 Lead 兼做＋2 個 3 人小隊，層級壓平、小隊自主排程；
                          以 OKR 定目標、保留 20% 創新時間。辦公室是北側開放協作區／工作室：
                          白板牆、原型實驗桌、打樣桌與專注艙，固定班 9-18。
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#fff7ed] p-3 ring-1 ring-[#fed7aa]">
                        <div className="font-black text-[#9a3412]">Apple 功能型・事業／營運／會計／客服／業務／公關新聞</div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          每部門 1 位主管＋5 位功能專家，專家直屬老闆、RACI 分工清楚，
                          重保密與品質門檻。辦公室分區專注辦公：戰情牆、物流大螢幕、保密檔案、
                          隔音客服艙、客戶提案桌；固定班 9-18，客服部輪班覆蓋 9-21。
                        </p>
                      </div>
                    </div>)}
                  {item("cost", "成本與產值算法", `人事 ${fmt(hqPayrollDay)}/日＋運營 ${fmt(hqOpsDay)}/日・產值 ${fmt(hqOutputDay)}/日`,
                    <p className="text-sm leading-relaxed text-slate-600">
                      運營成本算法：每人每日 {fmt(HQ_OPS_COST_PER_PERSON_DAY)}（辦公室租金分攤、水電、IT 軟體、茶水間）＋各部門固定成本
                      （研發實驗設備、營運物流系統、客服電話系統、會計保密檔案等，見各部門項目）。
                      編制由每部門 10 人精簡為 6 人、取消晚班，人事與運營成本同步下降；產值依部門係數與員工能力計入每週結算。
                      營運天數累積增加、每週結算一次，不會歸零。
                    </p>)}
                  {HQ_DEPARTMENTS.map((dept) => {
                    const members = g.staff.filter((x) => x.branchId === "taipei-hq" && x.dept === dept.name);
                    const avgSkill = members.length ? Math.round(members.reduce((a, x) => a + (x.skill ?? 70), 0) / members.length) : 0;
                    const head = members[0];
                    const doneToday = g.hqLastActionDay[dept.id] === g.day;
                    const onDutyNow = members.filter((x) => shiftOnDuty(x.shift, hh + mm / 60)).length;
                    const payroll = hqDeptPayrollPerDay(members, g.day);
                    const ops = hqDeptOpsCostPerDay(dept, members.length);
                    const output = hqDeptOutputPerDay(dept, members);
                    return item(`dept-${dept.id}`, dept.name,
                      `${members.length}/${HQ_STAFF_PER_DEPT} 人・${dept.model === "google" ? "Google 扁平" : "Apple 功能型"}・在崗 ${onDutyNow} 人・淨貢獻 ${fmt(output - payroll - ops)}/日${doneToday ? "・今日已執行" : ""}`,
                      <div>
                        <p className="text-sm leading-relaxed text-slate-600">
                          {dept.desc}<br />
                          {dept.structure}・{dept.hours}・目前在崗 {onDutyNow} 人<br />
                          辦公規劃：{dept.office}<br />
                          {dept.metric}・{dept.model === "google" ? "Lead" : "主管"} {head?.name ?? "—"}・平均能力 {avgSkill}
                          {dept.id === "service" && <>・早段 {members.filter((x) => x.shift === "office").length} 人／晚段 {members.filter((x) => x.shift === "serviceLate").length} 人</>}
                          <br />
                          人事 {fmt(payroll)}/日＋運營 {fmt(ops)}/日（固定 {fmt(dept.opsFixedPerDay)}＋每人 {fmt(HQ_OPS_COST_PER_PERSON_DAY)}）
                          ・產值 {fmt(output)}/日・淨貢獻 {fmt(output - payroll - ops)}/日
                          {dept.id === "pr" && (
                            <><br /><b className="text-[#c2410c]">聲譽 {Math.round(g.pr.reputation)}/100・投資人熱度 {Math.round(g.pr.investorInterest)}/100</b>
                            ・累計投資人約 {g.pr.investors.toLocaleString()} 人・認購募資 {fmt(g.pr.investorFundsRaised)}
                            {g.pr.pendingNegative.length > 0
                              ? <>・<b className="text-[#b91c1c]">{g.pr.pendingNegative.length} 則負面消息待處理</b></>
                              : "・目前無待處理負面消息"}
                            。在下方操作台發布正面消息吸引投資人、處理負面消息。</>
                          )}
                          {dept.id === "operations" && (
                            <><br /><b className="text-[#0f766e]">數據規劃師：{dataAnalyst()?.name ?? "—"}</b>
                            （能力 {Math.round(dataAnalyst()?.skill ?? 70)}）全方位分析客流／營收／成本／成交率，
                            每日打烊產出營運報告、記錄客流減少原因；每週結算產出人事編制報告，
                            依各分店當地盈利分析需求員工（精簡／擴編，分店人數無限制）縮減人事成本，
                            並追蹤團隊業績朝一致營收標準 {fmt(BRANCH_REVENUE_STANDARD_DAY)}/日平衡競爭（營收無上限），
                            在選單「營運儀表板」查看並一鍵重新編排人事；目前已記錄 {g.dailyReports.length} 天每日報告、{g.weeklyReports.length} 份每週人事報告。</>
                          )}
                        </p>
                        {dept.id === "pr" && (
                          <div className="mt-3">
                            <PrPanel pr={g.pr} money={g.money} day={g.day} company={g.company}
                              prSkill={prSkill()} onRelease={releasePositiveNews} onHandle={handleNegativeNews} />
                          </div>
                        )}
                        {dept.id === "operations" && (
                          <button type="button" aria-label="開啟營運儀表板查看數據規劃師每日營運報告"
                            onClick={() => navigatePanel("dashboard")}
                            className="mt-2.5 flex min-h-11 w-full items-center justify-center rounded-2xl bg-[#0f766e] px-3 py-2.5 font-black text-white">
                            查看每日報告、營收標準競賽與每週人事報告（營運儀表板）
                          </button>
                        )}
                        <button type="button" disabled={doneToday || g.money < 4000}
                          aria-label={doneToday ? `${dept.name}今日已執行${dept.actionLabel}` : `執行${dept.name}${dept.actionLabel}，花費 ${fmt(4000)}`}
                          onClick={() => hqDeptAction(dept.id)}
                          className="mt-3 flex min-h-12 w-full items-center justify-center rounded-2xl bg-[#17171c] px-3 py-3 font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
                          {doneToday ? "今日已執行" : `${dept.actionLabel} ${fmt(4000)}`}
                        </button>
                      </div>);
                  })}
                  {item("logistics", "全球物流調度（CIS 車隊）",
                    `陸運 ${g.logisticsRuns.road} 次・空運 ${g.logisticsRuns.air} 次・貨櫃 ${g.logisticsRuns.container} 次`,
                    <div className="flex flex-col gap-2">
                      <p className="text-sm leading-relaxed text-slate-600">
                        獨立製造廠全新廠區有 CIS 運輸車隊、G-Dragon AIR 空運貨機與 CIS 貨櫃區，
                        所有交通工具都有企業識別（雛菊＋黑金＋粉紅），把製造好的商品送到全部分店。
                        {g.factoryQuality && <>最近品質巡視：第 {g.factoryQuality.day} 天・品檢 {g.factoryQuality.score} 分・不良率 {g.factoryQuality.defectRate}%。</>}
                      </p>
                      {([
                        ["road", "陸運車隊", "每項補 4 件，運費便宜"],
                        ["air", "空運貨機", "每項補 8 件，貨款 92 折"],
                        ["container", "貨櫃海運", "每項補 12 件，貨款 85 折"],
                      ] as const).map(([mode, label, desc]) => { const quote = logisticsQuote(mode); return (
                        <div key={mode} className="flex items-center gap-3 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#17171c] text-[#f5c542]"><Truck size={19} /></span>
                          <div className="min-w-0 flex-1">
                            <div className="font-black text-slate-800">{label}
                              <span className="ml-1.5 text-xs font-bold text-slate-500">累計 {g.logisticsRuns[mode]} 次</span>
                            </div>
                            <div className="text-xs leading-relaxed text-slate-500">{desc}・滿意度 +1<br />{quote.lines.length
                              ? <>本趟 {quote.lines.length} 項 {quote.units} 件：貨款 {fmt(quote.goods)}＋運費 {fmt(quote.fee)}</> : "目前沒有低庫存商品"}</div>
                          </div>
                          <button type="button" disabled={!quote.lines.length || g.money < quote.total}
                            aria-label={`調度${label}補貨，貨款加運費 ${fmt(quote.total)}`}
                            onClick={() => dispatchLogistics(mode)}
                            className="shrink-0 rounded-xl bg-[#0a7a5c] px-3 py-2.5 text-sm font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
                            出發 {fmt(quote.total)}
                          </button>
                        </div>
                      ); })}
                    </div>)}
                </div>
                );
              })()}
              {panel === "branches" && (
                <div className="flex flex-col gap-2.5">
                  <p className="text-sm leading-relaxed text-slate-600">
                    <b>點開分店</b>看營收利潤與管理；人數與營收無限制，標準 {fmt(BRANCH_REVENUE_STANDARD_DAY)}/日。
                  </p>
                  <button type="button"
                    aria-label="重新編排全部分店人事，先比較三種方式再執行"
                    onClick={() => askRearrangeAll()}
                    className="flex min-h-12 w-full items-center justify-center gap-1.5 rounded-2xl bg-[#17171c] px-3 py-3 font-black text-white">
                    <Users size={17} />重新編排全部分店人事
                  </button>
                  <h3 className="mt-1 font-black text-[#17171c]">台北企業園區（像選分店一樣點選前往）</h3>
                  {([
                    { id: "hq", title: "總部辦公大樓", outline: `八部門共 ${g.staff.filter((x) => x.branchId === "taipei-hq").length} 人・全區可走`,
                      detail: `每部門 ${HQ_STAFF_PER_DEPT} 人・9-18 固定班、客服 9-21・含老闆辦公室。` },
                    { id: "factory", title: "獨立製造廠", outline: `五部門 ${g.staff.filter((x) => x.branchId === "taipei-factory").length} 人・物流／貨櫃區`,
                      detail: `全區可走。${g.factoryQuality ? `品檢 ${g.factoryQuality.score} 分・不良率 ${g.factoryQuality.defectRate}%。` : "尚未品質巡視。"}` },
                  ]).map((c) => {
                    const open = expandedCampus === c.id;
                    return (
                      <div key={c.id} className="rounded-2xl bg-[#fff7fa] p-3.5 shadow-sm ring-1 ring-[#f7a8c4]">
                        <button type="button" aria-expanded={open}
                          aria-label={`${open ? "收起" : "點開"}${c.title}詳細資訊`}
                          onClick={() => setExpandedCampus(open ? null : c.id)}
                          className="flex w-full items-center gap-3 text-left">
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#17171c] text-[#f5c542]">
                            {c.id === "hq" ? <Building2 size={21} /> : <Factory size={21} />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-black text-slate-800">{c.title}</span>
                            <span className="block text-xs leading-relaxed text-slate-500">{c.outline}</span>
                          </span>
                          {open ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                        </button>
                        {open && (
                          <div className="mt-3 rounded-xl bg-white/85 p-3 ring-1 ring-slate-200">
                            <p className="text-xs leading-relaxed text-slate-600">{c.detail}</p>
                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                              {c.id === "hq" ? (
                                <>
                                  <button type="button" aria-label="前往總部辦公大樓走動巡視" onClick={visitHq}
                                    className="rounded-full bg-[#17171c] px-3.5 py-2 text-sm font-black text-white">前往總部大樓</button>
                                  <button type="button" aria-label="前往 G-Dragon 老闆專屬辦公室" onClick={visitBossOffice}
                                    className="rounded-full bg-[#f5c542] px-3.5 py-2 text-sm font-black text-[#17171c]">老闆專屬辦公室</button>
                                  <button type="button" aria-label="開啟總部企業管理系統" onClick={() => navigatePanel("hq")}
                                    className="rounded-full bg-[#7c3aed] px-3.5 py-2 text-sm font-black text-white">企業管理系統</button>
                                </>
                              ) : (
                                <>
                                  <button type="button" aria-label="前往獨立製造廠全新廠區巡視勘查品質" onClick={() => visitFactory(true)}
                                    className="rounded-full bg-[#0a7a5c] px-3.5 py-2 text-sm font-black text-white">去巡視勘查品質</button>
                                  <button type="button" aria-label="前往獨立製造廠全新廠區走動體驗，不做品質巡視" onClick={() => visitFactory(false)}
                                    className="rounded-full bg-[#17171c] px-3.5 py-2 text-sm font-black text-white">去走動體驗</button>
                                  <button type="button" aria-label="先不去製造廠，留在賣場" onClick={() => { closePanel(); toast("先不去製造廠，留在賣場繼續經營。想巡視品質時再到分店選項點「獨立製造廠」。"); }}
                                    className="rounded-full bg-slate-200 px-3.5 py-2 text-sm font-black text-slate-600">先不去</button>
                                  <button type="button" aria-label="管理獨立製造廠員工輪班"
                                    onClick={() => { setStaffBranchId("taipei-factory"); setCandidates(null); navigatePanel("staff"); }}
                                    className="rounded-full bg-[#1e3a5f] px-3.5 py-2 text-sm font-black text-white">工廠員工輪班</button>
                                </>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {(["台灣", "亞洲", "歐洲", "中東・非洲", "大洋洲", "美洲"] as const).map((region) => (
                    <div key={region} className="flex flex-col gap-2.5">
                      <h3 className="mt-2 flex items-center gap-2 font-black text-[#17171c]">
                        {region}分店
                        <span className="rounded-full bg-[#ffe4ef] px-2 py-0.5 text-[11px] font-black text-[#17171c]">
                          {BRANCHES.filter((b) => b.region === region && g.branches.includes(b.id)).length}/{BRANCHES.filter((b) => b.region === region).length} 間已開幕
                        </span>
                      </h3>
                  {BRANCHES.filter((b) => b.region === region).map((b) => {
                    const owned = g.branches.includes(b.id);
                    const canBuy = !owned && g.level >= b.reqLevel && g.money >= branchOpenCost(b);
                    const st = branchSetting(b.id);
                    const isHere = g.branchId === b.id;
                    const open = expandedBranch === b.id;
                    const roster = branchRoster(b.id);
                    return (
                      <div key={b.id} className={`rounded-2xl p-3.5 shadow-sm ${owned ? "bg-[#dcfce7]" : "bg-white"}`}>
                        <button type="button" aria-expanded={open}
                          aria-label={`${open ? "收起" : "點開"}${b.city}店詳細資訊`}
                          onClick={() => setExpandedBranch(open ? null : b.id)}
                          className="flex w-full items-center gap-3 text-left">
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white" style={{ background: owned ? b.accent : "#94a3b8" }}>
                            <Building2 size={21} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-black text-slate-800">
                              {b.city}店 <span className="text-xs font-medium text-slate-500">{b.country}</span>
                              {b.id === "taipei" && <span className="ml-1.5 rounded-full bg-[#b45309] px-2 py-0.5 text-[10px] font-black text-white">創始店</span>}
                              {isHere && owned && <span className="ml-1.5 rounded-full bg-[#17171c] px-2 py-0.5 text-[10px] font-black text-white">你正在這裡</span>}
                              {owned && !isHere && <span className="ml-1.5 rounded-full bg-[#0a7a5c] px-2 py-0.5 text-[10px] font-black text-white">已開幕</span>}
                              {owned && <span className="ml-1.5 text-xs text-[#b45309]" aria-label={`${starsOf(b.id).total} 顆星`}>{"★".repeat(starsOf(b.id).total)}{"☆".repeat(3 - starsOf(b.id).total)}</span>}
                            </span>
                            <span className="block text-xs leading-relaxed text-slate-500">
                              {b.landmark}・
                              {owned
                                ? `營收 ${fmt(branchGrossIncome(b.id))}/日・淨利 ${fmt(branchNetIncome(b.id))}/日・標準 ${Math.round(branchStandardProgress(branchGrossIncome(b.id)) * 100)}%`
                                : `Lv.${b.reqLevel} 解鎖・開店 ${fmt(branchOpenCost(b))}`}
                            </span>
                          </span>
                          {open ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                        </button>
                        {open && (
                          <div className="mt-3">
                            <div className="text-xs leading-relaxed text-slate-600">
                              {b.style.split("・")[0]}・{b.landmark}・{b.climate.split("，")[0]}
                              {owned
                                ? <><br />營收 {fmt(branchGrossIncome(b.id))}/日・薪資 {fmt(branchWages(b.id))}/日（佔營收 {branchGrossIncome(b.id) > 0 ? Math.round(branchWages(b.id) / branchGrossIncome(b.id) * 100) : 0}%）・<b>淨利 {fmt(branchNetIncome(b.id))}/日</b>（週 {fmt(branchNetIncome(b.id) * 7)}）・標準 {Math.round(branchStandardProgress(branchGrossIncome(b.id)) * 100)}%
                                  <br />匯率平衡基準 {fmt(balancedBranchDailyIncome(b.dailyIncome))}・當地日薪約 {fmt(branchRegionalWage(b.dailyIncome))}・成長點 {branchGrowthOf(b.id).toFixed(1)}{b.id === "taipei" ? "・創始店成長 +30%" : ""}・營收無上限
                                  <br />員工 {roster.length} 人（早 {roster.filter((x) => x.shift === "morning").length}・晚 {roster.filter((x) => x.shift === "evening").length}・{offSummary(roster, g.day)}）・建議編制 {staffingPlanOf(b.id).recommendedRoster} 人
                                  {serviceText(b.id) && <><br /><b className="text-[#b45309]">{serviceText(b.id)}</b></>}
                                  {activeEndorsements(b.id).length > 0 && <><br />代言：{activeEndorsements(b.id).map((e) => e.celebrity).join("、")}</>}</>
                                : <><br />Lv.{b.reqLevel} 解鎖・開幕配置 {STAFF_PER_BRANCH} 人・當地明星：{celebritiesFor(b.id).map((c) => c.name).join("、")}</>}
                              <br />音樂 {audioProfileOf(b.id).genre}・發音 {audioProfileOf(b.id).languageName}
                            </div>
                            <div className="mt-1.5 flex gap-1" aria-hidden="true">
                              <span className="h-2.5 w-8 rounded-full ring-1 ring-slate-200" style={{ background: branchSkin(b).main }} />
                              <span className="h-2.5 w-8 rounded-full" style={{ background: branchSkin(b).pink }} />
                              <span className="h-2.5 w-8 rounded-full" style={{ background: branchSkin(b).black }} />
                              <span className="h-2.5 w-8 rounded-full" style={{ background: branchSkin(b).gold }} />
                              <span className="h-2.5 w-8 rounded-full" style={{ background: b.accent }} />
                              <span className="h-2.5 w-8 rounded-full" style={{ background: b.secondary }} />
                            </div>
                            <div className="mt-3">
                              {owned ? (
                                <button type="button" disabled={isHere}
                                  aria-label={isHere ? `已在${b.city}店` : `前往${b.city}店實際走動巡視`}
                                  onClick={() => visitBranch(b.id)}
                                  className="rounded-xl bg-[#17171c] px-4 py-2.5 text-sm font-black text-white disabled:bg-[#0a7a5c]">
                                  {isHere ? "營業中（你正在這裡）" : `前往${b.city}店`}
                                </button>
                              ) : (
                                <button type="button" disabled={!canBuy}
                                  aria-label={`開設${b.city}分店，花費 ${fmt(branchOpenCost(b))}${g.company.stage !== "private" ? "（含上市上櫃折扣）" : ""}`}
                                  onClick={() => {
                                    g.money -= branchOpenCost(b);
                                    g.branches = [...g.branches, b.id];
                                    const used = new Set(g.staff.map((x) => x.name));
                                    const fresh = makeBranchStaff(b.id, BRANCHES.findIndex((x) => x.id === b.id), used, nextStaffId(g.staff));
                                    g.staff = [...g.staff, ...fresh];
                                    g.branchSettings = { ...g.branchSettings,
                                      [b.id]: { price: 1, staff: staffingPlanOf(b.id).recommendedRoster, promo: false, renovation: 0 } };
                                    addXp(60);
                                    toast(`${b.city}分店開幕！員工 ${STAFF_PER_BRANCH} 人（建議編制 ${staffingPlanOf(b.id).recommendedRoster} 人）・全公司 ${g.staff.length} 人。`);
                                    gameAudio.sfx("levelup");
                                    saveSoon(); bump();
                                  }}
                                  className="rounded-xl bg-[#17171c] px-4 py-2.5 text-sm font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
                                  {g.level < b.reqLevel ? `Lv.${b.reqLevel} 解鎖` : `開設分店 ${fmt(branchOpenCost(b))}`}
                                </button>
                              )}
                            </div>
                            {owned && (() => {
                              const star = starsOf(b.id);
                              const need = starNeeds(g.branches.length);
                              const q = brandQuality(st.renovation, g.pr.reputation);
                              return (
                                <div className="mt-3 rounded-xl bg-white/80 p-3 text-xs leading-relaxed text-slate-600 ring-1 ring-slate-200">
                                  {isHere && <div className="mb-1 font-bold text-[#17171c]">這間店由你親自經營，收入以現場實際銷售為準；下面是你不在場時的估算。</div>}
                                  <div>{star.revenue ? "★" : "☆"} 營收：每日達 {fmt(BRANCH_REVENUE_STANDARD_DAY * need.revenue)}（目前 {fmt(branchGrossIncome(b.id))}）</div>
                                  <div>{star.service ? "★" : "☆"} 服務：平均績效 {need.performance} 以上（目前 {roster.length ? Math.round(roster.reduce((a, x) => a + staffPerformance(x), 0) / roster.length) : 0}），主要職位都有人值班</div>
                                  <div>{star.feature ? "★" : "☆"} 特色：裝潢 Lv.{need.renovation} 以上（目前 Lv.{st.renovation}），且有宣傳或代言</div>
                                  <div className="mt-1 font-bold text-[#17171c]">精品條件 {Math.round(q * 100)}%・目前最適合「{PRICE_LABELS[bestBranchPrice(q)]}」</div>
                                  {!st.promo && <div>在地宣傳：{promoResultText(b.id)}</div>}
                                </div>
                              );
                            })()}
                            {owned && (
                              <div className="mt-3 rounded-xl bg-white/80 p-3 ring-1 ring-slate-200">
                                <div className="text-xs font-black text-slate-600">
                                  分店管理・淨利 {fmt(branchNetIncome(b.id))}/日
                                </div>
                                <div className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label={`${b.city}店售價等級`}>
                                  <span className="text-xs font-bold text-slate-500">售價</span>
                                  {["平價", "標準", "精品"].map((label, lv) => (
                                    <button key={label} type="button" aria-label={`${b.city}店售價改為${label}`}
                                      onClick={() => { updateBranchSetting(b.id, { price: lv }); sceneRef.current?.setFootfall(footfall()); toast(`${b.city}店售價：${label}・淨利推估 ${fmt(branchNetIncome(b.id))}/日。`); }}
                                      className={`rounded-full px-2.5 py-1.5 text-xs font-black ${st.price === lv ? "bg-[#17171c] text-white" : "bg-slate-100 text-slate-600"}`}>
                                      {label}
                                    </button>
                                  ))}
                                  <button type="button" aria-label={`${st.promo ? "關閉" : "開啟"}${b.city}店在地宣傳`}
                                    onClick={() => { const on = !st.promo; updateBranchSetting(b.id, { promo: on }); sceneRef.current?.setFootfall(footfall()); toast(on ? `${b.city}店宣傳開啟：${promoResultText(b.id)}。` : `${b.city}店宣傳關閉。`); }}
                                    className={`rounded-full px-2.5 py-1.5 text-xs font-black ${st.promo ? "bg-[#7c3aed] text-white" : "bg-slate-100 text-slate-600"}`}>
                                    在地宣傳{st.promo ? "中" : ""}
                                  </button>
                                </div>
                                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                  <span className="text-xs font-bold text-slate-500">
                                    人事：員工 {roster.length} 人・值班 {roster.filter((x) => x.shift !== "off").length} 人・建議編制 {staffingPlanOf(b.id).recommendedRoster} 人
                                  </span>
                                  <button type="button" aria-label={`增加${b.city}店值班，每班加一人共加兩人，不足時招募新人`}
                                    onClick={() => askAdjustOnDuty(b.id, 1)}
                                    className="rounded-full bg-[#dbeafe] px-3 py-1.5 text-xs font-black text-[#1d4ed8]">
                                    增加值班 +2
                                  </button>
                                  <button type="button" aria-label={`縮減${b.city}店值班，每班減一人共減兩人，改為備用不裁員，每班至少六人`}
                                    onClick={() => adjustBranchOnDuty(b.id, -1)}
                                    className="rounded-full bg-[#dcfce7] px-3 py-1.5 text-xs font-black text-[#166534]">
                                    縮減值班 -2
                                  </button>
                                  <button type="button" aria-label={`依規劃師建議編排${b.city}店人事`}
                                    onClick={() => askAdjustStaff(b.id)}
                                    className="rounded-full bg-[#0a7a5c] px-3 py-1.5 text-xs font-black text-white">
                                    依建議編排
                                  </button>
                                  <button type="button" aria-label={`管理${b.city}店員工輪班`}
                                    onClick={() => { setStaffBranchId(b.id); setCandidates(null); navigatePanel("staff"); }}
                                    className="rounded-full bg-[#17171c] px-3 py-1.5 text-xs font-black text-white">
                                    輪班員工
                                  </button>
                                </div>
                                <div className="mt-2 flex items-center gap-2">
                                  <span className="text-xs font-bold text-slate-500">裝潢 Lv.{st.renovation}/5</span>
                                  <div className="flex flex-1 gap-1">
                                    {Array.from({ length: 5 }).map((_, i) => (
                                      <span key={i} className={`h-1.5 flex-1 rounded-full ${i < st.renovation ? "bg-[#f5c542]" : "bg-slate-200"}`} />
                                    ))}
                                  </div>
                                  <button type="button" disabled={st.renovation >= 5 || g.money < renovationCost(st.renovation, g.branches.length)}
                                    aria-label={`升級${b.city}店裝潢，花費 ${fmt(renovationCost(st.renovation, g.branches.length))}`}
                                    onClick={() => {
                                      g.money -= renovationCost(st.renovation, g.branches.length);
                                      updateBranchSetting(b.id, { renovation: st.renovation + 1 });
                                      const grown = awardBranchGrowth(b.id, 2.5);
                                      toast(`${b.city}店裝潢 Lv.${st.renovation + 1}${grown > 0 ? `・成長 +${Math.round(grown * 100) / 100} 點` : "・今天的成長點已滿"}。`);
                                      beep(784, 0.15, "triangle", 0.06);
                                    }}
                                    className="shrink-0 rounded-xl bg-[#b45309] px-2.5 py-1.5 text-xs font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
                                    {st.renovation >= 5 ? "滿級" : `裝潢 ${fmt(renovationCost(st.renovation, g.branches.length))}`}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                    </div>
                  ))}
                </div>
              )}
              {panel === "promo" && (() => {
                const selected = promoSelection();
                const selectedSet = new Set(selected);
                const openBranches = BRANCHES.filter((b) => g.branches.includes(b.id));
                const localOnCount = selected.filter((bid) => branchSetting(bid).promo).length;
                const endorseTotal = batchEndorsementCost();
                const hasAnyPromo = (bid: string) =>
                  branchSetting(bid).promo
                  || PROMOS.some((def) => promoActive(def.id, bid) > 0)
                  || activeEndorsements(bid).length > 0;
                const quickBtn = "rounded-full bg-white px-3 py-1.5 text-xs font-black text-[#5b21b6] ring-1 ring-[#ddd6fe]";
                return (
                <div className="flex flex-col gap-2.5">
                  <p className="text-sm font-bold leading-relaxed text-slate-600">
                    重點：勾選分店（可多選）→ 投放宣傳／簽代言人，一次套用。
                  </p>
                  <section aria-label="宣傳管理多選分店" className="rounded-3xl bg-[#f5f3ff] p-3.5 ring-1 ring-[#ddd6fe]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="mr-1 flex items-center gap-1.5 font-black text-[#4c1d95]">
                        <Megaphone size={17} />多選分店
                      </h3>
                      <span className="rounded-full bg-[#7c3aed] px-2 py-0.5 text-[11px] font-black text-white">
                        已選 {selected.length}/{openBranches.length} 間
                      </span>
                      <span className="text-[11px] font-bold text-slate-500">
                        所選在地宣傳 {localOnCount} 間・每日 {fmt(selected.reduce((a, bid) => a + branchPromoCost(bid), 0))}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="快速選擇分店">
                      <button type="button" className={quickBtn}
                        aria-label="全選所有已開幕分店做宣傳管理"
                        onClick={() => setPromoSelected(openBranches.map((b) => b.id))}>全選已開分店</button>
                      <button type="button" className={quickBtn}
                        aria-label="清除宣傳管理已勾選的分店"
                        onClick={() => setPromoSelected([])}>清除</button>
                      <button type="button" className={quickBtn}
                        aria-label="反選宣傳管理分店勾選"
                        onClick={() => setPromoSelected(openBranches.filter((b) => !selectedSet.has(b.id)).map((b) => b.id))}>反選</button>
                      <button type="button" className={quickBtn}
                        aria-label="只選目前沒有任何宣傳的分店"
                        onClick={() => setPromoSelected(openBranches.filter((b) => !hasAnyPromo(b.id)).map((b) => b.id))}>只選未宣傳</button>
                      <button type="button" className={quickBtn}
                        aria-label={`只選目前所在的${BRANCHES.find((b) => b.id === g.branchId)?.city ?? ""}店`}
                        onClick={() => setPromoSelected([g.branchId])}>只選本店</button>
                    </div>
                    {(["台灣", "亞洲", "歐洲", "中東・非洲", "大洋洲", "美洲"] as const).map((region) => {
                      const inRegion = openBranches.filter((b) => b.region === region);
                      if (!inRegion.length) return null;
                      const regionSelected = inRegion.filter((b) => selectedSet.has(b.id)).length;
                      return (
                        <div key={region} className="mt-2.5">
                          <div className="flex items-center gap-2">
                            <h4 className="text-xs font-black text-[#4c1d95]">{region}</h4>
                            <span className="text-[11px] font-bold text-slate-500">{regionSelected}/{inRegion.length} 已選</span>
                            <button type="button"
                              aria-label={`${regionSelected === inRegion.length ? "取消勾選" : "勾選"}${region}全部分店做宣傳管理`}
                              onClick={() => setPromoSelected(regionSelected === inRegion.length
                                ? selected.filter((bid) => !inRegion.some((b) => b.id === bid))
                                : [...new Set([...selected, ...inRegion.map((b) => b.id)])])}
                              className="rounded-full bg-[#ede9fe] px-2 py-0.5 text-[11px] font-black text-[#5b21b6]">
                              {regionSelected === inRegion.length ? "取消全選" : "全選此地區"}
                            </button>
                          </div>
                          <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                            {inRegion.map((b) => {
                              const on = selectedSet.has(b.id);
                              const statuses = [
                                branchSetting(b.id).promo && "在地",
                                promoActive("tv", b.id) > 0 && "電視",
                                promoActive("internet", b.id) > 0 && "網路",
                                promoActive("billboard", b.id) > 0 && "廣告牌",
                                activeEndorsements(b.id).length > 0 && `代言×${activeEndorsements(b.id).length}`,
                              ].filter(Boolean) as string[];
                              return (
                                <button key={b.id} type="button" aria-pressed={on}
                                  aria-label={`${on ? "取消勾選" : "勾選"}${b.city}店做宣傳管理${statuses.length ? `，目前宣傳：${statuses.join("、")}` : "，目前無宣傳"}`}
                                  onClick={() => togglePromoBranch(b.id)}
                                  className={`min-h-11 rounded-2xl px-2.5 py-2 text-left ring-1 ${on
                                    ? "bg-[#7c3aed] text-white ring-[#7c3aed]"
                                    : "bg-white text-slate-700 ring-slate-200"}`}>
                                  <span className="flex items-center gap-1 text-sm font-black">
                                    <span aria-hidden="true">{on ? "☑" : "☐"}</span>{b.city}店
                                    {b.id === g.branchId && (
                                      <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-black ${on ? "bg-white text-[#5b21b6]" : "bg-[#17171c] text-white"}`}>本店</span>
                                    )}
                                  </span>
                                  <span className={`block text-[10px] font-bold leading-tight ${on ? "text-[#ede9fe]" : "text-slate-400"}`}>
                                    {statuses.length ? `宣傳中：${statuses.join("・")}` : "無宣傳"}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                    <div className="mt-3 grid grid-cols-2 gap-1.5">
                      <button type="button" disabled={!selected.length}
                        aria-label={`開啟所選 ${selected.length} 間分店的在地宣傳，費用依分店規模計算`}
                        onClick={() => setLocalPromoForSelection(true)}
                        className="rounded-2xl bg-[#7c3aed] px-2 py-2.5 text-sm font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
                        開啟所選在地宣傳
                        <span className="block text-[10px] font-bold opacity-85">最多 +28%・每日 {fmt(selected.reduce((a, id) => a + promoCostQuote(id), 0))}</span>
                      </button>
                      <button type="button" disabled={!selected.length}
                        aria-label={`關閉所選 ${selected.length} 間分店的在地宣傳`}
                        onClick={() => setLocalPromoForSelection(false)}
                        className="rounded-2xl bg-white px-2 py-2.5 text-sm font-black text-slate-600 ring-1 ring-slate-300 disabled:bg-slate-100 disabled:text-slate-400">
                        關閉所選在地宣傳
                        <span className="block text-[10px] font-bold opacity-80">停止每日成本</span>
                      </button>
                      <button type="button" disabled={!selected.length || g.money < endorseTotal}
                        aria-label={`批次簽約或續約所選 ${selected.length} 間分店的全部當地代言人七天，總花費 ${fmt(endorseTotal)}`}
                        onClick={signEndorsementsForSelection}
                        className="col-span-2 rounded-2xl bg-[#db2777] px-2 py-2.5 text-sm font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
                        批次簽約／續約所選分店全部代言人（7 天）{selected.length ? `・${fmt(endorseTotal)}` : ""}
                        <span className="block text-[10px] font-bold opacity-85">每店當地明星全員多選同時代言；已有合約各自續約 7 天</span>
                      </button>
                    </div>
                    {!selected.length && (
                      <p className="mt-2 text-xs font-bold text-[#b45309]">尚未勾選任何分店：先勾選分店，下方投放按鈕才會啟用。</p>
                    )}
                  </section>
                  {(() => {
                    // 代言人依地區城市選擇：先依地區點城市，再勾選該城市
                    // 當地人氣明星（每城名單不同），不必前往該分店。
                    const branch = BRANCHES.find(
                      (b) => b.id === endorseBranchId && g.branches.includes(b.id))
                      ?? BRANCHES.find((b) => b.id === g.branchId) ?? BRANCHES[0]!;
                    const current = activeEndorsements(branch.id);
                    const cost = endorsementCost(branch);
                    const localCelebs = celebritiesFor(branch.id);
                    const picked = localCelebs.filter((c) => celebSelected.includes(`${branch.id}:${c.name}`));
                    const pickedCost = cost * picked.length;
                    const others = g.branches.filter((id) => id !== branch.id && activeEndorsements(id).length > 0);
                    const allGroups = pickedEndorsementGroups();
                    const allCount = allGroups.reduce((n, gr) => n + gr.celebs.length, 0);
                    const allCost = allGroups.reduce(
                      (sum, gr) => sum + endorsementCost(gr.branch) * gr.celebs.length, 0);
                    const toggleCeleb = (name: string) => {
                      const key = `${branch.id}:${name}`;
                      setCelebSelected((prev) => prev.includes(key)
                        ? prev.filter((k) => k !== key)
                        : [...prev, key]);
                    };
                    return (
                      <section aria-label="明星代言依地區城市選擇當地人氣明星" className="rounded-3xl bg-[#fdf2f8] p-4 ring-1 ring-[#fbcfe8]">
                        <h3 className="flex items-center gap-1.5 font-black text-[#831843]">
                          <Star size={18} />明星代言（依地區城市選當地人氣明星・可多選）
                        </h3>
                        <p className="mt-1 text-xs font-bold leading-relaxed text-slate-600">
                          重點：<b>依地區選城市 → 勾選該城當地明星</b>（每城名單不同，可多選、可跨城市一次簽約）。
                          每位 7 天：客流 +18%、收入 +12%（上限 +54%／+36%）。
                        </p>
                        {(["台灣", "亞洲", "歐洲", "中東・非洲", "大洋洲", "美洲"] as const).map((region) => {
                          const inRegion = openBranches.filter((b) => b.region === region);
                          if (!inRegion.length) return null;
                          return (
                            <div key={region} className="mt-2.5">
                              <h4 className="text-xs font-black text-[#9d174d]">
                                {region}地區（{inRegion.length} 間已開分店）
                              </h4>
                              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                                {inRegion.map((b) => {
                                  const on = b.id === branch.id;
                                  const stars = celebritiesFor(b.id);
                                  const active = activeEndorsements(b.id);
                                  const ticked = stars.filter(
                                    (c) => celebSelected.includes(`${b.id}:${c.name}`)).length;
                                  return (
                                    <button key={b.id} type="button" aria-pressed={on}
                                      aria-label={`選擇${region}地區${b.city}店挑選當地代言人，當地明星：${stars.map((c) => c.name).join("、")}${active.length ? `，目前代言中 ${active.length} 位` : "，目前未簽約"}`}
                                      onClick={() => setEndorseBranchId(b.id)}
                                      className={`min-h-11 rounded-2xl px-2.5 py-2 text-left ring-1 ${on
                                        ? "bg-[#db2777] text-white ring-[#db2777]"
                                        : "bg-white text-slate-700 ring-[#fbcfe8]"}`}>
                                      <span className="flex flex-wrap items-center gap-1 text-sm font-black">
                                        {b.city}店・{b.country}
                                        {b.id === g.branchId && (
                                          <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-black ${on ? "bg-white text-[#9d174d]" : "bg-[#17171c] text-white"}`}>本店</span>
                                        )}
                                        {ticked > 0 && (
                                          <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-black ${on ? "bg-white text-[#9d174d]" : "bg-[#db2777] text-white"}`}>已勾 {ticked} 位</span>
                                        )}
                                      </span>
                                      <span className={`block text-[10px] font-bold leading-tight ${on ? "text-[#fce7f3]" : "text-slate-400"}`}>
                                        當地明星：{stars.map((c) => c.name).join("、")}
                                        {active.length ? `・代言中×${active.length}` : "・未簽約"}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                        <h4 className="mt-3.5 border-t border-[#fbcfe8] pt-3 font-black text-[#831843]">
                          {branch.region}・{branch.country}{branch.city}店當地人氣明星
                        </h4>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          勾選{branch.city}店的當地明星簽約（可多選，每位 7 天 {fmt(cost)}）。
                          {current.length
                            ? <>目前代言中 {current.length} 位：{current.map((e) => <span key={e.celebrity}><b>{e.celebrity}</b> 代言「{e.product}」到第 {e.untilDay} 天；</span>)}</>
                            : `${branch.city}店目前還沒有代言人，勾選當地明星簽約吧（可多選）。`}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={`快速選擇${branch.city}店代言人`}>
                          <button type="button"
                            aria-label={`全選${branch.city}店全部當地代言人`}
                            onClick={() => setCelebSelected((prev) => [...new Set([...prev, ...localCelebs.map((c) => `${branch.id}:${c.name}`)])])}
                            className="rounded-full bg-white px-3 py-1.5 text-xs font-black text-[#9d174d] ring-1 ring-[#fbcfe8]">
                            全選{branch.city}當地代言人（{localCelebs.length} 位）
                          </button>
                          <button type="button"
                            aria-label={`清除${branch.city}店已勾選的代言人`}
                            onClick={() => setCelebSelected((prev) => prev.filter((k) => !k.startsWith(`${branch.id}:`)))}
                            className="rounded-full bg-white px-3 py-1.5 text-xs font-black text-[#9d174d] ring-1 ring-[#fbcfe8]">
                            清除勾選
                          </button>
                          <span className="rounded-full bg-[#db2777] px-2.5 py-1.5 text-[11px] font-black text-white">
                            {branch.city}店已選 {picked.length}/{localCelebs.length} 位
                            {allCount > picked.length ? `・跨城市共勾 ${allCount} 位` : ""}
                          </span>
                        </div>
                        <div className="mt-2.5 flex flex-col gap-2">
                          {localCelebs.map((celeb) => {
                            const on = celebSelected.includes(`${branch.id}:${celeb.name}`);
                            const contract = current.find((e) => e.celebrity === celeb.name);
                            return (
                            <button key={celeb.name} type="button" aria-pressed={on}
                              aria-label={`${on ? "取消勾選" : "勾選"}${celeb.name}為${branch.city}店代言人${contract ? `，目前代言中到第 ${contract.untilDay} 天` : ""}`}
                              onClick={() => toggleCeleb(celeb.name)}
                              className={`flex items-center gap-3 rounded-2xl p-3 text-left shadow-sm ring-2 ${on ? "bg-[#fdf2f8] ring-[#db2777]" : "bg-white ring-transparent"}`}>
                              <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-sm font-black ${on ? "bg-[#db2777] text-white" : "bg-white text-slate-400 ring-1 ring-slate-300"}`}>
                                {on ? "✓" : ""}
                              </span>
                              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-base font-black text-white"
                                style={{ background: celeb.color }} aria-hidden="true">
                                {celeb.name.slice(0, 1)}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block font-black text-slate-800">
                                  {celeb.name}
                                  <span className="ml-1.5 rounded-full bg-[#fdf2f8] px-2 py-0.5 text-[10px] font-black text-[#db2777]">
                                    {branch.city}當地人氣・{celeb.kind}・{celeb.gender}
                                  </span>
                                  {contract && (
                                    <span className="ml-1 rounded-full bg-[#db2777] px-2 py-0.5 text-[10px] font-black text-white">代言中・到第 {contract.untilDay} 天</span>
                                  )}
                                </span>
                                <span className="block text-xs leading-relaxed text-slate-500">
                                  代言商品：{celeb.product}<br />「{celeb.slogan}」・{contract ? "續約" : "簽約"} 7 天 {fmt(cost)}
                                </span>
                              </span>
                            </button>
                            );
                          })}
                        </div>
                        <button type="button" disabled={!picked.length || g.money < pickedCost}
                          aria-label={picked.length
                            ? `簽約或續約所選 ${picked.length} 位代言人${picked.map((c) => c.name).join("、")}為${branch.city}店代言七天，總花費 ${fmt(pickedCost)}`
                            : `先勾選${branch.city}店代言人再簽約`}
                          onClick={() => signSelectedEndorsements(branch, picked)}
                          className="mt-2.5 w-full rounded-2xl bg-[#db2777] px-3 py-3 text-sm font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
                          {picked.length
                            ? `簽約／續約${branch.city}店所選 ${picked.length} 位代言人（7 天）・${fmt(pickedCost)}`
                            : `先勾選${branch.city}店代言人（可多選）`}
                          <span className="block text-[10px] font-bold opacity-85">
                            {picked.length ? picked.map((c) => c.name).join("＋") : "點上方其他城市，可換城市挑當地明星"}
                          </span>
                        </button>
                        {allGroups.length > 1 && (
                          <button type="button" disabled={g.money < allCost}
                            aria-label={`一次簽約或續約跨城市勾選的全部 ${allCount} 位當地代言人，涵蓋 ${allGroups.map((gr) => gr.branch.city).join("、")}，總花費 ${fmt(allCost)}`}
                            onClick={signAllPickedEndorsements}
                            className="mt-1.5 w-full rounded-2xl bg-[#831843] px-3 py-3 text-sm font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
                            一次簽約跨城市勾選的全部 {allCount} 位代言人・{fmt(allCost)}
                            <span className="block text-[10px] font-bold opacity-85">
                              {allGroups.map((gr) => `${gr.branch.city}：${gr.celebs.map((c) => c.name).join("＋")}`).join("；")}
                            </span>
                          </button>
                        )}
                        {others.length > 0 && (
                          <p className="mt-2 text-[11px] font-bold leading-relaxed text-[#9d174d]">
                            其他分店代言中：{others.map((id) => {
                              const city = BRANCHES.find((b) => b.id === id)?.city ?? id;
                              return `${city}店 ${activeEndorsements(id).map((e) => `${e.celebrity}（到第 ${e.untilDay} 天）`).join("＋")}`;
                            }).join("、")}。
                          </p>
                        )}
                      </section>
                    );
                  })()}
                  {PROMOS.map((def) => {
                    const running = selected.filter((bid) => promoActive(def.id, bid) > 0);
                    const latestUntil = running.reduce((max, bid) => Math.max(max, promoActive(def.id, bid)), 0);
                    const totalCost = mediaCost(def.cost, g.branches.length) * selected.length;
                    const Icon = def.icon;
                    return (
                      <div key={def.id} className={`flex items-center gap-3 rounded-2xl p-3.5 shadow-sm ${running.length ? "bg-[#ede9fe]" : "bg-white"}`}>
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#7c3aed] text-white">
                          <Icon size={21} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="font-black text-slate-800">{def.name}
                            {running.length > 0 && <span className="ml-1.5 rounded-full bg-[#7c3aed] px-2 py-0.5 text-[10px] font-black text-white">所選 {running.length} 間宣傳中・最晚到第 {latestUntil} 天</span>}
                          </div>
                          <p className="text-xs leading-relaxed text-slate-500">{def.desc}・每間 {def.days} 天・每間 {fmt(mediaCost(def.cost, g.branches.length))}（分店越多越貴）</p>
                        </div>
                        <button type="button" disabled={!selected.length || g.money < totalCost}
                          aria-label={`${running.length ? "延長" : "投放"}${def.name}到所選 ${selected.length} 間分店，總花費 ${fmt(totalCost)}`}
                          onClick={() => buyPromo(def.id)}
                          className="shrink-0 rounded-xl bg-[#7c3aed] px-3 py-2.5 text-sm font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
                          {selected.length ? `${running.length ? "延長" : "投放"}所選 ${selected.length} 間 ${fmt(totalCost)}` : "先勾選分店"}
                        </button>
                      </div>
                    );
                  })}
                  <div className="rounded-2xl bg-[#fff8d6] p-3.5 text-sm leading-relaxed text-[#7c4a03]">
                    目前客流量約 <b>{footfall().toFixed(1)} 人/分鐘</b>。
                    {g.mediaScore > 0 ? `神秘顧客媒體評分 ${g.mediaScore} 星，口碑效應${g.mysteryBuffUntilDay >= g.day ? `進行中（客流 ${g.mysteryBuffMult >= 1 ? "+" : ""}${Math.round((g.mysteryBuffMult - 1) * 100)}%）` : "已結束"}。` : "神秘顧客還沒來評鑑，宣傳做得好、服務到位，媒體評分會更好。"}
                  </div>
                  <button type="button" aria-label="邀請神秘顧客進店評鑑"
                    disabled={Boolean(mystery)}
                    onClick={() => { closePanel(); startMysteryVisit(true); }}
                    className="flex items-center justify-center gap-2 rounded-2xl bg-[#1f2937] py-3.5 font-black text-[#f7c948] disabled:opacity-50">
                    <Eye size={18} />邀請神秘顧客進店評鑑
                  </button>
                </div>
                );
              })()}
              {panel === "delivery" && (() => {
                const branch = BRANCHES.find((b) => b.id === g.branchId) ?? BRANCHES[0]!;
                // 到府送貨完成後訂單不再顯示，列表只留待出車與送貨中。
                const orders = g.deliveryOrders.filter(
                  (o) => o.branchId === g.branchId && o.status !== "delivered");
                const pending = orders.filter((o) => o.status === "pending");
                const loaded = orders.filter((o) => o.status === "loaded");
                const batchCount = Math.min(DELIVERY_BATCH_MAX, pending.length);
                const drivers = roleOnDuty("driver");
                const prod = INITIAL_PRODUCTS.find((x) => x.id === deliveryForm.productId) ?? INITIAL_PRODUCTS[0]!;
                const amount = prod.price * deliveryForm.qty;
                const fee = amount >= DELIVERY_FREE_OVER ? 0 : DELIVERY_FEE;
                const otherPending = g.deliveryOrders.filter(
                  (o) => o.branchId !== g.branchId && o.status !== "delivered").length;
                const statusChip = (o: DeliveryOrder) => (
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                    o.status === "pending" ? "bg-[#fef3c7] text-[#92400e]"
                    : "bg-[#ffe4ef] text-[#17171c]"}`}>
                    {o.status === "pending" ? "待出車" : `已裝車・${o.driverName ?? "司機"}送貨中${o.batchId ? "・集中運輸" : ""}`}
                  </span>
                );
                return (
                  <div className="flex flex-col gap-3">
                    <p className="text-sm leading-relaxed text-slate-600">
                      重點：網購／現場訂單送貨到付，滿 {fmt(DELIVERY_FREE_OVER)} 免運（一般 {fmt(DELIVERY_FEE)}）。
                    </p>
                    <div className="rounded-2xl bg-[#fff7fa] p-3.5 ring-1 ring-[#bfdbfe]">
                      <div className="flex items-center gap-1.5 text-sm font-black text-[#17171c]">
                        <Truck size={17} />送貨暫存倉庫・商標貨車車隊
                      </div>
                      <div className="mt-1">
                        <ExpandableText label="送貨車隊說明" className="text-xs leading-relaxed text-slate-600"
                          text={`待出車 ${pending.length} 張・送貨中 ${loaded.length} 張（完成訂單不再顯示；全公司累計送達 ${g.deliveryStats.completed} 張、貨到付款收款 ${fmt(g.deliveryStats.codCollected)}、集中運輸 ${g.deliveryStats.batchRuns} 車次、累計省運輸成本 ${fmt(g.deliveryStats.transportSaved)}）。${drivers.length ? `貨車司機 ${drivers.map((d) => d.name).join("、")} 值班中，可以裝車出發。` : "目前沒有貨車司機值班，請到員工面板把貨車司機排入早班或晚班。"}${otherPending > 0 ? `其他分店還有 ${otherPending} 張訂單待處理，前往該分店派車。` : ""}`} />
                      </div>
                      <div className="mt-2 flex gap-1.5">
                        <button type="button" aria-label="前往網上購物送貨到付服務區"
                          onClick={() => { sceneRef.current?.teleport(79.5, 56); closePanel(); toast("前往收銀出口旁的送貨服務區，靠近櫃台按體驗辦理送貨。"); }}
                          className="flex-1 rounded-xl bg-[#17171c] py-2.5 text-sm font-black text-white">
                          前往送貨服務區
                        </button>
                        <button type="button" aria-label="前往出口旁送貨暫存倉庫"
                          onClick={() => { sceneRef.current?.teleportFacing(102, 86, Math.atan2(-(126 - 102), -(52 - 86))); closePanel(); toast("前往送貨暫存倉庫區，站在車道外看倉庫與 4 台商標貨車（畫面不重疊）。"); }}
                          className="flex-1 rounded-xl bg-[#17171c] py-2.5 text-sm font-black text-white">
                          前往暫存倉庫
                        </button>
                      </div>
                    </div>
                    <section aria-label="一鍵集中運輸" className="rounded-3xl bg-[#17171c] p-4 text-white shadow-sm">
                      <h3 className="flex items-center gap-1.5 font-black">
                        <Truck size={18} className="text-[#f5c542]" />一鍵集中運輸（滿 {DELIVERY_BATCH_MIN} 張・最多 {DELIVERY_BATCH_MAX} 張一台車）
                      </h3>
                      <div className="mt-1.5">
                        <ExpandableText dark label="集中運輸說明" className="text-xs leading-relaxed text-white/80"
                          text={`累積滿 ${DELIVERY_BATCH_MIN} 張訂單排同一台車依序送貨到府，節省運輸成本：逐張派車每趟 ${fmt(DELIVERY_TRIP_COST)}，集中一車只要 ${fmt(deliveryBatchCost(Math.max(DELIVERY_BATCH_MIN, batchCount)))}${batchCount >= DELIVERY_BATCH_MIN ? `（${batchCount} 張逐張送要 ${fmt(deliverySeparateCost(batchCount))}，這一車省 ${fmt(deliverySeparateCost(batchCount) - deliveryBatchCost(batchCount))}）` : `（目前待出車 ${pending.length}/${DELIVERY_BATCH_MIN} 張，還差 ${DELIVERY_BATCH_MIN - pending.length} 張）`}。超過 ${DELIVERY_BATCH_MAX} 張的部分留待下一車。送達完成後訂單直接移除，不再顯示。`} />
                      </div>
                      <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-white/15" aria-label={`集中運輸累積進度 ${Math.min(pending.length, DELIVERY_BATCH_MAX)} / ${DELIVERY_BATCH_MAX} 張`}>
                        <div className="h-full rounded-full bg-[#f5c542]"
                          style={{ width: `${Math.min(100, (pending.length / DELIVERY_BATCH_MAX) * 100)}%` }} />
                      </div>
                      <div className="mt-1 flex justify-between text-[11px] font-bold text-white/70">
                        <span>待出車 {pending.length} 張</span>
                        <span>{pending.length >= DELIVERY_BATCH_MIN ? `可集中出車 ${batchCount} 張` : `滿 ${DELIVERY_BATCH_MIN} 張可集中出車`}</span>
                      </div>
                      <button type="button"
                        disabled={pending.length < DELIVERY_BATCH_MIN || !drivers.length}
                        aria-label={pending.length < DELIVERY_BATCH_MIN
                          ? `集中運輸需累積滿 ${DELIVERY_BATCH_MIN} 張，目前 ${pending.length} 張`
                          : !drivers.length ? "沒有貨車司機值班，無法集中出車"
                          : `一鍵集中運輸：${batchCount} 張訂單排一台車送貨，運輸成本 ${fmt(deliveryBatchCost(batchCount))}，省 ${fmt(deliverySeparateCost(batchCount) - deliveryBatchCost(batchCount))}`}
                        onClick={dispatchBatchDelivery}
                        className="mt-3 flex min-h-12 w-full items-center justify-center gap-1.5 rounded-2xl bg-[#f5c542] py-3 font-black text-[#17171c] disabled:bg-white/20 disabled:text-white/50">
                        <Truck size={18} />
                        {pending.length < DELIVERY_BATCH_MIN
                          ? `累積中 ${pending.length}/${DELIVERY_BATCH_MIN} 張，滿了可一鍵集中運輸`
                          : !drivers.length ? "無司機值班，無法集中出車"
                          : `一鍵集中運輸 ${batchCount} 張一台車・省 ${fmt(deliverySeparateCost(batchCount) - deliveryBatchCost(batchCount))}`}
                      </button>
                      {loaded.length > 0 && (
                        <button type="button"
                          aria-label={`整車送達：一次完成 ${loaded.length} 張送貨中訂單並移除`}
                          onClick={completeBatchDelivery}
                          className="mt-2 flex min-h-12 w-full items-center justify-center gap-1.5 rounded-2xl bg-[#0a7a5c] py-3 font-black text-white">
                          整車送達簽收 {loaded.length} 張（完成後不再顯示）
                        </button>
                      )}
                    </section>
                    <section aria-label="建立送貨訂單" className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
                      <h3 className="font-black text-[#17171c]">建立送貨訂單</h3>
                      <div className="mt-2 grid grid-cols-2 gap-1.5" role="group" aria-label="選擇購物方式">
                        {([["online", "網上購物"], ["instore", "現場購物送貨"]] as const).map(([ch, label]) => (
                          <button key={ch} type="button" aria-pressed={deliveryForm.channel === ch}
                            aria-label={`購物方式：${label}`}
                            onClick={() => setDeliveryForm({ ...deliveryForm, channel: ch })}
                            className={`rounded-xl py-2.5 text-sm font-black ${deliveryForm.channel === ch ? "bg-[#17171c] text-white" : "bg-[#ffe4ef] text-[#17171c]"}`}>
                            {label}
                          </button>
                        ))}
                      </div>
                      <label className="mt-2.5 block text-xs font-black text-slate-600">
                        選擇商品
                        <select aria-label="選擇送貨商品" value={deliveryForm.productId}
                          onChange={(e) => setDeliveryForm({ ...deliveryForm, productId: e.target.value })}
                          className="mt-1 min-h-11 w-full rounded-2xl bg-slate-50 px-3 py-2.5 text-sm font-black text-slate-800 ring-1 ring-slate-200">
                          {INITIAL_PRODUCTS.map((x) => (
                            <option key={x.id} value={x.id}>
                              {x.name}・{fmt(x.price)}・庫存 {g.stock[x.id] ?? 0}
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                        <label className="text-xs font-black text-slate-600">
                          數量
                          <select aria-label="選擇送貨數量" value={deliveryForm.qty}
                            onChange={(e) => setDeliveryForm({ ...deliveryForm, qty: Number(e.target.value) })}
                            className="mt-1 min-h-11 w-full rounded-2xl bg-slate-50 px-3 py-2.5 text-sm font-black text-slate-800 ring-1 ring-slate-200">
                            {[1, 2, 3].map((n) => <option key={n} value={n}>{n} 件</option>)}
                          </select>
                        </label>
                        <div className="text-xs font-black text-slate-600">
                          付款方式
                          <div className="mt-1 grid grid-cols-2 gap-1.5" role="group" aria-label="選擇付款方式">
                            <button type="button" aria-pressed={deliveryForm.cod}
                              aria-label="付款方式：貨到付款"
                              onClick={() => setDeliveryForm({ ...deliveryForm, cod: true })}
                              className={`min-h-11 rounded-2xl px-1 py-2 text-[13px] font-black ${deliveryForm.cod ? "bg-[#b45309] text-white" : "bg-[#ffedd5] text-[#9a3412]"}`}>
                              貨到付款
                            </button>
                            <button type="button" aria-pressed={!deliveryForm.cod}
                              aria-label={deliveryForm.channel === "online" ? "付款方式：線上付款" : "付款方式：櫃台付款"}
                              onClick={() => setDeliveryForm({ ...deliveryForm, cod: false })}
                              className={`min-h-11 rounded-2xl px-1 py-2 text-[13px] font-black ${!deliveryForm.cod ? "bg-[#0a7a5c] text-white" : "bg-[#dcfce7] text-[#166534]"}`}>
                              {deliveryForm.channel === "online" ? "線上付款" : "櫃台付款"}
                            </button>
                          </div>
                        </div>
                      </div>
                      <p className="mt-2 rounded-xl bg-[#f8fafc] px-3 py-2 text-xs font-bold leading-relaxed text-slate-600">
                        {prod.name} ×{deliveryForm.qty}・商品 {fmt(amount)}・送貨費 {fee === 0 ? "免費（滿額免運）" : fmt(fee)}
                        ・合計 {fmt(amount + fee)}{deliveryForm.cod ? "，送達時由司機收款" : "，下單即入帳，今天打烊轉成現金"}。
                      </p>
                      <button type="button"
                        aria-label={`建立${deliveryForm.channel === "online" ? "網上購物" : "現場購物送貨"}訂單：${prod.name} ${deliveryForm.qty} 件，合計 ${fmt(amount + fee)}${deliveryForm.cod ? "，貨到付款" : ""}`}
                        disabled={(g.stock[prod.id] ?? 0) < deliveryForm.qty}
                        onClick={createDeliveryOrder}
                        className="mt-2.5 w-full rounded-2xl bg-[#17171c] py-3 font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
                        {(g.stock[prod.id] ?? 0) < deliveryForm.qty ? "庫存不足，請先補貨" : "建立送貨訂單・送往暫存倉庫"}
                      </button>
                      {g.cart.length > 0 && (
                        <button type="button" aria-label={`把推車 ${g.cart.length} 件商品改成現場購物送貨到付，合計 ${fmt(cartTotal())}`}
                          onClick={cartToDelivery}
                          className="mt-2 w-full rounded-2xl bg-[#b45309] py-3 font-black text-white">
                          把推車 {g.cart.length} 件改送貨到付・{fmt(cartTotal())}
                        </button>
                      )}
                    </section>
                    <section aria-label="送貨訂單列表" className="flex flex-col gap-2">
                      <h3 className="font-black text-[#17171c]">{branch.city}店待處理送貨訂單（{orders.length} 張）</h3>
                      {orders.length === 0 ? (
                        <p className="rounded-2xl bg-white p-4 text-center text-sm font-bold text-slate-500 shadow-sm">
                          還沒有送貨訂單。建立一張網上購物或現場送貨到付訂單，或等網上客人下單進來。
                        </p>
                      ) : orders.map((o) => (
                        <article key={o.id} aria-label={`送貨訂單：${o.productName}，${o.status === "pending" ? "待出車" : "送貨中"}`}
                          className="rounded-2xl bg-white p-3.5 shadow-sm">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-black text-slate-800">{o.productName} ×{o.qty}</span>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${o.channel === "online" ? "bg-[#e0e7ff] text-[#3730a3]" : "bg-[#ffedd5] text-[#9a3412]"}`}>
                              {o.channel === "online" ? "網上購物" : "現場購物"}
                            </span>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${o.cod ? "bg-[#fef3c7] text-[#92400e]" : "bg-[#dcfce7] text-[#166534]"}`}>
                              {o.cod ? "貨到付款" : "已付款"}
                            </span>
                            {statusChip(o)}
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-slate-500">
                            {o.customer}・{o.address}・第 {o.day} 天下單
                            <br />商品 {fmt(o.amount)}・送貨費 {o.fee === 0 ? "免費" : fmt(o.fee)}・合計 {fmt(o.amount + o.fee)}
                          </p>
                          {o.status === "pending" && (
                            <button type="button" disabled={!drivers.length}
                              aria-label={drivers.length
                                ? `派貨車司機 ${drivers[0]!.name} 從暫存倉庫裝車出發送「${o.productName}」`
                                : "沒有貨車司機值班，無法出車"}
                              onClick={() => dispatchDeliveryOrder(o.id)}
                              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#17171c] py-2.5 text-sm font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
                              <Truck size={16} />{drivers.length ? `裝車出發（司機 ${drivers[0]!.name}）` : "無司機值班，無法出車"}
                            </button>
                          )}
                          {o.status === "loaded" && (
                            <button type="button"
                              aria-label={`確認送達「${o.productName}」${o.cod ? `並收取貨到付款 ${fmt(o.amount + o.fee)}` : "並簽收"}`}
                              onClick={() => completeDeliveryOrder(o.id)}
                              className="mt-2 w-full rounded-xl bg-[#0a7a5c] py-2.5 text-sm font-black text-white">
                              送達簽收{o.cod ? `・收貨到付款 ${fmt(o.amount + o.fee)}` : ""}
                            </button>
                          )}
                        </article>
                      ))}
                    </section>
                  </div>
                );
              })()}
              {panel === "cart" && (
                <div className="flex flex-col gap-2.5">
                  {!g.hasCart ? (
                    <div className="rounded-2xl bg-white p-4 text-center shadow-sm">
                      <ShoppingCart size={36} className="mx-auto text-[#17171c]" />
                      <p className="mt-2 text-sm leading-relaxed text-slate-600">
                        你還沒取用推車。到入口迎賓區的購物車區，靠近推車按「體驗」取用，
                        就能實際推著推車在賣場取商品購物。
                      </p>
                      <button type="button" aria-label="前往入口購物車區"
                        onClick={() => { sceneRef.current?.teleport(-82.5, 55.5); closePanel(); toast("前往入口購物車區，靠近推車按體驗取用。"); }}
                        className="mt-3 w-full rounded-2xl bg-[#17171c] py-3 font-black text-white">
                        前往購物車區
                      </button>
                      <button type="button" aria-label="直接取用推車"
                        onClick={() => { takeCart(); }}
                        className="mt-2 w-full rounded-2xl bg-[#0a7a5c] py-3 font-black text-white">
                        直接取用推車
                      </button>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm leading-relaxed text-slate-600">
                        推著推車走到商品旁按「體驗」，在彈窗選「放入推車」。裝滿後推到收銀區，
                        靠近收銀台體驗結帳，或在這裡直接結帳。錢包 {fmt(g.wallet)}。
                      </p>
                      {g.cart.length === 0 ? (
                        <p className="rounded-2xl bg-white p-4 text-center text-sm font-bold text-slate-500 shadow-sm">
                          推車是空的，去賣場取商品吧！
                        </p>
                      ) : g.cart.map((pid, idx) => {
                        const prod = INITIAL_PRODUCTS.find((x) => x.id === pid)!;
                        return (
                          <div key={`${pid}-${idx}`} className="flex items-center gap-2.5 rounded-2xl bg-white px-3.5 py-2.5 shadow-sm">
                            <ShoppingCart size={17} className="shrink-0 text-[#0a7a5c]" />
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-bold leading-snug text-slate-800">{prod.name}</div>
                              <div className="text-xs text-slate-500">{prod.category}・{fmt(prod.price)}</div>
                            </div>
                            <button type="button" aria-label={`把${prod.name}放回貨架`}
                              onClick={() => {
                                g.cart = g.cart.filter((_, i) => i !== idx);
                                syncCartScene();
                                toast(`「${prod.name}」放回貨架了。`);
                                saveSoon(); bump();
                              }}
                              className="shrink-0 rounded-xl bg-slate-100 px-2.5 py-2 text-xs font-black text-slate-600">
                              放回去
                            </button>
                          </div>
                        );
                      })}
                      <div className="rounded-2xl bg-[#dcfce7] p-3.5 text-sm font-black text-[#166534]">
                        合計 {fmt(cartTotal())}・錢包 {fmt(g.wallet)}{g.wallet < cartTotal() ? "（不足，請領取購物金）" : ""}
                      </div>
                      <button type="button" aria-label="領取購物金一萬元（從店家資金撥付）"
                        disabled={g.money < 10000}
                        onClick={() => { g.money -= 10000; g.wallet += 10000; toast(`領取購物金 A$10,000，錢包現在 ${fmt(g.wallet)}。`); saveSoon(); bump(); }}
                        className="rounded-2xl bg-slate-100 py-3 font-black text-slate-700 disabled:opacity-50">
                        領取購物金 A$10,000（店家資金撥付）
                      </button>
                      <button type="button" aria-label={`推車結帳，合計 ${fmt(cartTotal())}`}
                        disabled={!g.cart.length || g.wallet < cartTotal()}
                        onClick={() => { checkoutCart(); }}
                        className="rounded-2xl bg-[#0a7a5c] py-3.5 font-black text-white shadow disabled:bg-slate-300 disabled:text-slate-500">
                        到收銀區結帳・{fmt(cartTotal())}
                      </button>
                      <button type="button" aria-label="歸還推車"
                        onClick={() => { returnCart(); if (!g.cart.length) closePanel(); }}
                        className="rounded-2xl bg-slate-100 py-3 font-black text-slate-600">
                        歸還推車
                      </button>
                    </>
                  )}
                </div>
              )}
              </PanelErrorBoundary>
            </div>
          </section>
        </div>
      )}

      {/* Experience popup: product instructions + effect, closable */}
      {experience && started && (
        <div className="absolute inset-x-0 bottom-40 z-30 flex justify-center px-3 sm:bottom-36" role="dialog" aria-label={`${experience.name}體驗說明`}>
          <div className="max-h-[64dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-white/97 p-5 shadow-2xl ring-2 ring-[#f5c542] backdrop-blur">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-black tracking-widest text-[#0a7a5c]">{experience.verb}・體驗中</div>
                <h2 className="text-lg font-black leading-snug text-[#17171c]">{experience.name}</h2>
              </div>
              <button type="button" aria-label="關閉體驗說明"
                onClick={() => { setExperience(null); sceneRef.current?.cancelPose(); }}
                className="flex h-10 shrink-0 items-center gap-1 rounded-full bg-slate-200 px-3 text-sm font-black text-slate-700">
                <X size={17} />關閉
              </button>
            </div>
            <div className="mt-2">
              <ExpandableText label="使用說明" className="text-sm leading-relaxed text-slate-700"
                text={`使用說明：${experience.instructions}`} />
            </div>
            <p className="mt-1.5 rounded-xl bg-[#fff8d6] px-3 py-2 text-sm font-bold leading-relaxed text-[#7c4a03]">
              體驗效果：{experience.effect}
            </p>
            {PRODUCT_OF[experience.id] && (() => {
              const pid = PRODUCT_OF[experience.id]!;
              const prod = INITIAL_PRODUCTS.find((x) => x.id === pid)!;
              const current = rated || g.ratings[pid] || 0;
              return (
                <div className="mt-3 rounded-2xl bg-slate-50 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-black text-slate-700">給這個商品評分</span>
                    <span className="text-xs font-bold text-slate-500">
                      {g.ratings[pid] ? `目前評分 ${g.ratings[pid]} 星・影響受歡迎程度` : "評分會影響受歡迎程度"}
                    </span>
                  </div>
                  <div className="mt-1.5 flex gap-1" role="group" aria-label="星級評分">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button key={star} type="button" aria-label={`評 ${star} 星`}
                        onClick={() => {
                          const firstRating = !g.ratings[pid];
                          g.ratings[pid] = star;
                          g.quests.counts.rating += 1;
                          setRated(star);
                          g.satisfaction = Math.max(0, Math.min(100, g.satisfaction + (firstRating ? (star - 3) * 0.7 : 0)));
                          if (firstRating) addXp(2);
                          toast(`你給「${prod.name}」${star} 星評價！${star >= 4 ? "商品人氣上升，客人更想買。" : star <= 2 ? "評價偏低，商品人氣下降。" : "評價中立。"}`);
                          beep(880 + star * 60, 0.12, "sine", 0.045);
                          saveSoon(); bump();
                        }}
                        className={`flex h-11 flex-1 items-center justify-center rounded-xl text-xl transition ${star <= current ? "bg-[#f5c542] text-[#7c2d12]" : "bg-white text-slate-300 ring-1 ring-slate-200"}`}>
                        ★
                      </button>
                    ))}
                  </div>
                  {mode === "customer" && (
                    <button type="button" aria-label={`購買${prod.name}，${fmt(prod.price)}`}
                      disabled={g.wallet < prod.price || (g.stock[pid] ?? 0) <= 0}
                      onClick={() => {
                        g.wallet -= prod.price;
                        bookStoreRevenue(prod.price);
                        g.stock[pid] = Math.max(0, (g.stock[pid] ?? 0) - 1);
                        g.bag = [...g.bag, prod.name].slice(-200);
                        g.totalSales += prod.price;
                        todayRef.current.sales += prod.price;
                        toast(`買下了「${prod.name}」${fmt(prod.price)}！錢包剩 ${fmt(g.wallet)}，店家營業額增加。`);
                        beep(1245, 0.12, "sine", 0.05);
                        saveSoon(); bump();
                      }}
                      className="mt-2.5 w-full rounded-xl bg-[#0a7a5c] py-2.5 font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
                      {(g.stock[pid] ?? 0) <= 0 ? "已售完" : g.wallet < prod.price ? `錢包不足（${fmt(prod.price)}）` : `買下它・${fmt(prod.price)}`}
                    </button>
                  )}
                </div>
              );
            })()}
            {(experience.id === "restaurantCounter" || experience.id === "restaurant" || experience.id === "driveThru") && (
              <div className="mt-3 rounded-2xl bg-[#fff7ed] p-3 ring-1 ring-[#fed7aa]">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-sm font-black text-[#9a3412]">
                    <UtensilsCrossed size={16} />{experience.id === "driveThru" ? "開車點餐・外帶得來速" : "排隊櫃檯點餐"}
                  </span>
                  <span className="text-xs font-bold text-slate-500">
                    廚師 {roleOnDuty("chef")[0]?.name ?? "未值班"}・服務員 {roleOnDuty("server")[0]?.name ?? "未值班"}
                  </span>
                </div>
                {meal && meal.stage !== "ready" ? (
                  <div className="mt-2.5" role="status" aria-label="排隊點餐進度">
                    <div className="flex justify-between text-xs font-black text-[#7c2d12]">
                      <span>{meal.channel === "drive"
                        ? meal.stage === "queue" ? `得來速車道排隊中（第 ${meal.queuePos} 台車）` : meal.stage === "order" ? "點餐機付款中" : `廚房製作外帶「${meal.name}」`
                        : meal.stage === "queue" ? `排隊中（第 ${meal.queuePos} 位）` : meal.stage === "order" ? "櫃檯點餐付款中" : `廚房製作「${meal.name}」`}</span>
                      <span>{Math.round(meal.progress)}%</span>
                    </div>
                    <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[#ffedd5]">
                      <div className="h-full bg-[#ea580c] transition-all" style={{ width: `${meal.progress}%` }} />
                    </div>
                    <div className="mt-1.5 flex justify-between text-[10px] font-bold text-slate-500">
                      <span className={meal.stage === "queue" ? "text-[#ea580c]" : ""}>1 {meal.channel === "drive" ? "車道排隊" : "排隊"}</span>
                      <span className={meal.stage === "order" ? "text-[#ea580c]" : ""}>2 點餐付款</span>
                      <span className={meal.stage === "cooking" ? "text-[#ea580c]" : ""}>3 廚房製作</span>
                      <span>4 {meal.channel === "drive" ? "取餐窗外帶" : "取餐"}</span>
                    </div>
                  </div>
                ) : meal?.stage === "ready" ? (
                  <p className="mt-2 rounded-xl bg-[#dcfce7] px-3 py-2 text-sm font-black text-[#166534]">
                    「{meal.name}」已{meal.channel === "drive" ? "外帶取餐，開車慢走！" : "取餐，坐下享用吧！"}
                  </p>
                ) : (
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    {MEAL_MENU.map((item) => (
                      <button key={item.id} type="button"
                        aria-label={`${experience.id === "driveThru" ? "開車點餐外帶" : "排隊點餐"}：${item.name}，${fmt(item.price)}`}
                        disabled={mode === "customer" && g.wallet < item.price}
                        onClick={() => joinMealQueue(item, experience.id === "driveThru" ? "drive" : "counter")}
                        className="rounded-xl bg-white px-3 py-2.5 text-left shadow-sm ring-1 ring-[#fed7aa] disabled:opacity-50">
                        <span className="block text-sm font-black text-slate-800">{item.name}</span>
                        <span className="block text-[11px] leading-snug text-slate-500">{item.desc}</span>
                        <span className="mt-0.5 block text-sm font-black text-[#b45309]">{fmt(item.price)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {(experience.id === "deliveryService" || experience.id === "deliveryWarehouse") && (() => {
              const orders = g.deliveryOrders.filter(
                (o) => o.branchId === g.branchId && o.status !== "delivered");
              const pending = orders.filter((o) => o.status === "pending");
              const loaded = orders.filter((o) => o.status === "loaded");
              const drivers = roleOnDuty("driver");
              return (
                <div className="mt-3 rounded-2xl bg-[#fff7fa] p-3 ring-1 ring-[#bfdbfe]">
                  <p className="flex items-center gap-1.5 text-sm font-black text-[#17171c]">
                    <Truck size={16} />{experience.id === "deliveryService"
                      ? "網上購物・現場購物送貨到付服務區"
                      : "送貨暫存倉庫・4 台商標貨車"}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    待出車 {pending.length} 張・送貨中 {loaded.length} 張・
                    {drivers.length ? `貨車司機 ${drivers.map((d) => d.name).join("、")} 值班中。` : "目前沒有貨車司機值班。"}
                    網上購物與現場送貨到付訂單都在送貨面板建立與派車。
                  </p>
                  <div className="mt-2.5 flex flex-col gap-1.5">
                    <button type="button" aria-label="開啟網上購物送貨到付服務面板"
                      onClick={() => { setExperience(null); sceneRef.current?.cancelPose(); navigatePanel("delivery"); }}
                      className="w-full rounded-xl bg-[#17171c] py-2.5 font-black text-white">
                      開啟送貨服務（建立訂單・派車）
                    </button>
                    {pending.length >= DELIVERY_BATCH_MIN && (
                      <button type="button" disabled={!drivers.length}
                        aria-label={`一鍵集中運輸：${Math.min(DELIVERY_BATCH_MAX, pending.length)} 張訂單排一台車送貨節省運輸成本`}
                        onClick={dispatchBatchDelivery}
                        className="w-full rounded-xl bg-[#f5c542] py-2.5 font-black text-[#17171c] disabled:bg-slate-300 disabled:text-slate-500">
                        一鍵集中運輸 {Math.min(DELIVERY_BATCH_MAX, pending.length)} 張一台車・省 {fmt(deliverySeparateCost(Math.min(DELIVERY_BATCH_MAX, pending.length)) - deliveryBatchCost(Math.min(DELIVERY_BATCH_MAX, pending.length)))}
                      </button>
                    )}
                    {loaded.length > 1 && (
                      <button type="button"
                        aria-label={`整車送達：一次完成 ${loaded.length} 張訂單並移除`}
                        onClick={completeBatchDelivery}
                        className="w-full rounded-xl bg-[#0a7a5c] py-2.5 font-black text-white">
                        整車送達簽收 {loaded.length} 張（完成後不再顯示）
                      </button>
                    )}
                    {pending.length > 0 && (
                      <button type="button" disabled={!drivers.length}
                        aria-label={drivers.length
                          ? `派貨車司機裝車出發送下一張訂單：${pending[0]!.productName}`
                          : "沒有貨車司機值班，無法出車"}
                        onClick={() => dispatchDeliveryOrder(pending[0]!.id)}
                        className="w-full rounded-xl bg-[#17171c] py-2.5 font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
                        {drivers.length ? `裝車出發送「${pending[0]!.productName}」` : "無司機值班，無法出車"}
                      </button>
                    )}
                    {loaded.length > 0 && (
                      <button type="button"
                        aria-label={`確認送達「${loaded[0]!.productName}」${loaded[0]!.cod ? "並收取貨到付款" : "並簽收"}`}
                        onClick={() => completeDeliveryOrder(loaded[0]!.id)}
                        className="w-full rounded-xl bg-[#0a7a5c] py-2.5 font-black text-white">
                        送達簽收「{loaded[0]!.productName}」{loaded[0]!.cod ? `・收 ${fmt(loaded[0]!.amount + loaded[0]!.fee)}` : ""}
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}
            {experience.id === "pickup" && (
              <div className="mt-3 rounded-2xl bg-[#fffbeb] p-3 ring-1 ring-[#fde68a]">
                <p className="text-sm font-black text-[#92400e]">短暫停留取貨（限停 15 分鐘）</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  黃色車位專供快速取貨：掃碼後倉庫員把平板包裝推到車邊協助上車。
                  目前倉庫員 {roleOnDuty("warehouse")[0]?.name ?? "未值班"} 值班中。
                </p>
                <button type="button" aria-label="掃碼取貨，員工協助把平板包裝上車"
                  onClick={() => {
                    const now = Date.now();
                    const last = interactCooldownRef.current.get("pickupAction") ?? 0;
                    if (now - last < 30000) { toast("剛完成一次取貨，下一台車請稍候進場。"); return; }
                    interactCooldownRef.current.set("pickupAction", now);
                    const fee = 350;
                    g.weekly.pendingProfit += fee;
                    g.satisfaction = Math.min(100, g.satisfaction + 1.5);
                    addXp(6);
                    toast(`掃碼取貨完成，員工協助上車，取貨服務收入 ${fmt(fee)}，滿意度上升！`);
                    beep(988, 0.14, "triangle", 0.05);
                    saveSoon(); bump();
                  }}
                  className="mt-2.5 w-full rounded-xl bg-[#d97706] py-2.5 font-black text-white">
                  掃碼取貨・協助上車
                </button>
              </div>
            )}
            {experience.id === "factoryTour" && (() => {
              const hour = clockMin / 60;
              const sessions = [10, 14, 18];
              const live = sessions.find((h) => hour >= h && hour < h + 1);
              const next = sessions.find((h) => hour < h);
              const key = `${g.day}-${live ?? next ?? "done"}`;
              const claimed = g.factoryDemoClaimed.includes(key);
              return (
                <div className="mt-3 rounded-2xl bg-[#fff7fa] p-3 ring-1 ring-[#bfdbfe]">
                  <p className="text-sm font-black text-[#17171c]">定期製造展示・每天 10:00／14:00／18:00</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {live ? `現在正在展示（${live}:00 場）：設計、開發、生產、製造、測試五部門現場示範。`
                      : next ? `下一場 ${next}:00 開始，先預約座位，開場前到展示館集合。`
                      : "今天三場展示都結束了，明天 10:00 再來參觀。"}
                    只在台北創始店展示館獨立棟舉辦。
                  </p>
                  <button type="button"
                    aria-label={claimed ? "本場製造展示已參加" : live ? "參加本場定期製造展示" : next ? `預約 ${next} 點定期製造展示` : "今日製造展示已結束"}
                    disabled={claimed || (!live && !next)}
                    onClick={() => {
                      g.factoryDemoClaimed = [...g.factoryDemoClaimed, key].slice(-60);
                      const reward = live ? 2700 : 1350;
                      g.weekly.pendingProfit += reward;
                      g.satisfaction = Math.min(100, g.satisfaction + (live ? 3 : 1.5));
                      addXp(live ? 16 : 8);
                      toast(live
                        ? `參加製造展示完成：親眼看裁切、組裝與品檢，門票與周邊收入 ${fmt(reward)}，滿意度 +3！`
                        : `已預約 ${next}:00 製造展示，預約收入 ${fmt(reward)}，記得準時到台北展示館獨立棟。`);
                      beep(880, 0.15, "triangle", 0.055);
                      saveSoon(); bump();
                    }}
                    className="mt-2.5 w-full rounded-xl bg-[#17171c] py-2.5 font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
                    {claimed ? "本場已參加／已預約" : live ? "參加本場製造展示" : next ? `預約 ${next}:00 場次` : "今日場次已結束"}
                  </button>
                </div>
              );
            })()}
            {experience.id === "designStudio" && (
              <div className="mt-3 rounded-2xl bg-[#fdf2f8] p-3 ring-1 ring-[#fbcfe8]">
                <p className="text-sm font-black text-[#831843]">客人投稿設計・客製化服務</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  投稿後設計部審核（隔天進製作、再隔天完成收尾款），訂金為預算 40%。
                  目前投稿 {g.customDesigns.length} 件。
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <label className="col-span-2 text-xs font-black text-slate-600">
                    作品名稱
                    <input aria-label="投稿作品名稱" value={designForm.title} maxLength={30}
                      onChange={(e) => setDesignForm({ ...designForm, title: e.target.value })}
                      placeholder="例如：小坪數摺疊餐桌"
                      className="mt-1 w-full rounded-xl bg-white px-3 py-2.5 text-sm font-bold text-slate-800 ring-1 ring-slate-200" />
                  </label>
                  <label className="text-xs font-black text-slate-600">
                    類別
                    <select aria-label="投稿設計類別" value={designForm.category}
                      onChange={(e) => setDesignForm({ ...designForm, category: e.target.value })}
                      className="mt-1 w-full rounded-xl bg-white px-3 py-2.5 text-sm font-bold text-slate-800 ring-1 ring-slate-200">
                      {["沙發", "床架", "衣櫃", "餐桌椅", "書桌", "兒童家具", "燈具"].map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </label>
                  <label className="text-xs font-black text-slate-600">
                    顏色／材質
                    <select aria-label="投稿設計顏色材質" value={designForm.color}
                      onChange={(e) => setDesignForm({ ...designForm, color: e.target.value })}
                      className="mt-1 w-full rounded-xl bg-white px-3 py-2.5 text-sm font-bold text-slate-800 ring-1 ring-slate-200">
                      {["北歐原木", "白色烤漆", "深胡桃木", "霧灰布面", "城市主題色"].map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </label>
                  <label className="text-xs font-black text-slate-600">
                    尺寸
                    <select aria-label="投稿設計尺寸" value={designForm.size}
                      onChange={(e) => setDesignForm({ ...designForm, size: e.target.value })}
                      className="mt-1 w-full rounded-xl bg-white px-3 py-2.5 text-sm font-bold text-slate-800 ring-1 ring-slate-200">
                      {["小坪數", "標準尺寸", "加大尺寸", "依房間量身"].map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </label>
                  <label className="text-xs font-black text-slate-600">
                    預算（A$）
                    <input aria-label="投稿設計預算澳幣" type="number" min={3000} max={80000} step={500}
                      value={designForm.budget}
                      onChange={(e) => setDesignForm({ ...designForm, budget: Number(e.target.value) })}
                      className="mt-1 w-full rounded-xl bg-white px-3 py-2.5 text-sm font-bold text-slate-800 ring-1 ring-slate-200" />
                  </label>
                  <label className="col-span-2 text-xs font-black text-slate-600">
                    設計想法
                    <textarea aria-label="投稿設計想法說明" value={designForm.desc} maxLength={160} rows={2}
                      onChange={(e) => setDesignForm({ ...designForm, desc: e.target.value })}
                      placeholder="描述功能、收納或造型想法"
                      className="mt-1 w-full rounded-xl bg-white px-3 py-2.5 text-sm font-bold text-slate-800 ring-1 ring-slate-200" />
                  </label>
                </div>
                {designError && <p className="mt-2 text-xs font-black text-[#b91c1c]" role="alert">{designError}</p>}
                <button type="button" aria-label="送出投稿設計，交設計部審核客製化製作"
                  onClick={() => {
                    if (!designForm.title.trim()) { setDesignError("請先填作品名稱，設計部才知道要做什麼。"); return; }
                    if (!designForm.desc.trim()) { setDesignError("請寫一點設計想法，方便設計部審核。"); return; }
                    if (!(designForm.budget >= 3000 && designForm.budget <= 80000)) { setDesignError("預算請填 A$3,000 到 A$80,000。"); return; }
                    if (g.customDesigns.some((d) => d.status !== "已完成")) { setDesignError("設計部正在製作上一件作品，完成後才能再送。"); return; }
                    setDesignError("");
                    const deposit = Math.round(designForm.budget * 0.4);
                    g.customDesigns = [{
                      id: `design-${Date.now()}`, title: designForm.title.trim(),
                      category: designForm.category, color: designForm.color, size: designForm.size,
                      budget: designForm.budget, desc: designForm.desc.trim(),
                      status: "審核中" as const, day: g.day, price: designForm.budget,
                    }, ...g.customDesigns].slice(0, 12);
                    g.weekly.pendingProfit += deposit;
                    g.satisfaction = Math.min(100, g.satisfaction + 2);
                    addXp(14);
                    setDesignForm({ title: "", category: "沙發", color: "北歐原木", size: "標準尺寸", budget: 15000, desc: "" });
                    toast(`投稿設計「${designForm.title.trim()}」已送交設計部審核，收到訂金 ${fmt(deposit)}，完成後再收尾款！`);
                    beep(988, 0.15, "triangle", 0.055);
                    saveSoon(); bump();
                  }}
                  className="mt-2.5 w-full rounded-xl bg-[#db2777] py-2.5 font-black text-white">
                  送出投稿設計・收訂金 40%
                </button>
                {g.customDesigns.length > 0 && (
                  <div className="mt-2.5 flex flex-col gap-1.5">
                    {g.customDesigns.slice(0, 4).map((d) => (
                      <div key={d.id} className="rounded-xl bg-white px-3 py-2 text-xs leading-relaxed text-slate-600">
                        <b className="text-slate-800">{d.title}</b>・{d.category}・{d.color}・{d.size}・預算 {fmt(d.budget)}
                        <span className="ml-1 rounded-full bg-[#fdf2f8] px-2 py-0.5 font-black text-[#db2777]">{d.status}</span>
                        <span className="block">{d.desc}（第 {d.day} 天投稿）</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            {mode === "customer" && (experience.id === "bed" || experience.id === "kidsbed" || experience.id === "sofa") && (
              <button type="button" aria-label="試用不買，直接睡午覺（搗亂）"
                onClick={() => {
                  toast("你躺下來睡午覺了…展示品不是床鋪喔。");
                  beep(330, 0.2, "sine", 0.04);
                  if (napTimerRef.current) window.clearTimeout(napTimerRef.current);
                  napTimerRef.current = window.setTimeout(() => {
                    sceneRef.current?.requestPersuasion();
                    toast("員工柔性勸導：「不好意思，展示床不能睡午覺喔，我帶您去休息區坐坐。」");
                    window.setTimeout(() => {
                      setExperience(null);
                      sceneRef.current?.cancelPose();
                      g.satisfaction = Math.max(0, g.satisfaction - 1);
                      bump();
                    }, 1600);
                  }, 2200);
                }}
                className="mt-2.5 w-full rounded-2xl bg-[#7c3aed] py-3 font-black text-white shadow">
                試用不買・直接睡午覺
              </button>
            )}
            {experience.id === "cart" && (
              g.hasCart ? (
                <button type="button" aria-label="歸還購物推車"
                  onClick={() => { returnCart(); setExperience(null); sceneRef.current?.cancelPose(); }}
                  className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-600 py-3 font-black text-white shadow">
                  <ShoppingCart size={18} />歸還推車{g.cart.length ? `（內有 ${g.cart.length} 件商品）` : ""}
                </button>
              ) : (
                <button type="button" aria-label="取用購物推車開始購物"
                  onClick={() => { takeCart(); setExperience(null); sceneRef.current?.cancelPose(); }}
                  className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0a7a5c] py-3 font-black text-white shadow">
                  <ShoppingCart size={18} />取用推車，開始購物
                </button>
              )
            )}
            {PRODUCT_OF[experience.id] && (
              g.hasCart ? (
                <button type="button"
                  aria-label={`把${INITIAL_PRODUCTS.find((x) => x.id === PRODUCT_OF[experience.id])?.name ?? "商品"}放入推車`}
                  onClick={() => addToCart(PRODUCT_OF[experience.id]!)}
                  className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#b45309] py-3 font-black text-white shadow">
                  <ShoppingCart size={18} />放入推車（{g.cart.length}/8・合計 {fmt(cartTotal())}）
                </button>
              ) : (
                <button type="button" aria-label="先取用推車才能放入商品"
                  onClick={() => { takeCart(); addToCart(PRODUCT_OF[experience.id]!); }}
                  className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#b45309] py-3 font-black text-white shadow">
                  <ShoppingCart size={18} />取推車並放入這件商品
                </button>
              )
            )}
            {(experience.id === "checkoutDesk" || experience.id === "serviceDesk") && g.hasCart && g.cart.length > 0 && (
              <button type="button" aria-label={`在收銀台結帳推車商品，合計 ${fmt(cartTotal())}`}
                onClick={() => { checkoutCart(); setExperience(null); sceneRef.current?.cancelPose(); }}
                className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0a7a5c] py-3 font-black text-white shadow">
                <ShoppingCart size={18} />結帳推車 {g.cart.length} 件・{fmt(cartTotal())}
              </button>
            )}
            <button type="button" aria-label="完成體驗，關閉視窗"
              onClick={() => { setExperience(null); sceneRef.current?.cancelPose(); }}
              className="mt-3 w-full rounded-2xl bg-[#17171c] py-3 font-black text-white shadow">
              完成體驗
            </button>
          </div>
        </div>
      )}

      {/* Customer dialogue popup */}
      {dialogue && started && (
        <div className="absolute inset-x-0 bottom-40 z-30 flex justify-center px-3 sm:bottom-36" role="dialog" aria-label="與客人對話">
          <div className="w-full max-w-sm rounded-3xl bg-white/97 p-5 shadow-2xl ring-2 ring-[#7dd3fc] backdrop-blur">
            <div className="flex items-start justify-between gap-3">
              <div className="text-[11px] font-black tracking-widest text-[#d14d8b]">客人說</div>
              <button type="button" aria-label="關閉對話" onClick={() => setDialogue(null)}
                className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-slate-200 px-2.5 text-xs font-black text-slate-700">
                <X size={15} />關閉
              </button>
            </div>
            <p className="mt-1 text-[15px] font-bold leading-relaxed text-slate-800">「{dialogue.line}」</p>
            {dialogue.sub && <p className="mt-0.5 text-xs font-medium text-slate-500">（{audioProfileOf(g.branchId).languageName}・中文：{dialogue.sub}）</p>}
            <div className="mt-3 flex flex-col gap-2">
              {[
                { label: "熱情介紹商品與體驗", sat: 2, xp: 4, reply: "客人開心地去試坐了，滿意度 +2！" },
                { label: "指引路線（藍色箭頭＋編號）", sat: 1.5, xp: 3, reply: "客人沿著引導路線逛得很順，滿意度上升！" },
                { label: "推薦餐廳肉丸套餐", sat: 1.5, xp: 3, reply: "客人去餐廳用餐了，餐廳人氣上升！" },
              ].map((opt) => (
                <button key={opt.label} type="button" aria-label={`回覆客人：${opt.label}`}
                  onClick={() => {
                    g.satisfaction = Math.min(100, g.satisfaction + opt.sat);
                    g.quests.counts.dialogue += 1;
                    addXp(opt.xp);
                    toast(opt.reply);
                    beep(880, 0.12, "sine", 0.045);
                    setDialogue(null);
                    saveSoon(); bump();
                  }}
                  className="rounded-2xl bg-[#e0f2fe] px-4 py-3 text-left text-sm font-black text-[#075985]">
                  {opt.label}
                </button>
              ))}
              <button type="button" aria-label="結束對話" onClick={() => setDialogue(null)}
                className="rounded-2xl bg-slate-100 px-4 py-2.5 text-sm font-bold text-slate-500">
                結束對話
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Incident popup: choose how to handle it */}
      {incident && started && (() => {
        const cityDef = incident.cityEvent
          ? CITY_EVENTS.find((e) => e.id === incident.cityEvent!.defId) : undefined;
        const title = cityDef ? cityDef.title
          : INCIDENTS[incident.type].title.replace("突發狀況：", "").replace("天災：", "");
        const desc = cityDef ? cityDef.desc : INCIDENTS[incident.type].desc;
        const here = !incident.cityEvent || incident.cityEvent.branchId === g.branchId;
        return (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/50 px-4" role="alertdialog" aria-label={title}>
          <div className="max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl ring-4 ring-[#fca5a5]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-1.5 text-[11px] font-black tracking-widest text-[#b91c1c]">
                <Siren size={14} />{cityDef ? `隨機時事任務挑戰・${incident.cityEvent!.city}店` : "突發狀況"}・請選擇處理方法
              </div>
              <button type="button" aria-label="關閉突發狀況視窗" onClick={dismissIncident}
                className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-slate-200 px-2.5 text-xs font-black text-slate-700">
                <X size={15} />關閉
              </button>
            </div>
            <h2 className="mt-0.5 text-xl font-black text-[#7f1d1d]">{title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{desc}</p>
            {cityDef && !here && (
              <p className="mt-2 rounded-xl bg-[#fff7ed] px-3 py-2 text-xs font-bold leading-relaxed text-[#9a3412]">
                這是{incident.cityEvent!.city}店傳來的緊急通報，你以店長身分遠端指揮處理；也可以先選擇方法，之後再前往該分店巡視。
              </p>
            )}
            {cityDef && (
              <p className="mt-2 rounded-xl bg-[#fff7fa] px-3 py-2 text-xs font-bold leading-relaxed text-[#1e3a5f]">
                處理原則：人員安全第一，先疏散／急救／通報專業單位，再保護現場與客人隱私，最後才恢復營業。警衛值班與員工培訓會提高處理成功率。
              </p>
            )}
            {!cityDef && incident.type === "thief" && (
              <p className="mt-2 rounded-xl bg-[#fff7fa] px-3 py-2 text-xs font-bold leading-relaxed text-[#1e3a5f]">
                {roleOnDuty("security")[0]
                  ? `警衛 ${roleOnDuty("security")[0]!.name} 正在追捕扒手，不處理也可能攔截成功（或被逃掉）。`
                  : "目前沒有警衛值班，扒手很可能逃掉！之後記得排警衛班。"}
              </p>
            )}
            <div className="mt-4 flex flex-col gap-2.5">
              <button type="button" aria-label="稍後處理，關閉視窗" onClick={dismissIncident}
                className="rounded-2xl bg-slate-100 px-4 py-3 text-left ring-1 ring-slate-200">
                <span className="block font-black text-slate-600">稍後處理（關閉視窗）</span>
                <span className="block text-xs text-slate-500">員工先維持現場秩序，稍後再決定，滿意度 -1</span>
              </button>
              {cityDef ? cityDef.choices.map((choice) => (
                <button key={choice.id} type="button" aria-label={`處理方法：${choice.label}，支出 ${fmt(choice.cost)}`}
                  onClick={() => resolveIncident(choice.id)}
                  className="rounded-2xl bg-[#fef2f2] px-4 py-3 text-left ring-1 ring-[#fecaca]">
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-black text-[#991b1b]">{choice.label}</span>
                    <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[11px] font-black text-[#991b1b]">支出 {fmt(choice.cost)}</span>
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-slate-600">方法：{choice.method}</span>
                </button>
              )) : INCIDENTS[incident.type].choices.map((choice) => (
                <button key={choice.id} type="button" aria-label={`處理方法：${choice.label}`}
                  onClick={() => resolveIncident(choice.id)}
                  className="rounded-2xl bg-[#fef2f2] px-4 py-3 text-left ring-1 ring-[#fecaca]">
                  <span className="block font-black text-[#991b1b]">{choice.label}</span>
                  <span className="block text-xs text-slate-500">{choice.desc}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
        );
      })()}

      {/* Mystery shopper media report */}
      {mystery?.phase === "report" && mystery.report && started && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/50 px-4" role="dialog" aria-label="神秘顧客媒體評鑑報告">
          <div className="max-h-[92%] w-full max-w-sm overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl ring-4 ring-[#f9a8d4]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-1.5 text-[11px] font-black tracking-widest text-[#db2777]">
                <Newspaper size={14} />媒體快訊・神秘顧客評鑑
              </div>
              <button type="button" aria-label="關閉神秘顧客報告" onClick={() => setMystery(null)}
                className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-slate-200 px-2.5 text-xs font-black text-slate-700">
                <X size={15} />關閉
              </button>
            </div>
            <h2 className="mt-1 text-xl font-black leading-snug text-[#831843]">{mystery.report.headline}</h2>
            <div className="mt-2 flex items-center gap-2">
              <span className="text-3xl font-black text-[#db2777]">{mystery.report.score}</span>
              <span className="text-lg text-[#f59e0b]" aria-label={`評分 ${mystery.report.score} 星`}>
                {"★".repeat(Math.round(mystery.report.score))}{"☆".repeat(5 - Math.round(mystery.report.score))}
              </span>
              <span className="text-xs font-bold text-slate-500">第 {mystery.report.day} 天・已發佈在媒體</span>
            </div>
            <div className="mt-3 flex flex-col gap-2">
              {mystery.report.cats.map((c) => (
                <div key={c.label} className="rounded-2xl bg-[#fdf2f8] px-3.5 py-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-black text-slate-800">{c.label}</span>
                    <span className="text-sm text-[#f59e0b]" aria-label={`${c.label} ${c.stars} 星`}>{"★".repeat(c.stars)}{"☆".repeat(5 - c.stars)}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">「{c.comment}」</p>
                </div>
              ))}
            </div>
            <p className="mt-3 rounded-xl bg-[#fff8d6] px-3 py-2 text-sm font-bold leading-relaxed text-[#7c4a03]">
              {mystery.report.effect}
            </p>
            <button type="button" aria-label="知道了，關閉報告" onClick={() => setMystery(null)}
              className="mt-4 w-full rounded-2xl bg-[#db2777] py-3.5 font-black text-white shadow">
              知道了，繼續經營
            </button>
          </div>
        </div>
      )}

      {/* Day summary */}
      {daySummary && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/45 px-4">
          <div className="max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="mb-1 flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-[#17171c]">
                <Trophy size={22} />
                <h2 className="text-xl font-black">營運第 {g.day} 天結算（第 {Math.floor((g.day - 1) / 7) + 1} 週）</h2>
              </div>
              <button type="button" aria-label="關閉結算視窗，開始下一天" onClick={nextDay}
                className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-slate-200 px-2.5 text-xs font-black text-slate-700">
                <X size={15} />關閉
              </button>
            </div>
            <p className="mb-4 text-sm text-slate-500">
              打烊了！<b>現場營業額今天就入帳</b>；其他分店收入、薪資與總部成本每週結算一次。
              {daySummary.weeklySettled ? "今天是每週結算日，本週帳目已結清。" : ""}
            </p>
            <dl className="flex flex-col gap-2 text-[15px]">
              <Row label="今日進店客人" value={`${daySummary.customers} 人`} />
              {daySummary.stillBrowsing > 0 && <Row label="打烊時還在逛" value={`${daySummary.stillBrowsing} 人`} />}
              {daySummary.branchUnits > 0 && <Row label="其他分店出貨" value={`${daySummary.branchUnits} 件`} />}
              {daySummary.lateDeduct > 0 && <Row label="遲到早退扣薪" value={fmt(daySummary.lateDeduct)} />}
              {daySummary.soldOut > 0 && <Row label="缺貨買不到而離開" value={`${daySummary.soldOut} 人`} />}
              {todayRef.current.lost > 0 && <Row label="等不到店員離開" value={`${todayRef.current.lost} 人（銷售 ${todayRef.current.lostBy.sales}・結帳 ${todayRef.current.lostBy.checkout}・客服 ${todayRef.current.lostBy.service}）`} />}
              <Row label="現場營業額" value={fmt(daySummary.sales)} />
              <Row label="今天已入帳現金" value={fmt(daySummary.liveCash)} bold />
              <Row label="其他分店營利（計入本週待結算）" value={fmt(daySummary.branchIncome)} />
              <Row label="工廠五部門產值（計入本週待結算）" value={fmt(daySummary.factoryOutput)} />
              <Row label="總部八部門產值（混搭制，計入本週待結算）" value={fmt(daySummary.hqOutput)} />
              <Row label="總部運營成本（辦公室／IT／部門固定成本）" value={`-${fmt(daySummary.hqOpsCost)}`} />
              <Row label={`全公司今日人事支出（${g.staff.length} 人，計入本週待結算）`} value={`-${fmt(daySummary.wages)}`} />
              <div className="my-1 border-t border-dashed border-slate-300" />
              {daySummary.weeklySettled ? (
                <>
                  <Row label="本週其他收入結算（已入帳）" value={fmt(daySummary.weeklyProfit)} bold />
                  <Row label="本週結算人事成本（已扣款）" value={`-${fmt(daySummary.weeklyPayroll)}`} />
                  <Row label="本週結算總部運營成本（已扣款）" value={`-${fmt(daySummary.weeklyOps)}`} />
                  <Row label="企業福利週成本（已扣款）" value={`-${fmt(daySummary.weeklyBenefits)}`} />
                </>
              ) : (
                <>
                  <Row label="本週待結算收入（分店、工廠、總部）" value={fmt(g.weekly.pendingProfit)} />
                  <Row label="本週待結算人事成本" value={`-${fmt(g.weekly.pendingPayroll)}`} />
                  <Row label="本週待結算總部運營成本" value={`-${fmt(g.weekly.pendingOps)}`} />
                  <Row label="下次每週結算" value={`第 ${daySummary.nextSettlementDay} 天打烊`} />
                </>
              )}
              <Row label="今日利潤估算" value={fmt(daySummary.profit)} bold={daySummary.profit >= 0} />
              <Row label="目前資金" value={fmt(g.money)} bold />
            </dl>
            {daySummary.weeklySettled && daySummary.weeklyReportHeadline && (
              <div className="mt-4 rounded-2xl bg-[#17171c] p-3.5 text-white">
                <div className="text-sm font-black text-[#f5c542]">數據規劃師・每週人事報告</div>
                <div className="mt-1">
                  <ExpandableText dark text={daySummary.weeklyReportHeadline} label="每週人事報告"
                    className="text-xs leading-relaxed text-white/90" />
                </div>
                <button type="button"
                  aria-label="開始下一天並開啟營運儀表板查看每週人事報告重新編排人事"
                  onClick={() => { nextDay(); navigatePanel("dashboard"); }}
                  className="mt-2.5 flex min-h-11 w-full items-center justify-center rounded-xl bg-[#f5c542] px-3 py-2.5 text-sm font-black text-[#17171c]">
                  查看每週人事報告・重新編排人事
                </button>
              </div>
            )}
            <button type="button" aria-label={`開始營運第 ${g.day + 1} 天`} onClick={nextDay}
              className="mt-5 w-full rounded-2xl bg-[#17171c] py-3.5 text-base font-black text-white shadow-lg">
              開始營運第 {g.day + 1} 天（天數累積）
            </button>
          </div>
        </div>
      )}

      {bottleneckOpen && started && (() => {
        const flow = footfallBreakdown();
        const b = flow.bottleneck;
        const go = (fn: () => void) => () => { setBottleneckOpen(false); fn(); };
        const open = (p: Panel) => go(() => { setPanelHistory([]); setPanel(p); });
        const restockCost = restockPlan().reduce((a, x) => a + x.qty * x.cost, 0);
        const spareOf = (role: RoleId) => g.staff.find((st) => st.branchId === g.branchId && st.role === role
          && st.shift === "off" && st.lastDisciplineDay !== g.day && (st.restUntilDay ?? 0) < g.day);
        const spareCashier = spareOf("cashier"), spareSales = spareOf("sales"), short = salesShort(flow.value, flow.salesPower);
        const full = b.id === "traffic" && flow.value >= MAX_ARRIVALS - 0.05;
        const fixes: { label: string; note: string; run: () => void; lock?: string | null }[] =
          b.id === "checkout" ? [
            ...(spareCashier ? [{ label: `請備用的 ${spareCashier.name} 來收銀`, note: "免招募費，排進目前這一班，每分鐘多結 3 人；要付日薪",
              run: go(() => {
                setPost(spareCashier, flow.period, g.day);
                endRest(spareCashier.id);
                sceneRef.current?.setStaff(staffModes());
                toast(`${spareCashier.name} 已排進${flow.period === "morning" ? "早班" : "晚班"}收銀。`);
                saveSoon(); bump();
              }) }] : []),
            { label: "招募收銀員", note: "多 1 位收銀員，排進較缺人的那一班，每分鐘多結 3 人；要付簽約金與薪資", run: go(() => recruitForBranch(g.branchId, "cashier")) },
            { label: "升級自助結帳機", note: "每級每分鐘多結 2 人，一次付清、不用薪資", run: open("upgrades") },
          ] : b.id === "stock" ? [
            { label: "一鍵補貨", note: `依熱賣程度備約三天份，約 ${fmt(restockCost)}；資金不足會先補最缺的`, run: go(restockAll) },
            { label: "只補熱賣商品", note: "自己挑商品補，保留現金", run: open("products") },
          ] : b.id === "staff" ? [
            ...(spareSales ? [{ label: `請備用的 ${spareSales.name} 來接待`, note: "免招募費，排進目前這一班；要付日薪",
              run: go(() => {
                setPost(spareSales, flow.period, g.day);
                endRest(spareSales.id);
                sceneRef.current?.setStaff(staffModes());
                toast(`${spareSales.name} 已排進${flow.period === "morning" ? "早班" : "晚班"}銷售。`);
                saveSoon(); bump();
              }) }] : []),
            { label: "招募銷售員", note: `這一班建議再加 ${short} 位，每位每分鐘多接待約 4 位客人；要付簽約金與薪資`, run: go(() => recruitForBranch(g.branchId, "sales")) },
            { label: "調整排班", note: "把備用的人排進早晚班，不用招募費；要付日薪", run: open("staff") },
            { label: "依建議編排", note: "先比較三種方式，再決定", run: go(() => askAdjustStaff(g.branchId)) },
          ] : full ? [
            { label: "增加商品種類", note: "升級頁最多 5 級，每級讓每筆消費 +6%", run: open("upgrades") },
            { label: "調整售價定位", note: "分店頁會顯示精品條件是否足夠", run: open("branches"), lock: lockOf("branches") },
            { label: "體驗職位", note: "親自工作換成長點，帶動所有分店", run: open("roles") },
          ] : [
            { label: "投放宣傳", note: "效果快，但有檔期和費用", run: open("promo"), lock: lockOf("promo") },
            { label: "升級廣告與賣場", note: "永久增加客流，一次付清", run: open("upgrades") },
            { label: "體驗職位", note: "親自工作換成長點，帶動所有分店", run: open("roles") },
          ];
        return (
          <div className="absolute inset-0 z-30 flex items-end justify-center bg-black/45 px-3 pb-6">
            <button type="button" aria-label="關閉瓶頸說明" className="absolute inset-0" onClick={() => setBottleneckOpen(false)} />
            <div role="dialog" aria-label="目前瓶頸與解法" className="relative max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl">
              <h2 className="text-lg font-black text-[#17171c]">目前瓶頸：{b.label}</h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{b.detail}</p>
              <p className="mt-2 rounded-xl bg-[#17171c] px-3 py-2 text-sm font-black text-white">
                店內 {sceneRef.current?.getCrowd().inStore ?? 0} 人・排隊 {sceneRef.current?.getCrowd().queueing ?? 0} 人・今天等太久離開 {todayRef.current.lost} 人・缺貨離開 {todayRef.current.soldOut} 人
              </p>
              <p className="mt-2 rounded-xl bg-[#fff7fa] px-3 py-2 text-xs font-bold leading-relaxed text-slate-600">
                現實時間每分鐘：進店 {flow.value.toFixed(1)} 人・需要介紹 {(flow.value * HELP_SHARE).toFixed(1)} 人（銷售員 {flow.sellers} 位在崗）・結帳能力 {flow.capacity} 人（收銀員 {flow.cashiers} 位在崗）
                <br />今天流失：等銷售員 {todayRef.current.lostBy.sales} 人・等結帳 {todayRef.current.lostBy.checkout} 人・等客服 {todayRef.current.lostBy.service} 人
              </p>
              <div className="mt-3 flex flex-col gap-2">
                {fixes.map((f) => (
                  <button key={f.label} type="button" disabled={!!f.lock} onClick={f.run}
                    className="min-h-12 rounded-2xl bg-[#17171c] px-4 py-2.5 text-left text-white disabled:bg-slate-300 disabled:text-slate-600">
                    <span className="block text-sm font-black">{f.label}</span>
                    <span className="block text-xs opacity-85">{f.lock ?? f.note}</span>
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => setBottleneckOpen(false)}
                className="mt-3 w-full rounded-2xl bg-slate-200 py-3 text-sm font-black text-slate-700">先不處理</button>
            </div>
          </div>
        );
      })()}
      {closedDay && started && !daySummary && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/55 px-4">
          <div role="dialog" aria-label="今天已經打烊" className="w-full max-w-sm rounded-3xl bg-white p-5 text-center shadow-2xl">
            <h2 className="text-lg font-black text-[#17171c]">第 {g.day} 天已經打烊結算</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">今天的收入和薪資都算好了，目前資金 {fmt(g.money)}。準備好就開始下一天。</p>
            <button type="button" onClick={nextDay}
              className="mt-4 w-full rounded-2xl bg-[#17171c] py-3.5 text-base font-black text-white">開始營運第 {g.day + 1} 天</button>
          </div>
        </div>
      )}
      {rescue && !daySummary && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/55 px-4">
          <div role="dialog" aria-label="財務重整方案" className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl">
            <h2 className="text-lg font-black text-[#991b1b]">重整週：目前資金 {fmt(g.money)}</h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">選一個方案減輕壓力，每次週結算後只能選一次。</p>
            <div className="mt-3 flex flex-col gap-2">
              {rescue.map((opt) => (
                <button key={opt.id} type="button" onClick={() => applyRescue(opt)}
                  className="min-h-12 rounded-2xl bg-[#fef2f2] px-3.5 py-2.5 text-left ring-1 ring-[#fecaca]">
                  <span className="block text-sm font-black text-[#17171c]">{opt.title}・+{fmt(opt.gain)}</span>
                  <span className="block text-xs text-slate-600">代價：{opt.cost}</span>
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setRescue(null)}
              className="mt-3 w-full rounded-2xl bg-slate-200 py-3 text-sm font-black text-slate-700">不用，靠營業慢慢補回來</button>
          </div>
        </div>
      )}
      {saveConflict && (() => {
        const mine = gameRef.current;
        const remote = saveConflict.remote;
        const canOverwrite = !guestRef.current
          && (!remote || (mine.day >= remote.day && mine.branches.length >= remote.branchCount));
        return (
          <div className="absolute inset-0 z-[60] flex items-center justify-center bg-black/60 px-4">
            <div className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl" role="alertdialog" aria-label="存檔已在別處更新">
              <h2 className="text-lg font-black text-[#17171c]">存檔已在別處更新</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                另一台裝置或分頁已經存過這份遊戲。為了不互相蓋掉，這裡已停止存檔，請選一份繼續。
              </p>
              <div className="mt-3 grid gap-2 text-sm font-bold text-slate-700">
                <p className="rounded-xl bg-slate-100 px-3 py-2">已存的那份：{remote
                  ? <>第 {remote.day} 天・{remote.branchCount} 間店・{fmt(remote.money)}<br />{new Date(remote.updatedAt).toLocaleString("zh-TW", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })} 存檔</>
                  : "已被重新開始，目前沒有存檔"}</p>
                <p className="rounded-xl bg-slate-100 px-3 py-2">這裡的：第 {mine.day} 天・{mine.branches.length} 間店・{fmt(mine.money)}</p>
              </div>
              <button type="button" onClick={() => window.location.reload()}
                className="mt-4 min-h-12 w-full rounded-2xl bg-[#17171c] py-3 text-sm font-black text-white">載入已存的那份（建議）</button>
              {canOverwrite && (
                <button type="button" onClick={() => {
                  setSaveConflict(null);
                  overwriteSaveRef.current = true;
                  dirtyVersionRef.current += 1;
                  dirtyRef.current = true;
                  void requestSaveNow().then((ok) => toast(ok ? "已改用這裡的進度，另一份已備份。" : "還沒存成功，請再試一次。"));
                }}
                  className="mt-2 min-h-12 w-full rounded-2xl bg-slate-200 py-3 text-sm font-black text-slate-700">改用這裡的進度（另一份會先備份）</button>
              )}
              {!canOverwrite && !guestRef.current && (
                <p className="mt-2 text-xs leading-relaxed text-slate-500">這裡的進度比較舊，不能蓋掉已存的那份。</p>
              )}
            </div>
          </div>
        );
      })()}
      {staffChoice && (
        <div className="absolute inset-0 z-50 flex items-end justify-center bg-black/45 px-4 pb-6 pt-6 sm:items-center">
          <div className="flex max-h-full w-full max-w-md flex-col rounded-3xl bg-white p-4 shadow-2xl" role="dialog" aria-label={staffChoice.title}>
            <h2 className="text-lg font-black text-[#17171c]">{staffChoice.title}</h2>
            <p className="mt-0.5 text-xs font-bold leading-relaxed text-slate-600">
              目前值班 {staffChoice.now.onDuty} 人・日薪 {shortMoney(staffChoice.now.wages)}・人事率 {payShare(staffChoice.now)}・淨利 {shortMoney(staffChoice.now.net)}/日
            </p>
            <div className="mt-2 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
              {staffChoice.options.map((o) => {
                const fee = o.hire * GROUP_HIRE_FEE;
                const poor = g.money < fee;
                const gain = o.net - staffChoice.now.net;
                return (
                  <button key={o.mode} type="button" disabled={poor} onClick={() => applyStaffChoice(o.mode)}
                    className="w-full rounded-2xl bg-slate-100 px-3.5 py-2.5 text-left disabled:opacity-55">
                    <span className="flex items-baseline justify-between gap-2">
                      <b className="text-[15px] text-[#17171c]">{STAFF_MODE_TEXT[o.mode].label}{o.mode === staffMode() ? "（目前方式）" : ""}</b>
                      <b className={`shrink-0 text-sm ${gain >= 0 ? "text-[#0a7a5c]" : "text-[#b91c1c]"}`}>淨利 {gain >= 0 ? "+" : "−"}{shortMoney(Math.abs(gain))}/日</b>
                    </span>
                    <span className="mt-0.5 block text-xs font-bold leading-relaxed text-slate-600">
                      {STAFF_MODE_TEXT[o.mode].note}<br />
                      值班 {o.onDuty} 人・日薪 {shortMoney(o.wages)}・人事率 {payShare(o)}<br />
                      {o.moved > 0 ? `改任 ${o.moved} 人（多出來的職位改做銷售、收銀等）・` : ""}{o.hire > 0 ? `要招 ${o.hire} 人，招募費 ${fmt(fee)}${poor ? "（資金不足）" : ""}` : "不用招人"}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">數字是推估。改任後薪資與能力不變；減少的人改為備用，不裁員；每班至少 6 人。</p>
            <button type="button" onClick={() => setStaffChoice(null)}
              className="mt-2 min-h-11 w-full rounded-2xl bg-slate-200 text-sm font-black text-slate-700">先不調整</button>
          </div>
        </div>
      )}
      {confirmAction && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl" role="alertdialog" aria-label={confirmAction.title}>
            <h2 className="text-lg font-black text-[#17171c]">{confirmAction.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{confirmAction.body}</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setConfirmAction(null)}
                className="rounded-2xl bg-slate-200 py-3 text-sm font-black text-slate-700">取消</button>
              <button type="button" onClick={() => { if (confirmedRef.current === confirmAction) return; confirmedRef.current = confirmAction; setConfirmAction(null); confirmAction.onYes(); }}
                className="rounded-2xl bg-[#17171c] py-3 text-sm font-black text-white">確定</button>
            </div>
          </div>
        </div>
      )}

      {/* Guest test-play manual save: always ask before writing the other
          player's save (no autosave ever in guest mode). */}
      {confirmManualSave && activeSlot && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl" role="alertdialog" aria-label="詢問是否手動存檔到對方存檔">
            <h2 className="text-lg font-black text-[#17171c]">要存進 {SLOT_LABEL[activeSlot]} 的存檔嗎？</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              你正在暫時測試遊玩 {SLOT_LABEL[activeSlot]} 的存檔，遊戲不會自動儲存。
              按「確定手動存檔」會把目前測試進度寫進 {SLOT_LABEL[activeSlot]} 的存檔；
              按「不存」就維持 {SLOT_LABEL[activeSlot]} 原本的進度完全不變。
            </p>
            <div className="mt-4 flex gap-2">
              <button type="button" aria-label={`確定手動存檔到 ${SLOT_LABEL[activeSlot]} 的存檔`}
                onClick={async () => {
                  const slot = activeSlotRef.current;
                  setConfirmManualSave(false);
                  if (!slot) return;
                  dirtyVersionRef.current += 1;
                  dirtyRef.current = true;
                  if (await requestSaveNow({ allowGuestManual: true })) {
                    toast(`已手動存檔到 ${SLOT_LABEL[slot]} 的存檔。`);
                    if (pendingSwitchRef.current) window.location.reload();
                  } else {
                    toast("手動存檔失敗，請檢查網路後再試一次。");
                  }
                }}
                className="flex-1 rounded-2xl bg-[#b45309] py-3 font-black text-white">
                確定手動存檔
              </button>
              <button type="button" aria-label="不存檔，維持對方原本進度"
                onClick={() => {
                  setConfirmManualSave(false);
                  if (pendingSwitchRef.current) window.location.reload();
                  else toast("不存檔，維持對方原本進度。");
                }}
                className="flex-1 rounded-2xl bg-slate-200 py-3 font-black text-slate-700">
                不存
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Help */}
      {showHelp && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/45 px-4">
          <button type="button" aria-label="關閉玩法說明背景" className="absolute inset-0" onClick={() => setShowHelp(false)} />
          <div className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="mb-3 flex items-start justify-between gap-3">
              <h2 className="text-xl font-black text-[#17171c]">玩法說明</h2>
              <button type="button" aria-label="關閉玩法說明" onClick={() => setShowHelp(false)}
                className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-slate-200 px-2.5 text-xs font-black text-slate-700">
                <X size={15} />關閉
              </button>
            </div>
            <ul className="flex flex-col gap-2 text-sm leading-relaxed text-slate-700">
              <li><b>存檔：</b>直接點 Sunny／Hu 存檔格開始（自動辨識身分）；玩對方存檔不自動存，手動存前會詢問。</li>
              <li><b>移動：</b>左下搖桿走動、拖畫面轉頭；電腦 WASD＋Q/R＋E。</li>
              <li><b>賺錢：</b>上方「瓶頸」會告訴你現在最限制收入的是客流、結帳、庫存還是人手，點開就有解法。現場營業額每天打烊入帳。</li>
              <li><b>時間：</b>開選單或按暫停，時間會一起停；體驗職位時照常營業。</li>
              <li><b>親自經營：</b>體驗職位和解決瓶頸會累積成長點，本店最多，其他分店也會跟著進步；同職位一天重複做效果遞減。</li>
              <li><b>售價：</b>平價適合剛起步，精品要靠裝潢和聲譽支撐；分店頁會提示目前最適合哪一種。</li>
              <li><b>擴張：</b>店越多，下一間越貴。</li>
              <li><b>一天：</b>9:00 開店、15:00 換班、21:00 打烊；分店收入與薪資每週結算，天數累積不歸零。</li>
              <li><b>分店：</b>全球 50 城，依地區分組；點開看詳細，可前往巡視。</li>
              <li><b>宣傳：</b>可多選分店一次投放；在地宣傳要有足夠人手才划算。</li>
              <li><b>代言人：</b>依地區選城市 → 勾該城當地明星（可多選、跨城市一次簽）；每位 7 天、客流 +18%。</li>
              <li><b>儀表板：</b>營收盈利、營收標準競賽、策略選項、每日報告與每週人事報告——點選看詳細。</li>
              <li><b>分店營收：</b>一致標準 {fmt(BRANCH_REVENUE_STANDARD_DAY)}/日、無上限；營運儀表板觀察報告點選分店查閱營收利潤，建議選項（裝潢升級／人員擴編／增加宣傳／代言／媒體）直接點選執行。</li>
              <li><b>員工：</b>人數無限制；依盈利建議編制，可增減值班或一鍵重新編排；績效 &lt;80 懲戒／&gt;90 獎勵。</li>
              <li><b>考勤：</b>每週定期分析低考勤；集中管理多選一鍵解除職務並開除，缺勤不支薪。</li>
              <li><b>說明：</b>超過三行點選再顯示詳細。</li>
              <li><b>體力輪休：</b>各分店都有員工休息室（不只台北），每間最多 10 人；半天最多損失 40、每崗位至少 1 人留守。</li>
              <li><b>總部：</b>八部門各 6 人，9-18 固定班、客服 9-21 輪班；全區可走、含老闆辦公室。</li>
              <li><b>工廠：</b>獨立廠區，點選前往巡視／體驗；陸運・空運・貨櫃出貨。</li>
              <li><b>送貨：</b>網購／現場送貨到付；滿 3 張、最多 8 張一鍵集中一車；完成訂單不顯示。</li>
              <li><b>體驗：</b>全部職位與客人皆可第一人稱體驗，含工廠與司機；有評級獎勵。</li>
              <li><b>上市：</b>先上櫃再上市募資；開店更便宜、客流上升。</li>
              <li><b>事件：</b>大事件二週一次，點選處理方式；警衛與培訓提高成功率。</li>
              <li><b>其他：</b>神秘顧客評鑑、每日任務、推車購物、客人模式、餐廳外帶。</li>
              <li><b>金額：</b>一律澳幣 A$。</li>
            </ul>
            <button type="button" aria-label="知道了，關閉玩法說明" onClick={() => setShowHelp(false)}
              className="mt-5 w-full rounded-2xl bg-[#17171c] py-3 font-black text-white">知道了，關閉</button>
          </div>
        </div>
      )}

      {/* Start screen: pick Sunny's or Hu's independent save slot.
          The card scrolls inside the viewport so no text is cut off or
          hidden behind the top strip on a phone. */}
      {!started && (
        <div className="absolute inset-0 z-30 overflow-y-auto bg-gradient-to-t from-[#17171c]/85 via-[#17171c]/25 to-transparent px-4 pt-safe pb-safe">
          <div className="mx-auto flex min-h-full w-full max-w-md items-center py-6">
            <div className="w-full rounded-3xl bg-white/95 p-5 shadow-2xl backdrop-blur">
              <div className="mb-1 inline-block rounded-lg bg-[#17171c] px-3 py-1 text-xs font-black tracking-widest text-[#f5c542]">
                創業模擬・參考圖重製版
              </div>
              <h1 className="text-[28px] font-black leading-tight text-[#17171c]">
                G-Dragon <span className="text-[#0a7a5c]">FURNITURE</span>
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                第一人稱經營傢俱賣場：50 城分店・總部・工廠・代言・上市（A$）。點存檔開始。
              </p>
              {startError && (
                <p className="mt-2 rounded-xl bg-[#fee2e2] px-3 py-2 text-sm font-bold leading-relaxed text-[#991b1b]" role="alert">
                  {startError}
                </p>
              )}
              {saveQuery.isError ? (
                <div className="mt-3 rounded-xl bg-[#fee2e2] px-3 py-2 text-sm font-bold leading-relaxed text-[#991b1b]">
                  存檔載入失敗，為了避免覆蓋原存檔，先不要開始新遊戲。
                  <button type="button" aria-label="重新載入存檔"
                    onClick={() => void saveQuery.refetch()}
                    className="mt-2 w-full rounded-xl bg-[#991b1b] py-2 font-black text-white">
                    重新載入存檔
                  </button>
                </div>
              ) : (
                <div className="mt-3 flex flex-col gap-3">
                  {SAVE_SLOTS.map((slot) => {
                    const data = saveQuery.data?.[slot];
                    const summary = data?.summary ?? null;
                    const slotBackup = data?.backup ?? null;
                    const viewerSlot = saveQuery.data?.viewerSlot ?? null;
                    const isUnknownGuest = viewerSlot === null;
                    const isOtherSave = viewerSlot !== null && viewerSlot !== slot;
                    const isOwnSave = viewerSlot === slot;
                    const showBackup = isOwnSave && Boolean(slotBackup) && (
                      !summary ||
                      slotBackup!.summary.branchCount > summary.branchCount ||
                      (slotBackup!.summary.branchCount === summary.branchCount &&
                        slotBackup!.summary.day > summary.day)
                    );
                    return (
                      <section key={slot} aria-label={`${SLOT_LABEL[slot]} 的存檔`}
                        className="rounded-2xl border-2 border-slate-200 bg-white p-4">
                        <div className="flex items-center gap-2">
                          <h2 className="text-lg font-black text-[#17171c]">{SLOT_LABEL[slot]} 的存檔</h2>
                          <span className="rounded-full bg-[#dcfce7] px-2 py-0.5 text-[11px] font-black text-[#166534]">獨立存檔</span>
                          {isOtherSave && (
                            <span className="rounded-full bg-[#fef3c7] px-2 py-0.5 text-[11px] font-black text-[#92400e]">對方的存檔・暫時測試不自動存檔</span>
                          )}
                          {isUnknownGuest && (
                            <span className="rounded-full bg-[#fef3c7] px-2 py-0.5 text-[11px] font-black text-[#92400e]">訪客暫時遊玩・不會存檔</span>
                          )}
                          {viewerSlot === slot && (
                            <span className="rounded-full bg-[#17171c] px-2 py-0.5 text-[11px] font-black text-[#f5c542]">你的存檔</span>
                          )}
                        </div>
                        {saveQuery.isLoading || !data ? (
                          <p className="mt-1.5 text-sm font-bold text-slate-500">載入存檔中…</p>
                        ) : summary ? (
                          <p className="mt-1.5 text-sm font-bold leading-relaxed text-slate-600">
                            第 {summary.day} 天・資金 {fmt(summary.money)}・店鋪 Lv.{summary.level}・{summary.branchCount} 間分店・員工 {summary.staffCount} 人
                            {data.updatedAt && (
                              <span className="block text-xs font-medium text-slate-400">
                                上次存檔：{new Date(data.updatedAt).toLocaleString("zh-TW", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                              </span>
                            )}
                          </p>
                        ) : (
                          <p className="mt-1.5 text-sm font-bold leading-relaxed text-slate-600">
                            尚無存檔，從台北創始店全新開始經營。
                          </p>
                        )}
                        <button type="button"
                          aria-label={isUnknownGuest ? `直接點選訪客暫時遊玩 ${SLOT_LABEL[slot]} 的存檔，不會存檔` : isOtherSave ? (summary ? `直接點選暫時測試遊玩 ${SLOT_LABEL[slot]} 的存檔，不自動存檔` : `${SLOT_LABEL[slot]} 尚無存檔，不能替對方建立`) : summary ? `直接點選繼續經營 ${SLOT_LABEL[slot]} 的存檔` : `直接點選開始 ${SLOT_LABEL[slot]} 的新存檔`}
                          disabled={saveQuery.isLoading || !data || (isOtherSave && !summary)}
                          onClick={() => void chooseSlot(slot, false)}
                          className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#f5c542] py-3.5 text-base font-black text-[#17171c] shadow disabled:opacity-50">
                          <Play size={20} />
                          {saveQuery.isLoading ? "載入存檔中…" : isUnknownGuest ? `訪客暫時遊玩（${SLOT_LABEL[slot]}・不會存檔）` : isOtherSave ? (summary ? `暫時測試遊玩（${SLOT_LABEL[slot]}・不自動存檔）` : `${SLOT_LABEL[slot]} 尚無存檔`) : summary ? `繼續經營（${SLOT_LABEL[slot]}）` : `開始新遊戲（${SLOT_LABEL[slot]}）`}
                        </button>
                        {showBackup && slotBackup && (
                          <div className="mt-2 rounded-xl bg-[#fef3c7] px-3 py-2 text-sm font-bold leading-relaxed text-[#92400e]">
                            找到 {SLOT_LABEL[slot]} 的備份存檔：第 {slotBackup.summary.day} 天・資金 {fmt(slotBackup.summary.money)}・{slotBackup.summary.branchCount} 間分店・員工約 {slotBackup.summary.staffCount} 人
                            （{new Date(slotBackup.updatedAt).toLocaleString("zh-TW", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}）
                            {confirmRestore === slot ? (
                              <div className="mt-2 flex gap-2">
                                <button type="button" aria-label={`確認恢復 ${SLOT_LABEL[slot]} 的備份存檔`}
                                  onClick={() => void restoreBackup(slot)}
                                  className="flex-1 rounded-xl bg-[#b45309] py-2 font-black text-white">
                                  確定恢復這份備份
                                </button>
                                <button type="button" aria-label={`取消恢復 ${SLOT_LABEL[slot]} 的備份`}
                                  onClick={() => setConfirmRestore(null)}
                                  className="flex-1 rounded-xl bg-white py-2 font-black text-slate-600">
                                  取消
                                </button>
                              </div>
                            ) : (
                              <button type="button" aria-label={`恢復 ${SLOT_LABEL[slot]} 的備份存檔`}
                                onClick={() => setConfirmRestore(slot)}
                                className="mt-2 w-full rounded-xl bg-[#b45309] py-2 font-black text-white">
                                恢復備份存檔
                              </button>
                            )}
                          </div>
                        )}
                        {summary && isOwnSave && (
                          startConfirmReset === slot ? (
                            <div className="mt-2 rounded-xl bg-[#fee2e2] px-3 py-2 text-sm font-bold leading-relaxed text-[#991b1b]">
                              確定要重新開始 {SLOT_LABEL[slot]} 的存檔嗎？只會重置這一格（另一格不受影響），目前進度會先備份，之後可在開始畫面恢復。
                              <div className="mt-2 flex gap-2">
                                <button type="button" aria-label={`確認重新開始 ${SLOT_LABEL[slot]} 的存檔`}
                                  onClick={() => void chooseSlot(slot, true)}
                                  className="flex-1 rounded-xl bg-[#b91c1c] py-2 font-black text-white">
                                  確定重新開始
                                </button>
                                <button type="button" aria-label={`取消重新開始 ${SLOT_LABEL[slot]} 的存檔`}
                                  onClick={() => setStartConfirmReset(null)}
                                  className="flex-1 rounded-xl bg-white py-2 font-black text-slate-600">
                                  取消
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button type="button" aria-label={`重新開始 ${SLOT_LABEL[slot]} 的存檔`}
                              onClick={() => setStartConfirmReset(slot)}
                              className="mt-2 w-full rounded-2xl bg-slate-100 py-2.5 text-sm font-bold text-slate-600">
                              重新開始這份存檔
                            </button>
                          )
                        )}
                      </section>
                    );
                  })}
                </div>
              )}
              <button type="button" aria-label="查看玩法說明" onClick={() => setShowHelp(true)}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#17171c] py-3 font-black text-white">
                <HelpCircle size={18} /> 玩法說明
              </button>
              <p className="mt-3 text-center text-xs leading-relaxed text-slate-400">第一人稱廣角視野・拖動畫面轉頭・資訊在最上方一條、通知點鈴鐺看歷史、其他功能收進選單、搖桿在左下、大按鈕在右下</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** 窄螢幕用的金額縮寫：10 萬以上以「萬」、1 億以上以「億」表示 */
const shortMoney = (n: number): string => {
  const a = Math.abs(n), sign = n < 0 ? "-" : "";
  return a >= 1e8 ? `${sign}A$${(a / 1e8).toFixed(a >= 1e10 ? 0 : 2)}億` : a >= 1e5 ? `${sign}A$${(a / 1e4).toFixed(a >= 1e7 ? 0 : 1)}萬` : fmt(n);
};
function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="min-w-0 leading-snug text-slate-500">{label}</dt>
      <dd className={`shrink-0 whitespace-nowrap ${bold ? `font-black ${value.includes("-") ? "text-[#b91c1c]" : "text-[#0a7a5c]"}` : "font-bold text-slate-800"}`}>{value}</dd>
    </div>
  );
}

function OverviewPanel(props: {
  g: GameState;
  footfall: number;
  today: { customers: number; sales: number; converted: number };
  savedAt: string | null;
  confirmReset: boolean;
  setConfirmReset: (b: boolean) => void;
  onTeleport: (z: ZoneId) => void;
  onTeleportSpecial: (label: string, x: number, z: number) => void;
  onDrill: (type: IncidentType) => void;
  mysteryReports: MysteryReport[];
  mediaScore: number;
  onMystery: () => void;
  mysteryBusy: boolean;
  guardName: string | null;
  quests: { def: QuestDef; progress: number; claimed: boolean }[];
  onClaimQuest: (q: QuestDef) => void;
  onSave: () => void;
  onReset: () => void;
  slotLabel: string;
  guestMode?: boolean;
  unknownGuestMode?: boolean;
  onSwitchSlot: () => void;
  backup: { summary: { day: number; money: number; branchCount: number; staffCount: number }; updatedAt: string } | null;
  onRestoreBackup: () => void;
  currentZone: ZoneId;
  envBranch: Branch;
  envWeather: WeatherKind;
  envHour: number;
  onSetTime: (hour: number) => void;
  onSetWeather: (w: WeatherKind) => void;
  perf: PerfStats | null;
  weekly: WeeklyLedger;
  company: CompanyState;
  onCityDrill: (def: CityEventDef) => void;
  starsTotal: number;
  challenge: ChallengeState | null;
}) {
  const { g } = props;
  const seasonNow = seasonOf(g.day);
  const [confirmRestoreBackup, setConfirmRestoreBackup] = useState(false);
  const lowStock = INITIAL_PRODUCTS.filter((p) => (g.stock[p.id] ?? 0) <= 3);
  return (
    <div>
      <div className="mb-3 flex items-center gap-2 rounded-2xl bg-[#17171c] px-4 py-3 text-white">
        <div className="min-w-0 flex-1 leading-snug">
          <div className="text-sm font-black">目前存檔：{props.slotLabel}{props.unknownGuestMode ? "（訪客暫時遊玩・不會存檔）" : props.guestMode ? "（暫時測試遊玩・不自動存檔）" : ""}</div>
          <div className="text-xs opacity-80">Sunny 與 Hu 各自獨立存檔，分開測試不會互相覆蓋。</div>
        </div>
        <button type="button" aria-label="回開始畫面切換存檔" onClick={props.onSwitchSlot}
          className="shrink-0 rounded-xl bg-[#f5c542] px-3 py-2 text-sm font-black text-[#17171c]">
          切換存檔
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl bg-white p-3 shadow-sm">
          <div className="text-lg font-black text-[#17171c]">{props.footfall.toFixed(1)}</div>
          <div className="text-[11px] text-slate-500">客流（人/分鐘）</div>
        </div>
        <div className="rounded-2xl bg-white p-3 shadow-sm">
          <div className="text-lg font-black text-[#0a7a5c]">{g.branches.length} 間</div>
          <div className="text-[11px] text-slate-500">分店總數</div>
        </div>
        <div className="rounded-2xl bg-white p-3 shadow-sm">
          <div className="text-lg font-black text-[#b45309]">{Math.round(g.satisfaction)}%</div>
          <div className="text-[11px] text-slate-500">顧客滿意度</div>
        </div>
      </div>
      <p className="mt-3 text-sm text-slate-600">
        累計客人 {g.totalCustomers} 人・累計營業額 {fmt(g.totalSales)}・完成職位任務 {g.tasksDone} 次
      </p>
      <div className="mt-3 flex flex-col gap-2">
        <div className="rounded-2xl bg-white p-3.5 shadow-sm">
          <div className="text-sm font-black text-[#17171c]">{seasonNow.season.name}・第 {seasonNow.dayInSeason}/28 天</div>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            {seasonNow.season.tip}
            {seasonNow.festival ? "現在是城市活動週，客流 +15%。" : `再 ${seasonNow.daysToFestival} 天是城市活動週，客流 +15%。`}
          </p>
        </div>
        <div className="rounded-2xl bg-white p-3.5 shadow-sm">
          <div className="flex items-center gap-1.5 text-sm font-black text-[#17171c]">
            <Star size={15} className="text-[#d97706]" />分店星級 {props.starsTotal}/{g.branches.length * 3}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">每間店可拿營收、服務、特色三顆星，你不在場的店，每顆星收入 +2%。{g.branches.length > 1 ? "到「分店」點開看還差什麼。" : ""}</p>
        </div>
        {props.challenge && (() => {
          const c = props.challenge;
          const now = challengeProgress(c, { totalSales: g.totalSales, totalCustomers: g.totalCustomers, tasksDone: g.tasksDone });
          const show = (v: number) => c.kind === "revenue" ? fmt(v) : c.kind === "customers" ? `${v} 人` : `${v} 次`;
          return (
            <div className="rounded-2xl bg-white p-3.5 shadow-sm">
              <div className="text-sm font-black text-[#17171c]">每週挑戰：{CHALLENGE_LABEL[c.kind]}{c.done ? "・已達成" : ""}</div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200">
                <div className="h-full bg-[#f5c542]" style={{ width: `${Math.min(100, now / c.target * 100)}%` }} />
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {show(now)}／{show(c.target)}・自己最佳 {c.best[c.kind] > 0 ? show(c.best[c.kind]) : "尚無"}・獎章 {c.medals} 枚。紀錄只存在這支手機。
              </p>
            </div>
          );
        })()}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-[#fff7fa] p-3.5 ring-1 ring-[#bfdbfe]" aria-label="人員流暢度">
          <div className="text-sm font-black text-[#17171c]">人員流暢度</div>
          {props.perf ? (
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              FPS {props.perf.fps}・幀時間 {props.perf.frameMs}ms・畫質 {props.perf.quality === "high" ? "高" : props.perf.quality === "balanced" ? "平衡" : "流暢優先"}
              <br />移動中人員 {props.perf.movingPeople}/{props.perf.people} 人（近 2 秒實際位移）
              <br />卡住自動恢復 {props.perf.stuckRecoveries} 次（重新尋路／移到空曠處）
            </p>
          ) : <p className="mt-1 text-xs text-slate-500">量測中…</p>}
        </div>
        <div className="rounded-2xl bg-[#fff8d6] p-3.5 ring-1 ring-[#fde68a]" aria-label="每週結算與公司狀態">
          <div className="text-sm font-black text-[#7c4a03]">每週結算・公司</div>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            本週待結算營利 {fmt(props.weekly.pendingProfit)}・人事 -{fmt(props.weekly.pendingPayroll)}・總部運營 -{fmt(props.weekly.pendingOps ?? 0)}
            <br />營運累積第 {g.day} 天（第 {Math.floor((g.day - 1) / 7) + 1} 週，天數不歸零）・下次結算：營運第 {g.day % 7 === 0 ? g.day : g.day + (7 - (g.day % 7))} 天打烊（澳幣）
            <br />{props.company.stage === "listed" ? "已上市" : props.company.stage === "otc" ? "已上櫃" : "未上市"}・股價 {fmt(props.company.sharePrice)}
          </p>
        </div>
      </div>
      {lowStock.length > 0 && (
        <p className="mt-2 rounded-xl bg-[#fee2e2] px-3 py-2 text-sm font-bold text-[#991b1b]">
          庫存警告：{lowStock.slice(0, 4).map((p) => p.name).join("、")}{lowStock.length > 4 ? ` 等 ${lowStock.length} 項` : ""} 快賣完了，去「商品」補貨！
        </p>
      )}
      <h3 className="mb-2 mt-5 flex items-center gap-1.5 font-black text-[#17171c]">
        <Sun size={17} />{props.envBranch.city}氣候與光影
      </h3>
      <div className="rounded-2xl bg-white p-3.5 shadow-sm">
        <p className="text-xs leading-relaxed text-slate-600">
          目前{phaseOf(props.envHour).label}・{WEATHER_LABEL[props.envWeather]}・約 {displayTemp(props.envBranch, props.envHour, props.envWeather)}°C。
          {props.envBranch.climate}；店內裝潢依{props.envBranch.style}設計（{props.envBranch.decor}），廣場地標是{props.envBranch.landmark}。
          營業時間內太陽會移動，傍晚夕陽西下、入夜後店內燈光與停車場路燈亮起，天氣也會依當地氣候自動變化。
        </p>
        <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="切換時段預覽光影">
          {([[9, "上午 9:00"], [12, "中午 12:00"], [17.85, "夕陽 17:50"], [20, "夜晚 20:00"]] as const).map(([hour, label]) => (
            <button key={label} type="button" aria-label={`切換到${label}預覽光影`}
              onClick={() => props.onSetTime(hour)}
              className="rounded-full bg-[#fff7ed] px-3 py-2 text-xs font-black text-[#9a3412] ring-1 ring-[#fed7aa]">
              {label}
            </button>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="預覽天氣">
          {(Object.keys(WEATHER_LABEL) as WeatherKind[]).map((w) => {
            const WIcon = WEATHER_ICON[w];
            return (
              <button key={w} type="button" aria-label={`預覽天氣：${WEATHER_LABEL[w]}`}
                onClick={() => props.onSetWeather(w)}
                className={`flex items-center gap-1 rounded-full px-3 py-2 text-xs font-black ring-1 ${props.envWeather === w ? "bg-[#17171c] text-white ring-[#17171c]" : "bg-[#fff7fa] text-[#17171c] ring-[#bfdbfe]"}`}>
                <WIcon size={13} />{WEATHER_LABEL[w]}
              </button>
            );
          })}
        </div>
      </div>
      <h3 className="mb-2 mt-5 font-black text-[#17171c]">賣場平面圖（點區域快速前往）</h3>
      <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="賣場區域地圖">
        {ZONES.map((z) => (
          <button key={z.id} type="button" aria-label={`前往${z.name}`}
            onClick={() => props.onTeleport(z.id)}
            className={`min-h-[64px] rounded-xl p-1.5 text-left text-[11px] font-bold leading-tight text-slate-700 ring-2 transition ${
              props.currentZone === z.id ? "ring-[#17171c]" : "ring-transparent"
            }`}
            style={{ background: z.color }}>
            {z.name}
            {props.currentZone === z.id && <span className="mt-0.5 block text-[#17171c]">你在這裡</span>}
          </button>
        ))}
      </div>
      <div className="mt-2">
        <ExpandableText label="賣場動線說明" className="text-xs leading-relaxed text-slate-500"
          text="基礎設計動線：入口迎賓 → ①客廳樣品空間 → ②房間樣品空間 → ③廚房樣品空間 → ④廁所樣品空間 → ⑤餐廳樣品空間，看完整套物件擺設後，再沿粉紅雛菊箭頭走到每個物件的選物區（沙發、寢具、廚具、餐椅、衛浴、燈具…），最後逛清倉打折區與設計師設計款高價位區，再到倉庫提貨與收銀區。戶外有兒童遊戲區、短暫停留取貨區與餐廳開車點餐得來速；餐廳座位桌椅密集增加。收銀出口旁有網上購物・現場購物送貨到付服務區，出口外東側有送貨暫存倉庫獨棟與 4 台印公司商標的貨車，貨車司機負責裝車送貨收款。展示館在賣場北側隔壁單獨一棟，只在台北創始店，有定期製造展示與投稿設計客製化服務；總部辦公大樓在西側空地（全部門全區域可走＋老闆專屬辦公室），獨立製造廠是北邊全新廠區地圖，點下方按鈕直接前往。" />
      </div>
      <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="快速前往新區域">
        {([
          ["戶外兒童遊戲區", -108, 104], ["短暫停留取貨區", 105, 86],
          ["餐廳開車點餐得來速", -108, 79], ["清倉打折區", 37.5, 57],
          ["設計師設計款高價位區", -6.6, 12], ["樣品空間動線起點", -67.5, 60],
          ["網上購物・送貨到付服務區", 79.5, 56], ["送貨暫存倉庫（出口旁獨棟）", 102, 86],
        ] as const).map(([label, x, z]) => (
          <button key={label} type="button" aria-label={`快速前往${label}`}
            onClick={() => props.onTeleportSpecial(label, x, z)}
            className="rounded-full bg-[#fff7fa] px-3 py-2 text-xs font-black text-[#17171c] ring-1 ring-[#bfdbfe]">
            {label}
          </button>
        ))}
        {g.branchId === "taipei" && (
          <>
            <button type="button" aria-label="快速前往定期製造展示"
              onClick={() => props.onTeleportSpecial("定期製造展示（台北獨立棟）", -45, -73)}
              className="rounded-full bg-[#fff7ed] px-3 py-2 text-xs font-black text-[#9a3412] ring-1 ring-[#fed7aa]">
              定期製造展示
            </button>
            <button type="button" aria-label="快速前往總部辦公大樓"
              onClick={() => props.onTeleportSpecial("總部辦公大樓（全部門全區域可走）", -126, 55.5)}
              className="rounded-full bg-[#17171c] px-3 py-2 text-xs font-black text-[#f5c542] ring-1 ring-[#17171c]">
              總部辦公大樓
            </button>
            <button type="button" aria-label="快速前往老闆專屬辦公室"
              onClick={() => props.onTeleportSpecial("G-Dragon 老闆專屬辦公室", -109.5, 34.5)}
              className="rounded-full bg-[#f5c542] px-3 py-2 text-xs font-black text-[#17171c] ring-1 ring-[#f5c542]">
              老闆專屬辦公室
            </button>
            <button type="button" aria-label="快速前往獨立製造廠全新廠區"
              onClick={() => props.onTeleportSpecial("獨立製造廠・全新廠區地圖", 0, -195)}
              className="rounded-full bg-[#0a7a5c] px-3 py-2 text-xs font-black text-white ring-1 ring-[#0a7a5c]">
              製造廠全新廠區
            </button>
            <button type="button" aria-label="快速前往投稿設計客製化服務台"
              onClick={() => props.onTeleportSpecial("投稿設計客製化服務台（台北獨立棟）", -12, -82)}
              className="rounded-full bg-[#fdf2f8] px-3 py-2 text-xs font-black text-[#db2777] ring-1 ring-[#fbcfe8]">
              投稿設計客製化
            </button>
          </>
        )}
      </div>
      {g.customDesigns.length > 0 && (
        <div className="mt-3 rounded-2xl bg-[#fdf2f8] p-3.5">
          <div className="text-sm font-black text-[#831843]">投稿設計・客製化進度（{g.customDesigns.length} 件）</div>
          <div className="mt-1.5 flex flex-col gap-1">
            {g.customDesigns.slice(0, 5).map((d) => (
              <p key={d.id} className="text-xs leading-relaxed text-slate-600">
                <b>{d.title}</b>・{d.category}・預算 {fmt(d.budget)}・<b className="text-[#db2777]">{d.status}</b>
              </p>
            ))}
          </div>
        </div>
      )}
      <h3 className="mb-2 mt-5 flex items-center gap-1.5 font-black text-[#17171c]">
        <Trophy size={17} />每日任務（完成領獎勵）
      </h3>
      <div className="flex flex-col gap-1.5">
        {props.quests.map(({ def, progress, claimed }) => {
          const done = progress >= def.target;
          const shown = def.id === "sales" ? `${fmt(Math.min(progress, def.target))} / ${fmt(def.target)}`
            : `${Math.min(progress, def.target)} / ${def.target}`;
          return (
            <div key={def.id} className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 shadow-sm ${claimed ? "bg-slate-100 opacity-70" : done ? "bg-[#dcfce7]" : "bg-white"}`}>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-black text-slate-800">{def.title}
                  <span className="ml-1.5 text-xs font-bold text-slate-500">{shown}</span>
                </div>
                <div className="text-xs leading-snug text-slate-500">{def.desc}・獎勵 {fmt(def.reward)}・經驗 +{def.xp}</div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200">
                  <div className={`h-full ${done ? "bg-[#22c55e]" : "bg-[#f59e0b]"}`}
                    style={{ width: `${Math.min(100, (progress / def.target) * 100)}%` }} />
                </div>
              </div>
              <button type="button" disabled={!done || claimed}
                aria-label={claimed ? `每日任務${def.title}已領獎` : done ? `領取每日任務${def.title}獎勵 ${fmt(def.reward)}` : `每日任務${def.title}尚未完成`}
                onClick={() => props.onClaimQuest(def)}
                className="shrink-0 rounded-xl bg-[#0a7a5c] px-3 py-2 text-xs font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
                {claimed ? "已領獎" : done ? `領 ${fmt(def.reward)}` : "進行中"}
              </button>
            </div>
          );
        })}
      </div>
      <h3 className="mb-2 mt-5 flex items-center gap-1.5 font-black text-[#17171c]">
        <Newspaper size={17} />神秘顧客・媒體評鑑
        {props.mediaScore > 0 && <span className="rounded-full bg-[#db2777] px-2 py-0.5 text-xs font-black text-white">最新 {props.mediaScore} 星</span>}
      </h3>
      {props.mysteryReports.length === 0 ? (
        <ExpandableText label="神秘顧客說明" className="text-xs leading-relaxed text-slate-500"
          text="神秘顧客會定期進店消費、逐項評分（服務、整潔、商品、餐廳、結帳安全）並發佈在媒體，好評帶來口碑客流，負評則會流失客人。也可以主動邀請評鑑。" />
      ) : (
        <div className="flex flex-col gap-1.5">
          {props.mysteryReports.map((r, i) => (
            <div key={i} className="rounded-2xl bg-[#fdf2f8] px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-black text-[#831843]">{r.headline}</span>
                <span className="shrink-0 text-sm font-black text-[#db2777]">{r.score} 星</span>
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                第 {r.day} 天・{r.cats.map((c) => `${c.label} ${c.stars}★`).join("・")}
              </p>
            </div>
          ))}
        </div>
      )}
      <button type="button" aria-label="邀請神秘顧客進店評鑑（經營面板）"
        disabled={props.mysteryBusy}
        onClick={props.onMystery}
        className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1f2937] py-3 font-black text-[#f7c948] disabled:opacity-50">
        <Eye size={17} />{props.mysteryBusy ? "神秘顧客評鑑中…" : "邀請神秘顧客進店評鑑"}
      </button>
      <h3 className="mb-2 mt-5 flex items-center gap-1.5 font-black text-[#17171c]">
        <Factory size={17} />總部辦公大樓・老闆辦公室・製造廠全新廠區
      </h3>
      <p className="text-xs leading-relaxed text-slate-500">
        {g.branchId === "taipei"
          ? "重點：總部全區可走（含老闆辦公室）・展示館在北側・獨立工廠點上方按鈕前往。"
          : "重點：總部／展示館／工廠只在台北；職位體驗任何分店都能進。"}
      </p>
      <h3 className="mb-1 mt-5 flex items-center gap-1.5 font-black text-[#17171c]">
        <Shield size={17} />賣場安全與應變演練
      </h3>
      <p className="mb-2 text-xs leading-relaxed text-slate-500">
        {props.guardName
          ? `警衛 ${props.guardName} 正在巡邏協調賣場安全，扒手出現會自動追捕。`
          : "目前沒有警衛值班，扒手出現時很難攔截，請到員工面板調整排班或面試增聘警衛。"}
        大事件二週一次，下次約第 {g.nextBigEventDay} 天；下方可先演練。
      </p>
      <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="應變演練">
        {([
          { type: "thief" as IncidentType, label: "扒手演練" },
          { type: "earthquake" as IncidentType, label: "地震演練" },
          { type: "typhoon" as IncidentType, label: "颱風演練" },
          { type: "power" as IncidentType, label: "停電演練" },
          { type: "water" as IncidentType, label: "停水演練" },
          { type: "conflict" as IncidentType, label: "衝突演練" },
        ]).map((d) => (
          <button key={d.type} type="button" aria-label={`開始${d.label}`}
            onClick={() => props.onDrill(d.type)}
            className="rounded-xl bg-[#16283f] px-2 py-2.5 text-xs font-black text-white">
            {d.label}
          </button>
        ))}
      </div>
      <h3 className="mb-1 mt-5 flex items-center gap-1.5 font-black text-[#17171c]">
        <Siren size={17} />隨機時事任務挑戰（各分店）
      </h3>
      <div className="mb-2">
        <ExpandableText label="隨機事件說明" className="text-xs leading-relaxed text-slate-500"
          text={`隨機大事件二週發生一次（下一次約第 ${g.nextBigEventDay} 天），突發狀況與城市時事挑戰輪流出現；也可先演練熟悉處理方法：台中槍擊、台北店內攻擊、高雄火警、東京車輛撞人、大阪客人情緒危機、首爾明星人潮推擠，其他分店也有淹水、走失兒童、醫療急症等挑戰。每件都提供處理選項與具體方法。`} />
      </div>
      <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="城市時事事件演練">
        {CITY_EVENTS.filter((e) => e.cityId).map((def) => (
          <button key={def.id} type="button" aria-label={`演練時事挑戰：${def.title}`}
            onClick={() => props.onCityDrill(def)}
            className="rounded-xl bg-[#7f1d1d] px-2 py-2.5 text-xs font-black text-white">
            {def.title}
          </button>
        ))}
        {CITY_EVENTS.filter((e) => !e.cityId).slice(0, 4).map((def) => (
          <button key={def.id} type="button" aria-label={`演練時事挑戰：${def.title}`}
            onClick={() => props.onCityDrill(def)}
            className="rounded-xl bg-[#9a3412] px-2 py-2.5 text-xs font-black text-white">
            {def.title}
          </button>
        ))}
      </div>
      {props.guestMode && (
        <p className="mt-5 rounded-2xl bg-[#fef3c7] px-3.5 py-3 text-sm font-black leading-relaxed text-[#92400e]">
          {props.unknownGuestMode
            ? "訪客暫時遊玩中：不會存檔，也不能重置或恢復備份。請用 Sunny 或 Hu 自己的 Muse 開啟遊戲，才能保存進度。"
            : "暫時測試遊玩中：不會自動存檔。想保存這次測試進度，按下方手動存檔，會先詢問確認再存進對方的存檔；不存就離開，對方進度完全不變。重置與恢復備份在測試模式不可用。"}
        </p>
      )}
      <div className="mt-5 flex gap-2">
        <button type="button" aria-label={props.unknownGuestMode ? "訪客暫時遊玩不能存檔" : props.guestMode ? "手動存檔到對方存檔，存檔前會詢問確認" : "手動存檔"} onClick={props.onSave}
          className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#17171c] py-3 font-black text-white">
          <Save size={17} /> {props.unknownGuestMode ? "訪客不能存檔" : props.guestMode ? "手動存檔（會先詢問）" : `存檔${props.savedAt ? `（${props.savedAt}）` : ""}`}
        </button>
        {!props.guestMode && (<>
        {props.confirmReset ? (
          <button type="button" aria-label="確認重新開始" onClick={props.onReset}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#b91c1c] py-3 font-black text-white">
            <Trash2 size={17} /> 確定重來？只重置{props.slotLabel}這格，進度會先備份
          </button>
        ) : (
          <button type="button" aria-label="重新開始遊戲" onClick={() => props.setConfirmReset(true)}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-slate-200 py-3 font-black text-slate-600">
            <RotateCcw size={17} /> 重新開始
          </button>
        )}
        </>)}
      </div>
      {props.backup && (
        <div className="mt-2 rounded-2xl bg-[#fef3c7] px-3 py-2 text-sm font-bold text-[#92400e]">
          備份存檔：第 {props.backup.summary.day} 天・資金 {fmt(props.backup.summary.money)}・{props.backup.summary.branchCount} 間分店・員工約 {props.backup.summary.staffCount} 人
          {confirmRestoreBackup ? (
            <div className="mt-2 flex gap-2">
              <button type="button" aria-label="確認恢復備份存檔" onClick={props.onRestoreBackup}
                className="flex-1 rounded-xl bg-[#b45309] py-2 font-black text-white">
                確定恢復備份（目前進度會先備份）
              </button>
              <button type="button" aria-label="取消恢復備份" onClick={() => setConfirmRestoreBackup(false)}
                className="flex-1 rounded-xl bg-white py-2 font-black text-slate-600">
                取消
              </button>
            </div>
          ) : (
            <button type="button" aria-label="恢復備份存檔" onClick={() => setConfirmRestoreBackup(true)}
              className="mt-2 w-full rounded-xl bg-[#b45309] py-2 font-black text-white">
              恢復備份存檔
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function ProductsPanel({ g, plan: need, onRestock, onRestockAll }: {
  g: GameState; plan: { id: string; qty: number; cost: number }[]; onRestock: (id: string) => void; onRestockAll: () => void;
}) {
  const categories = [...new Set(INITIAL_PRODUCTS.map((p) => p.category))];
  const needCost = need.reduce((a, x) => a + x.qty * x.cost, 0);
  const lowCount = INITIAL_PRODUCTS.filter((p) => (g.stock[p.id] ?? 0) <= 3).length;
  return (
    <div>
      <p className="mb-2 text-sm leading-relaxed text-slate-600">
        庫存不足會降低本店成交率，也會讓其他分店少賺。{lowCount > 0 ? `${lowCount} 項快賣完。` : "庫存正常。"}
      </p>
      <button type="button" disabled={need.length === 0}
        aria-label={need.length
          ? `一鍵補貨，${need.length} 項商品備足約三天份，花費約 ${fmt(needCost)}，資金不足先補庫存最低的`
          : "庫存充足，不需要補貨"}
        onClick={onRestockAll}
        className="mb-3 flex min-h-12 w-full items-center justify-center rounded-2xl bg-[#0a7a5c] px-3 py-3 font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
        {need.length ? `一鍵補貨（${need.length} 項・約三天份・${fmt(needCost)}）` : "庫存足夠全部分店賣約三天"}
      </button>
      {categories.map((cat) => (
        <div key={cat} className="mb-4">
          <h3 className="mb-1.5 text-sm font-black text-[#17171c]">{cat}</h3>
          <div className="flex flex-col gap-1.5">
            {INITIAL_PRODUCTS.filter((p) => p.category === cat).map((p) => {
              const stock = g.stock[p.id] ?? 0;
              return (
                <div key={p.id} className="flex items-center gap-2.5 rounded-2xl bg-white px-3.5 py-2.5 shadow-sm">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold leading-snug text-slate-800">{p.name}</div>
                    <div className="text-xs text-slate-500">
                      售價 {fmt(p.price)}・人氣 {"★".repeat(p.popularity)}{g.ratings[p.id] ? `・你的評分 ${g.ratings[p.id]} 星` : ""}
                      <span className={stock <= 3 ? "font-black text-[#b91c1c]" : ""}>・庫存 {stock}</span>
                    </div>
                  </div>
                  <button type="button" aria-label={`補貨${p.name} 10 件，花費 ${fmt(p.cost * 10)}`}
                    disabled={g.money < p.cost * 10}
                    onClick={() => onRestock(p.id)}
                    className="shrink-0 rounded-xl bg-[#0a7a5c] px-3 py-2 text-xs font-black text-white disabled:bg-slate-300">
                    補貨 {fmt(p.cost * 10)}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function StaffPanel(props: {
  g: GameState;
  hour: number;
  resting: Set<number>;
  restCover: Map<number, number>; // 休息者 -> 代班留守者
  restPriority: Set<number>; // 手動指定優先輪休排隊中
  clockMinute: number;
  staffBranchId: string;
  onSelectBranch: (branchId: string) => void;
  candidates: Candidate[] | null;
  interviewRole: RoleId;
  asked: Record<string, string[]>;
  onStartInterview: (role: RoleId) => void;
  onAsk: (c: Candidate, topic: "skill" | "team" | "pressure") => void;
  onHireCandidate: (c: Candidate) => void;
  onRejectCandidate: (c: Candidate) => void;
  onBackInterview: () => void;
  onSetShift: (id: number, shift: Shift) => void;
  onBulkShift: (ids: number[], shift: Shift) => void;
  onRest: (id: number) => void;
  onManageStaff: (id: number) => void;
  money: number;
  hrActions: {
    onBonus: (id: number, amount: number) => void;
    onRewardLeave: (id: number) => void;
    onTraining: (id: number) => void;
    onPromote: (id: number) => void;
    onAdjustWage: (id: number, delta: number) => void;
    onDiscipline: (id: number, kind: DisciplineKind) => void;
  };
  onExperienceRole: (role: RoleId) => void;
  onOpenCentralHr: () => void; // 全部分店集中管理（缺員／績效<80／績效>90）
}) {
  const { g, hour } = props;
  const isFactory = props.staffBranchId === "taipei-factory";
  const isHq = props.staffBranchId === "taipei-hq";
  const period: Shift = isHq
    ? (hour >= 18 ? "serviceLate" : "office")
    : hour < 15 ? "morning" : "evening";
  const roster = g.staff.filter((x) => x.branchId === props.staffBranchId);
  // 分店員工人數無限制（面試招募不限人數）；工廠／總部固定編制。
  const cap = isFactory ? 16 : isHq ? HQ_STAFF_COUNT : Infinity;
  const branchLabel = isFactory
    ? "獨立製造廠（台北）"
    : isHq
      ? "總部辦公大樓（八部門）"
      : `${BRANCHES.find((b) => b.id === props.staffBranchId)?.city ?? ""}店`;
  const factoryRoleIds: RoleId[] = ["designer", "developer", "production", "manufacturing", "tester"];
  // 應徵職務包含店長：分店可直接面試招募店長（排第一個），不再排除。
  const vacancyRoles = ROLES.filter((r) => isFactory
    ? factoryRoleIds.includes(r.id)
    : isHq
      ? (["manager", "developer", "designer", "service", "sales"] as RoleId[]).includes(r.id)
      : r.id !== "boss" && !factoryRoleIds.includes(r.id));
  const [shiftFilter, setShiftFilter] = useState<"all" | Shift>("all");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const isCurrentPost = (s: Staff, shift: Shift): boolean =>
    s.shift === shift && (shift !== "off" || offKind(s, g.day) === "spare");
  const visibleRoster = shiftFilter === "all" ? roster : roster.filter((x) => x.shift === shiftFilter);
  const missingCoverage = isHq
    ? HQ_DEPARTMENTS.flatMap((dept) => {
        const members = roster.filter((x) => x.dept === dept.name);
        const gaps: string[] = [];
        if (members.length < HQ_STAFF_PER_DEPT)
          gaps.push(`${dept.name}缺 ${HQ_STAFF_PER_DEPT - members.length} 人（編制 ${HQ_STAFF_PER_DEPT} 人）`);
        if (dept.id === "service") {
          if (!members.some((x) => x.shift === "office")) gaps.push("客服部早段 9-18 無人");
          if (!members.some((x) => x.shift === "serviceLate")) gaps.push("客服部晚段 12-21 無人");
        } else if (!members.some((x) => x.shift === "office")) {
          gaps.push(`${dept.name}固定班 9-18 無人`);
        }
        return gaps;
      })
    : !isFactory
      ? branchCoverageGaps(roster).map((gap) =>
        `${gap.shift === "morning" ? "早班" : "晚班"}缺${ROLES.find((r) => r.id === gap.role)?.name ?? gap.role}`)
      : (["morning", "evening"] as Shift[]).flatMap((sh) =>
        vacancyRoles
          .filter((r) => !roster.some((x) => x.role === r.id && x.shift === sh))
          .map((r) => `${sh === "morning" ? "早班" : "晚班"}缺${r.name}`));
  // 輪流休息狀態：休息室用量（上限 10 人）、排隊名單、崗位留守。
  const hourFloat = props.clockMinute / 60;
  const restingHere = roster.filter((x) => props.resting.has(x.id));
  const waitingHere = roster.filter((x) =>
    !props.resting.has(x.id) && shiftOnDuty(x.shift, hourFloat) &&
    ![...props.restCover.values()].includes(x.id) &&
    (props.restPriority.has(x.id) ||
      (x.workedSinceBreak ?? 0) >= BREAK_DUE_WORKED_MINUTES || x.energy <= BREAK_DUE_ENERGY));
  const postMap = new Map<string, { label: string; covered: boolean }>();
  for (const x of roster) {
    if (!shiftOnDuty(x.shift, hourFloat)) continue;
    const key = staffPostKey(x);
    const label = x.branchId === "taipei-hq"
      ? (x.dept ?? x.role) : (ROLES.find((r) => r.id === x.role)?.name ?? x.role);
    const post = postMap.get(key) ?? { label, covered: false };
    if (!props.resting.has(x.id)) post.covered = true;
    else {
      const coverId = props.restCover.get(x.id);
      const cover = coverId !== undefined ? g.staff.find((y) => y.id === coverId) : undefined;
      if (cover && !props.resting.has(cover.id) && shiftOnDuty(cover.shift, hourFloat))
        post.covered = true;
    }
    postMap.set(key, post);
  }
  const postsHere = [...postMap.values()];
  const uncoveredPosts = postsHere.filter((x) => !x.covered).map((x) => x.label);
  return (
    <div>
      <div className="mb-3">
        <ExpandableText label="員工輪班說明" className="text-sm leading-relaxed text-slate-600"
          text={`開幕編制 ${STAFF_PER_BRANCH} 人、人數與營收無限制（依盈利建議編制，可增減值班），點選個別員工資訊，下方就能直接選擇各種獎勵或懲戒。目前已開幕 ${g.branches.length} 間、基本編制 ${staffTotalForBranches(g.branches.length)} 人、全公司共 ${g.staff.length} 人（含獨立製造廠 10 人＋總部八部門 ${HQ_STAFF_COUNT} 人，只在台北）。先選擇分店，再用班別篩選選擇輪班人員：分店可勾選多人一次改早／晚／備用，15:00 自動換晚班；總部無晚班：八部門每部門 ${HQ_STAFF_PER_DEPT} 人固定班 9-18，只有客服部輪班覆蓋 9-21（3 人 9-18＋3 人 12-21）。考勤評分點選式：點優良／達標／不達標／嚴重分級看名單；帶薪休假監控隨時列出無職務帶薪休假佔資源員工，可點選逐人或多選一鍵解除職務並開除。`} />
      </div>
      <button type="button" aria-label="開啟全部分店員工集中管理，處理考勤控管、人員缺失與績效低於八十、高於九十的員工"
        onClick={props.onOpenCentralHr}
        className="mb-3 flex min-h-12 w-full items-center justify-center gap-1.5 rounded-2xl bg-[#17171c] px-3 py-3 font-black text-white">
        <Users size={17} />全部分店集中管理（考勤控管・人員缺失・績效）
      </button>
      <label className="mb-3 block text-sm font-black text-[#17171c]">
        選擇要管理輪班的分店
        <select aria-label="選擇要管理輪班的分店" value={props.staffBranchId}
          onChange={(e) => props.onSelectBranch(e.target.value)}
          className="mt-1.5 w-full rounded-2xl bg-white px-3.5 py-3 text-sm font-black text-slate-800 shadow-sm ring-1 ring-slate-200">
          {BRANCHES.filter((b) => g.branches.includes(b.id)).map((b) => (
            <option key={b.id} value={b.id}>
              {b.city}店（{g.staff.filter((x) => x.branchId === b.id).length} 人）
            </option>
          ))}
          <option value="taipei-factory">
            獨立製造廠（{g.staff.filter((x) => x.branchId === "taipei-factory").length} 人）
          </option>
          <option value="taipei-hq">
            總部辦公大樓・八部門（{g.staff.filter((x) => x.branchId === "taipei-hq").length} 人）
          </option>
        </select>
      </label>
      <p className="mb-3 rounded-2xl bg-white px-3.5 py-2.5 text-sm font-bold text-slate-700 shadow-sm">
        {isHq ? (
          <>{branchLabel}：共 {roster.length} 人・固定班 9-18 {roster.filter((x) => x.shift === "office").length} 人・
          客服晚段 12-21 {roster.filter((x) => x.shift === "serviceLate").length} 人・{offSummary(roster, g.day)}
          （無晚班，客服部輪班覆蓋 9-21）</>
        ) : (
          <>{branchLabel}：共 {roster.length} 人・早班 {roster.filter((x) => x.shift === "morning").length} 人・
          晚班 {roster.filter((x) => x.shift === "evening").length} 人・{offSummary(roster, g.day)}</>
        )}
        {missingCoverage.length > 0
          ? <span className="block text-xs font-black text-[#b45309]">覆蓋提醒：{missingCoverage.slice(0, 6).join("、")}{missingCoverage.length > 6 ? "…" : ""}，服務與收入會受影響。</span>
          : <span className="block text-xs font-black text-[#0a7a5c]">{isHq ? "八部門編制完整：9-18 全員在崗，客服部覆蓋至 21:00。" : "早晚班每個職位都有人值班，覆蓋完整。"}</span>}
      </p>
      <section aria-label={`${branchLabel}員工輪流休息狀態`} className="mb-3 rounded-2xl bg-[#f0fdfa] p-3.5 ring-1 ring-[#99f6e4]">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <span className="text-sm font-black text-[#134e4a]">員工輪流休息・{branchLabel}</span>
          {waitingHere.length > 0 && (
            <span className="text-[11px] font-bold text-[#134e4a]">排隊 {waitingHere.length} 人</span>
          )}
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
          休息中：{restingHere.length
            ? restingHere.map((x) => {
                const coverId = props.restCover.get(x.id);
                const cover = coverId !== undefined ? g.staff.find((y) => y.id === coverId) : undefined;
                return cover ? `${x.name}（${cover.name} 代班留守）` : x.name;
              }).join("、")
            : "目前無人"}
          {waitingHere.length > 0 && <><br />排隊等下一輪：{waitingHere.map((x) => x.name).join("、")}</>}
          <br />崗位留守：{postsHere.filter((x) => x.covered).length}/{postsHere.length} 個崗位有人
          {uncoveredPosts.length > 0
            ? <span className="font-black text-[#b91c1c]">・無人崗位：{uncoveredPosts.join("、")}（編制缺口，非輪休造成）</span>
            : "・全部崗位都有人留守"}
        </p>
        <div className="mt-1">
          <ExpandableText label="體力輪休規則" className="text-[11px] leading-relaxed text-slate-500"
            text={`體力每小時約消耗 4.5 點，半天（上半天 9-15／下半天 15-21）最多損失 ${HALF_DAY_ENERGY_LOSS_CAP} 點；連續值班滿 ${BREAK_DUE_WORKED_MINUTES} 分鐘或體力降到 ${BREAK_DUE_ENERGY} 以下自動排入輪休，休息室同時最多 ${REST_ROOM_CAPACITY} 人、每個崗位至少 1 人留守（崗位只有 1 人時先安排同事代班）。手動按「休息」也會遵守同一套規則，額滿或無人代班時會排入優先佇列。`} />
        </div>
      </section>
      {/* Manager interview */}
      <section aria-label="經理面試" className="mb-4 rounded-3xl bg-[#fff7fa] p-4 ring-1 ring-[#bfdbfe]">
        <h3 className="flex items-center gap-1.5 font-black text-[#17171c]">
          <UserCheck size={18} />經理面試・選擇適合入職的員工
        </h3>
        {roster.length >= cap ? (
          <p className="mt-2 text-sm font-bold text-slate-600">{branchLabel}員工已達固定編制上限（{cap} 人），暫時沒有職缺；分店人數無限制。</p>
        ) : !props.candidates ? (
          <div>
            <div className="mt-1.5">
              <ExpandableText label="面試說明" className="text-xs leading-relaxed text-slate-600"
                text="先選要補的職缺（應徵職務包含店長，店長應徵者經驗較深、期望薪資較高，錄取後直接是店長職級），經理會面試 3 位應徵者：每位都看得到應徵職務與背景經歷（前一份工作、學歷、證照），提問評估後再錄取最適合的人。能力強的應徵者期望薪資也較高。" />
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="選擇面試職缺">
              {vacancyRoles.map((r) => (
                <button key={r.id} type="button" aria-label={`面試${r.name}應徵者`}
                  onClick={() => props.onStartInterview(r.id)}
                  className="flex items-center gap-1 rounded-full bg-white px-3 py-2 text-xs font-black text-[#17171c] ring-1 ring-[#bfdbfe]">
                  {r.id === "security" ? <Shield size={13} /> : r.id === "chef" ? <ChefHat size={13} /> : r.id === "server" ? <UtensilsCrossed size={13} /> : <Briefcase size={13} />}
                  {r.name}（本店現有 {roster.filter((x) => x.role === r.id).length} 人）
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div>
            <div className="mt-2 flex items-center gap-2">
              <button type="button" aria-label="回到上一頁，重新選擇面試職缺"
                onClick={props.onBackInterview}
                className="flex items-center gap-1 rounded-full bg-white px-3.5 py-2.5 text-sm font-black text-[#17171c] shadow-sm ring-1 ring-[#bfdbfe]">
                <ArrowLeft size={16} />回到上一頁
              </button>
              <span className="text-xs font-bold text-slate-500">應徵列表・{props.candidates.length} 位應徵者</span>
            </div>
            <p className="mt-2 text-xs font-bold text-slate-600">
              正在面試「{ROLES.find((r) => r.id === props.interviewRole)?.name}」職缺：先看每位應徵者的職務與背景經歷，提問後看回答與適合度，再決定錄取或婉拒。不想面試這個職缺時，按「回到上一頁」重新選擇。
            </p>
            {props.candidates.length === 0 && (
              <p className="mt-2.5 rounded-2xl bg-white p-4 text-center text-sm font-bold text-slate-500 shadow-sm">
                這一輪應徵者都看完了，按上方「回到上一頁」選擇其他職缺。
              </p>
            )}
            <div className="mt-2.5 flex flex-col gap-2.5">
              {props.candidates.map((c) => {
                const fit = candidateFit(c, props.interviewRole);
                const signingFee = 2500 + c.skill * 55;
                const answers = (["skill", "team", "pressure"] as const)
                  .map((t) => props.asked[`${c.id}:${t}`]?.[0]).filter(Boolean) as string[];
                return (
                  <article key={c.id} aria-label={`應徵者 ${c.name}`} className="rounded-2xl bg-white p-3.5 shadow-sm">
                    <div className="flex items-start gap-2.5">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#17171c] font-black text-[#f5c542]">
                        {c.name.slice(0, 1)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-black text-slate-800">
                          {c.name}
                          <span className={`ml-1.5 rounded-full px-2 py-0.5 text-[10px] font-black ${fit >= 78 ? "bg-[#dcfce7] text-[#166534]" : fit >= 60 ? "bg-[#fef9c3] text-[#854d0e]" : "bg-[#fee2e2] text-[#991b1b]"}`}>
                            適合度 {fit}
                          </span>
                        </div>
                        <div className="text-xs leading-relaxed text-slate-500">
                          <span className="font-black text-[#17171c]">應徵職務：{ROLES.find((r) => r.id === c.desiredRole)?.name}</span>
                          （職缺：{ROLES.find((r) => r.id === props.interviewRole)?.name}）・經驗 {c.experience} 年・期望日薪 {fmt(c.wage)}
                          {c.desiredRole !== props.interviewRole && <span className="font-bold text-[#b45309]">（與職缺不同，錄取後能力打折）</span>}
                        </div>
                      </div>
                    </div>
                    <div className="mt-2 rounded-xl bg-[#f8fafc] px-3 py-2 text-xs leading-relaxed text-slate-600 ring-1 ring-slate-100">
                      <ExpandableText label={`${c.name}背景經歷`} className="text-xs leading-relaxed text-slate-600"
                        text={`背景經歷：${c.background}`} />
                      <span className="mt-1 block text-[11px] text-slate-500">
                        前一份工作：{c.previousJob}・學歷：{c.education}・證照：{c.certificate}
                      </span>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-[10px] font-bold text-slate-500">
                      {([["專業能力", c.skill], ["團隊合作", c.teamwork], ["抗壓可靠", c.reliability]] as const).map(([label, value]) => (
                        <div key={label}>
                          <div className="flex justify-between"><span>{label}</span><span>{value}</span></div>
                          <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
                            <div className={`h-full ${value >= 75 ? "bg-[#22c55e]" : value >= 55 ? "bg-[#f59e0b]" : "bg-[#ef4444]"}`} style={{ width: `${value}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label={`面試提問 ${c.name}`}>
                      {([["skill", "問專業經驗"], ["team", "問團隊合作"], ["pressure", "問抗壓應變"]] as const).map(([topic, label]) => (
                        <button key={topic} type="button" aria-label={`${label}：${c.name}`}
                          disabled={Boolean(props.asked[`${c.id}:${topic}`])}
                          onClick={() => props.onAsk(c, topic)}
                          className="rounded-full bg-[#ffe4ef] px-2.5 py-1.5 text-[11px] font-black text-[#17171c] disabled:opacity-40">
                          {label}
                        </button>
                      ))}
                    </div>
                    {answers.map((a, i) => (
                      <p key={i} className="mt-1.5 rounded-xl bg-[#f8fafc] px-3 py-2 text-xs leading-relaxed text-slate-700">{c.name}：{a}</p>
                    ))}
                    <div className="mt-2.5 flex gap-2">
                      <button type="button" aria-label={`錄取 ${c.name}，簽約金 ${fmt(signingFee)}`}
                        disabled={g.money < signingFee}
                        onClick={() => props.onHireCandidate(c)}
                        className="flex-1 rounded-xl bg-[#0a7a5c] py-2.5 text-sm font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
                        錄取入職・簽約金 {fmt(signingFee)}
                      </button>
                      <button type="button" aria-label={`婉拒 ${c.name}`}
                        onClick={() => props.onRejectCandidate(c)}
                        className="rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-black text-slate-600">
                        不適合
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </section>
      <div className="mb-2 grid grid-cols-4 gap-1.5" role="group" aria-label="依班別篩選員工">
        {(isHq
          ? ([["all", "全部"], ["office", "固定班 9-18"], ["serviceLate", "客服晚段"], ["off", "未上班"]] as const)
          : ([["all", "全部"], ["morning", "早班"], ["evening", "晚班"], ["off", "未上班"]] as const)).map(([key, label]) => {
          const count = key === "all" ? roster.length : roster.filter((x) => x.shift === key).length;
          const active = shiftFilter === key;
          return (
            <button key={key} type="button" aria-label={`顯示${label}員工，共 ${count} 人`} aria-pressed={active}
              onClick={() => setShiftFilter(key)}
              className={`rounded-2xl px-2 py-2.5 text-sm font-black ${active ? "bg-[#17171c] text-white" : period === key ? "bg-[#f5c542] text-[#7c2d12]" : "bg-white text-slate-600 shadow-sm"}`}>
              {label}<br />{count} 人
            </button>
          );
        })}
      </div>
      <div className="mb-3 rounded-2xl bg-[#17171c] p-3 text-white">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-sm font-black">已選擇 {selected.size} 位輪班人員</span>
          <button type="button" aria-label="全選目前顯示的員工"
            onClick={() => setSelected(new Set(visibleRoster.map((x) => x.id)))}
            className="rounded-full bg-white/15 px-2.5 py-1.5 text-xs font-black">全選顯示中</button>
          <button type="button" aria-label="清除已選擇的輪班人員"
            onClick={() => setSelected(new Set())}
            className="rounded-full bg-white/15 px-2.5 py-1.5 text-xs font-black">清除選擇</button>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-1.5" role="group" aria-label="把選取員工排入班別">
          {(isHq
            ? ([["office", "依制度排班 9-18／客服 9-21"], ["off", "改為備用"]] as const)
            : ([["morning", "排早班"], ["evening", "排晚班"], ["off", "改為備用"]] as const)).map(([shift, label]) => (
            <button key={shift} type="button" disabled={selected.size === 0}
              aria-label={`把選取的 ${selected.size} 位員工${label}`}
              onClick={() => { props.onBulkShift([...selected], shift); setSelected(new Set()); }}
              className="rounded-xl bg-[#f5c542] py-2.5 text-sm font-black text-[#17171c] disabled:bg-white/20 disabled:text-white/50">
              {label}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-[11px] leading-relaxed text-white/75">
          {isHq
            ? "總部無晚班：勾選員工後按「依制度排班」，非客服一律固定班 9-18，客服部自動排早段 9-18／晚段 12-21 維持 3+3 輪班；備用是不排班、不支薪。"
            : "勾選員工後，可一次改排到早班、晚班或備用（不排班、不支薪）；也可以在每位員工卡片直接按早班／晚班／備用。"}
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        {visibleRoster.map((s) => {
          const roleName = s.dept ? `總部・${s.dept}` : ROLES.find((r) => r.id === s.role)?.name ?? s.role;
          const zoneName = ZONES.find((z) => z.id === s.zone)?.name ?? "";
          const onDuty = shiftOnDuty(s.shift, hour);
          const isResting = props.resting.has(s.id);
          const isSelected = selected.has(s.id);
          const isQueued = !isResting && onDuty &&
            (props.restPriority.has(s.id) ||
              (s.workedSinceBreak ?? 0) >= BREAK_DUE_WORKED_MINUTES || s.energy <= BREAK_DUE_ENERGY);
          const coveringFor = [...props.restCover.entries()]
            .find(([, coverId]) => coverId === s.id)?.[0];
          const coveringName = coveringFor !== undefined
            ? g.staff.find((x) => x.id === coveringFor)?.name : undefined;
          const coverName = isResting && props.restCover.get(s.id) !== undefined
            ? g.staff.find((x) => x.id === props.restCover.get(s.id))?.name : undefined;
          return (
            <div key={s.id} className={`rounded-2xl px-3.5 py-2.5 shadow-sm ${isSelected ? "bg-[#fff8d6] ring-2 ring-[#f5c542]" : onDuty ? "bg-white" : "bg-slate-100 opacity-80"}`}>
              <div className="flex items-center gap-2.5">
                <input type="checkbox" checked={isSelected}
                  aria-label={`選擇${s.name}進行輪班調整，目前${staffShiftLabel(s, g.day)}`}
                  onChange={(e) => setSelected((prev) => {
                    const next = new Set(prev);
                    if (e.target.checked) next.add(s.id); else next.delete(s.id);
                    return next;
                  })}
                  className="h-6 w-6 shrink-0 accent-[#17171c]" />
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#17171c] text-sm font-black text-[#f5c542]">
                  {s.name.slice(0, 1)}
                </span>
                <button type="button" className="min-w-0 flex-1 text-left"
                  aria-expanded={expandedId === s.id}
                  aria-label={`${expandedId === s.id ? "收起" : "展開"} ${s.name} 的資訊與獎勵懲戒選項`}
                  onClick={() => setExpandedId(expandedId === s.id ? null : s.id)}>
                  <div className="text-sm font-bold text-slate-800">
                    {s.name}・{roleName}
                    <span className={`ml-1.5 rounded-full px-2 py-0.5 text-[10px] font-black ${isResting ? "bg-[#fee2e2] text-[#991b1b]" : onDuty ? "bg-[#dcfce7] text-[#166534]" : s.shift === "off" ? "bg-[#e0e7ff] text-[#3730a3]" : "bg-slate-200 text-slate-500"}`}>
                      {isResting ? `休息中${coverName ? `・${coverName} 代班` : ""}`
                        : coveringName ? `代班留守中（替 ${coveringName}）`
                        : isQueued ? "排隊等休息"
                        : onDuty ? "值班中" : staffShiftLabel(s, g.day)}
                    </span>
                  </div>
                  <div className="text-xs leading-snug text-slate-500">
                    {zoneName}・能力 {s.skill ?? 70}・績效 {staffPerformance(s)}・日薪 {fmt(s.wage ?? 450)}（每週結算）
                    {onDuty && <>・體力 {Math.round(s.energy)}・本半天已損失 {Math.round((s.halfDayEnergyLoss ?? 0) * 10) / 10}/{HALF_DAY_ENERGY_LOSS_CAP}・連續值班 {s.workedSinceBreak ?? 0} 分鐘</>}
                    ・考勤 {staffAttendance(s)}{s.trait ? `・${s.trait}` : ""}
                  </div>
                  <div className="text-[11px] font-black text-[#17171c]">
                    {expandedId === s.id ? "收起獎勵／懲戒選項 ▲" : "點選展開資訊・獎勵／懲戒 ▼"}
                  </div>
                </button>
                {onDuty && (
                  <button type="button"
                    aria-label={isResting ? `叫${s.name}回崗位`
                      : props.restPriority.has(s.id) ? `取消${s.name}的優先輪休排隊`
                      : `讓${s.name}去休息（休息室最多 ${REST_ROOM_CAPACITY} 人、崗位需留守）`}
                    onClick={() => props.onRest(s.id)}
                    className="shrink-0 rounded-xl bg-slate-100 px-2.5 py-2 text-xs font-black text-slate-600">
                    {isResting ? "回崗位" : props.restPriority.has(s.id) ? "取消排隊" : "休息"}
                  </button>
                )}
              </div>
              {expandedId === s.id && (
                <div className="mt-2 rounded-2xl bg-[#f8fafc] p-3 ring-1 ring-slate-200">
                  <p className="text-xs leading-relaxed text-slate-600">
                    <b className="text-slate-800">{s.name}</b>・{roleName}・績效 {staffPerformance(s)}
                    {staffPerformance(s) > 90 ? "（高於 90 分，可一鍵獎勵）" : ""}
                    ・能力 {s.skill ?? 70}・培訓 Lv.{s.trainingLv ?? 0}
                    ・日薪 {fmt(s.wage ?? 450)}・累計獎金 {fmt(s.bonusTotal ?? 0)}
                    ・股份 {s.shares ?? 0} 股・獎勵休假餘額 {s.leaveBalance ?? 0} 天{(s.leavePendingDays ?? 0) > 0 && (s.leaveScheduledDay ?? 0) > g.day ? `・已排輪休：第 ${s.leaveScheduledDay} 天（待休 ${s.leavePendingDays} 天，輪流排休）` : ""}
                    ・懲戒警告 {s.warnings ?? 0} 次
                    ・考勤 {staffAttendance(s)} 分（遲到 {s.lateCount ?? 0}・缺勤 {s.absentCount ?? 0}・早退 {s.earlyLeaveCount ?? 0}）
                  </p>
                  {staffLeaveReason(s, g.day) && (
                    <p className="mt-1.5 rounded-xl bg-[#ffedd5] px-2.5 py-2 text-xs font-bold leading-relaxed text-[#9a3412]">
                      未值班原因：{staffLeaveReason(s, g.day)!.label}・{staffLeaveReason(s, g.day)!.detail}
                      下方選項可排班回崗位、給休假，或到集中管理開除。
                    </p>
                  )}
                  {s.background && (
                    <ExpandableText label={`${s.name}背景`} className="mt-1 text-xs leading-relaxed text-slate-600"
                      text={`背景：${s.background}`} />
                  )}
                  <h4 className="mt-2 text-xs font-black text-[#166534]">獎勵 {s.name}</h4>
                  <div className="mt-1 grid grid-cols-3 gap-1.5" role="group" aria-label={`獎勵 ${s.name}`}>
                    <button type="button" disabled={props.money < 1000}
                      aria-label={`發給 ${s.name} 獎金一千澳幣`}
                      onClick={() => props.hrActions.onBonus(s.id, 1000)}
                      className="min-h-10 rounded-xl bg-[#b45309] px-1 py-2 text-xs font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
                      獎金 A$1,000
                    </button>
                    <button type="button" aria-label={`給 ${s.name} 獎勵休假一天並排入輪流排休`}
                      onClick={() => props.hrActions.onRewardLeave(s.id)}
                      className="min-h-10 rounded-xl bg-[#0e7490] px-1 py-2 text-xs font-black text-white">
                      獎勵休假 1 天
                    </button>
                    <button type="button" disabled={props.money < 2500}
                      aria-label={`安排 ${s.name} 參加員工培訓`}
                      onClick={() => props.hrActions.onTraining(s.id)}
                      className="min-h-10 rounded-xl bg-[#7c3aed] px-1 py-2 text-xs font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
                      員工培訓
                    </button>
                    <button type="button" aria-label={`為 ${s.name} 升職加薪`}
                      onClick={() => props.hrActions.onPromote(s.id)}
                      className="min-h-10 rounded-xl bg-[#9a3412] px-1 py-2 text-xs font-black text-white">
                      升職
                    </button>
                    <button type="button" aria-label={`第一人稱體驗 ${s.name} 的職位：${roleName}`}
                      onClick={() => props.onExperienceRole(s.role)}
                      className="col-span-2 min-h-10 rounded-xl bg-[#17171c] px-1 py-2 text-xs font-black text-white">
                      第一人稱體驗此職位（{roleName}）
                    </button>
                  </div>
                  <h4 className="mt-2.5 text-xs font-black text-[#991b1b]">懲戒 {s.name}</h4>
                  <div className="mt-1 grid grid-cols-4 gap-1.5" role="group" aria-label={`懲戒 ${s.name}`}>
                    <button type="button" aria-label={`對 ${s.name} 口頭警告`}
                      onClick={() => props.hrActions.onDiscipline(s.id, "verbal")}
                      className="min-h-10 rounded-xl bg-[#fef3c7] px-1 py-2 text-xs font-black text-[#92400e] ring-1 ring-[#fde68a]">
                      口頭警告
                    </button>
                    <button type="button" aria-label={`對 ${s.name} 書面警告`}
                      onClick={() => props.hrActions.onDiscipline(s.id, "written")}
                      className="min-h-10 rounded-xl bg-[#ffedd5] px-1 py-2 text-xs font-black text-[#9a3412] ring-1 ring-[#fed7aa]">
                      書面警告
                    </button>
                    <button type="button" aria-label={`為 ${s.name} 日薪減三十澳幣`}
                      onClick={() => props.hrActions.onAdjustWage(s.id, -30)}
                      className="min-h-10 rounded-xl bg-slate-200 px-1 py-2 text-xs font-black text-slate-700">
                      減薪 A$30
                    </button>
                    <button type="button" aria-label={`讓 ${s.name} 停職一天反省`}
                      onClick={() => props.hrActions.onDiscipline(s.id, "suspend")}
                      className="min-h-10 rounded-xl bg-[#fee2e2] px-1 py-2 text-xs font-black text-[#991b1b]">
                      停職一天
                    </button>
                  </div>
                </div>
              )}
              <button type="button" aria-label={`管理 ${s.name}：薪資加薪、獎金、獎勵休假、培訓、面談`}
                onClick={() => props.onManageStaff(s.id)}
                className="mt-2 flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#fff7ed] py-2 text-xs font-black text-[#9a3412] ring-1 ring-[#fed7aa]">
                <GraduationCap size={15} />培訓管理・薪資／獎金／休假／面談
              </button>
              <div className="mt-2 grid grid-cols-3 gap-1.5" role="group" aria-label={`選擇${s.name}的輪班班別`}>
                {(isHq
                  ? ([["office", "依制度排班"], ["off", "備用"]] as const)
                  : ([["morning", "早班"], ["evening", "晚班"], ["off", "備用"]] as const)).map(([shift, label]) => (
                  <button key={shift} type="button" aria-pressed={isCurrentPost(s, shift)}
                    aria-label={`將${s.name}排為${label}`}
                    onClick={() => props.onSetShift(s.id, shift)}
                    className={`rounded-xl py-2 text-xs font-black ${isCurrentPost(s, shift) ? "bg-[#17171c] text-white" : "bg-[#ffe4ef] text-[#17171c]"}`}>
                    {label}{isCurrentPost(s, shift) ? "・目前" : ""}
                  </button>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-2 text-[10px] font-bold text-slate-500">
                <span className="w-8">體力</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                  <div className={`h-full ${s.energy < 30 ? "bg-[#ef4444]" : "bg-[#22c55e]"}`} style={{ width: `${s.energy}%` }} />
                </div>
                <span className="w-8">心情</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                  <div className="h-full bg-[#f59e0b]" style={{ width: `${s.mood}%` }} />
                </div>
              </div>
            </div>
          );
        })}
        {visibleRoster.length === 0 && (
          <p className="rounded-2xl bg-white p-4 text-center text-sm font-bold text-slate-500 shadow-sm">
            這個班別目前沒有員工，可從其他班別勾選人員排過來。
          </p>
        )}
      </div>
    </div>
  );
}
