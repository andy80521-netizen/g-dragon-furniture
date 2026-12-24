import { useState } from "react";
import {
  AlertTriangle, BarChart3, Building2, ChevronDown, Coffee, Gauge, LineChart,
  ShieldCheck, Sparkles, TrendingDown, TrendingUp, Trophy, Users, Wallet,
} from "lucide-react";
import {
  BRANCH_GROWTH_POINT_POTENTIAL, BRANCH_REVENUE_STANDARD_DAY, fmt,
  REST_ROOM_CAPACITY, HALF_DAY_ENERGY_LOSS_CAP,
} from "./data";
import { ExpandableText } from "./management";

// 營運儀表板：讓玩家一眼看懂目前營收／盈利狀態（本週待結算、
// 未來 7 天推估、分店排行、成本率），並提供可直接執行的策略
// 建議選項。總部營運部數據規劃師的客流歸因、每日營運報告與
// 每週人事編制報告也放在這裡：依各店盈利分析需求員工、縮減
// 人事成本，玩家可一鍵重新編排全部分店人事管理。
// 所有數字都來自遊戲既有公式（分店毛利／薪資／總部產值與運營
// 成本／每週結算帳本），不是另外編造的展示數據。

export type DashboardPanel =
  | "promo" | "branches" | "upgrades" | "delivery" | "staff" | "hr" | "company" | "hq" | "products";

export interface BranchMetric {
  id: string;
  city: string;
  grossDay: number; // 每日營收估算（已扣在地宣傳成本）
  wagesDay: number;
  netDay: number;
  margin: number; // netDay / grossDay
  staffCount: number;
  onDuty: number; // 目前值班（計薪）人數
  recommended: number; // 規劃師建議編制（名冊，含輪休預備）
  recommendedPerShift: number; // 建議每班值班人數
  staffingAction: "lean" | "expand" | "keep";
  weeklyWageSaving: number; // 正數 = 每週省薪資
  weeklyNetDelta: number;
  projectedNetDay: number;
  staffingReason: string;
  growthPoints: number; // 努力累積成長點（無上限）
  standardProgress: number; // 營收 / 一致標準（1 = 達標，可超越）
  growthAdvice: string; // 數據規劃師下一步努力建議
  // 建議可直接點選執行：編排／宣傳／裝潢立即生效，代言／媒體
  // 預選該分店開啟宣傳管理挑選，keep = 已達標保持盈利。
  growthAction: "staffing" | "promo" | "renovation" | "endorsement" | "media" | "keep";
  price: number; // 0 平價 1 標準 2 精品
  promoCost: number; // 在地宣傳每日費用
  promoNet: number; // 依目前人手開啟宣傳的每日淨增收
  quality: number; // 精品條件 0-1（裝潢＋聲譽）
  bestPrice: number; // 目前最適合的售價定位
  stars: number; // 分店星級 0-3
  promo: boolean;
  renovation: number;
  renovationCost: number; // 下一級裝潢花費（滿級 0）
  activeStars: number;
  mediaActive: boolean;
  isCurrent: boolean;
}

export interface Suggestion {
  id: string;
  title: string;
  reason: string;
  impact: string;
  actionLabel: string;
  tone: "good" | "warn" | "bad";
  onAction: () => void;
}

export interface StrategyOption {
  id: string;
  title: string;
  desc: string;
  impact: string;
  actionLabel: string;
  onApply: () => void;
}

export interface DeclineReason {
  label: string;
  effectPct: number; // 負數 = 拉低客流的百分比
  note: string;
}

// 數據規劃師每週人事編制報告的單店建議列。
export interface WeeklyStaffingLine {
  branchId: string;
  city: string;
  action: "lean" | "expand" | "keep";
  currentRoster: number;
  currentOnDuty: number;
  recommendedRoster: number;
  recommendedPerShift: number;
  grossDay: number;
  netDay: number;
  projectedNetDay: number;
  weeklyWageSaving: number;
  weeklyNetDelta: number;
  growthPoints: number;
  standardProgress: number;
  reason: string;
}
export interface WeeklyStaffingReportView {
  week: number;
  day: number;
  plannerName: string;
  headline: string;
  branchCount: number;
  leanCount: number;
  expandCount: number;
  keepCount: number;
  currentOnDuty: number;
  recommendedOnDuty: number;
  currentWagesWeek: number;
  projectedWagesWeek: number;
  weeklyWageSaving: number;
  weeklyNetDelta: number;
  lines: WeeklyStaffingLine[];
}
// 即時規劃摘要（本週預覽）：不必等結算就能看建議並重新編排。
export interface StaffingPlanSummary {
  plannerName: string;
  branchCount: number;
  leanCount: number;
  expandCount: number;
  keepCount: number;
  currentOnDuty: number;
  recommendedOnDuty: number;
  currentWagesWeek: number;
  projectedWagesWeek: number;
  weeklyWageSaving: number;
  weeklyNetDelta: number;
  payrollRatio: number; // 目前分店人事成本率
  projectedPayrollRatio: number;
  nextReportDay: number; // 下一份每週人事報告產出日（結算日）
  lines: WeeklyStaffingLine[];
}
export interface DailyReportView {
  day: number;
  analystName: string;
  city: string;
  footfall: number;
  prevFootfall: number;
  customers: number;
  sales: number;
  conversionRate: number;
  headline: string;
  declineReasons: DeclineReason[];
  findings: string[];
  guidance: string[];
}

export interface DashboardData {
  day: number;
  week: number;
  money: number;
  satisfaction: number;
  branchCount: number;
  staffCount: number;
  todaySales: number;
  todayCustomers: number;
  todayConversion: number; // 0-1
  avgTicket: number;
  // 本週待結算（每週結算帳本）
  weekRevenue: number;
  pendingGross: number;
  pendingPayroll: number;
  pendingOps: number;
  weeklyBenefits: number;
  projectedWeekNet: number;
  projectedCashAfterSettlement: number;
  nextSettlementDay: number;
  lastWeekNet: number | null;
  settledWeeks: number;
  cumulativeNet: number;
  // 未來 7 天推估（依目前設定與編制的每日 run-rate × 7）
  dailyGross: number;
  dailyBranchGross: number;
  dailyFactoryOutput: number;
  dailyHqOutput: number;
  dailyPayroll: number;
  dailyOps: number;
  dailyBenefits: number;
  dailyNet: number;
  netMargin: number; // dailyNet / dailyGross
  payrollRatio: number; // dailyPayroll / dailyGross
  branches: BranchMetric[];
  suggestions: Suggestion[];
  strategies: StrategyOption[];
  // 數據規劃師每週人事編制報告與即時規劃
  staffingPlan: StaffingPlanSummary;
  weeklyReports: WeeklyStaffingReportView[];
  // 數據規劃師與客流歸因
  analystName: string;
  analystSkill: number;
  footfall: number;
  footfallBase: number;
  declineReasons: DeclineReason[];
  boosters: DeclineReason[];
  opportunities: string[];
  conversionEstimate: number;
  reports: DailyReportView[];
  // 員工輪休狀態（平均體力等摘要，不顯示各分店休息室使用狀況）
  avgEnergy: number;
  lowestEnergy: number;
  maxHalfDayLoss: number;
  halfDayLabel: string;
}

const PRICE_LABEL = ["平價", "標準", "精品"];
const pct = (v: number) => `${v >= 0 ? "+" : ""}${Math.round(v * 10) / 10}%`;
const ratioPct = (v: number) => `${Math.round(v * 1000) / 10}%`;

function Bar({ label, value, max, color, negative }: {
  label: string; value: number; max: number; color: string; negative?: boolean;
}) {
  const width = max > 0 ? Math.min(100, Math.abs(value) / max * 100) : 0;
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-24 shrink-0 font-bold text-slate-600">{label}</span>
      <span className="h-3 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-200">
        <span className="block h-full rounded-full" style={{ width: `${width}%`, background: color }} />
      </span>
      <span className={`w-24 shrink-0 text-right font-black tabular-nums ${negative ? "text-[#b91c1c]" : "text-slate-800"}`}>
        {negative ? `-${fmt(Math.abs(value))}` : fmt(value)}
      </span>
    </div>
  );
}

// 報告裡點選分店後，直接點選規劃師建議執行（不只是看文字）。
function AdviceExecuteButton(props: {
  branch: BranchMetric;
  money: number;
  onExecuteAdvice: (branchId: string) => void;
}) {
  const b = props.branch;
  if (b.growthAction === "keep") {
    return (
      <p className="mt-2 rounded-xl bg-[#dcfce7] px-3 py-2.5 text-center text-xs font-black text-[#166534]">
        建議：{b.growthAdvice}
      </p>
    );
  }
  const unaffordable = b.growthAction === "renovation" && props.money < b.renovationCost;
  const costNote = b.growthAction === "renovation" ? `・花費 ${fmt(b.renovationCost)}`
    : b.growthAction === "promo" ? `・每日 ${fmt(b.promoCost)}`
      : b.growthAction === "endorsement" || b.growthAction === "media"
        ? `・已預選${b.city}店` : "";
  // 建議文字旁邊直接放執行按鈕，點了就執行（如裝潢升級 Lv.3）。
  return (
    <div className="mt-2 flex items-center gap-2 rounded-xl bg-[#ecfdf5] px-3 py-2 ring-1 ring-[#a7f3d0]">
      <p className="min-w-0 flex-1 text-xs font-black leading-relaxed text-[#065f46]">
        建議：{b.growthAdvice}{costNote}
        {unaffordable && <span className="block text-[#b91c1c]">資金不足，需 {fmt(b.renovationCost)}</span>}
      </p>
      <button type="button" disabled={unaffordable}
        aria-label={unaffordable
          ? `${b.city}店裝潢資金不足，需要 ${fmt(b.renovationCost)}，無法直接執行`
          : `直接執行${b.city}店營收業績建議：${b.growthAdvice}${costNote}`}
        onClick={() => props.onExecuteAdvice(b.id)}
        className="min-h-11 shrink-0 rounded-xl bg-[#0a7a5c] px-4 py-2.5 text-sm font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
        直接執行
      </button>
    </div>
  );
}

export interface BranchActionHandlers {
  onExecuteAdvice: (branchId: string) => void;
  onRenovate: (branchId: string) => void; // 裝潢升級
  onAdjustStaff: (branchId: string) => void; // 依建議編排人事
  onAdjustOnDuty: (branchId: string, deltaPerShift: 1 | -1) => void; // 人員擴編／縮減值班
  onTogglePromo: (branchId: string) => void; // 增加／關閉在地宣傳
  onOpenPromoForBranch: (branchId: string) => void; // 預選該店：簽代言／投媒體
  onVisit: (branchId: string) => void;
}

// 建議選項直接點選執行：裝潢升級、人員擴編、增加宣傳等。
function BranchOptionGrid(props: {
  branch: BranchMetric;
  money: number;
  actions: BranchActionHandlers;
}) {
  const b = props.branch;
  const a = props.actions;
  const renoMax = b.renovation >= 5;
  const renoUnaffordable = !renoMax && props.money < b.renovationCost;
  const opt = "min-h-11 rounded-xl px-2 py-2 text-xs font-black disabled:bg-slate-200 disabled:text-slate-400";
  return (
    <div className="mt-1.5 grid grid-cols-2 gap-1.5" role="group"
      aria-label={`${b.city}店營收業績建議選項，點選直接執行`}>
      <button type="button" disabled={renoMax || renoUnaffordable}
        aria-label={renoMax ? `${b.city}店裝潢已滿級`
          : renoUnaffordable ? `${b.city}店裝潢升級資金不足，需要 ${fmt(b.renovationCost)}`
            : `裝潢升級${b.city}店到 Lv.${b.renovation + 1}，花費 ${fmt(b.renovationCost)}，成長加二點五點`}
        onClick={() => a.onRenovate(b.id)}
        className={`${opt} bg-[#ffedd5] text-[#9a3412] ring-1 ring-[#fed7aa]`}>
        {renoMax ? "裝潢滿級" : `裝潢升級 Lv.${b.renovation + 1}・${fmt(b.renovationCost)}`}
      </button>
      <button type="button"
        aria-label={`人員擴編${b.city}店，增加值班每班加一人共加兩人，不足時招募新人`}
        onClick={() => a.onAdjustOnDuty(b.id, 1)}
        className={`${opt} bg-[#dbeafe] text-[#1d4ed8]`}>
        人員擴編・值班 +2
      </button>
      <button type="button"
        aria-label={b.promo ? `關閉${b.city}店在地宣傳`
          : `增加宣傳，開啟${b.city}店在地宣傳，每日費用 ${fmt(b.promoCost)}，人手足夠效果才完整`}
        onClick={() => a.onTogglePromo(b.id)}
        className={`${opt} bg-[#fff7ed] text-[#9a3412] ring-1 ring-[#fed7aa]`}>
        {b.promo ? "關閉在地宣傳" : `在地宣傳・每日 ${fmt(b.promoCost)}`}
      </button>
      <button type="button"
        aria-label={`依規劃師建議編排${b.city}店人事，建議編制 ${b.recommended} 人`}
        onClick={() => a.onAdjustStaff(b.id)}
        className={`${opt} bg-[#17171c] text-white`}>
        依建議編排人事
      </button>
      <button type="button"
        aria-label={`簽${b.city}店當地明星代言，已預選${b.city}店開啟宣傳管理挑選`}
        onClick={() => a.onOpenPromoForBranch(b.id)}
        className={`${opt} bg-[#fdf2f8] text-[#9d174d] ring-1 ring-[#fbcfe8]`}>
        簽當地明星代言
      </button>
      <button type="button"
        aria-label={`投放${b.city}店媒體宣傳，已預選${b.city}店開啟宣傳管理投放電視網路廣告牌`}
        onClick={() => a.onOpenPromoForBranch(b.id)}
        className={`${opt} bg-[#f5f3ff] text-[#5b21b6] ring-1 ring-[#ddd6fe]`}>
        投放媒體宣傳
      </button>
      <button type="button"
        aria-label={`縮減${b.city}店值班，每班減一人共減兩人，改為備用不裁員`}
        onClick={() => a.onAdjustOnDuty(b.id, -1)}
        className={`${opt} bg-[#dcfce7] text-[#166534]`}>
        縮減值班 -2
      </button>
      <button type="button" aria-label={`前往${b.city}店巡視`}
        onClick={() => a.onVisit(b.id)}
        className={`${opt} bg-slate-100 text-slate-700`}>
        前往巡視
      </button>
    </div>
  );
}

// 報告內單店查閱：營收利潤重點＋首選建議＋建議選項直接執行。
function BranchReportDetail(props: {
  branch: BranchMetric;
  money: number;
  actions: BranchActionHandlers;
}) {
  const b = props.branch;
  return (
    <div>
      <div className="grid grid-cols-3 gap-1.5 text-center" aria-label={`${b.city}店營收利潤明細`}>
        {([
          ["營收/日", fmt(b.grossDay)],
          ["薪資/日", fmt(b.wagesDay)],
          ["淨利/日", fmt(b.netDay)],
          ["淨利/週", fmt(b.netDay * 7)],
          ["標準進度", `${Math.round(b.standardProgress * 100)}%`],
          ["成長點", `${b.growthPoints} 點`],
        ] as const).map(([label, value]) => (
          <div key={label} className="rounded-xl bg-slate-50 px-1 py-2 ring-1 ring-slate-200">
            <div className="text-[10px] font-bold text-slate-500">{label}</div>
            <div className={`text-xs font-black tabular-nums ${label.startsWith("淨利") && b.netDay < 0 ? "text-[#991b1b]" : "text-slate-800"}`}>{value}</div>
          </div>
        ))}
      </div>
      <p className="mt-1.5 text-[11px] font-bold leading-relaxed text-slate-500">
        {PRICE_LABEL[b.price]}・裝潢 Lv.{b.renovation}
        {b.promo ? "・宣傳中" : "・未宣傳"}
        {b.activeStars ? `・代言 ${b.activeStars} 位` : "・無代言"}
        {b.mediaActive ? "・媒體中" : ""}
        ・值班 {b.onDuty} 人（建議每班 {b.recommendedPerShift} 人）
      </p>
      <AdviceExecuteButton branch={b} money={props.money}
        onExecuteAdvice={props.actions.onExecuteAdvice} />
      <BranchOptionGrid branch={b} money={props.money} actions={props.actions} />
    </div>
  );
}

export function DashboardPanel(props: {
  data: DashboardData;
  onPrice: (branchId: string, price: number) => void;
  onTogglePromo: (branchId: string) => void;
  onAdjustStaff: (branchId: string) => void;
  onAdjustOnDuty: (branchId: string, deltaPerShift: 1 | -1) => void; // 手動增加／縮減值班
  onRearrangeStaffing: () => void; // 一鍵重新編排全部分店人事管理
  onExecuteAdvice: (branchId: string) => void; // 直接執行該分店營收業績建議
  onRenovate: (branchId: string) => void; // 裝潢升級選項
  onOpenPromoForBranch: (branchId: string) => void; // 預選該店簽代言／投媒體
  onVisit: (branchId: string) => void;
  onOpenPanel: (panel: DashboardPanel) => void;
}) {
  const d = props.data;
  const [sort, setSort] = useState<"netDesc" | "netAsc" | "grossDesc">("netDesc");
  const [expanded, setExpanded] = useState<string | null>(null);
  // 數據分析／策略選項／每日報告：先只顯示重點，點選後才展開詳細說明。
  const [openDetail, setOpenDetail] = useState<string | null>(null);
  const [expandedStandard, setExpandedStandard] = useState<string | null>(null);
  const [expandedStaffing, setExpandedStaffing] = useState<string | null>(null);
  // 觀察報告（每日／每週）裡點選分店查閱：key = 報告:分店
  const [expandedReportBranch, setExpandedReportBranch] = useState<string | null>(null);
  // 每週人事報告點選方式：一次只顯示 3 筆，點「下一組」看下 3 筆。
  const [staffingPage, setStaffingPage] = useState(0);
  const [reportPages, setReportPages] = useState<Record<number, number>>({});
  const REPORT_PAGE_SIZE = 3;
  const reportPager = (
    label: string, total: number, page: number, setPage: (n: number) => void,
  ) => {
    const pages = Math.max(1, Math.ceil(total / REPORT_PAGE_SIZE));
    const cur = Math.min(page, pages - 1);
    if (total <= REPORT_PAGE_SIZE) return null;
    return (
      <div className="mt-2 flex items-center gap-1.5" role="group" aria-label={`${label}分頁，一次顯示三筆`}>
        <button type="button" disabled={cur <= 0}
          aria-label={`${label}上一組三筆`}
          onClick={() => setPage(Math.max(0, cur - 1))}
          className="min-h-10 flex-1 rounded-xl bg-white/15 px-2 py-2 text-xs font-black text-white disabled:opacity-40">
          ← 上一組
        </button>
        <span className="shrink-0 text-[11px] font-black text-white/80">
          第 {cur * REPORT_PAGE_SIZE + 1}-{Math.min(total, (cur + 1) * REPORT_PAGE_SIZE)} 筆／共 {total} 筆
        </span>
        <button type="button" disabled={cur >= pages - 1}
          aria-label={`${label}下一組三筆`}
          onClick={() => setPage(Math.min(pages - 1, cur + 1))}
          className="min-h-10 flex-1 rounded-xl bg-[#f5c542] px-2 py-2 text-xs font-black text-[#17171c] disabled:opacity-40">
          下一組 →
        </button>
      </div>
    );
  };
  const branchById = new Map(d.branches.map((b) => [b.id, b]));
  const branchActions: BranchActionHandlers = {
    onExecuteAdvice: props.onExecuteAdvice,
    onRenovate: props.onRenovate,
    onAdjustStaff: props.onAdjustStaff,
    onAdjustOnDuty: props.onAdjustOnDuty,
    onTogglePromo: props.onTogglePromo,
    onOpenPromoForBranch: props.onOpenPromoForBranch,
    onVisit: props.onVisit,
  };
  const toggleDetail = (key: string) =>
    setOpenDetail((prev) => (prev === key ? null : key));
  const branches = [...d.branches].sort((a, b) =>
    sort === "netDesc" ? b.netDay - a.netDay
      : sort === "netAsc" ? a.netDay - b.netDay
        : b.grossDay - a.grossDay);
  const maxBranchNet = Math.max(1, ...d.branches.map((b) => Math.abs(b.netDay)));
  const latestReport = d.reports[0] ?? null;
  const footfallDelta = latestReport && latestReport.prevFootfall > 0
    ? (latestReport.footfall - latestReport.prevFootfall) / latestReport.prevFootfall * 100
    : null;
  const costTotal = d.pendingPayroll + d.pendingOps + d.weeklyBenefits;
  const costShare = d.pendingGross > 0 ? Math.min(100, costTotal / d.pendingGross * 100) : 0;
  const reachedStandard = d.branches.filter((b) => b.standardProgress >= 1).length;
  const teamGrossDay = d.branches.reduce((a, b) => a + b.grossDay, 0);
  const avgStandardProgress = d.branches.length
    ? d.branches.reduce((a, b) => a + b.standardProgress, 0) / d.branches.length : 0;
  const laggingBranches = [...d.branches]
    .sort((a, b) => a.standardProgress - b.standardProgress);
  // 觀察報告內各分店營收業績建議：點選分店查閱，建議選項直接執行。
  const renderReportBranches = (reportKey: string) => (
    <div className="mt-3">
      <div className="text-xs font-black text-[#17171c]">
        各分店營收業績建議（點選分店查閱・建議選項直接執行）
      </div>
      <ul className="mt-1.5 flex flex-col gap-1.5">
        {laggingBranches.map((b) => {
          const key = `${reportKey}:${b.id}`;
          const lineOpen = expandedReportBranch === key;
          return (
            <li key={b.id} className="rounded-2xl bg-slate-50 ring-1 ring-slate-200">
              <button type="button" aria-expanded={lineOpen}
                aria-label={`${lineOpen ? "收起" : "點選查閱"}觀察報告${b.city}店營收業績建議，營收 ${fmt(b.grossDay)} 每日，淨利 ${fmt(b.netDay)} 每日，標準進度 ${Math.round(b.standardProgress * 100)}%，建議${b.growthAdvice}`}
                onClick={() => setExpandedReportBranch(lineOpen ? null : key)}
                className="flex w-full flex-wrap items-center gap-1.5 px-3.5 py-2.5 text-left text-sm">
                <span className="font-black text-slate-800">{b.city}店</span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-black ${
                  b.standardProgress >= 1 ? "bg-[#dcfce7] text-[#166534]" : "bg-[#ffedd5] text-[#9a3412]"}`}>
                  標準 {Math.round(b.standardProgress * 100)}%
                </span>
                <span className="text-xs font-bold text-slate-500">
                  營收 {fmt(b.grossDay)}/日・淨利 {fmt(b.netDay)}/日
                </span>
                <span className="w-full text-[11px] font-bold text-[#166534]">
                  建議：{b.growthAdvice}
                </span>
                <ChevronDown size={16} aria-hidden="true"
                  className={`ml-auto shrink-0 text-slate-400 transition-transform ${lineOpen ? "rotate-180" : ""}`} />
              </button>
              {lineOpen && (
                <div className="border-t border-slate-200 px-3.5 pb-3 pt-2">
                  <BranchReportDetail branch={b} money={d.money} actions={branchActions} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <div className="flex flex-col gap-3">
      {/* 數據規劃師即時歸因：重點先行，點選展開詳細 */}
      <section aria-label="營運部數據規劃師即時分析" className="rounded-3xl bg-[#0f766e] p-4 text-white shadow-sm">
        <button type="button" aria-expanded={openDetail === "analyst"}
          aria-label={`${openDetail === "analyst" ? "收起" : "點選展開"}數據規劃師詳細分析，客流指數 ${d.footfall.toFixed(1)}`}
          onClick={() => toggleDetail("analyst")}
          className="flex w-full items-start gap-2.5 text-left">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/15">
            <BarChart3 size={21} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-black leading-tight">
              數據規劃師分析
            </span>
            <span className="block text-xs font-bold leading-relaxed text-white/85">
              {d.analystName}（能力 {d.analystSkill}）・{d.declineReasons.length
                ? `客流主因：${d.declineReasons[0]!.label} ${pct(d.declineReasons[0]!.effectPct)}`
                : "客流正常"}
              {d.opportunities.length ? `・增收機會 ${d.opportunities.length} 項` : ""}
            </span>
            <span className="mt-0.5 block text-[11px] font-black text-[#f5c542]">
              {openDetail === "analyst" ? "收起 ▲" : "點選看詳細 ▼"}
            </span>
          </span>
          <span className="shrink-0 text-right">
            <span className="block text-lg font-black leading-none">{d.footfall.toFixed(1)}</span>
            <span className="block text-[10px] font-bold text-white/80">客流 人/分鐘</span>
            {footfallDelta !== null && (
              <span className={`block text-[11px] font-black ${footfallDelta < 0 ? "text-[#fecdd3]" : "text-[#bbf7d0]"}`}>
                較前日 {pct(footfallDelta)}
              </span>
            )}
          </span>
          <ChevronDown size={18} aria-hidden="true"
            className={`mt-1 shrink-0 transition-transform ${openDetail === "analyst" ? "rotate-180" : ""}`} />
        </button>
        {openDetail === "analyst" && (
          <div className="mt-3 flex flex-col gap-2">
            {d.declineReasons.length > 0 ? (
              <div className="rounded-2xl bg-black/20 p-3">
                <div className="flex items-center gap-1.5 text-sm font-black">
                  <TrendingDown size={16} />客流減少原因
                </div>
                <ul className="mt-1.5 flex flex-col gap-1.5">
                  {d.declineReasons.map((r) => (
                    <li key={r.label} className="flex items-start gap-2 text-xs leading-relaxed">
                      <span className="shrink-0 rounded-full bg-[#e11d48] px-2 py-0.5 font-black tabular-nums">
                        {pct(r.effectPct)}
                      </span>
                      <span><b>{r.label}</b>：{r.note}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="rounded-2xl bg-black/20 p-3 text-xs leading-relaxed">
                各因子正常或加分中。
              </p>
            )}
            {d.boosters.length > 0 && (
              <p className="text-xs leading-relaxed text-white/90">
                <b>拉高客流：</b>
                {d.boosters.map((b) => `${b.label} ${pct(b.effectPct)}`).join("・")}
              </p>
            )}
            {d.opportunities.length > 0 && (
              <div className="rounded-2xl bg-white/10 p-3">
                <div className="flex items-center gap-1.5 text-sm font-black">
                  <TrendingUp size={16} />增收機會
                </div>
                <ul className="mt-1 list-disc pl-5 text-xs leading-relaxed text-white/95">
                  {d.opportunities.map((o) => <li key={o}>{o}</li>)}
                </ul>
              </div>
            )}
            <p className="text-[11px] leading-relaxed text-white/75">
              基礎客流 {d.footfallBase.toFixed(1)}・成交率 {ratioPct(d.todayConversion)}
            </p>
          </div>
        )}
      </section>

      {/* 每週人事編制報告：數據規劃師依各店盈利分析需求員工 */}
      <section aria-label="數據規劃師每週人事編制報告" className="rounded-3xl bg-[#17171c] p-4 text-white shadow-sm">
        <div className="flex items-start gap-2.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#f5c542] text-[#17171c]">
            <Users size={21} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-black leading-tight">
              每週人事報告
            </span>
            <span className="block text-xs font-bold leading-relaxed text-white/85">
              規劃師 {d.staffingPlan.plannerName}・精簡 {d.staffingPlan.leanCount}・擴編 {d.staffingPlan.expandCount}・維持 {d.staffingPlan.keepCount} 間
            </span>
          </span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-2xl bg-white/10 px-3 py-2.5">
            <div className="text-[11px] font-bold text-white/70">值班人數（計薪）</div>
            <div className="font-black tabular-nums">
              {d.staffingPlan.currentOnDuty} → 建議 {d.staffingPlan.recommendedOnDuty} 人
            </div>
            <div className="text-[11px] text-white/75">
              人事成本率 {ratioPct(d.staffingPlan.payrollRatio)} → {ratioPct(d.staffingPlan.projectedPayrollRatio)}
            </div>
          </div>
          <div className="rounded-2xl bg-white/10 px-3 py-2.5">
            <div className="text-[11px] font-bold text-white/70">每週薪資推估</div>
            <div className="font-black tabular-nums">
              {fmt(d.staffingPlan.currentWagesWeek)} → {fmt(d.staffingPlan.projectedWagesWeek)}
            </div>
            <div className={`text-[11px] font-black ${d.staffingPlan.weeklyWageSaving >= 0 ? "text-[#bbf7d0]" : "text-[#fde68a]"}`}>
              {d.staffingPlan.weeklyWageSaving >= 0
                ? `每週省薪資 ${fmt(d.staffingPlan.weeklyWageSaving)}`
                : `擴編每週增薪資 ${fmt(-d.staffingPlan.weeklyWageSaving)}`}
              ・淨利{d.staffingPlan.weeklyNetDelta >= 0 ? "增" : "減"} {fmt(Math.abs(d.staffingPlan.weeklyNetDelta))}/週
            </div>
          </div>
        </div>
        <button type="button"
          aria-label={`一鍵重新編排全部分店人事管理，依數據規劃師每週報告建議精簡 ${d.staffingPlan.leanCount} 間擴編 ${d.staffingPlan.expandCount} 間`}
          onClick={props.onRearrangeStaffing}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-1.5 rounded-2xl bg-[#f5c542] px-3 py-3 font-black text-[#17171c]">
          <Users size={18} />一鍵重新編排全部分店人事
        </button>
        <p className="mt-1.5 text-[11px] leading-relaxed text-white/70">
          精簡是改為備用，不裁員；擴編只在增收高於薪資時。下份報告第 {d.staffingPlan.nextReportDay} 天。
          單店也可點下方分店手動增加／縮減值班。
        </p>
        <button type="button" aria-expanded={openDetail === "staffing-lines"}
          aria-label={`${openDetail === "staffing-lines" ? "收起" : "點選展開"}各分店人事編制建議詳細`}
          onClick={() => toggleDetail("staffing-lines")}
          className="mt-2 flex w-full items-center justify-between rounded-2xl bg-white/10 px-3.5 py-2.5 text-left text-sm font-black">
          各分店建議（點選分店看詳細）
          <ChevronDown size={18} aria-hidden="true"
            className={`shrink-0 transition-transform ${openDetail === "staffing-lines" ? "rotate-180" : ""}`} />
        </button>
        {openDetail === "staffing-lines" && (
          <>
          <p className="mt-2 text-[11px] font-black text-[#f5c542]">
            點選分店看詳細・一次只顯示 3 筆人事報告
          </p>
          <ul className="mt-1.5 flex flex-col gap-1.5">
            {[...d.staffingPlan.lines]
              .sort((a, b) => Math.abs(b.weeklyNetDelta) - Math.abs(a.weeklyNetDelta))
              .slice(
                Math.min(staffingPage, Math.max(0, Math.ceil(d.staffingPlan.lines.length / REPORT_PAGE_SIZE) - 1)) * REPORT_PAGE_SIZE,
                Math.min(staffingPage, Math.max(0, Math.ceil(d.staffingPlan.lines.length / REPORT_PAGE_SIZE) - 1)) * REPORT_PAGE_SIZE + REPORT_PAGE_SIZE)
              .map((l) => {
                const open = expandedStaffing === l.branchId;
                return (
                <li key={l.branchId} className="rounded-2xl bg-white text-slate-800">
                  <button type="button" aria-expanded={open}
                    aria-label={`${open ? "收起" : "點選展開"}${l.city}店人事建議，${l.action === "lean" ? "精簡" : l.action === "expand" ? "擴編" : "維持"}，值班 ${l.currentOnDuty} 人建議每班 ${l.recommendedPerShift} 人`}
                    onClick={() => setExpandedStaffing(open ? null : l.branchId)}
                    className="flex w-full flex-wrap items-center gap-1.5 px-3.5 py-2.5 text-left text-sm">
                    <span className="font-black">{l.city}店</span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-black ${
                      l.action === "lean" ? "bg-[#dcfce7] text-[#166534]"
                        : l.action === "expand" ? "bg-[#dbeafe] text-[#1d4ed8]"
                          : "bg-slate-200 text-slate-600"}`}>
                      {l.action === "lean" ? "精簡" : l.action === "expand" ? "擴編" : "維持"}
                    </span>
                    <span className="text-xs font-bold text-slate-500">
                      值班 {l.currentOnDuty} → 每班 {l.recommendedPerShift} 人
                    </span>
                    <span className={`ml-auto text-xs font-black tabular-nums ${l.weeklyWageSaving >= 0 ? "text-[#166534]" : "text-[#b45309]"}`}>
                      {l.weeklyWageSaving >= 0 ? `省 ${fmt(l.weeklyWageSaving)}/週` : `增薪 ${fmt(-l.weeklyWageSaving)}/週`}
                    </span>
                    <ChevronDown size={16} aria-hidden="true"
                      className={`shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
                  </button>
                  {open && (
                    <div className="border-t border-slate-100 px-3.5 pb-3 pt-2">
                      <p className="text-[11px] leading-relaxed text-slate-500">
                        建議編制 {l.recommendedRoster} 人・淨利 {fmt(l.netDay)}/日 → 推估 {fmt(l.projectedNetDay)}/日
                        ・標準進度 {Math.round(l.standardProgress * 100)}%
                        <br />{l.reason}
                      </p>
                      {branchById.get(l.branchId) && (
                        <>
                          <AdviceExecuteButton branch={branchById.get(l.branchId)!} money={d.money}
                            onExecuteAdvice={props.onExecuteAdvice} />
                          <BranchOptionGrid branch={branchById.get(l.branchId)!} money={d.money}
                            actions={branchActions} />
                        </>
                      )}
                    </div>
                  )}
                </li>
                );
              })}
          </ul>
          {reportPager("各分店人事建議", d.staffingPlan.lines.length, staffingPage, setStaffingPage)}
          </>
        )}
        {d.weeklyReports.length > 0 && (
          <div className="mt-2 flex flex-col gap-1.5">
            {d.weeklyReports.map((r) => {
              const open = openDetail === `weekly:${r.week}`;
              return (
                <div key={r.week} className="rounded-2xl bg-white/10">
                  <button type="button" aria-expanded={open}
                    aria-label={`${open ? "收起" : "點選展開"}第 ${r.week} 週人事編制報告詳細`}
                    onClick={() => toggleDetail(`weekly:${r.week}`)}
                    className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left">
                    <span className="shrink-0 text-sm font-black">第 {r.week} 週報告</span>
                    <span className="min-w-0 flex-1 truncate text-xs font-bold text-white/80">
                      精簡 {r.leanCount}・擴編 {r.expandCount}・維持 {r.keepCount} 間
                    </span>
                    <span className="shrink-0 text-xs font-black tabular-nums text-[#f5c542]">
                      {r.weeklyWageSaving >= 0 ? `省 ${fmt(r.weeklyWageSaving)}/週` : `增薪 ${fmt(-r.weeklyWageSaving)}/週`}
                    </span>
                    <ChevronDown size={17} aria-hidden="true"
                      className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
                  </button>
                  {open && (
                    <div className="border-t border-white/15 px-3.5 pb-3 pt-2">
                      <p className="text-xs leading-relaxed text-white/90">{r.headline}</p>
                      <p className="mt-1 text-[11px] leading-relaxed text-white/70">
                        值班 {r.currentOnDuty} → 建議 {r.recommendedOnDuty} 人
                        ・薪資 {fmt(r.currentWagesWeek)} → {fmt(r.projectedWagesWeek)}/週
                      </p>
                      <p className="mt-1.5 text-[11px] font-black text-[#f5c542]">
                        點選分店查閱營收業績・直接點選建議選項執行・一次只顯示 3 筆
                      </p>
                      <ul className="mt-1.5 flex flex-col gap-1.5">
                        {[...r.lines]
                          .sort((a, b) => Math.abs(b.weeklyNetDelta) - Math.abs(a.weeklyNetDelta))
                          .slice(
                            Math.min(reportPages[r.week] ?? 0, Math.max(0, Math.ceil(r.lines.length / REPORT_PAGE_SIZE) - 1)) * REPORT_PAGE_SIZE,
                            Math.min(reportPages[r.week] ?? 0, Math.max(0, Math.ceil(r.lines.length / REPORT_PAGE_SIZE) - 1)) * REPORT_PAGE_SIZE + REPORT_PAGE_SIZE)
                          .map((l) => {
                            const key = `weekly:${r.week}:${l.branchId}`;
                            const lineOpen = expandedReportBranch === key;
                            const branch = branchById.get(l.branchId);
                            return (
                              <li key={l.branchId} className="rounded-2xl bg-white text-slate-800">
                                <button type="button" aria-expanded={lineOpen}
                                  aria-label={`${lineOpen ? "收起" : "點選查閱"}第 ${r.week} 週報告${l.city}店營收業績建議，${l.action === "lean" ? "精簡" : l.action === "expand" ? "擴編" : "維持"}，值班 ${l.currentOnDuty} 人建議每班 ${l.recommendedPerShift} 人`}
                                  onClick={() => setExpandedReportBranch(lineOpen ? null : key)}
                                  className="flex w-full flex-wrap items-center gap-1.5 px-3.5 py-2.5 text-left text-sm">
                                  <span className="font-black">{l.city}店</span>
                                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-black ${
                                    l.action === "lean" ? "bg-[#dcfce7] text-[#166534]"
                                      : l.action === "expand" ? "bg-[#dbeafe] text-[#1d4ed8]"
                                        : "bg-slate-200 text-slate-600"}`}>
                                    {l.action === "lean" ? "精簡" : l.action === "expand" ? "擴編" : "維持"}
                                  </span>
                                  <span className="text-xs font-bold text-slate-500">
                                    值班 {l.currentOnDuty} → 每班 {l.recommendedPerShift} 人
                                    ・淨利 {fmt(l.netDay)}/日
                                  </span>
                                  <ChevronDown size={16} aria-hidden="true"
                                    className={`ml-auto shrink-0 text-slate-400 transition-transform ${lineOpen ? "rotate-180" : ""}`} />
                                </button>
                                {lineOpen && (
                                  <div className="border-t border-slate-100 px-3.5 pb-3 pt-2">
                                    <p className="mb-2 text-[11px] leading-relaxed text-slate-500">
                                      報告當時：營收 {fmt(l.grossDay)}/日・淨利 {fmt(l.netDay)}/日
                                      ・標準 {Math.round(l.standardProgress * 100)}%・{l.reason}
                                      {branch && <> 目前營收 {fmt(branch.grossDay)}/日・淨利 {fmt(branch.netDay)}/日。</>}
                                    </p>
                                    {branch
                                      ? <BranchReportDetail branch={branch} money={d.money} actions={branchActions} />
                                      : <p className="text-xs font-bold text-slate-500">此分店目前未開幕，無法執行建議。</p>}
                                  </div>
                                )}
                              </li>
                            );
                          })}
                      </ul>
                      {reportPager(`第 ${r.week} 週人事報告`, r.lines.length,
                        reportPages[r.week] ?? 0,
                        (n) => setReportPages((prev) => ({ ...prev, [r.week]: n })))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 分店營收一致標準：團隊業績・平衡競爭・營收無上限 */}
      <section aria-label="分店營收一致標準與團隊業績" className="rounded-3xl bg-[#7c2d12] p-4 text-white shadow-sm">
        <div className="flex items-start gap-2.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#f5c542] text-[#17171c]">
            <Trophy size={21} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-black leading-tight">營收標準・團隊業績</span>
            <span className="block text-xs font-bold leading-relaxed text-white/85">
              標準 {fmt(BRANCH_REVENUE_STANDARD_DAY)}/日・達標 {reachedStandard}/{d.branches.length} 間
              ・平均 {Math.round(avgStandardProgress * 100)}%・無上限
            </span>
          </span>
          <span className="shrink-0 text-right">
            <span className="block text-lg font-black leading-none">{fmt(teamGrossDay)}</span>
            <span className="block text-[10px] font-bold text-white/80">團隊分店營收／日</span>
          </span>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-white/75">
          前 12 個成長點每點 +{fmt(BRANCH_GROWTH_POINT_POTENTIAL)} 營收潛力，之後效果遞減；體驗職位和解決瓶頸可帶動全部分店。
        </p>
        <button type="button" aria-expanded={openDetail === "revenue-standard"}
          aria-label={`${openDetail === "revenue-standard" ? "收起" : "點選展開"}各分店營收標準進度與規劃師努力建議`}
          onClick={() => toggleDetail("revenue-standard")}
          className="mt-2 flex w-full items-center justify-between rounded-2xl bg-white/10 px-3.5 py-2.5 text-left text-sm font-black">
          點選分店看營收利潤・建議選項直接執行
          <ChevronDown size={18} aria-hidden="true"
            className={`shrink-0 transition-transform ${openDetail === "revenue-standard" ? "rotate-180" : ""}`} />
        </button>
        {openDetail === "revenue-standard" && (
          <div className="mt-2 flex flex-col gap-1.5">
            {laggingBranches.map((b) => {
              const open = expandedStandard === b.id;
              return (
              <div key={b.id} className="rounded-2xl bg-white text-slate-800">
                <button type="button" aria-expanded={open}
                  aria-label={`${open ? "收起" : "點選查看"}${b.city}店個別營收利潤，營收 ${fmt(b.grossDay)} 每日，淨利 ${fmt(b.netDay)} 每日，標準進度 ${Math.round(b.standardProgress * 100)}%`}
                  onClick={() => setExpandedStandard(open ? null : b.id)}
                  className="w-full px-3.5 py-2.5 text-left">
                  <span className="flex flex-wrap items-center gap-1.5 text-sm">
                    <span className="font-black">{b.city}店</span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-black ${
                      b.standardProgress >= 1 ? "bg-[#dcfce7] text-[#166534]" : "bg-[#ffedd5] text-[#9a3412]"}`}>
                      {b.standardProgress >= 1 ? "已達標" : "追趕中"}
                    </span>
                    <span className="text-xs font-bold text-slate-500">
                      營收 {fmt(b.grossDay)}/日・淨利 {fmt(b.netDay)}/日
                    </span>
                    <span className="ml-auto text-xs font-black tabular-nums text-[#9a3412]">
                      {Math.round(b.standardProgress * 100)}%
                    </span>
                    <ChevronDown size={16} aria-hidden="true"
                      className={`shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
                  </span>
                  <span className="mt-1 block h-2 overflow-hidden rounded-full bg-slate-200"
                    aria-label={`${b.city}店營收標準進度 ${Math.round(b.standardProgress * 100)}%`}>
                    <span className={`block h-full ${b.standardProgress >= 1 ? "bg-[#0a7a5c]" : "bg-[#f59e0b]"}`}
                      style={{ width: `${Math.min(100, b.standardProgress * 100)}%` }} />
                  </span>
                </button>
                {open && (
                  <div className="border-t border-slate-100 px-3.5 pb-3 pt-2">
                    <BranchReportDetail branch={b} money={d.money} actions={branchActions} />
                  </div>
                )}
              </div>
              );
            })}
            <div className="grid grid-cols-2 gap-1.5">
              <button type="button" aria-label="前往分店管理，努力提升落後分店營收"
                onClick={() => props.onOpenPanel("branches")}
                className="min-h-11 rounded-2xl bg-[#f5c542] px-3 py-2.5 text-sm font-black text-[#17171c]">
                分店管理
              </button>
              <button type="button" aria-label="前往宣傳管理，投放宣傳與簽約代言提升分店營收"
                onClick={() => props.onOpenPanel("promo")}
                className="min-h-11 rounded-2xl bg-white/15 px-3 py-2.5 text-sm font-black text-white">
                宣傳・代言
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 營收盈利總覽 */}
      <section aria-label="營收盈利總覽">
        <h3 className="mb-2 flex items-center gap-1.5 font-black text-[#17171c]">
          <Gauge size={18} />營收報告（第 {d.day} 天・第 {d.week} 週）
        </h3>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-[#17171c] p-3.5 text-white shadow-sm">
            <div className="flex items-center gap-1 text-[11px] font-bold text-white/70"><Wallet size={13} />目前現金</div>
            <div className="mt-0.5 text-lg font-black text-[#f5c542]">{fmt(d.money)}</div>
            <div className="text-[11px] text-white/75">
              結算後 {fmt(d.projectedCashAfterSettlement)}（第 {d.nextSettlementDay} 天）
            </div>
          </div>
          <div className={`rounded-2xl p-3.5 shadow-sm ${d.projectedWeekNet >= 0 ? "bg-[#dcfce7]" : "bg-[#fee2e2]"}`}>
            <div className="text-[11px] font-bold text-slate-600">本週待結算淨額</div>
            <div className={`mt-0.5 text-lg font-black ${d.projectedWeekNet >= 0 ? "text-[#166534]" : "text-[#991b1b]"}`}>
              {fmt(d.projectedWeekNet)}
            </div>
            <div className="text-[11px] text-slate-600">
              營收產值 {fmt(d.pendingGross)}－人事 {fmt(d.pendingPayroll)}－運營 {fmt(d.pendingOps)}－福利 {fmt(d.weeklyBenefits)}
            </div>
          </div>
          <div className={`rounded-2xl p-3.5 shadow-sm ${d.dailyNet >= 0 ? "bg-white" : "bg-[#fee2e2]"}`}>
            <div className="text-[11px] font-bold text-slate-500">未來 7 天推估淨利</div>
            <div className={`mt-0.5 text-lg font-black ${d.dailyNet >= 0 ? "text-[#0a7a5c]" : "text-[#991b1b]"}`}>
              {fmt(d.dailyNet * 7)}
            </div>
            <div className="text-[11px] text-slate-500">
              淨利 {fmt(d.dailyNet)}/日・淨利率 {ratioPct(d.netMargin)}
            </div>
          </div>
          <div className="rounded-2xl bg-white p-3.5 shadow-sm">
            <div className="text-[11px] font-bold text-slate-500">今日本店</div>
            <div className="mt-0.5 text-lg font-black text-slate-800">{fmt(d.todaySales)}</div>
            <div className="text-[11px] text-slate-500">
              客人 {d.todayCustomers} 人・成交率 {ratioPct(d.todayConversion)}・滿意度 {Math.round(d.satisfaction)}%
            </div>
          </div>
        </div>
        <div className="mt-2 rounded-2xl bg-white p-3.5 shadow-sm">
          <div className="flex flex-wrap justify-between gap-1 text-xs font-bold text-slate-600">
            <span>本週店內營收 {fmt(d.weekRevenue)}</span>
            <span>成本佔比 {Math.round(costShare)}%</span>
          </div>
          <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-[#dcfce7]" aria-label={`本週成本佔營收產值 ${Math.round(costShare)}%`}>
            <div className={`h-full ${costShare >= 100 ? "bg-[#e11d48]" : costShare >= 75 ? "bg-[#f59e0b]" : "bg-[#0a7a5c]"}`}
              style={{ width: `${costShare}%` }} />
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
            累計結算淨額 {fmt(d.cumulativeNet)}
            {d.lastWeekNet !== null && <>・上週 {fmt(d.lastWeekNet)}</>}
            ・{d.branchCount} 間分店・{d.staffCount} 人
          </p>
        </div>
        <div className="mt-2 flex flex-col gap-1.5 rounded-2xl bg-white p-3.5 shadow-sm" aria-label="每日收支結構推估">
          <div className="text-sm font-black text-slate-800">每日收支推估</div>
          <Bar label="分店營收" value={d.dailyBranchGross} max={d.dailyGross} color="#0a7a5c" />
          <Bar label="工廠產值" value={d.dailyFactoryOutput} max={d.dailyGross} color="#2563eb" />
          <Bar label="總部產值" value={d.dailyHqOutput} max={d.dailyGross} color="#7c3aed" />
          <Bar label="人事成本" value={d.dailyPayroll} max={d.dailyGross} color="#e11d48" negative />
          <Bar label="總部運營" value={d.dailyOps} max={d.dailyGross} color="#f59e0b" negative />
          <Bar label="企業福利" value={d.dailyBenefits} max={d.dailyGross} color="#db2777" negative />
          <p className="text-[11px] leading-relaxed text-slate-500">
            依目前設定推估，每週結算入帳。
          </p>
        </div>
      </section>

      {/* 策略建議選項：點選展開詳細與執行 */}
      <section aria-label="策略建議選項">
        <h3 className="mb-2 flex items-center gap-1.5 font-black text-[#17171c]">
          <Sparkles size={18} />策略建議（點選看詳細）
        </h3>
        <div className="flex flex-col gap-2">
          {d.strategies.map((st) => {
            const open = openDetail === `strategy:${st.id}`;
            return (
              <div key={st.id} className="rounded-2xl bg-white shadow-sm ring-1 ring-[#fde68a]">
                <button type="button" aria-expanded={open}
                  aria-label={`${open ? "收起" : "點選展開"}策略選項詳細：${st.title}`}
                  onClick={() => toggleDetail(`strategy:${st.id}`)}
                  className="flex w-full items-center gap-2 px-3.5 py-3 text-left">
                  <span className="min-w-0 flex-1">
                    <span className="block font-black text-slate-800">{st.title}</span>
                    <span className="block text-xs font-black text-[#b45309]">{st.impact}</span>
                  </span>
                  <ChevronDown size={18} aria-hidden="true"
                    className={`shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
                </button>
                {open && (
                  <div className="border-t border-slate-100 px-3.5 pb-3.5 pt-2">
                    <ExpandableText text={st.desc} label={st.title} className="text-xs leading-relaxed text-slate-600" />
                    <button type="button" aria-label={`${st.actionLabel}：${st.title}`}
                      onClick={st.onApply}
                      className="mt-2 flex min-h-11 w-full items-center justify-center rounded-xl bg-[#17171c] px-3 py-2.5 text-sm font-black text-white">
                      {st.actionLabel}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
          {d.suggestions.map((sg) => {
            const open = openDetail === `suggestion:${sg.id}`;
            return (
              <div key={sg.id} className={`rounded-2xl shadow-sm ${
                sg.tone === "bad" ? "bg-[#fff1f2] ring-1 ring-[#fecdd3]"
                  : sg.tone === "warn" ? "bg-[#fffbeb] ring-1 ring-[#fde68a]"
                    : "bg-white"}`}>
                <button type="button" aria-expanded={open}
                  aria-label={`${open ? "收起" : "點選展開"}數據分析建議詳細：${sg.title}`}
                  onClick={() => toggleDetail(`suggestion:${sg.id}`)}
                  className="flex w-full items-center gap-2 px-3.5 py-3 text-left">
                  {sg.tone === "good"
                    ? <TrendingUp size={17} className="shrink-0 text-[#0a7a5c]" />
                    : <AlertTriangle size={17} className={`shrink-0 ${sg.tone === "bad" ? "text-[#e11d48]" : "text-[#b45309]"}`} />}
                  <span className="min-w-0 flex-1">
                    <span className="block font-black text-slate-800">{sg.title}</span>
                    <span className="block text-xs font-black text-[#0a7a5c]">{sg.impact}</span>
                  </span>
                  <ChevronDown size={18} aria-hidden="true"
                    className={`shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
                </button>
                {open && (
                  <div className="border-t border-slate-100 px-3.5 pb-3.5 pt-2">
                    <ExpandableText text={sg.reason} label={sg.title} className="text-xs leading-relaxed text-slate-600" />
                    <button type="button" aria-label={`${sg.actionLabel}：${sg.title}`}
                      onClick={sg.onAction}
                      className="mt-2 flex min-h-11 w-full items-center justify-center rounded-xl bg-[#0a7a5c] px-3 py-2.5 text-sm font-black text-white">
                      {sg.actionLabel}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 分店排行與即時調整 */}
      <section aria-label="分店營收盈利排行">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h3 className="flex flex-1 items-center gap-1.5 font-black text-[#17171c]">
            <Building2 size={18} />各分店營收利潤（點選分店）
          </h3>
          <div className="flex gap-1" role="group" aria-label="分店排行排序">
            {([["netDesc", "淨利高→低"], ["netAsc", "淨利低→高"], ["grossDesc", "營收高→低"]] as const).map(([key, label]) => (
              <button key={key} type="button" aria-label={`依${label}排序分店`} aria-pressed={sort === key}
                onClick={() => setSort(key)}
                className={`rounded-full px-2.5 py-1.5 text-[11px] font-black ${sort === key ? "bg-[#17171c] text-white" : "bg-white text-slate-600 shadow-sm"}`}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          {branches.map((b) => {
            const open = expanded === b.id;
            return (
              <div key={b.id} className={`rounded-2xl shadow-sm ${b.netDay < 0 ? "bg-[#fff1f2]" : "bg-white"}`}>
                <button type="button" aria-expanded={open}
                  aria-label={`${open ? "收起" : "點選查看"}${b.city}店個別營收利潤，營收 ${fmt(b.grossDay)} 每日，淨利 ${fmt(b.netDay)} 每日`}
                  onClick={() => setExpanded(open ? null : b.id)}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-black text-slate-800">
                      {b.city}店{b.isCurrent && <span className="ml-1.5 rounded-full bg-[#17171c] px-2 py-0.5 text-[10px] font-black text-[#f5c542]">目前所在</span>}
                    </span>
                    <span className="block text-[11px] font-bold text-slate-500">
                      營收 {fmt(b.grossDay)}/日・標準 {Math.round(b.standardProgress * 100)}%
                    </span>
                    <span className="mt-1 block h-2 overflow-hidden rounded-full bg-slate-200">
                      <span className={`block h-full ${b.netDay < 0 ? "bg-[#e11d48]" : "bg-[#0a7a5c]"}`}
                        style={{ width: `${Math.abs(b.netDay) / maxBranchNet * 100}%` }} />
                    </span>
                  </span>
                  <span className={`shrink-0 text-right ${b.netDay < 0 ? "text-[#991b1b]" : "text-[#166534]"}`}>
                    <span className="block text-[10px] font-bold text-slate-400">淨利</span>
                    <span className="block text-sm font-black tabular-nums">{fmt(b.netDay)}/日</span>
                  </span>
                  <ChevronDown size={17} aria-hidden="true"
                    className={`shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
                </button>
                {open && (
                  <div className="border-t border-slate-100 px-3.5 py-3">
                    <div className="grid grid-cols-3 gap-1.5 text-center" aria-label={`${b.city}店個別營收利潤明細`}>
                      {([
                        ["營收/日", fmt(b.grossDay)],
                        ["薪資/日", fmt(b.wagesDay)],
                        ["淨利/日", fmt(b.netDay)],
                        ["營收/週", fmt(b.grossDay * 7)],
                        ["淨利/週", fmt(b.netDay * 7)],
                        ["毛利率", ratioPct(b.margin)],
                      ] as const).map(([label, value]) => (
                        <div key={label} className="rounded-xl bg-slate-50 px-1 py-2 ring-1 ring-slate-200">
                          <div className="text-[10px] font-bold text-slate-500">{label}</div>
                          <div className={`text-xs font-black tabular-nums ${label.startsWith("淨利") && b.netDay < 0 ? "text-[#991b1b]" : "text-slate-800"}`}>{value}</div>
                        </div>
                      ))}
                    </div>
                    <p className="mt-1.5 text-[11px] font-bold leading-relaxed text-slate-500">
                      {PRICE_LABEL[b.price]}・裝潢 Lv.{b.renovation}
                      {b.promo ? "・宣傳中" : ""}{b.activeStars ? `・代言 ${b.activeStars} 位` : ""}
                      ・員工 {b.staffCount} 人・值班 {b.onDuty} 人（建議編制 {b.recommended} 人）
                      ・標準 {Math.round(b.standardProgress * 100)}%・成長 {b.growthPoints} 點
                    </p>
                    <div className="mt-2 grid grid-cols-3 gap-1.5" role="group" aria-label={`${b.city}店售價策略`}>
                      {PRICE_LABEL.map((label, lv) => (
                        <button key={label} type="button" aria-pressed={b.price === lv}
                          aria-label={`${b.city}店售價改為${label}`}
                          onClick={() => props.onPrice(b.id, lv)}
                          className={`min-h-10 rounded-xl px-1 py-2 text-xs font-black ${b.price === lv ? "bg-[#17171c] text-white" : "bg-[#ffe4ef] text-[#17171c]"}`}>
                          {label}{b.price === lv ? "・目前" : ""}
                        </button>
                      ))}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      精品條件 {Math.round(b.quality * 100)}%・目前最適合「{PRICE_LABEL[b.bestPrice]}」・星級 {b.stars}/3
                      {!b.promo && `・開在地宣傳每天${b.promoNet >= 0 ? `約多賺 ${fmt(b.promoNet)}` : `約少賺 ${fmt(-b.promoNet)}（人手不足）`}`}
                    </p>
                    <AdviceExecuteButton branch={b} money={d.money}
                      onExecuteAdvice={props.onExecuteAdvice} />
                    <BranchOptionGrid branch={b} money={d.money} actions={branchActions} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 每日觀察報告：點選該日展開，內可點選分店查閱並執行建議 */}
      <section aria-label="數據規劃師每日觀察報告，各分店營收業績建議可點選分店查閱並直接執行">
        <h3 className="mb-2 flex items-center gap-1.5 font-black text-[#17171c]">
          <LineChart size={18} />每日觀察報告（點選分店・執行建議）
        </h3>
        {d.reports.length ? (
          <div className="flex flex-col gap-1.5">
            {d.reports.map((r) => {
              const open = openDetail === `report:${r.day}`;
              return (
                <div key={r.day} className="rounded-2xl bg-white shadow-sm">
                  <button type="button" aria-expanded={open}
                    aria-label={`${open ? "收起" : "點選展開"}第 ${r.day} 天營運報告詳細，客流 ${r.footfall.toFixed(1)}，營業額 ${fmt(r.sales)}`}
                    onClick={() => toggleDetail(`report:${r.day}`)}
                    className="flex w-full items-center gap-2 px-3.5 py-3 text-left">
                    <span className="shrink-0 font-black text-slate-800">第 {r.day} 天</span>
                    <span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-500">
                      {r.city}店・{r.declineReasons.length
                        ? `客流：${r.declineReasons[0]!.label} ${pct(r.declineReasons[0]!.effectPct)}`
                        : "客流正常"}
                    </span>
                    <span className="shrink-0 text-xs font-black tabular-nums text-slate-700">
                      客流 {r.footfall.toFixed(1)}・{fmt(r.sales)}
                    </span>
                    <ChevronDown size={17} aria-hidden="true"
                      className={`shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
                  </button>
                  {open && (
                    <div className="border-t border-slate-100 px-3.5 pb-3.5 pt-2.5">
                      <p className="text-sm font-bold leading-relaxed text-slate-700">{r.headline}</p>
                      <p className="mt-1 text-xs font-bold text-slate-500">
                        客流 {r.footfall.toFixed(1)}・客人 {r.customers} 人・營業額 {fmt(r.sales)}
                        ・成交率 {ratioPct(r.conversionRate)}
                      </p>
                      {r.declineReasons.length > 0 && (
                        <div className="mt-2 rounded-xl bg-[#fff1f2] p-2.5 ring-1 ring-[#fecdd3]">
                          <div className="text-xs font-black text-[#991b1b]">客流減少原因</div>
                          <ul className="mt-1 flex flex-col gap-1 text-xs leading-relaxed text-slate-700">
                            {r.declineReasons.map((dr) => (
                              <li key={dr.label}><ExpandableText text={`${dr.label} ${pct(dr.effectPct)}：${dr.note}`} label={dr.label} className="text-xs leading-relaxed text-slate-700" /></li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {r.findings.length > 0 && (
                        <>
                          <div className="mt-2.5 text-xs font-black text-slate-800">重點</div>
                          <ul className="mt-1 list-disc pl-5 text-xs leading-relaxed text-slate-600">
                            {r.findings.map((f) => <li key={f}><ExpandableText text={f} label="報告重點" className="text-xs leading-relaxed text-slate-600" /></li>)}
                          </ul>
                        </>
                      )}
                      {r.guidance.length > 0 && (
                        <>
                          <div className="mt-2.5 text-xs font-black text-[#166534]">增收建議</div>
                          <ul className="mt-1 list-disc pl-5 text-xs leading-relaxed text-slate-600">
                            {r.guidance.map((g) => <li key={g}><ExpandableText text={g} label="增收建議" className="text-xs leading-relaxed text-slate-600" /></li>)}
                          </ul>
                        </>
                      )}
                      {renderReportBranches(`report:${r.day}`)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl bg-white p-3.5 shadow-sm">
            <p className="text-sm font-bold leading-relaxed text-slate-600">
              今日報告打烊（21:00）產出；先看各分店建議：
            </p>
            {renderReportBranches("report:today")}
          </div>
        )}
      </section>

      {/* 員工輪休狀態 */}
      <section aria-label="員工輪流休息狀態">
        <h3 className="mb-2 flex items-center gap-1.5 font-black text-[#17171c]">
          <Coffee size={18} />員工輪流休息（{d.halfDayLabel}）
        </h3>
        <div className="rounded-2xl bg-white p-3.5 shadow-sm">
          <p className="flex items-start gap-1.5 text-xs leading-relaxed text-slate-600">
            <ShieldCheck size={15} className="mt-0.5 shrink-0 text-[#0a7a5c]" />
            <b>半天最多損失 {HALF_DAY_ENERGY_LOSS_CAP} 體力</b>・
            <b>休息室最多 {REST_ROOM_CAPACITY} 人</b>・每崗位至少 1 人留守。
          </p>
          <p className="mt-1.5 text-xs font-bold text-slate-600">
            <Users size={13} className="mr-1 inline" />
            平均體力 {Math.round(d.avgEnergy)}・最低 {Math.round(d.lowestEnergy)}
            ・本半天最高損失 {Math.round(d.maxHalfDayLoss * 10) / 10}/{HALF_DAY_ENERGY_LOSS_CAP}
          </p>
          <button type="button" aria-label="開啟員工輪班查看輪休與崗位留守明細"
            onClick={() => props.onOpenPanel("staff")}
            className="mt-2.5 flex min-h-11 w-full items-center justify-center rounded-xl bg-[#17171c] px-3 py-2.5 text-sm font-black text-white">
            查看輪班明細
          </button>
        </div>
      </section>
    </div>
  );
}
