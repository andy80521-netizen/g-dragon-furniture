import { expect, test } from "bun:test";
import type { Shift, Staff } from "./data";
import { canGrantLeave, endLeaveIfDue, offKind, offSummary, setPost, startLeave, suspendToday, trimPlan } from "./staffLeave";

const who = (id: number, shift: Shift, more: Partial<Staff> = {}): Staff => ({
  id, name: `S${id}`, role: "sales", zone: "sofa", shift, branchId: "taichung", energy: 80, mood: 70, skill: 70, wage: 400, performance: 70, ...more,
} as Staff);

test("批准休假：假期內不回來，期滿回原班別", () => {
  const s = who(1, "evening"); startLeave(s, 12);
  expect(offKind(s, 10)).toBe("leave"); expect(endLeaveIfDue(s, 12)).toBe(false);
  expect(endLeaveIfDue(s, 13)).toBe(true); expect(s.shift).toBe("evening"); expect(s.leaveReturnShift).toBeUndefined();
});
test("備用的人休完仍是備用，不會變成早班領薪", () => {
  const s = who(1, "off"); startLeave(s, 10);
  expect(endLeaveIfDue(s, 11)).toBe(false); expect(s.shift).toBe("off"); expect(offKind(s, 11)).toBe("spare");
});
test("停職隔天回原班別；連續停職不會忘記原班別", () => {
  const s = who(1, "morning"); suspendToday(s, 5); suspendToday(s, 5);
  expect(offKind(s, 5)).toBe("suspended"); expect(endLeaveIfDue(s, 6)).toBe(true); expect(s.shift).toBe("morning");
});
test("休假中手動排班後，以後改成備用不會又自動回班", () => {
  const s = who(1, "morning"); startLeave(s, 10); setPost(s, "evening", 9); setPost(s, "off", 9);
  expect(endLeaveIfDue(s, 20)).toBe(false); expect(s.shift).toBe("off");
});
test("休假中調職，班別跟著換制度", () => {
  const a = who(1, "office", { branchId: "taipei-hq" }); startLeave(a, 5); a.branchId = "taichung"; endLeaveIfDue(a, 6); expect(a.shift).toBe("morning");
  const b = who(2, "evening"); startLeave(b, 5); b.branchId = "taipei-hq"; endLeaveIfDue(b, 6); expect(b.shift).toBe("office");
});
test("待休滿 3 天不再增加，原本更多的不刪", () => {
  expect(canGrantLeave(who(1, "off", { leavePendingDays: 2 }))).toBe(true);
  expect(canGrantLeave(who(1, "off", { leavePendingDays: 3 }))).toBe(false); expect(canGrantLeave(who(1, "off", { leavePendingDays: 9 }))).toBe(false);
});
test("精簡只動備用，保留預備、目標人數與每個職位", () => {
  const roster = [...Array(8)].map((_, i) => who(i, i % 2 ? "morning" : "evening"))
    .concat([...Array(40)].map((_, i) => who(100 + i, "off", { performance: 50 + i })));
  const chef = who(900, "off", { role: "chef", performance: 1 }); const onLeave = who(901, "morning", { performance: 0 }); startLeave(onLeave, 10);
  roster.push(chef, onLeave);
  const p = trimPlan(roster, 19, 10);
  expect(p.remove).not.toContain(chef); expect(p.remove).not.toContain(onLeave);
  expect(p.remove.every((s) => offKind(s, 10) === "spare")).toBe(true); expect(roster.length - p.remove.length).toBe(19);
  expect(p.severance).toBe(p.remove.length * 2800); expect(p.remove[0]!.performance).toBe(50);
  expect(trimPlan(roster, 19, 10, 6000).remove.length).toBe(2); expect(trimPlan(roster, 100, 10).remove.length).toBe(0);
  expect(offSummary(roster, 10)).toBe("休假 1 人・備用 41 人");
});
test("值班的人殘留舊班別時，休完回到目前班別", () => {
  const s = who(1, "morning", { leaveReturnShift: "evening" }); startLeave(s, 5); endLeaveIfDue(s, 6); expect(s.shift).toBe("morning");
});
