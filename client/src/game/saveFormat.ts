// 存檔寫出時的瘦身：只省略「載入時本來就會補回同樣預設值」的欄位，並把
// 體力、心情等小數取到兩位。欄位名稱與意義不變，舊版程式也能讀回。
import type { Staff } from "./data";

/** 伺服器上限 400 萬字；超過這裡就先壓縮次要紀錄 */
export const SAVE_SOFT_LIMIT = 3_900_000;
export const SAVE_HARD_LIMIT = 4_000_000;
/** 載入與伺服器都只接受 6,000 名員工，快到時提醒 */
export const STAFF_WARN_COUNT = 5400;

// 這些欄位缺少時，載入都會補 0
const ZERO_DEFAULT = [
  "trainingLv", "bonusTotal", "shares", "trips", "lastRaiseDay", "warnings", "lastDisciplineDay",
  "lastAttendanceDay", "restUntilDay", "leaveScheduledDay", "leavePendingDays", "halfDayEnergyLoss", "workedSinceBreak",
] as const satisfies readonly (keyof Staff)[];
const round2 = (v: number): number => Math.round(v * 100) / 100;

export function slimStaff(s: Staff): Staff {
  const out: Staff = { ...s, energy: round2(s.energy), mood: round2(s.mood) };
  if (out.halfDayEnergyLoss) out.halfDayEnergyLoss = round2(out.halfDayEnergyLoss);
  if (!out.halfDayEnergyLoss) delete out.halfDayKey; // 沒有損失體力時，下次值班會重新記
  if (out.leaveBalance === 2) delete out.leaveBalance; // 載入預設 2
  for (const key of ZERO_DEFAULT) if (!out[key]) delete out[key];
  return out;
}
