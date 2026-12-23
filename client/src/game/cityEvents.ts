// Random current-affairs mission challenges per branch city.
// The named scenarios the player asked for (Taichung armed incident, Taipei
// in-store attack, Kaohsiung fire, Tokyo vehicle collision, Osaka customer
// in distress, Seoul celebrity crowd surge) are first-class events for
// those cities; every other branch draws analogous local challenges.
// Handling is always about safety first: evacuate, call emergency services,
// support the people involved, then reopen — never graphic detail.
import type { IncidentKind } from "./scene";

export interface CityEventChoice {
  id: string;
  label: string;
  method: string; // concrete handling steps shown to the player
  cost: number; // A$ handling cost
  sat: number; // satisfaction delta on success
  chance: number; // base success chance, boosted by security/training
  success: string;
  fail: string;
}

export interface CityEventDef {
  id: string;
  cityId?: string; // only for this branch when set
  title: string;
  desc: string;
  visual: IncidentKind; // scene actors used when it happens at your branch
  severity: 1 | 2 | 3;
  choices: CityEventChoice[];
}

const ch = (
  id: string, label: string, method: string, cost: number, sat: number,
  chance: number, success: string, fail: string,
): CityEventChoice => ({ id, label, method, cost, sat, chance, success, fail });

export const CITY_EVENTS: CityEventDef[] = [
  {
    id: "taichung-armed", cityId: "taichung", visual: "conflict", severity: 3,
    title: "台中店外槍擊事件",
    desc: "台中店外停車場傳出槍聲，客人驚慌往店內跑。先確保所有人安全，警方正在趕來。",
    choices: [
      ch("evacuate-police", "立即疏散並報警封鎖", "警衛封鎖入口、員工引導客人到賣場後方安全區，店長報警並提供監視器畫面，暫停營業配合調查。", 6000, 3, 0.82,
        "全員安全疏散，警方迅速控制現場。媒體肯定應變速度，客人對安全感大增。", "疏散時推擠造成幾位客人跌倒受傷，送醫與賠償支出增加，滿意度受影響。"),
      ch("lockdown", "落下鐵捲門全店避難", "關閉所有出入口，客人與員工集中到倉庫與員工休息區避難，廣播安撫並等待警方解除警報。", 3500, 1, 0.72,
        "全店避難成功，無人受傷。警報解除後逐區清點，順利恢復營業。", "避難時間過長，客人情緒緊張，幾位客人要求退款離場。"),
      ch("guard-cover", "警衛掩護客人撤離", "值班警衛在入口掩護，員工分批帶客人從卸貨區後門撤到集合點，清點人數後通報警方。", 4500, 2, 0.66,
        "撤離井然有序，警衛的冷靜應對獲得客人與警方稱讚。", "撤離路線一度混亂，所幸無人受傷，但營業中斷較久。"),
    ],
  },
  {
    id: "taipei-attack", cityId: "taipei", visual: "conflict", severity: 3,
    title: "台北店內隨機攻擊事件",
    desc: "台北創始店內有人突然攻擊客人，現場尖叫四起。警衛已衝上前，必須立刻保護客人並制止傷害擴大。",
    choices: [
      ch("guard-restrain", "警衛制伏＋疏散周邊", "警衛合力制伏攻擊者，員工疏散周邊客人、封鎖該區，店長報警並叫救護車協助受傷客人。", 7000, 3, 0.78,
        "攻擊者被迅速制伏，受傷客人送醫治療。果斷應變讓客人安心，媒體正面報導。", "制伏過程有人受傷，醫療與賠償支出增加，店譽一度受損。"),
      ch("evacuate-store", "全店緊急疏散", "廣播疏散全店客人到停車場集合點，警衛拖住攻擊者等待警方，員工清點人數並安撫客人。", 5500, 2, 0.8,
        "疏散迅速確實，警方到場逮捕攻擊者，全員平安。", "疏散時商品被撞倒損壞，清理與賠償支出不少。"),
      ch("isolate", "隔離封鎖該區", "拉下該區防火捲門隔離攻擊者，其他區域客人由員工帶往出口，等待特警到場處理。", 4000, 1, 0.68,
        "隔離成功，攻擊者被困在封鎖區由警方逮捕，其他客人安全離場。", "隔離區商品損壞嚴重，後續修繕與停業損失增加。"),
    ],
  },
  {
    id: "kaohsiung-fire", cityId: "kaohsiung", visual: "power", severity: 3,
    title: "高雄店火警",
    desc: "高雄店倉庫區冒出濃煙，火警警報大作，客人開始往出口移動。必須疏散並控制火勢。",
    choices: [
      ch("evacuate-fire", "疏散＋滅火器初期滅火", "員工引導客人沿逃生路線疏散到停車場，警衛用滅火器控制初期火勢並通報消防隊，清點人數。", 8000, 3, 0.8,
        "疏散完成、火勢在消防隊到達前受控，全員平安，損失降到最低。", "濃煙擴散比預期快，部分庫存燒毀，停業清理數日。"),
      ch("sprinkler", "啟動灑水＋斷電", "啟動自動灑水系統並切斷該區電源，疏散客人，消防隊到場後配合灌救與排煙。", 10000, 2, 0.74,
        "灑水成功壓制火勢，消防隊確認安全後逐步恢復營業。", "灑水造成大批商品泡水損壞，保險理賠前先墊付清理費。"),
      ch("close-store", "全店停業配合消防檢查", "立即停業疏散，配合消防隊全面檢查電線與倉庫，公告客人退換貨與重新開業時間。", 12000, 1, 0.88,
        "全面檢查排除隱患，重新開業時客人回流，安全形象加分。", "停業時間拉長，營收損失與客人流失明顯。"),
    ],
  },
  {
    id: "tokyo-collision", cityId: "tokyo", visual: "conflict", severity: 3,
    title: "東京店內車輛撞人事件",
    desc: "東京店停車場一輛車失控衝進店門口展示區，撞倒陳列並有人倒地。需要急救、疏散與封鎖現場。",
    choices: [
      ch("first-aid", "急救傷者＋封鎖現場", "員工先做初步急救並叫救護車，警衛封鎖入口與事故區，疏散客人，保留監視器畫面給警方。", 7500, 3, 0.8,
        "傷者及時送醫，現場封鎖完整，警方與客人肯定處理速度。", "傷者傷勢較重，賠償與修繕支出增加，入口停業整修。"),
      ch("evacuate-entrance", "疏散入口改走側門", "關閉正門事故區，引導客人改走側門進出，工程人員檢查玻璃與結構安全。", 5000, 2, 0.76,
        "動線切換順利，營業未中斷太久，結構確認安全。", "側門動線擁擠，客人抱怨，幾位客人取消購物。"),
      ch("close-repair", "停業修繕入口", "全店停業一天修繕入口與展示區，公告客人並提供線上購物與到府服務補償。", 9000, 1, 0.86,
        "修繕完成並加裝防撞護欄，重新開業後安全感提升。", "停業損失不小，防撞工程追加預算。"),
    ],
  },
  {
    id: "osaka-distress", cityId: "osaka", visual: "couple", severity: 3,
    title: "大阪客人情緒危機",
    desc: "大阪店一位客人在賣場情緒崩潰，疑似有傷害自己的念頭。需要溫和陪伴、保護隱私並聯繫專業協助。",
    choices: [
      ch("support", "溫和陪伴＋聯繫專業協助", "受訓員工在安靜角落陪伴傾聽、不圍觀不拍照，店長聯繫救護與心理危機專線，通知家屬到場。", 2500, 4, 0.84,
        "客人情緒逐漸平穩，由專業人員接手協助。周邊客人感受到店家的溫暖與專業。", "客人情緒一度激動，幸好員工持續陪伴，最終由救護人員安全接手。"),
      ch("quiet-room", "引導到安靜休息室", "員工輕聲引導客人到員工休息室，提供水與毛毯，聯繫家屬與專業人員，疏散圍觀客人保護隱私。", 1800, 3, 0.78,
        "隱私受到保護，客人平靜下來與家屬會合，事件圓滿落幕。", "休息室一度人手不足，店長親自陪伴才穩定下來。"),
      ch("medical", "立即叫救護車", "先確保現場安全距離，叫救護車到場評估，員工陪伴等待並安撫周邊客人。", 3000, 2, 0.72,
        "救護人員到場協助，客人獲得專業照顧，賣場恢復平靜。", "等待時間較長，圍觀客人一度聚集，員工花了些時間疏導。"),
    ],
  },
  {
    id: "seoul-celebrity", cityId: "seoul", visual: "conflict", severity: 2,
    title: "首爾明星到店人潮暴增",
    desc: "首爾店來了知名藝人消費，消息傳開後粉絲湧入，入口與收銀區開始推擠，必須控管人潮。",
    choices: [
      ch("crowd-control", "人流管制＋分流動線", "警衛在入口實施人流管制，員工拉起紅龍分流排隊，藝人由專人陪同走貴賓動線，廣播提醒保持距離。", 4000, 4, 0.8,
        "人潮井然有序，藝人開心購物並在社群分享，首爾店人氣與營收暴增！", "管制初期一度推擠，幾位客人抱怨，幸好很快穩定下來。"),
      ch("vip-room", "邀請藝人到貴賓休息室", "請藝人到貴賓休息室選購，員工把商品送進去挑選，賣場恢復正常逛街秩序。", 3000, 3, 0.76,
        "藝人在貴賓室完成大額採購，賣場秩序恢復，粉絲在店外拍照打卡帶動人氣。", "粉絲聚集店外久久不散，停車場一度壅塞。"),
      ch("extend-hours", "延長營業疏散人潮", "宣布延長營業兩小時並加派收銀線，讓粉絲分批入場購物，警衛維持排隊秩序。", 5500, 3, 0.7,
        "延長營業消化人潮，當日營收創新高，員工加班費也值得。", "員工疲累、人潮消化比預期慢，收尾到深夜。"),
    ],
  },
  // ---- Analogous challenges for every other branch ----
  {
    id: "flood", visual: "water", severity: 2,
    title: "暴雨淹水倒灌",
    desc: "當地暴雨，雨水從入口倒灌進賣場，地面濕滑、客人受困店內。",
    choices: [
      ch("sandbag", "沙包擋水＋防滑墊", "員工搬沙包堵入口、鋪防滑墊與警示牌，疏導客人到高處座位區等待雨勢減小。", 3500, 2, 0.78,
        "擋水成功，客人安全等待後離場，商品損失輕微。", "水勢較大，部分低層商品泡水，清理支出增加。"),
      ch("close-early", "提前打烊疏散", "廣播提前打烊，協助客人叫車離開，員工把貴重商品搬到高處。", 4500, 1, 0.82,
        "客人安全離場，商品保全，隔日正常開業。", "提前打烊損失晚間營收，幾位客人抱怨白跑一趟。"),
    ],
  },
  {
    id: "missing-child", visual: "kid", severity: 2,
    title: "孩童走失協尋",
    desc: "一位家長焦急表示孩子在賣場走失，請求協助尋找。",
    choices: [
      ch("search-team", "廣播＋分區搜尋", "廣播描述特徵，員工分區搜尋樣品空間與兒童區，警衛守住出口確認孩童未離店。", 1200, 4, 0.86,
        "孩子在兒童遊戲區被找到，家長感激涕零，店家口碑大好。", "找了好一陣子才在展示床旁找到，家長情緒一度激動。"),
      ch("cctv", "調閱監視器追蹤", "警衛調閱監視器追蹤孩童動向，員工依畫面前往接應並安撫家長。", 1500, 3, 0.8,
        "監視器迅速定位，孩子平安回到家長身邊。", "部分角度死角，搜尋時間拉長，幸好平安找到。"),
    ],
  },
  {
    id: "medical", visual: "couple", severity: 2,
    title: "客人身體不適倒地",
    desc: "一位客人在賣場突然暈倒，周邊客人圍了過來。",
    choices: [
      ch("aed", "AED＋叫救護車", "受訓員工取 AED 評估、保持呼吸道暢通，店長叫救護車並疏散圍觀客人保留通道。", 2000, 4, 0.82,
        "客人恢復意識送醫檢查，家屬感謝店員的急救訓練。", "客人送醫後需住院觀察，店家派人慰問並協助保險事宜。"),
      ch("rest-area", "移到休息區照護", "員工把客人移到陰涼休息區平躺、提供水與毛毯，聯繫家屬到場。", 1200, 2, 0.7,
        "客人休息後好轉，由家屬陪同離開。", "客人狀況反覆，最終還是叫了救護車送醫。"),
    ],
  },
  {
    id: "pos-outage", visual: "power", severity: 2,
    title: "收銀系統大當機",
    desc: "POS 系統全面當機，收銀區大排長龍，客人開始不耐煩。",
    choices: [
      ch("manual-checkout", "啟動人工結帳", "收銀員改用計算機與手寫收據結帳，客服發放飲料安撫排隊客人，IT 遠端搶修。", 2500, 2, 0.76,
        "人工結帳消化隊伍，系統修復後逐筆補登，客人體諒。", "人工結帳出錯幾筆，後續對帳花了不少時間。"),
      ch("discount-wait", "全場折扣安撫等待", "宣布等待客人享 9 折，員工逐線說明進度，系統修復後優先結帳。", 5000, 3, 0.8,
        "折扣安撫奏效，客人耐心等待，修復後營收反而衝高。", "折扣成本不低，隊伍仍消化緩慢。"),
    ],
  },
  {
    id: "protest", visual: "conflict", severity: 2,
    title: "店外抗議聚集",
    desc: "店外聚集抗議人群，入口被堵住，客人進出困難。",
    choices: [
      ch("dialogue", "店長出面溝通", "店長出面傾聽訴求、說明公司立場，協調保留出入口通道，警衛維持秩序不衝突。", 2000, 2, 0.72,
        "溝通後人群讓出通道，和平落幕，媒體報導店家理性應對。", "溝通一度僵持，營業受影響半天才散去。"),
      ch("side-entrance", "改走側門進出", "關閉正門，引導客人改走側門與停車場通道，公告說明並加派員工指引。", 1800, 1, 0.8,
        "側門動線順暢，營業維持，人群稍晚自行散去。", "側門標示不清，幾位客人找不到入口抱怨。"),
    ],
  },
  {
    id: "food-safety", visual: "water", severity: 2,
    title: "餐廳食安疑慮",
    desc: "有客人反映餐廳餐點疑似不新鮮，社群開始出現討論，必須立即處理。",
    choices: [
      ch("recall-check", "下架檢查＋公開說明", "立即下架該批食材、封存檢驗，公告說明與退費方案，廚房全面清潔消毒。", 6000, 3, 0.8,
        "檢驗結果出爐前先下架，透明處理贏回信任，社群風向轉正。", "檢驗耗時，餐廳停業兩天，營收受影響。"),
      ch("compensate", "慰問補償客人", "店長親自慰問反映的客人、負擔檢查費用，廚師重新檢視食材保存流程。", 4500, 2, 0.74,
        "客人接受慰問並刪除貼文，流程改善後餐廳人氣回升。", "討論持續延燒，需要再發一次公開說明。"),
    ],
  },
  {
    id: "heatwave", visual: "typhoon", severity: 1,
    title: "熱浪來襲冷氣吃緊",
    desc: "當地熱浪，賣場冷氣負荷過大，客人紛紛進店避暑，人潮與溫度一起上升。",
    choices: [
      ch("cooling-zone", "設置避暑休息區", "開放餐廳座位為避暑區、免費提供飲水，工程人員檢查冷氣系統。", 2200, 3, 0.82,
        "避暑區大受歡迎，客人順便購物，營收與口碑雙贏。", "冷氣仍吃緊，部分區域悶熱，客人提前離場。"),
      ch("rent-cooling", "租用移動冷氣", "緊急租用移動冷氣加強降溫，員工輪班休息避免中暑。", 3800, 2, 0.78,
        "溫度降下來，賣場恢復舒適，員工狀態也穩定。", "租用費用不低，熱浪持續多日成本累積。"),
    ],
  },
  {
    id: "viral-video", visual: "conflict", severity: 1,
    title: "網紅拍片人潮湧入",
    desc: "網紅在店內拍片爆紅，大批粉絲湧入打卡，熱門展示區被圍得水洩不通。",
    choices: [
      ch("photo-zone", "設置打卡專區分流", "把熱門展示複製到打卡專區，員工引導排隊拍照，其他區域維持逛街動線。", 2800, 4, 0.8,
        "打卡專區爆紅，粉絲排隊拍照順便購物，營收明顯成長。", "專區仍擁擠，警衛花了些時間維持秩序。"),
      ch("limit-entry", "入口限流", "入口限流分批入場，廣播說明等待時間，提供線上目錄先挑選。", 1500, 1, 0.72,
        "限流後店內舒適，客人購物品質提升。", "門外排隊人潮抱怨，幾位客人放棄入場。"),
    ],
  },
  {
    id: "suspicious-package", visual: "thief", severity: 3,
    title: "可疑包裹警報",
    desc: "入口發現無人認領的可疑包裹，警衛不敢大意，建議疏散並通報警方。",
    choices: [
      ch("evacuate-package", "疏散＋通報警方", "疏散入口周邊客人、封鎖區域，通報警方防爆小組到場檢查，廣播安撫。", 5000, 3, 0.84,
        "警方確認是客人遺忘的購物袋，虛驚一場，謹慎處理獲得肯定。", "疏散耗時，營業中斷，客人行程受影響。"),
      ch("isolate-check", "隔離包裹調監視器", "警衛隔離包裹不觸碰，調閱監視器確認來源，同時疏散最近區域客人。", 3000, 2, 0.7,
        "監視器顯示是客人遺落，聯繫失主領回，事件落幕。", "來源一時無法確認，最終仍請警方到場處理。"),
    ],
  },
  {
    id: "elevator", visual: "power", severity: 2,
    title: "電梯故障受困",
    desc: "賣場電梯故障，幾位客人受困在內，按下緊急鈴求救。",
    choices: [
      ch("rescue-team", "通話安撫＋維修救援", "員工透過對講機安撫受困客人，維修廠商緊急到場，警衛封鎖電梯口引導改走樓梯。", 3500, 3, 0.82,
        "客人平安脫困，店家送上慰問禮券，危機處理獲得好評。", "救援耗時較久，客人情緒緊張，後續慰問與補償增加。"),
      ch("fire-rescue", "請消防隊協助", "直接請消防隊到場救援，員工在外安撫家屬並準備飲水與休息區。", 4200, 2, 0.78,
        "消防隊迅速救出客人，檢查後電梯停用檢修。", "電梯停用多日，行動不便客人受影響需專人協助。"),
    ],
  },
];

export function cityEventsFor(branchId: string): CityEventDef[] {
  const named = CITY_EVENTS.filter((e) => e.cityId === branchId);
  const generic = CITY_EVENTS.filter((e) => !e.cityId);
  // Named city scenarios are weighted in heavily for their own branch.
  return [...named, ...named, ...generic];
}
