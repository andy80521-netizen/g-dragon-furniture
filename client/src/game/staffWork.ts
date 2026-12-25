// 每個職位在店裡實際做什麼：去哪裡、面向哪裡、做哪個動作、做多久。
// 銷售、收銀、客服與餐廳服務員做完工作，客人才能往下走（見 scene.ts），所以這裡的時間會影響收入；存檔不看這裡。
import type { ActId } from "./staffMotion";

export interface Point { x: number; z: number }
/** help＝需要銷售員介紹、browse＝自己逛、queue＝排隊結帳、desk＝在客服櫃台等；ref 用來確認是不是同一位客人 */
export interface Guest extends Point { ref: object; kind: "help" | "browse" | "queue" | "desk"; waited: number }
export interface WorkStep {
  act: ActId; seconds: number;
  at?: Point; look?: Point;      // 站哪裡、看哪裡；省略＝留在原地接著做
  carry?: ActId;                 // 走過去的路上手裡拿什麼
  guest?: Guest;                 // 服務這位客人：站到他旁邊、面向他
}
export interface WorkContext {
  rank: number;                  // 同職位在場的第幾位（0 起算），用來分工，不擠在一起
  turn: number;                  // 這個人做到第幾輪
  here: Point; random: () => number;
  guests: Guest[];               // 沒有其他店員在服務的客人
  displays: { look: Point; at: Point }[]; // 沒有客人在用的展示品
  lane: (i: number) => { at: Point; look: Point; open: boolean; waiting: boolean };
  counterWaiting: boolean;       // 有客人在餐廳櫃台等點餐
  diners: Point[];               // 正在用餐的客人
  hqDepartment: number;
}
const p = (x: number, z: number): Point => ({ x, z });
const near = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const pick = <T,>(list: readonly T[], n: number): T => list[((n % list.length) + list.length) % list.length]!;
const first = (steps: WorkStep[], at: Point, look: Point, carry?: ActId): WorkStep[] => steps.map((s, i) => (i ? s : { ...s, at, look, ...(carry ? { carry } : {}) }));
const act = (id: ActId, seconds: number): WorkStep => ({ act: id, seconds });

/** 各職位會做的工作動作（每個部門至少五種），給畫面說明與測試用 */
export const ROLE_ACTS: Record<string, readonly ActId[]> = {
  manager: ["tablet", "briefing", "bow", "talk", "arrange", "phone", "count"],
  sales: ["bow", "present", "talk", "catalog", "measure", "guide", "arrange", "tablet"],
  warehouse: ["scanCode", "shelfHigh", "boxHold", "shelfLow", "count", "tapeBox"],
  cashier: ["checkoutScan", "bagging", "payment", "handover", "countCash", "wipeTable"],
  assembly: ["manual", "alignPanel", "screwLow", "hammerLow", "shakeTest", "tapeBox"],
  service: ["phone", "type", "inspect", "talk", "listen", "stamp", "handover", "wave", "guide"],
  cleaning: ["sweep", "mop", "wipeTable", "wipeGlass", "scrubFloor", "binBag", "sackCarry", "waterPlant", "pickup"],
  security: ["guard", "salute", "radio", "flashlight", "monitor", "point"],
  chef: ["chop", "stirFry", "soup", "taste", "plating", "wipeTable"],
  server: ["takeOrder", "trayHold", "serveMeal", "pourWater", "clearTable", "wipeTable"],
  driver: ["sign", "boxHold", "strap", "shutter", "count", "handover", "scanCode"],
  designer: ["draw", "model", "swatch", "measure", "tablet", "briefing"],
  developer: ["caliper", "drill", "sand", "inspect", "type", "stopwatch"],
  production: ["saw", "measure", "buttons", "boxHold", "count", "sand"],
  manufacturing: ["screwTable", "hammerTable", "alignPanel", "drill", "tapeBox", "boxHold"],
  tester: ["loadTest", "shakeTest", "stopwatch", "inspect", "caliper", "stamp"],
  hq0: ["whiteboard", "caliper", "model", "type", "briefing", "inspect"],       // 研發
  hq1: ["briefing", "phone", "tablet", "sign", "talk", "whiteboard"],            // 事業
  hq2: ["monitor", "type", "phone", "tablet", "whiteboard", "count"],            // 營運
  hq3: ["calculate", "stamp", "type", "countCash", "manual", "sign"],            // 會計
  hq4: ["draw", "swatch", "model", "tablet", "whiteboard", "measure"],           // 設計
  hq5: ["phone", "type", "talk", "listen", "tablet", "stamp"],                   // 客服
  hq6: ["phone", "catalog", "handover", "talk", "sign", "type"],                 // 業務
  hq7: ["camera", "briefing", "type", "phone", "tablet", "talk"],                // 公關
  rest: ["sit", "coffee", "sitPhone", "stretch", "talk"],
};

const BENCH: Record<string, number> = { designer: -50, developer: -35, production: -20, manufacturing: -5, tester: 10 };
/** 總部八部門的工作位置：[桌邊, 看向哪裡, 第二個位置, 看向哪裡] */
const HQ_POSTS: [Point, Point, Point, Point][] = [
  [p(-142.5, 33.4), p(-142.5, 31), p(-138.8, 35.4), p(-138.8, 33.6)],
  [p(-120.5, 33.4), p(-120.5, 31), p(-124.3, 35.2), p(-124.3, 33.6)],
  [p(-140.6, 41.5), p(-143, 41.5), p(-140.6, 37.6), p(-142.5, 37.6)],
  [p(-111.6, 41.5), p(-109, 41.5), p(-111.6, 46.6), p(-109.6, 45.4)],
  [p(-131.5, 33.4), p(-131.5, 31), p(-127.8, 35.4), p(-127.8, 33.6)],
  [p(-142.5, 51.5), p(-142.5, 49), p(-146.3, 53), p(-146.3, 51.7)],
  [p(-109.5, 51.5), p(-109.5, 49), p(-113, 53), p(-113, 51.7)],
  [p(-134.4, 38.2), p(-134.4, 41), p(-137.4, 43.9), p(-137.4, 42.5)],
];
const ASSEMBLY_BAYS = [p(46.5, 47), p(40.5, 46.5), p(46.5, 54.5), p(27.5, 48)];
const STOCK: [Point, Point][] = [[p(-22.5, 33.9), p(-22.5, 31.5)], [p(-34.4, 33.9), p(-34.4, 31.5)], [p(-10.5, 33.9), p(-10.5, 31.5)], [p(37.5, 59), p(37.5, 61)], [p(32, 59), p(32, 61)]];
const KITCHEN: [Point, ActId[]][] = [[p(-25, 62.9), ["stirFry", "taste"]], [p(-37, 62.9), ["chop"]], [p(-17.7, 62.9), ["soup", "taste"]], [p(-13.3, 62.9), ["plating", "wipeTable"]]];
const TABLES = [p(-38.3, 50.2), p(-32.6, 50.2), p(-27, 50.2), p(-21.6, 50.2), p(-16.6, 50.2), p(-11.2, 50.2)];
interface Stop { acts: ActId[]; at: Point; look: Point; carry?: ActId }
const stop = (acts: ActId[], x: number, z: number, lx: number, lz: number, carry?: ActId): Stop => ({ acts, at: p(x, z), look: p(lx, lz), ...(carry ? { carry } : {}) });
const CLEANING: Stop[][] = [
  // 餐廳與入口
  [stop(["wipeTable", "sweep"], -37.4, 51.3, -38.3, 50.2), stop(["mop", "sweep"], -43.5, 54, -43.5, 57), stop(["wipeTable", "mop"], -15.7, 51.3, -16.6, 50.2), stop(["binBag"], -10.6, 57, -10.6, 55), stop(["binBag", "sweep"], -46, 58, -46, 60, "sackCarry"), stop(["sweep", "mop"], -47.5, 40, -47.5, 37)],
  // 結帳、廁所與植物區
  [stop(["scrubFloor", "mop"], 14, 58.6, 14, 60), stop(["mop", "sweep"], 3, 50, 6, 50), stop(["wipeGlass"], 19.5, 60.2, 19.5, 62), stop(["binBag"], 28, 54, 28, 56), stop(["binBag", "sweep"], 48.5, 63, 48.5, 65, "sackCarry"), stop(["sweep", "mop"], 60, 63, 63, 63)],
  // 展示區
  [stop(["waterPlant", "sweep"], 73.5, 7.4, 73.5, 9), stop(["mop", "sweep"], 50, 9, 50, 12), stop(["wipeGlass", "scrubFloor"], 33, -16.9, 33, -19), stop(["sweep", "mop"], 20, -24.6, 17, -24.6), stop(["mop", "sweep"], -5, -24.6, -8, -24.6), stop(["sweep", "scrubFloor"], 26, 2, 26, 5)],
];
const PATROL: Point[][] = [
  [p(-55.8, 53), p(-72, 53), p(-51, 40)],
  [p(48.7, 41.5), p(57.5, 44), p(68, 28)],
  [p(-49, 0), p(-46, 18.5), p(-49, -22)],
  [p(22, 43), p(3, 45), p(24, 24.6)],
];

/** 招呼並介紹商品；做完整串，客人才會決定買不買 */
function serve(g: Guest, acts: ActId[], turn: number): WorkStep[] {
  return [{ act: "bow", seconds: 1.2, guest: g }, { act: pick(acts, turn), seconds: 2.2, guest: g }, { act: pick(acts, turn + 1), seconds: 2, guest: g }];
}
const closest = (c: WorkContext, kinds: Guest["kind"][], reach: number) =>
  c.guests.filter((g) => kinds.includes(g.kind) && near(g, c.here) < reach).sort((a, b) => near(a, c.here) - near(b, c.here))[0];
/** 下一位要接待的客人：近的優先，等越久越往前排 */
const nextHelp = (c: WorkContext) => c.guests.filter((g) => g.kind === "help")
  .sort((a, b) => near(a, c.here) / 2.9 - a.waited * 0.5 - (near(b, c.here) / 2.9 - b.waited * 0.5))[0];
const nearestDisplay = (c: WorkContext, skip: number) => c.displays.slice().sort((a, b) => near(a.at, c.here) - near(b.at, c.here))[Math.min(skip, c.displays.length - 1)];

/** 接下來要做的一串工作 */
export function planWork(role: string, c: WorkContext): WorkStep[] {
  const { rank, turn } = c, acts = ROLE_ACTS[role] ?? ROLE_ACTS.manager!;
  if (role.startsWith("hq")) {
    const post = HQ_POSTS[c.hqDepartment % HQ_POSTS.length]!, second = turn % 3 === 2, at = second ? post[2] : post[0], look = second ? post[3] : post[1];
    return first([act(pick(acts, turn * 2), 6), act(pick(acts, turn * 2 + 1), 5)], at, look);
  }
  if (BENCH[role] !== undefined) {
    const x = BENCH[role]! + (rank % 2 ? 2.6 : -1.4);
    // 搬到輸送帶、或在空地組裝，其他時候在工作台
    if (role === "production" && turn % 3 === 2) return [{ act: "buttons", seconds: 6, at: p(x, -254.3), look: p(x, -252), carry: "boxHold" }, act("count", 5)];
    if (role === "manufacturing" && turn % 3 === 1) return first([act("alignPanel", 6), act("tapeBox", 6)], p(x, -257.8), p(x, -260));
    if (role === "manufacturing" && turn % 3 === 2) return first([act("shelfLow", 4)], p(x, -254.3), p(x, -252), "boxHold");
    if (role === "tester" && turn % 2 === 0) return first([act(turn % 4 ? "shakeTest" : "loadTest", 6), act("stopwatch", 5)], p(x, -257.8), p(x, -260));
    const bench = acts.filter((a) => !["boxHold", "alignPanel", "loadTest", "shakeTest", "buttons"].includes(a));
    return first([act(pick(bench, turn * 2), 7), act(pick(bench, turn * 2 + 1), 6)], p(x, -261.2), p(x, -264));
  }
  switch (role) {
    case "sales": {
      // 先找附近的客人；沒有客人就整理離自己最近的展示品
      const g = nextHelp(c);
      if (g) return serve(g, ["present", "talk", "catalog", "measure", "guide", "tablet"], turn * 2 + rank);
      const crowd = c.guests[(turn + rank) % Math.max(1, c.guests.length)]; // 附近沒客人：往有客人的展示區移動，邊整理邊等
      const d = nearestDisplay(crowd ? { ...c, here: crowd } : c, turn % 2);
      return d ? first([act(pick(["arrange", "measure", "tablet"] as const, turn), 7), act(pick(["catalog", "arrange", "tablet"] as const, turn), 6)], d.at, d.look) : [act("tablet", 5)];
    }
    case "cashier": {
      const lane = c.lane(rank);
      if (!lane.open) return first([act("bagging", 6), act("countCash", 5)], p(lane.at.x + 0.9, lane.at.z), lane.look);
      if (lane.waiting) return first([act("checkoutScan", 3.4), act("bagging", 2), act("payment", 2.4), act("handover", 2.2)], lane.at, lane.look);
      return first([act(pick(["countCash", "wipeTable", "tablet"] as const, turn), 3.5)], lane.at, lane.look);
    }
    case "warehouse": {
      const rack = p(22.5 + ((rank * 4) % 12) - 4, 31.4), [at, look] = pick(STOCK, turn + rank * 2);
      if (turn % 3 === 2) return first([act("tapeBox", 6), act("count", 5)], rack, p(rack.x, 28.6));
      return [...first([act("scanCode", 5), act("shelfHigh", 7.2)], rack, p(rack.x, 28.6)), ...first([act(turn % 2 ? "shelfLow" : "shelfHigh", 11), act("count", 6)], at, look, "boxHold")];
    }
    case "assembly": {
      const bay = ASSEMBLY_BAYS[rank % ASSEMBLY_BAYS.length]!, look = p(bay.x, bay.z - 2);
      return first([act("manual", 5), act("alignPanel", 7), act("screwLow", 8), act("hammerLow", 6), act("shakeTest", 4.5), act("tapeBox", 5)], bay, look);
    }
    case "service": {
      const waiting = closest(c, ["desk"], 999), g = closest(c, ["queue"], 40), desk = rank % 2 === 1;
      const seat = p(79.5 + (Math.floor(rank / 2) % 2 ? 0.9 : -0.9), 51.75);
      if (waiting) return [{ act: "listen", seconds: 3, at: seat, guest: waiting }, { act: pick(["type", "stamp", "inspect"] as const, turn), seconds: 3, guest: waiting }, { act: "handover", seconds: 2, guest: waiting }];
      if (desk && g && turn % 3 === 2) return [{ act: "bow", seconds: 2.2, guest: g }, { act: "listen", seconds: 4, guest: g }, { act: "talk", seconds: 4, guest: g }];
      const side = Math.floor(rank / 2) * 1.8 - 0.9;
      return desk ? first([act(pick(["phone", "inspect", "type", "stamp"] as const, turn), 6), act(pick(["type", "stamp", "handover", "listen"] as const, turn), 4.5)], p(79.5 + side, 51.75), p(79.5 + side, 54))
        : first([act(pick(["wave", "bow", "guide", "talk"] as const, turn), 4), act(pick(["guide", "type", "phone", "tablet"] as const, turn), 5.5)], p(-67.5 + side, 41.6), p(-67.5 + side, 45));
    }
    case "cleaning": {
      // 每人固定負責一區，同一區裡一站一站做，不會整間店跑
      const area = CLEANING[rank % CLEANING.length]!, stop = area[turn % area.length]!;
      return first(stop.acts.map((a) => act(a, 7)), stop.at, stop.look, stop.carry);
    }
    case "security": {
      const g = closest(c, ["browse"], 12);
      if (g && turn % 2) return [{ act: "salute", seconds: 3.2, guest: g }, { act: "point", seconds: 4, guest: g }];
      const area = PATROL[rank % PATROL.length]!, spot = area[turn % area.length]!, out = p(spot.x + (turn % 2 ? 4 : -4), spot.z + 3);
      if (rank === 0 && turn % 3 === 1) return first([act("monitor", 9), act("radio", 5)], p(-55.8, 49.1), p(-55.8, 47));
      return first([act("guard", 8), act(pick(["radio", "flashlight", "point"] as const, turn), 6), act("guard", 6)], spot, out);
    }
    case "chef": {
      const [at, does] = pick(KITCHEN, turn + rank);
      return first(does.map((a, i) => act(a, i ? 3.6 : 8)), at, p(at.x, at.z + 2));
    }
    case "server": {
      const clearing = turn % 3 === 2, diner = c.diners.length && !clearing ? pick(c.diners, turn + rank) : null, table = diner ? p(diner.x, diner.z - 1.7) : pick(TABLES, turn + rank * 2), at = p(table.x + 1.15, table.z + 0.9);
      const order = first([act("takeOrder", 9)], p(-19.5 + rank * 1.7, 61.3), p(-19.5 + rank * 1.7, 58));
      if (c.counterWaiting && turn % 2) return [...order, act("takeOrder", 5)];
      if (!clearing) return [...order, ...first([act("serveMeal", 6), act("pourWater", 6), act("bow", 2.4)], at, table, "trayHold")];
      return [...first([act("clearTable", 7), act("wipeTable", 7)], at, table), ...order];
    }
    case "driver": {
      const stops: WorkStep[][] = [
        first([act("sign", 5), act("scanCode", 4)], p(79.5, 59.8), p(79.5, 62)),
        first([act("shelfHigh", 7), act("strap", 5), act("shutter", 4)], p(126, 57), p(126, 54), "boxHold"),
        first([act("count", 5)], p(123.5, 57), p(123.5, 54)),
        first([act("handover", 6.4), act("sign", 4)], p(105, 80.7), p(105, 78), "boxHold"),
      ];
      return pick(stops, turn + rank);
    }
    default: {   // 店長
      const g = closest(c, ["browse"], 24);
      if (g && turn % 2) return [{ act: "bow", seconds: 1.8, guest: g }, { act: "talk", seconds: 5, guest: g }];
      const d = nearestDisplay(c, turn % 3);
      if (d) return first([act(pick(["tablet", "count", "briefing"] as const, turn), 7), act("arrange", 6), act(pick(["phone", "tablet", "phone"] as const, turn), 6)], d.at, d.look);
      return [act("tablet", 6), act("phone", 6)];
    }
  }
}
/** 休息室：坐著、喝咖啡、滑手機、伸展、聊天 */
export function planRest(index: number, turn: number): WorkStep[] {
  const seats = [p(59, -34.1), p(60, -34.1), p(61, -34.1)], stand = [p(57, -31), p(63.2, -30.5), p(56, -36.5), p(64, -36), p(60, -26), p(57.6, -40.6), p(66, -32)];
  if (index < seats.length) return first([act(turn % 2 ? "sitPhone" : "sit", 14)], seats[index]!, p(seats[index]!.x, -28));
  const spot = pick(stand, index - seats.length), row = Math.floor((index - seats.length) / stand.length), at = p(spot.x + row * 1.6, spot.z - row * 1.2), id = pick(["coffee", "talk", "stretch"] as const, turn + index);
  return first([act(id, 9)], at, id === "stretch" ? p(at.x, at.z + 4) : p(60, -33));
}
