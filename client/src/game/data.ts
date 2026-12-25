// G-Dragon FURNITURE — game data (mini / 試玩版, all systems scaled down)

export type ZoneId =
  | "entrance" | "living" | "bedroom" | "kitchen" | "kids" | "office"
  | "bathroom" | "market" | "warehouse" | "checkout" | "staff" | "lighting"
  | "origin" | "factory" | "hq";

export interface Zone {
  id: ZoneId;
  name: string;
  en: string;
  x1: number; x2: number; z1: number; z2: number;
  color: string;
  desc: string;
}

// Store floor enlarged another 2x (MAP_SCALE 1.5 -> 3.0): main store
// x -90..90, z -66..66, plus a north annex wing (z -114..-66) housing the
// brand-origin exhibition hall (west) and the factory (east). Furniture
// keeps its real size; only spacing/display count grows.
export const MAP_SCALE = 3.0;
export const ZONES: Zone[] = [
  { id: "origin", name: "台北創始店・展示館獨立棟", en: "TAIPEI SHOWROOM", x1: -90, x2: 0, z1: -120, z2: -66, color: "#fde68a", desc: "只在台北創始店旁獨立一棟：品牌起源、定期製造展示、投稿設計客製化" },
  { id: "factory", name: "獨立製造廠・全新廠區地圖", en: "G-DRAGON FACTORY CAMPUS", x1: -72, x2: 72, z1: -277, z2: -193, color: "#e0e7ff", desc: "全新獨立廠區地圖：生產大樓五部門、成品倉庫、物流車隊與貨櫃區，點選前往巡視體驗" },
  { id: "bedroom", name: "臥室與寢具區", en: "BEDROOM", x1: -90, x2: -45, z1: -66, z2: -21, color: "#dbe7f5", desc: "床、床墊、棉被、枕頭、衣櫃" },
  { id: "kitchen", name: "廚房與餐廳區", en: "KITCHEN & DINING", x1: -45, x2: 0, z1: -66, z2: -21, color: "#fdeeda", desc: "廚櫃、餐桌椅、廚具餐具" },
  { id: "kids", name: "兒童房區", en: "KIDS", x1: 0, x2: 45, z1: -66, z2: -21, color: "#ffe3ec", desc: "兒童床、書桌、玩具收納" },
  { id: "staff", name: "員工休息室", en: "STAFF LOUNGE", x1: 45, x2: 90, z1: -66, z2: -21, color: "#e2e8f0", desc: "每間分店都有員工休息室：休息沙發、置物櫃、茶水間、按摩椅（客人止步）" },
  { id: "living", name: "客廳展示間", en: "LIVING ROOM", x1: -90, x2: -45, z1: -21, z2: 21, color: "#e6f4ea", desc: "沙發、扶手椅、茶几、電視櫃" },
  { id: "office", name: "辦公與收納區", en: "OFFICE & STORAGE", x1: -45, x2: 0, z1: -21, z2: 21, color: "#e8e6fb", desc: "書桌、辦公椅、書架、收納盒" },
  { id: "bathroom", name: "浴室區", en: "BATHROOM", x1: 0, x2: 45, z1: -21, z2: 21, color: "#dff6f6", desc: "浴缸、洗手台、鏡櫃、毛巾" },
  { id: "lighting", name: "燈具・紡織・植物區", en: "LIGHTING & TEXTILES", x1: 45, x2: 90, z1: -21, z2: 21, color: "#fff6d6", desc: "立燈、桌燈、地毯、窗簾、盆栽" },
  { id: "entrance", name: "入口迎賓區", en: "ENTRANCE", x1: -90, x2: -45, z1: 21, z2: 66, color: "#dbeafe", desc: "迎賓台、購物推車、宣傳牆、目錄與量尺" },
  { id: "market", name: "生活小物市集・餐廳・廁所", en: "MARKETPLACE & RESTAURANT", x1: -45, x2: 0, z1: 21, z2: 66, color: "#ffedd5", desc: "擴大餐廳、雙廁所、餐具、收納小物、蠟燭" },
  { id: "warehouse", name: "自助倉庫提貨區", en: "SELF-SERVE WAREHOUSE", x1: 0, x2: 45, z1: 21, z2: 66, color: "#e7e5e4", desc: "高層貨架、平板包裝家具提貨" },
  { id: "checkout", name: "收銀與客服區", en: "CHECKOUT & SERVICE", x1: 45, x2: 90, z1: 21, z2: 66, color: "#dcfce7", desc: "六條收銀線、自助結帳、客服退換貨、組裝服務" },
  { id: "hq", name: "總部辦公大樓", en: "HEADQUARTERS", x1: -148, x2: -104, z1: 27, z2: 57, color: "#ffe4ef", desc: "台北創始店旁獨棟總部：混搭制辦公室全部門全區域可走動，研發・設計 Google 扁平小隊、其餘六部門 Apple 功能型，每部門 6 人固定班 9-18、客服輪班 9-21＋G-Dragon 老闆專屬辦公室" },
];

export function zoneAt(x: number, z: number): Zone {
  return ZONES.find((zn) => x >= zn.x1 && x < zn.x2 && z >= zn.z1 && z < zn.z2) ?? ZONES[10]!;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  zone: ZoneId;
  price: number;
  cost: number;
  popularity: number; // 1-5
  stock: number;
}

export const INITIAL_PRODUCTS: Product[] = [
  { id: "sofa3", name: "DRAGON 三人布沙發", category: "沙發", zone: "living", price: 12900, cost: 7200, popularity: 5, stock: 8 },
  { id: "armchair", name: "雲朵扶手椅", category: "沙發", zone: "living", price: 4990, cost: 2700, popularity: 4, stock: 12 },
  { id: "coffee", name: "橡木茶几", category: "客廳桌几", zone: "living", price: 2490, cost: 1300, popularity: 3, stock: 15 },
  { id: "bedframe", name: "北歐雙人床架", category: "床與床墊", zone: "bedroom", price: 8990, cost: 5000, popularity: 5, stock: 7 },
  { id: "mattress", name: "獨立筒床墊", category: "床與床墊", zone: "bedroom", price: 11900, cost: 6600, popularity: 5, stock: 6 },
  { id: "duvet", name: "羽絨棉被", category: "寢具", zone: "bedroom", price: 1990, cost: 950, popularity: 4, stock: 30 },
  { id: "pillow", name: "記憶枕", category: "寢具", zone: "bedroom", price: 790, cost: 340, popularity: 4, stock: 40 },
  { id: "wardrobe", name: "三門衣櫃", category: "衣櫃收納", zone: "bedroom", price: 10900, cost: 6100, popularity: 4, stock: 5 },
  { id: "dining", name: "四人餐桌椅組", category: "餐桌椅", zone: "kitchen", price: 7990, cost: 4400, popularity: 4, stock: 8 },
  { id: "kitchenCab", name: "系統廚櫃組", category: "廚櫃", zone: "kitchen", price: 18900, cost: 11200, popularity: 3, stock: 4 },
  { id: "cookware", name: "不沾鍋具組", category: "廚具餐具", zone: "kitchen", price: 1490, cost: 720, popularity: 4, stock: 25 },
  { id: "kidsbed", name: "兒童延伸床", category: "兒童傢俱", zone: "kids", price: 5990, cost: 3300, popularity: 4, stock: 9 },
  { id: "kidsdesk", name: "兒童書桌椅", category: "兒童傢俱", zone: "kids", price: 2990, cost: 1600, popularity: 3, stock: 14 },
  { id: "plush", name: "小龍玩偶", category: "兒童玩具", zone: "kids", price: 399, cost: 150, popularity: 5, stock: 50 },
  { id: "desk", name: "升降書桌", category: "書桌", zone: "office", price: 6490, cost: 3600, popularity: 4, stock: 10 },
  { id: "officechair", name: "人體工學辦公椅", category: "辦公椅", zone: "office", price: 3990, cost: 2100, popularity: 5, stock: 12 },
  { id: "shelf", name: "方格書架", category: "收納", zone: "office", price: 2290, cost: 1200, popularity: 4, stock: 16 },
  { id: "storagebox", name: "收納盒三入", category: "收納", zone: "office", price: 349, cost: 140, popularity: 4, stock: 60 },
  { id: "bathcab", name: "浴室鏡櫃", category: "浴室", zone: "bathroom", price: 3490, cost: 1900, popularity: 3, stock: 10 },
  { id: "towel", name: "埃及棉毛巾組", category: "浴室紡織", zone: "bathroom", price: 499, cost: 210, popularity: 4, stock: 45 },
  { id: "floorlamp", name: "弧形立燈", category: "燈具", zone: "lighting", price: 2790, cost: 1400, popularity: 4, stock: 14 },
  { id: "rug", name: "手工感地毯", category: "地毯窗簾", zone: "lighting", price: 1890, cost: 900, popularity: 3, stock: 18 },
  { id: "plant", name: "龜背芋盆栽", category: "植物裝飾", zone: "lighting", price: 599, cost: 260, popularity: 4, stock: 28 },
  { id: "candle", name: "香氛蠟燭", category: "生活小物", zone: "market", price: 249, cost: 90, popularity: 5, stock: 70 },
  { id: "vase", name: "玻璃花瓶", category: "裝飾品", zone: "market", price: 449, cost: 190, popularity: 3, stock: 32 },
  { id: "flatpack", name: "平板包裝邊桌", category: "組裝傢俱", zone: "warehouse", price: 990, cost: 480, popularity: 4, stock: 35 },
  { id: "cornersofa", name: "L 型轉角沙發", category: "沙發", zone: "living", price: 18900, cost: 10600, popularity: 5, stock: 6 },
  { id: "rocking", name: "北歐搖椅", category: "沙發", zone: "living", price: 5990, cost: 3200, popularity: 4, stock: 9 },
  { id: "tvbench", name: "橡木電視櫃", category: "客廳桌几", zone: "living", price: 4490, cost: 2400, popularity: 4, stock: 11 },
  { id: "sidetable", name: "圓形邊桌", category: "客廳桌几", zone: "living", price: 1290, cost: 620, popularity: 3, stock: 20 },
  { id: "singlebed", name: "單人床架", category: "床與床墊", zone: "bedroom", price: 5490, cost: 3000, popularity: 4, stock: 10 },
  { id: "vanity", name: "梳妝台組", category: "衣櫃收納", zone: "bedroom", price: 6990, cost: 3800, popularity: 4, stock: 8 },
  { id: "shoecab", name: "玄關鞋櫃", category: "衣櫃收納", zone: "bedroom", price: 3290, cost: 1750, popularity: 3, stock: 13 },
  { id: "diningchair", name: "實木餐椅（單張）", category: "餐桌椅", zone: "kitchen", price: 1490, cost: 760, popularity: 4, stock: 30 },
  { id: "barchair", name: "吧台高腳椅", category: "餐桌椅", zone: "kitchen", price: 1990, cost: 1020, popularity: 3, stock: 16 },
  { id: "dinnerset", name: "北歐餐具十六件組", category: "廚具餐具", zone: "kitchen", price: 1290, cost: 610, popularity: 4, stock: 34 },
  { id: "glassset", name: "玻璃杯六入組", category: "廚具餐具", zone: "market", price: 399, cost: 170, popularity: 4, stock: 55 },
  { id: "babybed", name: "嬰兒床", category: "兒童傢俱", zone: "kids", price: 7490, cost: 4100, popularity: 4, stock: 7 },
  { id: "toycab", name: "玩具收納櫃", category: "兒童傢俱", zone: "kids", price: 2790, cost: 1450, popularity: 5, stock: 15 },
  { id: "gamingchair", name: "電競椅", category: "辦公椅", zone: "office", price: 5490, cost: 3000, popularity: 5, stock: 10 },
  { id: "bookcase", name: "高書櫃", category: "收納", zone: "office", price: 3990, cost: 2150, popularity: 4, stock: 12 },
  { id: "shower", name: "恆溫花灑組", category: "浴室", zone: "bathroom", price: 4590, cost: 2500, popularity: 3, stock: 9 },
  { id: "tablelamp", name: "桌燈", category: "燈具", zone: "lighting", price: 990, cost: 470, popularity: 4, stock: 26 },
  { id: "curtain", name: "遮光窗簾組", category: "地毯窗簾", zone: "lighting", price: 1190, cost: 560, popularity: 4, stock: 24 },
  { id: "cushion", name: "抱枕（雙入）", category: "地毯窗簾", zone: "market", price: 549, cost: 240, popularity: 5, stock: 48 },
  { id: "basket", name: "編織收納籃", category: "生活小物", zone: "market", price: 349, cost: 150, popularity: 4, stock: 42 },
  { id: "clearanceChair", name: "清倉展示椅（5 折）", category: "清倉打折", zone: "warehouse", price: 1490, cost: 700, popularity: 5, stock: 18 },
  { id: "clearanceShelf", name: "清倉展示書架（6 折）", category: "清倉打折", zone: "warehouse", price: 1790, cost: 820, popularity: 4, stock: 12 },
  { id: "designerSofa", name: "設計師聯名高價沙發", category: "設計師設計款", zone: "office", price: 38900, cost: 21500, popularity: 4, stock: 3 },
  { id: "designerLamp", name: "設計師手工高價立燈", category: "設計師設計款", zone: "lighting", price: 8990, cost: 4600, popularity: 4, stock: 6 },
  { id: "customWardrobe", name: "客製化投稿設計衣櫃", category: "客製化服務", zone: "bedroom", price: 25900, cost: 14200, popularity: 4, stock: 2 },
];

export type RoleId =
  | "boss" | "manager" | "sales" | "warehouse" | "cashier" | "assembly" | "service" | "cleaning"
  | "security" | "chef" | "server" | "driver"
  | "designer" | "developer" | "production" | "manufacturing" | "tester";
export const ROLES: { id: RoleId; name: string; desc: string; color: string }[] = [
  { id: "boss", name: "G-Dragon 老闆本人", desc: "開始遊戲的原角色就是老闆：總部有專屬辦公室，巡視八部門與全公司、簽核新品與重大決策", color: "#17171c" },
  { id: "manager", name: "店長", desc: "巡視賣場、面試應徵者、處理突發狀況", color: "#17171c" },
  { id: "sales", name: "銷售員", desc: "接待客人、介紹體驗商品", color: "#ec6fa5" },
  { id: "warehouse", name: "倉庫員", desc: "找貨、補貨、提貨", color: "#57534e" },
  { id: "cashier", name: "收銀員", desc: "結帳、包裝", color: "#d14d8b" },
  { id: "assembly", name: "組裝員", desc: "組裝平板包裝傢俱", color: "#17171c" },
  { id: "service", name: "客服人員", desc: "退換貨、解答問題", color: "#2a9d8f" },
  { id: "cleaning", name: "打掃人員", desc: "清潔賣場、清理垃圾、維護整潔", color: "#7fc8a9" },
  { id: "security", name: "警衛", desc: "巡邏賣場、管理協調安全、攔截扒手小偷", color: "#17171c" },
  { id: "chef", name: "廚師", desc: "在餐廳廚房烹調肉丸、鮭魚等餐點", color: "#f7a8c4" },
  { id: "server", name: "餐廳服務員", desc: "餐廳排隊櫃檯點餐、送餐與收拾桌面", color: "#d14d8b" },
  { id: "driver", name: "貨車司機", desc: "送貨暫存倉庫裝車、送貨到府、貨到付款收款簽收", color: "#17171c" },
  { id: "designer", name: "獨立製造廠・設計部", desc: "在工廠設計部畫家具設計圖、做模型", color: "#ec6fa5" },
  { id: "developer", name: "工廠・開發部", desc: "在工廠開發部打樣、改良結構與材料", color: "#2a9d8f" },
  { id: "production", name: "工廠・生產部", desc: "在工廠生產部裁切木料、備料排產", color: "#d97706" },
  { id: "manufacturing", name: "工廠・製造部", desc: "在工廠製造部組裝、鎖固與包裝平板家具", color: "#17171c" },
  { id: "tester", name: "工廠・測試部", desc: "在工廠測試部做承重、耐用與安全測試", color: "#d14d8b" },
];
export const ROLE_ZONE: Record<RoleId, ZoneId> = {
  boss: "hq", manager: "entrance", sales: "living", warehouse: "warehouse", cashier: "checkout",
  assembly: "checkout", service: "entrance", cleaning: "market",
  security: "entrance", chef: "market", server: "market", driver: "checkout",
  designer: "factory", developer: "factory", production: "factory",
  manufacturing: "factory", tester: "factory",
};

// morning/evening/off = 分店與工廠早晚班；office = 總部固定班 9-18（無晚班）；
// serviceLate = 總部客服部晚段輪班 12-21（客服部 3 人 9-18＋3 人 12-21，
// 交疊覆蓋 9-21，其餘總部部門一律 9-18 下班）。
export type Shift = "morning" | "evening" | "off" | "office" | "serviceLate";
export function shiftOnDuty(shift: Shift, hour: number): boolean {
  switch (shift) {
    case "morning": return hour >= 9 && hour < 15;
    case "evening": return hour >= 15 && hour < 21;
    case "office": return hour >= 9 && hour < 18;
    case "serviceLate": return hour >= 12 && hour < 21;
    case "off": return false;
  }
}
// ---- 員工體力與輪流休息制度 ----
// 營業日切成上半天（9:00-15:00）與下半天（15:00-21:00）兩個半天
// 窗口：每位員工在單一半天內累計損失的體力硬上限 40 點，扣到上限
// 就不再扣（訓練升級只會讓消耗更慢，不會突破上限）。消耗速率每
// 遊戲分鐘 0.075 點（每小時 4.5 點），連續值班滿 150 分鐘或體力
// 降到 58 以下就排入輪休佇列；各地全部分店都設員工休息室（不只台北），
// 工廠／總部另有自己的休息室；休息室每個工作地點（分店／工廠／
// 總部各一間）同時最多 10 人使用，且輪休時每個崗位至少留 1 人
// 值守——崗位只有 1 人時必須先安排同地點同事代班留守才能去休息，
// 代班者同一時間最多代 1 個崗位、代班期間不能自己去休息。
export const HALF_DAY_ENERGY_LOSS_CAP = 40;
export const ENERGY_DRAIN_PER_MINUTE = 0.075;
export const REST_ROOM_CAPACITY = 10;
export const REST_RECOVERY_PER_MINUTE = 0.75;
export const REST_TARGET_ENERGY = 88;
export const REST_MIN_MINUTES = 25;
export const REST_MAX_MINUTES = 45;
export const BREAK_DUE_WORKED_MINUTES = 150;
export const BREAK_DUE_ENERGY = 58;
export const BREAK_URGENT_ENERGY = 45;
export const halfDayKeyOf = (day: number, clockMinute: number): string =>
  `${day}:${clockMinute < 15 * 60 ? "am" : "pm"}`;
export const halfDayLabelOf = (clockMinute: number): string =>
  clockMinute < 15 * 60 ? "上半天（9:00-15:00）" : "下半天（15:00-21:00）";
// 崗位識別：分店與工廠以職位為崗位，總部以部門為崗位。輪休排程用
// 它保證每個崗位至少 1 人留守（本人或代班同事）。
export const staffPostKey = (st: Staff): string =>
  st.branchId === "taipei-hq" ? `taipei-hq:${st.dept ?? st.role}` : `${st.branchId}:${st.role}`;
export interface Staff {
  id: number;
  branchId: string; // branch id, "taipei-factory" (independent factory) or "taipei-hq" (headquarters tower)
  dept?: string; // HQ department name （研發部/事業部/…) for taipei-hq staff
  name: string; // English name for every staff member
  role: RoleId;
  zone: ZoneId;
  shift: Shift;
  energy: number; // 0-100
  mood: number; // 0-100
  skill?: number; // 0-100, from the manager interview
  wage?: number; // daily wage (paid in the weekly settlement)
  trait?: string;
  background?: string; // 背景經歷 carried over from the interview résumé
  // ---- HR management (training / rewards / benefits) ----
  rank?: number; // 1 基層 … 5 主管
  trainingLv?: number;
  performance?: number; // 0-100, refreshed from skill/mood/energy
  bonusTotal?: number; // cumulative bonuses paid (A$)
  shares?: number; // employee shares held
  leaveBalance?: number; // reward leave days banked
  trips?: number; // company trips taken
  lastRaiseDay?: number;
  warnings?: number; // 懲戒警告次數（口頭／書面／停職）
  lastDisciplineDay?: number;
  // ---- 考勤控管（人事成本嚴格控管） ----
  attendanceScore?: number; // 考勤分數 0-100（<80 低考勤、<65 嚴重）
  lateCount?: number; // 累計遲到次數
  absentCount?: number; // 累計缺勤次數（缺勤當日不支薪）
  earlyLeaveCount?: number; // 累計早退次數
  lastAttendanceDay?: number; // 最近一次考勤結算日
  restUntilDay?: number; // 獎勵／批准休假到這一天（含）；集中補員不把休假中的人調回崗位
  leaveScheduledDay?: number; // 下一次獎勵休假的輪排日期（輪流排休，不是全部馬上休）
  leavePendingDays?: number; // 已核准待輪排的獎勵休假天數（含已排定日期那天）
  leaveReturnShift?: Shift; // 休假結束後自動回到這個班別
  // ---- 體力消耗與輪流休息（半天上限 40 點） ----
  halfDayKey?: string; // 目前累計體力損失所屬半天："<day>:am" | "<day>:pm"
  halfDayEnergyLoss?: number; // 本半天已損失體力（0-40，硬上限）
  workedSinceBreak?: number; // 連續值班分鐘數（滿 150 排入輪休，休息後歸零）
}

// ---- 考勤控管：分數、門檻與舊存檔種子 ----
// 每週結算定期分析低考勤員工；人事頁可多選一鍵解除職務並開除，
// 嚴格控管不必要的人事支出（缺勤不支薪、開除付一週資遣費後
// 每週省下該員週薪）。舊存檔沒有考勤欄位時，以姓名／績效／警告
// 決定性推算起始分數與遲到缺勤次數，同一員工每次載入都一致。
export const ATTENDANCE_LOW = 80; // 低於此分數列入考勤控管名單
export const ATTENDANCE_SEVERE = 65; // 低於此分數為嚴重低考勤
const attendanceHash = (text: string): number => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
};
export function attendanceBaseline(s: {
  id: number; name: string; performance?: number; mood?: number; warnings?: number;
}): number {
  const roll = attendanceHash(`${s.id}:${s.name}`) % 100;
  // 偏態分布：多數人考勤正常，約一成多低考勤、少數嚴重低考勤
  const variance = roll < 4 ? -30 + roll * 2
    : roll < 16 ? -22 + (roll - 4)
    : -10 + ((roll - 16) % 21);
  const perf = typeof s.performance === "number" && Number.isFinite(s.performance) ? s.performance : 75;
  const mood = typeof s.mood === "number" && Number.isFinite(s.mood) ? s.mood : 75;
  const warnings = typeof s.warnings === "number" && Number.isFinite(s.warnings) ? s.warnings : 0;
  const score = 91 + variance + (perf - 78) * 0.18 + (mood - 78) * 0.08 - warnings * 4;
  return Math.max(35, Math.min(99, Math.round(score)));
}
export function staffAttendance(s: Staff): number {
  return typeof s.attendanceScore === "number" && Number.isFinite(s.attendanceScore)
    ? Math.max(0, Math.min(100, Math.round(s.attendanceScore)))
    : attendanceBaseline(s);
}
export function attendanceSeedCounts(score: number, id: number): {
  lateCount: number; absentCount: number; earlyLeaveCount: number;
} {
  const gap = Math.max(0, 92 - score);
  return {
    lateCount: Math.round(gap / 4) + (id % 3),
    absentCount: Math.round(gap / 11),
    earlyLeaveCount: Math.round(gap / 7),
  };
}
export const attendanceLabel = (score: number): string =>
  score < ATTENDANCE_SEVERE ? "嚴重低考勤" : score < ATTENDANCE_LOW ? "低考勤" : score >= 92 ? "考勤優良" : "考勤正常";
// 建議解除職務名單：嚴重低考勤，或低考勤且已警告 2 次以上。
export const attendanceFireSuggested = (s: Staff): boolean => {
  const score = staffAttendance(s);
  return score < ATTENDANCE_SEVERE || (score < ATTENDANCE_LOW - 8 && (s.warnings ?? 0) >= 2);
};
// ---- 無職務帶薪休假監控（隨時監控佔資源員工，可點選開除）----
// 帶薪休假＝已核准獎勵／批准休假期間（restUntilDay／排定休假日），
// 休假當日照支日薪，所以是真實人事成本；停職當日不算帶薪。
// 監控名單另外包含待排帶薪休假、累積休假過多，以及無職務輪休
// 又考勤不達標的人——都在佔編制資源，人事頁可點選逐人或多選開除。
export const isPaidLeaveDay = (s: Staff, day: number): boolean =>
  s.shift === "off" && s.lastDisciplineDay !== day
  && ((s.restUntilDay ?? 0) >= day || s.leaveScheduledDay === day);
// 當日實際人事成本：值班與帶薪休假支薪；一般輪休、停職不支薪。
export const staffDailyWageCost = (s: Staff, day: number): number =>
  s.shift !== "off" || isPaidLeaveDay(s, day) ? (s.wage ?? 450) : 0;
// 休假員工點選顯示休假原因：帶薪休假／留職停薪（停職不支薪）／
// 待排帶薪休假／未分配排班（一般輪休不支薪但佔編制）。
export interface StaffLeaveReason {
  kind: "paid" | "unpaid-suspend" | "pending" | "unassigned";
  label: string;
  detail: string;
}
export function staffLeaveReason(s: Staff, day: number): StaffLeaveReason | null {
  if (s.shift !== "off") return null;
  if ((s.restUntilDay ?? 0) >= day && s.lastDisciplineDay !== day)
    return { kind: "paid", label: "帶薪休假中",
      detail: `已核准休假至第 ${s.restUntilDay} 天，休假期間照支日薪 ${s.wage ?? 450} 澳幣，結束後${!s.leaveReturnShift || s.leaveReturnShift === "off" ? "回到備用（未排班）" : "自動回原班別"}。` };
  if (s.leaveScheduledDay === day && s.lastDisciplineDay !== day)
    return { kind: "paid", label: "今日帶薪休假",
      detail: `今日排定獎勵休假，照支日薪 ${s.wage ?? 450} 澳幣。` };
  if (s.lastDisciplineDay === day && s.leaveReturnShift)
    return { kind: "unpaid-suspend", label: "留職停薪（停職反省）",
      detail: `今天停職，不支薪（停職前已上班則照付），${(s.restUntilDay ?? 0) > day ? "之後接著休假，結束後" : "明天"}自動${s.leaveReturnShift === "off" ? "回到備用" : "回原班別"}。` };
  if ((s.leavePendingDays ?? 0) > 0)
    return { kind: "pending", label: "待排帶薪休假",
      detail: `已核准待排休假 ${s.leavePendingDays} 天，輪到時照支日薪；目前是備用、不支薪。` };
  return { kind: "unassigned", label: "備用（未排班）",
    detail: "目前沒有排早班或晚班，不支薪。可以直接排班，或在集中管理精簡備用人力。" };
}
export function paidLeaveMonitorReason(s: Staff, day: number): string | null {
  if (s.shift !== "off") return null;
  if ((s.restUntilDay ?? 0) >= day && s.lastDisciplineDay !== day)
    return `帶薪休假中（至第 ${s.restUntilDay} 天・照支日薪）`;
  if (s.leaveScheduledDay === day && s.lastDisciplineDay !== day)
    return "今日帶薪休假（照支日薪）";
  if ((s.leavePendingDays ?? 0) > 0)
    return `待排帶薪休假 ${s.leavePendingDays} 天佔編制`;
  if ((s.leaveBalance ?? 0) >= 4)
    return `累積休假 ${s.leaveBalance} 天未用佔資源`;
  if (staffAttendance(s) < ATTENDANCE_LOW)
    return `備用・考勤不達標 ${staffAttendance(s)} 分`;
  return null;
}

export type BenefitId = "travel" | "transfer" | "training" | "shares" | "bonus" | "promotion";
export interface StaffRequest {
  id: string;
  staffId: number;
  staffName: string;
  type: "salary" | "leave" | "transfer" | "promotion" | "training";
  amount: number; // raise A$/day, leave days, or 0
  branchId?: string;
  reason: string;
  day: number;
  status: "pending" | "approved" | "rejected";
}
export interface CompanyState {
  stage: "private" | "otc" | "listed"; // 未上市 / 上櫃 / 上市
  sharePrice: number; // A$
  sharesOutstanding: number;
  employeeSharePool: number;
  ipoDay: number;
  priceHistory: number[];
  totalRaised: number;
}
// ---- 總部公關新聞部：正面消息吸引投資人、負面消息危機處理 ----
// 聲譽（reputation）影響客流與股價；投資人熱度（investorInterest）
// 決定正面消息發布後投資人認購新股的金額，也提高上櫃／上市募資。
// 負面消息出現後有 3 天處理期限，逾期未處理會再扣聲譽、滿意度
// 與股價；處理方式在總部企業管理／公司上市上櫃的公關新聞部操作。
export type PrTopicId = "revenue" | "expansion" | "design" | "service" | "endorsement" | "listing";
export interface PrTopic { id: PrTopicId; name: string; desc: string; cost: number }
export const PR_TOPICS: PrTopic[] = [
  { id: "revenue", name: "營收成長消息", desc: "公布營收與獲利成長，吸引投資人認購", cost: 6000 },
  { id: "expansion", name: "全球展店消息", desc: "公布分店網絡擴張與全球布局進度", cost: 8000 },
  { id: "design", name: "新品設計消息", desc: "發布 GD 系列新品與設計師聯名消息", cost: 5000 },
  { id: "service", name: "顧客滿意消息", desc: "公布滿意度與服務品質成果", cost: 4500 },
  { id: "endorsement", name: "明星代言消息", desc: "發布當地明星代言合作消息", cost: 7000 },
  { id: "listing", name: "上市前景消息", desc: "向投資人說明上市上櫃與成長前景", cost: 9000 },
];
export const PR_POSITIVE_COOLDOWN_DAYS = 3; // 正面消息每 3 天最多發布一次，避免洗版
export type PrResponseId = "clarify" | "apologize" | "press" | "ignore";
export interface PrResponse {
  id: PrResponseId; name: string; desc: string;
  costPerSeverity: number; // 每級嚴重度成本 A$
  baseChance: number; // 基礎成功率（再加公關部能力加成）
}
export const PR_RESPONSES: PrResponse[] = [
  { id: "clarify", name: "即時澄清說明", desc: "發布澄清稿說明事實，成本低但成功率看公關能力", costPerSeverity: 2500, baseChance: 0.62 },
  { id: "apologize", name: "公開道歉＋補償", desc: "公開道歉並補償受影響客人，成功率高", costPerSeverity: 6000, baseChance: 0.88 },
  { id: "press", name: "記者會＋改善計畫", desc: "召開記者會公布改善計畫，聲譽與投資人信心恢復最多", costPerSeverity: 11000, baseChance: 0.96 },
  { id: "ignore", name: "冷處理不回應", desc: "不花錢，但多半會讓負面消息擴大", costPerSeverity: 0, baseChance: 0.25 },
];
export interface NegativeNews {
  id: string; title: string; detail: string;
  severity: number; // 1 輕微 / 2 中等 / 3 嚴重
  day: number; deadlineDay: number; source: string;
}
export interface PrNewsLog {
  day: number;
  kind: "positive" | "negative" | "handled" | "expired" | "investor";
  title: string; detail: string;
}
export interface PrState {
  reputation: number; // 0-100 公司聲譽
  investorInterest: number; // 0-100 投資人熱度
  investors: number; // 累計被吸引認購的投資人數（估計）
  investorFundsRaised: number; // 正面消息吸引投資人認購累計募資 A$
  positiveReleases: number;
  lastPositiveDay: number;
  lastTopic: string;
  positiveUntilDay: number; // 正面消息效應持續到這一天（含）
  pendingNegative: NegativeNews[];
  newsLog: PrNewsLog[]; // 最近消息紀錄（新到舊）
  nextNegativeDay: number; // 下一次隨機負面消息排程
  crisisHandled: number;
  crisisMissed: number;
}
export const defaultPrState = (day = 1): PrState => ({
  reputation: 60, investorInterest: 30, investors: 0, investorFundsRaised: 0,
  positiveReleases: 0, lastPositiveDay: 0, lastTopic: "", positiveUntilDay: 0,
  pendingNegative: [], newsLog: [], nextNegativeDay: day + 4,
  crisisHandled: 0, crisisMissed: 0,
});
export interface WeeklyLedger {
  weekStartDay: number;
  pendingProfit: number; // branch gross + factory + HQ output + custom, settled weekly
  pendingPayroll: number; // all staff wages （人事成本）, settled weekly
  pendingOps: number; // HQ operating cost （總部運營成本）, settled weekly
  weekRevenue: number; // in-store sales already received, for the report
  lastSettledDay: number;
  lastProfit: number;
  lastPayroll: number;
  lastOps: number;
  // Cumulative totals across every weekly settlement. Operating days
  // (GameState.day) keep accumulating forever — a weekly settlement
  // only clears the pending amounts, it never resets the day count.
  settledWeeks?: number;
  totalSettledRevenue?: number;
  totalSettledProfit?: number;
  totalSettledPayroll?: number;
  totalSettledOps?: number;
}

// 每間分店開幕初始編制 26 人（早班 11／晚班 11／休假 4，含貨車司機
// 早晚班各 1 人）。分店員工人數無限制：之後由總部營運部數據規劃師
// 依當地盈利分析該店需求員工——盈利低精簡值班縮減人事成本，盈利高
// 可擴編超過舊上限 36 人；建議寫入每週人事報告，玩家可一鍵重新編排
// 全部分店人事管理。每新開一間分店先配置初始 26 人。
// 台北創始店旁空地有獨棟總部辦公大樓與獨立製造廠（五部門 10 人），
// 都不計入分店賣場編制，只在台北。
// 總部混搭制（Google 扁平＋Apple 功能型）：8 部門 × 6 人 = 48 人，
// 固定上班 9-18、無晚班；只有客服部輪班覆蓋 9-21（3 人 9-18＋
// 3 人 12-21 交疊）。研發／設計走 Google 扁平小隊（OKR、20% 創新
// 時間、開放協作區）；事業／營運／會計／客服／業務走 Apple 功能型
// （專家直屬老闆、RACI 分工、保密與品質門檻、分區專注辦公）。
export const STAFF_PER_BRANCH = 26; // 開幕初始編制；分店員工人數無限制
// 存檔安全上限（防損壞存檔灌爆）：遠高於規劃師在 50 間分店的建議總量，
// 不是遊戲內的人數上限——分店招募與編制調整都不受此限制。
export const STAFF_SAVE_SAFETY_LIMIT = 6000;
export const FACTORY_STAFF_COUNT = 10;
export const HQ_STAFF_PER_DEPT = 6;
export type HqModel = "google" | "apple";
export interface HqDepartment {
  id: string; name: string; desc: string; color: string; role: RoleId;
  model: HqModel; // google = 扁平小隊制 / apple = 功能型組織
  hours: string; // 上班時間
  structure: string; // 6 人編制結構
  office: string; // 辦公室規劃
  metric: string; // OKR / KPI 管理指標
  actionLabel: string; // 每日企業管理行動名稱
  opsFixedPerDay: number; // 部門固定運營成本 A$/日（設備／系統／場地）
  outputWeight: number; // 每位員工能力換算的每日產值係數
}
export const HQ_DEPARTMENTS: HqDepartment[] = [
  { id: "rd", name: "研發部", desc: "新品研發、材料與結構創新，帶動全公司商品力", color: "#2563eb", role: "developer",
    model: "google", hours: "固定班 9-18", structure: "1 位 Lead（兼做）＋2 個 3 人小隊，扁平無層級",
    office: "北側開放協作區：原型實驗桌、白板牆、專注艙", metric: "OKR：新品上市節奏＋20% 創新時間",
    actionLabel: "OKR 研發衝刺", opsFixedPerDay: 260, outputWeight: 8.5 },
  { id: "business", name: "事業部", desc: "新分店拓展、加盟與事業企劃，規劃全球布局", color: "#7c3aed", role: "manager",
    model: "apple", hours: "固定班 9-18", structure: "1 位主管＋5 位事業專家，直屬老闆",
    office: "北側功能分區：全球布局戰情牆、保密會議角", metric: "KPI：開店里程碑＋投資回收期",
    actionLabel: "事業里程碑審查", opsFixedPerDay: 180, outputWeight: 9 },
  { id: "operations", name: "營運部", desc: "各分店營運督導、物流調度（陸運／空運／貨櫃），數據規劃師全方位分析客流／營收／成本與各店盈利，每日產出營運報告、每週產出人事編制報告", color: "#0f766e", role: "manager",
    model: "apple", hours: "固定班 9-18", structure: "1 位主管＋1 位數據規劃師（數據分析兼人事編制規劃）＋4 位營運專家，RACI 分工",
    office: "西側功能分區：物流調度大螢幕、數據分析牆、督導工位", metric: "KPI：分店覆蓋率＋物流準時率＋客流歸因、每日營運報告與每週人事編制報告",
    actionLabel: "數據規劃與營運稽核", opsFixedPerDay: 220, outputWeight: 8 },
  { id: "accounting", name: "會計部", desc: "財務結算、薪資與稅務，守住每週結算品質", color: "#b45309", role: "service",
    model: "apple", hours: "固定班 9-18", structure: "1 位主管＋5 位財務專家，雙人覆核",
    office: "東側安靜分區：保密檔案櫃、結算專注桌", metric: "KPI：結算準確率＋成本率",
    actionLabel: "財務覆核稽查", opsFixedPerDay: 160, outputWeight: 6.5 },
  { id: "design", name: "設計部", desc: "GD 系列企業識別與商品／店面設計統籌", color: "#db2777", role: "designer",
    model: "google", hours: "固定班 9-18", structure: "1 位 Lead（兼做）＋2 個 3 人小隊，扁平無層級",
    office: "北側開放工作室：色票牆、打樣桌、評圖區", metric: "OKR：設計衝刺＋品牌一致性",
    actionLabel: "設計衝刺評圖", opsFixedPerDay: 200, outputWeight: 8 },
  { id: "service", name: "客服部", desc: "全球客服中心、客訴與售後追蹤", color: "#0891b2", role: "service",
    model: "apple", hours: "輪班 9-21（3 人 9-18＋3 人 12-21）", structure: "1 位主管＋5 位客服專家，交疊輪班",
    office: "西南隔音客服艙：耳機工位、案件追蹤牆", metric: "KPI：回覆時效＋客訴結案率",
    actionLabel: "客服品質抽查", opsFixedPerDay: 240, outputWeight: 7 },
  { id: "sales", name: "業務部", desc: "企業客戶與團購業務、代言與宣傳合作", color: "#d14d8b", role: "sales",
    model: "apple", hours: "固定班 9-18", structure: "1 位主管＋5 位業務專家，目標直達老闆",
    office: "東南功能分區：客戶提案桌、代言海報牆", metric: "KPI：企業訂單＋代言轉換率",
    actionLabel: "業務目標檢視", opsFixedPerDay: 190, outputWeight: 10 },
  { id: "pr", name: "公關新聞部", desc: "發布股票正面消息吸引投資人認購、監測輿情並處理負面消息與危機", color: "#c2410c", role: "sales",
    model: "apple", hours: "固定班 9-18", structure: "1 位主管＋2 位新聞發布專家＋2 位輿情監測專家＋1 位投資人關係專家",
    office: "中央媒體區：新聞發布牆、輿情監測大螢幕、記者會背景牆", metric: "KPI：聲譽分數＋投資人熱度＋負面消息處理時效",
    actionLabel: "輿情監測與媒體關係", opsFixedPerDay: 230, outputWeight: 7.5 },
];
// 總部運營成本：每人每日辦公室／水電／IT 軟體／茶水 A$35，另加各部門
// 固定成本（實驗設備、物流系統、客服電話系統、保密檔案等）。
export const HQ_OPS_COST_PER_PERSON_DAY = 35;
export const hqDeptOpsCostPerDay = (dept: HqDepartment, headcount: number) =>
  dept.opsFixedPerDay + headcount * HQ_OPS_COST_PER_PERSON_DAY;
export const hqDeptPayrollPerDay = (members: Staff[], day = 0) =>
  members.reduce((a, x) => a + (x.shift !== "off" || isPaidLeaveDay(x, day) ? (x.wage ?? 380) : 0), 0);
export const hqDeptOutputPerDay = (dept: HqDepartment, members: Staff[]) =>
  Math.round(members.filter((x) => x.shift !== "off")
    .reduce((a, x) => a + (x.skill ?? 70), 0) * dept.outputWeight);
// 總部排班制度：非客服部門全員固定班 9-18；客服部前 3 人 9-18、
// 後 3 人 12-21 輪班。休假（off）是唯一例外，不排晚班。
export const hqShiftForSlot = (deptId: string, slotIndex: number): Shift =>
  deptId === "service" && slotIndex >= 3 ? "serviceLate" : "office";
export const HQ_STAFF_COUNT = HQ_DEPARTMENTS.length * HQ_STAFF_PER_DEPT;
// 分店員工人數無限制，沒有全公司人數上限；這裡只算開幕初始編制總量
// （每店 26 人＋工廠 10 人＋總部 48 人），供顯示與新存檔參考。
export const staffTotalForBranches = (branchCount: number) =>
  branchCount * STAFF_PER_BRANCH + FACTORY_STAFF_COUNT + HQ_STAFF_COUNT;
// 每間分店賣場的 11 個職位（含店長）：基本編制早班 11／晚班 11 各職位
// 至少 1 人，另休假輪休 4 人。集中員工管理用同一份清單判斷各分店
// 人員缺失（人數低於目標編制，或早／晚班某職位無人值班）。
export const BRANCH_ROLE_IDS: RoleId[] = [
  "manager", "sales", "warehouse", "cashier", "assembly", "service",
  "cleaning", "security", "chef", "server", "driver",
];
export interface CoverageGap { role: RoleId; shift: "morning" | "evening" }
export function branchCoverageGaps(roster: Staff[]): CoverageGap[] {
  const gaps: CoverageGap[] = [];
  for (const shift of ["morning", "evening"] as const) {
    for (const role of BRANCH_ROLE_IDS) {
      if (!roster.some((s) => s.role === role && s.shift === shift)) gaps.push({ role, shift });
    }
  }
  return gaps;
}

// ---- 分店營收一致標準與無上限成長（團隊業績・平衡競爭）----
// 當地收入只是開店起點，不是一昧壓低營收的理由，也不是營收上限。
// 每間分店都有同一個每日營收標準可努力達到；達標後仍可無上限
// 超越。玩家透過裝潢、在地／媒體宣傳、當地代言、全公司升級、
// 聽數據規劃師建議重新編排人事，以及保持盈利與編制對齊的團隊
// 表現累積「成長點」；每點對所有分店增加相同金額的營收潛力，
// 讓低起點分店有公平追趕空間，高起點分店也能繼續成長。
export const BRANCH_REVENUE_STANDARD_DAY = 60000;
export const BRANCH_GROWTH_POINT_POTENTIAL = 3600;
// ---- 匯率合理化・各地盈利平衡 ----
// 原始 dailyIncome 是當地貨幣名目收入（台北 4,000 到紐約 68,000，
// 差 17 倍），直接換算會讓歐洲／美洲盈利遠超亞洲、收入與支出
// 相差太大。平衡基準把名目收入向中間壓縮（保留城市差異但差距
// 合理：台北約 11,480、東京 14,040、巴黎 21,720、紐約 31,960，
// 巴黎／東京約 1.5 倍、最高／最低約 2.8 倍），再乘統一係數算
// 營收潛力；新進員工日薪也依當地平衡基準分級（高收入城市薪資
// 較高），讓各店薪資佔營收比例接近、都有增長空間，創始台北店
// 另有成長加成（見 App 每日成長與成長點發放）。
export const balancedBranchDailyIncome = (dailyIncome: number): number =>
  Math.max(9500, Math.round(15000 + (dailyIncome - 15000) * 0.32));
export const branchRegionalWage = (dailyIncome: number): number =>
  Math.round((340 + balancedBranchDailyIncome(dailyIncome) / 90) / 5) * 5;
export const branchGrowthPotential = (growthPoints: number): number =>
  Math.max(0, Number.isFinite(growthPoints) ? growthPoints : 0)
  * BRANCH_GROWTH_POINT_POTENTIAL;
export const branchStandardProgress = (grossDay: number): number =>
  Math.max(0, grossDay) / BRANCH_REVENUE_STANDARD_DAY;

// ---- 數據規劃師：依當地盈利規劃分店需求員工（縮減人事成本）----
// 值班覆蓋係數：每班值班人數越多，服務量能與營收越高，邊際效益
// 遞減但不封頂（指數段＋對數段）。早晚班取調和平均，單班人手
// 不足會拖累全店。每班 11 人（初始編制）係數約 0.94；精簡到
// 每班 6-7 人約 0.75-0.80（營收少約兩成、薪資省四成，低盈利店
// 反而更賺）；高盈利店擴編後係數持續上升、營收無上限。分店
// 人數無限制，規劃師只依盈利找淨利最佳點，不設人數上限。
export function branchCoverageFactor(morning: number, evening: number): number {
  const m = Math.max(0, morning);
  const e = Math.max(0, evening);
  if (m + e <= 0) return 0; // 整間店沒有人值班就沒有收入
  const effective = (2 * m * e) / (m + e);
  return 0.35 + 0.89 * (1 - Math.exp(-effective / 10))
    + (effective > 11 ? 0.1 * Math.log(effective / 11) : 0);
}
export interface BranchStaffingPlan {
  perShift: number; // 建議每班值班人數（早班＝晚班）
  reserve: number; // 建議休假輪休預備人數（不計薪，輪休／請假代班）
  recommendedRoster: number; // 建議編制 = 每班×2＋輪休預備
  recommendedOnDuty: number; // 建議值班總人數 = 每班×2（計薪人數）
  projectedGrossDay: number; // 依建議編制推估每日營收（已扣在地宣傳成本）
  projectedWagesDay: number; // 依建議編制推估每日薪資
  projectedNetDay: number;
  projectedPayrollRatio: number; // 推估薪資／營收
  weeklyWageSaving: number; // 正數 = 每週省薪資；負數 = 擴編每週增薪資
  weeklyNetDelta: number; // 正數 = 每週淨利增加
  action: "lean" | "expand" | "keep"; // 精簡／擴編／維持
}
// 規劃師分析：給定該店營收潛力（未乘覆蓋係數、未扣宣傳成本）、
// 目前營收／薪資／淨利與平均日薪，逐一試算每班人數，挑淨利最佳
// 且偏精簡的編制（淨利接近最佳時選人少的那個，先縮減人事成本）。
// 人事編排方式：多請一個人，至少要多賺到薪資的幾倍才請。
export type StaffingMode = "lean" | "balanced" | "max";
export const STAFF_MODE_FACTOR: Record<StaffingMode, number> = { lean: 5, balanced: 2.4, max: 1.35 };
export function planBranchStaffing(input: {
  mode?: StaffingMode;
  potentialGrossDay: number;
  promoCostDay: number;
  avgWage: number;
  currentOnDuty: number;
  currentGrossDay: number;
  currentWagesDay: number;
  currentNetDay: number;
  // 在地宣傳的加成取決於每班人數（人手不足接不住客人）；傳入時
  // potentialGrossDay 必須是「未含在地宣傳」的潛力。
  liftAt?: (perShift: number) => number;
  // 每班這麼多人、職位排到最好時，接得住多少生意（0–1）；省略＝全部接得住
  serviceAt?: (perShift: number) => number;
}): BranchStaffingPlan {
  const potential = Math.max(0, input.potentialGrossDay);
  const wage = Math.max(1, input.avgWage || 450);
  const promoAt = input.liftAt ?? (() => 1), serviceAt = input.serviceAt ?? (() => 1);
  const liftAt = (p: number) => promoAt(p) * serviceAt(p);
  const mode = input.mode ?? "max";
  const factor = STAFF_MODE_FACTOR[mode];
  // 試算時把薪資乘上編排方式的倍數，邊際增收高過它才建議擴編；
  // 倍數越大越省人事，低盈利店則精簡值班。
  // 同時把「團隊營收標準」價值計入試算：未達一致標準的分店，
  // 營收每增加 1 元另計 0.5 元團隊價值，避免只因當地收入低就
  // 一昧精簡壓低營收；達標後此加值封頂、不扭曲擴編判斷。
  // 推估營收／薪資／淨利仍用實際薪資呈現。
  const netAt = (perShift: number) => {
    const gross = potential * liftAt(perShift) * branchCoverageFactor(perShift, perShift)
      - input.promoCostDay;
    const teamStandardValue = Math.min(
      Math.max(gross, 0), BRANCH_REVENUE_STANDARD_DAY) * 0.5;
    return gross + teamStandardValue - perShift * 2 * wage * factor;
  };
  // 每班至少 6 人守住關鍵崗位（店長／銷售／收銀／客服／倉庫／餐飲
  // 合併值班）；人數與營收都無上限，規劃師用邊際增收二分搜尋
  // 淨利最佳點，不用固定試算上限把高成長分店壓住。覆蓋係數為
  // 凹函數，邊際增收單調遞減，可快速找到最佳與偏精簡編制。
  const tolerance = Math.max(60, potential * 0.001);
  const leanestNearBest = (
    netFn: (perShift: number) => number,
    wageMultiplier: number,
  ): number => {
    const marginalCost = 2 * wage * wageMultiplier;
    const coverageDerivative = (p: number) =>
      0.089 * Math.exp(-p / 10) + (p > 11 ? 0.1 / p : 0);
    // 11 人是對數成長段起點，邊際效益在該點重新抬升；分段找最佳，
    // 避免二分搜尋在起點前誤停。11 人後邊際效益單調遞減。
    let best = 6;
    for (let p = 7; p <= 11; p++) {
      if (netFn(p) > netFn(best)) best = p;
    }
    let lo = 11;
    let hi = 100000;
    if (potential * liftAt(12) * coverageDerivative(12) > marginalCost) {
      while (lo < hi) {
        const mid = Math.floor((lo + hi + 1) / 2);
        if (potential * liftAt(mid) * coverageDerivative(mid) > marginalCost) lo = mid;
        else hi = mid - 1;
      }
      for (let p = Math.max(6, lo - 2); p <= lo + 3; p++) {
        if (netFn(p) > netFn(best)) best = p;
      }
    } else {
      for (let p = 6; p <= 14; p++) {
        if (netFn(p) > netFn(best)) best = p;
      }
    }
    // 接待與結帳人手補足之前，每多一人的效益不是平滑遞減，逐一比較
    if (input.serviceAt) for (let p = 6; p <= 60; p++) if (netFn(p) > netFn(best)) best = p;
    const bestNet = netFn(best);
    for (let p = 6; p <= Math.min(11, best); p++) {
      if (netFn(p) >= bestNet - tolerance) return p;
    }
    if (input.serviceAt) {
      for (let p = 11; p < Math.min(60, best); p++) if (netFn(p) >= bestNet - tolerance) return p;
      return best;
    }
    let leanLo = 11;
    let leanHi = best;
    while (leanLo < leanHi) {
      const mid = Math.floor((leanLo + leanHi) / 2);
      if (netFn(mid) >= bestNet - tolerance) leanHi = mid;
      else leanLo = mid + 1;
    }
    return leanLo;
  };
  let perShift = leanestNearBest(netAt, factor);
  // 不做虧本精簡／擴編：若保守試算的建議讓實際推估淨利明顯低於
  // 目前，改用實際淨利最佳（同樣偏精簡）的編制。只有最大淨利這樣做。
  const actualNetAt = (p: number) =>
    potential * liftAt(p) * branchCoverageFactor(p, p) - input.promoCostDay - p * 2 * wage;
  if (mode === "max" && actualNetAt(perShift) < input.currentNetDay - tolerance) {
    perShift = leanestNearBest(actualNetAt, 1);
  }
  const reserve = Math.max(3, Math.round(perShift * 0.35));
  const projectedGrossDay = Math.round(
    potential * liftAt(perShift) * branchCoverageFactor(perShift, perShift) - input.promoCostDay);
  const projectedWagesDay = Math.round(perShift * 2 * wage);
  const projectedNetDay = projectedGrossDay - projectedWagesDay;
  const recommendedOnDuty = perShift * 2;
  // 差距在一成內就維持，免得每按一次又多招幾個人
  const band = Math.max(2, Math.ceil(input.currentOnDuty * 0.1));
  return {
    perShift,
    reserve,
    recommendedRoster: recommendedOnDuty + reserve,
    recommendedOnDuty,
    projectedGrossDay,
    projectedWagesDay,
    projectedNetDay,
    projectedPayrollRatio: projectedGrossDay > 0
      ? projectedWagesDay / projectedGrossDay : 0,
    weeklyWageSaving: Math.round((input.currentWagesDay - projectedWagesDay) * 7),
    weeklyNetDelta: Math.round((projectedNetDay - input.currentNetDay) * 7),
    action: recommendedOnDuty <= input.currentOnDuty - band ? "lean"
      : recommendedOnDuty >= input.currentOnDuty + band ? "expand" : "keep",
  };
}
export const STAFF_NAMES = [
  "Alex", "Emma", "Ryan", "Ethan", "Olivia", "Lucas", "Ava", "Noah", "James",
  "Sophia", "Kevin", "Lily", "Mia", "Charlotte", "Benjamin", "Amelia", "Henry", "Evelyn",
  "Jack", "Harper", "Leo", "Ella", "Owen", "Grace",
  "Mason", "Aria", "Logan", "Scarlett", "Caleb", "Violet", "Isaac", "Luna", "Aaron", "Stella",
];
export interface StaffPlanEntry { name?: string; role: RoleId; zone: ZoneId; shift: Shift }
// 台北賣場 26 人：原 24 人編制再加貨車司機早晚班各 1 人
// （早11・晚11・休4）。
export const TAIPEI_STAFF_PLAN: StaffPlanEntry[] = [
  { name: "Alex", role: "manager", zone: "entrance", shift: "morning" },
  { name: "Emma", role: "sales", zone: "living", shift: "morning" },
  { name: "Ryan", role: "warehouse", zone: "warehouse", shift: "morning" },
  { name: "Ethan", role: "security", zone: "entrance", shift: "morning" },
  { name: "Olivia", role: "chef", zone: "market", shift: "morning" },
  { name: "Lucas", role: "cashier", zone: "checkout", shift: "morning" },
  { name: "Ava", role: "service", zone: "entrance", shift: "morning" },
  { name: "Noah", role: "cleaning", zone: "market", shift: "morning" },
  { name: "James", role: "server", zone: "market", shift: "morning" },
  { name: "Caleb", role: "assembly", zone: "checkout", shift: "morning" },
  { name: "Sophia", role: "cashier", zone: "checkout", shift: "evening" },
  { name: "Kevin", role: "service", zone: "entrance", shift: "evening" },
  { name: "Lily", role: "cleaning", zone: "market", shift: "evening" },
  { name: "Mia", role: "server", zone: "market", shift: "evening" },
  { name: "Charlotte", role: "manager", zone: "entrance", shift: "evening" },
  { name: "Benjamin", role: "sales", zone: "bedroom", shift: "evening" },
  { name: "Amelia", role: "warehouse", zone: "warehouse", shift: "evening" },
  { name: "Henry", role: "security", zone: "entrance", shift: "evening" },
  { name: "Evelyn", role: "chef", zone: "market", shift: "evening" },
  { name: "Violet", role: "assembly", zone: "checkout", shift: "evening" },
  { name: "Marco", role: "driver", zone: "checkout", shift: "morning" },
  { name: "Sofia", role: "driver", zone: "checkout", shift: "evening" },
  { name: "Isaac", role: "sales", zone: "kids", shift: "off" },
  { name: "Luna", role: "cashier", zone: "checkout", shift: "off" },
  { name: "Aaron", role: "server", zone: "market", shift: "off" },
  { name: "Stella", role: "cleaning", zone: "bathroom", shift: "off" },
];
// 其他每間分店開幕初始編制 26 人（早11・晚11・休4），每個職位早晚班都有人；
// 之後依盈利由數據規劃師調整，人數無限制。
export const BRANCH_STAFF_PLAN: StaffPlanEntry[] = [
  { role: "manager", zone: "entrance", shift: "morning" },
  { role: "sales", zone: "living", shift: "morning" },
  { role: "warehouse", zone: "warehouse", shift: "morning" },
  { role: "cashier", zone: "checkout", shift: "morning" },
  { role: "assembly", zone: "checkout", shift: "morning" },
  { role: "service", zone: "entrance", shift: "morning" },
  { role: "cleaning", zone: "market", shift: "morning" },
  { role: "security", zone: "entrance", shift: "morning" },
  { role: "chef", zone: "market", shift: "morning" },
  { role: "server", zone: "market", shift: "morning" },
  { role: "manager", zone: "entrance", shift: "evening" },
  { role: "sales", zone: "bedroom", shift: "evening" },
  { role: "warehouse", zone: "warehouse", shift: "evening" },
  { role: "cashier", zone: "checkout", shift: "evening" },
  { role: "assembly", zone: "checkout", shift: "evening" },
  { role: "service", zone: "entrance", shift: "evening" },
  { role: "cleaning", zone: "living", shift: "evening" },
  { role: "security", zone: "entrance", shift: "evening" },
  { role: "chef", zone: "market", shift: "evening" },
  { role: "server", zone: "market", shift: "evening" },
  { role: "driver", zone: "checkout", shift: "morning" },
  { role: "driver", zone: "checkout", shift: "evening" },
  { role: "sales", zone: "kids", shift: "off" },
  { role: "cashier", zone: "checkout", shift: "off" },
  { role: "server", zone: "market", shift: "off" },
  { role: "cleaning", zone: "bathroom", shift: "off" },
];
// 台北獨立棟工廠五部門 10 人（早班 5／晚班 5），只在台北創始店。
export const FACTORY_STAFF_PLAN: StaffPlanEntry[] = [
  { name: "Jack", role: "designer", zone: "factory", shift: "morning" },
  { name: "Harper", role: "developer", zone: "factory", shift: "morning" },
  { name: "Leo", role: "production", zone: "factory", shift: "morning" },
  { name: "Ella", role: "manufacturing", zone: "factory", shift: "morning" },
  { name: "Owen", role: "tester", zone: "factory", shift: "morning" },
  { name: "Grace", role: "designer", zone: "factory", shift: "evening" },
  { name: "Mason", role: "developer", zone: "factory", shift: "evening" },
  { name: "Aria", role: "production", zone: "factory", shift: "evening" },
  { name: "Logan", role: "manufacturing", zone: "factory", shift: "evening" },
  { name: "Scarlett", role: "tester", zone: "factory", shift: "evening" },
];
export const STAFF_PLAN = [...TAIPEI_STAFF_PLAN, ...FACTORY_STAFF_PLAN];
const BRANCH_FIRST_NAMES = [
  "Adam","Chloe","Luke","Zoe","Max","Ruby","Sam","Nora","Eli","Ivy","Hugo","Maya",
  "Felix","Lena","Oscar","Tara","Victor","Wendy","Yusuf","Priya","Kenji","Sofia","Marco","Anya",
  "Nina","Omar","Paul","Rosa","Simon","Tina","Umar","Vera","Will","Xena","Yara","Zane",
  "Alan","Beth","Carl","Dana","Eric","Faye","Glen","Hana","Ivan","Jade","Kyle","Lara",
];
const BRANCH_LAST_NAMES = [
  "Chen","Lin","Wang","Liu","Zhang","Yang","Huang","Zhou","Wu","Xu","Sun","Hu",
  "Smith","Brown","Taylor","Wilson","Davies","Evans","Thomas","Roberts","Walker","Wright","Thompson","White",
  "Tanaka","Sato","Suzuki","Kim","Park","Lee","Choi","Kang","Nguyen","Tran","Pham","Le",
  "Garcia","Muller","Rossi","Dubois","Novak","Kovacs","Larsen","Berg","Holm","Frost","Reed","Stone",
];
function planToStaff(plan: StaffPlanEntry[], branchId: string, names: string[], startId: number): Staff[] {
  const branchDef = BRANCHES.find((b) => b.id === branchId);
  const regionalWage = branchDef ? branchRegionalWage(branchDef.dailyIncome) : 450;
  return plan.map((p, i) => ({
    id: startId + i,
    branchId,
    name: p.name ?? names[i] ?? `Staff ${startId + i + 1}`,
    role: p.role,
    zone: p.zone,
    shift: p.shift,
    energy: 80 + (((startId + i) * 7) % 18),
    mood: 74 + (((startId + i) * 11) % 22),
    skill: 68 + (((startId + i) * 9) % 26),
    wage: regionalWage,
    rank: p.role === "manager" ? 4 : 1 + ((startId + i) % 3),
    trainingLv: 0,
    performance: 70 + (((startId + i) * 7) % 24),
    bonusTotal: 0,
    shares: 0,
    leaveBalance: 2,
    trips: 0,
    lastRaiseDay: 0,
    attendanceScore: (startId + i) % 25 === 0 ? 58 + ((startId + i) % 7)
      : (startId + i) % 9 === 0 ? 68 + ((startId + i) % 6) : 82 + (((startId + i) * 7) % 18),
    lateCount: ((startId + i) * 3) % 5,
    absentCount: ((startId + i) % 7 === 0) ? 1 : 0,
    earlyLeaveCount: (startId + i) % 4,
    lastAttendanceDay: 0,
  }));
}
// 批次招募任意人數（分店人數無限制）：規劃師建議擴編時一次補到
// 建議編制。職位依基本編制表循環，呼叫端再依需求改派職位與班別。
export function makeBranchStaffBatch(
  branchId: string, branchIndex: number, usedNames: Set<string>, startId: number, count: number,
): Staff[] {
  // Crash fix: the old generator advanced first/last names in lock-step
  // (both lists have 48 entries), so it only ever visited 48 of the 2,304
  // combinations. Once those were taken it looped forever and froze the
  // main thread while opening/loading later branches. Walk the full
  // first x last space with a coprime stride instead, and keep the search
  // strictly bounded with a deterministic fallback.
  const firstCount = BRANCH_FIRST_NAMES.length;
  const lastCount = BRANCH_LAST_NAMES.length;
  const combinations = firstCount * lastCount;
  const safeBranchIndex = Number.isFinite(branchIndex) ? Math.abs(Math.trunc(branchIndex)) : 0;
  const safeStartId = Number.isFinite(startId) ? Math.max(0, Math.trunc(startId)) : 0;
  const wanted = Math.max(0, Math.trunc(count) || 0);
  const names: string[] = [];
  const chosen = new Set<string>();
  const start = (safeBranchIndex * 997 + safeStartId * 17) % combinations;
  for (let step = 0; step < combinations && names.length < wanted; step++) {
    const combo = (start + step * 613) % combinations; // 613 is coprime with 2304
    const first = BRANCH_FIRST_NAMES[Math.floor(combo / lastCount)] ?? "Alex";
    const last = BRANCH_LAST_NAMES[combo % lastCount] ?? "Chen";
    const name = `${first} ${last}`;
    if (usedNames.has(name) || chosen.has(name)) continue;
    chosen.add(name);
    names.push(name);
  }
  for (let n = 1; names.length < wanted; n++) {
    const name = `Staff ${branchId} ${safeStartId + n}`;
    if (usedNames.has(name) || chosen.has(name)) continue;
    chosen.add(name);
    names.push(name);
  }
  const plan = Array.from({ length: wanted },
    (_, i) => BRANCH_STAFF_PLAN[i % BRANCH_STAFF_PLAN.length]!);
  return planToStaff(plan, branchId, names, safeStartId);
}
export function makeBranchStaff(branchId: string, branchIndex: number, usedNames: Set<string>, startId: number): Staff[] {
  return makeBranchStaffBatch(branchId, branchIndex, usedNames, startId, STAFF_PER_BRANCH);
}
const HQ_FIRST_NAMES = [
  "Aaron","Bella","Caleb","Daisy","Ethan","Fiona","Gavin","Hannah","Ian","Jasmine",
  "Kyle","Luna","Marcus","Nina","Owen","Paula","Quinn","Rosa","Simon","Tara",
  "Umar","Vera","Walter","Xenia","Yusuf","Zara","Andre","Bianca","Cedric","Delia",
  "Emil","Farah","Gustav","Helena","Igor","Julia","Kaspar","Livia","Mateo","Nadia",
  "Otto","Petra","Ramon","Selin","Tomas","Uma","Viktor","Wanda","Xander","Yara",
  "Zoltan","Alma","Boris","Celia","Dario","Elin","Fabio","Greta","Henrik","Ines",
  "Jonas","Katja","Lars","Mira","Nils","Olga","Pavel","Ruth","Soren","Tilda",
];
const HQ_LAST_NAMES = [
  "Chao","Fang","Kuo","Lo","Tsai","Wu","Yang","Hsu","Cheng","Hsieh",
  "Kao","Peng","Su","Tang","Wei","Yeh","Chou","Fan","Ho","Jiang",
];
export function makeHqStaff(startId: number): Staff[] {
  const out: Staff[] = [];
  HQ_DEPARTMENTS.forEach((dept, di) => {
    for (let i = 0; i < HQ_STAFF_PER_DEPT; i++) {
      const n = di * HQ_STAFF_PER_DEPT + i;
      const shift: Shift = hqShiftForSlot(dept.id, i);
      out.push({
        id: startId + n,
        branchId: "taipei-hq",
        dept: dept.name,
        name: `${HQ_FIRST_NAMES[n]!} ${HQ_LAST_NAMES[(n * 7 + di) % HQ_LAST_NAMES.length]!}`,
        role: dept.role,
        zone: "hq",
        shift,
        energy: 78 + ((n * 7) % 20),
        mood: 72 + ((n * 11) % 24),
        skill: 70 + ((n * 9) % 27),
        wage: 380,
        // Google 扁平部門 Lead 兼做、層級壓平；Apple 功能型主管＋資深專家。
        rank: dept.model === "google"
          ? (i === 0 ? 4 : 2 + (i % 2))
          : (i === 0 ? 5 : i < 3 ? 3 : 1 + (i % 2)),
        trainingLv: 0,
        performance: 70 + ((n * 7) % 26),
        bonusTotal: 0, shares: 0, leaveBalance: 2, trips: 0, lastRaiseDay: 0,
        attendanceScore: n % 23 === 0 ? 60 + (n % 5) : n % 10 === 0 ? 70 + (n % 5) : 83 + ((n * 7) % 17),
        lateCount: (n * 2) % 4, absentCount: n % 9 === 0 ? 1 : 0,
        earlyLeaveCount: n % 3, lastAttendanceDay: 0,
      });
    }
  });
  return out;
}
export function initialStaff(): Staff[] {
  return [
    ...planToStaff(TAIPEI_STAFF_PLAN, "taipei", [], 0),
    ...planToStaff(FACTORY_STAFF_PLAN, "taipei-factory", [], STAFF_PER_BRANCH),
    ...makeHqStaff(STAFF_PER_BRANCH + FACTORY_STAFF_COUNT),
  ];
}

// ---------- Manager interviews: candidates the manager must assess ----------
export interface Candidate {
  id: string;
  name: string; // English name
  desiredRole: RoleId; // 應徵職務
  experience: number; // years
  skill: number; // 0-100 專業能力
  teamwork: number; // 0-100 團隊合作
  reliability: number; // 0-100 抗壓與可靠度
  wage: number; // expected daily wage
  trait: string;
  // 背景經歷（履歷）：前一份工作、學歷與證照、完整背景敘述
  previousJob: string;
  education: string;
  certificate: string;
  background: string;
}
export const CANDIDATE_NAMES = [
  "Adam", "Chloe", "Luke", "Zoe", "Max", "Ruby", "Sam", "Nora",
  "Eli", "Ivy", "Hugo", "Maya", "Felix", "Lena", "Oscar", "Tara",
  "Victor", "Wendy", "Yusuf", "Priya", "Kenji", "Sofia", "Marco", "Anya",
];
const CANDIDATE_TRAITS = [
  "沉穩細心，遇到突發狀況不慌張", "熱情外向，很會和客人聊天", "手腳俐落，出餐速度快",
  "觀察力強，眼尖能發現可疑人物", "做事按部就班，紀錄寫得很完整", "力氣大，搬貨組裝都沒問題",
  "笑容親切，客人評價很好", "學習快，兩週就熟悉全部流程", "有耐心，處理客訴有一套",
  "偶爾遲到，但工作時很投入", "不太擅長溝通，但專業能力扎實", "創意多，喜歡想新菜單與陳列",
];
// 每個職務的背景經歷素材：前一份工作、學歷、證照（依應徵職務生成履歷）
const ROLE_BACKGROUND: Record<RoleId, { jobs: string[]; schools: string[]; certs: string[]; strengths: string[] }> = {
  boss: { jobs: ["G-Dragon FURNITURE 創辦人兼老闆"], schools: ["品牌主理人"], certs: ["企業識別設計"], strengths: ["品味決策", "全球布局"] },
  manager: {
    jobs: ["連鎖家居賣場副店長", "大型量販店部門主管", "家具品牌門市店長"],
    schools: ["企業管理學士", "行銷管理碩士", "零售管理專科"],
    certs: ["零售管理師證照", "勞工安全衛生管理員", "顧客服務管理證照"],
    strengths: ["熟悉排班與庫存管理，帶過 15 人團隊", "擅長處理客訴與突發狀況調度", "做過開店籌備與促銷活動規劃"],
  },
  sales: {
    jobs: ["家具賣場銷售專員", "家電門市銷售顧問", "百貨寢具櫃銷售員"],
    schools: ["行銷學士", "室內設計專科", "商業管理學士"],
    certs: ["顧客服務證照", "室內軟裝搭配證照", "銷售技巧培訓結業"],
    strengths: ["熟悉沙發、床墊等大件家具的介紹與試用示範", "客人回購率高，擅長搭配整套展示間", "會量尺寸幫客人規劃小坪數收納"],
  },
  warehouse: {
    jobs: ["物流中心倉管員", "家具倉庫理貨員", "電商出貨包裝員"],
    schools: ["物流管理專科", "資訊管理學士", "高中畢業・倉儲實務訓練"],
    certs: ["堆高機操作證照", "倉儲管理證照", "職業安全衛生教育訓練"],
    strengths: ["找貨速度快，熟悉平板包裝編號系統", "盤點準確率 99%，補貨不漏單", "能操作推車與棧板，搬重物沒問題"],
  },
  cashier: {
    jobs: ["超市收銀員", "便利商店店員", "百貨收銀櫃台人員"],
    schools: ["會計專科", "商業管理學士", "高中畢業・收銀實務訓練"],
    certs: ["收銀機操作證照", "基礎會計證照", "電子支付操作培訓"],
    strengths: ["結帳速度快、找零零失誤紀錄", "熟悉發票、退換貨與會員點數流程", "尖峰時段排隊消化能力強"],
  },
  assembly: {
    jobs: ["家具組裝師傅", "系統櫃安裝技師", "木工學徒"],
    schools: ["木工專科", "機械工程學士", "高職家具木工科"],
    certs: ["家具木工丙級證照", "室內裝修工程管理證照", "電動工具操作證照"],
    strengths: ["平板包裝家具組裝經驗豐富，看說明書一次到位", "衣櫃、書桌、床架都組過，水平調整精準", "自備工具，組裝速度快又穩固"],
  },
  service: {
    jobs: ["客服中心專員", "百貨服務台人員", "電商客服人員"],
    schools: ["大眾傳播學士", "企業管理學士", "觀光服務專科"],
    certs: ["顧客服務證照", "客訴處理培訓結業", "多益英語檢定"],
    strengths: ["處理退換貨有耐心，客訴化解率高", "熟悉保固與維修送修流程", "能用英文接待外國客人"],
  },
  cleaning: {
    jobs: ["商場清潔人員", "飯店房務人員", "辦公大樓清潔員"],
    schools: ["高中畢業・清潔實務訓練", "環境衛生專科", "家政專科"],
    certs: ["清潔服務證照", "化學清潔劑安全使用培訓", "職業安全衛生教育訓練"],
    strengths: ["熟悉賣場大面積清潔與垃圾分類", "眼尖能馬上發現髒污與散落商品", "廁所與餐廳桌面清潔經驗豐富"],
  },
  security: {
    jobs: ["百貨保全人員", "賣場警衛", "社區大樓管理員"],
    schools: ["警專畢業", "高中畢業・保全實務訓練", "犯罪防治學士"],
    certs: ["保全人員證照", "CPR＋AED 急救證照", "消防安全設備操作培訓"],
    strengths: ["巡邏與監控判讀經驗豐富，抓過扒手", "熟悉疏散動線與天災應變流程", "體能好，反應快，能協調各區安全"],
  },
  chef: {
    jobs: ["西餐廳廚師", "連鎖餐廳廚房領班", "飯店宴會廚房廚師"],
    schools: ["餐飲管理學士", "高職餐飲科", "西餐廚藝專科"],
    certs: ["中餐烹調乙級證照", "西餐烹調丙級證照", "食品安全衛生證照"],
    strengths: ["肉丸、烤鮭魚等北歐餐點拿手，出餐穩定", "尖峰時段同時顧多爐不慌亂", "重視食安，食材先進先出管理嚴格"],
  },
  driver: {
    jobs: ["家具配送司機", "物流貨車司機", "電商宅配員"],
    schools: ["高中畢業・職業駕駛訓練", "物流管理專科", "運輸管理學士"],
    certs: ["職業大貨車駕照", "貨物運送安全證照", "堆高機操作證照"],
    strengths: ["熟悉市區路線與大樓卸貨規定，準時送達", "平板包裝搬運與固定經驗豐富，不傷貨", "貨到付款收款找零仔細，簽收流程完整"],
  },
  designer: {
    jobs: ["家具設計師", "室內設計助理", "工業設計師"],
    schools: ["工業設計學士", "室內設計碩士", "家具設計專科"],
    certs: ["AutoCAD 設計證照", "3D 建模證照", "色彩搭配證照"],
    strengths: ["擅長小坪數家具設計，圖面一次到位", "熟悉北歐風格與人體工學尺寸", "做過多款熱賣沙發與書桌設計"],
  },
  developer: {
    jobs: ["產品開發工程師", "家具打樣技師", "材料研發助理"],
    schools: ["機械工程學士", "材料工程碩士", "木材加工專科"],
    certs: ["產品開發證照", "CNC 操作證照", "品質管理證照"],
    strengths: ["打樣速度快，結構改良經驗豐富", "熟悉環保板材與五金零件選用", "能把設計圖變成可量產的產品"],
  },
  production: {
    jobs: ["木工廠生產員", "CNC 裁切操作員", "家具廠備料員"],
    schools: ["木工專科", "高職機械科", "高中畢業・生產實務訓練"],
    certs: ["CNC 銑床證照", "職業安全衛生教育訓練", "堆高機操作證照"],
    strengths: ["裁切精準、廢料率低，排產效率高", "熟悉各式板材與木料特性", "產線節奏掌握好，不拖延交期"],
  },
  manufacturing: {
    jobs: ["家具製造組裝員", "平板包裝產線員", "系統櫃製造技師"],
    schools: ["高職家具木工科", "機械專科", "高中畢業・製造實務訓練"],
    certs: ["家具木工丙級證照", "電動工具操作證照", "職業安全衛生教育訓練"],
    strengths: ["組裝鎖固又快又穩，包裝整齊", "熟悉平板包裝的零件編號系統", "產線品質意識強，瑕疵率低"],
  },
  tester: {
    jobs: ["家具品檢測試員", "實驗室測試助理", "品質檢驗員"],
    schools: ["材料工程學士", "品質管理專科", "機械工程學士"],
    certs: ["品質檢驗證照", "ISO 9001 內部稽核員", "實驗室安全證照"],
    strengths: ["承重、耐用與甲醛測試經驗豐富", "紀錄完整，問題追蹤不漏失", "嚴格把關，不合格品絕不出廠"],
  },
  server: {
    jobs: ["連鎖餐廳外場服務員", "咖啡廳店員", "速食店櫃檯人員"],
    schools: ["餐飲管理專科", "觀光服務學士", "高中畢業・餐飲實務訓練"],
    certs: ["餐飲服務證照", "食品安全衛生證照", "顧客服務證照"],
    strengths: ["排隊櫃檯點餐與叫號取餐流程熟練", "端餐盤穩、收桌快，桌面永遠乾淨", "笑容親切，客人評價好"],
  },
};
function makeBackground(role: RoleId, experience: number, trait: string) {
  const pool = ROLE_BACKGROUND[role];
  const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)]!;
  const previousJob = experience > 0 ? pick(pool.jobs) : "應屆畢業／轉職新手";
  const education = pick(pool.schools);
  const certificate = pick(pool.certs);
  const strength = pick(pool.strengths);
  const background = experience > 0
    ? `曾任${previousJob} ${experience} 年，${strength}。${education}畢業，持有${certificate}。${trait}。`
    : `剛完成${education}學業，持有${certificate}，想從基層學起。${strength}，但實務經驗還需要有人帶。${trait}。`;
  return { previousJob, education, certificate, background };
}
let candidateSeq = 0;
export function makeCandidates(vacancy: RoleId, usedNames: Set<string>): Candidate[] {
  const names = CANDIDATE_NAMES.filter((n) => !usedNames.has(n));
  const pickName = () => {
    const idx = Math.floor(Math.random() * Math.max(1, names.length));
    const picked = names.splice(idx, 1)[0];
    if (picked) return picked;
    // Bounded fallback: never reuse a current staff/candidate name.
    for (let attempt = 0; attempt < 10000; attempt++) {
      const fallback = `Candidate ${++candidateSeq}`;
      if (!usedNames.has(fallback)) return fallback;
    }
    return `Candidate ${Date.now()}-${++candidateSeq}`;
  };
  const otherRoles = ROLES.map((r) => r.id).filter((r) => r !== vacancy && r !== "manager" && r !== "boss");
  // 店長職缺也可應徵：應徵店長的人經驗較深、期望薪資也較高，錄取後
  // 直接是店長職級（見 App hireCandidate）。
  const isManagerVacancy = vacancy === "manager";
  const wageScale = isManagerVacancy ? 1.6 : 1;
  const expBoost = isManagerVacancy ? 3 : 0;
  // One strong fit, one mid, one cheap-but-weak / mismatched — the manager
  // has to interview and judge who is actually suitable for the vacancy.
  const profiles = [
    { desired: vacancy, skill: 82 + Math.random() * 16, team: 74 + Math.random() * 22, rel: 78 + Math.random() * 20, exp: 3 + expBoost + Math.floor(Math.random() * 5), wage: Math.round((560 + Math.round(Math.random() * 90)) * wageScale) },
    { desired: vacancy, skill: 62 + Math.random() * 18, team: 66 + Math.random() * 24, rel: 60 + Math.random() * 26, exp: 1 + expBoost + Math.floor(Math.random() * 3), wage: Math.round((450 + Math.round(Math.random() * 70)) * wageScale) },
    { desired: otherRoles[Math.floor(Math.random() * otherRoles.length)]!, skill: 44 + Math.random() * 22, team: 50 + Math.random() * 30, rel: 42 + Math.random() * 30, exp: Math.floor(Math.random() * 2), wage: 380 + Math.round(Math.random() * 50) },
  ];
  const list = profiles.map((p) => {
    const trait = CANDIDATE_TRAITS[Math.floor(Math.random() * CANDIDATE_TRAITS.length)]!;
    return {
      id: `cand-${Date.now()}-${++candidateSeq}`,
      name: pickName(),
      desiredRole: p.desired,
      experience: p.exp,
      skill: Math.round(p.skill),
      teamwork: Math.round(p.team),
      reliability: Math.round(p.rel),
      wage: p.wage,
      trait,
      ...makeBackground(p.desired, p.exp, trait),
    };
  });
  // shuffle so the best candidate is not always first
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}
export function candidateFit(c: Candidate, vacancy: RoleId): number {
  const roleBonus = c.desiredRole === vacancy ? 14 : -10;
  return Math.max(5, Math.min(99, Math.round(
    c.skill * 0.45 + c.teamwork * 0.25 + c.reliability * 0.3 + roleBonus + Math.min(8, c.experience * 1.6),
  )));
}

export interface Interactable {
  id: string;
  name: string;
  verb: string;
  zone: ZoneId;
  x: number; z: number; // approach point (ring marker / proximity)
  pose: "sit" | "lie" | "stand" | "work";
  // Exact spot on the product itself: the character is placed here so they
  // truly sit/lie/stand at the furniture, never on the floor or the aisle.
  spot: { x: number; z: number; y: number; face: number };
  instructions: string; // 使用說明 shown in the experience popup
  effect: string;       // 體驗效果 shown in the experience popup
  toast: string;
  satisfaction: number;
}

// Raw positions are authored on the original 60x44 floor. The expanded map
// spreads every display by MAP_SCALE while furniture keeps its real size, so
// each interactable is re-anchored on its furniture group origin (below):
// rendered = anchor * MAP_SCALE + (authored - anchor). That keeps the
// sit/lie spot exactly on the sofa seat / mattress, never on the floor.
const RAW_INTERACTABLES: Interactable[] = [
  { id: "sofa", name: "DRAGON 三人布沙發", verb: "試坐沙發", zone: "living", x: -23, z: 1.9, pose: "sit",
    spot: { x: -23, z: 0.32, y: -0.16, face: 0 },
    instructions: "坐上沙發中央，背靠蓬鬆靠墊，雙腳平放地面，左右挪動感受坐墊支撐；抱枕可墊在腰後調整角度。",
    effect: "高回彈坐墊分散壓力，客人試坐後購買意願大幅提升，滿意度 +2。",
    toast: "試坐沙發：坐感柔軟，客人滿意度上升！", satisfaction: 2 },
  { id: "armchair", name: "彎木扶手椅", verb: "試坐扶手椅", zone: "living", x: -18.5, z: -3.1, pose: "sit",
    spot: { x: -18.5, z: -4.55, y: -0.38, face: 0.45 },
    instructions: "坐進彎木框架的弧形椅面，頭枕貼合頸部，輕輕前後搖晃感受彈性支撐。",
    effect: "人體工學弧度放鬆肩頸，展示效果加分，滿意度 +1。",
    toast: "扶手椅體驗完成，展示效果加分！", satisfaction: 1 },
  { id: "bed", name: "北歐雙人床＋獨立筒床墊", verb: "試躺床墊", zone: "bedroom", x: -23, z: -11.9, pose: "lie",
    spot: { x: -23, z: -12.95, y: 0.8, face: 0 },
    instructions: "躺上床墊中央，頭枕在枕頭上，左右翻身感受獨立筒的貼合與支撐，棉被拉到胸口試溫度。",
    effect: "床墊支撐脊椎、翻身不干擾伴侶，客人更想買了，滿意度 +2。",
    toast: "試躺床墊：支撐性很好，客人更想買了！", satisfaction: 2 },
  { id: "wardrobe", name: "三門衣櫃", verb: "打開衣櫃", zone: "bedroom", x: -18.2, z: -19.4, pose: "stand",
    spot: { x: -18.2, z: -19.75, y: 0, face: Math.PI },
    instructions: "站在衣櫃正前方，拉開三扇門檢查吊掛區、抽屜與鏡面門，確認內部收納配置。",
    effect: "收納一目了然，展示加分，滿意度 +1。",
    toast: "衣櫃內部收納一目了然，展示加分！", satisfaction: 1 },
  { id: "duvet", name: "寢具牆（棉被・枕頭）", verb: "摸摸寢具", zone: "bedroom", x: -27.6, z: -19.3, pose: "stand",
    spot: { x: -27.6, z: -19.7, y: 0, face: Math.PI },
    instructions: "站在寢具牆前，拿起棉被與枕頭輕壓回彈，感受蓬鬆度與布料觸感。",
    effect: "棉被蓬鬆柔軟，寢具區人氣上升，滿意度 +1。",
    toast: "棉被蓬鬆柔軟，寢具區人氣上升！", satisfaction: 1 },
  { id: "kitchen", name: "系統廚櫃展示", verb: "開廚櫃試用", zone: "kitchen", x: -10.6, z: -19.3, pose: "work",
    spot: { x: -10.6, z: -19.85, y: 0, face: Math.PI },
    instructions: "站在流理台前，開關上下櫃門與抽屜，試水龍頭與爐具旋鈕，確認動線順手。",
    effect: "滑軌順暢、檯面好清潔，廚房展示加分，滿意度 +1。",
    toast: "廚櫃滑軌順暢，廚房展示加分！", satisfaction: 1 },
  { id: "dining", name: "四人餐桌椅組", verb: "坐下試餐桌", zone: "kitchen", x: -6.2, z: -11.2, pose: "sit",
    spot: { x: -7.3, z: -12.15, y: -0.4, face: Math.PI },
    instructions: "拉開椅子坐下，雙手放在桌面上，確認桌高與椅面距離舒適、膝蓋不卡桌腳。",
    effect: "高度剛剛好，客人想像到用餐畫面，滿意度 +1。",
    toast: "餐桌高度剛剛好，客人想像到用餐畫面！", satisfaction: 1 },
  { id: "kidsbed", name: "兒童延伸床", verb: "體驗兒童床", zone: "kids", x: 3.6, z: -12.3, pose: "lie",
    spot: { x: 3.6, z: -13.25, y: 0.76, face: 0 },
    instructions: "躺上兒童床，檢查護欄高度與床墊軟硬，確認孩子翻身安全不掉落。",
    effect: "安全又可愛，家長滿意度上升，滿意度 +2。",
    toast: "兒童床安全又可愛，家長滿意度上升！", satisfaction: 2 },
  { id: "plush", name: "小龍玩偶山", verb: "抱抱小龍玩偶", zone: "kids", x: 4.4, z: -18.2, pose: "stand",
    spot: { x: 4.4, z: -18.55, y: 0, face: Math.PI },
    instructions: "站在玩偶展示台前，抱起一隻小龍玩偶捏捏肚子，感受絨毛柔軟度。",
    effect: "小龍玩偶太可愛，兒童區人氣爆棚，滿意度 +2。",
    toast: "小龍玩偶太可愛了，兒童區人氣爆棚！", satisfaction: 2 },
  { id: "desk", name: "升降書桌＋辦公椅", verb: "試坐辦公椅", zone: "office", x: -8, z: 0.2, pose: "sit",
    spot: { x: -8, z: -1.05, y: -0.34, face: Math.PI },
    instructions: "坐上辦公椅，調整椅背貼合腰部，雙手放到桌面上模擬打字姿勢，輕轉椅身。",
    effect: "腰部支撐到位，久坐也不累，滿意度 +1。",
    toast: "辦公椅支撐腰部，久坐也不累！", satisfaction: 1 },
  { id: "shelf", name: "方格書架", verb: "整理書架展示", zone: "office", x: -12.4, z: -4.4, pose: "work",
    spot: { x: -12.85, z: -4.4, y: 0, face: -Math.PI / 2 },
    instructions: "站在書架前，把書籍與收納盒排齊，檢查層板承重與格子深度。",
    effect: "展示整理好了，收納區更整齊，滿意度 +1。",
    toast: "書架展示整理好了，收納區更整齊！", satisfaction: 1 },
  { id: "bathtub", name: "獨立浴缸", verb: "坐進浴缸體驗", zone: "bathroom", x: 4.5, z: -2.7, pose: "sit",
    spot: { x: 4.1, z: -4.35, y: -0.1, face: Math.PI / 2 + 0.25 },
    instructions: "坐進浴缸裡背靠缸壁，雙腿伸直，感受缸身弧度與深度是否合身。",
    effect: "客人想像泡澡的幸福感，滿意度 +2。",
    toast: "浴缸體驗：客人想像泡澡的幸福感！", satisfaction: 2 },
  { id: "mirror", name: "浴室鏡櫃", verb: "照鏡子試用", zone: "bathroom", x: 11, z: -4.7, pose: "stand",
    spot: { x: 11, z: -5.05, y: 0, face: Math.PI },
    instructions: "站在洗手台前照鏡子，開關鏡櫃門，檢查燈光亮度與收納空間。",
    effect: "鏡櫃燈光柔和，浴室區展示加分，滿意度 +1。",
    toast: "鏡櫃燈光柔和，浴室區展示加分！", satisfaction: 1 },
  { id: "lamp", name: "燈具牆", verb: "開關立燈", zone: "lighting", x: 22.5, z: -3.4, pose: "stand",
    spot: { x: 22.5, z: -3.75, y: 0, face: Math.PI },
    instructions: "站在立燈前切換開關，比較三款燈罩的亮度與光色，感受氛圍差異。",
    effect: "燈光氛圍切換成功，賣場更有氣氛，滿意度 +1。",
    toast: "燈光氛圍切換成功，賣場更有氣氛！", satisfaction: 1 },
  { id: "plant", name: "植物區", verb: "照顧盆栽", zone: "lighting", x: 24.5, z: 1.8, pose: "work",
    spot: { x: 24.5, z: 2.15, y: 0, face: 0 },
    instructions: "站在盆栽前澆水、擦拭葉片，檢查土壤濕度與葉面光澤。",
    effect: "綠意讓客人放鬆，滿意度 +1。",
    toast: "盆栽澆好水了，綠意讓客人放鬆！", satisfaction: 1 },
  { id: "marketShelf", name: "生活小物貨架", verb: "整理小物貨架", zone: "market", x: -7.5, z: 12.4, pose: "work",
    spot: { x: -7.5, z: 11.85, y: 0, face: Math.PI },
    instructions: "站在貨架前把餐具、蠟燭與花瓶補齊排正，價籤朝外方便客人挑選。",
    effect: "小物貨架補齊，市集區更好逛，滿意度 +1。",
    toast: "小物貨架補齊了，市集區更好逛！", satisfaction: 1 },
  { id: "warehousePick", name: "倉庫貨架 A-12", verb: "提貨平板包裝", zone: "warehouse", x: 7.5, z: 12.2, pose: "work",
    spot: { x: 7.5, z: 11.55, y: 0, face: Math.PI },
    instructions: "站在 A-12 貨架前，核對標籤編號，把平板包裝箱拉出放到推車上。",
    effect: "找到貨了，提貨流程順暢，滿意度 +1。",
    toast: "找到貨了！平板包裝提貨完成。", satisfaction: 1 },
  { id: "checkoutDesk", name: "收銀台", verb: "操作收銀台", zone: "checkout", x: 22.2, z: 13.2, pose: "work",
    spot: { x: 22.2, z: 10.55, y: 0, face: 0 },
    instructions: "站到收銀台後方，掃描商品條碼、收款找零，把商品裝進黃色購物袋。",
    effect: "結帳速度提升，排隊客人更滿意，滿意度 +1。",
    toast: "結帳速度提升，排隊客人更滿意！", satisfaction: 1 },
  { id: "serviceDesk", name: "客服櫃台", verb: "處理客服需求", zone: "checkout", x: 26.5, z: 15.9, pose: "work",
    spot: { x: 26.5, z: 16.55, y: 0, face: 0 },
    instructions: "站到客服櫃台後方，聆聽客人退換貨需求，查庫存並協助換貨。",
    effect: "客服問題解決，客人給了好評，滿意度 +2。",
    toast: "客服問題解決，客人給了好評！", satisfaction: 2 },
  { id: "staffSofa", name: "員工休息沙發", verb: "在休息區休息", zone: "staff", x: 20, z: -9.9, pose: "sit",
    spot: { x: 20, z: -11.28, y: -0.16, face: 0 },
    instructions: "坐上休息區沙發，喝杯茶放鬆肩頸，補充體力再回到賣場。",
    effect: "全體員工體力 +6，士氣提升。",
    toast: "休息一下，體力恢復了！", satisfaction: 0 },
  { id: "entranceDesk", name: "迎賓台", verb: "迎賓接待", zone: "entrance", x: -22.5, z: 15.9, pose: "stand",
    spot: { x: -22.5, z: 13.25, y: 0, face: 0 },
    instructions: "站到迎賓台後方，微笑招呼進店客人，遞上目錄與量尺並指引動線。",
    effect: "熱情迎賓，第一印象滿分，滿意度 +2。",
    toast: "熱情迎賓，客人第一印象滿分！", satisfaction: 2 },
  { id: "restaurant", name: "賣場餐廳座位區", verb: "在餐廳用餐", zone: "market", x: -7.8, z: 17.9, pose: "sit",
    spot: { x: -7.8, z: 17.35, y: -0.4, face: Math.PI },
    instructions: "先到排隊櫃檯點餐取餐，再端著餐盤到座位坐下用餐：肉丸配馬鈴薯泥與越橘果醬，吃完把餐盤放到回收台。",
    effect: "餐點美味又平價，客人逛累了補充體力，滿意度 +2。",
    toast: "餐廳用餐完成，客人更有力氣繼續逛！", satisfaction: 2 },
  { id: "restaurantCounter", name: "餐廳排隊櫃檯（點餐・取餐）", verb: "排隊點餐", zone: "market", x: -6.5, z: 18.75, pose: "stand",
    spot: { x: -6.5, z: 19.3, y: 0, face: 0 },
    instructions: "沿著紅龍排隊動線走到櫃檯前，看菜單點餐付款，餐廳服務員把餐盤放上滑軌，廚房廚師現做餐點，叫號後在取餐口端走餐盤。",
    effect: "排隊動線清楚、出餐快速，餐廳收入與滿意度上升。",
    toast: "排隊點餐完成，餐點製作中！", satisfaction: 1 },
  { id: "restaurantKitchen", name: "餐廳廚房（廚師工作區）", verb: "進廚房烹調", zone: "market", x: -10.6, z: 19.3, pose: "work",
    spot: { x: -8.6, z: 20.8, y: 0, face: 0 },
    instructions: "站在廚房爐台前煎肉丸、烤鮭魚，餐點完成後放到出餐口保溫燈下，餐廳服務員接手送到櫃檯給客人。",
    effect: "廚房現做熱騰騰餐點，出餐品質提升，滿意度 +1。",
    toast: "廚房出餐完成，香氣四溢！", satisfaction: 1 },
  { id: "securityDesk", name: "警衛巡邏站（監控螢幕）", verb: "查看監控巡邏", zone: "entrance", x: -18.6, z: 17.6, pose: "work",
    spot: { x: -18.6, z: 16.9, y: 0, face: Math.PI },
    instructions: "站在監控螢幕前查看各區畫面，留意可疑人物與扒手，協調警衛巡邏路線，維護賣場安全。",
    effect: "賣場安全有人把關，客人逛得安心，滿意度 +1。",
    toast: "監控巡查完成，賣場一切正常！", satisfaction: 1 },
  { id: "wc", name: "商場廁所 WC", verb: "使用廁所", zone: "market", x: 2.9, z: 18.6, pose: "stand",
    spot: { x: 2.9, z: 19.55, y: 0, face: Math.PI },
    instructions: "廁所在餐廳旁：男廁、女廁與無障礙廁所，內有洗手台、鏡子與烘手機。使用後請洗手並保持整潔。",
    effect: "設施乾淨方便，客人逛得更安心，滿意度 +1。",
    toast: "廁所乾淨明亮，客人很滿意！", satisfaction: 1 },
  { id: "cart", name: "購物車區", verb: "推購物車", zone: "entrance", x: -27.2, z: 18.5, pose: "work",
    spot: { x: -27.45, z: 18.5, y: 0, face: -Math.PI / 2 },
    instructions: "站在購物車列旁，把散落的推車推回定位排齊，方便客人取用。",
    effect: "購物車整理好了，取用更方便，滿意度 +1。",
    toast: "購物車整理好了，客人取用更方便！", satisfaction: 1 },
  { id: "cornerSofa", name: "L 型轉角沙發", verb: "試坐轉角沙發", zone: "living", x: -19.5, z: 5.6, pose: "sit",
    spot: { x: -19.5, z: 3.95, y: -0.16, face: 0 },
    instructions: "坐上轉角沙發的貴妃椅位置，雙腿伸直靠著扶手，感受整家人一起看電視的寬敞感。",
    effect: "轉角沙發超寬敞，客人想像全家窩在一起，滿意度 +2。",
    toast: "轉角沙發好寬敞，客人心動了！", satisfaction: 2 },
  { id: "rocking", name: "北歐搖椅", verb: "試搖搖椅", zone: "living", x: -26.2, z: -0.2, pose: "sit",
    spot: { x: -26.2, z: -1.45, y: -0.3, face: 0.3 },
    instructions: "坐上搖椅輕輕前後搖，扶手高度剛好放書和茶杯，感受放鬆的節奏。",
    effect: "搖椅節奏療癒，客人放鬆下來，滿意度 +1。",
    toast: "搖椅好療癒，客人放鬆了！", satisfaction: 1 },
  { id: "vanity", name: "梳妝台組", verb: "試用梳妝台", zone: "bedroom", x: -20.2, z: -10.2, pose: "sit",
    spot: { x: -20.2, z: -11.35, y: -0.4, face: Math.PI },
    instructions: "坐在梳妝台前照鏡子，拉開抽屜檢查收納格，試試鏡前燈的亮度。",
    effect: "梳妝台收納貼心，客人想像晨間儀式，滿意度 +1。",
    toast: "梳妝台好貼心，客人喜歡！", satisfaction: 1 },
  { id: "gamingChair", name: "電競椅", verb: "試坐電競椅", zone: "office", x: -11, z: 2.9, pose: "sit",
    spot: { x: -11, z: 1.85, y: -0.34, face: Math.PI },
    instructions: "坐上電競椅，調整腰枕與扶手，後仰 135 度感受包覆感。",
    effect: "電競椅包覆感十足，年輕客人眼睛發亮，滿意度 +2。",
    toast: "電競椅太舒服，年輕客人心動！", satisfaction: 2 },
  { id: "promoWall", name: "宣傳牆（電視・網路・廣告牌）", verb: "查看宣傳牆", zone: "entrance", x: -28.2, z: 12.6, pose: "stand",
    spot: { x: -28.6, z: 12.6, y: 0, face: -Math.PI / 2 },
    instructions: "宣傳牆展示目前的電視廣告、網路社群貼文與路邊廣告牌版面。到「宣傳」面板投放廣告，客流量會明顯增加。",
    effect: "宣傳曝光提升品牌知名度，更多客人慕名而來。",
    toast: "宣傳牆曝光中，品牌知名度上升！", satisfaction: 1 },
  { id: "wc2", name: "商場廁所 WC（第二間）", verb: "使用廁所", zone: "market", x: 6.5, z: 18.6, pose: "stand",
    spot: { x: 6.5, z: 19.55, y: 0, face: Math.PI },
    instructions: "擴建的第二間廁所：更多隔間、洗手台與親子廁所，尖峰時段不用排隊。",
    effect: "廁所不用排隊，客人逛得更安心，滿意度 +1。",
    toast: "新廁所寬敞乾淨，客人很滿意！", satisfaction: 1 },
  { id: "originHall", name: "台北創始店展示館（獨立棟）", verb: "參觀起源展示", zone: "origin", x: -15, z: -28.5, pose: "stand",
    spot: { x: -15, z: -29.2, y: 0, face: Math.PI },
    instructions: "從 1998 年的小木工坊開始：創辦人用一台鋸台和滿腔熱情做出第一張椅子。沿著時間軸牆參觀老照片、第一代商品與老工坊重現區，了解 G-Dragon FURNITURE 的創業故事。",
    effect: "客人被品牌故事感動，信任感與購買意願大幅提升，滿意度 +3。",
    toast: "參觀起源展示館，客人被故事感動了！", satisfaction: 3 },
  { id: "originProcess", name: "商品製作過程展示", verb: "了解製作過程", zone: "origin", x: -23.5, z: -34.5, pose: "stand",
    spot: { x: -23.5, z: -33.6, y: 0, face: Math.PI },
    instructions: "五道工序一字排開：原木選材 → 精準裁切 → 細緻打磨 → 組裝鎖固 → 品檢包裝。每件平板包裝家具都經過 32 道檢驗，才送到賣場讓你帶回家。",
    effect: "客人親眼看到製作過程，對品質更有信心，滿意度 +2。",
    toast: "製作過程透明公開，客人更信任了！", satisfaction: 2 },
  { id: "factoryDesign", name: "獨立製造廠・設計部", verb: "在設計部畫圖", zone: "factory", x: -16.67, z: -86.1, pose: "work",
    spot: { x: -16.67, z: -87, y: 0, face: Math.PI },
    instructions: "設計師在繪圖桌與大螢幕前畫家具設計圖、做 3D 模型與實體小模型，決定新商品的樣貌。",
    effect: "設計部推出新款式，商品吸引力上升，滿意度 +1。",
    toast: "設計部完成新設計圖！", satisfaction: 1 },
  { id: "factoryDev", name: "工廠・開發部", verb: "在開發部打樣", zone: "factory", x: -11.67, z: -86.1, pose: "work",
    spot: { x: -11.67, z: -87, y: 0, face: Math.PI },
    instructions: "開發工程師把設計圖做成樣品，測試結構強度、改良五金與材料，讓商品好組裝又耐用。",
    effect: "開發部改良結構，組裝更簡單、退貨率下降，滿意度 +1。",
    toast: "開發部打樣完成，結構更穩固！", satisfaction: 1 },
  { id: "factoryProduction", name: "工廠・生產部", verb: "在生產部裁切", zone: "factory", x: -6.67, z: -86.1, pose: "work",
    spot: { x: -6.67, z: -87, y: 0, face: Math.PI },
    instructions: "生產部用 CNC 裁切機把板材精準裁成零件，備料排產，廢料回收再利用。",
    effect: "生產部產能全開，庫存補貨更快，滿意度 +1。",
    toast: "生產部裁切完成，零件備齊！", satisfaction: 1 },
  { id: "factoryManufacturing", name: "工廠・製造部", verb: "在製造部組裝包裝", zone: "factory", x: -1.67, z: -86.1, pose: "work",
    spot: { x: -1.67, z: -87, y: 0, face: Math.PI },
    instructions: "製造部把零件組裝、鎖固、貼標籤，再打包成平板包裝，沿輸送帶送往倉庫。",
    effect: "製造部出貨順暢，賣場貨源充足，滿意度 +1。",
    toast: "製造部打包完成，平板包裝出貨！", satisfaction: 1 },
  { id: "factoryTesting", name: "工廠・測試部", verb: "在測試部做檢測", zone: "factory", x: 3.33, z: -86.1, pose: "work",
    spot: { x: 3.33, z: -87, y: 0, face: Math.PI },
    instructions: "測試部對椅子做十萬次搖晃測試、對床架做承重測試、檢測甲醛含量，不合格絕不出廠。",
    effect: "測試部嚴格把關，商品品質有保證，滿意度 +2。",
    toast: "測試通過，品質有保證！", satisfaction: 2 },
  { id: "showroomRoute", name: "樣品空間動線起點", verb: "看樣品空間動線", zone: "entrance", x: -22.5, z: 18.9, pose: "stand",
    spot: { x: -22.5, z: 19.4, y: 0, face: Math.PI },
    instructions: "基礎設計動線：先逛 ①客廳樣品空間 → ②房間樣品空間 → ③廚房樣品空間 → ④廁所樣品空間 → ⑤餐廳樣品空間，看完整套物件擺設設計，再沿藍色箭頭走到每個物件的選物區挑選，最後到清倉打折區與設計師設計款高價位區。",
    effect: "動線清楚，客人先有居家想像再選物，成交率與滿意度上升，滿意度 +2。",
    toast: "樣品空間動線：客廳→房間→廚房→廁所→餐廳→各選物區！", satisfaction: 2 },
  { id: "kidsPlay", name: "戶外兒童遊戲區", verb: "陪孩子玩遊具", zone: "entrance", x: -36, z: 32.8, pose: "stand",
    spot: { x: -36, z: 32.2, y: 0, face: Math.PI },
    instructions: "戶外圍欄兒童遊戲區有溜滑梯、鞦韆、翹翹板與搖搖馬，地面是彩色安全地墊，旁邊有家長休息長椅與遮陽傘。請家長陪同，遊具限 12 歲以下兒童使用。",
    effect: "孩子放電、家長安心逛賣場，親子客群滿意度 +3。",
    toast: "兒童遊戲區好熱鬧，家長可以安心逛了！", satisfaction: 3 },
  { id: "pickup", name: "短暫停留取貨區", verb: "掃碼快速取貨", zone: "checkout", x: 35, z: 27.4, pose: "work",
    spot: { x: 35, z: 26.9, y: 0, face: Math.PI },
    instructions: "戶外短暫停留取貨區限停 15 分鐘：把車停進黃色取貨車位，到取貨櫃台／智慧取貨櫃掃碼，員工把平板包裝推到車邊協助上車，不用再進賣場排隊。",
    effect: "取貨快速方便，開車客人滿意度 +2，倉庫出貨更順暢。",
    toast: "短暫停留取貨完成，謝謝光臨！", satisfaction: 2 },
  { id: "driveThru", name: "餐廳開車點餐・外帶得來速", verb: "開車點餐外帶", zone: "market", x: -36, z: 24.9, pose: "stand",
    spot: { x: -36, z: 25.3, y: 0, face: Math.PI },
    instructions: "不用下車：沿得來速車道先看菜單牌，在點餐機選餐付款，再開到前方取餐窗，餐廳服務員把外帶餐袋遞上車。肉丸、鮭魚、兒童餐與濃湯都能外帶。",
    effect: "外帶得來速增加餐廳收入，開車客人滿意度 +2。",
    toast: "得來速點餐完成，開到取餐窗領外帶餐！", satisfaction: 2 },
  { id: "clearance", name: "清倉打折區", verb: "挖寶清倉商品", zone: "warehouse", x: 12.5, z: 19.0, pose: "work",
    spot: { x: 12.5, z: 19.7, y: 0, face: 0 },
    instructions: "展示品、出清款與季節商品集中在清倉打折區：5 折、6 折、7 折標籤一目了然，售完為止。把清倉商品放入推車到收銀區結帳。",
    effect: "清倉挖寶人氣高，庫存周轉加快，滿意度 +2。",
    toast: "清倉打折區挖到寶了！", satisfaction: 2 },
  { id: "designer", name: "設計師設計款高價位區", verb: "欣賞設計師款", zone: "office", x: -2.2, z: 3.4, pose: "stand",
    spot: { x: -2.2, z: 2.7, y: 0, face: Math.PI },
    instructions: "設計師聯名與手工限量款陳列在高價位專區：獨立展台、聚光燈與設計師介紹牌，價格較高但工藝與用料升級，可放入推車或洽客服訂購。",
    effect: "設計師款提升品牌質感，高客單價客人滿意度 +2。",
    toast: "設計師設計款質感出眾，客人駐足欣賞！", satisfaction: 2 },
  { id: "factoryTour", name: "定期製造展示（台北獨立棟）", verb: "參加製造展示", zone: "origin", x: -15, z: -25.6, pose: "stand",
    spot: { x: -15, z: -26.2, y: 0, face: Math.PI },
    instructions: "展示館每天 10:00、14:00、18:00 定期製造展示：設計師與工廠員工在旋轉展台現場示範裁切、打磨、組裝與品檢，客人坐在觀眾席看完整製造過程並提問。只在台北創始店獨立棟舉辦。",
    effect: "親眼看製造過程，客人對品質更有信心，滿意度 +3。",
    toast: "定期製造展示開始，現場示範組裝中！", satisfaction: 3 },
  { id: "designStudio", name: "投稿設計・客製化服務台（台北獨立棟）", verb: "投稿設計客製化", zone: "origin", x: -4, z: -28.3, pose: "work",
    spot: { x: -4, z: -28.9, y: 0, face: Math.PI },
    instructions: "客人可以投稿自己的家具設計：填寫作品名稱、類別、顏色、尺寸、預算與想法，設計部審核後報價製作客製化家具，完成後通知取貨。只在台北創始店展示館獨立棟受理。",
    effect: "客製化服務讓客人參與設計，品牌忠誠度與滿意度 +3。",
    toast: "投稿設計已送交設計部審核！", satisfaction: 3 },
  { id: "bossOffice", name: "G-Dragon 老闆專屬辦公室", verb: "在老闆辦公室簽核決策", zone: "hq", x: -36.5, z: 11.73, pose: "stand",
    spot: { x: -36.5, z: 10.83, y: 0, face: Math.PI },
    instructions: "總部東北角的專屬辦公室：黑金大辦公桌、雛菊藝術牆、會客沙發與小型會議桌。老闆在這裡看全公司報表、簽核新品與分店拓展，窗外就是台北創始店。",
    effect: "老闆親自坐鎮總部，八部門士氣大振，滿意度 +2。",
    toast: "老闆專屬辦公室：全公司報表與待簽核文件都在桌上。", satisfaction: 2 },
  { id: "hqRd", name: "總部・研發部", verb: "巡視研發部", zone: "hq", x: -47.5, z: 11.4, pose: "work",
    spot: { x: -47.5, z: 10.5, y: 0, face: Math.PI },
    instructions: "研發部 6 人 Google 扁平小隊開放協作區（固定班 9-18）：OKR 白板牆、原型實驗桌與材料樣本，20% 創新時間做新品與結構創新。",
    effect: "研發進度推進，商品力上升，滿意度 +1。",
    toast: "研發部：新材料樣本測試中。", satisfaction: 1 },
  { id: "hqDesign", name: "總部・設計部", verb: "巡視設計部", zone: "hq", x: -43.83, z: 11.4, pose: "work",
    spot: { x: -43.83, z: 10.5, y: 0, face: Math.PI },
    instructions: "設計部 6 人 Google 扁平小隊開放工作室（固定班 9-18）：設計衝刺評圖區、雛菊花牆與色票牆，統籌 GD 系列企業識別與商品／店面設計。",
    effect: "GD 系列設計更新，品牌質感上升，滿意度 +1。",
    toast: "設計部：新一季雛菊系列打樣中。", satisfaction: 1 },
  { id: "hqBusiness", name: "總部・事業部", verb: "巡視事業部", zone: "hq", x: -40.17, z: 11.4, pose: "work",
    spot: { x: -40.17, z: 10.5, y: 0, face: Math.PI },
    instructions: "事業部 6 人 Apple 功能型分區（固定班 9-18）：專家直屬老闆，全球 50 家分店布局戰情牆與保密會議角，管開店里程碑與投資回收。",
    effect: "事業企劃推進，全球布局更完整，滿意度 +1。",
    toast: "事業部：下一家分店選址評估中。", satisfaction: 1 },
  { id: "hqOps", name: "總部・營運部", verb: "巡視營運部", zone: "hq", x: -47.5, z: 14.73, pose: "work",
    spot: { x: -47.5, z: 13.83, y: 0, face: Math.PI },
    instructions: "營運部 6 人 Apple 功能型分區（固定班 9-18）：1 位主管＋1 位數據規劃師＋4 位營運專家，物流調度大螢幕與數據分析牆即時顯示各分店營運、客流歸因與陸運／空運／貨櫃狀態；數據規劃師每日打烊產出營運報告、每週結算產出人事編制報告（依各店盈利建議需求員工），在「營運儀表板」查看並一鍵重新編排人事。",
    effect: "營運督導與數據分析完成，客流增減原因已記錄，滿意度 +1。",
    toast: "營運部數據規劃師：今日客流與營收分析中，每日報告與每週人事編制報告在營運儀表板。", satisfaction: 1 },
  { id: "hqAccounting", name: "總部・會計部", verb: "巡視會計部", zone: "hq", x: -36.5, z: 14.73, pose: "work",
    spot: { x: -36.5, z: 13.83, y: 0, face: Math.PI },
    instructions: "會計部 6 人 Apple 功能型安靜分區（固定班 9-18）：雙人覆核、保密檔案櫃與結算專注桌，守住每週結算與人事／運營成本品質。",
    effect: "財務稽核完成，帳目清楚，滿意度 +1。",
    toast: "會計部：本週結算核對中。", satisfaction: 1 },
  { id: "hqService", name: "總部・客服部", verb: "巡視客服部", zone: "hq", x: -47.5, z: 17.4, pose: "work",
    spot: { x: -47.5, z: 16.5, y: 0, face: Math.PI },
    instructions: "客服部 6 人 Apple 功能型隔音客服艙，唯一輪班部門覆蓋 9-21（3 人 9-18＋3 人 12-21）：耳機工位與客訴追蹤牆，售後案件逐件回訪。",
    effect: "全球客服回訪完成，客人信心上升，滿意度 +2。",
    toast: "客服部：全球客訴追蹤中。", satisfaction: 2 },
  { id: "hqSales", name: "總部・業務部", verb: "巡視業務部", zone: "hq", x: -36.5, z: 17.4, pose: "work",
    spot: { x: -36.5, z: 16.5, y: 0, face: Math.PI },
    instructions: "業務部 6 人 Apple 功能型分區（固定班 9-18）：目標直達老闆，客戶提案桌與代言海報牆，管企業訂單與代言轉換。",
    effect: "企業團購訂單推進，營收上升，滿意度 +1。",
    toast: "業務部：企業客戶提案中。", satisfaction: 1 },
  { id: "hqPr", name: "總部・公關新聞部", verb: "巡視公關新聞部", zone: "hq", x: -44.67, z: 13.43, pose: "work",
    spot: { x: -44.67, z: 12.6, y: 0, face: Math.PI },
    instructions: "公關新聞部 6 人 Apple 功能型媒體區（固定班 9-18）：新聞發布牆、輿情監測大螢幕與記者會背景牆。發布股票正面消息吸引投資人認購，負面消息出現時在期限內澄清、道歉補償或召開記者會處理，操作在「總部企業管理」或「公司上市上櫃」。",
    effect: "輿情監測完成，公司聲譽與投資人信心上升，滿意度 +1。",
    toast: "公關新聞部：輿情監測中，正面消息與負面危機都在掌握中。", satisfaction: 1 },
  { id: "deliveryService", name: "網上購物・現場購物送貨到付服務區", verb: "辦理送貨服務", zone: "checkout", x: 26.5, z: 19.1, pose: "work",
    spot: { x: 26.5, z: 19.1, y: 0, face: 0 },
    instructions: "收銀出口旁的送貨服務區：網上購物訂單在這裡核對出貨，現場購物也能改成送貨到府、貨到付款（COD），不用自己扛平板包裝回家。櫃台旁有網上購物自助機與待送包裹架，訂單由貨車司機從出口旁的送貨暫存倉庫裝車出發。",
    effect: "送貨服務讓大件家具更好買，滿意度 +2，送貨訂單收入進每週結算。",
    toast: "送貨服務區：網上購物與現場送貨到付都可辦理！", satisfaction: 2 },
  { id: "deliveryWarehouse", name: "送貨暫存倉庫（出口旁獨棟）", verb: "查看送貨倉庫與貨車", zone: "checkout", x: 42, z: 20.6, pose: "stand",
    spot: { x: 42, z: 20.6, y: 0, face: Math.PI },
    instructions: "出口旁的獨棟送貨暫存倉庫：網上購物與現場送貨到付的包裹先暫存在這裡的貨架與籠車，貨車司機依訂單裝上印有 G-Dragon FURNITURE 企業商標的貨車（共 4 台）出發送貨到府，貨到付款的訂單在門口收款簽收。",
    effect: "暫存倉庫＋商標貨車車隊讓送貨更快更可靠，滿意度 +2。",
    toast: "送貨暫存倉庫：4 台商標貨車待命中！", satisfaction: 2 },
];

// Furniture group origins (scene.ts) used as expansion anchors.
const INTERACTABLE_ANCHORS: Record<string, [number, number]> = {
  sofa: [-23, 0.2], armchair: [-18.5, -4.6], bed: [-23, -14.6],
  wardrobe: [-18.2, -20.9], duvet: [-27.6, -20.9], kitchen: [-10.6, -21.1],
  dining: [-7.3, -12.15], kidsbed: [3.6, -14.9], plush: [4.4, -19.5],
  desk: [-8, -1.05], shelf: [-13.9, -4.4], bathtub: [4.5, -4.4],
  mirror: [11, -6.05], lamp: [22.5, -4.6], plant: [24.5, 2.9],
  marketShelf: [-7.5, 10.8], warehousePick: [7.5, 10.0],
  checkoutDesk: [22.2, 11.6], serviceDesk: [26.5, 17.6],
  staffSofa: [20, -11.4], entranceDesk: [-22.5, 14.2],
  restaurant: [-7.8, 16.2], restaurantCounter: [-6.0, 20.0],
  restaurantKitchen: [-8.3, 21.45], securityDesk: [-18.6, 16.1],
  wc: [2.9, 20.9], cart: [-28.4, 19.5],
  cornerSofa: [-19.5, 3.8], rocking: [-26.2, -1.6], vanity: [-20.2, -12.4],
  gamingChair: [-11, 1.85], promoWall: [-29.4, 12.6], wc2: [6.5, 20.9],
  originHall: [-15, -30], originProcess: [-23.5, -35.5],
  factoryDesign: [-16.67, -87], factoryDev: [-11.67, -87],
  factoryProduction: [-6.67, -87], factoryManufacturing: [-1.67, -87],
  factoryTesting: [3.33, -87],
  showroomRoute: [-22.5, 19.4], kidsPlay: [-36, 32.2], pickup: [35, 26.9],
  driveThru: [-36, 25.3], clearance: [12.5, 19.7], designer: [-2.2, 2.7],
  factoryTour: [-15, -26.2], designStudio: [-4, -28.9],
  deliveryService: [26.5, 20.4], deliveryWarehouse: [42, 14],
  bossOffice: [-36.5, 10.83], hqRd: [-47.5, 10.5], hqDesign: [-43.83, 10.5],
  hqBusiness: [-40.17, 10.5], hqOps: [-47.5, 13.83], hqAccounting: [-36.5, 13.83],
  hqService: [-47.5, 16.5], hqSales: [-36.5, 16.5], hqPr: [-44.67, 12.6],
};
export const INTERACTABLES: Interactable[] = RAW_INTERACTABLES.map((it) => {
  const [ax, az] = INTERACTABLE_ANCHORS[it.id] ?? [it.x, it.z];
  const tx = (x: number) => ax * MAP_SCALE + (x - ax);
  const tz = (z: number) => az * MAP_SCALE + (z - az);
  return {
    ...it,
    x: tx(it.x), z: tz(it.z),
    spot: { ...it.spot, x: tx(it.spot.x), z: tz(it.spot.z) },
  };
});

export interface Upgrade {
  id: string;
  name: string;
  desc: string;
  baseCost: number;
  maxLevel: number;
  icon: string;
}
export const UPGRADES: Upgrade[] = [
  { id: "expand", name: "擴大賣場", desc: "每級讓現場每分鐘多 1 人進店（受宣傳、天氣等加成）", baseCost: 15000, maxLevel: 5, icon: "expand" },
  { id: "showroom", name: "展示間升級", desc: "展示間更漂亮，滿意度與成交率上升", baseCost: 10000, maxLevel: 5, icon: "sofa" },
  { id: "variety", name: "增加商品種類", desc: "引進更多商品，客單價上升", baseCost: 12000, maxLevel: 5, icon: "boxes" },
  { id: "ads", name: "廣告宣傳", desc: "每級讓現場每分鐘多 1.4 人進店（受宣傳、天氣等加成）", baseCost: 8000, maxLevel: 5, icon: "megaphone" },
  { id: "training", name: "員工培訓", desc: "服務品質上升，員工體力消耗變慢", baseCost: 9000, maxLevel: 5, icon: "graduation" },
  { id: "selfcheckout", name: "自助結帳機", desc: "每級每分鐘多結帳 2 人、多開 1 條收銀線，滿意度上升", baseCost: 11000, maxLevel: 3, icon: "scan" },
];

export type WeatherKind = "sunny" | "cloudy" | "rain" | "snow" | "fog";
export const WEATHER_LABEL: Record<WeatherKind, string> = {
  sunny: "晴天・太陽", cloudy: "多雲", rain: "下雨", snow: "下雪", fog: "起霧",
};
export interface Branch {
  id: string;
  city: string;
  country: string;
  region: "台灣" | "亞洲" | "歐洲" | "大洋洲" | "美洲" | "中東・非洲";
  cost: number;
  reqLevel: number;
  dailyIncome: number;
  style: string;    // 當地城市風格佈置
  accent: string;   // 分店主題色
  secondary: string; // 裝潢輔助色（靠枕、旗幟、地毯）
  wall: string;     // 主題陳列背牆色
  decor: string;    // 店內裝潢說明
  landmark: string; // 廣場地標
  climate: string;  // 當地氣候風貌
  baseTemp: number; // 氣溫基準（顯示用，隨時段與天氣變化）
  weathers: WeatherKind[]; // 當地常見天氣（重複出現代表機率較高）
}
export const BRANCHES: Branch[] = [
  // ---- 全球 50 家：台灣3・東亞8・東南亞南亞5・中東2・歐洲14・北美8・拉美2・大洋洲5・補強3 ----
  { id: "taipei", city: "台北", country: "台灣", region: "台灣", cost: 0, reqLevel: 1, dailyIncome: 4000, style: "台北明亮夜市風・紅磚燈籠與雛菊", accent: "#e11d48", secondary: "#f59e0b", wall: "#7f1d2d", decor: "奶油紅磚背牆＋燈籠串＋雛菊花牆", landmark: "台北101", climate: "盆地潮濕多雨，午後常有陣雨", baseTemp: 26, weathers: ["cloudy", "rain", "sunny", "rain", "cloudy"] },
  { id: "taichung", city: "台中", country: "台灣", region: "台灣", cost: 60000, reqLevel: 2, dailyIncome: 4500, style: "台中藝文綠園道風・白色曲面", accent: "#0ea5e9", secondary: "#84cc16", wall: "#e0f2fe", decor: "白色曲面背牆＋綠園道植栽牆", landmark: "台中國家歌劇院", climate: "中部晴朗溫和，少雨多陽光", baseTemp: 27, weathers: ["sunny", "sunny", "cloudy", "sunny"] },
  { id: "kaohsiung", city: "高雄", country: "台灣", region: "台灣", cost: 90000, reqLevel: 3, dailyIncome: 6000, style: "高雄港都海洋風・海藍與貨櫃色", accent: "#0891b2", secondary: "#f97316", wall: "#164e63", decor: "貨櫃色塊背牆＋港灣船錨裝飾", landmark: "85大樓與港灣", climate: "南部炎熱晴朗，海風徐徐", baseTemp: 30, weathers: ["sunny", "sunny", "sunny", "cloudy", "rain"] },
  { id: "tokyo", city: "東京", country: "日本", region: "亞洲", cost: 180000, reqLevel: 4, dailyIncome: 12000, style: "東京櫻花和風・鳥居紅與櫻粉", accent: "#ec4899", secondary: "#dc2626", wall: "#fdf2f8", decor: "櫻粉背牆＋鳥居門框＋和紙燈籠", landmark: "鳥居與櫻花", climate: "四季分明，冬日偶有初雪", baseTemp: 18, weathers: ["sunny", "cloudy", "rain", "snow", "cloudy"] },
  { id: "osaka", city: "大阪", country: "日本", region: "亞洲", cost: 200000, reqLevel: 4, dailyIncome: 12500, style: "大阪城下町風・金鯱與淺綠瓦", accent: "#15803d", secondary: "#eab308", wall: "#14532d", decor: "淺綠瓦紋背牆＋金鯱裝飾＋雛菊招牌", landmark: "大阪城天守閣", climate: "瀨戶內海氣候，溫暖少雨", baseTemp: 20, weathers: ["sunny", "cloudy", "sunny", "rain"] },
  { id: "seoul", city: "首爾", country: "韓國", region: "亞洲", cost: 220000, reqLevel: 5, dailyIncome: 14000, style: "首爾韓屋宮殿風・丹青彩繪", accent: "#059669", secondary: "#b45309", wall: "#ecfdf5", decor: "丹青彩繪背牆＋韓屋木格窗", landmark: "景福宮屋簷", climate: "冬季嚴寒多雪，夏季悶熱", baseTemp: 12, weathers: ["snow", "sunny", "cloudy", "snow", "rain"] },
  { id: "busan", city: "釜山", country: "韓國", region: "亞洲", cost: 280000, reqLevel: 6, dailyIncome: 18000, style: "釜山港都風・海藍與彩色村屋", accent: "#0284c7", secondary: "#f472b6", wall: "#0c4a6e", decor: "甘川洞彩色屋背牆＋海浪紋地毯", landmark: "廣安大橋", climate: "海洋性氣候，夏涼冬暖，海風常吹", baseTemp: 15, weathers: ["sunny", "cloudy", "rain", "sunny", "fog"] },
  { id: "hongkong", city: "香港", country: "香港", region: "亞洲", cost: 260000, reqLevel: 5, dailyIncome: 16000, style: "香港維港明亮風・天際線與叮叮車", accent: "#7c3aed", secondary: "#06b6d4", wall: "#1e1b4b", decor: "奶油白背牆＋維港天際線＋叮叮車模型", landmark: "維多利亞港天際線", climate: "亞熱帶潮濕，春霧夏雨", baseTemp: 27, weathers: ["fog", "rain", "cloudy", "sunny", "rain"] },
  { id: "shanghai", city: "上海", country: "中國", region: "亞洲", cost: 290000, reqLevel: 6, dailyIncome: 17500, style: "上海外灘摩登風・石庫門與粉金", accent: "#db2777", secondary: "#f59e0b", wall: "#500724", decor: "石庫門淺磚牆＋外灘粉金燈牌", landmark: "東方明珠塔", climate: "江海交會，梅雨與霧日多", baseTemp: 21, weathers: ["fog", "cloudy", "rain", "sunny", "cloudy"] },
  { id: "beijing", city: "北京", country: "中國", region: "亞洲", cost: 340000, reqLevel: 7, dailyIncome: 21000, style: "北京胡同京味・朱紅與琉璃黃", accent: "#b91c1c", secondary: "#f59e0b", wall: "#450a0a", decor: "朱紅宮牆背牆＋琉璃瓦紋＋胡同灰磚", landmark: "天壇祈年殿", climate: "大陸性氣候，冬寒夏熱，春有風沙", baseTemp: 13, weathers: ["sunny", "cloudy", "snow", "fog", "sunny"] },
  { id: "nagoya", city: "名古屋", country: "日本", region: "亞洲", cost: 270000, reqLevel: 6, dailyIncome: 18500, style: "名古屋城下町風・金鯱與味噌棕", accent: "#b45309", secondary: "#0ea5e9", wall: "#451a03", decor: "金鯱圖騰背牆＋城下町木格窗＋雛菊招牌", landmark: "名古屋城金鯱", climate: "太平洋側氣候，夏熱冬晴，偶有初雪", baseTemp: 17, weathers: ["sunny", "cloudy", "rain", "sunny", "snow"] },
  { id: "singapore", city: "新加坡", country: "新加坡", region: "亞洲", cost: 420000, reqLevel: 8, dailyIncome: 23000, style: "新加坡花園城市風・超級樹綠", accent: "#16a34a", secondary: "#f472b6", wall: "#052e16", decor: "垂直花園背牆＋超級樹燈飾", landmark: "濱海灣超級樹", climate: "赤道花園城市，晴雨交替", baseTemp: 31, weathers: ["sunny", "rain", "sunny", "cloudy", "rain"] },
  { id: "bangkok", city: "曼谷", country: "泰國", region: "亞洲", cost: 320000, reqLevel: 6, dailyIncome: 18500, style: "曼谷大皇宮金碧風・金塔與泰絲", accent: "#d97706", secondary: "#be123c", wall: "#451a03", decor: "金箔背牆＋泰絲靠枕＋尖塔裝飾", landmark: "大皇宮金塔", climate: "熱帶炎熱，雨季午後雷陣雨", baseTemp: 33, weathers: ["sunny", "rain", "sunny", "rain", "cloudy"] },
  { id: "kualalumpur", city: "吉隆坡", country: "馬來西亞", region: "亞洲", cost: 350000, reqLevel: 7, dailyIncome: 20000, style: "吉隆坡雙子星風・銀塔與熱帶綠", accent: "#0f766e", secondary: "#94a3b8", wall: "#042f2e", decor: "銀灰塔紋背牆＋熱帶植物牆", landmark: "雙子星塔", climate: "赤道多雨，幾乎天天下午陣雨", baseTemp: 32, weathers: ["rain", "sunny", "rain", "cloudy", "rain"] },
  { id: "jakarta", city: "雅加達", country: "印尼", region: "亞洲", cost: 360000, reqLevel: 7, dailyIncome: 22000, style: "雅加達熱帶都會風・蠟染與金", accent: "#b45309", secondary: "#0f766e", wall: "#451a03", decor: "蠟染圖騰背牆＋熱帶植栽牆", landmark: "民族紀念塔 Monas", climate: "赤道熱帶，全年炎熱，雨季午後雷陣雨", baseTemp: 28, weathers: ["sunny", "rain", "cloudy", "rain", "sunny"] },
  { id: "mumbai", city: "孟買", country: "印度", region: "亞洲", cost: 420000, reqLevel: 8, dailyIncome: 25000, style: "孟買寶萊塢風・孔雀藍與金盞花", accent: "#0e7490", secondary: "#f59e0b", wall: "#164e63", decor: "寶萊塢海報背牆＋孔雀羽紋＋金盞花串", landmark: "印度門", climate: "熱帶季風，雨季豪雨，冬季溫暖乾燥", baseTemp: 28, weathers: ["sunny", "rain", "sunny", "cloudy", "rain"] },
  { id: "dubai", city: "杜拜", country: "阿聯酋", region: "中東・非洲", cost: 900000, reqLevel: 11, dailyIncome: 46000, style: "杜拜沙漠奢華風・金與午夜藍", accent: "#d97706", secondary: "#1e3a5f", wall: "#1c1917", decor: "沙漠金背牆＋阿拉伯幾何紋＋棕櫚剪影", landmark: "哈里發塔", climate: "沙漠氣候，夏季酷熱，冬季溫暖晴朗", baseTemp: 31, weathers: ["sunny", "sunny", "sunny", "cloudy", "fog"] },
  { id: "doha", city: "多哈", country: "卡達", region: "中東・非洲", cost: 920000, reqLevel: 11, dailyIncome: 47500, style: "多哈海灣奢華風・珍珠白與海灣藍", accent: "#7c2d4e", secondary: "#38bdf8", wall: "#500724", decor: "伊斯蘭幾何背牆＋珍珠光澤地毯", landmark: "伊斯蘭藝術博物館", climate: "沙漠氣候，夏季酷熱，冬季溫暖晴朗", baseTemp: 30, weathers: ["sunny", "sunny", "sunny", "cloudy", "fog"] },
  { id: "paris", city: "巴黎", country: "法國", region: "歐洲", cost: 680000, reqLevel: 9, dailyIncome: 36000, style: "巴黎法式浪漫風・奶油金", accent: "#d97706", secondary: "#fbcfe8", wall: "#fffbeb", decor: "奶油金背牆＋法式雕花線板＋咖啡座", landmark: "艾菲爾鐵塔", climate: "溫帶海洋性，春日多晴偶陣雨", baseTemp: 17, weathers: ["sunny", "cloudy", "rain", "sunny", "cloudy"] },
  { id: "london", city: "倫敦", country: "英國", region: "歐洲", cost: 600000, reqLevel: 9, dailyIncome: 32000, style: "倫敦英倫風・紅色電話亭", accent: "#dc2626", secondary: "#1e3a5f", wall: "#450a0a", decor: "磚紅背牆＋電話亭門框＋格紋地毯", landmark: "大笨鐘", climate: "海洋性氣候，陰雨與霧都聞名", baseTemp: 14, weathers: ["rain", "fog", "cloudy", "rain", "cloudy"] },
  { id: "berlin", city: "柏林", country: "德國", region: "歐洲", cost: 800000, reqLevel: 10, dailyIncome: 41000, style: "柏林布蘭登堡風・砂岩與熊紋", accent: "#57534e", secondary: "#f59e0b", wall: "#e7e5e4", decor: "砂岩柱廊背牆＋柏林熊圖騰", landmark: "布蘭登堡門", climate: "大陸性氣候，冬季寒冷飄雪", baseTemp: 11, weathers: ["snow", "cloudy", "rain", "sunny", "cloudy"] },
  { id: "munich", city: "慕尼黑", country: "德國", region: "歐洲", cost: 900000, reqLevel: 11, dailyIncome: 46000, style: "慕尼黑啤酒節風・巴伐利亞藍白菱格", accent: "#0284c7", secondary: "#f8fafc", wall: "#0c4a6e", decor: "藍白菱格背牆＋新市政廳尖塔圖騰", landmark: "新市政廳鐘樓", climate: "阿爾卑斯山麓，冬季多雪，夏日啤酒花園", baseTemp: 11, weathers: ["snow", "cloudy", "sunny", "rain", "snow"] },
  { id: "rome", city: "羅馬", country: "義大利", region: "歐洲", cost: 880000, reqLevel: 11, dailyIncome: 44000, style: "羅馬古城風・洞石與赭紅", accent: "#b45309", secondary: "#78716c", wall: "#fef3c7", decor: "洞石拱門背牆＋橄欖枝裝飾", landmark: "羅馬競技場", climate: "地中海氣候，陽光燦爛少雨", baseTemp: 22, weathers: ["sunny", "sunny", "sunny", "cloudy", "rain"] },
  { id: "milan", city: "米蘭", country: "義大利", region: "歐洲", cost: 880000, reqLevel: 11, dailyIncome: 45500, style: "米蘭時尚之都風・大理石白與黑", accent: "#17171c", secondary: "#db2777", wall: "#27272a", decor: "大理石紋背牆＋時尚秀場燈帶", landmark: "米蘭大教堂", climate: "濕潤亞熱帶，夏熱冬霧，春秋宜人", baseTemp: 14, weathers: ["cloudy", "fog", "sunny", "rain", "cloudy"] },
  { id: "barcelona", city: "巴塞隆納", country: "西班牙", region: "歐洲", cost: 960000, reqLevel: 11, dailyIncome: 47000, style: "巴塞隆納高第風・馬賽克碎瓷", accent: "#0891b2", secondary: "#f97316", wall: "#ecfeff", decor: "馬賽克碎瓷背牆＋波浪曲線家具", landmark: "聖家堂尖塔", climate: "地中海陽光，海風溫暖", baseTemp: 23, weathers: ["sunny", "sunny", "cloudy", "sunny", "rain"] },
  { id: "madrid", city: "馬德里", country: "西班牙", region: "歐洲", cost: 820000, reqLevel: 10, dailyIncome: 43000, style: "馬德里皇城風・赭紅與皇家金", accent: "#b91c1c", secondary: "#f59e0b", wall: "#450a0a", decor: "皇城石牆背牆＋佛朗明哥紅簾", landmark: "太陽門與熊抱樹莓樹", climate: "大陸性地中海，夏熱冬寒，日照充足", baseTemp: 16, weathers: ["sunny", "sunny", "cloudy", "rain", "sunny"] },
  { id: "vienna", city: "維也納", country: "奧地利", region: "歐洲", cost: 1050000, reqLevel: 12, dailyIncome: 50000, style: "維也納音樂之都風・宮廷金與酒紅", accent: "#881337", secondary: "#eab308", wall: "#4c0519", decor: "酒紅絲絨背牆＋金色音符線板", landmark: "普拉特摩天輪", climate: "多瑙河畔，冬季多雪寒冷", baseTemp: 12, weathers: ["snow", "sunny", "cloudy", "snow", "rain"] },
  { id: "copenhagen", city: "哥本哈根", country: "丹麥", region: "歐洲", cost: 1240000, reqLevel: 13, dailyIncome: 56000, style: "哥本哈根新港風・彩色港屋", accent: "#0284c7", secondary: "#f43f5e", wall: "#f0f9ff", decor: "新港彩色屋背牆＋北歐原木家具", landmark: "新港彩色港屋", climate: "北海海風，陰晴多變", baseTemp: 12, weathers: ["cloudy", "rain", "sunny", "fog", "cloudy"] },
  { id: "stockholm", city: "斯德哥爾摩", country: "瑞典", region: "歐洲", cost: 1350000, reqLevel: 13, dailyIncome: 60000, style: "斯德哥爾摩北歐風・磚紅市政廳", accent: "#9f1239", secondary: "#0f766e", wall: "#fff1f2", decor: "磚紅背牆＋北歐極簡原木＋金冠裝飾", landmark: "市政廳金冠塔", climate: "北歐冬季漫長多雪，夏日白夜", baseTemp: 8, weathers: ["snow", "snow", "sunny", "cloudy", "rain"] },
  { id: "amsterdam", city: "阿姆斯特丹", country: "荷蘭", region: "歐洲", cost: 740000, reqLevel: 10, dailyIncome: 39000, style: "阿姆斯特丹運河風・彩色山牆屋", accent: "#ea580c", secondary: "#0ea5e9", wall: "#431407", decor: "運河屋山牆背牆＋鬱金香花箱", landmark: "運河彩色山牆屋", climate: "低地多風多雨，運河霧氣", baseTemp: 13, weathers: ["rain", "cloudy", "fog", "rain", "sunny"] },
  { id: "zurich", city: "蘇黎世", country: "瑞士", region: "歐洲", cost: 980000, reqLevel: 12, dailyIncome: 49000, style: "蘇黎世湖畔風・瑞士紅與湖藍", accent: "#dc2626", secondary: "#0284c7", wall: "#450a0a", decor: "老城石牆背牆＋湖畔木棧道紋", landmark: "蘇黎世大教堂雙塔", climate: "溫帶海洋性，夏暖冬雪，湖區多霧", baseTemp: 10, weathers: ["cloudy", "snow", "rain", "sunny", "fog"] },
  { id: "oslo", city: "奧斯陸", country: "挪威", region: "歐洲", cost: 1280000, reqLevel: 13, dailyIncome: 58000, style: "奧斯陸峽灣風・北歐白與峽灣藍", accent: "#0369a1", secondary: "#dc2626", wall: "#082f49", decor: "峽灣波浪背牆＋歌劇院斜面白屋頂圖騰", landmark: "奧斯陸歌劇院", climate: "北歐峽灣，冬季漫長多雪，夏日白夜", baseTemp: 7, weathers: ["snow", "snow", "cloudy", "sunny", "rain"] },
  { id: "newyork", city: "紐約", country: "美國", region: "美洲", cost: 1500000, reqLevel: 14, dailyIncome: 68000, style: "紐約都會風・摩天樓灰金", accent: "#f59e0b", secondary: "#64748b", wall: "#1c1917", decor: "摩天樓剪影背牆＋黃銅燈飾", landmark: "曼哈頓天際線", climate: "四季鮮明，冬季暴雪夏季雷雨", baseTemp: 16, weathers: ["sunny", "snow", "rain", "cloudy", "sunny"] },
  { id: "losangeles", city: "洛杉磯", country: "美國", region: "美洲", cost: 1400000, reqLevel: 13, dailyIncome: 64000, style: "洛杉磯好萊塢風・棕櫚與星光金", accent: "#d97706", secondary: "#ec4899", wall: "#451a03", decor: "好萊塢星光大道背牆＋棕櫚剪影", landmark: "好萊塢標誌山", climate: "地中海氣候，全年陽光，夏乾冬雨", baseTemp: 19, weathers: ["sunny", "sunny", "sunny", "cloudy", "fog"] },
  { id: "sanfrancisco", city: "舊金山", country: "美國", region: "美洲", cost: 1450000, reqLevel: 13, dailyIncome: 66000, style: "舊金山金門風・國際橘與霧灰", accent: "#ea580c", secondary: "#64748b", wall: "#431407", decor: "金門大橋剪影背牆＋維多利亞彩色屋", landmark: "金門大橋", climate: "海洋性氣候，夏日霧涼，秋日最晴朗", baseTemp: 15, weathers: ["fog", "sunny", "cloudy", "fog", "sunny"] },
  { id: "seattle", city: "西雅圖", country: "美國", region: "美洲", cost: 1250000, reqLevel: 12, dailyIncome: 57000, style: "西雅圖翡翠城風・常綠松與咖啡棕", accent: "#166534", secondary: "#b45309", wall: "#052e16", decor: "常綠松林背牆＋太空針塔圖騰＋咖啡香氛區", landmark: "太空針塔", climate: "太平洋西北，多雲細雨，夏季晴朗宜人", baseTemp: 12, weathers: ["rain", "cloudy", "rain", "sunny", "fog"] },
  { id: "chicago", city: "芝加哥", country: "美國", region: "美洲", cost: 1200000, reqLevel: 12, dailyIncome: 56000, style: "芝加哥摩天風・湖藍與建築灰", accent: "#0284c7", secondary: "#64748b", wall: "#0c4a6e", decor: "摩天樓剪影背牆＋雲門銀豆圖騰", landmark: "雲門（銀豆）", climate: "大陸性氣候，冬季嚴寒多雪，夏季溫暖", baseTemp: 11, weathers: ["snow", "cloudy", "sunny", "rain", "snow"] },
  { id: "toronto", city: "多倫多", country: "加拿大", region: "美洲", cost: 1100000, reqLevel: 12, dailyIncome: 53000, style: "多倫多湖濱風・楓葉紅與湖藍", accent: "#dc2626", secondary: "#0284c7", wall: "#450a0a", decor: "楓葉圖騰背牆＋湖濱天際線", landmark: "CN 塔", climate: "大陸性氣候，冬季寒冷多雪，夏季溫暖", baseTemp: 9, weathers: ["snow", "cloudy", "sunny", "rain", "snow"] },
  { id: "vancouver", city: "溫哥華", country: "加拿大", region: "美洲", cost: 1050000, reqLevel: 12, dailyIncome: 51000, style: "溫哥華山海風・雪松綠與海藍", accent: "#0f766e", secondary: "#38bdf8", wall: "#042f2e", decor: "雪松木紋背牆＋帆船白屋頂圖騰", landmark: "加拿大廣場帆船建築", climate: "海洋性氣候，冬季多雨，夏季涼爽晴朗", baseTemp: 11, weathers: ["rain", "cloudy", "rain", "sunny", "fog"] },
  { id: "boston", city: "波士頓", country: "美國", region: "美洲", cost: 1300000, reqLevel: 13, dailyIncome: 59000, style: "波士頓學術港灣風・紅磚與常春藤綠", accent: "#9a3412", secondary: "#166534", wall: "#431407", decor: "紅磚背牆＋自由之路紅線地毯", landmark: "扎基姆橋", climate: "四季分明，冬季多雪，秋日楓紅", baseTemp: 12, weathers: ["snow", "sunny", "cloudy", "rain", "snow"] },
  { id: "mexicocity", city: "墨西哥城", country: "墨西哥", region: "美洲", cost: 950000, reqLevel: 11, dailyIncome: 47000, style: "墨西哥城彩繪風・墨西哥粉與仙人掌綠", accent: "#db2777", secondary: "#16a34a", wall: "#500724", decor: "彩色紙剪背牆＋仙人掌圖騰", landmark: "獨立天使紀念柱", climate: "高原氣候，四季如春，雨季午後陣雨", baseTemp: 17, weathers: ["sunny", "cloudy", "rain", "sunny", "cloudy"] },
  { id: "saopaulo", city: "聖保羅", country: "巴西", region: "美洲", cost: 1000000, reqLevel: 12, dailyIncome: 50000, style: "聖保羅都會森巴風・巴西綠與黃", accent: "#16a34a", secondary: "#eab308", wall: "#052e16", decor: "保利斯塔大道背牆＋街頭塗鴉牆", landmark: "聖保羅大教堂", climate: "濕潤亞熱帶，夏雨冬乾，氣溫溫和", baseTemp: 20, weathers: ["sunny", "rain", "cloudy", "sunny", "rain"] },
  { id: "sydney", city: "雪梨", country: "澳洲", region: "大洋洲", cost: 480000, reqLevel: 8, dailyIncome: 26000, style: "雪梨海港風・帆形白與海藍", accent: "#0284c7", secondary: "#f8fafc", wall: "#0c4a6e", decor: "帆形白背牆＋海港藍地毯", landmark: "雪梨歌劇院", climate: "南半球陽光充足，海港微風", baseTemp: 24, weathers: ["sunny", "sunny", "cloudy", "sunny", "rain"] },
  { id: "melbourne", city: "墨爾本", country: "澳洲", region: "大洋洲", cost: 620000, reqLevel: 9, dailyIncome: 34000, style: "墨爾本巷弄藝術風・塗鴉彩與咖啡棕", accent: "#7c3aed", secondary: "#b45309", wall: "#2e1065", decor: "巷弄塗鴉背牆＋電車綠圖騰", landmark: "弗林德斯街車站", climate: "海洋性氣候，一日四季，冬季多雨", baseTemp: 15, weathers: ["cloudy", "rain", "sunny", "cloudy", "rain"] },
  { id: "brisbane", city: "布里斯本", country: "澳洲", region: "大洋洲", cost: 560000, reqLevel: 9, dailyIncome: 31000, style: "布里斯本陽光河城風・河藍與鳳凰木紅", accent: "#0284c7", secondary: "#dc2626", wall: "#0c4a6e", decor: "布里斯本河波浪背牆＋故事橋圖騰", landmark: "故事橋", climate: "亞熱帶陽光充足，夏日午後雷陣雨", baseTemp: 25, weathers: ["sunny", "sunny", "rain", "sunny", "cloudy"] },
  { id: "perth", city: "珀斯", country: "澳洲", region: "大洋洲", cost: 540000, reqLevel: 9, dailyIncome: 30000, style: "珀斯印度洋風・海藍與野花紫", accent: "#0369a1", secondary: "#a855f7", wall: "#082f49", decor: "印度洋波浪背牆＋西澳野花圖騰", landmark: "天鵝鐘塔", climate: "地中海氣候，夏乾熱，冬溫和多雨", baseTemp: 24, weathers: ["sunny", "sunny", "sunny", "cloudy", "rain"] },
  { id: "auckland", city: "奧克蘭", country: "紐西蘭", region: "大洋洲", cost: 580000, reqLevel: 9, dailyIncome: 32000, style: "奧克蘭帆船之都風・海藍與銀蕨", accent: "#0369a1", secondary: "#cbd5e1", wall: "#082f49", decor: "銀蕨圖騰背牆＋帆船剪影", landmark: "天空塔", climate: "海洋性氣候，夏暖冬涼，雨水均勻", baseTemp: 16, weathers: ["sunny", "rain", "cloudy", "sunny", "rain"] },
  { id: "frankfurt", city: "法蘭克福", country: "德國", region: "歐洲", cost: 920000, reqLevel: 11, dailyIncome: 47000, style: "法蘭克福金融風・摩天樓銀與蘋果酒綠", accent: "#475569", secondary: "#16a34a", wall: "#1c1917", decor: "金融天際線背牆＋羅馬廣場山牆屋", landmark: "美茵塔與羅馬廣場", climate: "溫帶氣候，夏暖冬涼，美茵河畔多霧", baseTemp: 12, weathers: ["cloudy", "fog", "sunny", "rain", "cloudy"] },
  { id: "brussels", city: "布魯塞爾", country: "比利時", region: "歐洲", cost: 860000, reqLevel: 11, dailyIncome: 44500, style: "布魯塞爾歐洲之都風・大廣場金與巧克力棕", accent: "#b45309", secondary: "#17171c", wall: "#451a03", decor: "大廣場金色山牆背牆＋原子塔圖騰", landmark: "原子塔", climate: "海洋性氣候，多雲多雨，夏涼冬溫", baseTemp: 12, weathers: ["rain", "cloudy", "fog", "rain", "sunny"] },
  { id: "abudhabi", city: "阿布達比", country: "阿聯酋", region: "中東・非洲", cost: 890000, reqLevel: 11, dailyIncome: 46500, style: "阿布達比宮殿風・大理石白與金", accent: "#d97706", secondary: "#f8fafc", wall: "#451a03", decor: "清真寺拱門背牆＋大理石紋地毯", landmark: "謝赫扎耶德大清真寺", climate: "沙漠氣候，全年晴朗，冬季宜人", baseTemp: 30, weathers: ["sunny", "sunny", "sunny", "cloudy", "sunny"] },
];

// AB 版 CIS 皮膚：B 雛菊花園做主色（奶油白＋粉紅＋雛菊），A 黑金王者做精品點綴
// （黑招牌帶＋金字金邊）。每間分店再依當地城市風格自動生成專屬皮膚：
// 開新分店時以城市主題色混入 AB 版，室內與外觀同步換色，不需手動設計。
export interface BranchSkin {
  name: string;        // 皮膚名稱（自動生成）
  main: string;        // B 主色（牆面/外觀）
  pink: string;        // B 粉紅
  black: string;       // A 黑
  gold: string;        // A 金
  local: string;       // 當地城市主題色
  localSoft: string;   // 當地輔助色
  motif: string;       // 當地圖騰說明
}
export function branchSkin(b: Branch): BranchSkin {
  let h = 0;
  for (const ch of b.id) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
  const pinks = ["#f7a8c4", "#f9b8d0", "#f5a3bc", "#fbc2d4"];
  const creams = ["#fff7f0", "#fffaf3", "#fff5ee", "#fff8f1"];
  return {
    name: `${b.city}雛菊花園 × 黑金王者・${b.style.split("・")[0]}`,
    main: creams[h % creams.length]!,
    pink: pinks[h % pinks.length]!,
    black: "#17171c",
    gold: "#f5c542",
    local: b.accent,
    localSoft: b.secondary,
    motif: `雛菊花牆＋黑白條紋＋${b.landmark}地標・${b.decor}`,
  };
}

export interface RoleTaskDef {
  role: RoleId;
  title: string;
  targetId: string; // interactable id
  reward: number;
  xp: number;
}
export const ROLE_TASKS: RoleTaskDef[] = [
  { role: "boss", title: "在老闆專屬辦公室簽核新品", targetId: "bossOffice", reward: 2700, xp: 18 },
  { role: "boss", title: "巡視總部事業部全球布局", targetId: "hqBusiness", reward: 2400, xp: 16 },
  { role: "boss", title: "巡視總部研發部新品進度", targetId: "hqRd", reward: 2400, xp: 16 },
  { role: "manager", title: "巡視客廳展示間", targetId: "sofa", reward: 1800, xp: 12 },
  { role: "manager", title: "到迎賓台檢查接待", targetId: "entranceDesk", reward: 1800, xp: 12 },
  { role: "manager", title: "巡視倉庫提貨區", targetId: "warehousePick", reward: 2100, xp: 14 },
  { role: "sales", title: "向客人介紹沙發", targetId: "sofa", reward: 1500, xp: 10 },
  { role: "sales", title: "帶客人試躺床墊", targetId: "bed", reward: 1650, xp: 10 },
  { role: "sales", title: "介紹兒童房商品", targetId: "kidsbed", reward: 1500, xp: 10 },
  { role: "sales", title: "介紹燈具氛圍", targetId: "lamp", reward: 1350, xp: 9 },
  { role: "warehouse", title: "到 A-12 貨架提貨", targetId: "warehousePick", reward: 1650, xp: 11 },
  { role: "warehouse", title: "補齊生活小物貨架", targetId: "marketShelf", reward: 1500, xp: 10 },
  { role: "warehouse", title: "整理書架庫存", targetId: "shelf", reward: 1350, xp: 9 },
  { role: "cashier", title: "到收銀台幫忙結帳", targetId: "checkoutDesk", reward: 1800, xp: 12 },
  { role: "assembly", title: "組裝展示沙發", targetId: "armchair", reward: 1950, xp: 13 },
  { role: "assembly", title: "組裝衣櫃展示品", targetId: "wardrobe", reward: 1950, xp: 13 },
  { role: "assembly", title: "組裝書桌展示品", targetId: "desk", reward: 1800, xp: 12 },
  { role: "service", title: "處理退換貨需求", targetId: "serviceDesk", reward: 1800, xp: 12 },
  { role: "service", title: "在迎賓台解答問題", targetId: "entranceDesk", reward: 1500, xp: 10 },
  { role: "cleaning", title: "清潔生活小物區", targetId: "marketShelf", reward: 1500, xp: 10 },
  { role: "cleaning", title: "整理植物區落葉", targetId: "plant", reward: 1350, xp: 9 },
  { role: "cleaning", title: "清理餐廳桌面", targetId: "restaurant", reward: 1650, xp: 11 },
  { role: "security", title: "到警衛巡邏站查看監控", targetId: "securityDesk", reward: 1800, xp: 12 },
  { role: "security", title: "巡邏生活小物區防扒手", targetId: "marketShelf", reward: 1800, xp: 12 },
  { role: "security", title: "巡邏收銀區維護秩序", targetId: "checkoutDesk", reward: 1950, xp: 13 },
  { role: "chef", title: "進廚房烹調肉丸套餐", targetId: "restaurantKitchen", reward: 1950, xp: 13 },
  { role: "chef", title: "到櫃檯確認出餐品質", targetId: "restaurantCounter", reward: 1650, xp: 11 },
  { role: "chef", title: "檢查餐廳座位區餐點", targetId: "restaurant", reward: 1500, xp: 10 },
  { role: "server", title: "在排隊櫃檯為客人點餐", targetId: "restaurantCounter", reward: 1800, xp: 12 },
  { role: "server", title: "送餐到餐廳座位區", targetId: "restaurant", reward: 1650, xp: 11 },
  { role: "server", title: "進廚房端出餐點", targetId: "restaurantKitchen", reward: 1650, xp: 11 },
  // ---- 新增任務：每個職位再加 2 個巡迴任務 ----
  { role: "manager", title: "巡視餐廳排隊櫃檯", targetId: "restaurantCounter", reward: 1950, xp: 13 },
  { role: "manager", title: "檢查廁所整潔", targetId: "wc", reward: 1650, xp: 11 },
  { role: "sales", title: "介紹三門衣櫃收納", targetId: "wardrobe", reward: 1650, xp: 11 },
  { role: "sales", title: "帶客人看浴缸與鏡櫃", targetId: "bathtub", reward: 1500, xp: 10 },
  { role: "warehouse", title: "整理購物車定位", targetId: "cart", reward: 1350, xp: 9 },
  { role: "warehouse", title: "盤點寢具牆庫存", targetId: "duvet", reward: 1500, xp: 10 },
  { role: "cashier", title: "協助客服櫃台退換貨", targetId: "serviceDesk", reward: 1650, xp: 11 },
  { role: "cashier", title: "到迎賓台支援接待", targetId: "entranceDesk", reward: 1500, xp: 10 },
  { role: "assembly", title: "組裝餐桌椅展示品", targetId: "dining", reward: 1800, xp: 12 },
  { role: "assembly", title: "組裝兒童床展示品", targetId: "kidsbed", reward: 1950, xp: 13 },
  { role: "service", title: "陪客人試坐沙發解說", targetId: "sofa", reward: 1500, xp: 10 },
  { role: "service", title: "指引客人到廁所位置", targetId: "wc", reward: 1350, xp: 9 },
  { role: "cleaning", title: "清潔廁所與洗手台", targetId: "wc", reward: 1800, xp: 12 },
  { role: "cleaning", title: "擦拭浴室鏡櫃", targetId: "mirror", reward: 1500, xp: 10 },
  { role: "security", title: "巡邏倉庫提貨區", targetId: "warehousePick", reward: 1800, xp: 12 },
  { role: "security", title: "巡邏餐廳與廁所周邊", targetId: "restaurantCounter", reward: 1800, xp: 12 },
  { role: "chef", title: "檢查食材與廚房整潔", targetId: "kitchen", reward: 1650, xp: 11 },
  { role: "chef", title: "試吃調整今日餐點", targetId: "restaurant", reward: 1500, xp: 10 },
  { role: "server", title: "整理餐廳桌面與餐盤", targetId: "restaurant", reward: 1500, xp: 10 },
  { role: "server", title: "進廚房確認出餐進度", targetId: "restaurantKitchen", reward: 1650, xp: 11 },
  // ---- 工廠五部門任務 ----
  { role: "designer", title: "在設計部完成新沙發設計圖", targetId: "factoryDesign", reward: 2100, xp: 14 },
  { role: "designer", title: "到起源展示館找設計靈感", targetId: "originHall", reward: 1800, xp: 12 },
  { role: "designer", title: "檢視製作過程展示的設計說明", targetId: "originProcess", reward: 1800, xp: 12 },
  { role: "developer", title: "在開發部打樣新書桌", targetId: "factoryDev", reward: 2100, xp: 14 },
  { role: "developer", title: "與設計部確認圖面細節", targetId: "factoryDesign", reward: 1800, xp: 12 },
  { role: "developer", title: "把樣品送測試部驗證", targetId: "factoryTesting", reward: 1950, xp: 13 },
  { role: "production", title: "在生產部裁切板材零件", targetId: "factoryProduction", reward: 2100, xp: 14 },
  { role: "production", title: "確認開發部樣品規格", targetId: "factoryDev", reward: 1800, xp: 12 },
  { role: "production", title: "把零件送製造部組裝", targetId: "factoryManufacturing", reward: 1950, xp: 13 },
  { role: "manufacturing", title: "在製造部組裝打包平板家具", targetId: "factoryManufacturing", reward: 2100, xp: 14 },
  { role: "manufacturing", title: "到生產部領取裁切零件", targetId: "factoryProduction", reward: 1800, xp: 12 },
  { role: "manufacturing", title: "把成品送測試部抽檢", targetId: "factoryTesting", reward: 1950, xp: 13 },
  { role: "tester", title: "在測試部做承重與耐用測試", targetId: "factoryTesting", reward: 2100, xp: 14 },
  { role: "tester", title: "抽檢製造部剛打包的商品", targetId: "factoryManufacturing", reward: 1950, xp: 13 },
  { role: "tester", title: "回報測試結果給開發部", targetId: "factoryDev", reward: 1800, xp: 12 },
  // ---- 新區域任務：戶外／得來速／清倉／設計師／台北獨立棟 ----
  { role: "server", title: "到得來速取餐窗遞外帶餐", targetId: "driveThru", reward: 1950, xp: 13 },
  { role: "chef", title: "準備得來速外帶餐點", targetId: "driveThru", reward: 1950, xp: 13 },
  { role: "warehouse", title: "到短暫停留取貨區協助上車", targetId: "pickup", reward: 1950, xp: 13 },
  { role: "cleaning", title: "整理戶外兒童遊戲區", targetId: "kidsPlay", reward: 1650, xp: 11 },
  { role: "security", title: "巡邏戶外兒童遊戲區與取貨區", targetId: "kidsPlay", reward: 1800, xp: 12 },
  { role: "sales", title: "介紹設計師設計款高價位區", targetId: "designer", reward: 2100, xp: 14 },
  { role: "sales", title: "帶客人逛清倉打折區挖寶", targetId: "clearance", reward: 1800, xp: 12 },
  { role: "manager", title: "巡視樣品空間動線起點", targetId: "showroomRoute", reward: 1950, xp: 13 },
  { role: "designer", title: "審核客人投稿設計", targetId: "designStudio", reward: 2250, xp: 15 },
  { role: "manager", title: "主持定期製造展示", targetId: "factoryTour", reward: 2250, xp: 15 },
  // ---- 送貨服務任務 ----
  { role: "driver", title: "在送貨服務區核對網上購物訂單", targetId: "deliveryService", reward: 1950, xp: 13 },
  { role: "driver", title: "到送貨暫存倉庫裝車出發", targetId: "deliveryWarehouse", reward: 2250, xp: 15 },
  { role: "driver", title: "協助短暫停留取貨區上車", targetId: "pickup", reward: 1800, xp: 12 },
  { role: "warehouse", title: "把待送包裹推到送貨暫存倉庫", targetId: "deliveryWarehouse", reward: 1950, xp: 13 },
  { role: "service", title: "在送貨服務區受理貨到付款", targetId: "deliveryService", reward: 1800, xp: 12 },
];

export const fmt = (n: number) => "A$" + Math.round(n).toLocaleString("zh-TW");

// ================= 明星代言商品廣告 =================
// 每個分店依當地國家城市的人氣明星代言，男女明星與團體都可選擇，
// 而且可以多選：同一間分店能同時簽多位代言人（效果疊加、各自計到期日）。
// 台北周杰倫／蔡依林／五月天、台中動力火車／小旺福、高雄滅火器樂團、
// 香港陳奕迅／王嘉爾、上海張凌赫／吳磊／井柏然、首爾 BIGBANG／
// G-Dragon（老闆）為玩家指定名單，其餘分店依當地明星類推。
// 廣告以文字海報呈現（入口立牌、宣傳牆海報、戶外看板），不使用真人照片。
export interface Celebrity {
  name: string;
  kind: string;    // 歌手／演員／樂團…
  gender: "男" | "女" | "團體";
  product: string; // 代言商品
  slogan: string;
  color: string;
}
export const CELEBRITIES: Record<string, Celebrity[]> = {
  taipei: [
    { name: "周杰倫", kind: "歌手", gender: "男", product: "DRAGON 三人布沙發", slogan: "哎呦，不錯喔，這張沙發很有感覺", color: "#7c3aed" },
    { name: "蔡依林", kind: "歌手", gender: "女", product: "雲朵扶手椅", slogan: "怪美的家，從一張椅子開始", color: "#db2777" },
    { name: "五月天", kind: "樂團", gender: "團體", product: "北歐雙人床架", slogan: "和你一起，睡到自然醒", color: "#0284c7" },
  ],
  taichung: [
    { name: "動力火車", kind: "樂團", gender: "團體", product: "橡木茶几", slogan: "忠孝東路走九遍，回家喝杯茶", color: "#b45309" },
    { name: "小旺福", kind: "樂團", gender: "團體", product: "兒童書桌椅組", slogan: "小朋友的房間，也要搖滾起來", color: "#16a34a" },
    { name: "韋禮安", kind: "歌手", gender: "男", product: "書桌", slogan: "台中囝仔的書房，寫歌更有靈感", color: "#0284c7" },
  ],
  kaohsiung: [
    { name: "滅火器樂團", kind: "樂團", gender: "團體", product: "設計師聯名高價沙發", slogan: "島嶼天光，家也要有光", color: "#dc2626" },
    { name: "林宥嘉", kind: "歌手", gender: "男", product: "獨立筒床墊", slogan: "港都的夜，躺下聽一首歌", color: "#0f766e" },
    { name: "謝金燕", kind: "歌手", gender: "女", product: "梳妝台", slogan: "姐姐的梳妝台，氣場全開", color: "#db2777" },
  ],
  tokyo: [
    { name: "新垣結衣", kind: "演員", gender: "女", product: "雲朵扶手椅", slogan: "逃避雖可恥，但沙發真的很舒服", color: "#ec4899" },
    { name: "木村拓哉", kind: "演員", gender: "男", product: "DRAGON 三人布沙發", slogan: "真正的帥，是坐得住", color: "#1e3a5f" },
    { name: "YOASOBI", kind: "樂團", gender: "團體", product: "LED 立燈", slogan: "夜に駆ける，燈下讀一本書", color: "#7c3aed" },
  ],
  osaka: [
    { name: "菅田將暉", kind: "演員・歌手", gender: "男", product: "遊戲電競椅", slogan: "大阪的熱情，坐著也要衝", color: "#15803d" },
    { name: "aiko", kind: "歌手", gender: "女", product: "羽絨棉被", slogan: "カブトムシ，夏天的被窩最舒服", color: "#eab308" },
    { name: "濱田雅功", kind: "搞笑藝人", gender: "男", product: "橡木茶几", slogan: "笑到拍桌，桌子要夠穩", color: "#b45309" },
  ],
  seoul: [
    { name: "BIGBANG", kind: "樂團", gender: "團體", product: "DRAGON 三人布沙發", slogan: "Bang Bang Bang，客廳也要有舞台感", color: "#eab308" },
    { name: "G-Dragon（老闆）", kind: "歌手・公司老闆", gender: "男", product: "設計師聯名高價沙發", slogan: "老闆親自代言，品味保證", color: "#111827" },
    { name: "IU", kind: "歌手・演員", gender: "女", product: "雲朵扶手椅", slogan: "首爾的國民妹妹，坐出好心情", color: "#a855f7" },
  ],
  hongkong: [
    { name: "陳奕迅", kind: "歌手", gender: "男", product: "雲朵扶手椅", slogan: "十年之後，椅子還是這麼舒服", color: "#0369a1" },
    { name: "王嘉爾", kind: "歌手", gender: "男", product: "遊戲電競椅", slogan: "Magic Man 的房間，裝備要到位", color: "#111827" },
    { name: "容祖兒", kind: "歌手", gender: "女", product: "梳妝台", slogan: "港樂天后的梳妝台，閃亮登場", color: "#be123c" },
  ],
  shanghai: [
    { name: "張凌赫", kind: "演員", gender: "男", product: "北歐雙人床架", slogan: "古裝男神的臥室，也要現代舒適", color: "#0f766e" },
    { name: "吳磊", kind: "演員", gender: "男", product: "書桌", slogan: "少年感的書房，讀書更有勁", color: "#2563eb" },
    { name: "井柏然", kind: "演員", gender: "男", product: "設計師手工高價立燈", slogan: "低調的質感，燈光說了算", color: "#57534e" },
  ],
  bangkok: [
    { name: "LISA", kind: "歌手", gender: "女", product: "梳妝台", slogan: "Rockstar 的梳妝台，氣場全開", color: "#db2777" },
    { name: "馬力歐・毛瑞爾", kind: "演員", gender: "男", product: "DRAGON 三人布沙發", slogan: "初戀這件小事，在沙發上慢慢聊", color: "#d97706" },
    { name: "Yaya", kind: "演員", gender: "女", product: "羽絨棉被", slogan: "泰式甜美，睡個好覺", color: "#be123c" },
  ],
  kualalumpur: [
    { name: "李心潔", kind: "歌手・演員", gender: "女", product: "雲朵扶手椅", slogan: "自由的家，坐出自己的節奏", color: "#0f766e" },
    { name: "光良", kind: "歌手", gender: "男", product: "橡木茶几", slogan: "童話裡的客廳，茶几先擺好", color: "#2563eb" },
    { name: "梁靜茹", kind: "歌手", gender: "女", product: "獨立筒床墊", slogan: "勇氣，是敢躺下好好休息", color: "#7c3aed" },
  ],
  singapore: [
    { name: "林俊傑", kind: "歌手", gender: "男", product: "書桌", slogan: "江南的書房，寫歌更有靈感", color: "#16a34a" },
    { name: "孫燕姿", kind: "歌手", gender: "女", product: "雲朵扶手椅", slogan: "遇見一張好椅子，坐下就不想走", color: "#0284c7" },
    { name: "蔡健雅", kind: "歌手", gender: "女", product: "羽絨棉被", slogan: "達爾文說，睡眠也要進化", color: "#7c3aed" },
  ],
  sydney: [
    { name: "休・傑克曼", kind: "演員", gender: "男", product: "DRAGON 三人布沙發", slogan: "金鋼狼也需要一張好沙發", color: "#b45309" },
    { name: "妮可・基嫚", kind: "演員", gender: "女", product: "雲朵扶手椅", slogan: "雪梨女神的椅子，優雅永恆", color: "#0ea5e9" },
    { name: "凱莉・米洛", kind: "歌手", gender: "女", product: "梳妝台", slogan: "Can't get you out of my head，這梳妝台也是", color: "#db2777" },
  ],
  london: [
    { name: "紅髮艾德", kind: "歌手", gender: "男", product: "橡木茶几", slogan: "Shape of You，茶几的形狀剛剛好", color: "#dc2626" },
    { name: "愛黛兒", kind: "歌手", gender: "女", product: "獨立筒床墊", slogan: "Hello，今晚睡個好覺", color: "#1e3a5f" },
    { name: "哈利・史泰爾斯", kind: "歌手", gender: "男", product: "設計師手工高價立燈", slogan: "As It Was，燈光要有氛圍", color: "#7c3aed" },
  ],
  paris: [
    { name: "瑪莉詠・柯蒂亞", kind: "演員", gender: "女", product: "雲朵扶手椅", slogan: "法式優雅，坐下來慢慢品", color: "#d97706" },
    { name: "尚・杜賈登", kind: "演員", gender: "男", product: "DRAGON 三人布沙發", slogan: "大藝術家的客廳，沙發是主角", color: "#57534e" },
    { name: "Stromae", kind: "歌手", gender: "男", product: "LED 立燈", slogan: "Alors on danse，燈下跳支舞", color: "#be123c" },
  ],
  amsterdam: [
    { name: "Martin Garrix", kind: "DJ", gender: "男", product: "遊戲電競椅", slogan: "Animals 的節奏，椅子要跟得上", color: "#ea580c" },
    { name: "Carice van Houten", kind: "演員", gender: "女", product: "梳妝台", slogan: "紅袍女巫的梳妝台，神秘又美", color: "#881337" },
    { name: "Armin van Buuren", kind: "DJ", gender: "男", product: "書桌", slogan: "混音台旁的書桌，靈感不斷", color: "#0284c7" },
  ],
  berlin: [
    { name: "丹尼爾・布爾", kind: "演員", gender: "男", product: "書桌", slogan: "再見列寧，書房要現代一點", color: "#57534e" },
    { name: "Helene Fischer", kind: "歌手", gender: "女", product: "羽絨棉被", slogan: "Atemlos，睡到喘不過氣的舒服", color: "#db2777" },
    { name: "Rammstein", kind: "樂團", gender: "團體", product: "設計師聯名高價沙發", slogan: "Du hast，這張沙發你值得擁有", color: "#111827" },
  ],
  rome: [
    { name: "莫妮卡・貝魯奇", kind: "演員", gender: "女", product: "雲朵扶手椅", slogan: "義大利女神的椅子，優雅永恆", color: "#b45309" },
    { name: "Laura Pausini", kind: "歌手", gender: "女", product: "獨立筒床墊", slogan: "La solitudine，不如睡個好覺", color: "#be123c" },
    { name: "Eros Ramazzotti", kind: "歌手", gender: "男", product: "橡木茶几", slogan: "Più bella cosa，最美的茶几", color: "#0f766e" },
  ],
  barcelona: [
    { name: "Rosalía", kind: "歌手", gender: "女", product: "梳妝台", slogan: "Motomami 的梳妝台，氣場拉滿", color: "#dc2626" },
    { name: "Aitana", kind: "歌手", gender: "女", product: "梳妝台", slogan: "巴塞隆納流行小天后的梳妝台", color: "#db2777" },
    { name: "Gerard Piqué", kind: "足球員", gender: "男", product: "遊戲電競椅", slogan: "後衛的椅子，穩如防線", color: "#0891b2" },
  ],
  vienna: [
    { name: "克里斯多福・華茲", kind: "演員", gender: "男", product: "書桌", slogan: "奧斯卡影帝的書房，劇本這樣寫", color: "#881337" },
    { name: "Conchita Wurst", kind: "歌手", gender: "女", product: "設計師手工高價立燈", slogan: "Rise Like a Phoenix，燈光也要耀眼", color: "#eab308" },
    { name: "Falco", kind: "歌手", gender: "男", product: "遊戲電競椅", slogan: "Rock Me Amadeus，坐著搖滾", color: "#111827" },
  ],
  copenhagen: [
    { name: "邁茲・米克森", kind: "演員", gender: "男", product: "設計師聯名高價沙發", slogan: "北歐影帝的品味，沙發見真章", color: "#0284c7" },
    { name: "Lukas Graham", kind: "樂團", gender: "團體", product: "橡木茶几", slogan: "7 Years，茶几陪你長大", color: "#16a34a" },
    { name: "Nikolaj Coster-Waldau", kind: "演員", gender: "男", product: "北歐雙人床架", slogan: "弒君者的床，睡得安穩", color: "#57534e" },
  ],
  stockholm: [
    { name: "Zara Larsson", kind: "歌手", gender: "女", product: "梳妝台", slogan: "Lush Life，梳妝台也要閃亮", color: "#db2777" },
    { name: "Avicii", kind: "DJ", gender: "男", product: "遊戲電競椅", slogan: "Wake Me Up，先坐穩再出發", color: "#0f766e" },
    { name: "艾莉西亞・薇坎德", kind: "演員", gender: "女", product: "雲朵扶手椅", slogan: "丹麥女孩的椅子，北歐簡約美", color: "#9f1239" },
  ],
  newyork: [
    { name: "女神卡卡", kind: "歌手・演員", gender: "女", product: "設計師聯名高價沙發", slogan: "Born This Way，客廳也要有個性", color: "#f59e0b" },
    { name: "Jay-Z", kind: "饒舌歌手", gender: "男", product: "書桌", slogan: "Empire State of Mind，書桌就是帝國", color: "#111827" },
    { name: "史嘉蕾・喬韓森", kind: "演員", gender: "女", product: "獨立筒床墊", slogan: "黑寡婦的睡眠，任務前先充電", color: "#dc2626" },
  ],
  beijing: [
    { name: "成龍", kind: "演員", gender: "男", product: "DRAGON 三人布沙發", slogan: "功夫再好，也要坐得舒服", color: "#b91c1c" },
    { name: "那英", kind: "歌手", gender: "女", product: "雲朵扶手椅", slogan: "征服一張好椅子", color: "#7c3aed" },
    { name: "鹿晗", kind: "歌手・演員", gender: "男", product: "遊戲電競椅", slogan: "京城少年的房間，裝備到位", color: "#0284c7" },
  ],
  busan: [
    { name: "鄭容和", kind: "歌手", gender: "男", product: "遊戲電競椅", slogan: "釜山男兒的房間，熱血滿滿", color: "#0284c7" },
    { name: "朴寶劍", kind: "演員", gender: "男", product: "北歐雙人床架", slogan: "請回答，今晚睡哪張床", color: "#0f766e" },
    { name: "金泰希", kind: "演員", gender: "女", product: "梳妝台", slogan: "港都女神的梳妝台", color: "#db2777" },
  ],
  jakarta: [
    { name: "Agnez Mo", kind: "歌手", gender: "女", product: "梳妝台", slogan: "國際舞台的梳妝台", color: "#b45309" },
    { name: "Rich Brian", kind: "饒舌歌手", gender: "男", product: "遊戲電競椅", slogan: "雅加達少年的裝備", color: "#17171c" },
    { name: "Raisa", kind: "歌手", gender: "女", product: "雲朵扶手椅", slogan: "溫柔的歌，舒服的椅", color: "#0f766e" },
  ],
  mumbai: [
    { name: "沙・魯克・罕", kind: "演員", gender: "男", product: "設計師聯名高價沙發", slogan: "寶萊塢之王的客廳", color: "#0e7490" },
    { name: "Priyanka Chopra", kind: "演員", gender: "女", product: "梳妝台", slogan: "全球巨星的梳妝台", color: "#be123c" },
    { name: "Arijit Singh", kind: "歌手", gender: "男", product: "羽絨棉被", slogan: "情歌王子，睡個好覺", color: "#f59e0b" },
  ],
  dubai: [
    { name: "Huda Kattan", kind: "美妝企業家", gender: "女", product: "梳妝台", slogan: "杜拜美妝女王的梳妝台", color: "#d97706" },
    { name: "Ahmed Al Jasmi", kind: "演員", gender: "男", product: "DRAGON 三人布沙發", slogan: "沙漠宮殿的沙發", color: "#1e3a5f" },
    { name: "Balqees", kind: "歌手", gender: "女", product: "雲朵扶手椅", slogan: "阿拉伯歌后的椅子", color: "#b45309" },
  ],
  madrid: [
    { name: "Penélope Cruz", kind: "演員", gender: "女", product: "DRAGON 三人布沙發", slogan: "皇城女神的客廳", color: "#b91c1c" },
    { name: "Alejandro Sanz", kind: "歌手", gender: "男", product: "雲朵扶手椅", slogan: "馬德里情歌王子的椅子", color: "#0f766e" },
    { name: "Sergio Ramos", kind: "足球員", gender: "男", product: "遊戲電競椅", slogan: "隊長的椅子，穩如防線", color: "#f59e0b" },
  ],
  milan: [
    { name: "Chiara Ferragni", kind: "時尚網紅", gender: "女", product: "梳妝台", slogan: "時尚之都的梳妝台", color: "#17171c" },
    { name: "Andrea Bocelli", kind: "歌手", gender: "男", product: "雲朵扶手椅", slogan: "天籟之音，坐下來聆聽", color: "#57534e" },
    { name: "Måneskin", kind: "樂團", gender: "團體", product: "設計師聯名高價沙發", slogan: "搖滾客廳，氣場全開", color: "#dc2626" },
  ],
  zurich: [
    { name: "Roger Federer", kind: "網球員", gender: "男", product: "雲朵扶手椅", slogan: "費爸的椅子，優雅永恆", color: "#dc2626" },
    { name: "DJ Bobo", kind: "歌手・DJ", gender: "男", product: "遊戲電競椅", slogan: "瑞士舞曲的節奏", color: "#0284c7" },
    { name: "Michelle Hunziker", kind: "主持人", gender: "女", product: "梳妝台", slogan: "湖畔女神的梳妝台", color: "#db2777" },
  ],
  losangeles: [
    { name: "Billie Eilish", kind: "歌手", gender: "女", product: "設計師聯名高價沙發", slogan: "怪奇少女的客廳", color: "#16a34a" },
    { name: "Keanu Reeves", kind: "演員", gender: "男", product: "DRAGON 三人布沙發", slogan: "基哥也需要一張好沙發", color: "#17171c" },
    { name: "Ariana Grande", kind: "歌手", gender: "女", product: "梳妝台", slogan: "Thank U, Next，這梳妝台我收了", color: "#ec4899" },
  ],
  chicago: [
    { name: "Kanye West", kind: "饒舌歌手", gender: "男", product: "設計師手工高價立燈", slogan: "芝加哥的燈光，設計感拉滿", color: "#57534e" },
    { name: "Jennifer Hudson", kind: "歌手・演員", gender: "女", product: "雲朵扶手椅", slogan: "靈魂歌后的椅子", color: "#7c3aed" },
    { name: "Michael Jordan", kind: "籃球員", gender: "男", product: "DRAGON 三人布沙發", slogan: "飛人陛下的沙發", color: "#dc2626" },
  ],
  toronto: [
    { name: "Drake", kind: "饒舌歌手", gender: "男", product: "遊戲電競椅", slogan: "多倫多之王的裝備", color: "#17171c" },
    { name: "The Weeknd", kind: "歌手", gender: "男", product: "獨立筒床墊", slogan: "Blinding Lights，睡個好覺", color: "#dc2626" },
    { name: "Rachel McAdams", kind: "演員", gender: "女", product: "雲朵扶手椅", slogan: "手札情緣的椅子", color: "#db2777" },
  ],
  vancouver: [
    { name: "Ryan Reynolds", kind: "演員", gender: "男", product: "DRAGON 三人布沙發", slogan: "死侍也需要一張好沙發", color: "#0f766e" },
    { name: "Michael Bublé", kind: "歌手", gender: "男", product: "橡木茶几", slogan: "爵士情歌，配杯茶剛剛好", color: "#38bdf8" },
    { name: "Cobie Smulders", kind: "演員", gender: "女", product: "梳妝台", slogan: "老媽的梳妝台", color: "#0369a1" },
  ],
  mexicocity: [
    { name: "Salma Hayek", kind: "演員", gender: "女", product: "DRAGON 三人布沙發", slogan: "墨西哥女神的客廳", color: "#db2777" },
    { name: "Luis Miguel", kind: "歌手", gender: "男", product: "雲朵扶手椅", slogan: "太陽之子的椅子", color: "#eab308" },
    { name: "Thalía", kind: "歌手", gender: "女", product: "梳妝台", slogan: "拉丁天后的梳妝台", color: "#16a34a" },
  ],
  saopaulo: [
    { name: "Anitta", kind: "歌手", gender: "女", product: "梳妝台", slogan: "巴西流行女王的梳妝台", color: "#16a34a" },
    { name: "Neymar", kind: "足球員", gender: "男", product: "遊戲電競椅", slogan: "內馬爾的椅子，森巴節奏", color: "#eab308" },
    { name: "Rodrigo Santoro", kind: "演員", gender: "男", product: "書桌", slogan: "巴西影帝的書房", color: "#0f766e" },
  ],
  melbourne: [
    { name: "Chris Hemsworth", kind: "演員", gender: "男", product: "遊戲電競椅", slogan: "雷神的椅子，墨爾本限定", color: "#0284c7" },
    { name: "Kylie Minogue", kind: "歌手", gender: "女", product: "梳妝台", slogan: "墨爾本歌后的梳妝台", color: "#db2777" },
    { name: "Eric Bana", kind: "演員", gender: "男", product: "書桌", slogan: "影帝的書房", color: "#7c3aed" },
  ],
  auckland: [
    { name: "Lorde", kind: "歌手", gender: "女", product: "設計師手工高價立燈", slogan: "皇室的燈光，氛圍拉滿", color: "#0369a1" },
    { name: "Taika Waititi", kind: "導演・演員", gender: "男", product: "書桌", slogan: "鬼才導演的書桌", color: "#cbd5e1" },
    { name: "Lucy Lawless", kind: "演員", gender: "女", product: "DRAGON 三人布沙發", slogan: "戰士公主的沙發", color: "#b45309" },
  ],
  doha: [
    { name: "Almoez Ali", kind: "足球員", gender: "男", product: "遊戲電競椅", slogan: "亞洲盃射手的椅子", color: "#7c2d4e" },
    { name: "Dana Al Fardan", kind: "作曲家", gender: "女", product: "雲朵扶手椅", slogan: "海灣樂章，坐下來聆聽", color: "#38bdf8" },
    { name: "Mutaz Barshim", kind: "跳高選手", gender: "男", product: "DRAGON 三人布沙發", slogan: "跳得再高，也要坐得穩", color: "#b45309" },
  ],
  abudhabi: [
    { name: "Hussain Al Jassmi", kind: "歌手", gender: "男", product: "雲朵扶手椅", slogan: "海灣歌王的椅子", color: "#d97706" },
    { name: "Ahlam", kind: "歌手", gender: "女", product: "梳妝台", slogan: "宮殿女神的梳妝台", color: "#be123c" },
    { name: "Omar Abdulrahman", kind: "足球員", gender: "男", product: "遊戲電競椅", slogan: "中場魔術師的裝備", color: "#16a34a" },
  ],
  nagoya: [
    { name: "平野紫耀", kind: "歌手・演員", gender: "男", product: "遊戲電競椅", slogan: "名古屋之子的房間，帥氣拉滿", color: "#b45309" },
    { name: "藤井聰太", kind: "將棋棋士", gender: "男", product: "書桌", slogan: "棋盤前的專注，書桌先擺好", color: "#0ea5e9" },
    { name: "淺田真央", kind: "花式滑冰選手", gender: "女", product: "雲朵扶手椅", slogan: "冰上精靈的椅子，優雅永恆", color: "#ec4899" },
  ],
  munich: [
    { name: "湯瑪斯・穆勒", kind: "足球員", gender: "男", product: "DRAGON 三人布沙發", slogan: "巴伐利亞的客廳，歡樂如啤酒節", color: "#0284c7" },
    { name: "約納斯・考夫曼", kind: "男高音", gender: "男", product: "設計師手工高價立燈", slogan: "歌劇之聲，燈下慢慢品", color: "#57534e" },
    { name: "巴斯蒂安・施魏因施泰格", kind: "足球員", gender: "男", product: "遊戲電競椅", slogan: "中場大將的椅子，穩如防線", color: "#dc2626" },
  ],
  oslo: [
    { name: "Kygo", kind: "DJ", gender: "男", product: "遊戲電競椅", slogan: "峽灣電音的節奏，椅子跟得上", color: "#0369a1" },
    { name: "Sigrid", kind: "歌手", gender: "女", product: "雲朵扶手椅", slogan: "北歐清新的椅子，坐出好心情", color: "#dc2626" },
    { name: "厄林・哈蘭德", kind: "足球員", gender: "男", product: "DRAGON 三人布沙發", slogan: "魔人的沙發，大得剛剛好", color: "#0ea5e9" },
  ],
  sanfrancisco: [
    { name: "金屬製品樂團", kind: "樂團", gender: "團體", product: "設計師聯名高價沙發", slogan: "重金屬的客廳，氣場全開", color: "#ea580c" },
    { name: "羅賓・威廉斯", kind: "演員", gender: "男", product: "雲朵扶手椅", slogan: "笑聲之後，坐下來休息", color: "#64748b" },
    { name: "艾莉西亞・席薇史東", kind: "演員", gender: "女", product: "梳妝台", slogan: "金門霧裡的梳妝台", color: "#db2777" },
  ],
  seattle: [
    { name: "比爾・蓋茲", kind: "企業家", gender: "男", product: "書桌", slogan: "改變世界的書桌，從這裡開始", color: "#166534" },
    { name: "Macklemore", kind: "饒舌歌手", gender: "男", product: "遊戲電競椅", slogan: "翡翠城的裝備，節奏拉滿", color: "#b45309" },
    { name: "珍珠果醬", kind: "樂團", gender: "團體", product: "DRAGON 三人布沙發", slogan: "油漬搖滾的客廳", color: "#57534e" },
  ],
  boston: [
    { name: "麥特・戴蒙", kind: "演員", gender: "男", product: "書桌", slogan: "學術之城的書房，劇本這樣寫", color: "#9a3412" },
    { name: "馬克・華伯格", kind: "演員", gender: "男", product: "DRAGON 三人布沙發", slogan: "波士頓硬漢的沙發", color: "#166534" },
    { name: "史密斯飛船", kind: "樂團", gender: "團體", product: "設計師聯名高價沙發", slogan: "搖滾傳奇的客廳", color: "#dc2626" },
  ],
  brisbane: [
    { name: "瑪格・羅比", kind: "演員", gender: "女", product: "梳妝台", slogan: "昆士蘭女神的梳妝台", color: "#db2777" },
    { name: "The Veronicas", kind: "樂團", gender: "團體", product: "雲朵扶手椅", slogan: "陽光河城的雙生椅子", color: "#0284c7" },
    { name: "凱特・米勒-海德克", kind: "歌手", gender: "女", product: "羽絨棉被", slogan: "河畔歌聲，睡個好覺", color: "#dc2626" },
  ],
  perth: [
    { name: "希斯・萊傑", kind: "演員", gender: "男", product: "DRAGON 三人布沙發", slogan: "珀斯之子的沙發，經典永存", color: "#0369a1" },
    { name: "特洛伊・希文", kind: "歌手", gender: "男", product: "遊戲電競椅", slogan: "印度洋畔的房間，裝備到位", color: "#a855f7" },
    { name: "Tame Impala", kind: "樂團", gender: "團體", product: "設計師手工高價立燈", slogan: "迷幻燈光，氛圍拉滿", color: "#7c3aed" },
  ],
  frankfurt: [
    { name: "歌德", kind: "文豪", gender: "男", product: "書桌", slogan: "浮士德的書房，靈感泉湧", color: "#475569" },
    { name: "凱文・特拉普", kind: "足球員", gender: "男", product: "遊戲電競椅", slogan: "門神的椅子，守得住全場", color: "#16a34a" },
    { name: "馬里奧・格策", kind: "足球員", gender: "男", product: "DRAGON 三人布沙發", slogan: "世界盃英雄的沙發", color: "#f59e0b" },
  ],
  brussels: [
    { name: "奧黛麗・赫本", kind: "演員", gender: "女", product: "雲朵扶手椅", slogan: "布魯塞爾之女的椅子，優雅永恆", color: "#b45309" },
    { name: "凱文・德布勞內", kind: "足球員", gender: "男", product: "遊戲電競椅", slogan: "中場大師的裝備", color: "#dc2626" },
    { name: "艾登・阿扎爾", kind: "足球員", gender: "男", product: "DRAGON 三人布沙發", slogan: "歐洲之都的沙發", color: "#17171c" },
  ],
};
export function celebritiesFor(branchId: string): Celebrity[] {
  return CELEBRITIES[branchId] ?? CELEBRITIES.taipei!;
}
export interface Endorsement {
  celebrity: string;
  product: string;
  slogan: string;
  color: string;
  untilDay: number; // 代言合約到期日（遊戲天數）
}

// ================= 送貨訂單（網上購物／現場購物送貨到付） =================
export type DeliveryChannel = "online" | "instore";
export type DeliveryStatus = "pending" | "loaded" | "delivered";
export interface DeliveryOrder {
  id: string;
  branchId: string;
  channel: DeliveryChannel; // online 網上購物 / instore 現場購物
  productName: string;
  qty: number;
  amount: number;  // 商品金額 A$
  fee: number;     // 送貨費 A$
  cod: boolean;    // true = 貨到付款，送達時收款
  status: DeliveryStatus; // pending 待出車 / loaded 已裝車出發 / delivered 已送達
  customer: string;
  address: string;
  day: number;     // 下單日
  driverName?: string;
  batchId?: string; // 集中運輸批次（同一台車 3-8 張訂單）
}
export const DELIVERY_FEE = 120;        // 一般送貨費 A$
export const DELIVERY_FREE_OVER = 5000; // 滿 A$5,000 免送貨費
// 集中運輸：累積滿 3 張、最多 8 張訂單排同一台車送貨，節省運輸成本。
// 單張派車一趟運輸成本 A$450；集中一車基本一趟 A$450＋每多一張繞路 A$60，
// 例如 8 張分開送 A$3,600，集中一車只要 A$870，省 A$2,730。
export const DELIVERY_BATCH_MIN = 3;
export const DELIVERY_BATCH_MAX = 8;
export const DELIVERY_TRIP_COST = 450;
export const DELIVERY_BATCH_EXTRA = 60;
export const deliveryBatchCost = (n: number) =>
  n <= 0 ? 0 : DELIVERY_TRIP_COST + DELIVERY_BATCH_EXTRA * (n - 1);
export const deliverySeparateCost = (n: number) => DELIVERY_TRIP_COST * Math.max(0, n);
