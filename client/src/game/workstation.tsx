// First-person workstation experience, modelled on the reference photos:
// you stand at the counter/workstation, see both hands reaching over the
// worktop holding the job's real tool, the customer/order in front of you,
// an info strip on top, joystick bottom-left and one big action button
// bottom-right. Every role (and the customer) is a hands-on challenge with
// real operations — cooking the meatball dish, assembling real furniture,
// scanning a real customer's items at the till, and so on.
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Clock3, Lightbulb, RotateCcw, Star, Trophy, X } from "lucide-react";
import { fmt, type RoleId } from "./data";

export type WorkstationRole = RoleId | "customer";
export interface WorkstationResult {
  role: WorkstationRole;
  score: number;
  grade: string;
  reward: number;
  mistakes: number;
  seconds: number;
  total: number;
  items: string[];
}

interface Opt { id: string; label: string; sub?: string; correct?: boolean; order?: number }
interface Step {
  instruction: string;
  detail: string;
  type: "tap" | "choice" | "repeat" | "timing" | "sequence" | "multi";
  actionLabel: string;
  options?: Opt[];
  need?: number;
  success: string;
}
interface Session {
  title: string;
  station: string;
  customer: string;
  order: string;
  tool: string;
  color: string;
  visual: string;
  steps: Step[];
  total: number;
  items: string[];
  itemPrices: { name: string; price: number }[];
}

function rng(seedIn: number) {
  const seed = Number.isFinite(seedIn) ? Math.trunc(seedIn) : 1;
  let a = Math.abs(seed * 2654435761) % 4294967296;
  return () => {
    a = (a * 1664525 + 1013904223) % 4294967296;
    return a / 4294967296;
  };
}
function shuffled<T>(arr: T[], rand: () => number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
const opt = (label: string, correct = false, sub?: string): Opt => ({
  id: label, label, correct, sub,
});
const seqOpts = (labels: string[], rand: () => number): Opt[] =>
  shuffled(labels.map((label, i) => ({ id: label, label, order: i })), rand);

function buildSession(
  role: WorkstationRole, seed: number,
  products: { id: string; name: string; price: number }[],
  wallet: number,
): Session {
  const safeSeed = Number.isFinite(seed) ? Math.trunc(seed) : 1;
  const safeWallet = Number.isFinite(wallet) ? Math.max(0, wallet) : 0;
  const safeProducts = (Array.isArray(products) ? products : [])
    .filter((p) => p && typeof p.name === "string" && Number.isFinite(p.price))
    .slice(0, 100);
  const fallbackProducts = safeProducts.length ? safeProducts : [
    { id: "fallback-sofa", name: "DRAGON 三人布沙發", price: 12900 },
    { id: "fallback-chair", name: "雲朵扶手椅", price: 4990 },
    { id: "fallback-lamp", name: "弧形立燈", price: 2790 },
  ];
  const rand = rng(safeSeed + role.length * 131);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)] ?? arr[0]!;
  const names = ["陳小姐", "林先生", "王太太", "張同學", "劉先生", "高小姐", "周先生", "吳太太"];
  const customer = pick(names);
  const base = { total: 0, items: [] as string[], itemPrices: [] as { name: string; price: number }[] };

  switch (role) {
    case "chef": {
      const dish = safeSeed % 3 === 0 ? "牛肉丸料理套餐" : pick(["牛肉丸料理套餐", "瑞典肉丸套餐", "香烤鮭魚餐"]);
      const main = dish.includes("鮭魚") ? "鮭魚排" : "牛肉丸";
      return {
        ...base, visual: "chef", color: "#9a3412", tool: "煎鏟＋平底鍋",
        title: "廚師體驗・餐廳廚房爐台", station: "廚房出餐口",
        customer: `${customer}（排隊櫃檯 3 號單）`, order: dish,
        steps: [
          { instruction: `把${main}放進平底鍋`, detail: "從冷藏櫃取出備好的食材，雙手端鍋放到爐台上。", type: "tap", actionLabel: "放食材",
            options: shuffled([opt(main, true, "主食材"), opt("生菜沙拉"), opt("冰淇淋")], rand), success: `${main}下鍋了，滋滋作響！` },
          { instruction: "掌握火候煎到金黃", detail: "指針移動時，在綠色完美區間按下大按鈕翻面起鍋。", type: "timing", actionLabel: "翻面起鍋", success: "火候完美，外脆內嫩！" },
          { instruction: "依序完成擺盤", detail: "馬鈴薯泥打底、放上主菜、淋醬、配菜點綴。", type: "sequence", actionLabel: "擺盤",
            options: seqOpts(["馬鈴薯泥打底", `放上${main}`, dish.includes("鮭魚") ? "淋檸檬奶油醬" : "淋越橘果醬", "時蔬點綴"], rand), success: "擺盤完成，看起來超美味！" },
          { instruction: "放到出餐口保溫燈下", detail: "雙手端盤放到出餐口，按鈴通知服務員取餐。", type: "tap", actionLabel: "出餐",
            options: shuffled([opt("出餐口保溫燈", true), opt("洗碗槽"), opt("冷藏櫃")], rand), success: "出餐完成，服務員端走了！" },
        ],
      };
    }
    case "assembly": {
      const furniture = pick([
        { name: "彎木扶手椅", parts: ["彎木側框", "椅面坐墊", "頭枕"] },
        { name: "升降書桌", parts: ["桌腳支架", "升降桌面", "走線盒"] },
        { name: "方格書架", parts: ["側板", "層板", "背板"] },
        { name: "三門衣櫃", parts: ["櫃身側板", "吊衣桿", "櫃門"] },
      ]);
      return {
        ...base, visual: "assembly", color: "#be123c", tool: "六角扳手＋螺絲",
        title: "組裝員體驗・組裝工作台", station: "展示品組裝區",
        customer: `${customer}（預約組裝服務）`, order: `組裝「${furniture.name}」`,
        steps: [
          { instruction: "攤開平板包裝清點零件", detail: "對照說明書清點板材、五金包與螺絲數量。", type: "multi", actionLabel: "清點零件", need: 3,
            options: furniture.parts.map((p) => opt(p, true, "零件")), success: "零件齊全，開始組裝！" },
          { instruction: `對準${furniture.parts[0]}與定位孔`, detail: "雙手扶正板材，讓定位銷卡進孔位。", type: "tap", actionLabel: "對準定位",
            options: shuffled([opt("定位銷對準孔位", true), opt("隨便靠在一起"), opt("先鎖最外側螺絲")], rand), success: "定位成功，結構穩固！" },
          { instruction: "用六角扳手鎖緊 4 顆螺絲", detail: "連按大按鈕轉動扳手，每顆螺絲鎖到定位。", type: "repeat", actionLabel: "轉扳手鎖螺絲", need: 4, success: "螺絲全部鎖緊！" },
          { instruction: "裝上最後部件並檢查水平", detail: `裝上${furniture.parts[2]}，輕搖檢查是否穩固不晃。`, type: "tap", actionLabel: "完成檢查",
            options: shuffled([opt(`裝上${furniture.parts[2]}並搖晃檢查`, true), opt("直接交給客人"), opt("拆掉重組")], rand),
            success: `${furniture.name}組裝完成，穩固漂亮！` },
        ],
      };
    }
    case "cashier": {
      const pool = fallbackProducts.filter((p) => p.price >= 150 && p.price <= 9000);
      const items = shuffled(pool.length ? pool : fallbackProducts, rand).slice(0, 3);
      const total = items.reduce((a, p) => a + p.price, 0);
      const paid = Math.ceil((total + 1) / 500) * 500 + 500;
      const change = paid - total;
      return {
        visual: "cashier", color: "#7c3aed", tool: "條碼掃描槍＋收銀機",
        title: "收銀員體驗・收銀台", station: "3 號結帳線",
        customer: `${customer}（推車結帳）`, order: `${items.length} 件商品結帳`,
        total, items: items.map((p) => p.name),
        itemPrices: items.map((p) => ({ name: p.name, price: p.price })),
        steps: [
          { instruction: "拿掃描槍逐件掃描商品條碼", detail: "點推車裡的每一件商品，聽到嗶聲才算掃到，金額會累計到收銀機。", type: "multi", actionLabel: "掃描商品", need: items.length,
            options: items.map((p) => opt(p.name, true, fmt(p.price))), success: "全部掃描完成！" },
          { instruction: `客人付 ${fmt(paid)}，要找多少錢？`, detail: `總額 ${fmt(total)}，從錢櫃拿正確找零。`, type: "choice", actionLabel: "找零",
            options: shuffled([opt(fmt(change), true), opt(fmt(change + 50)), opt(fmt(Math.max(0, change - 100)))], rand), success: "找零正確！" },
          { instruction: "把商品裝進黃色購物袋", detail: "重物放下面、易碎品放上面，雙手提袋交給客人。", type: "sequence", actionLabel: "裝袋",
            options: seqOpts(["重物放袋底", "易碎品放上面", "雙手遞袋＋道謝"], rand), success: "裝袋完成，謝謝光臨！" },
        ],
      };
    }
    case "customer": {
      const pool = fallbackProducts.filter((p) => p.price >= 120 && p.price <= Math.max(900, safeWallet * 0.35));
      const wanted = shuffled(pool.length >= 3 ? pool : fallbackProducts, rand).slice(0, 3);
      const distractors = shuffled(fallbackProducts.filter((p) => !wanted.includes(p)), rand).slice(0, 3);
      const total = wanted.reduce((a, p) => a + p.price, 0);
      return {
        visual: "customer", color: "#c96f4a", tool: "購物推車＋錢包",
        title: "客人體驗・賣場選物", station: "選物區貨架前",
        customer: "你（客人）", order: `購物清單：${wanted.map((p) => p.name).join("、")}`,
        total, items: wanted.map((p) => p.name),
        itemPrices: wanted.map((p) => ({ name: p.name, price: p.price })),
        steps: [
          { instruction: "照清單把商品放進推車", detail: "點貨架上清單裡的 3 件商品，別拿錯不在清單上的。", type: "multi", actionLabel: "放入推車", need: 3,
            options: shuffled([...wanted.map((p) => opt(p.name, true, fmt(p.price))), ...distractors.map((p) => opt(p.name, false, fmt(p.price)))], rand),
            success: "清單商品都放進推車了！" },
          { instruction: "推車到收銀區排隊結帳", detail: "沿藍色箭頭推到最短的結帳線，把商品放上輸送帶。", type: "tap", actionLabel: "前往結帳",
            options: shuffled([opt("最短的 2 號結帳線", true), opt("插隊到最前面"), opt("直接推車出門")], rand), success: "輪到你結帳了！" },
          { instruction: `總額 ${fmt(total)}，選擇付款方式`, detail: `錢包餘額 ${fmt(safeWallet)}，刷卡或付現都可以。`, type: "choice", actionLabel: "付款",
            options: shuffled([opt("刷卡付款", true, fmt(total)), opt("付現並找零", true, fmt(total)), opt("說沒帶錢就走")], rand),
            success: "付款完成，購物成功！" },
        ],
      };
    }
    case "boss":
      return { ...base, visual: "boss", color: "#17171c", tool: "老闆平板＋金筆簽核",
        title: "G-Dragon 老闆體驗・總部專屬辦公室", station: "老闆專屬辦公室",
        customer: "八部門主管回報", order: "全公司決策與簽核",
        steps: [
          { instruction: "查看全公司營運報表", detail: "平板顯示 50 家分店營收、工廠產值與總部八部門進度，先看哪一項？", type: "choice", actionLabel: "查看報表",
            options: shuffled([opt("分店營收與工廠產值一起看", true), opt("只看今天天氣"), opt("全部跳過不看")], rand), success: "報表掌握，全公司狀況一目了然！" },
          { instruction: "依序巡視總部八部門", detail: "研發 → 設計（Google 扁平小隊）→ 事業 → 營運 → 會計 → 客服 → 業務 → 公關新聞（Apple 功能型），全部門全區域走一圈；總部固定班 9-18，客服輪班至 21:00。", type: "sequence", actionLabel: "巡視部門",
            options: seqOpts(["研發部", "設計部", "事業部", "營運部", "會計部", "客服部", "業務部", "公關新聞部"], rand), success: "八部門巡視完成，員工士氣大振！" },
          { instruction: "簽核新品與分店拓展", detail: "桌上兩份文件：新一季雛菊系列與下一家分店選址，用金筆簽核。", type: "repeat", actionLabel: "金筆簽核", need: 2, success: "簽核完成，新品與新分店正式啟動！" },
          { instruction: "在專屬辦公室主持主管會議", detail: "八部門主管到齊，宣布本週目標：品質、服務、全球布局，公關新聞部發布正面消息吸引投資人。", type: "tap", actionLabel: "主持會議",
            options: shuffled([opt("宣布本週三大目標", true), opt("叫大家提早下班"), opt("取消會議")], rand), success: "會議完成，全公司目標一致！" },
        ] };
    case "manager":
      return { ...base, visual: "manager", color: "#17171c", tool: "巡視平板＋對講機",
        title: "店長體驗・迎賓台巡視", station: "迎賓台",
        customer: "各區員工回報", order: "開店巡視與調度",
        steps: [
          { instruction: "查看各區人力覆蓋", detail: "平板顯示早班覆蓋，找出缺人的區域。", type: "choice", actionLabel: "查看覆蓋",
            options: shuffled([opt("餐廳缺服務員，調派支援", true), opt("全部不用管"), opt("叫所有人休息")], rand), success: "調派完成，各區有人值班！" },
          { instruction: "用對講機依序下達指令", detail: "先安全、再服務、最後補貨。", type: "sequence", actionLabel: "下達指令",
            options: seqOpts(["警衛巡邏入口", "銷售員接待客人", "倉庫員補貨架"], rand), success: "指令下達，全場動起來！" },
          { instruction: "巡視賣場確認動線暢通", detail: "走一圈樣品空間到選物區，確認沒有推車擋道。", type: "repeat", actionLabel: "巡視一步", need: 3, success: "巡視完成，動線暢通！" },
        ] };
    case "sales":
      return { ...base, visual: "sales", color: "#0a7a5c", tool: "商品目錄＋量尺",
        title: "銷售員體驗・客廳展示間", station: "沙發展示區",
        customer, order: "想找久坐不累的椅子",
        steps: [
          { instruction: "上前招呼並詢問需求", detail: "先問用途與預算，不要一開口就推銷。", type: "choice", actionLabel: "招呼客人",
            options: shuffled([opt("您好，請問主要用在哪個空間？", true), opt("這張最貴的最好"), opt("自己看就好")], rand), success: "客人放鬆下來，願意聊需求！" },
          { instruction: "親自示範試坐給客人看", detail: "坐上扶手椅調整腰靠，示範支撐感。", type: "repeat", actionLabel: "示範試坐", need: 2, success: "示範生動，客人也想試坐！" },
          { instruction: "推薦合適商品", detail: "客人腰不好、久坐辦公，推薦哪一張？", type: "choice", actionLabel: "推薦商品",
            options: shuffled([opt("人體工學辦公椅", true, "腰部支撐可調"), opt("兒童延伸床"), opt("弧形立燈")], rand), success: "推薦命中，客人決定購買！" },
        ] };
    case "warehouse":
      return { ...base, visual: "warehouse", color: "#b45309", tool: "掃描槍＋平板推車",
        title: "倉庫員體驗・A-12 貨架", station: "倉庫提貨區",
        customer: `${customer}（提貨單）`, order: "提貨：三人沙發平板包裝",
        steps: [
          { instruction: "掃描提貨單條碼", detail: "掃描槍對準提貨單，確認貨號與數量。", type: "tap", actionLabel: "掃描提貨單",
            options: shuffled([opt("掃描提貨單條碼", true), opt("掃描自己的名牌"), opt("不用掃直接搬")], rand), success: "貨號確認：A-12-03！" },
          { instruction: "依貨架編號找到商品", detail: "A-03 → A-07 → A-12，沿走道依序確認。", type: "sequence", actionLabel: "找貨",
            options: seqOpts(["A-03 貨架", "A-07 貨架", "A-12 貨架"], rand), success: "找到平板包裝了！" },
          { instruction: "把平板包裝搬上推車", detail: "雙手扶穩箱子兩側，連按大按鈕推到提貨區。", type: "repeat", actionLabel: "推車送貨", need: 3, success: "送到提貨區，客人簽收！" },
        ] };
    case "service":
      return { ...base, visual: "service", color: "#d14d8b", tool: "客服平板＋耳機",
        title: "客服體驗・客服櫃台", station: "退換貨櫃台",
        customer, order: "衣櫃少一顆螺絲，要求退貨",
        steps: [
          { instruction: "先聆聽並安撫客人", detail: "客人很生氣，第一句話很重要。", type: "choice", actionLabel: "回應客人",
            options: shuffled([opt("很抱歉造成困擾，我馬上幫您處理", true), opt("這不是我們的問題"), opt("請自己去五金行買")], rand), success: "客人情緒緩和下來！" },
          { instruction: "查庫存並補寄零件", detail: "平板查五金包庫存，登記補寄地址。", type: "tap", actionLabel: "查庫存補寄",
            options: shuffled([opt("查五金包庫存並登記補寄", true), opt("叫客人等一個月"), opt("直接退款不查")], rand), success: "五金包明天寄到！" },
          { instruction: "依序完成售後流程", detail: "登記、補償、追蹤，一步都不能少。", type: "sequence", actionLabel: "售後流程",
            options: seqOpts(["登記案件編號", "贈送小禮補償", "三天後電話追蹤"], rand), success: "客人給了五星好評！" },
        ] };
    case "cleaning":
      return { ...base, visual: "cleaning", color: "#0e7490", tool: "噴霧瓶＋抹布",
        title: "打掃體驗・生活小物區", station: "市集走道",
        customer: "賣場環境", order: "清理走道髒污",
        steps: [
          { instruction: "噴清潔劑在髒污上", detail: "對準地板飲料漬與紙屑周邊噴灑。", type: "repeat", actionLabel: "噴清潔劑", need: 3, success: "髒污軟化了！" },
          { instruction: "擦掉所有髒污點", detail: "點出走道上 4 處髒污逐一擦乾淨。", type: "multi", actionLabel: "擦拭髒污", need: 4,
            options: [opt("飲料漬", true), opt("紙屑堆", true), opt("灰塵角落", true), opt("腳印泥痕", true)], success: "走道恢復乾淨！" },
          { instruction: "把垃圾袋綁好送回收區", detail: "分類回收、換新垃圾袋、洗手消毒。", type: "sequence", actionLabel: "收尾",
            options: seqOpts(["綁好垃圾袋", "送到回收區", "換新袋＋洗手"], rand), success: "賣場煥然一新！" },
        ] };
    case "security":
      return { ...base, visual: "security", color: "#1e3a5f", tool: "對講機＋監控螢幕",
        title: "警衛體驗・巡邏站", station: "監控螢幕前",
        customer: "賣場安全", order: "巡邏與監控",
        steps: [
          { instruction: "查看監控找出可疑人物", detail: "生活小物區有人戴黑帽徘徊、頻頻回頭。", type: "choice", actionLabel: "查看監控",
            options: shuffled([opt("黑帽男子（生活小物區）", true), opt("推車媽媽"), opt("白髮阿嬤")], rand), success: "鎖定可疑人物！" },
          { instruction: "依序通報並巡邏重點區", detail: "入口 → 生活小物 → 收銀區，依序確認。", type: "sequence", actionLabel: "巡邏",
            options: seqOpts(["入口迎賓區", "生活小物區", "收銀區"], rand), success: "重點區巡邏完成！" },
          { instruction: "用對講機回報店長", detail: "回報位置、人數與狀況，請求支援待命。", type: "tap", actionLabel: "對講機回報",
            options: shuffled([opt("回報位置與狀況", true), opt("大喊抓小偷"), opt("什麼都不說")], rand), success: "店長收到回報，支援待命！" },
        ] };
    case "server":
      return { ...base, visual: "server", color: "#881337", tool: "餐盤＋點餐平板",
        title: "餐廳服務員體驗・排隊櫃檯", station: "餐廳點餐櫃檯",
        customer, order: "牛肉丸套餐 ×1、兒童餐 ×1",
        steps: [
          { instruction: "在平板輸入客人點餐", detail: "逐項點選餐點送進廚房。", type: "multi", actionLabel: "輸入點餐", need: 2,
            options: [opt("牛肉丸套餐", true, fmt(149)), opt("兒童餐", true, fmt(99))], success: "訂單送進廚房！" },
          { instruction: "收款並給取餐號碼牌", detail: "確認金額、收款、遞上號碼牌。", type: "tap", actionLabel: "收款給牌",
            options: shuffled([opt(`收款 ${fmt(248)} 給號碼牌`, true), opt("不用付錢"), opt("叫客人自己去廚房拿")], rand), success: "收款完成！" },
          { instruction: "端餐盤送到客人桌邊", detail: "雙手端穩餐盤，連按大按鈕走到座位區。", type: "repeat", actionLabel: "端盤送餐", need: 3, success: "餐點送達，客人開動！" },
        ] };
    case "driver": {
      const item = pick(products.length ? products : [{ id: "sofa3", name: "DRAGON 三人布沙發", price: 12900 }]);
      const fee = item.price >= 5000 ? 0 : 120;
      const codTotal = item.price + fee;
      const paid = Math.ceil(codTotal / 1000) * 1000;
      return { ...base, visual: "driver", color: "#17171c", tool: "送貨平板＋手推車＋商標貨車",
        title: "貨車司機體驗・送貨暫存倉庫", station: "暫存倉庫・貨車旁",
        customer, order: `${item.name} ×1・貨到付款 ${fmt(codTotal)}`,
        steps: [
          { instruction: "核對送貨單與包裹標籤", detail: "逐項確認商品、地址與貨到付款金額。", type: "multi", actionLabel: "核對訂單", need: 3,
            options: [opt(item.name, true, "包裹標籤"), opt("送貨地址與電話", true, "送貨單"), opt(`貨到付款 ${fmt(codTotal)}`, true, "收款金額")], success: "訂單核對無誤！" },
          { instruction: "把平板包裝搬上商標貨車", detail: "用手推車逐件搬運，連按大按鈕裝車固定。", type: "repeat", actionLabel: "搬運裝車", need: 3, success: "裝車完成，貨物固定牢靠！" },
          { instruction: "規劃送貨路線出發", detail: "客人住在市區大樓，卸貨區在後巷。", type: "choice", actionLabel: "路線規劃",
            options: shuffled([opt("先導航到大樓後巷卸貨區", true), opt("直接停在店門口不管"), opt("繞去海邊兜風")], rand), success: "路線規劃完成，出發！" },
          { instruction: "貨到付款收款找零", detail: `客人付 ${fmt(paid)}，應找多少？`, type: "choice", actionLabel: "收款找零",
            options: shuffled([opt(`找零 ${fmt(paid - codTotal)}`, true), opt(`找零 ${fmt(paid - codTotal + 100)}`), opt("不用找零")], rand), success: "收款找零正確！" },
          { instruction: "請客人簽收並拍照存證", detail: "簽收單與貨物照片上傳系統。", type: "tap", actionLabel: "簽收完成",
            options: shuffled([opt("簽收＋拍照上傳", true), opt("把貨丟門口就走"), opt("不用簽收")], rand), success: "送達簽收完成，客人很滿意！" },
        ] };
    }
    case "designer":
      return { ...base, visual: "designer", color: "#7c3aed", tool: "繪圖筆＋設計圖",
        title: "設計部體驗・繪圖桌", station: "獨立製造廠・全新廠區設計部",
        customer: "新品企劃", order: "小坪數沙發設計圖",
        steps: [
          { instruction: "決定設計優先考量", detail: "小坪數客人最在意什麼？", type: "choice", actionLabel: "設計方向",
            options: shuffled([opt("尺寸精準＋隱藏收納", true), opt("越花俏越好"), opt("只畫外觀不管結構")], rand), success: "設計方向確定！" },
          { instruction: "依序完成設計圖", detail: "草圖 → 尺寸標註 → 材質選定 → 3D 模型。", type: "sequence", actionLabel: "畫設計圖",
            options: seqOpts(["手繪草圖", "標註尺寸", "選定布料材質", "建立 3D 模型"], rand), success: "設計圖完成！" },
          { instruction: "送交開發部打樣", detail: "附上規格表與材質樣本。", type: "tap", actionLabel: "送交打樣",
            options: shuffled([opt("送交開發部打樣", true), opt("直接量產"), opt("丟進抽屜")], rand), success: "開發部收到設計圖！" },
        ] };
    case "developer":
      return { ...base, visual: "developer", color: "#2563eb", tool: "卡尺＋樣品",
        title: "開發部體驗・打樣台", station: "獨立製造廠・全新廠區開發部",
        customer: "設計部新圖", order: "新書桌打樣改良",
        steps: [
          { instruction: "依序完成打樣流程", detail: "做樣品、測強度、改五金、定規格。", type: "sequence", actionLabel: "打樣流程",
            options: seqOpts(["做實體樣品", "測試結構強度", "改良五金零件", "確認量產規格"], rand), success: "樣品完成！" },
          { instruction: "用卡尺量測關鍵尺寸", detail: "連按大按鈕逐點量測桌腳間距。", type: "repeat", actionLabel: "卡尺量測", need: 3, success: "尺寸誤差在 0.5mm 內！" },
          { instruction: "把樣品送測試部驗證", detail: "附上量測紀錄與改良說明。", type: "tap", actionLabel: "送測試部",
            options: shuffled([opt("送測試部驗證", true), opt("直接出貨"), opt("拆掉樣品")], rand), success: "測試部開始驗證！" },
        ] };
    case "production":
      return { ...base, visual: "production", color: "#b45309", tool: "CNC 裁切機＋捲尺",
        title: "生產部體驗・裁切區", station: "獨立製造廠・全新廠區生產部",
        customer: "生產單 #2841", order: "裁切床架側板 ×20",
        steps: [
          { instruction: "選對要裁切的板材", detail: "生產單需要床架側板，別拿錯。", type: "choice", actionLabel: "選板材",
            options: shuffled([opt("床架側板板材", true), opt("桌面"), opt("椅背")], rand), success: "板材上機！" },
          { instruction: "掌握 CNC 裁切時機", detail: "指針在綠色區間按下大按鈕下刀，裁切最精準。", type: "timing", actionLabel: "CNC 下刀", success: "裁切精準，邊緣平整！" },
          { instruction: "打磨邊緣並堆疊零件", detail: "連按大按鈕逐片打磨堆疊。", type: "repeat", actionLabel: "打磨堆疊", need: 4, success: "零件備齊，送製造部！" },
        ] };
    case "manufacturing":
      return { ...base, visual: "manufacturing", color: "#0f766e", tool: "六角扳手＋打包箱",
        title: "製造部體驗・組裝打包線", station: "獨立製造廠・全新廠區製造部",
        customer: "出貨單 #915", order: "組裝打包平板家具",
        steps: [
          { instruction: "依序打包平板包裝", detail: "清點、放五金、封箱、貼標。", type: "sequence", actionLabel: "打包流程",
            options: seqOpts(["零件清點", "放入五金包", "封箱貼標籤", "送上輸送帶"], rand), success: "打包完成！" },
          { instruction: "鎖固展示組裝件螺絲", detail: "連按大按鈕轉動扳手鎖緊。", type: "repeat", actionLabel: "鎖螺絲", need: 3, success: "組裝件鎖固完成！" },
          { instruction: "掃描出貨標籤", detail: "掃描槍對準箱上標籤登記出貨。", type: "tap", actionLabel: "掃描出貨",
            options: shuffled([opt("掃描出貨標籤", true), opt("撕掉標籤"), opt("不用登記")], rand), success: "出貨登記完成！" },
        ] };
    case "tester":
      return { ...base, visual: "tester", color: "#be123c", tool: "承重測試台＋檢測儀",
        title: "測試部體驗・測試台", station: "獨立製造廠・全新廠區測試部",
        customer: "抽檢批次", order: "椅子承重與安全測試",
        steps: [
          { instruction: "找出不合格品攔截", detail: "6 件抽檢品中有一件螺絲鬆動搖晃。", type: "choice", actionLabel: "抽檢",
            options: shuffled([opt("椅子 B・搖晃鬆動", true), opt("沙發 A・穩固"), opt("書桌 C・水平")], rand), success: "不合格品攔截成功！" },
          { instruction: "進行承重循環測試", detail: "連按大按鈕施加壓力循環。", type: "repeat", actionLabel: "承重測試", need: 4, success: "承重測試通過！" },
          { instruction: "甲醛檢測並蓋合格章", detail: "檢測儀讀數正常後蓋章放行。", type: "tap", actionLabel: "檢測蓋章",
            options: shuffled([opt("檢測合格蓋章放行", true), opt("不用檢測直接放行"), opt("全部銷毀")], rand), success: "品質把關完成！" },
        ] };
    default:
      return { ...base, visual: "manager", color: "#17171c", tool: "平板",
        title: "職位體驗", station: "工作站", customer, order: "完成任務",
        steps: [{ instruction: "完成工作", detail: "", type: "repeat", actionLabel: "工作", need: 3, success: "完成！" }] };
  }
}

const ROLE_LABEL: Record<WorkstationRole, string> = {
  boss: "G-Dragon 老闆本人", manager: "店長", sales: "銷售員", warehouse: "倉庫員", cashier: "收銀員",
  assembly: "組裝員", service: "客服人員", cleaning: "打掃人員", security: "警衛",
  chef: "廚師", server: "餐廳服務員", driver: "貨車司機", designer: "工廠・設計部", developer: "工廠・開發部",
  production: "工廠・生產部", manufacturing: "工廠・製造部", tester: "工廠・測試部",
  customer: "客人",
};

function Hands({ color, pulseKey }: { color: string; pulseKey: number }) {
  const hand = (side: "left" | "right") => (
    <svg key={`${side}-${pulseKey}`} viewBox="0 0 160 120" aria-hidden="true"
      className={`pointer-events-none absolute bottom-44 z-[5] w-24 opacity-95 sm:w-32 ${side === "left" ? "left-0" : "right-0 -scale-x-100"}`}
      style={{ animation: pulseKey ? "ws-reach .32s ease-out" : undefined }}>
      <defs>
        <pattern id={`ws-stripes-${side}`} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(24)">
          <rect width="14" height="14" fill="#ffffff" />
          <rect width="7" height="14" fill="#17171c" />
        </pattern>
      </defs>
      <path d="M0 120 L38 74 Q52 58 72 54 L104 46 Q116 43 118 52 Q119 59 108 62 L88 68 L122 60 Q134 57 135 66 Q136 74 124 77 L92 84 L118 82 Q129 82 128 90 Q127 97 116 98 L78 102 Q58 104 44 112 L30 120 Z"
        fill="#eebd94" stroke="#d99a68" strokeWidth="2" />
      {/* 黑白條紋袖＋職位色袖口＋金戒指＋鍊手環（GD 藝術家工作室風） */}
      <path d="M0 120 L30 88 L52 104 L34 120 Z" fill={`url(#ws-stripes-${side})`} />
      <path d="M26 92 L52 104 L46 112 L22 100 Z" fill={color} />
      <circle cx="104" cy="58" r="5" fill="none" stroke="#d4a017" strokeWidth="3" />
      <circle cx="92" cy="72" r="4" fill="none" stroke="#cbd5e1" strokeWidth="2.5" />
      <path d="M40 96 Q52 88 62 96" fill="none" stroke="#9ca3af" strokeWidth="3.5" strokeDasharray="4 3" />
    </svg>
  );
  return <>{hand("left")}{hand("right")}<style>{`@keyframes ws-reach{0%{transform:translateY(10px)}45%{transform:translateY(-14px)}100%{transform:translateY(0)}}`}</style></>;
}

function StationVisual({ session, stepIdx, sub, scannedTotal }: {
  session: Session; stepIdx: number; sub: number; scannedTotal: number;
}) {
  const v = session.visual;
  const progress = stepIdx + Math.min(1, sub / 3);
  return (
    <div className="relative mx-auto w-full max-w-md overflow-hidden rounded-t-[28px] border-x-4 border-t-4 border-[#17171c] bg-gradient-to-b from-[#fff7f0] via-[#ffe4ef] to-[#fff1f5] shadow-2xl" aria-label={`${session.station}工作站畫面`}>
      {/* 明亮藝術家工作室：雛菊花牆＋黑白條紋＋金框畫 */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-between px-3 pt-1 text-lg leading-none" aria-hidden="true">
        <span className="text-[#17171c]">✿</span><span className="text-[#ec6fa5]">✿</span>
        <span className="text-[#f5c542]">✿</span><span className="text-[#17171c]">✿</span>
        <span className="text-[#ec6fa5]">✿</span>
      </div>
      <div className="relative flex items-start justify-between px-3 pt-2.5">
        <span className="rounded-lg px-2.5 py-1 text-[11px] font-black text-white" style={{ background: session.color }}>
          {session.station}
        </span>
        <span className="rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-black text-white">{session.customer}</span>
      </div>
      <div className="relative flex h-36 items-end justify-center sm:h-40">
        {/* customer figure behind the counter */}
        <div className="absolute right-6 top-1 flex flex-col items-center" aria-hidden="true">
          <div className="h-9 w-9 rounded-full bg-[#f2c49b] ring-2 ring-[#d99a68]" />
          <div className="mt-0.5 h-12 w-14 rounded-t-3xl" style={{ background: session.color }} />
        </div>
        {v === "chef" && (
          <div className="relative mb-3 flex items-end gap-4" aria-hidden="true">
            <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-[#1f2937] shadow-xl ring-4 ring-[#4b5563]">
              {[0, 1, 2, 3, 4].map((i) => (
                <span key={i} className="absolute h-6 w-6 rounded-full shadow"
                  style={{
                    left: `${22 + (i % 3) * 24}%`, top: `${24 + Math.floor(i / 3) * 30}%`,
                    background: progress >= 2 ? "#7c4a21" : progress >= 1 ? "#a16207" : "#c98a5e",
                  }} />
              ))}
              {progress >= 1 && <span className="absolute -top-5 text-lg text-white/90">♨</span>}
            </div>
            <div className="mb-1 flex h-16 w-20 flex-col items-center justify-center rounded-full bg-white shadow ring-2 ring-slate-300">
              <span className="text-[10px] font-black text-slate-500">{progress >= 3 ? "擺盤完成" : "餐盤"}</span>
              {progress >= 3 && <span className="text-base font-black text-[#9a3412]">●●●</span>}
            </div>
          </div>
        )}
        {v === "assembly" && (
          <div className="relative mb-2 h-32 w-44" aria-hidden="true">
            <div className="absolute bottom-0 left-4 h-24 w-3 rotate-6 rounded bg-[#b45309] transition-all" style={{ opacity: progress >= 1 ? 1 : 0.35 }} />
            <div className="absolute bottom-0 right-4 h-24 w-3 -rotate-6 rounded bg-[#b45309] transition-all" style={{ opacity: progress >= 1 ? 1 : 0.35 }} />
            <div className="absolute bottom-10 left-6 right-6 h-5 rounded-xl bg-[#0a7a5c] shadow transition-all" style={{ opacity: progress >= 2 ? 1 : 0.3, transform: `translateY(${progress >= 2 ? 0 : 14}px)` }} />
            <div className="absolute left-8 right-8 top-0 h-10 rounded-xl bg-[#14b8a6] shadow transition-all" style={{ opacity: progress >= 3 ? 1 : 0.25 }} />
            <span className="absolute -bottom-1 left-0 right-0 text-center text-[10px] font-black text-slate-600">
              {progress >= 3 ? "組裝完成・穩固" : progress >= 2 ? "鎖螺絲中…" : progress >= 1 ? "對準定位中…" : "平板包裝零件"}
            </span>
          </div>
        )}
        {(v === "cashier" || v === "customer") && (
          <div className="mb-3 flex items-end gap-3" aria-hidden="true">
            <div className="w-36 rounded-2xl bg-[#111827] p-2.5 text-white shadow-xl">
              <div className="text-[10px] font-bold text-emerald-300">{v === "cashier" ? "收銀機 POS" : "購物清單"}</div>
              <div className="text-xs font-black leading-snug">{session.order}</div>
              <div className="mt-1 text-lg font-black text-[#f5c542]">
                {fmt(v === "cashier" ? scannedTotal : session.total)}
              </div>
              <div className="text-[10px] text-white/70">{v === "cashier" ? `已掃 ${sub}/${session.items.length} 件` : `推車 ${sub}/3 件`}</div>
            </div>
            <div className="flex flex-col gap-1">
              {session.itemPrices.map((p, i) => (
                <span key={p.name} className={`rounded-lg px-2 py-1 text-[10px] font-black shadow ${i < sub ? "bg-[#dcfce7] text-[#166534]" : "bg-white text-slate-600"}`}>
                  {i < sub ? "✓ " : ""}{p.name} {fmt(p.price)}
                </span>
              ))}
            </div>
          </div>
        )}
        {!["chef", "assembly", "cashier", "customer"].includes(v) && (
          <div className="mb-4 flex items-end gap-3" aria-hidden="true">
            <div className="flex h-24 w-40 flex-col items-center justify-center rounded-2xl bg-white/92 p-3 text-center shadow-xl ring-2" style={{ ["--tw-ring-color" as string]: session.color }}>
              <span className="flex h-11 w-11 items-center justify-center rounded-full text-lg font-black text-white" style={{ background: session.color }}>
                {v === "security" ? "監" : v === "cleaning" ? "潔" : v === "server" ? "餐" : v === "warehouse" ? "貨"
                  : v === "driver" ? "送" : v === "service" ? "服" : v === "developer" ? "研" : v === "manufacturing" ? "製"
                  : v === "designer" ? "圖" : v === "production" ? "裁" : v === "tester" ? "檢" : v === "sales" ? "售" : v === "boss" ? "老" : "管"}
              </span>
              <span className="mt-1 text-[11px] font-black text-slate-700">{session.tool}</span>
              <span className="text-[10px] font-bold text-slate-500">{session.order}</span>
            </div>
            <div className="flex flex-col gap-1">
              {session.steps.map((s, i) => (
                <span key={i} className={`rounded-full px-2 py-0.5 text-[10px] font-black ${i < stepIdx ? "bg-[#22c55e] text-white" : i === stepIdx ? "bg-[#f5c542] text-[#7c2d12]" : "bg-white/80 text-slate-500"}`}>
                  {i < stepIdx ? "✓ " : `${i + 1}. `}{s.actionLabel}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
      {/* counter / worktop */}
      <div className="h-7 bg-gradient-to-b from-[#e8c39a] to-[#cfa878] shadow-inner">
        <div className="mx-auto h-full w-3/4 bg-[repeating-linear-gradient(90deg,transparent,transparent_26px,rgba(255,255,255,.25)_27px)]" />
      </div>
    </div>
  );
}

export function WorkstationExperience(props: {
  role: WorkstationRole;
  taskTitle: string;
  branchCity: string;
  wallet: number;
  products: { id: string; name: string; price: number }[];
  onAction: (ok: boolean) => void;
  onComplete: (result: WorkstationResult) => void;
  onExit: () => void;
  onBackToRoles: () => void;
  onLook: (dx: number) => void;
}) {
  const [seed, setSeed] = useState(1);
  const session = useMemo(
    () => buildSession(props.role, seed, props.products, props.wallet),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [props.role, seed],
  );
  const [stepIdx, setStepIdx] = useState(0);
  const [sub, setSub] = useState(0);
  const [tapped, setTapped] = useState<Set<string>>(new Set());
  const [mistakes, setMistakes] = useState(0);
  const [message, setMessage] = useState("");
  const [phase, setPhase] = useState<"play" | "done" | "failed">("play");
  const [secondsLeft, setSecondsLeft] = useState(75);
  const [pulseKey, setPulseKey] = useState(0);
  const [marker, setMarker] = useState(0);
  const [result, setResult] = useState<WorkstationResult | null>(null);
  const startRef = useRef(Date.now());
  const completedRef = useRef(false);
  const advanceTimerRef = useRef<number | null>(null);
  const advancingRef = useRef(false);
  const mountedRef = useRef(true);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const markerRef = useRef(0);
  const dirRef = useRef(1);
  const joyRef = useRef<number | null>(null);
  const joyXRef = useRef(0);

  const step = session.steps[Math.min(stepIdx, session.steps.length - 1)]!;
  const scannedTotal = session.itemPrices.slice(0, tapped.size).reduce((a, p) => a + p.price, 0);

  const clearAdvanceTimer = () => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    advancingRef.current = false;
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearAdvanceTimer();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (phase !== "play") return;
    if (secondsLeft <= 0) {
      clearAdvanceTimer();
      setPhase("failed");
      return;
    }
    const timer = window.setTimeout(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, seed, secondsLeft]);

  useEffect(() => {
    if (phase !== "play" || step.type !== "timing") return;
    const timer = window.setInterval(() => {
      let next = markerRef.current + dirRef.current * 3.6;
      if (next >= 100) { next = 100; dirRef.current = -1; }
      if (next <= 0) { next = 0; dirRef.current = 1; }
      markerRef.current = next;
      setMarker(next);
    }, 40);
    return () => window.clearInterval(timer);
  }, [phase, step.type, stepIdx]);

  const reset = (nextSeed: number) => {
    clearAdvanceTimer();
    markerRef.current = 0; setMarker(0);
    setSeed(nextSeed);
    setStepIdx(0); setSub(0); setTapped(new Set()); setMistakes(0);
    setMessage(""); setPhase("play"); setSecondsLeft(75); setResult(null);
    startRef.current = Date.now();
    completedRef.current = false;
  };

  const advance = () => {
    if (!mountedRef.current || phaseRef.current !== "play") return;
    props.onAction(true);
    setPulseKey((k) => k + 1);
    setMessage(step.success);
    setSub(0); setTapped(new Set());
    if (stepIdx + 1 >= session.steps.length) {
      const seconds = Math.round((Date.now() - startRef.current) / 1000);
      const score = Math.max(200, 1000 - mistakes * 90 + Math.max(0, 75 - seconds) * 4);
      const grade = score >= 1050 ? "S" : score >= 900 ? "A" : score >= 720 ? "B" : "C";
      const reward = Math.round(score * 2.5 / 5) * 5; // 挑戰獎勵提升
      const res: WorkstationResult = {
        role: props.role, score, grade, reward, mistakes, seconds,
        total: session.total, items: session.items,
      };
      setResult(res);
      setPhase("done");
      if (!completedRef.current) {
        completedRef.current = true;
        props.onComplete(res);
      }
    } else {
      setStepIdx(stepIdx + 1);
    }
  };
  const scheduleAdvance = (delay: number) => {
    if (advancingRef.current || phaseRef.current !== "play") return;
    advancingRef.current = true;
    advanceTimerRef.current = window.setTimeout(() => {
      advanceTimerRef.current = null;
      advancingRef.current = false;
      advance();
    }, delay);
  };

  const exitWorkstation = () => { clearAdvanceTimer(); props.onExit(); };
  const backToRoles = () => { clearAdvanceTimer(); props.onBackToRoles(); };

  const mistake = (text: string) => {
    if (!mountedRef.current || phaseRef.current !== "play" || advancingRef.current) return;
    props.onAction(false);
    setPulseKey((k) => k + 1);
    setMistakes((m) => m + 1);
    setMessage(text);
  };

  const tapOption = (o: Opt) => {
    if (phase !== "play" || advancingRef.current) return;
    if (step.type === "multi") {
      if (!o.correct) { mistake(`「${o.label}」不在這次任務裡，再看清楚清單。`); return; }
      if (tapped.has(o.id)) return;
      const next = new Set(tapped); next.add(o.id);
      setTapped(next); setSub(next.size);
      props.onAction(true); setPulseKey((k) => k + 1);
      setMessage(`✓ ${o.label}（${next.size}/${step.need ?? step.options?.length ?? 0}）`);
      if (next.size >= (step.need ?? 0)) scheduleAdvance(260);
      return;
    }
    if (step.type === "sequence") {
      if (o.order === sub) {
        const next = sub + 1;
        setSub(next);
        props.onAction(true); setPulseKey((k) => k + 1);
        setMessage(`✓ ${o.label}（${next}/${step.options?.length ?? 0}）`);
        if (next >= (step.options?.length ?? 0)) scheduleAdvance(260);
      } else {
        setSub(0);
        mistake("順序不對，重新依步驟來。");
      }
      return;
    }
    if (o.correct) advance();
    else mistake("這樣做不對，換個方法試試。");
  };

  const bigAction = () => {
    if (phase !== "play" || advancingRef.current) return;
    if (step.type === "repeat") {
      const next = sub + 1;
      setSub(next);
      props.onAction(true); setPulseKey((k) => k + 1);
      setMessage(`${step.actionLabel}（${next}/${step.need ?? 0}）`);
      if (next >= (step.need ?? 0)) scheduleAdvance(240);
      return;
    }
    if (step.type === "timing") {
      if (marker >= 40 && marker <= 62) advance();
      else mistake(marker < 40 ? "太早了，還沒到最佳時機。" : "太晚了，過了最佳時機。");
      return;
    }
    // For tap/choice/multi/sequence, the big button nudges the correct tool.
    const correct = step.options?.find((o) => o.correct && !tapped.has(o.id))
      ?? step.options?.find((o) => o.order === sub);
    if (correct) tapOption(correct);
  };

  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-end" role="dialog"
      aria-label={`${ROLE_LABEL[props.role]}第一人稱工作站體驗`}>
      <div className="pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top,0px)+4.25rem)] flex justify-center px-3">
        <div className="pointer-events-auto flex max-w-md flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-2xl bg-black/68 px-3.5 py-2 text-center text-white shadow-xl backdrop-blur">
          <span className="text-[13px] font-black text-[#f5c542]">{session.title}</span>
          <span className="flex items-center gap-1 text-[11px] font-black"><Clock3 size={13} />{secondsLeft} 秒</span>
          <span className="text-[11px] font-black">步驟 {Math.min(stepIdx + 1, session.steps.length)}/{session.steps.length}</span>
          <span className="text-[11px] font-black text-emerald-300">工具：{session.tool}</span>
          <span className="w-full text-[11px] leading-snug text-white/85">
            {props.branchCity}店・{props.taskTitle}・客人：{session.customer}・{session.order}
          </span>
        </div>
      </div>

      <Hands color={session.color} pulseKey={pulseKey} />

      <div className="relative z-10 px-2">
        <StationVisual session={session} stepIdx={stepIdx} sub={sub} scannedTotal={scannedTotal} />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-md px-3 pb-safe">
        <div className="rounded-b-3xl bg-[#fffaf3]/97 p-3 shadow-2xl ring-2 ring-[#f7a8c4] backdrop-blur">
          {phase === "play" && (
            <>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-[15px] font-black leading-snug text-[#17171c]">{step.instruction}</h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{step.detail}</p>
                </div>
                <span className="shrink-0 rounded-full px-2 py-1 text-[10px] font-black text-white" style={{ background: session.color }}>
                  失誤 {mistakes}
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200" aria-label="挑戰進度">
                <div className="h-full bg-[#22c55e] transition-all"
                  style={{ width: `${((stepIdx + (step.need ? sub / step.need : 0)) / session.steps.length) * 100}%` }} />
              </div>
              {step.type === "timing" && (
                <div className="relative mt-2.5 h-5 overflow-hidden rounded-full bg-gradient-to-r from-[#fde68a] via-[#86efac] to-[#fca5a5]" aria-label="時機指針">
                  <div className="absolute inset-y-0 bg-[#22c55e]/75" style={{ left: "40%", width: "22%" }} />
                  <div className="absolute inset-y-0 w-1.5 bg-[#7c2d12]" style={{ left: `calc(${marker}% - 3px)` }} />
                </div>
              )}
              {step.options && (
                <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="工作站工具與物品">
                  {step.options.map((o) => {
                    const done = tapped.has(o.id) || (step.type === "sequence" && (o.order ?? 99) < sub);
                    return (
                      <button key={o.id} type="button" disabled={done}
                        aria-label={done ? `已完成：${o.label}` : `操作：${o.label}${o.sub ? `，${o.sub}` : ""}`}
                        onClick={() => tapOption(o)}
                        className={`min-h-11 flex-1 basis-[30%] rounded-2xl px-2.5 py-2 text-left text-[13px] font-black shadow-sm ring-1 transition ${
                          done ? "bg-[#dcfce7] text-[#166534] ring-[#86efac]" : "bg-white text-slate-800 ring-slate-200 active:bg-[#fff8d6]"
                        }`}>
                        {done ? "✓ " : ""}{o.label}
                        {o.sub && <span className="block text-[10px] font-bold text-slate-500">{o.sub}</span>}
                      </button>
                    );
                  })}
                </div>
              )}
              {message && (
                <p role="status" className="mt-2 rounded-xl bg-[#fff7fa] px-3 py-2 text-[13px] font-black text-[#075985]">{message}</p>
              )}
            </>
          )}
          {phase === "done" && result && (
            <div className="text-center">
              <Trophy size={34} className="mx-auto text-[#f59e0b]" />
              <h2 className="mt-1 text-lg font-black text-[#17171c]">
                挑戰完成・{result.grade} 級（{result.score} 分）
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                {ROLE_LABEL[props.role]}工作完成：用時 {result.seconds} 秒・失誤 {result.mistakes} 次・
                挑戰獎勵 {fmt(result.reward)}
                {result.total > 0 && <>・交易金額 {fmt(result.total)}</>}
              </p>
              <div className="mt-1 flex justify-center gap-0.5 text-[#f59e0b]" aria-label={`評級 ${result.grade}`}>
                {[1, 2, 3].map((i) => <Star key={i} size={18} fill={i <= (result.grade === "S" || result.grade === "A" ? 3 : result.grade === "B" ? 2 : 1) ? "#f59e0b" : "none"} />)}
              </div>
            </div>
          )}
          {phase === "failed" && (
            <div className="text-center">
              <Clock3 size={34} className="mx-auto text-[#b91c1c]" />
              <h2 className="mt-1 text-lg font-black text-[#7f1d1d]">時間到，挑戰未完成</h2>
              <p className="mt-1 text-sm text-slate-600">客人等太久先離開了。再挑戰一次，熟悉工具操作會更快。</p>
            </div>
          )}

          {/* Reference-style controls: joystick left, small buttons, big yellow action right */}
          <div className="mt-3 flex items-end justify-between gap-2">
            <div
              role="application" aria-label="工作站搖桿：左右拖動轉頭看工作站"
              className="relative flex h-24 w-24 shrink-0 touch-none items-center justify-center rounded-full border-2 border-white bg-black/35 shadow-xl backdrop-blur"
              onPointerDown={(e) => { joyRef.current = e.pointerId; joyXRef.current = e.clientX; (e.target as HTMLElement).setPointerCapture(e.pointerId); }}
              onPointerMove={(e) => {
                if (joyRef.current !== e.pointerId) return;
                props.onLook((joyXRef.current - e.clientX) * 0.006);
                joyXRef.current = e.clientX;
              }}
              onPointerUp={() => { joyRef.current = null; }}
              onPointerCancel={() => { joyRef.current = null; }}
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-[10px] font-black text-[#17171c] shadow">轉頭</span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <button type="button" aria-label="回到上一頁，職位選單" onClick={backToRoles}
                className="flex min-h-10 items-center gap-1 rounded-full bg-[#17171c] px-3 text-xs font-black text-white shadow">
                <ArrowLeft size={14} />回到上一頁
              </button>
              <button type="button" aria-label="操作提示"
                onClick={() => setMessage(`提示：${step.detail} 工具是「${session.tool}」，也可以按右邊大按鈕操作。`)}
                className="flex min-h-10 items-center gap-1 rounded-full bg-white px-3 text-xs font-black text-[#17171c] shadow ring-1 ring-slate-200">
                <Lightbulb size={14} />提示
              </button>
              <button type="button" aria-label="離開工作站，回到賣場" onClick={exitWorkstation}
                className="flex min-h-10 items-center gap-1 rounded-full bg-slate-200 px-3 text-xs font-black text-slate-700 shadow">
                <X size={14} />離開
              </button>
            </div>
            {phase === "play" ? (
              <button type="button" aria-label={`大按鈕操作：${step.actionLabel}`} onClick={bigAction}
                className="flex h-[92px] w-[92px] shrink-0 flex-col items-center justify-center rounded-full bg-[#f5c542] px-2 text-center text-[15px] font-black leading-tight text-[#17171c] shadow-2xl ring-4 ring-white/70 active:scale-95">
                {step.actionLabel}
                {(step.type === "repeat" || step.type === "multi") && (
                  <span className="text-[11px]">{sub}/{step.need ?? 0}</span>
                )}
              </button>
            ) : (
              <button type="button"
                aria-label={phase === "done" ? "下一位客人，繼續挑戰" : "重新挑戰"}
                onClick={() => reset(seed + 1)}
                className="flex h-[92px] w-[92px] shrink-0 flex-col items-center justify-center gap-1 rounded-full bg-[#f5c542] px-2 text-center text-[14px] font-black leading-tight text-[#17171c] shadow-2xl ring-4 ring-white/70 active:scale-95">
                <RotateCcw size={20} />
                {phase === "done" ? "下一位客人" : "重新挑戰"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
