import { expect, test } from "bun:test";
import type { Staff } from "./data";
import { slimStaff } from "./saveFormat";

test("瘦身只省略預設值，其他欄位原樣保留", () => {
  const s = { id: 3, name: "A", role: "sales", zone: "sofa", shift: "off", branchId: "tokyo", energy: 81.23456, mood: 70, skill: 88, wage: 512,
    warnings: 0, shares: 50, leaveBalance: 2, leavePendingDays: 0, leaveReturnShift: "off", halfDayKey: "9:am", halfDayEnergyLoss: 0,
    lateCount: 0, performance: 0 } as unknown as Staff;
  const out = slimStaff(s);
  expect(out.energy).toBe(81.23); expect(out.shares).toBe(50); expect(out.leaveReturnShift).toBe("off");
  expect(out.lateCount).toBe(0); expect(out.performance).toBe(0); // 這兩項的預設不是 0，必須保留
  expect("warnings" in out).toBe(false); expect("leaveBalance" in out).toBe(false); expect("halfDayKey" in out).toBe(false);
  expect(s.warnings).toBe(0); // 不改動遊戲中的資料
});
