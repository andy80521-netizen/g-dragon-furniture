// Employee training & HR management + company listing (IPO) panels.
// HR: salary management (raise/adjust/fire), bonuses, reward leave for
// excellent staff, staff-initiated meetings about pay/leave/transfer/
// promotion/training, and company benefits (trip, transfer, training,
// shares, bonus, promotion). Company: OTC/listing expansion, share price,
// employee shareholding and the weekly settlement ledger.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AlertTriangle, ArrowLeftRight, Award, Briefcase, Building2, GraduationCap,
  ChevronDown, ChevronUp, ClipboardCheck, HandCoins, LineChart, Megaphone, Newspaper, Plane, ShieldAlert, Sparkles, TrendingUp, Trophy, UserCheck, UserPlus, UserX, Users,
} from "lucide-react";
import {
  ATTENDANCE_LOW, ATTENDANCE_SEVERE, BRANCHES, PR_POSITIVE_COOLDOWN_DAYS, PR_RESPONSES, PR_TOPICS,
  ROLES, STAFF_PER_BRANCH, attendanceFireSuggested, attendanceLabel, branchCoverageGaps, fmt, isPaidLeaveDay, paidLeaveMonitorReason, staffAttendance, staffLeaveReason,
  type BenefitId, type CompanyState, type PrResponseId, type PrState, type PrTopicId,
  type RoleId, type Staff, type StaffRequest, type WeeklyLedger,
} from "./data";
import { LISTING } from "./gameplay";
import { OFF_LABEL, offKind, offSummary, type TrimPlan } from "./staffLeave";


// 企業管理系統詳細說明：預設收起，點選項目後才詳列，不一次全部攤開。
export function DetailItem(props: { title: string; sub: string; children: ReactNode; dark?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`overflow-hidden rounded-2xl ${props.dark ? "bg-white/10 ring-1 ring-white/15" : "bg-white shadow-sm ring-1 ring-slate-200"}`}>
      <button type="button" aria-expanded={open}
        aria-label={`${open ? "收起" : "點開"}${props.title}詳細說明`}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-3 px-3.5 py-3 text-left">
        <span className="min-w-0 flex-1">
          <span className={`block font-black ${props.dark ? "text-white" : "text-slate-800"}`}>{props.title}</span>
          <span className={`block text-xs font-bold leading-snug ${props.dark ? "text-white/70" : "text-slate-500"}`}>{props.sub}</span>
        </span>
        {open ? <ChevronUp size={20} className="shrink-0 opacity-60" /> : <ChevronDown size={20} className="shrink-0 opacity-60" />}
      </button>
      {open && <div className={`border-t px-3.5 py-3 ${props.dark ? "border-white/10" : "border-slate-100"}`}>{props.children}</div>}
    </div>
  );
}

// 超過三行的說明一律點選再顯示詳細：長文預設只顯示三行重點，
// 點「點選看詳細」才展開全文、再點收起；短文直接顯示。
export function ExpandableText(props: {
  text: string; className?: string; dark?: boolean; label?: string;
}) {
  const [open, setOpen] = useState(false);
  const text = props.text ?? "";
  const long = text.length > 72;
  if (!long) return <span className={props.className}>{text}</span>;
  return (
    <span className="block">
      <span className={`${props.className ?? ""} ${open ? "" : "line-clamp-3"}`}>{text}</span>
      <button type="button" aria-expanded={open}
        aria-label={`${open ? "收起" : "點選展開"}${props.label ?? "說明"}詳細內容`}
        onClick={() => setOpen(!open)}
        className={`mt-0.5 inline-flex min-h-8 items-center gap-0.5 rounded-full px-2 py-1 text-[11px] font-black ${
          props.dark ? "bg-white/15 text-white" : "bg-slate-100 text-slate-600"}`}>
        {open ? <>收起詳細 <ChevronUp size={13} /></> : <>點選看詳細 <ChevronDown size={13} /></>}
      </button>
    </span>
  );
}

export const RANK_LABEL = ["", "基層員工", "資深員工", "組長", "副店長", "店長／主管"];
const finiteOr = (value: unknown, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;
export function staffPerformance(s: Staff): number {
  const derived = finiteOr(s.skill, 70) * 0.55 + finiteOr(s.mood, 70) * 0.25 +
    finiteOr(s.energy, 70) * 0.2 + finiteOr(s.trainingLv, 0) * 1.5;
  return Math.max(0, Math.min(100, Math.round(finiteOr(s.performance, derived))));
}
export const BENEFITS: { id: BenefitId; name: string; desc: string; weeklyCost: number; icon: typeof Plane }[] = [
  { id: "travel", name: "員工旅遊", desc: "每年員工旅遊補助，心情與向心力大增", weeklyCost: 6000, icon: Plane },
  { id: "transfer", name: "調職分店", desc: "開放跨分店調職與輪調學習，員工可申請調到想去的城市", weeklyCost: 2500, icon: ArrowLeftRight },
  { id: "training", name: "員工培訓", desc: "定期培訓課程，能力與服務品質持續提升", weeklyCost: 5000, icon: GraduationCap },
  { id: "shares", name: "員工持股", desc: "優秀員工可獲得公司股份，分享上市成長紅利", weeklyCost: 4000, icon: LineChart },
  { id: "bonus", name: "獎金制度", desc: "週結算獲利時發放員工獎金池，激勵士氣", weeklyCost: 4500, icon: HandCoins },
  { id: "promotion", name: "升職機會", desc: "透明升職管道，優秀員工可升組長、副店長、店長", weeklyCost: 3000, icon: TrendingUp },
];
export const TOP_PERFORMER_BONUS = 2500; // 一鍵獎勵績效高於 90 分員工：每人獎金 A$
export type DisciplineKind = "verbal" | "written" | "suspend";
// 企業福利選項等級上限 5 級：週成本與效果（培訓／旅遊／獎金池等）
 // 皆隨等級放大，升級費 8000 x 目標等級。
export const BENEFIT_MAX_LEVEL = 5;
export const benefitWeeklyCost = (benefits: Record<string, number>) =>
  BENEFITS.reduce((a, b) => a + Math.min(BENEFIT_MAX_LEVEL, Math.max(0, finiteOr(benefits?.[b.id], 0))) * b.weeklyCost, 0);

const branchCity = (id: string) =>
  id === "taipei-factory" ? "獨立製造廠" : id === "taipei-hq" ? "總部辦公大樓" : `${BRANCHES.find((b) => b.id === id)?.city ?? id}店`;
const roleName = (id: string) => ROLES.find((r) => r.id === id)?.name ?? id;
// 總部無晚班：固定班 9-18，客服部輪班（早段 9-18／晚段 12-21）。
const shiftLabel = (st: Staff, day: number) =>
  offKind(st, day) ? OFF_LABEL[offKind(st, day)!] : st.branchId === "taipei-hq"
    ? st.dept === "客服部"
        ? st.shift === "serviceLate" ? "客服晚段 12-21" : "客服早段 9-18"
        : "固定班 9-18"
    : st.shift === "morning" ? "早班" : "晚班";

export interface HrActions {
  onRaise: (id: number, pct: number) => void;
  onAdjustWage: (id: number, delta: number) => void;
  onFire: (id: number) => void;
  onBonus: (id: number, amount: number) => void;
  onRewardLeave: (id: number) => void;
  onTraining: (id: number) => void;
  onTravel: (id: number) => void;
  onTransfer: (id: number, branchId: string) => void;
  onGrantShares: (id: number) => void;
  onPromote: (id: number) => void;
  onInviteMeeting: (id?: number) => void;
  onResolveRequest: (req: StaffRequest, approve: boolean) => void;
  onBenefit: (id: BenefitId) => void;
  onRewardTopPerformers: () => void; // 一鍵獎勵所有績效高於 90 分的員工
  onDiscipline: (id: number, kind: DisciplineKind) => void;
  // 全部分店集中管理：批次懲戒／培訓／獎勵、補齊缺員、跳去面試補員
  onBatchDiscipline: (ids: number[], kind: DisciplineKind) => void;
  onBatchFire: (ids: number[]) => void; // 多選一鍵解除職務並開除（考勤控管）
  onBatchTraining: (ids: number[]) => void;
  onBatchBonus: (ids: number[], amount: number) => void;
  onBatchRewardLeave: (ids: number[]) => void;
  onFillBranchShortage: (branchIds: string[]) => void;
  onRecruitForBranch: (branchId: string, role: RoleId) => void;
  onOpenBranchStaff: (branchId: string) => void;
  onTrimSpare?: (branchId: string) => void; // 精簡備用人力（先確認才執行）
  // 點休假員工旁邊選項：直接排班回崗位（早／晚班，總部依制度）
  onAssignShift?: (id: number, shift: "morning" | "evening" | "off") => void;
}

export function HrPanel(props: {
  staff: Staff[];
  staffVersion?: number;
  ownedBranches: string[];
  requests: StaffRequest[];
  benefits: Record<string, number>;
  money: number;
  day: number;
  company: CompanyState;
  selectedStaffId: number | null;
  focusNonce?: number; // 通知點選員工時捲到該員工獎懲區
  onSelectStaff: (id: number) => void;
  // 各分店目標編制（branchSettings.staff；未設定時用基本編制 26 人），
  // 集中管理以此判斷人員缺失，不把依盈利精簡的分店誤報成缺員。
  branchStaffTargets?: Record<string, number>;
  // 數據規劃師每週人事報告摘要與一鍵重新編排人事管理選項
  staffingSummary?: {
    lean: number; expand: number; keep: number;
    weeklyWageSaving: number; weeklyNetDelta: number;
  };
  onRearrangeStaffing?: () => void;
  spareTrim?: ({ id: string } & TrimPlan)[]; // 備用人力過多的分店
  // 最近一次每週定期考勤分析（結算日產出）；null = 尚未產出第一份
  attendanceReport?: {
    week: number; day: number; avgScore: number;
    lowCount: number; severeCount: number; lowWageWeek: number;
    suggestedCount: number; headline: string;
  } | null;
  actions: HrActions;
}) {
  const staff = Array.isArray(props.staff) ? props.staff : [];
  const ownedBranches = Array.isArray(props.ownedBranches) && props.ownedBranches.length
    ? props.ownedBranches : ["taipei"];
  const requests = Array.isArray(props.requests) ? props.requests : [];
  const benefits = props.benefits && typeof props.benefits === "object" ? props.benefits : {};
  const sharePrice = Math.max(0.01, finiteOr(props.company?.sharePrice, 12));
  const { actions } = props;
  const [branchFilter, setBranchFilter] = useState(ownedBranches[0] ?? "taipei");
  const [confirmFire, setConfirmFire] = useState(false);
  const [transferTo, setTransferTo] = useState("");
  const roster = useMemo(
    () => staff.filter((s) => s.branchId === branchFilter)
      .sort((a, b) => staffPerformance(b) - staffPerformance(a)),
    // App mutates staff records in place; staffVersion forces a fresh roster.
    [staff, branchFilter, props.staffVersion],
  );
  const selected = staff.find((s) => s.id === props.selectedStaffId) ?? roster[0] ?? staff[0];
  const selectedRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if ((props.focusNonce ?? 0) > 0) {
      const t = window.setTimeout(() => {
        selectedRef.current?.scrollIntoView({ behavior: "auto", block: "start" });
      }, 380);
      return () => window.clearTimeout(t);
    }
  }, [props.focusNonce]);
  const excellent = useMemo(
    () => [...staff].sort((a, b) => staffPerformance(b) - staffPerformance(a)).slice(0, 5),
    [staff, props.staffVersion],
  );
  const topPerformers = useMemo(
    () => staff.filter((s) => staffPerformance(s) > 90),
    [staff, props.staffVersion],
  );
  const topRewardCost = topPerformers.length * TOP_PERFORMER_BONUS;
  const pending = requests.filter((r) => r && r.status === "pending").slice(0, 30);
  const weeklyBenefit = benefitWeeklyCost(benefits);

  // ---- 店長與團隊檢視（只整理名冊，不改任何員工資料） ----
  const [showPeople, setShowPeople] = useState((props.focusNonce ?? 0) > 0);
  const [showAllTeams, setShowAllTeams] = useState(false);
  useEffect(() => { if ((props.focusNonce ?? 0) > 0) setShowPeople(true); }, [props.focusNonce]);
  const teams = useMemo(() => {
    const byBranch = new Map<string, Staff[]>();
    for (const s of staff) byBranch.set(s.branchId, [...(byBranch.get(s.branchId) ?? []), s]);
    return [...ownedBranches, "taipei-factory", "taipei-hq"].map((id) => {
      const list = byBranch.get(id) ?? [];
      const avg = (f: (s: Staff) => number) =>
        list.length ? Math.round(list.reduce((a, s) => a + f(s), 0) / list.length) : 0;
      const manager = list.find((s) => s.role === "manager") ?? [...list].sort((a, b) => (b.rank ?? 0) - (a.rank ?? 0))[0];
      const performance = avg(staffPerformance), energy = avg((s) => s.energy), mood = avg((s) => s.mood);
      const target = props.branchStaffTargets?.[id] ?? (ownedBranches.includes(id) ? STAFF_PER_BRANCH : 0);
      const issues = [
        list.length < target ? `缺 ${target - list.length} 人` : "", list.length && performance < 75 ? "績效偏低" : "",
        list.length && energy < 55 ? "太累" : "", list.length && mood < 55 ? "士氣低" : "",
      ].filter(Boolean);
      return { id, city: branchCity(id), count: list.length, manager: manager?.name ?? "待補", first: manager?.id ?? list[0]?.id,
        performance, energy, mood, issues };
    }).sort((a, b) => b.issues.length - a.issues.length || a.performance - b.performance);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staff, ownedBranches, props.branchStaffTargets, props.staffVersion]);

  // ---- 全部分店員工集中管理：人員缺失／績效低於 80／績效高於 90 ----
  const [centralTab, setCentralTab] = useState<"shortage" | "attendance" | "low" | "high">("attendance");
  const [perfBranch, setPerfBranch] = useState("all");
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [showCount, setShowCount] = useState(20);
  const [confirmFireId, setConfirmFireId] = useState<number | null>(null);
  const [expandedStatusId, setExpandedStatusId] = useState<number | null>(null);
  // 考勤評分點選式：點分級（優良／達標／不達標／嚴重）或帶薪休假
  // 監控，名單即切換顯示該組員工；預設顯示不達標名單。
  const [attBand, setAttBand] = useState<"excellent" | "ok" | "low" | "severe" | "paidleave">("low");
  const [confirmBatchFire, setConfirmBatchFire] = useState(false);
  // 考勤定期分析點選方式：預設只顯示摘要，點選才展開分級與名單；
  // 名單一次只顯示 3 名員工，點「上一組／下一組」切換（勾選跨組保留）。
  const [attAnalysisOpen, setAttAnalysisOpen] = useState(false);
  const [attPage, setAttPage] = useState(0);
  // 企業福利點選方式：預設只顯示摘要，點選展開選項；每項福利再點選
  // 才顯示說明與升級按鈕（一次展開一項），等級上限 5 級。
  const [benefitsOpen, setBenefitsOpen] = useState(false);
  const [expandedBenefit, setExpandedBenefit] = useState<string | null>(null);
  const shortages = useMemo(() => ownedBranches.map((id) => {
    const roster = staff.filter((s) => s.branchId === id);
    const rawTarget = props.branchStaffTargets?.[id];
    // 分店員工人數無限制：目標編制是規劃師依盈利的建議，不設上限。
    const target = Math.max(0, Math.trunc(finiteOr(rawTarget, STAFF_PER_BRANCH)));
    const missing = Math.max(0, target - roster.length);
    const gaps = branchCoverageGaps(roster);
    // 某職位整店完全無人，或編制已足卻有班別無人值班，才算覆蓋缺失；
    // 依盈利精簡（目標編制較低）的分店不因班別覆蓋不全被誤報。
    const absentRoles = [...new Set(gaps.map((gap) => gap.role))]
      .filter((role) => !roster.some((s) => s.role === role));
    // 規劃師精簡店（目標編制 < 22）合併崗位值班，不因班別覆蓋不全誤報。
    const critical = missing > 0 || absentRoles.length > 0
      || (target >= 22 && roster.length >= target && gaps.length > 0);
    return { id, roster, target, missing, gaps, absentRoles, critical };
  }).filter((b) => b.critical),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [staff, ownedBranches, props.branchStaffTargets, props.staffVersion]);
  const totalMissing = shortages.reduce((a, b) => a + b.missing, 0);
  const lowPerformers = useMemo(
    () => staff.filter((s) => staffPerformance(s) < 80)
      .sort((a, b) => staffPerformance(a) - staffPerformance(b)),
    [staff, props.staffVersion],
  );
  const highPerformers = useMemo(
    () => [...topPerformers].sort((a, b) => staffPerformance(b) - staffPerformance(a)),
    [topPerformers],
  );
  const perfList = (centralTab === "low" ? lowPerformers : highPerformers)
    .filter((s) => perfBranch === "all" || s.branchId === perfBranch);
  // ---- 考勤控管：定期分析低考勤員工，嚴格控管人事支出 ----
  // 隨時監控無職務帶薪休假佔資源員工（帶薪照支日薪、待排休假、
  // 累積休假過多、無職務輪休又考勤不達標），可點選逐人或多選開除。
  const paidLeaveList = useMemo(
    () => staff.filter((s) => paidLeaveMonitorReason(s, props.day) !== null)
      .sort((a, b) => (b.wage ?? 450) - (a.wage ?? 450) || staffAttendance(a) - staffAttendance(b)),
    [staff, props.day, props.staffVersion],
  );
  const paidLeaveToday = paidLeaveList.filter((s) => isPaidLeaveDay(s, props.day));
  const paidLeaveWageDay = paidLeaveToday
    .reduce((a, s) => a + (s.wage ?? 450), 0);
  const attBandCounts = {
    excellent: staff.filter((s) => staffAttendance(s) >= 92).length,
    ok: staff.filter((s) => staffAttendance(s) >= ATTENDANCE_LOW && staffAttendance(s) < 92).length,
    low: staff.filter((s) => staffAttendance(s) < ATTENDANCE_LOW).length,
    severe: staff.filter((s) => staffAttendance(s) < ATTENDANCE_SEVERE).length,
    paidleave: paidLeaveList.length,
  };
  const attendanceList = useMemo(
    () => (attBand === "paidleave" ? paidLeaveList
      : staff.filter((s) => {
          const score = staffAttendance(s);
          return attBand === "excellent" ? score >= 92
            : attBand === "ok" ? score >= ATTENDANCE_LOW && score < 92
            : attBand === "severe" ? score < ATTENDANCE_SEVERE
            : score < ATTENDANCE_LOW;
        }).sort((a, b) => (attBand === "excellent" || attBand === "ok"
          ? staffAttendance(b) - staffAttendance(a)
          : staffAttendance(a) - staffAttendance(b)) || (b.wage ?? 450) - (a.wage ?? 450))),
    [staff, attBand, paidLeaveList, props.staffVersion],
  );
  const attBandLabel = attBand === "excellent" ? "考勤優良（≥92 分）"
    : attBand === "ok" ? `考勤達標（${ATTENDANCE_LOW}-91 分）`
    : attBand === "severe" ? `嚴重低考勤（<${ATTENDANCE_SEVERE} 分）`
    : attBand === "paidleave" ? "無職務休假監控（帶薪／佔編制）"
    : `考勤不達標（<${ATTENDANCE_LOW} 分）`;
  const attList = attendanceList.filter((s) => perfBranch === "all" || s.branchId === perfBranch);
  const ATT_PAGE_SIZE = 3;
  const attPageCount = Math.max(1, Math.ceil(attList.length / ATT_PAGE_SIZE));
  const attPageClamped = Math.min(attPage, attPageCount - 1);
  const attPageList = attList.slice(
    attPageClamped * ATT_PAGE_SIZE, attPageClamped * ATT_PAGE_SIZE + ATT_PAGE_SIZE);
  const selectAttBand = (band: "excellent" | "ok" | "low" | "severe" | "paidleave") => {
    setAttBand(band); setChecked(new Set()); setAttPage(0);
    setConfirmBatchFire(false); setAttAnalysisOpen(true);
  };
  const lowAttendanceAll = useMemo(
    () => staff.filter((s) => staffAttendance(s) < ATTENDANCE_LOW),
    [staff, props.staffVersion],
  );
  const severeAttendance = lowAttendanceAll.filter((s) => staffAttendance(s) < ATTENDANCE_SEVERE);
  const suggestedFire = useMemo(
    () => staff.filter((s) => attendanceFireSuggested(s))
      .sort((a, b) => staffAttendance(a) - staffAttendance(b)),
    [staff, props.staffVersion],
  );
  const avgAttendance = staff.length
    ? Math.round(staff.reduce((a, s) => a + staffAttendance(s), 0) / staff.length) : 0;
  const lowWageDay = lowAttendanceAll.reduce((a, s) => a + (s.wage ?? 450), 0);
  const nextAnalysisDay = props.day % 7 === 0 ? props.day : props.day + (7 - (props.day % 7));
  const activeList = centralTab === "attendance" ? attList : perfList;
  const checkedIds = activeList.filter((s) => checked.has(s.id)).map((s) => s.id);
  const checkedStaff = activeList.filter((s) => checked.has(s.id));
  const checkedWageDay = checkedStaff.reduce((a, s) => a + (s.wage ?? 450), 0);
  const checkedSeverance = checkedWageDay * 7;
  // 勾選名單開除後會不會讓某崗位整班無人（同分店同職位同班別／總部同部門）
  const coverageRisk = checkedStaff.filter((s) => !staff.some((x) =>
    x.id !== s.id && !checked.has(x.id) && x.branchId === s.branchId &&
    (s.branchId === "taipei-hq" ? x.dept === s.dept : x.role === s.role && x.shift === s.shift))).length;
  const switchCentralTab = (tab: "shortage" | "attendance" | "low" | "high") => {
    setCentralTab(tab); setChecked(new Set()); setShowCount(20); setAttPage(0);
    setConfirmFireId(null); setConfirmBatchFire(false);
  };

  const actionBtn = (
    label: string, aria: string, onClick: () => void, disabled = false, tone = "bg-[#17171c] text-white",
  ) => (
    <button type="button" aria-label={aria} disabled={disabled} onClick={onClick}
      className={`min-h-11 rounded-2xl px-2.5 py-2 text-[13px] font-black shadow-sm disabled:bg-slate-300 disabled:text-slate-500 ${tone}`}>
      {label}
    </button>
  );

  // 人員職務狀態點選說明：點狀態展開說明；休假員工顯示休假原因
  // （帶薪休假／留職停薪／待排休假／未分配排班），旁邊直接給
  // 排班／休假／開除選項，一點即執行（考勤管理點選簡化）。
  const dutyStatusPanel = (s: Staff) => {
    if (expandedStatusId !== s.id) return null;
    const reason = staffLeaveReason(s, props.day);
    const isHq = s.branchId === "taipei-hq";
    const optBtn = (label: string, aria: string, onClick: () => void, tone: string) => (
      <button type="button" aria-label={aria} onClick={onClick}
        className={`min-h-10 rounded-xl px-1 py-2 text-xs font-black ${tone}`}>{label}</button>
    );
    return (
      <div className="mt-2 rounded-xl bg-[#fff7ed] p-2.5 ring-1 ring-[#fed7aa]"
        aria-label={`${s.name}職務狀態說明`}>
        <p className="text-xs font-bold leading-relaxed text-slate-700">
          <b>職務狀態：{shiftLabel(s, props.day)}</b>
          {reason
            ? <>・未值班原因：<b className="text-[#9a3412]">{reason.label}</b><br />{reason.detail}</>
            : <>・目前在崗值班，照支日薪 {fmt(s.wage ?? 450)}；考勤 {staffAttendance(s)} 分（{attendanceLabel(staffAttendance(s))}）。</>}
        </p>
        <div className="mt-1.5 grid grid-cols-4 gap-1.5" role="group"
          aria-label={`${s.name}排班休假開除選項`}>
          {isHq
            ? optBtn("排班回崗", `把 ${s.name} 依總部制度排班回崗位`,
                () => actions.onAssignShift?.(s.id, "morning"), "bg-[#0f766e] text-white")
            : optBtn("排早班", `把 ${s.name} 排早班回崗位`,
                () => actions.onAssignShift?.(s.id, "morning"), "bg-[#0f766e] text-white")}
          {!isHq && optBtn("排晚班", `把 ${s.name} 排晚班回崗位`,
            () => actions.onAssignShift?.(s.id, "evening"), "bg-[#134e4a] text-white")}
          {optBtn("休假 1 天", `給 ${s.name} 帶薪休假一天並排入輪流排休`,
            () => actions.onRewardLeave(s.id), "bg-[#0e7490] text-white")}
          {confirmFireId === s.id
            ? optBtn("確定開除？", `確定解除職務並開除 ${s.name}，資遣費 ${fmt((s.wage ?? 450) * 7)}`,
                () => { actions.onFire(s.id); setConfirmFireId(null); setExpandedStatusId(null); },
                "bg-[#b91c1c] text-white")
            : optBtn("開除", `解除職務並開除 ${s.name}`,
                () => setConfirmFireId(s.id), "bg-[#fee2e2] text-[#991b1b]")}
        </div>
      </div>
    );
  };
  const dutyStatusChip = (s: Staff) => {
    const reason = staffLeaveReason(s, props.day);
    const open = expandedStatusId === s.id;
    return (
      <button type="button" aria-expanded={open}
        aria-label={reason
          ? `點選查看 ${s.name} 休假原因，${reason.label}，旁邊有排班休假開除選項`
          : `點選查看 ${s.name} 職務狀態說明，${shiftLabel(s, props.day)}`}
        onClick={() => { setExpandedStatusId(open ? null : s.id); setConfirmFireId(null); }}
        className={`mt-1.5 flex min-h-9 w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-[11px] font-black ${
          reason ? "bg-[#ffedd5] text-[#9a3412] ring-1 ring-[#fed7aa]" : "bg-slate-50 text-slate-600 ring-1 ring-slate-200"}`}>
        <span>職務狀態：{shiftLabel(s, props.day)}{reason ? `・${reason.label}` : ""}・點選{open ? "收起" : "看說明"}</span>
        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>
    );
  };

  // 績效名單的一列：勾選批次處理，或直接在列上懲戒／培訓／獎勵該員工。
  const perfRow = (s: Staff, kind: "low" | "high") => {
    const perf = staffPerformance(s);
    const isChecked = checked.has(s.id);
    const smallBtn = (label: string, aria: string, onClick: () => void, disabled = false, tone = "bg-slate-100 text-slate-700") => (
      <button type="button" aria-label={aria} disabled={disabled} onClick={onClick}
        className={`min-h-10 rounded-xl px-1 py-2 text-xs font-black disabled:bg-slate-200 disabled:text-slate-400 ${tone}`}>
        {label}
      </button>
    );
    return (
      <article key={s.id} aria-label={`${s.name}，績效 ${perf}`}
        className={`rounded-2xl p-3 shadow-sm ${isChecked ? "bg-[#fff8d6] ring-2 ring-[#f5c542]" : "bg-white"}`}>
        <div className="flex items-center gap-2.5">
          <input type="checkbox" checked={isChecked}
            aria-label={`勾選 ${s.name} 進行批次處理，績效 ${perf}`}
            onChange={(e) => setChecked((prev) => {
              const next = new Set(prev);
              if (e.target.checked) next.add(s.id); else next.delete(s.id);
              return next;
            })}
            className="h-6 w-6 shrink-0 accent-[#17171c]" />
          <button type="button" className="min-w-0 flex-1 text-left"
            aria-label={`在下方個別管理 ${s.name}，${branchCity(s.branchId)}，績效 ${perf}`}
            onClick={() => { props.onSelectStaff(s.id); setBranchFilter(s.branchId); }}>
            <span className="block text-sm font-black leading-snug text-slate-800">
              {s.name}・{s.dept ? `總部・${s.dept}` : roleName(s.role)}・{RANK_LABEL[s.rank ?? 1]}
            </span>
            <span className="block text-[11px] leading-snug text-slate-500">
              {branchCity(s.branchId)}・{shiftLabel(s, props.day)}
              ・能力 {Math.round(s.skill ?? 70)}・培訓 Lv.{s.trainingLv ?? 0}・考勤 {staffAttendance(s)}・警告 {s.warnings ?? 0} 次・日薪 {fmt(s.wage ?? 450)}
            </span>
          </button>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-sm font-black ${kind === "low" ? "bg-[#fee2e2] text-[#991b1b]" : "bg-[#dcfce7] text-[#166534]"}`}>
            績效 {perf}
          </span>
        </div>
        {dutyStatusChip(s)}
        {dutyStatusPanel(s)}
        {kind === "low" ? (
          <div className="mt-2 grid grid-cols-3 gap-1.5" role="group" aria-label={`處理績效低於八十分的 ${s.name}`}>
            {smallBtn("口頭警告", `對 ${s.name} 口頭警告`, () => actions.onDiscipline(s.id, "verbal"), false, "bg-[#fef3c7] text-[#92400e] ring-1 ring-[#fde68a]")}
            {smallBtn("書面警告", `對 ${s.name} 書面警告`, () => actions.onDiscipline(s.id, "written"), false, "bg-[#ffedd5] text-[#9a3412] ring-1 ring-[#fed7aa]")}
            {smallBtn("停職一天", `讓 ${s.name} 停職一天反省`, () => actions.onDiscipline(s.id, "suspend"), false, "bg-[#fee2e2] text-[#991b1b]")}
            {smallBtn("培訓 A$2,500", `安排 ${s.name} 參加員工培訓提升績效`, () => actions.onTraining(s.id), props.money < 2500, "bg-[#7c3aed] text-white")}
            {smallBtn("面談", `與 ${s.name} 面談了解績效低落原因`, () => actions.onInviteMeeting(s.id), false, "bg-[#fff7ed] text-[#9a3412] ring-1 ring-[#fed7aa]")}
            {confirmFireId === s.id
              ? smallBtn("確定開除？", `確定開除 ${s.name}`, () => { actions.onFire(s.id); setConfirmFireId(null); }, false, "bg-[#b91c1c] text-white")
              : smallBtn("開除員工", `開除 ${s.name}`, () => setConfirmFireId(s.id), false, "bg-[#fee2e2] text-[#991b1b]")}
          </div>
        ) : (
          <div className="mt-2 grid grid-cols-3 gap-1.5" role="group" aria-label={`獎勵績效高於九十分的 ${s.name}`}>
            {smallBtn("獎金 A$1,000", `發給 ${s.name} 獎金一千澳幣`, () => actions.onBonus(s.id, 1000), props.money < 1000, "bg-[#b45309] text-white")}
            {smallBtn("獎勵休假 1 天（輪流排休）", `給 ${s.name} 獎勵休假一天並排入輪流排休`, () => actions.onRewardLeave(s.id), false, "bg-[#0e7490] text-white")}
            {smallBtn("升職", `為 ${s.name} 升職加薪`, () => actions.onPromote(s.id), (s.rank ?? 1) >= 5, "bg-[#9a3412] text-white")}
            {smallBtn("加薪 10%", `為 ${s.name} 加薪百分之十`, () => actions.onRaise(s.id, 0.1), false, "bg-[#17171c] text-white")}
            {smallBtn("授予股份 100 股", `授予 ${s.name} 公司股份一百股`, () => actions.onGrantShares(s.id), false, "bg-[#166534] text-white")}
            {smallBtn("面談", `與 ${s.name} 面談`, () => actions.onInviteMeeting(s.id), false, "bg-[#fff7ed] text-[#9a3412] ring-1 ring-[#fed7aa]")}
          </div>
        )}
      </article>
    );
  };

  // 考勤控管名單的一列：勾選多選批次處理，或逐人解除職務並開除。
  const attendanceRow = (s: Staff) => {
    const score = staffAttendance(s);
    const severe = score < ATTENDANCE_SEVERE;
    const suggested = attendanceFireSuggested(s);
    const isChecked = checked.has(s.id);
    const smallBtn = (label: string, aria: string, onClick: () => void, tone = "bg-slate-100 text-slate-700") => (
      <button type="button" aria-label={aria} onClick={onClick}
        className={`min-h-10 rounded-xl px-1 py-2 text-xs font-black ${tone}`}>
        {label}
      </button>
    );
    return (
      <article key={s.id} aria-label={`${s.name}，考勤 ${score} 分，${attendanceLabel(score)}`}
        className={`rounded-2xl p-3 shadow-sm ${isChecked ? "bg-[#fff1f2] ring-2 ring-[#e11d48]" : "bg-white"}`}>
        <div className="flex items-center gap-2.5">
          <input type="checkbox" checked={isChecked}
            aria-label={`勾選 ${s.name} 進行考勤批次處理，考勤 ${score} 分`}
            onChange={(e) => { setConfirmBatchFire(false); setChecked((prev) => {
              const next = new Set(prev);
              if (e.target.checked) next.add(s.id); else next.delete(s.id);
              return next;
            }); }}
            className="h-6 w-6 shrink-0 accent-[#b91c1c]" />
          <button type="button" className="min-w-0 flex-1 text-left"
            aria-label={`在下方個別管理 ${s.name}，${branchCity(s.branchId)}，考勤 ${score} 分`}
            onClick={() => { props.onSelectStaff(s.id); setBranchFilter(s.branchId); }}>
            <span className="block text-sm font-black leading-snug text-slate-800">
              {s.name}・{s.dept ? `總部・${s.dept}` : roleName(s.role)}・{RANK_LABEL[s.rank ?? 1]}
              {suggested && <span className="ml-1.5 rounded-full bg-[#b91c1c] px-1.5 py-0.5 text-[10px] font-black text-white">建議解除</span>}
              {paidLeaveMonitorReason(s, props.day) && <span className="ml-1.5 rounded-full bg-[#7c2d12] px-1.5 py-0.5 text-[10px] font-black text-white">{paidLeaveMonitorReason(s, props.day)}</span>}
            </span>
            <span className="block text-[11px] leading-snug text-slate-500">
              {branchCity(s.branchId)}・{shiftLabel(s, props.day)}
              ・遲到 {s.lateCount ?? 0}・缺勤 {s.absentCount ?? 0}・早退 {s.earlyLeaveCount ?? 0}
              ・警告 {s.warnings ?? 0} 次・績效 {staffPerformance(s)}
              ・日薪 {fmt(s.wage ?? 450)}（週薪 {fmt((s.wage ?? 450) * 7)}）
            </span>
          </button>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-sm font-black ${severe ? "bg-[#b91c1c] text-white" : score < ATTENDANCE_LOW ? "bg-[#fee2e2] text-[#991b1b]" : score >= 92 ? "bg-[#dcfce7] text-[#166534]" : "bg-slate-100 text-slate-600"}`}>
            考勤 {score}
          </span>
        </div>
        {dutyStatusChip(s)}
        {dutyStatusPanel(s)}
        <div className="mt-2 grid grid-cols-3 gap-1.5" role="group" aria-label={`考勤處理 ${s.name}`}>
          {smallBtn("書面警告", `對員工 ${s.name} 書面警告`, () => actions.onDiscipline(s.id, "written"), "bg-[#ffedd5] text-[#9a3412] ring-1 ring-[#fed7aa]")}
          {smallBtn("面談", `與員工 ${s.name} 面談了解考勤狀況`, () => actions.onInviteMeeting(s.id), "bg-[#fff7ed] text-[#9a3412] ring-1 ring-[#fed7aa]")}
          {confirmFireId === s.id
            ? smallBtn("確定解除並開除？", `確定解除職務並開除 ${s.name}，資遣費 ${fmt((s.wage ?? 450) * 7)}`,
                () => { actions.onFire(s.id); setConfirmFireId(null); }, "bg-[#b91c1c] text-white")
            : smallBtn("解除職務並開除", `解除職務並開除員工 ${s.name}`, () => setConfirmFireId(s.id), "bg-[#fee2e2] text-[#991b1b]")}
        </div>
      </article>
    );
  };

  if (staff.length === 0) {
    return (
      <div className="rounded-3xl bg-white p-5 text-center shadow-sm ring-1 ring-slate-200">
        <Users size={30} className="mx-auto text-slate-400" />
        <h3 className="mt-2 font-black text-[#17171c]">目前沒有員工資料</h3>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">
          員工名冊載入後會出現在這裡；若剛恢復存檔，請回到賣場再重新開啟企業管理。
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <DetailItem title="員工管理說明" sub={`全公司 ${staff.length} 人・福利每週 ${fmt(weeklyBenefit)}・點開看詳細`}>
        <p className="text-sm leading-relaxed text-slate-600">
          薪資・加薪・獎懲・休假・面談；福利每週結算扣除（{fmt(weeklyBenefit)}/週）。
        </p>
      </DetailItem>

      {/* 先看各店團隊；需要時才展開個人名單 */}
      <section aria-label="各店團隊" className="rounded-3xl bg-white p-4 shadow-sm">
        <h3 className="flex items-center gap-1.5 font-black text-[#17171c]"><Users size={18} />各店團隊</h3>
        <p className="mt-1 text-xs text-slate-500">由店長帶團隊；這裡只看需要你處理的店。</p>
        <div className="mt-2.5 flex flex-col gap-1.5">
          {(showAllTeams ? teams : teams.slice(0, 6)).map((t) => (
            <button key={t.id} type="button" aria-label={`查看${t.city}團隊的個人名單`}
              onClick={() => { setBranchFilter(t.id); setPerfBranch(t.id); if (t.first) props.onSelectStaff(t.first); setShowPeople(true); }}
              className={`min-h-12 rounded-2xl px-3 py-2 text-left ${t.issues.length ? "bg-[#fff7ed] ring-1 ring-[#fed7aa]" : "bg-slate-50"}`}>
              <span className="flex items-baseline justify-between gap-2 text-sm font-black text-[#17171c]">
                <span className="truncate">{t.city}・店長 {t.manager}</span>
                <span className="shrink-0 text-xs text-slate-500">{t.count} 人</span>
              </span>
              <span className="block text-xs leading-relaxed text-slate-600">
                績效 {t.performance}・體力 {t.energy}・心情 {t.mood}
                {t.issues.length > 0 && <b className="text-[#9a3412]">・{t.issues.join("、")}</b>}
              </span>
            </button>
          ))}
        </div>
        {teams.length > 6 && (
          <button type="button" onClick={() => setShowAllTeams((v) => !v)}
            className="mt-2 w-full rounded-2xl bg-slate-100 py-2.5 text-xs font-black text-slate-600">
            {showAllTeams ? "只看前 6 隊" : `看全部 ${teams.length} 隊`}
          </button>
        )}
        <button type="button" aria-expanded={showPeople} onClick={() => setShowPeople((v) => !v)}
          className="mt-2 min-h-12 w-full rounded-2xl bg-[#17171c] px-3 py-3 text-sm font-black text-white">
          {showPeople ? "收起個人管理" : `展開個人管理（面談 ${pending.length} 件・考勤・獎懲・福利）`}
        </button>
      </section>
      {showPeople && (<>
      {/* 全部分店員工集中管理 */}
      <section aria-label="全部分店員工集中管理" className="rounded-3xl bg-[#17171c] p-4 text-white">
        <h3 className="flex items-center gap-1.5 font-black">
          <Users size={18} />全部分店員工集中管理
          <span className="ml-auto rounded-full bg-[#f5c542] px-2.5 py-1 text-xs font-black text-[#17171c]">
            {ownedBranches.length} 間分店・{staff.length} 人
          </span>
        </h3>
        <div className="mt-2">
          <DetailItem dark title="集中管理說明" sub="考勤控管・人員缺失・績效低於 80・高於 90・點開看詳細">
            <p className="text-xs leading-relaxed text-white/85">
              考勤控管（低考勤多選一鍵解除職務並開除）・人員缺失・績效 &lt;80・績效 &gt;90，可勾選批次或逐人處理。
            </p>
          </DetailItem>
        </div>
        {props.onRearrangeStaffing && (
          <div className="mt-2.5 rounded-2xl bg-white/12 p-3">
            <div className="text-sm font-black">
              每週人事報告
              {props.staffingSummary
                ? `：精簡 ${props.staffingSummary.lean}・擴編 ${props.staffingSummary.expand}・維持 ${props.staffingSummary.keep} 間`
                : ""}
            </div>
            {props.staffingSummary && (
              <p className="mt-0.5 text-xs leading-relaxed text-white/80">
                {props.staffingSummary.weeklyWageSaving >= 0
                  ? `省薪資 ${fmt(props.staffingSummary.weeklyWageSaving)}/週`
                  : `增薪 ${fmt(-props.staffingSummary.weeklyWageSaving)}/週`}
                ・淨利{props.staffingSummary.weeklyNetDelta >= 0 ? "增" : "減"} {fmt(Math.abs(props.staffingSummary.weeklyNetDelta))}/週
                ・單店增減值班在營運儀表板／分店管理。
              </p>
            )}
            <button type="button"
              aria-label="一鍵重新編排全部分店人事管理，依數據規劃師每週報告建議精簡或擴編"
              onClick={props.onRearrangeStaffing}
              className="mt-2 flex min-h-12 w-full items-center justify-center gap-1.5 rounded-2xl bg-[#f5c542] px-3 py-3 font-black text-[#17171c]">
              <Users size={17} />一鍵重新編排全部分店人事
            </button>
          </div>
        )}
        <div className="mt-2.5 grid grid-cols-2 gap-1.5" role="group" aria-label="集中管理分類">
          {([
            ["attendance", `考勤控管`, `低考勤 ${lowAttendanceAll.length} 人・嚴重 ${severeAttendance.length} 人`],
            ["shortage", `人員缺失`, `${shortages.length} 間・缺 ${totalMissing} 人`],
            ["low", `績效低於 80`, `${lowPerformers.length} 人`],
            ["high", `績效高於 90`, `${highPerformers.length} 人`],
          ] as const).map(([tab, label, sub]) => (
            <button key={tab} type="button" aria-pressed={centralTab === tab}
              aria-label={`顯示${label}，${sub}`}
              onClick={() => switchCentralTab(tab)}
              className={`min-h-12 rounded-2xl px-2 py-2 text-sm font-black ${centralTab === tab ? "bg-[#f5c542] text-[#17171c]" : "bg-white/12 text-white"}`}>
              {label}<span className="block text-[11px] font-bold opacity-80">{sub}</span>
            </button>
          ))}
        </div>

        {centralTab === "shortage" ? (
          <div className="mt-3">
            {(props.spareTrim?.length ?? 0) > 0 && (
              <details className="mb-3 rounded-2xl bg-white p-3.5 text-slate-800">
                <summary className="min-h-10 cursor-pointer text-sm font-black">
                  備用人力過多：{props.spareTrim!.length} 間分店・可精簡 {props.spareTrim!.reduce((a, x) => a + x.remove.length, 0)} 人
                </summary>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  備用是沒有排班、不支薪的人，放著不會多花錢。想整理名冊時才精簡；每店會保留輪休預備人數。
                </p>
                <div className="mt-2 flex max-h-72 flex-col gap-1.5 overflow-y-auto">
                  {props.spareTrim!.map((x) => (
                    <div key={x.id} className="flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2">
                      <div className="min-w-0 flex-1 text-xs font-bold leading-snug">
                        <b className="text-sm">{branchCity(x.id)}</b>・備用 {x.spare} 人
                        <br />資遣費 {fmt(x.severance)}
                      </div>
                      <button type="button" aria-label={`精簡${branchCity(x.id)}備用員工 ${x.remove.length} 人`}
                        onClick={() => actions.onTrimSpare?.(x.id)}
                        className="min-h-10 shrink-0 rounded-xl bg-[#17171c] px-3 text-xs font-black text-white">
                        精簡 {x.remove.length} 人
                      </button>
                    </div>
                  ))}
                </div>
              </details>
            )}
            {shortages.length === 0 ? (
              <p className="rounded-2xl bg-white/12 px-3.5 py-3 text-sm font-bold">
                {ownedBranches.length} 間分店編制完整，無人員缺失。
              </p>
            ) : (
              <>
                <button type="button"
                  aria-label={`一鍵處理全部 ${shortages.length} 間缺員分店的人員缺失`}
                  onClick={() => actions.onFillBranchShortage(shortages.map((b) => b.id))}
                  className="flex min-h-12 w-full items-center justify-center gap-1.5 rounded-2xl bg-[#0a7a5c] px-3 py-3 font-black text-white">
                  <UserPlus size={17} />一鍵處理全部缺員分店（{shortages.length} 間・共缺 {totalMissing} 人）
                </button>
                <div className="mt-1.5">
                  <ExpandableText dark label="一鍵補齊說明" className="text-[11px] leading-relaxed text-white/70"
                    text="一鍵補齊會優先補上缺的職位與班別（備用員工先調回缺班，仍不足才招募新人，分店人數無限制）；想親自挑人就按缺的職位去面試，應徵職務包含店長。" />
                </div>
                <div className="mt-2.5 flex flex-col gap-2">
                  {shortages.map((b) => {
                    const gapRoles = [...new Set(b.gaps.map((gap) => gap.role))];
                    const morningGaps = b.gaps.filter((gap) => gap.shift === "morning").map((gap) => roleName(gap.role));
                    const eveningGaps = b.gaps.filter((gap) => gap.shift === "evening").map((gap) => roleName(gap.role));
                    return (
                      <article key={b.id} aria-label={`${branchCity(b.id)}人員缺失`}
                        className="rounded-2xl bg-white p-3.5 text-slate-800 shadow-sm">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <AlertTriangle size={16} className="text-[#b45309]" />
                          <span className="font-black">{branchCity(b.id)}</span>
                          <span className="rounded-full bg-[#fee2e2] px-2 py-0.5 text-[11px] font-black text-[#991b1b]">
                            {b.roster.length}/{b.target} 人{b.missing > 0 ? `・缺 ${b.missing} 人` : "・編制足但班別有缺口"}
                          </span>
                          <span className="text-[11px] font-bold text-slate-500">
                            早班 {b.roster.filter((s) => s.shift === "morning").length}・晚班 {b.roster.filter((s) => s.shift === "evening").length}・{offSummary(b.roster, props.day)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {b.absentRoles.length > 0 && <>整店缺職位：<b className="text-[#991b1b]">{b.absentRoles.map((r) => roleName(r)).join("、")}</b>。</>}
                          {morningGaps.length > 0 && <>早班缺：{morningGaps.join("、")}。</>}
                          {eveningGaps.length > 0 && <>晚班缺：{eveningGaps.join("、")}。</>}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <button type="button" aria-label={`一鍵補齊${branchCity(b.id)}的人員缺失`}
                            onClick={() => actions.onFillBranchShortage([b.id])}
                            className="min-h-10 rounded-xl bg-[#0a7a5c] px-3 py-2 text-xs font-black text-white">
                            一鍵補齊此店
                          </button>
                          <button type="button" aria-label={`查看${branchCity(b.id)}員工輪班`}
                            onClick={() => actions.onOpenBranchStaff(b.id)}
                            className="min-h-10 rounded-xl bg-slate-100 px-3 py-2 text-xs font-black text-slate-700">
                            查看該店員工
                          </button>
                          {gapRoles.slice(0, 6).map((role) => (
                            <button key={role} type="button"
                              aria-label={`去${branchCity(b.id)}面試${roleName(role)}應徵者補員`}
                              onClick={() => actions.onRecruitForBranch(b.id, role)}
                              className="min-h-10 rounded-xl bg-[#fff7ed] px-3 py-2 text-xs font-black text-[#9a3412] ring-1 ring-[#fed7aa]">
                              面試補{roleName(role)}
                            </button>
                          ))}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        ) : centralTab === "attendance" ? (
          <div className="mt-3">
            {/* 定期分析摘要：每週結算產出，平時即時分析 */}
            <div className="rounded-2xl bg-[#fff1f2] p-3.5 text-slate-800">
              <div className="flex flex-wrap items-center gap-1.5">
                <ClipboardCheck size={17} className="text-[#b91c1c]" />
                <span className="font-black">考勤定期分析</span>
                <span className="rounded-full bg-[#b91c1c] px-2 py-0.5 text-[11px] font-black text-white">
                  平均考勤 {avgAttendance} 分
                </span>
                <span className="text-[11px] font-bold text-slate-500">
                  {props.attendanceReport
                    ? `上次分析：第 ${props.attendanceReport.week} 週（第 ${props.attendanceReport.day} 天）・低考勤 ${props.attendanceReport.lowCount} 人`
                    : "尚未產出第一份每週分析"}
                  ・下次：第 {nextAnalysisDay} 天結算
                </span>
              </div>
              <button type="button" aria-expanded={attAnalysisOpen}
                aria-label={attAnalysisOpen
                  ? "收起考勤定期分析"
                  : `點選展開考勤定期分析，一次顯示三名員工，目前${attBandLabel}共 ${attList.length} 人`}
                onClick={() => setAttAnalysisOpen(!attAnalysisOpen)}
                className="mt-2 flex min-h-11 w-full items-center justify-between rounded-xl bg-[#b91c1c] px-3 py-2.5 text-left text-sm font-black text-white">
                <span>{attAnalysisOpen ? "收起考勤定期分析" : "點選展開考勤定期分析・一次顯示 3 名員工"}</span>
                {attAnalysisOpen ? <ChevronUp size={18} className="shrink-0" /> : <ChevronDown size={18} className="shrink-0" />}
              </button>
              {attAnalysisOpen && (<>
              {/* 考勤評分點選式：點任一格即顯示該組員工名單，一次 3 名 */}
              <div className="mt-2 grid grid-cols-2 gap-1.5 text-center">
                <button type="button" aria-pressed={attBand === "low"}
                  aria-label={`點選顯示考勤不達標員工，共 ${lowAttendanceAll.length} 人`}
                  onClick={() => selectAttBand("low")}
                  className={`rounded-xl bg-white px-1 py-2 ${attBand === "low" ? "ring-2 ring-[#b91c1c]" : ""}`}>
                  <div className="text-[11px] font-bold text-slate-500">不達標（&lt;{ATTENDANCE_LOW}）・點選看名單</div>
                  <div className="font-black text-[#b91c1c]">{lowAttendanceAll.length} 人</div>
                </button>
                <button type="button" aria-pressed={attBand === "severe"}
                  aria-label={`點選顯示嚴重低考勤員工，共 ${severeAttendance.length} 人`}
                  onClick={() => selectAttBand("severe")}
                  className={`rounded-xl bg-white px-1 py-2 ${attBand === "severe" ? "ring-2 ring-[#b91c1c]" : ""}`}>
                  <div className="text-[11px] font-bold text-slate-500">嚴重（&lt;{ATTENDANCE_SEVERE}）・點選看名單</div>
                  <div className="font-black text-[#b91c1c]">{severeAttendance.length} 人</div>
                </button>
                <div className="rounded-xl bg-white px-1 py-2">
                  <div className="text-[11px] font-bold text-slate-500">低考勤週薪成本</div>
                  <div className="font-black text-[#b91c1c]">{fmt(lowWageDay * 7)}</div>
                </div>
                <button type="button" aria-pressed={attBand === "paidleave"}
                  aria-label={`點選監控無職務帶薪休假佔資源員工，共 ${paidLeaveList.length} 人，可點選開除`}
                  onClick={() => selectAttBand("paidleave")}
                  className={`rounded-xl bg-[#fff7ed] px-1 py-2 ${attBand === "paidleave" ? "ring-2 ring-[#7c2d12]" : ""}`}>
                  <div className="text-[11px] font-bold text-slate-500">無職務休假監控・點選看名單</div>
                  <div className="font-black text-[#7c2d12]">監控 {paidLeaveList.length} 人・今日帶薪 {paidLeaveToday.length} 人 {fmt(paidLeaveWageDay)}/日</div>
                  <div className="text-[10px] font-bold text-slate-500">其餘 {paidLeaveList.length - paidLeaveToday.length} 人未分配排班／待排休假佔編制（今日不支薪）</div>
                </button>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label="考勤評分分級點選">
                {([
                  ["excellent", `優良 ≥92（${attBandCounts.excellent} 人）`],
                  ["ok", `達標 ${ATTENDANCE_LOW}-91（${attBandCounts.ok} 人）`],
                  ["low", `不達標 <${ATTENDANCE_LOW}（${attBandCounts.low} 人）`],
                  ["severe", `嚴重 <${ATTENDANCE_SEVERE}（${attBandCounts.severe} 人）`],
                  ["paidleave", `帶薪休假監控（${attBandCounts.paidleave} 人）`],
                ] as const).map(([band, label]) => (
                  <button key={band} type="button" aria-pressed={attBand === band}
                    aria-label={`點選顯示${label}員工名單`}
                    onClick={() => selectAttBand(band)}
                    className={`min-h-9 rounded-full px-2.5 py-1.5 text-xs font-black ${attBand === band ? "bg-[#b91c1c] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>
                    {label}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] font-bold leading-relaxed text-slate-600">
                建議解除職務 {suggestedFire.length} 人（嚴重低考勤，或考勤低且警告 2 次以上）
                {suggestedFire.length > 0
                  ? `・解除後每週省 ${fmt(suggestedFire.reduce((a, x) => a + (x.wage ?? 450), 0) * 7)}`
                  : "・目前無建議解除名單"}。
              </p>
              <div className="mt-2">
                <DetailItem title="考勤控管規則" sub="門檻・定期分析・不支薪・資遣費・點開看詳細">
                  <p className="text-xs leading-relaxed text-slate-600">
                    考勤分數 0-100：準時值班緩慢回升，遲到 -2.5、早退 -1.5、缺勤 -6。
                    低於 {ATTENDANCE_LOW} 分列入控管名單，低於 {ATTENDANCE_SEVERE} 分為嚴重低考勤。
                    每日打烊結算當日考勤，缺勤當日不支薪；每週結算日定期產出考勤分析，
                    列出低考勤人數、週薪成本與建議解除名單。
                    勾選多人後可一鍵解除職務並開除：每人支付一週薪資資遣費，
                    之後每週省下其週薪，約一週回本；開除會影響其他員工心情，
                    崗位缺口可在「人員缺失」一鍵補齊，嚴格控管不必要的人事支出。
                    考勤評分點選式：點優良／達標／不達標／嚴重分級即顯示該組名單，
                    一次只顯示 3 名員工，點「上一組／下一組」切換，勾選跨組保留。
                    帶薪休假監控隨時列出無職務帶薪休假（照支日薪）、待排帶薪休假、
                    累積休假過多與無職務輪休又考勤不達標的佔資源員工，可逐人或多選開除。
                  </p>
                </DetailItem>
              </div>
              </>)}
            </div>

            {attAnalysisOpen && (<>
            <div className="mt-2.5">
              <label className="block text-xs font-black text-white/85">
                依分店篩選
                <select aria-label="依分店篩選考勤名單" value={perfBranch}
                  onChange={(e) => { setPerfBranch(e.target.value); setChecked(new Set()); setAttPage(0); setConfirmBatchFire(false); }}
                  className="mt-1 min-h-11 w-full rounded-2xl bg-white px-3 py-2.5 text-sm font-black text-slate-800">
                  <option value="all">全部分店＋工廠＋總部（{attendanceList.length} 人）</option>
                  {ownedBranches.map((id) => (
                    <option key={id} value={id}>{branchCity(id)}</option>
                  ))}
                  <option value="taipei-factory">獨立製造廠</option>
                  <option value="taipei-hq">總部辦公大樓</option>
                </select>
              </label>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-black text-white/85">
                {attBandLabel}共 {attList.length} 人・一次顯示 3 名・已勾選 {checkedIds.length} 人
              </span>
              <button type="button" aria-label={`勾選建議解除職務的 ${suggestedFire.length} 位低考勤員工`}
                disabled={suggestedFire.length === 0}
                onClick={() => { setAttBand("low"); setPerfBranch("all"); setConfirmBatchFire(false);
                  setChecked(new Set(suggestedFire.map((x) => x.id))); setAttPage(0); }}
                className="min-h-9 rounded-full bg-[#b91c1c] px-2.5 py-1.5 text-xs font-black text-white disabled:bg-slate-500">
                勾選建議解除名單（{suggestedFire.length} 人）
              </button>
              <button type="button" aria-label={`全選目前顯示的 ${attPageList.length} 名考勤員工`}
                onClick={() => { setConfirmBatchFire(false); setChecked(new Set(attPageList.map((x) => x.id))); }}
                className="min-h-9 rounded-full bg-white/15 px-2.5 py-1.5 text-xs font-black">全選本組 {attPageList.length} 名</button>
              <button type="button" aria-label="清除勾選的考勤名單員工"
                onClick={() => { setChecked(new Set()); setConfirmBatchFire(false); }}
                className="min-h-9 rounded-full bg-white/15 px-2.5 py-1.5 text-xs font-black">清除勾選</button>
            </div>

            {checkedIds.length > 0 && (
              <div className="mt-2 rounded-2xl bg-white/12 p-3" role="group"
                aria-label={`批次考勤處理勾選的 ${checkedIds.length} 位員工`}>
                <div className="text-xs font-black leading-relaxed">
                  已勾選 {checkedIds.length} 人・日薪合計 {fmt(checkedWageDay)}・週薪 {fmt(checkedWageDay * 7)}
                  ・資遣費合計 {fmt(checkedSeverance)}（每人一週薪資，約一週回本）
                  {coverageRisk > 0 && <span className="text-[#fda4af]">・注意：{coverageRisk} 個崗位開除後整班無人，需補員</span>}
                  {props.money < checkedSeverance && <span className="text-[#fda4af]">・資金不足以支付資遣費，開除後資金將為負</span>}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  <button type="button" aria-label={`批次書面警告勾選的 ${checkedIds.length} 位員工`}
                    onClick={() => { actions.onBatchDiscipline(checkedIds, "written"); setChecked(new Set()); setConfirmBatchFire(false); }}
                    className="min-h-11 rounded-xl bg-[#ffedd5] px-2 py-2 text-xs font-black text-[#9a3412]">批次書面警告</button>
                  <button type="button" aria-label={`批次停職一天不支薪勾選的 ${checkedIds.length} 位員工`}
                    onClick={() => { actions.onBatchDiscipline(checkedIds, "suspend"); setChecked(new Set()); setConfirmBatchFire(false); }}
                    className="min-h-11 rounded-xl bg-[#fee2e2] px-2 py-2 text-xs font-black text-[#991b1b]">批次停職一天（不支薪）</button>
                </div>
                {confirmBatchFire ? (
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                    <button type="button"
                      aria-label={`確定一鍵解除職務並開除勾選的 ${checkedIds.length} 位員工，資遣費 ${fmt(checkedSeverance)}`}
                      onClick={() => { actions.onBatchFire(checkedIds); setChecked(new Set()); setConfirmBatchFire(false); }}
                      className="flex min-h-12 items-center justify-center gap-1.5 rounded-2xl bg-[#b91c1c] px-3 py-3 font-black text-white">
                      <UserX size={17} />確定解除並開除 {checkedIds.length} 人
                    </button>
                    <button type="button" aria-label="取消一鍵解除職務並開除"
                      onClick={() => setConfirmBatchFire(false)}
                      className="min-h-12 rounded-2xl bg-white/15 px-3 py-3 font-black text-white">取消</button>
                  </div>
                ) : (
                  <button type="button"
                    aria-label={`一鍵解除職務並開除勾選的 ${checkedIds.length} 位員工`}
                    onClick={() => setConfirmBatchFire(true)}
                    className="mt-1.5 flex min-h-12 w-full items-center justify-center gap-1.5 rounded-2xl bg-[#b91c1c] px-3 py-3 font-black text-white">
                    <UserX size={17} />一鍵解除職務並開除勾選的 {checkedIds.length} 人
                  </button>
                )}
              </div>
            )}

            <div className="mt-2.5 flex flex-col gap-2">
              {attPageList.map((x) => attendanceRow(x))}
              {attList.length === 0 && (
                <p className="rounded-2xl bg-white/12 px-3.5 py-3 text-sm font-bold">
                  目前沒有{attBandLabel}的員工，考勤控管良好，人事支出無浪費。
                </p>
              )}
            </div>
            {attList.length > ATT_PAGE_SIZE && (
              <div className="mt-2.5 flex items-center gap-1.5" role="group"
                aria-label="考勤定期分析名單分頁，一次顯示三名員工">
                <button type="button" disabled={attPageClamped <= 0}
                  aria-label="考勤名單上一組三名員工"
                  onClick={() => setAttPage(Math.max(0, attPageClamped - 1))}
                  className="min-h-11 flex-1 rounded-xl bg-white/15 px-2 py-2 text-xs font-black text-white disabled:opacity-40">
                  ← 上一組
                </button>
                <span className="shrink-0 text-[11px] font-black text-white/80">
                  第 {attPageClamped * ATT_PAGE_SIZE + 1}-{Math.min(attList.length, (attPageClamped + 1) * ATT_PAGE_SIZE)} 名／共 {attList.length} 名
                </span>
                <button type="button" disabled={attPageClamped >= attPageCount - 1}
                  aria-label="考勤名單下一組三名員工"
                  onClick={() => setAttPage(Math.min(attPageCount - 1, attPageClamped + 1))}
                  className="min-h-11 flex-1 rounded-xl bg-[#f5c542] px-2 py-2 text-xs font-black text-[#17171c] disabled:opacity-40">
                  下一組 →
                </button>
              </div>
            )}
            </>)}
          </div>
        ) : (
          <div className="mt-3">
            <label className="block text-xs font-black text-white/85">
              依分店篩選績效名單
              <select aria-label="依分店篩選績效名單" value={perfBranch}
                onChange={(e) => { setPerfBranch(e.target.value); setChecked(new Set()); setShowCount(20); }}
                className="mt-1 min-h-11 w-full rounded-2xl bg-white px-3 py-2.5 text-sm font-black text-slate-800">
                <option value="all">全部分店＋工廠＋總部（{centralTab === "low" ? lowPerformers.length : highPerformers.length} 人）</option>
                {ownedBranches.map((id) => (
                  <option key={id} value={id}>{branchCity(id)}</option>
                ))}
                <option value="taipei-factory">獨立製造廠</option>
                <option value="taipei-hq">總部辦公大樓</option>
              </select>
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-black text-white/85">
                {centralTab === "low" ? "績效低於 80 分" : "績效高於 90 分"}共 {perfList.length} 人・已勾選 {checkedIds.length} 人
              </span>
              <button type="button" aria-label="全選目前顯示的績效名單員工"
                onClick={() => setChecked(new Set(perfList.slice(0, showCount).map((s) => s.id)))}
                className="min-h-9 rounded-full bg-white/15 px-2.5 py-1.5 text-xs font-black">全選顯示中</button>
              <button type="button" aria-label="清除勾選的績效名單員工"
                onClick={() => setChecked(new Set())}
                className="min-h-9 rounded-full bg-white/15 px-2.5 py-1.5 text-xs font-black">清除勾選</button>
            </div>
            {checkedIds.length > 0 && (
              <div className="mt-2 rounded-2xl bg-white/12 p-2.5" role="group"
                aria-label={`批次處理勾選的 ${checkedIds.length} 位員工`}>
                <div className="text-xs font-black">批次處理勾選的 {checkedIds.length} 人</div>
                {centralTab === "low" ? (
                  <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                    <button type="button" aria-label={`批次口頭警告勾選的 ${checkedIds.length} 位員工`}
                      onClick={() => { actions.onBatchDiscipline(checkedIds, "verbal"); setChecked(new Set()); }}
                      className="min-h-10 rounded-xl bg-[#fef3c7] px-1 py-2 text-xs font-black text-[#92400e]">口頭警告</button>
                    <button type="button" aria-label={`批次書面警告勾選的 ${checkedIds.length} 位員工`}
                      onClick={() => { actions.onBatchDiscipline(checkedIds, "written"); setChecked(new Set()); }}
                      className="min-h-10 rounded-xl bg-[#ffedd5] px-1 py-2 text-xs font-black text-[#9a3412]">書面警告</button>
                    <button type="button" aria-label={`批次停職一天勾選的 ${checkedIds.length} 位員工`}
                      onClick={() => { actions.onBatchDiscipline(checkedIds, "suspend"); setChecked(new Set()); }}
                      className="min-h-10 rounded-xl bg-[#fee2e2] px-1 py-2 text-xs font-black text-[#991b1b]">停職一天</button>
                    <button type="button" disabled={props.money < checkedIds.length * 2500}
                      aria-label={`批次培訓勾選的 ${checkedIds.length} 位員工，共 ${fmt(checkedIds.length * 2500)}`}
                      onClick={() => { actions.onBatchTraining(checkedIds); setChecked(new Set()); }}
                      className="min-h-10 rounded-xl bg-[#7c3aed] px-1 py-2 text-xs font-black text-white disabled:bg-slate-400">
                      培訓 {fmt(checkedIds.length * 2500)}
                    </button>
                  </div>
                ) : (
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                    <button type="button" disabled={props.money < checkedIds.length * 1000}
                      aria-label={`批次發獎金給勾選的 ${checkedIds.length} 位員工，每人一千澳幣，共 ${fmt(checkedIds.length * 1000)}`}
                      onClick={() => { actions.onBatchBonus(checkedIds, 1000); setChecked(new Set()); }}
                      className="min-h-10 rounded-xl bg-[#b45309] px-1 py-2 text-xs font-black text-white disabled:bg-slate-400">
                      每人獎金 A$1,000（共 {fmt(checkedIds.length * 1000)}）
                    </button>
                    <button type="button" aria-label={`批次給勾選的 ${checkedIds.length} 位員工獎勵休假一天並輪流排休`}
                      onClick={() => { actions.onBatchRewardLeave(checkedIds); setChecked(new Set()); }}
                      className="min-h-10 rounded-xl bg-[#0e7490] px-1 py-2 text-xs font-black text-white">
                      每人獎勵休假 1 天（輪流排休）
                    </button>
                  </div>
                )}
              </div>
            )}
            <div className="mt-2.5 flex flex-col gap-2">
              {perfList.slice(0, showCount).map((s) => perfRow(s, centralTab))}
              {perfList.length === 0 && (
                <p className="rounded-2xl bg-white/12 px-3.5 py-3 text-sm font-bold">
                  {centralTab === "low"
                    ? "目前沒有績效低於 80 分的員工，全公司表現都在水準以上。"
                    : "目前沒有績效高於 90 分的員工；培訓、獎勵休假與員工旅遊能提升績效。"}
                </p>
              )}
            </div>
            {perfList.length > showCount && (
              <button type="button" aria-label={`顯示更多績效名單，目前顯示 ${showCount} 人，共 ${perfList.length} 人`}
                onClick={() => setShowCount((n) => n + 20)}
                className="mt-2.5 min-h-11 w-full rounded-2xl bg-white/15 py-3 font-black text-white">
                顯示更多（{showCount}/{perfList.length} 人）
              </button>
            )}
          </div>
        )}
      </section>

      {/* Staff-initiated meetings */}
      <section aria-label="員工面談請求" className="rounded-3xl bg-[#fff7ed] p-4 ring-1 ring-[#fed7aa]">
        <h3 className="flex items-center gap-1.5 font-black text-[#9a3412]">
          <UserCheck size={18} />員工面談請求（{pending.length} 件待處理）
        </h3>
        <div className="mt-1">
          <ExpandableText label="員工面談說明" className="text-xs leading-relaxed text-slate-600"
            text="員工會找店長面談薪資、休假、調職、升職或培訓。批准能提升心情與留任意願，拒絕則可能降低士氣。" />
        </div>
        {pending.length === 0 ? (
          <p className="mt-2 rounded-2xl bg-white px-3.5 py-3 text-sm font-bold text-slate-500">
            目前沒有待處理的面談請求。可以主動邀請一位員工面談，了解他的想法。
          </p>
        ) : (
          <div className="mt-2.5 flex flex-col gap-2">
            {pending.map((req) => (
              <article key={req.id} aria-label={`${req.staffName}的面談請求`} className="rounded-2xl bg-white p-3.5 shadow-sm">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-black text-slate-800">{req.staffName}</span>
                  <span className="rounded-full bg-[#ffedd5] px-2 py-0.5 text-[11px] font-black text-[#9a3412]">
                    {req.type === "salary" ? `薪資面談・希望日薪 +${fmt(req.amount)}`
                      : req.type === "leave" ? `休假請求・${req.amount} 天`
                      : req.type === "transfer" ? `調職請求・想去${branchCity(req.branchId ?? "")}`
                      : req.type === "promotion" ? "升職面談"
                      : "培訓申請"}
                  </span>
                  <span className="text-[11px] font-bold text-slate-400">第 {req.day} 天提出</span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">「{req.reason}」</p>
                <div className="mt-2.5 flex gap-2">
                  <button type="button" aria-label={`批准${req.staffName}的請求`}
                    onClick={() => actions.onResolveRequest(req, true)}
                    className="min-h-11 flex-1 rounded-2xl bg-[#0a7a5c] py-2.5 font-black text-white">批准請求</button>
                  <button type="button" aria-label={`婉拒${req.staffName}的請求`}
                    onClick={() => actions.onResolveRequest(req, false)}
                    className="min-h-11 rounded-2xl bg-slate-100 px-4 py-2.5 font-black text-slate-600">婉拒</button>
                </div>
              </article>
            ))}
          </div>
        )}
        <button type="button" aria-label="邀請一位員工面談薪資與休假"
          onClick={() => actions.onInviteMeeting(selected?.id)}
          className="mt-2.5 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-2xl bg-[#9a3412] py-3 font-black text-white">
          <Users size={17} />邀請員工面談（薪資／休假／調職）
        </button>
      </section>

      {/* Benefits：點選方式，選項等級上限 5 級 */}
      <section aria-label="企業福利" className="rounded-3xl bg-[#fff7fa] p-4 ring-1 ring-[#bfdbfe]">
        <h3 className="flex items-center gap-1.5 font-black text-[#17171c]">
          <Sparkles size={18} />企業福利（每週結算成本 {fmt(weeklyBenefit)}）
          <span className="ml-auto rounded-full bg-[#dcfce7] px-2 py-0.5 text-[11px] font-black text-[#166534]">
            已啟用 {BENEFITS.filter((b) => (benefits[b.id] ?? 0) > 0).length}/{BENEFITS.length} 項・最高 Lv.{BENEFIT_MAX_LEVEL}
          </span>
        </h3>
        <button type="button" aria-expanded={benefitsOpen}
          aria-label={benefitsOpen ? "收起企業福利選項" : `點選展開企業福利選項，每項最高五級，目前每週成本 ${fmt(weeklyBenefit)}`}
          onClick={() => setBenefitsOpen(!benefitsOpen)}
          className="mt-2 flex min-h-11 w-full items-center justify-between rounded-xl bg-[#17171c] px-3 py-2.5 text-left text-sm font-black text-white">
          <span>{benefitsOpen ? "收起企業福利選項" : "點選展開企業福利選項・每項最高 Lv.5"}</span>
          {benefitsOpen ? <ChevronUp size={18} className="shrink-0" /> : <ChevronDown size={18} className="shrink-0" />}
        </button>
        {benefitsOpen && (
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          {BENEFITS.map((b) => {
            const lv = Math.min(BENEFIT_MAX_LEVEL, Math.max(0, benefits[b.id] ?? 0));
            const Icon = b.icon;
            const cost = 8000 * (lv + 1);
            const open = expandedBenefit === b.id;
            return (
              <div key={b.id} className={`rounded-2xl p-3 shadow-sm ${open ? "col-span-2 " : ""}${lv > 0 ? "bg-[#dcfce7]" : "bg-white"}`}>
                <button type="button" aria-expanded={open}
                  aria-label={`${open ? "收起" : "點選展開"}${b.name}福利，目前等級 ${lv} 級，最高 ${BENEFIT_MAX_LEVEL} 級`}
                  onClick={() => setExpandedBenefit(open ? null : b.id)}
                  className="flex min-h-10 w-full items-center gap-1.5 text-left">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#17171c] text-white"><Icon size={16} /></span>
                  <span className="text-sm font-black text-slate-800">{b.name}</span>
                  <span className="ml-auto text-[11px] font-black text-[#0a7a5c]">Lv.{lv}/{BENEFIT_MAX_LEVEL}</span>
                  {open ? <ChevronUp size={16} className="shrink-0 text-slate-400" /> : <ChevronDown size={16} className="shrink-0 text-slate-400" />}
                </button>
                <div className="mt-1.5 flex gap-1" aria-hidden="true">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <span key={i} className={`h-1.5 flex-1 rounded-full ${i < lv ? "bg-[#22c55e]" : "bg-slate-200"}`} />
                  ))}
                </div>
                {open && (<>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                  {b.desc}。目前 Lv.{lv}，每週成本 {fmt(b.weeklyCost * lv)}
                  {lv < BENEFIT_MAX_LEVEL ? `；升到 Lv.${lv + 1} 後每週成本 ${fmt(b.weeklyCost * (lv + 1))}，效果隨等級放大。` : "，已達最高等級。"}
                </p>
                <button type="button" disabled={lv >= BENEFIT_MAX_LEVEL || props.money < cost}
                  aria-label={lv >= BENEFIT_MAX_LEVEL ? `${b.name}福利已滿級五級` : `${lv === 0 ? "啟用" : "升級"}${b.name}福利到 ${lv + 1} 級，花費 ${fmt(cost)}，每週成本 ${fmt(b.weeklyCost * (lv + 1))}`}
                  onClick={() => actions.onBenefit(b.id)}
                  className="mt-2 min-h-10 w-full rounded-xl bg-[#17171c] py-2 text-xs font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
                  {lv >= BENEFIT_MAX_LEVEL ? "滿級 Lv.5" : `${lv === 0 ? "啟用" : `升級到 Lv.${lv + 1}`} ${fmt(cost)}・週成本 ${fmt(b.weeklyCost * (lv + 1))}`}
                </button>
                </>)}
              </div>
            );
          })}
        </div>
        )}
      </section>

      {/* Excellent staff */}
      <section aria-label="優秀員工獎勵" className="rounded-3xl bg-[#fff8d6] p-4 ring-1 ring-[#fde68a]">
        <h3 className="flex items-center gap-1.5 font-black text-[#7c4a03]">
          <Trophy size={18} />優秀員工排行榜
        </h3>
        <div className="mt-2 flex flex-col gap-1.5">
          {excellent.map((s, i) => (
            <button key={s.id} type="button" aria-label={`管理優秀員工 ${s.name}，績效 ${staffPerformance(s)}`}
              onClick={() => { props.onSelectStaff(s.id); setBranchFilter(s.branchId); }}
              className="flex min-h-11 items-center gap-2.5 rounded-2xl bg-white px-3.5 py-2 text-left shadow-sm">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#f59e0b] text-xs font-black text-white">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-black leading-snug text-slate-800">{s.name}・{roleName(s.role)}</span>
                <span className="block text-[11px] text-slate-500">{branchCity(s.branchId)}・{RANK_LABEL[s.rank ?? 1]}・股份 {s.shares ?? 0} 股</span>
              </span>
              <span className="shrink-0 rounded-full bg-[#dcfce7] px-2 py-0.5 text-xs font-black text-[#166534]">績效 {staffPerformance(s)}</span>
            </button>
          ))}
        </div>
        <button type="button"
          aria-label={topPerformers.length === 0
            ? "目前沒有績效高於九十分的員工可獎勵"
            : `一鍵獎勵績效高於九十分的 ${topPerformers.length} 位員工，每人獎金 ${fmt(TOP_PERFORMER_BONUS)} 加獎勵休假一天，共 ${fmt(topRewardCost)}`}
          disabled={topPerformers.length === 0 || props.money < topRewardCost}
          onClick={actions.onRewardTopPerformers}
          className="mt-2.5 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-2xl bg-[#b45309] px-3 py-3 text-center font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
          <Award size={17} className="shrink-0" />
          {topPerformers.length === 0
            ? "一鍵獎勵績效高於 90 分員工（目前 0 人）"
            : `一鍵獎勵績效高於 90 分員工（${topPerformers.length} 人・共 ${fmt(topRewardCost)}）`}
        </button>
        <div className="mt-1.5">
          <ExpandableText label="一鍵獎勵說明" className="text-[11px] font-bold leading-relaxed text-[#92400e]"
            text={`每位績效高於 90 分的員工獲得獎金 ${fmt(TOP_PERFORMER_BONUS)}＋獎勵休假 1 天（輪流排休：每店每天最多 2 人、總部每部門 1 人，從明天起依序，不一次全部休）${props.company?.stage !== "private" ? "＋公司股份 50 股" : ""}。${topPerformers.length === 0 ? "目前沒有人績效高於 90 分；員工培訓、獎勵休假與員工旅遊能提升能力與心情，績效就會上升。" : `符合資格共 ${topPerformers.length} 人：${topPerformers.slice(0, 8).map((x) => `${x.name}（${staffPerformance(x)}）`).join("、")}${topPerformers.length > 8 ? `，以及其他 ${topPerformers.length - 8} 人` : ""}。`}`} />
        </div>
      </section>

      {/* Individual management */}
      <section aria-label="員工個別管理" className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
        <h3 className="flex items-center gap-1.5 font-black text-[#17171c]">
          <Briefcase size={18} />員工個別管理（薪資・培訓・獎懲）
        </h3>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <label className="text-xs font-black text-slate-600">
            選擇分店
            <select aria-label="選擇要管理員工的分店" value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-2xl bg-slate-50 px-3 py-2.5 text-sm font-black text-slate-800 ring-1 ring-slate-200">
              {ownedBranches.map((id) => (
                <option key={id} value={id}>{branchCity(id)}（{staff.filter((s) => s.branchId === id).length} 人）</option>
              ))}
              <option value="taipei-factory">獨立製造廠（{staff.filter((s) => s.branchId === "taipei-factory").length} 人）</option>
              <option value="taipei-hq">總部辦公大樓（{staff.filter((s) => s.branchId === "taipei-hq").length} 人）</option>
            </select>
          </label>
          <label className="text-xs font-black text-slate-600">
            選擇員工
            <select aria-label="選擇要管理的員工" value={selected?.id ?? ""}
              onChange={(e) => { props.onSelectStaff(Number(e.target.value)); setConfirmFire(false); }}
              className="mt-1 min-h-11 w-full rounded-2xl bg-slate-50 px-3 py-2.5 text-sm font-black text-slate-800 ring-1 ring-slate-200">
              {roster.map((s) => (
                <option key={s.id} value={s.id}>{s.name}・{s.dept ? `總部・${s.dept}` : roleName(s.role)}・績效 {staffPerformance(s)}</option>
              ))}
            </select>
          </label>
        </div>
        {selected && (
          <div className="mt-3 scroll-mt-3" ref={selectedRef} aria-label={`${selected.name}的人事資訊與獎懲`}>
            <div className="rounded-2xl bg-[#f8fafc] p-3.5 ring-1 ring-slate-100">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-base font-black text-slate-800">{selected.name}</span>
                <span className="rounded-full bg-[#ffe4ef] px-2 py-0.5 text-[11px] font-black text-[#17171c]">
                  {selected.dept ? `總部・${selected.dept}` : roleName(selected.role)}・{RANK_LABEL[selected.rank ?? 1]}
                </span>
                <span className="rounded-full bg-[#dcfce7] px-2 py-0.5 text-[11px] font-black text-[#166534]">
                  績效 {staffPerformance(selected)}{staffPerformance(selected) >= 82 ? "・優秀" : ""}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                {branchCity(selected.branchId)}・{shiftLabel(selected, props.day)}
                ・日薪 {fmt(selected.wage ?? 450)}（週薪約 {fmt((selected.wage ?? 450) * 7)}，每週結算）
                ・能力 {selected.skill ?? 70}・培訓 Lv.{selected.trainingLv ?? 0}
                ・心情 {Math.round(selected.mood)}・體力 {Math.round(selected.energy)}
                <br />累計獎金 {fmt(selected.bonusTotal ?? 0)}・持有股份 {selected.shares ?? 0} 股
                （市值約 {fmt((selected.shares ?? 0) * sharePrice)}）
                ・獎勵休假餘額 {selected.leaveBalance ?? 0} 天{(selected.leavePendingDays ?? 0) > 0 && (selected.leaveScheduledDay ?? 0) > 0 ? `・已排輪休：第 ${selected.leaveScheduledDay} 天（待休 ${selected.leavePendingDays} 天）` : ""}・員工旅遊 {selected.trips ?? 0} 次
                ・懲戒警告 {selected.warnings ?? 0} 次
                <br />考勤 {staffAttendance(selected)} 分（{attendanceLabel(staffAttendance(selected))}）
                ・遲到 {selected.lateCount ?? 0}・缺勤 {selected.absentCount ?? 0}・早退 {selected.earlyLeaveCount ?? 0}
                ・週薪 {fmt((selected.wage ?? 450) * 7)}
                {selected.background && <><br />背景：{selected.background}</>}
              </p>
            </div>
            <h4 className="mt-3 text-xs font-black text-[#166534]">獎勵 {selected.name}</h4>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5" role="group" aria-label={`獎勵 ${selected.name}`}>
              {actionBtn("獎金 A$1,000", `發給 ${selected.name} 獎金一千澳幣`, () => actions.onBonus(selected.id, 1000), props.money < 1000, "bg-[#b45309] text-white")}
              {actionBtn("獎金 A$3,000", `發給 ${selected.name} 獎金三千澳幣`, () => actions.onBonus(selected.id, 3000), props.money < 3000, "bg-[#b45309] text-white")}
              {actionBtn("獎勵休假 1 天（輪流排休）", `給 ${selected.name} 獎勵休假一天並排入輪流排休`, () => actions.onRewardLeave(selected.id), false, "bg-[#0e7490] text-white")}
              {actionBtn("加薪 10%", `為 ${selected.name} 加薪百分之十`, () => actions.onRaise(selected.id, 0.1))}
              {actionBtn("加薪 A$50/日", `為 ${selected.name} 日薪加五十澳幣`, () => actions.onAdjustWage(selected.id, 50))}
              {actionBtn("升職", `為 ${selected.name} 升職加薪`, () => actions.onPromote(selected.id), (selected.rank ?? 1) >= 5, "bg-[#9a3412] text-white")}
              {actionBtn("員工培訓 A$2,500", `安排 ${selected.name} 參加員工培訓`, () => actions.onTraining(selected.id), props.money < 2500, "bg-[#7c3aed] text-white")}
              {actionBtn("員工旅遊 A$6,000", `招待 ${selected.name} 員工旅遊`, () => actions.onTravel(selected.id), props.money < 6000, "bg-[#d14d8b] text-white")}
              {actionBtn("授予股份 100 股", `授予 ${selected.name} 公司股份一百股`, () => actions.onGrantShares(selected.id), false, "bg-[#166534] text-white")}
              {actionBtn("面談", `與 ${selected.name} 面談薪資與休假`, () => actions.onInviteMeeting(selected.id), false, "bg-[#fff7ed] text-[#9a3412] ring-1 ring-[#fed7aa]")}
            </div>
            <h4 className="mt-3 text-xs font-black text-[#991b1b]">懲戒 {selected.name}（已警告 {selected.warnings ?? 0} 次）</h4>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5" role="group" aria-label={`懲戒 ${selected.name}`}>
              {actionBtn("口頭警告", `對 ${selected.name} 口頭警告`, () => actions.onDiscipline(selected.id, "verbal"), false, "bg-[#fef3c7] text-[#92400e] ring-1 ring-[#fde68a]")}
              {actionBtn("書面警告", `對 ${selected.name} 書面警告`, () => actions.onDiscipline(selected.id, "written"), false, "bg-[#ffedd5] text-[#9a3412] ring-1 ring-[#fed7aa]")}
              {actionBtn("減薪 A$30/日", `為 ${selected.name} 日薪減三十澳幣`, () => actions.onAdjustWage(selected.id, -30), false, "bg-slate-100 text-slate-700")}
              {actionBtn("停職一天", `讓 ${selected.name} 停職一天反省`, () => actions.onDiscipline(selected.id, "suspend"), false, "bg-[#fee2e2] text-[#991b1b]")}
              {confirmFire
                ? actionBtn("確定開除？", `確定開除 ${selected.name}`, () => { actions.onFire(selected.id); setConfirmFire(false); }, false, "bg-[#b91c1c] text-white")
                : actionBtn("開除員工", `開除 ${selected.name}`, () => setConfirmFire(true), false, "bg-[#fee2e2] text-[#991b1b]")}
            </div>
            <div className="mt-2 flex gap-1.5">
              <label className="min-w-0 flex-1 text-xs font-black text-slate-600">
                調職到分店
                <select aria-label={`選擇 ${selected.name} 調職的分店`} value={transferTo}
                  onChange={(e) => setTransferTo(e.target.value)}
                  className="mt-1 min-h-11 w-full rounded-2xl bg-slate-50 px-3 py-2.5 text-sm font-black text-slate-800 ring-1 ring-slate-200">
                  <option value="">選擇目的地分店…</option>
                  {ownedBranches.filter((id) => id !== selected.branchId).map((id) => (
                    <option key={id} value={id}>{branchCity(id)}</option>
                  ))}
                </select>
              </label>
              <button type="button" disabled={!transferTo}
                aria-label={transferTo ? `把 ${selected.name} 調職到${branchCity(transferTo)}` : "先選擇調職分店"}
                onClick={() => { actions.onTransfer(selected.id, transferTo); setTransferTo(""); }}
                className="mt-5 min-h-11 shrink-0 rounded-2xl bg-[#17171c] px-4 py-2.5 font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
                調職
              </button>
            </div>
            {ownedBranches.length < 2 && (
              <p className="mt-1.5 text-[11px] font-bold text-slate-500">目前只有一間分店，開設新分店後就能調職員工過去。</p>
            )}
          </div>
        )}
      </section>
      </>)}
    </div>
  );
}


// ---- 總部公關新聞部操作台 ----
// 發布正面消息吸引投資人認購股票（未上市先累積投資人熱度、提高
// 上櫃上市募資；已上櫃上市直接吸引投資人認購新股募資並推升股價），
// 負面消息在期限內選擇處理方式。總部企業管理與公司上市上櫃共用。
export function PrPanel(props: {
  pr: PrState;
  money: number;
  day: number;
  company: CompanyState;
  prSkill: number; // 公關新聞部平均能力
  onRelease: (topic: PrTopicId) => void;
  onHandle: (newsId: string, method: PrResponseId) => void;
}) {
  const pr = props.pr;
  const reputation = Math.max(0, Math.min(100, finiteOr(pr?.reputation, 60)));
  const interest = Math.max(0, Math.min(100, finiteOr(pr?.investorInterest, 30)));
  const pending = Array.isArray(pr?.pendingNegative) ? pr.pendingNegative : [];
  const log = Array.isArray(pr?.newsLog) ? pr.newsLog : [];
  const cooldownLeft = Math.max(0, (finiteOr(pr?.lastPositiveDay, 0) + PR_POSITIVE_COOLDOWN_DAYS) - props.day);
  const stageLabel = props.company.stage === "listed" ? "已上市" : props.company.stage === "otc" ? "已上櫃" : "未上市";
  const gauge = (label: string, value: number, color: string) => (
    <div className="rounded-xl bg-white/10 px-3 py-2">
      <div className="flex items-baseline justify-between">
        <span className="text-[11px] font-bold text-white/70">{label}</span>
        <span className="font-black">{Math.round(value)}/100</span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/20" aria-label={`${label} ${Math.round(value)}`}>
        <div className="h-full rounded-full" style={{ width: `${value}%`, background: color }} />
      </div>
    </div>
  );
  return (
    <div className="flex flex-col gap-2.5">
      <section aria-label="公關新聞部狀態" className="rounded-3xl bg-[#431407] p-4 text-white">
        <h3 className="flex items-center gap-1.5 font-black">
          <Newspaper size={18} />總部公關新聞部
          <span className="ml-auto rounded-full bg-[#f5c542] px-2.5 py-1 text-xs font-black text-[#17171c]">
            {stageLabel}・股價 {fmt(props.company.sharePrice)}
          </span>
        </h3>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {gauge("公司聲譽", reputation, "#4ade80")}
          {gauge("投資人熱度", interest, "#f5c542")}
        </div>
        <p className="mt-2.5 text-xs font-bold leading-relaxed text-white/75">
          正面消息吸引投資人{props.company.stage === "private" ? "關注，熱度越高上櫃／上市募資越多" : "認購新股募資並推升股價"}；
          累計投資人約 {(pr?.investors ?? 0).toLocaleString()} 人・認購募資 {fmt(pr?.investorFundsRaised ?? 0)}・
          公關部平均能力 {Math.round(props.prSkill)}
          {pending.length > 0 && <span className="text-[#fca5a5]">・有 {pending.length} 則負面消息待處理！</span>}
        </p>
      </section>

      {pending.map((news) => (
        <section key={news.id} aria-label={`負面消息 ${news.title}`}
          className="rounded-3xl bg-[#fef2f2] p-4 ring-2 ring-[#fca5a5]">
          <h4 className="flex items-start gap-1.5 font-black text-[#991b1b]">
            <ShieldAlert size={18} className="mt-0.5 shrink-0" />
            <span className="min-w-0 flex-1">{news.title}</span>
            <span className="shrink-0 rounded-full bg-[#dc2626] px-2 py-0.5 text-[11px] font-black text-white">
              嚴重度 {news.severity}
            </span>
          </h4>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{news.detail}</p>
          <p className="mt-1 text-xs font-black text-[#b91c1c]">
            第 {news.day} 天出現・請在第 {news.deadlineDay} 天前處理（剩 {Math.max(0, news.deadlineDay - props.day + 1)} 天），
            逾期聲譽、滿意度與股價再跌；待處理期間客流下降。
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-1.5">
            {PR_RESPONSES.map((r) => {
              const cost = r.costPerSeverity * news.severity;
              return (
                <button key={r.id} type="button"
                  disabled={props.money < cost}
                  aria-label={`以${r.name}處理負面消息 ${news.title}，花費 ${fmt(cost)}`}
                  onClick={() => props.onHandle(news.id, r.id)}
                  className="min-h-11 rounded-2xl bg-[#991b1b] px-2 py-2 text-left text-white disabled:bg-slate-300 disabled:text-slate-500">
                  <span className="block text-[13px] font-black">{r.name}・{cost ? fmt(cost) : "免費"}</span>
                  <span className="block text-[11px] leading-snug opacity-85">{r.desc}</span>
                </button>
              );
            })}
          </div>
        </section>
      ))}

      <DetailItem title="發布正面消息吸引投資人"
        sub={cooldownLeft > 0 ? `冷卻中・第 ${(pr?.lastPositiveDay ?? 0) + PR_POSITIVE_COOLDOWN_DAYS} 天可再發布` : "點開選主題發布・每 3 天一次"}>
        <p className="text-sm leading-relaxed text-slate-600">
          選一個主題發布新聞稿：聲譽與投資人熱度上升，客流跟著變好。
          {props.company.stage === "private"
            ? "未上市先累積投資人熱度，上櫃／上市時募資加成。"
            : "已上櫃上市會直接吸引投資人認購新股募資，股價上漲。"}
          同一主題連續發布效果減半，換主題更有效。
        </p>
        <div className="mt-2.5 grid grid-cols-2 gap-1.5">
          {PR_TOPICS.map((t) => (
            <button key={t.id} type="button"
              disabled={cooldownLeft > 0 || props.money < t.cost}
              aria-label={`發布${t.name}吸引投資人，花費 ${fmt(t.cost)}`}
              onClick={() => props.onRelease(t.id)}
              className="min-h-11 rounded-2xl bg-[#c2410c] px-2.5 py-2 text-left text-white disabled:bg-slate-300 disabled:text-slate-500">
              <span className="flex items-center gap-1 text-[13px] font-black"><Megaphone size={14} />{t.name}</span>
              <span className="block text-[11px] leading-snug opacity-90">{t.desc}・{fmt(t.cost)}</span>
            </button>
          ))}
        </div>
      </DetailItem>

      <DetailItem title="公關消息紀錄"
        sub={`正面發布 ${pr?.positiveReleases ?? 0} 次・危機處理成功 ${pr?.crisisHandled ?? 0} 次・逾期 ${pr?.crisisMissed ?? 0} 次`}>
        {log.length ? (
          <ul className="flex flex-col gap-1.5">
            {log.slice(0, 10).map((entry, i) => (
              <li key={`${entry.day}-${i}`} className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200">
                <span className={`mr-1.5 rounded-full px-2 py-0.5 text-[10px] font-black text-white ${
                  entry.kind === "positive" || entry.kind === "investor" ? "bg-[#16a34a]"
                  : entry.kind === "handled" ? "bg-[#0e7490]" : "bg-[#dc2626]"}`}>
                  {entry.kind === "positive" ? "正面" : entry.kind === "investor" ? "投資人"
                    : entry.kind === "handled" ? "已處理" : entry.kind === "expired" ? "逾期" : "負面"}
                </span>
                <span className="text-sm font-black text-slate-800">第 {entry.day} 天・{entry.title}</span>
                <span className="block text-xs leading-relaxed text-slate-500">{entry.detail}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-600">尚無消息紀錄：發布第一則正面消息，或等負面消息出現時處理。</p>
        )}
      </DetailItem>
    </div>
  );
}

export function CompanyPanel(props: {
  company: CompanyState;
  money: number;
  level: number;
  branches: number;
  satisfaction: number;
  day: number;
  weekly: WeeklyLedger;
  benefits: Record<string, number>;
  employeeShares: number;
  onIpo: (stage: "otc" | "listed") => void;
  onIssueShares: () => void;
  onBuyback: () => void;
  onBonusPool: () => void;
  pr: PrState;
  prSkill: number;
  onReleaseNews: (topic: PrTopicId) => void;
  onHandleNegative: (newsId: string, method: PrResponseId) => void;
}) {
  const rawCompany = props.company && typeof props.company === "object" ? props.company : null;
  const priceHistory = Array.isArray(rawCompany?.priceHistory)
    ? rawCompany.priceHistory.filter((v) => Number.isFinite(v) && v > 0).slice(-30)
    : [];
  const c: CompanyState = {
    stage: rawCompany?.stage === "otc" || rawCompany?.stage === "listed" ? rawCompany.stage : "private",
    sharePrice: Math.max(0.01, finiteOr(rawCompany?.sharePrice, 12)),
    sharesOutstanding: Math.max(0, finiteOr(rawCompany?.sharesOutstanding, 100000)),
    employeeSharePool: Math.max(0, finiteOr(rawCompany?.employeeSharePool, 0)),
    ipoDay: Math.max(0, finiteOr(rawCompany?.ipoDay, 0)),
    priceHistory,
    totalRaised: Math.max(0, finiteOr(rawCompany?.totalRaised, 0)),
  };
  const safeDay = Math.max(1, Math.trunc(finiteOr(props.day, 1)));
  const marketCap = c.sharePrice * c.sharesOutstanding;
  const employeeValue = Math.max(0, finiteOr(props.employeeShares, 0)) * c.sharePrice;
  const weeklyBenefit = benefitWeeklyCost(props.benefits ?? {});
  const nextSettlement = safeDay % 7 === 0 ? safeDay : safeDay + (7 - (safeDay % 7));
  const maxPrice = Math.max(...priceHistory, c.sharePrice, 1);
  const canList = (stage: "otc" | "listed"): boolean => {
    const rule = LISTING[stage];
    return props.level >= rule.level && props.branches >= rule.branches
      && props.satisfaction >= rule.satisfaction && props.money >= rule.fee;
  };
  const req = (ok: boolean, label: string) => (
    <li className={`flex items-center gap-2 text-sm font-bold ${ok ? "text-[#166534]" : "text-slate-500"}`}>
      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-black text-white ${ok ? "bg-[#22c55e]" : "bg-slate-300"}`}>{ok ? "✓" : "·"}</span>
      {label}
    </li>
  );
  return (
    <div className="flex flex-col gap-2.5">
      <section aria-label="公司上市上櫃狀態" className="rounded-3xl bg-[#17171c] p-4 text-white">
        <h3 className="flex items-center gap-1.5 font-black">
          <Building2 size={18} />G-Dragon FURNITURE 股份有限公司
          <span className="ml-auto rounded-full bg-[#f5c542] px-2.5 py-1 text-xs font-black text-[#17171c]">
            {c.stage === "listed" ? "已上市" : c.stage === "otc" ? "已上櫃" : "未上市"}
          </span>
        </h3>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-white/12 p-3">
            <div className="text-lg font-black text-[#f5c542]">{fmt(c.sharePrice)}</div>
            <div className="text-[11px] text-white/75">股價（A$）</div>
          </div>
          <div className="rounded-2xl bg-white/12 p-3">
            <div className="whitespace-nowrap text-lg font-black">{marketCap >= 100000 ? `A$${(marketCap / 10000).toLocaleString(undefined, { maximumFractionDigits: 0 })}萬` : fmt(marketCap)}</div>
            <div className="text-[11px] text-white/75">市值</div>
          </div>
          <div className="rounded-2xl bg-white/12 p-3">
            <div className="text-lg font-black">{c.sharesOutstanding.toLocaleString()}</div>
            <div className="text-[11px] text-white/75">流通股數</div>
          </div>
        </div>
        <p className="mt-2.5 text-xs font-bold text-white/70">詳細說明點選下方項目再展開，不一次全部攤開。</p>
      </section>

      <DetailItem title="上市上櫃說明" sub={c.stage === "private" ? "募資擴大經營・先上櫃再上市" : `累計募資 ${fmt(c.totalRaised)}・點開看股價走勢`}>
        <p className="text-sm leading-relaxed text-slate-600">
          {c.stage === "private"
            ? "上市上櫃能募資擴大經營：開分店成本降低、品牌曝光帶動客流，員工也能持有股份分享成長。先上櫃、再上市，逐步擴大規模。"
            : `第 ${c.ipoDay} 天${c.stage === "listed" ? "上市" : "上櫃"}，累計募資 ${fmt(c.totalRaised)}。${c.stage === "listed" ? "開分店成本 -20%、客流 +15%。" : "開分店成本 -10%、客流 +8%。"}股價隨營收、滿意度與每週結算獲利波動，重大事件也會影響股價。`}
        </p>
        {priceHistory.length > 1 && (
          <div className="mt-3" aria-label="股價走勢">
            <div className="flex h-16 items-end gap-1">
              {priceHistory.slice(-14).map((p, i) => (
                <span key={i} className="flex-1 rounded-t bg-[#f5c542]"
                  style={{ height: `${Math.max(12, (p / maxPrice) * 100)}%` }}
                  title={`股價 ${fmt(p)}`} />
              ))}
            </div>
            <div className="mt-1 flex justify-between text-[10px] font-bold text-slate-500">
              <span>股價走勢</span><span>最新 {fmt(c.sharePrice)}</span>
            </div>
          </div>
        )}
      </DetailItem>

      {c.stage === "private" && (
        <DetailItem title="申請上櫃（擴大經營第一步）" sub="點開看條件與申請">
          <ul className="flex flex-col gap-1.5">
            {req(props.level >= LISTING.otc.level, `店鋪等級 Lv.${LISTING.otc.level}（目前 Lv.${props.level}）`)}
            {req(props.branches >= LISTING.otc.branches, `分店 ${LISTING.otc.branches} 間（目前 ${props.branches} 間）`)}
            {req(props.satisfaction >= LISTING.otc.satisfaction, `顧客滿意度 ${LISTING.otc.satisfaction}%（目前 ${Math.round(props.satisfaction)}%）`)}
            {req(props.money >= LISTING.otc.fee, `承銷費用 ${fmt(LISTING.otc.fee)}（目前資金 ${fmt(props.money)}）`)}
          </ul>
          <button type="button"
            disabled={!canList("otc")}
            aria-label="申請公司上櫃，募資擴大經營"
            onClick={() => props.onIpo("otc")}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-1.5 rounded-2xl bg-[#0a7a5c] py-3.5 font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
            <TrendingUp size={18} />申請上櫃・預計募資約 {fmt(LISTING.otc.raise)}
          </button>
        </DetailItem>
      )}
      {c.stage === "otc" && (
        <DetailItem title="申請上市（擴大經營第二步）" sub="點開看條件與申請">
          <ul className="flex flex-col gap-1.5">
            {req(props.level >= LISTING.listed.level, `店鋪等級 Lv.${LISTING.listed.level}（目前 Lv.${props.level}）`)}
            {req(props.branches >= LISTING.listed.branches, `分店 ${LISTING.listed.branches} 間（目前 ${props.branches} 間）`)}
            {req(props.satisfaction >= LISTING.listed.satisfaction, `顧客滿意度 ${LISTING.listed.satisfaction}%（目前 ${Math.round(props.satisfaction)}%）`)}
            {req(props.money >= LISTING.listed.fee, `上市費用 ${fmt(LISTING.listed.fee)}（目前資金 ${fmt(props.money)}）`)}
          </ul>
          <button type="button"
            disabled={!canList("listed")}
            aria-label="申請公司上市，募資擴大經營"
            onClick={() => props.onIpo("listed")}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-1.5 rounded-2xl bg-[#7c3aed] py-3.5 font-black text-white disabled:bg-slate-300 disabled:text-slate-500">
            <TrendingUp size={18} />申請上市・預計募資約 {fmt(LISTING.listed.raise)}
          </button>
        </DetailItem>
      )}
      {c.stage !== "private" && (
        <DetailItem title="資本操作・員工持股" sub={`員工持股 ${props.employeeShares.toLocaleString()} 股・市值約 ${fmt(employeeValue)}`}>
          <p className="text-sm leading-relaxed text-slate-600">
            員工共持有 <b>{props.employeeShares.toLocaleString()} 股</b>，市值約 <b>{fmt(employeeValue)}</b>；
            員工持股池剩餘 {c.employeeSharePool.toLocaleString()} 股。在「員工集中管理」可授予優秀員工股份與獎金。
          </p>
          <div className="mt-2.5 grid grid-cols-3 gap-1.5">
            <button type="button" aria-label="增發股份募資擴大經營" onClick={props.onIssueShares}
              className="min-h-11 rounded-2xl bg-[#17171c] px-2 py-2.5 text-[13px] font-black text-white">增發股份募資</button>
            <button type="button" aria-label="回購股份提振股價" onClick={props.onBuyback}
              disabled={props.money < c.sharePrice * 1000}
              className="min-h-11 rounded-2xl bg-slate-100 px-2 py-2.5 text-[13px] font-black text-slate-700 disabled:opacity-50">回購股份</button>
            <button type="button" aria-label="發放員工獎金池" onClick={props.onBonusPool}
              disabled={props.money < 20000}
              className="min-h-11 rounded-2xl bg-[#b45309] px-2 py-2.5 text-[13px] font-black text-white disabled:opacity-50">員工獎金池</button>
          </div>
        </DetailItem>
      )}

      <PrPanel pr={props.pr} money={props.money} day={safeDay} company={c}
        prSkill={props.prSkill} onRelease={props.onReleaseNews} onHandle={props.onHandleNegative} />

      <DetailItem title="每週結算（營利・人事・運營成本）"
        sub={`營運累積第 ${safeDay} 天・下次結算第 ${nextSettlement} 天・本週待結算營利 ${fmt(props.weekly.pendingProfit)}`}>
        <p className="text-sm leading-relaxed text-slate-700">
          營利（分店營收、工廠產值、總部八部門產值、客製設計）、人事成本（全公司薪資、企業福利）
          與總部運營成本（辦公室／IT／茶水＋部門固定成本）
          <b>每週結算一次營業額</b>，在第 7、14、21…天打烊時統一入帳／扣款，幣值澳幣 A$。
          店內銷售也累計待結算，結算日才統一入帳。<b>營運天數累積增加、不會每週歸零</b>：
          目前營運累積第 {safeDay} 天（第 {Math.floor((safeDay - 1) / 7) + 1} 週・本週第 {((safeDay - 1) % 7) + 1} 天），
          已完成 {props.weekly.settledWeeks ?? Math.floor((props.weekly.lastSettledDay ?? 0) / 7)} 次每週結算。
        </p>
        <dl className="mt-2.5 flex flex-col gap-1.5 text-sm">
          {[
            ["本週店內營收（待結算）", fmt(props.weekly.weekRevenue)],
            ["本週待結算營利", fmt(props.weekly.pendingProfit)],
            ["本週待結算人事成本（薪資）", `-${fmt(props.weekly.pendingPayroll)}`],
            ["本週待結算總部運營成本", `-${fmt(props.weekly.pendingOps ?? 0)}`],
            ["企業福利週成本", `-${fmt(weeklyBenefit)}`],
            ["營運累積天數", `第 ${safeDay} 天（第 ${Math.floor((safeDay - 1) / 7) + 1} 週・本週第 ${((safeDay - 1) % 7) + 1} 天，天數不歸零）`],
            ["歷次結算累計營利", fmt(props.weekly.totalSettledProfit ?? 0)],
            ["預計下次結算", `營運第 ${nextSettlement} 天打烊`],
            ...(props.weekly.lastSettledDay > 0
              ? [["上次結算", `第 ${props.weekly.lastSettledDay} 天・營利 ${fmt(props.weekly.lastProfit)}・人事 -${fmt(props.weekly.lastPayroll)}・運營 -${fmt(props.weekly.lastOps ?? 0)}`] as [string, string]]
              : []),
          ].map(([label, value]) => (
            <div key={label} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200">
              <dt className="font-bold text-slate-600">{label}</dt>
              <dd className="font-black text-[#17171c]">{value}</dd>
            </div>
          ))}
        </dl>
      </DetailItem>
    </div>
  );
}
