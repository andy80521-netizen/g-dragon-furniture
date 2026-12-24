// 員工休假、停職與備用人力規則（純計算）。只使用現有的員工欄位，不新增存檔欄位。
//
// shift === "off" 有三種情況，畫面必須分開：
//   休假中＝已核准的帶薪休假；停職＝當天停職不支薪；備用＝沒有排班、不支薪。
// leaveReturnShift 記錄休假或停職結束後要回到哪裡；"off" 代表回到備用。
import type { Shift, Staff } from "./data";

/** 獎勵休假每人最多累積的待休天數（已經超過的不刪，只是不再增加） */
export const LEAVE_PENDING_MAX = 3;
export const canGrantLeave = (s: Staff): boolean => (s.leavePendingDays ?? 0) < LEAVE_PENDING_MAX;

export type OffKind = "leave" | "suspended" | "spare";
export function offKind(s: Staff, day: number): OffKind | null {
  if (s.shift !== "off") return null;
  if (s.lastDisciplineDay === day && s.leaveReturnShift) return "suspended";
  if ((s.restUntilDay ?? 0) >= day) return "leave";
  return "spare";
}
/** 今天是否已經上過班：班別開始滿 30 分鐘就算 */
export function hasWorkedToday(shift: Shift, clockMinutes: number): boolean {
  const start = shift === "evening" ? 15 : shift === "serviceLate" ? 12 : shift === "off" ? 99 : 9;
  return clockMinutes >= start * 60 + 30;
}
/** 員工編號重新載入後會改變，當天紀錄用分店加姓名 */
export const workedKey = (s: Staff): string => `${s.branchId}:${s.name}`;
/** 遲到或早退，當天薪資扣掉的比例 */
export const LATE_DEDUCT = 0.25;
/** 減薪下限：當地行情的七成 */
export const wageFloor = (regionalWage: number): number => Math.round((regionalWage * 0.7) / 5) * 5;
export const OFF_LABEL: Record<OffKind, string> = { leave: "休假中", suspended: "停職", spare: "備用" };
/** 例如「休假 2 人・停職 1 人・備用 12 人」；0 人的項目不顯示，全部為 0 時顯示備用 0 人 */
export function offSummary(list: Staff[], day: number): string {
  const n = { leave: 0, suspended: 0, spare: 0 };
  for (const s of list) { const k = offKind(s, day); if (k) n[k] += 1; }
  return [n.leave ? `休假 ${n.leave} 人` : "", n.suspended ? `停職 ${n.suspended} 人` : "", `備用 ${n.spare} 人`]
    .filter(Boolean).join("・");
}

/** 離開崗位（休假或停職），並記住結束後要回到哪裡 */
function leavePost(s: Staff): void {
  // 還在上班時一律記目前班別，不沿用以前殘留的舊值
  if (s.shift !== "off" || !s.leaveReturnShift) s.leaveReturnShift = s.shift;
  s.shift = "off";
}
/** 開始帶薪休假，到 untilDay（含） */
export function startLeave(s: Staff, untilDay: number): void {
  leavePost(s);
  s.restUntilDay = Math.max(s.restUntilDay ?? 0, untilDay);
}
/** 停職一天：當天不支薪，隔天回到原本的班別或備用 */
export function suspendToday(s: Staff, day: number): void {
  leavePost(s);
  s.lastDisciplineDay = day;
}
/** 換日時：休假或停職結束就回原位。回傳是否真的回到崗位（回備用不算） */
export function endLeaveIfDue(s: Staff, day: number): boolean {
  const back = s.leaveReturnShift;
  if (!back || (s.restUntilDay ?? 0) >= day) return false;
  s.leaveReturnShift = undefined;
  if (s.shift !== "off" || back === "off") return false;
  const hq = s.branchId === "taipei-hq";
  const hqShift = back === "office" || back === "serviceLate";
  s.shift = hq === hqShift ? back : hq ? "office" : "morning"; // 休假期間調職，班別跟著換制度
  return true;
}
/** 手動排班或重新編排：取代原本的安排，休假結束後不會再自動改班 */
export function setPost(s: Staff, shift: Shift, day: number): void {
  if (shift === "off") {
    // 休假中的人改成備用：假照休，結束後留在備用
    s.leaveReturnShift = offKind(s, day) && offKind(s, day) !== "spare" ? "off" : undefined;
  } else {
    s.leaveReturnShift = undefined;
    if ((s.restUntilDay ?? 0) >= day) s.restUntilDay = undefined;
    if (s.leaveScheduledDay === day) s.leaveScheduledDay = undefined;
  }
  s.shift = shift;
}

const quality = (s: Staff): number => (s.performance ?? 70) * 1000 + (s.skill ?? 70);
export interface TrimPlan { spare: number; remove: Staff[]; severance: number }
/** 精簡備用人力：只動備用的人，保留輪休預備、目標人數與每個職位至少一人；績效低的先離開 */
export function trimPlan(roster: Staff[], target: number, day: number, budget = Infinity): TrimPlan {
  const spare = roster.filter((s) => offKind(s, day) === "spare");
  const count = (shift: Shift) => roster.filter((s) => s.shift === shift).length;
  const reserve = Math.max(3, Math.round(Math.max(count("morning"), count("evening")) * 0.35));
  const limit = Math.min(spare.length - reserve, roster.length - Math.max(target, 0));
  const roleLeft = new Map<string, number>();
  for (const s of roster) roleLeft.set(s.role, (roleLeft.get(s.role) ?? 0) + 1);
  const remove: Staff[] = [];
  let severance = 0;
  for (const s of [...spare].sort((a, b) => quality(a) - quality(b))) {
    if (remove.length >= limit) break;
    if ((roleLeft.get(s.role) ?? 0) <= 1) continue;
    const pay = (s.wage ?? 450) * 7;
    if (severance + pay > budget) break;
    severance += pay;
    remove.push(s);
    roleLeft.set(s.role, roleLeft.get(s.role)! - 1);
  }
  return { spare: spare.length, remove, severance };
}
