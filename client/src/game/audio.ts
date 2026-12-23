// G-Dragon FURNITURE — 遊戲聲音引擎（全部即時合成，不使用任何有版權歌曲）
//
// 1. 背景音樂：每間分店依當地國家城市的流行音樂風格，即時生成原創旋律
//    （台北華語流行、東京 J-Pop、首爾 K-Pop、香港粵語流行、曼谷 T-Pop、
//    巴黎法式流行、維也納圓舞曲、斯德哥爾摩迪斯可流行、紐約嘻哈律動…）。
//    換分店時在下一個小節自動切換風格、速度、音階與鼓點。
// 2. 說話語音：人物頭上的說話泡泡文字全部顯示中文，發音維持當地城市
//    國家語言——朗讀的是與中文泡泡同意思的當地語言台詞（瀏覽器
//    speechSynthesis 依 BCP47 語言挑選最接近的系統語音；裝置沒有該
//    語言語音時會用預設語音以該語言發音規則朗讀）。
// 3. 場景動作音效：腳步、推車、開門迎賓鈴、結帳掃描、收銀機、組裝敲打、
//    電動起子、廚房煎肉丸、服務鈴、貨車喇叭與倒車嗶聲、警報、雷聲等，
//    全部以 WebAudio 合成；另有賣場人聲環境音與下雨聲。
//
// 效能考量：音樂排程器每 90ms 預排 0.18 秒內的音符，每步最多約 4 個
// oscillator；語音節流為最快每 7 秒一句且同時只說一句，避免卡頓。

export interface BranchAudioProfile {
  branchId: string;
  lang: string;          // BCP47 語言代碼（語音朗讀用）
  languageName: string;  // 說話語言（中文顯示名）
  genre: string;         // 當地流行音樂風格（中文顯示名）
  bpm: number;
  root: number;          // 主音 MIDI（旋律基準）
  scale: number[];       // 音階（半音）
  prog: number;          // 和弦進行預設編號
  drums: DrumStyle;
  lead: OscillatorType;  // 主旋律音色
  arp: boolean;          // 是否加琶音伴奏
  customerLines: string[];
  staffLines: string[];
}

type DrumStyle = "pop" | "four" | "hiphop" | "latin" | "folk" | "disco" | "waltz" | "swing" | "electro" | "rock";

interface LangPack {
  lang: string;
  languageName: string;
  customerLines: string[];
  staffLines: string[];
}

const LANGS: Record<string, LangPack> = {
  nb: {
    lang: "nb-NO", languageName: "挪威語",
    customerLines: ["Denne sofaen er så behagelig!", "Hvor er kjøttbollemåltidet?", "Dette skapet har stor plass", "Kan dere levere hjem?"],
    staffLines: ["Velkommen, trenger du hjelp?", "Neste kunde til kassen", "Kjøttbollene er klare!", "Leveringen drar, signer for betaling ved levering!"],
  },
  zhTW: {
    lang: "zh-TW", languageName: "國語（台灣）",
    customerLines: ["這張沙發好舒服！", "請問肉丸套餐在哪裡？", "這個衣櫃收納好大", "可以送貨到府嗎？"],
    staffLines: ["歡迎光臨，需要幫忙介紹嗎？", "下一位客人請結帳", "牛肉丸出餐了！", "送貨出發，貨到付款請簽收！"],
  },
  ja: {
    lang: "ja-JP", languageName: "日語",
    customerLines: ["このソファ、座り心地がいい！", "ミートボールはどこですか？", "このクローゼット、収納が大きい", "配送してもらえますか？"],
    staffLines: ["いらっしゃいませ。ご案内しましょうか？", "次のお客様、レジへどうぞ", "ミートボールができました！", "配達に出発します。代金引換のサインをお願いします！"],
  },
  ko: {
    lang: "ko-KR", languageName: "韓語",
    customerLines: ["이 소파 정말 편해요!", "미트볼 세트는 어디에 있어요?", "이 옷장 수납이 정말 커요", "집까지 배송되나요?"],
    staffLines: ["어서 오세요. 도와드릴까요?", "다음 손님, 계산대로 오세요", "미트볼 나왔습니다!", "배송 출발합니다. 착불 서명 부탁드립니다!"],
  },
  yue: {
    lang: "yue-HK", languageName: "粵語（香港）",
    customerLines: ["呢張梳化坐得好舒服！", "請問肉丸餐喺邊度？", "呢個衣櫃收納好大", "可唔可以送貨上門？"],
    staffLines: ["歡迎光臨，需要幫手介紹嗎？", "下一位客人請埋單", "牛肉丸出餐喇！", "送貨出發喇，貨到付款請簽收！"],
  },
  zhCN: {
    lang: "zh-CN", languageName: "普通话",
    customerLines: ["这张沙发坐起来好舒服！", "请问肉丸套餐在哪里？", "这个衣柜收纳空间好大", "可以送货到家吗？"],
    staffLines: ["欢迎光临，需要帮忙介绍吗？", "下一位客人请结账", "牛肉丸出餐了！", "送货出发，货到付款请签收！"],
  },
  th: {
    lang: "th-TH", languageName: "泰語",
    customerLines: ["โซฟาตัวนี้ นั่งสบายมาก!", "ชุดมีทบอล อยู่ตรงไหนคะ?", "ตู้เสื้อผ้าใบนี้ เก็บของได้เยอะมาก", "ส่งถึงบ้านได้ไหมคะ?"],
    staffLines: ["ยินดีต้อนรับค่ะ ให้ช่วยแนะนำไหมคะ?", "เชิญลูกค้าท่านต่อไปที่แคชเชียร์ค่ะ", "มีทบอลเสร็จแล้วค่ะ!", "ออกส่งของแล้วค่ะ กรุณาเซ็นรับและชำระเงินปลายทางค่ะ!"],
  },
  ms: {
    lang: "ms-MY", languageName: "馬來語",
    customerLines: ["Sofa ini sangat selesa!", "Di mana set bebola daging?", "Almari ini ruang simpanannya besar", "Boleh hantar ke rumah?"],
    staffLines: ["Selamat datang. Boleh saya bantu?", "Pelanggan seterusnya, sila ke kaunter", "Bebola daging sudah siap!", "Penghantaran bermula. Sila tandatangan dan bayar semasa terima!"],
  },
  vi: {
    lang: "vi-VN", languageName: "越南語",
    customerLines: ["Chiếc sofa này ngồi thoải mái quá!", "Phần thịt viên ở đâu vậy?", "Tủ quần áo này chứa được nhiều đồ", "Có giao hàng tận nhà không?"],
    staffLines: ["Chào mừng quý khách. Tôi có thể giúp gì?", "Mời khách tiếp theo đến quầy thanh toán", "Thịt viên đã xong rồi!", "Bắt đầu giao hàng. Vui lòng ký nhận và thanh toán khi nhận hàng!"],
  },
  enSG: {
    lang: "en-SG", languageName: "英語（新加坡）",
    customerLines: ["This sofa is so comfy!", "Where is the meatball set?", "This wardrobe has so much storage", "Can you deliver to my home?"],
    staffLines: ["Welcome in! Can I help you find anything?", "Next customer, please come to the till", "Meatballs are ready!", "Delivery on its way. Please sign and pay on delivery!"],
  },
  enAU: {
    lang: "en-AU", languageName: "英語（澳洲）",
    customerLines: ["This sofa is so comfy!", "Where's the meatball meal?", "This wardrobe has heaps of storage", "Can you deliver to my place?"],
    staffLines: ["G'day, welcome in! Need a hand?", "Next customer, please come to the till", "Meatballs are ready!", "Delivery's heading out. Please sign and pay on delivery!"],
  },
  enGB: {
    lang: "en-GB", languageName: "英語（英國）",
    customerLines: ["This sofa is so comfy!", "Where is the meatball meal?", "This wardrobe has so much storage", "Do you deliver to my home?"],
    staffLines: ["Welcome in! Can I help you find anything?", "Next customer, please come to the till", "Meatballs are ready!", "Delivery on its way. Please sign and pay on delivery!"],
  },
  enUS: {
    lang: "en-US", languageName: "英語（美國）",
    customerLines: ["This sofa is so comfy!", "Where's the meatball combo?", "This wardrobe has so much storage", "Can you deliver to my home?"],
    staffLines: ["Welcome in! Can I help you find anything?", "Next customer, please come to the register", "Meatballs are ready!", "Delivery on its way. Please sign and pay on delivery!"],
  },
  fr: {
    lang: "fr-FR", languageName: "法語",
    customerLines: ["Ce canapé est tellement confortable !", "Où est le menu boulettes ?", "Cette armoire a tellement de rangement", "Vous livrez à domicile ?"],
    staffLines: ["Bienvenue ! Je peux vous aider ?", "Client suivant, à la caisse s'il vous plaît", "Les boulettes sont prêtes !", "Livraison en route. Signez et payez à la livraison, s'il vous plaît !"],
  },
  nl: {
    lang: "nl-NL", languageName: "荷蘭語",
    customerLines: ["Deze bank zit zo lekker!", "Waar is het gehaktballenmenu?", "Deze kast heeft zoveel opbergruimte", "Bezorgen jullie aan huis?"],
    staffLines: ["Welkom! Kan ik u ergens mee helpen?", "Volgende klant, naar de kassa graag", "De gehaktballen zijn klaar!", "Bezorging onderweg. Teken en betaal bij levering, alstublieft!"],
  },
  de: {
    lang: "de-DE", languageName: "德語",
    customerLines: ["Dieses Sofa ist so bequem!", "Wo ist das Fleischbällchen-Menü?", "Dieser Schrank hat so viel Stauraum", "Liefern Sie auch nach Hause?"],
    staffLines: ["Willkommen! Kann ich Ihnen helfen?", "Der nächste Kunde bitte zur Kasse", "Die Fleischbällchen sind fertig!", "Lieferung unterwegs. Bitte unterschreiben und bei Lieferung zahlen!"],
  },
  deAT: {
    lang: "de-AT", languageName: "德語（奧地利）",
    customerLines: ["Dieses Sofa ist so bequem!", "Wo ist das Fleischbällchen-Menü?", "Dieser Schrank hat so viel Stauraum", "Liefern Sie auch nach Hause?"],
    staffLines: ["Herzlich willkommen! Kann ich Ihnen helfen?", "Der nächste Kunde bitte zur Kasse", "Die Fleischbällchen sind fertig!", "Lieferung unterwegs. Bitte unterschreiben und bei Lieferung zahlen!"],
  },
  it: {
    lang: "it-IT", languageName: "義大利語",
    customerLines: ["Questo divano è comodissimo!", "Dov'è il menu con le polpette?", "Questo armadio ha tantissimo spazio", "Consegnate anche a domicilio?"],
    staffLines: ["Benvenuti! Posso aiutarvi?", "Prossimo cliente, alla cassa per favore", "Le polpette sono pronte!", "Consegna in partenza. Firmate e pagate alla consegna, per favore!"],
  },
  es: {
    lang: "es-ES", languageName: "西班牙語",
    customerLines: ["¡Este sofá es comodísimo!", "¿Dónde está el menú de albóndigas?", "Este armario tiene muchísimo espacio", "¿Hacen entrega a domicilio?"],
    staffLines: ["¡Bienvenidos! ¿Puedo ayudarles en algo?", "Siguiente cliente, a la caja por favor", "¡Las albóndigas están listas!", "¡Entrega en camino! Firme y pague contra entrega, por favor."],
  },
  cs: {
    lang: "cs-CZ", languageName: "捷克語",
    customerLines: ["Tahle pohovka je tak pohodlná!", "Kde je menu s masovými kuličkami?", "Tahle skříň má tolik úložného prostoru", "Doručujete i domů?"],
    staffLines: ["Vítejte! Mohu vám nějak pomoci?", "Další zákazník, prosím k pokladně", "Masové kuličky jsou hotové!", "Doručení vyráží. Podepište a zaplaťte při převzetí, prosím!"],
  },
  da: {
    lang: "da-DK", languageName: "丹麥語",
    customerLines: ["Denne sofa er så behagelig!", "Hvor er kødbollmenuen?", "Dette skab har så meget opbevaringsplads", "Leverer I også til hjemmet?"],
    staffLines: ["Velkommen! Kan jeg hjælpe med noget?", "Næste kunde, til kassen tak", "Kødbollerne er klar!", "Levering på vej. Underskriv og betal ved levering, tak!"],
  },
  sv: {
    lang: "sv-SE", languageName: "瑞典語",
    customerLines: ["Den här soffan är så bekväm!", "Var finns köttbullsmenyn?", "Den här garderoben har så mycket förvaring", "Levererar ni hem?"],
    staffLines: ["Välkommen! Kan jag hjälpa till med något?", "Nästa kund, till kassan tack", "Köttbullarna är klara!", "Leverans på väg. Skriv under och betala vid leverans, tack!"],
  },
  id: {
    lang: "id-ID", languageName: "印尼語",
    customerLines: ["Sofa ini nyaman sekali!", "Di mana set bakso dagingnya?", "Lemari ini ruang penyimpanannya besar", "Bisa diantar ke rumah?"],
    staffLines: ["Selamat datang. Bisa saya bantu?", "Pelanggan berikutnya, silakan ke kasir", "Bakso dagingnya sudah siap!", "Pengiriman berangkat. Silakan tanda tangan dan bayar di tempat!"],
  },
  fil: {
    lang: "fil-PH", languageName: "菲律賓語",
    customerLines: ["Ang komportable ng sofa na ito!", "Nasaan ang meatball set?", "Ang laki ng storage ng aparador na ito", "Pwede bang i-deliver sa bahay?"],
    staffLines: ["Maligayang pagdating! Matutulungan ko ba kayo?", "Susunod na customer, sa kahera po", "Handa na ang meatballs!", "Paalis na ang delivery. Pakipirmahan at bayaran pagdating!"],
  },
  hi: {
    lang: "hi-IN", languageName: "印地語",
    customerLines: ["यह सोफा बहुत आरामदायक है!", "मीटबॉल सेट कहाँ है?", "इस अलमारी में बहुत जगह है", "क्या घर तक डिलीवरी होगी?"],
    staffLines: ["स्वागत है! मैं आपकी क्या मदद करूँ?", "अगला ग्राहक, कृपया काउंटर पर आएं", "मीटबॉल तैयार हैं!", "डिलीवरी निकल रही है। कृपया साइन करें और डिलीवरी पर भुगतान करें!"],
  },
  ar: {
    lang: "ar-AE", languageName: "阿拉伯語",
    customerLines: ["هذه الأريكة مريحة جداً!", "أين وجبة كرات اللحم؟", "هذه الخزانة واسعة جداً", "هل توصلون إلى المنزل؟"],
    staffLines: ["مرحباً بكم! هل يمكنني مساعدتكم؟", "العميل التالي، إلى الكاشير من فضلكم", "كرات اللحم جاهزة!", "التوصيل في الطريق. وقّعوا وادفعوا عند الاستلام من فضلكم!"],
  },
  arEG: {
    lang: "ar-EG", languageName: "阿拉伯語（埃及）",
    customerLines: ["الكنبة دي مريحة أوي!", "وجبة كرات اللحم فين؟", "الدولاب ده واسع أوي", "ممكن توصلوا للبيت؟"],
    staffLines: ["أهلاً وسهلاً! أقدر أساعدكم في إيه؟", "العميل اللي بعده، على الكاشير لو سمحتم", "كرات اللحم جاهزة!", "التوصيل طالع. وقّعوا وادفعوا عند الاستلام لو سمحتم!"],
  },
  el: {
    lang: "el-GR", languageName: "希臘語",
    customerLines: ["Αυτός ο καναπές είναι τόσο άνετος!", "Πού είναι το μενού με κεφτεδάκια;", "Αυτή η ντουλάπα έχει τόσο χώρο", "Κάνετε παράδοση στο σπίτι;"],
    staffLines: ["Καλώς ήρθατε! Μπορώ να βοηθήσω;", "Επόμενος πελάτης, στο ταμείο παρακαλώ", "Τα κεφτεδάκια είναι έτοιμα!", "Η παράδοση ξεκινά. Υπογράψτε και πληρώστε κατά την παράδοση!"],
  },
  pt: {
    lang: "pt-PT", languageName: "葡萄牙語",
    customerLines: ["Este sofá é tão confortável!", "Onde está o menu de almôndegas?", "Este armário tem tanto espaço", "Entregam em casa?"],
    staffLines: ["Bem-vindos! Posso ajudar?", "Próximo cliente, à caixa por favor", "As almôndegas estão prontas!", "Entrega a caminho. Assine e pague na entrega, por favor!"],
  },
  ptBR: {
    lang: "pt-BR", languageName: "葡萄牙語（巴西）",
    customerLines: ["Este sofá é muito confortável!", "Onde fica o combo de almôndegas?", "Este guarda-roupa tem muito espaço", "Vocês entregam em casa?"],
    staffLines: ["Bem-vindos! Posso ajudar?", "Próximo cliente, no caixa por favor", "As almôndegas estão prontas!", "Entrega a caminho. Assine e pague na entrega, por favor!"],
  },
  enIE: {
    lang: "en-IE", languageName: "英語（愛爾蘭）",
    customerLines: ["This sofa is so comfy!", "Where's the meatball meal?", "This wardrobe has loads of storage", "Do you deliver to my home?"],
    staffLines: ["Welcome in! Can I give you a hand?", "Next customer, to the till please", "Meatballs are ready!", "Delivery on its way. Sign and pay on delivery, please!"],
  },
  deCH: {
    lang: "de-CH", languageName: "德語（瑞士）",
    customerLines: ["Dieses Sofa ist so bequem!", "Wo ist das Fleischbällchen-Menü?", "Dieser Schrank hat so viel Stauraum", "Liefern Sie auch nach Hause?"],
    staffLines: ["Herzlich willkommen! Kann ich Ihnen helfen?", "Der nächste Kunde bitte zur Kasse", "Die Fleischbällchen sind fertig!", "Lieferung unterwegs. Bitte unterschreiben und bei Lieferung zahlen!"],
  },
  esMX: {
    lang: "es-MX", languageName: "西班牙語（墨西哥）",
    customerLines: ["¡Este sofá está comodísimo!", "¿Dónde está el combo de albóndigas?", "Este clóset tiene muchísimo espacio", "¿Hacen entrega a domicilio?"],
    staffLines: ["¡Bienvenidos! ¿En qué puedo ayudarles?", "Siguiente cliente, a la caja por favor", "¡Las albóndigas están listas!", "¡Entrega en camino! Firme y pague contra entrega, por favor."],
  },
  enCA: {
    lang: "en-CA", languageName: "英語（加拿大）",
    customerLines: ["This sofa is so comfy, eh!", "Where's the meatball combo?", "This wardrobe has so much storage", "Can you deliver to my home?"],
    staffLines: ["Welcome in! Can I help you find anything?", "Next customer, please come to the till", "Meatballs are ready!", "Delivery on its way. Please sign and pay on delivery!"],
  },
  enNZ: {
    lang: "en-NZ", languageName: "英語（紐西蘭）",
    customerLines: ["This sofa is so comfy!", "Where's the meatball meal?", "This wardrobe has heaps of storage", "Can you deliver to my place?"],
    staffLines: ["Kia ora, welcome in! Need a hand?", "Next customer, please come to the till", "Meatballs are ready!", "Delivery's heading out. Please sign and pay on delivery!"],
  },
  enZA: {
    lang: "en-ZA", languageName: "英語（南非）",
    customerLines: ["This sofa is so comfy!", "Where's the meatball meal?", "This wardrobe has so much storage", "Can you deliver to my home?"],
    staffLines: ["Welcome in! Can I help you find anything?", "Next customer, please come to the till", "Meatballs are ready!", "Delivery on its way. Please sign and pay on delivery!"],
  },
};

// 音階預設
const MAJ_PENT = [0, 2, 4, 7, 9];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MIN_PENT = [0, 3, 5, 7, 10];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const MIYAKO = [0, 1, 5, 7, 8];        // 日式都節音階色彩
const PHRYGIAN_DOM = [0, 1, 4, 5, 7, 8, 10]; // 佛朗明哥／拉丁色彩

function profile(
  branchId: string, langKey: string, genre: string, bpm: number, root: number,
  scale: number[], prog: number, drums: DrumStyle, lead: OscillatorType, arp = false,
): BranchAudioProfile {
  const pack = LANGS[langKey] ?? LANGS.zhTW!;
  return {
    branchId, lang: pack.lang, languageName: pack.languageName, genre,
    bpm, root, scale, prog, drums, lead, arp,
    customerLines: pack.customerLines, staffLines: pack.staffLines,
  };
}

// 50 家分店：每店當地流行音樂風格＋當地說話語言
export const BRANCH_AUDIO: Record<string, BranchAudioProfile> = {
  taipei: profile("taipei", "zhTW", "華語流行 Mandopop", 96, 60, MAJ_PENT, 0, "pop", "triangle"),
  taichung: profile("taichung", "zhTW", "清新民謠流行", 88, 62, MAJOR, 5, "folk", "triangle"),
  kaohsiung: profile("kaohsiung", "zhTW", "港都搖滾流行", 112, 57, MIN_PENT, 3, "rock", "sawtooth"),
  tokyo: profile("tokyo", "ja", "J-Pop 城市流行 City Pop", 104, 62, MAJOR, 4, "pop", "square", true),
  osaka: profile("osaka", "ja", "J-Pop 關西活力流行", 118, 64, MIYAKO, 0, "pop", "square"),
  seoul: profile("seoul", "ko", "K-Pop 舞曲流行", 122, 59, MIN_PENT, 3, "electro", "sawtooth", true),
  hongkong: profile("hongkong", "yue", "粵語流行 Cantopop", 92, 60, MAJ_PENT, 2, "pop", "triangle"),
  shanghai: profile("shanghai", "zhCN", "摩登爵士流行", 100, 63, MAJOR, 4, "swing", "triangle"),
  bangkok: profile("bangkok", "th", "T-Pop 泰式流行", 108, 62, MAJ_PENT, 1, "pop", "square"),
  kualalumpur: profile("kualalumpur", "ms", "馬來流行 Malay Pop", 100, 60, MAJOR, 0, "latin", "triangle"),
  singapore: profile("singapore", "enSG", "英語流行・熱帶律動", 106, 62, MAJ_PENT, 0, "latin", "square", true),
  sydney: profile("sydney", "enAU", "澳式獨立流行 Indie Pop", 98, 59, MAJOR, 5, "folk", "triangle"),
  london: profile("london", "enGB", "Britpop 英倫搖滾流行", 116, 57, MAJOR, 5, "rock", "sawtooth"),
  paris: profile("paris", "fr", "法式流行香頌", 94, 62, DORIAN, 4, "swing", "triangle"),
  amsterdam: profile("amsterdam", "nl", "荷蘭電子流行 EDM-Pop", 124, 60, MIN_PENT, 3, "four", "sawtooth", true),
  berlin: profile("berlin", "de", "德國電子流行 Electro-Pop", 122, 57, DORIAN, 3, "electro", "square", true),
  rome: profile("rome", "it", "義大利流行 Italian Pop", 100, 62, MAJOR, 2, "pop", "triangle"),
  barcelona: profile("barcelona", "es", "地中海拉丁流行", 108, 59, PHRYGIAN_DOM, 3, "latin", "triangle"),
  vienna: profile("vienna", "deAT", "維也納圓舞曲流行 Waltz-Pop", 150, 62, MAJOR, 6, "waltz", "triangle"),
  copenhagen: profile("copenhagen", "da", "丹麥北歐流行 Nordic Pop", 104, 62, MAJ_PENT, 1, "pop", "sine", true),
  stockholm: profile("stockholm", "sv", "瑞典迪斯可流行 Disco-Pop", 116, 60, MAJOR, 0, "disco", "square", true),
  newyork: profile("newyork", "enUS", "美式流行・嘻哈律動", 96, 58, MIN_PENT, 3, "hiphop", "triangle"),
  beijing: profile("beijing", "zhCN", "京味流行・中國風", 92, 62, MAJ_PENT, 2, "folk", "triangle"),
  busan: profile("busan", "ko", "K-Pop 港都律動", 116, 61, MIN_PENT, 1, "electro", "square", true),
  jakarta: profile("jakarta", "id", "印尼流行 Indo-Pop", 104, 62, MAJ_PENT, 1, "latin", "triangle"),
  mumbai: profile("mumbai", "hi", "寶萊塢流行 Bollywood-Pop", 112, 63, PHRYGIAN_DOM, 3, "latin", "sawtooth", true),
  dubai: profile("dubai", "ar", "阿拉伯流行 Khaleeji-Pop", 100, 59, PHRYGIAN_DOM, 3, "latin", "triangle", true),
  madrid: profile("madrid", "es", "西班牙流行・佛朗明哥律動", 106, 57, PHRYGIAN_DOM, 3, "latin", "triangle"),
  milan: profile("milan", "it", "義大利時尚流行", 118, 62, MIN_PENT, 3, "four", "sawtooth", true),
  zurich: profile("zurich", "deCH", "瑞士流行 Swiss-Pop", 102, 60, MAJOR, 5, "pop", "triangle"),
  losangeles: profile("losangeles", "enUS", "西岸流行・放克律動", 104, 60, MIN_PENT, 3, "disco", "square", true),
  chicago: profile("chicago", "enUS", "芝加哥浩室流行 House-Pop", 122, 58, DORIAN, 3, "four", "sawtooth", true),
  toronto: profile("toronto", "enCA", "加拿大流行 Can-Pop", 108, 61, MAJ_PENT, 0, "pop", "triangle", true),
  vancouver: profile("vancouver", "enCA", "西岸獨立流行", 96, 59, MAJOR, 5, "folk", "triangle"),
  mexicocity: profile("mexicocity", "esMX", "墨西哥流行・馬里亞奇律動", 110, 62, MAJOR, 1, "latin", "square"),
  saopaulo: profile("saopaulo", "ptBR", "巴西森巴流行 Samba-Pop", 114, 60, MAJOR, 0, "latin", "triangle", true),
  melbourne: profile("melbourne", "enAU", "澳式另類流行 Alt-Pop", 102, 58, DORIAN, 1, "rock", "sawtooth"),
  auckland: profile("auckland", "enNZ", "紐西蘭流行 Kiwi-Pop", 100, 62, MAJ_PENT, 0, "pop", "triangle"),
  doha: profile("doha", "ar", "卡達海灣流行 Khaliji-Pop", 102, 60, PHRYGIAN_DOM, 1, "latin", "triangle", true),
  abudhabi: profile("abudhabi", "ar", "阿聯酋阿拉伯流行", 98, 62, PHRYGIAN_DOM, 2, "latin", "sine", true),
  nagoya: profile("nagoya", "ja", "J-Pop 中部流行", 102, 63, MAJOR, 1, "pop", "triangle", true),
  munich: profile("munich", "de", "巴伐利亞流行・啤酒節律動", 116, 60, MAJOR, 6, "waltz", "triangle"),
  oslo: profile("oslo", "nb", "挪威北歐流行 Nordic-Pop", 106, 61, MAJ_PENT, 1, "pop", "sine", true),
  sanfrancisco: profile("sanfrancisco", "enUS", "灣區獨立流行 Indie-Pop", 100, 62, DORIAN, 5, "folk", "triangle"),
  seattle: profile("seattle", "enUS", "西雅圖油漬搖滾流行 Grunge-Pop", 110, 57, MIN_PENT, 3, "rock", "sawtooth"),
  boston: profile("boston", "enUS", "波士頓學院搖滾流行", 114, 59, MAJOR, 5, "rock", "square"),
  brisbane: profile("brisbane", "enAU", "昆士蘭陽光流行", 108, 62, MAJ_PENT, 0, "pop", "triangle", true),
  perth: profile("perth", "enAU", "西澳迷幻獨立流行", 98, 60, DORIAN, 4, "folk", "sine", true),
  frankfurt: profile("frankfurt", "de", "德國電子流行・金融都會", 120, 58, DORIAN, 3, "electro", "square", true),
  brussels: profile("brussels", "fr", "比利時法語流行", 104, 61, MAJOR, 2, "pop", "triangle"),
};

export function audioProfileOf(branchId: string): BranchAudioProfile {
  return BRANCH_AUDIO[branchId] ?? BRANCH_AUDIO.taipei!;
}

/**
 * 中文說話泡泡 -> 要朗讀的當地語言台詞（泡泡顯示中文、發音當地語言）。
 * 國語／普通話／粵語分店直接讀中文原句（發音即當地語言）；其他分店
 * 依泡泡關鍵字挑同意思的當地台詞：客人台詞依序為沙發舒服／肉丸
 * 套餐／衣櫃收納／送貨到府，員工台詞依序為歡迎協助／下一位結帳／
 * 牛肉丸出餐／送貨出發簽收。對不到意思的泡泡以文字雜湊固定挑一句，
 * 讓同一句泡泡每次發音一致。
 */
export function voiceLineForBubble(
  branchId: string, displayLine: string, kind: "customer" | "staff",
): string {
  const p = audioProfileOf(branchId);
  if (p.lang.startsWith("zh") || p.lang.startsWith("yue")) return displayLine;
  const lines = kind === "staff" ? p.staffLines : p.customerLines;
  const pick = (idx: number) => lines[Math.min(idx, lines.length - 1)] ?? lines[0]!;
  if (kind === "customer") {
    if (/送貨|貨到付款|網上購物/.test(displayLine)) return pick(3);
    if (/肉丸|餐廳|點餐|馬鈴薯|外帶|兒童餐|好吃|好香/.test(displayLine)) return pick(1);
    if (/衣櫃|收納|書櫃|尺寸/.test(displayLine)) return pick(2);
    if (/沙發|舒服|試坐|躺|床墊/.test(displayLine)) return pick(0);
  } else {
    if (/送貨|裝車|簽收|包裹|暫存倉|訂單核對/.test(displayLine)) return pick(3);
    if (/結帳|找零|下一位/.test(displayLine)) return pick(1);
    if (/牛肉丸|出餐|餐好了|點餐|外帶餐點|火候|下一鍋/.test(displayLine)) return pick(2);
    if (/歡迎|協助|介紹|退換貨|受理/.test(displayLine)) return pick(0);
  }
  let hash = 0;
  for (let i = 0; i < displayLine.length; i++) hash = (hash * 31 + displayLine.charCodeAt(i)) >>> 0;
  return pick(hash % lines.length);
}

// 和弦進行預設：[根音半音偏移, 是否小調和弦] × 4 小節
const PROGRESSIONS: [number, boolean][][] = [
  [[0, false], [7, false], [9, true], [5, false]],   // I–V–vi–IV 華語/K-Pop 經典
  [[9, true], [5, false], [0, false], [7, false]],   // vi–IV–I–V
  [[0, false], [9, true], [5, false], [7, false]],   // I–vi–IV–V 粵語/老式流行
  [[0, true], [8, false], [3, false], [10, false]],  // i–VI–III–VII 小調流行
  [[2, true], [7, false], [0, false], [9, true]],    // ii–V–I–vi City Pop/爵士
  [[0, false], [5, false], [7, false], [5, false]],  // I–IV–V–IV 民謠搖滾
  [[0, false], [7, false], [0, false], [5, false]],  // I–V–I–IV 圓舞曲
];

export type SfxName =
  | "click" | "coin" | "success" | "error" | "scan" | "register" | "doorChime"
  | "footstepIn" | "footstepOut" | "cartRoll" | "hammer" | "screwdriver" | "saw"
  | "sizzle" | "ding" | "truckHorn" | "truckStart" | "reverseBeep" | "pop"
  | "whoosh" | "alarm" | "thunder" | "bell" | "levelup" | "paper" | "splash";

export interface AudioSettings {
  music: boolean;
  sfx: boolean;
  voice: boolean;
  volume: number; // 0..1
}

const SETTINGS_KEY = "gdragon-furniture-audio-v1";

export function loadAudioSettings(): AudioSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<AudioSettings>;
      return {
        music: p.music !== false, sfx: p.sfx !== false, voice: p.voice !== false,
        volume: typeof p.volume === "number" && Number.isFinite(p.volume)
          ? Math.min(1, Math.max(0, p.volume)) : 0.8,
      };
    }
  } catch { /* ignore */ }
  return { music: true, sfx: true, voice: true, volume: 0.8 };
}

function hashSeed(s: string): number {
  let h = 2166136261;
  for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

class GameAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private settings: AudioSettings = { music: true, sfx: true, voice: true, volume: 0.8 };
  private muted = false;
  private ducked = false;

  // 音樂排程狀態
  private profile: BranchAudioProfile | null = null;
  private pendingProfile: BranchAudioProfile | null = null;
  private musicTimer: number | null = null;
  private nextStepTime = 0;
  private step = 0; // 全域步進（16 分音符；圓舞曲每小節 12 步）
  private melody: (number | null)[] = []; // 64 步旋律（音階級數，null=休止）

  // 環境音
  private crowdGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private ambienceStarted = false;

  private lastSpeakAt = 0;
  private voices: SpeechSynthesisVoice[] = [];

  constructor() {
    try {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        const load = () => {
          try { this.voices = window.speechSynthesis.getVoices(); } catch { this.voices = []; }
        };
        load();
        window.speechSynthesis.onvoiceschanged = load;
      }
    } catch { this.voices = []; }
  }

  private safeResume() {
    if (!this.ctx || this.ctx.state !== "suspended") return;
    try { void this.ctx.resume().catch(() => undefined); } catch { /* autoplay policy */ }
  }

  /** 使用者手勢時呼叫（開始營業／切換開關），解除瀏覽器自動播放限制。 */
  unlock() {
    this.ensureCtx();
    this.safeResume();
  }

  private ensureCtx(): AudioContext | null {
    if (this.ctx && this.ctx.state !== "closed") return this.ctx;
    if (this.ctx?.state === "closed") {
      this.stopScheduler();
      this.ctx = null; this.master = null; this.musicGain = null; this.sfxGain = null;
      this.noiseBuf = null; this.crowdGain = null; this.rainGain = null;
      this.ambienceStarted = false;
    }
    try {
      const AC = window.AudioContext
        || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      const ctx = new AC();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.connect(ctx.destination);
      this.musicGain = ctx.createGain();
      // 音樂加一點回聲，聽起來像店內廣播
      const delay = ctx.createDelay(1);
      delay.delayTime.value = 0.27;
      const fb = ctx.createGain(); fb.gain.value = 0.22;
      const wet = ctx.createGain(); wet.gain.value = 0.16;
      this.musicGain.connect(this.master);
      this.musicGain.connect(delay);
      delay.connect(fb); fb.connect(delay);
      delay.connect(wet); wet.connect(this.master);
      this.sfxGain = ctx.createGain();
      this.sfxGain.connect(this.master);
      // 共用噪音 buffer（鼓點、腳步、環境音）
      const len = ctx.sampleRate * 2;
      this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.applyGains();
      return ctx;
    } catch {
      return null;
    }
  }

  setSettings(input: AudioSettings) {
    const s: AudioSettings = {
      music: input.music !== false,
      sfx: input.sfx !== false,
      voice: input.voice !== false,
      volume: Number.isFinite(input.volume) ? Math.min(1, Math.max(0, input.volume)) : 0.8,
    };
    this.settings = s;
    try { window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* ignore */ }
    if (!s.voice || !s.music) this.cancelSpeech();
    this.applyGains();
    if (s.music && this.profile && !this.muted) this.startScheduler();
    if (!s.music) this.stopScheduler();
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (m) this.cancelSpeech();
    this.applyGains();
    if (!m && this.settings.music && this.profile) this.startScheduler();
    if (m) this.stopScheduler();
  }

  /** 工作站體驗／突發事件時把音樂壓低，讓動作音效與語音清楚。 */
  setDucked(d: boolean) {
    this.ducked = d;
    this.applyGains();
  }

  private applyGains() {
    if (!this.ctx || !this.master || !this.musicGain || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const volume = Number.isFinite(this.settings.volume)
      ? Math.min(1, Math.max(0, this.settings.volume)) : 0.8;
    const master = this.muted ? 0 : volume;
    this.master.gain.setTargetAtTime(master, t, 0.08);
    this.musicGain.gain.setTargetAtTime(
      this.settings.music ? (this.ducked ? 0.16 : 0.42) : 0, t, 0.15);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfx ? 0.9 : 0, t, 0.05);
  }

  // ---------------- 背景音樂（依分店當地流行風格生成原創旋律） ----------------

  /** 開始／切換到某分店的當地流行音樂（換店在下一個小節生效）。 */
  playBranchMusic(branchId: string) {
    const next = audioProfileOf(branchId);
    if (!this.profile) {
      this.profile = next;
      this.buildMelody(next);
      this.step = 0;
    } else if (this.profile.branchId !== next.branchId) {
      this.pendingProfile = next;
    }
    if (this.settings.music && !this.muted) {
      this.unlock();
      this.startScheduler();
    }
  }

  stopMusic() {
    this.stopScheduler();
    this.cancelSpeech();
  }

  private buildMelody(p: BranchAudioProfile) {
    // 以分店為種子的確定性旋律：每店一首專屬原創流行旋律，64 步（4 小節）循環，
    // 樂句有起伏與休止，不模仿任何既有歌曲。
    let seed = hashSeed(p.branchId + p.genre);
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const stepsPerBar = p.drums === "waltz" ? 12 : 16;
    const total = stepsPerBar * 4;
    this.melody = new Array<number | null>(total).fill(null);
    let degree = 4;
    for (let bar = 0; bar < 4; bar++) {
      for (let s = 0; s < stepsPerBar; s++) {
        const idx = bar * stepsPerBar + s;
        const onBeat = s % 4 === 0;
        const density = onBeat ? 0.82 : s % 2 === 0 ? 0.55 : 0.3;
        if (rand() > density) continue;
        const leap = rand();
        if (leap < 0.55) degree += rand() < 0.5 ? 1 : -1;
        else if (leap < 0.8) degree += rand() < 0.5 ? 2 : -2;
        else if (leap < 0.92) degree += rand() < 0.5 ? 3 : -3;
        else degree = 3 + Math.floor(rand() * 4);
        degree = Math.max(0, Math.min(p.scale.length + 4, degree));
        this.melody[idx] = degree;
      }
      // 每小節結尾留一點呼吸
      this.melody[bar * stepsPerBar + stepsPerBar - 1] = null;
    }
    // 開頭落在主音附近，樂句有記憶點
    this.melody[0] = p.scale.length > 4 ? 4 : 2;
  }

  private startScheduler() {
    if (this.musicTimer !== null || !this.profile) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    this.safeResume();
    this.nextStepTime = ctx.currentTime + 0.06;
    this.musicTimer = window.setInterval(() => this.scheduleAhead(), 90);
    this.scheduleAhead();
  }

  private stopScheduler() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private scheduleAhead() {
    const ctx = this.ctx;
    const p = this.profile;
    if (!ctx || !p || document.hidden) {
      if (ctx) this.nextStepTime = ctx.currentTime + 0.06;
      return;
    }
    const bpm = Number.isFinite(p.bpm) ? Math.min(240, Math.max(30, p.bpm)) : 100;
    const stepDur = 60 / bpm / 4; // 16 分音符
    let scheduled = 0;
    while (this.nextStepTime < ctx.currentTime + 0.2 && scheduled++ < 64) {
      this.scheduleStep(p, this.step, this.nextStepTime, stepDur);
      this.nextStepTime += stepDur;
      this.step += 1;
      const stepsPerBar = p.drums === "waltz" ? 12 : 16;
      if (this.pendingProfile && this.step % stepsPerBar === 0) {
        // 換分店：在小節邊界切換當地音樂風格
        this.profile = this.pendingProfile;
        this.pendingProfile = null;
        this.buildMelody(this.profile);
        this.step = 0;
        break;
      }
      if (this.step >= stepsPerBar * 4) this.step = 0;
    }
  }

  private midiFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  private note(freqIn: number, atIn: number, durIn: number, type: OscillatorType, gainIn: number, dest?: GainNode) {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const freq = Number.isFinite(freqIn) ? Math.min(20000, Math.max(20, freqIn)) : 440;
    const at = Number.isFinite(atIn) ? Math.max(ctx.currentTime, atIn) : ctx.currentTime;
    const dur = Number.isFinite(durIn) ? Math.min(8, Math.max(0.02, durIn)) : 0.2;
    const gain = Number.isFinite(gainIn) ? Math.min(1, Math.max(0.0001, gainIn)) : 0.05;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g);
    g.connect(dest ?? this.musicGain);
    osc.onended = () => { try { osc.disconnect(); g.disconnect(); } catch { /* already gone */ } };
    osc.start(at);
    osc.stop(at + dur + 0.02);
  }

  private drum(kind: "kick" | "snare" | "hat" | "openHat" | "shaker" | "rim", at: number, gain: number) {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain || !this.noiseBuf) return;
    if (kind === "kick") {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(150, at);
      osc.frequency.exponentialRampToValueAtTime(45, at + 0.11);
      g.gain.setValueAtTime(gain, at);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.14);
      osc.connect(g); g.connect(this.musicGain);
      osc.onended = () => { try { osc.disconnect(); g.disconnect(); } catch { /* already gone */ } };
      osc.start(at); osc.stop(at + 0.16);
      return;
    }
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    const dur = kind === "openHat" ? 0.22 : kind === "snare" ? 0.13 : 0.05;
    if (kind === "snare" || kind === "rim") {
      filter.type = "bandpass";
      filter.frequency.value = kind === "rim" ? 1700 : 1900;
      filter.Q.value = 0.8;
    } else {
      filter.type = "highpass";
      filter.frequency.value = kind === "shaker" ? 6000 : 7500;
    }
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(filter); filter.connect(g); g.connect(this.musicGain);
    src.onended = () => {
      try { src.disconnect(); filter.disconnect(); g.disconnect(); } catch { /* already gone */ }
    };
    src.start(at, Math.random() * 1.5);
    src.stop(at + dur + 0.02);
  }

  private scheduleStep(p: BranchAudioProfile, step: number, at: number, stepDur: number) {
    const stepsPerBar = p.drums === "waltz" ? 12 : 16;
    const bar = Math.floor(step / stepsPerBar) % 4;
    const s = step % stepsPerBar;
    const prog = PROGRESSIONS[p.prog] ?? PROGRESSIONS[0]!;
    const [chordRoot, isMinor] = prog[bar] ?? [0, false];
    const chordMidi = p.root - 12 + chordRoot;
    const chordTones = [0, isMinor ? 3 : 4, 7].map((iv) => chordMidi + iv);

    // ---- 鼓點（依當地流行風格） ----
    const swing = p.drums === "swing" || p.drums === "hiphop";
    const t = swing && s % 2 === 1 ? at + stepDur * 0.32 : at;
    switch (p.drums) {
      case "four": case "electro": case "disco":
        if (s % 4 === 0) this.drum("kick", t, 0.5);
        if (s === 4 || s === 12) this.drum("snare", t, 0.22);
        if (s % 4 === 2) this.drum(p.drums === "disco" ? "openHat" : "hat", t, 0.13);
        else if (s % 2 === 0) this.drum("hat", t, 0.05);
        break;
      case "hiphop":
        if (s === 0 || s === 7 || s === 10) this.drum("kick", t, 0.52);
        if (s === 4 || s === 12) this.drum("snare", t, 0.26);
        if (s % 2 === 0) this.drum("hat", t, 0.08);
        break;
      case "latin":
        if (s === 0 || s === 6 || s === 8 || s === 14) this.drum("kick", t, 0.42);
        if (s === 4 || s === 12) this.drum("rim", t, 0.2);
        if (s % 2 === 0) this.drum("shaker", t, 0.07);
        break;
      case "folk":
        if (s === 0 || s === 8) this.drum("kick", t, 0.34);
        if (s === 4 || s === 12) this.drum("rim", t, 0.13);
        if (s % 2 === 0) this.drum("shaker", t, 0.05);
        break;
      case "rock":
        if (s === 0 || s === 8 || s === 10) this.drum("kick", t, 0.5);
        if (s === 4 || s === 12) this.drum("snare", t, 0.3);
        if (s % 2 === 0) this.drum("hat", t, 0.09);
        break;
      case "swing":
        if (s === 0 || s === 8) this.drum("kick", t, 0.3);
        if (s % 4 === 0 || s % 4 === 3) this.drum("hat", t, 0.07);
        if (s === 4 || s === 12) this.drum("rim", t, 0.1);
        break;
      case "waltz":
        if (s === 0) this.drum("kick", t, 0.36);
        if (s === 4 || s === 8) this.drum("rim", t, 0.08);
        break;
      default: // pop
        if (s === 0 || s === 8) this.drum("kick", t, 0.46);
        if (s === 4 || s === 12) this.drum("snare", t, 0.24);
        if (s % 2 === 0) this.drum("hat", t, 0.07);
    }

    // ---- 貝斯 ----
    const bassMidi = p.root - 24 + chordRoot;
    if (p.drums === "waltz") {
      if (s === 0) this.note(this.midiFreq(bassMidi), t, stepDur * 3.4, "triangle", 0.34);
    } else if (p.drums === "disco" || p.drums === "electro" || p.drums === "four") {
      if (s % 2 === 0) this.note(this.midiFreq(bassMidi + (s % 8 === 6 ? 12 : 0)), t, stepDur * 1.7, "triangle", 0.3);
    } else if (s === 0 || s === 8 || (p.drums === "latin" && (s === 6 || s === 14))) {
      this.note(this.midiFreq(bassMidi), t, stepDur * 3.2, "triangle", 0.34);
      if (s === 8) this.note(this.midiFreq(bassMidi + 7), t + stepDur * 2, stepDur * 1.6, "triangle", 0.2);
    }

    // ---- 和弦墊／琶音 ----
    if (p.drums === "waltz") {
      if (s === 4 || s === 8) {
        for (const tone of chordTones) this.note(this.midiFreq(tone + 12), t, stepDur * 3, "triangle", 0.1);
      }
    } else if (p.arp) {
      if (s % 2 === 0) {
        const tone = chordTones[(s / 2) % 3] ?? chordTones[0]!;
        this.note(this.midiFreq(tone + 12), t, stepDur * 1.8, "square", 0.045);
      }
    } else if (s === 0) {
      for (const tone of chordTones) this.note(this.midiFreq(tone + 12), t, stepDur * stepsPerBar * 0.95, "triangle", 0.055);
    }

    // ---- 主旋律（原創） ----
    const degree = this.melody[step % this.melody.length];
    if (degree !== null && degree !== undefined) {
      const octave = Math.floor(degree / p.scale.length);
      const semi = (p.scale[degree % p.scale.length] ?? 0) + octave * 12;
      const gain = p.lead === "sawtooth" ? 0.075 : p.lead === "square" ? 0.09 : 0.16;
      this.note(this.midiFreq(p.root + 12 + semi), t, stepDur * 2.6, p.lead, gain);
      // 副旋律：高八度輕聲疊加，像流行歌的合成器層
      if (s % 4 === 0) this.note(this.midiFreq(p.root + 24 + semi), t, stepDur * 2.2, "sine", 0.035);
    }
  }

  // ---------------- 說話語音（當地語言） ----------------

  private pickVoice(lang: string): SpeechSynthesisVoice | null {
    try {
      if (!this.voices.length) this.voices = window.speechSynthesis.getVoices();
    } catch { return null; }
    const wanted = (lang || "zh-TW").toLowerCase();
    const exact = this.voices.find((v) => (v.lang || "").toLowerCase() === wanted);
    if (exact) return exact;
    const prefix = wanted.split("-")[0] ?? "zh";
    return this.voices.find((v) => (v.lang || "").toLowerCase().startsWith(prefix)) ?? null;
  }

  /** 朗讀一句當地語言（說話泡泡出現時呼叫；節流避免吵雜與卡頓）。 */
  speakLine(branchId: string, line: string, kind: "customer" | "staff", force = false) {
    if (!this.settings.voice || this.muted || !line) return;
    try {
      if (!("speechSynthesis" in window)) return;
    } catch { return; }
    const now = Date.now();
    if (!force && now - this.lastSpeakAt < 7000) return;
    try {
      if (window.speechSynthesis.speaking && !force) return;
    } catch { return; }
    const p = audioProfileOf(branchId);
    try {
      if (force) window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(line);
      u.lang = p.lang;
      const voice = this.pickVoice(p.lang);
      if (voice) u.voice = voice;
      u.rate = 0.96 + Math.random() * 0.1;
      u.pitch = kind === "staff" ? 0.95 + Math.random() * 0.15 : 0.9 + Math.random() * 0.4;
      const volume = Number.isFinite(this.settings.volume)
        ? Math.min(1, Math.max(0, this.settings.volume)) : 0.8;
      u.volume = Math.min(1, Math.max(0, 0.35 + volume * 0.65));
      this.lastSpeakAt = now;
      window.speechSynthesis.speak(u);
    } catch { /* 語音不可用時安靜略過 */ }
  }

  /**
   * 朗讀中文說話泡泡：泡泡文字是中文，發音維持當地語言。
   * 國語／普通話／粵語分店直接以當地發音讀中文原句；其他分店依泡泡
   * 意思挑同意思的當地語言台詞朗讀（沙發／肉丸／衣櫃／送貨…）。
   */
  speakBubble(branchId: string, displayLine: string, kind: "customer" | "staff", force = false) {
    this.speakLine(branchId, voiceLineForBubble(branchId, displayLine, kind), kind, force);
  }

  /** 隨機一句當地語言（客人／員工；員工迎賓不抽送貨台詞）。 */
  speakRandom(branchId: string, kind: "customer" | "staff", force = false) {
    const p = audioProfileOf(branchId);
    const lines = kind === "staff" ? p.staffLines.slice(0, 3) : p.customerLines;
    const line = lines[Math.floor(Math.random() * lines.length)] ?? lines[0] ?? "歡迎光臨";
    this.speakLine(branchId, line, kind, force);
    return line;
  }

  cancelSpeech() {
    try {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    } catch { /* ignore */ }
  }

  // ---------------- 場景動作音效 ----------------

  private sfxTone(freqIn: number, durIn: number, type: OscillatorType, gainIn: number,
    slideTo?: number, delayIn = 0) {
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain) return;
    const freq = Number.isFinite(freqIn) ? Math.min(20000, Math.max(20, freqIn)) : 440;
    const dur = Number.isFinite(durIn) ? Math.min(8, Math.max(0.02, durIn)) : 0.12;
    const gain = Number.isFinite(gainIn) ? Math.min(1, Math.max(0.0001, gainIn)) : 0.05;
    const delay = Number.isFinite(delayIn) ? Math.min(4, Math.max(0, delayIn)) : 0;
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (slideTo && Number.isFinite(slideTo)) {
      osc.frequency.exponentialRampToValueAtTime(Math.min(20000, Math.max(20, slideTo)), at + dur);
    }
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g); g.connect(this.sfxGain);
    osc.onended = () => { try { osc.disconnect(); g.disconnect(); } catch { /* already gone */ } };
    osc.start(at); osc.stop(at + dur + 0.02);
  }

  private sfxNoise(durIn: number, filterFreqIn: number, gainIn: number,
    type: BiquadFilterType = "bandpass", delayIn = 0, qIn = 0.9) {
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain || !this.noiseBuf) return;
    const dur = Number.isFinite(durIn) ? Math.min(8, Math.max(0.02, durIn)) : 0.12;
    const filterFreq = Number.isFinite(filterFreqIn)
      ? Math.min(20000, Math.max(20, filterFreqIn)) : 1000;
    const gain = Number.isFinite(gainIn) ? Math.min(1, Math.max(0.0001, gainIn)) : 0.05;
    const delay = Number.isFinite(delayIn) ? Math.min(4, Math.max(0, delayIn)) : 0;
    const q = Number.isFinite(qIn) ? Math.min(30, Math.max(0.01, qIn)) : 0.9;
    const at = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(filter); filter.connect(g); g.connect(this.sfxGain);
    src.onended = () => {
      try { src.disconnect(); filter.disconnect(); g.disconnect(); } catch { /* already gone */ }
    };
    src.start(at, Math.random() * 1.5);
    src.stop(at + dur + 0.02);
  }

  sfx(name: SfxName) {
    if (!this.settings.sfx || this.muted) return;
    this.ensureCtx();
    if (!this.ctx) return;
    this.safeResume();
    switch (name) {
      case "click": this.sfxTone(720, 0.06, "sine", 0.08, 520); break;
      case "pop": this.sfxTone(420, 0.09, "sine", 0.12, 760); break;
      case "coin":
        this.sfxTone(1319, 0.09, "sine", 0.1);
        this.sfxTone(1760, 0.16, "sine", 0.1, undefined, 0.07);
        break;
      case "success":
        this.sfxTone(659, 0.12, "triangle", 0.12);
        this.sfxTone(880, 0.12, "triangle", 0.12, undefined, 0.1);
        this.sfxTone(1175, 0.22, "triangle", 0.12, undefined, 0.2);
        break;
      case "levelup":
        [523, 659, 784, 1047].forEach((f, i) => this.sfxTone(f, 0.2, "triangle", 0.12, undefined, i * 0.11));
        break;
      case "error": this.sfxTone(196, 0.22, "sawtooth", 0.07, 147); break;
      case "scan": this.sfxTone(1568, 0.07, "square", 0.045); break;
      case "register":
        this.sfxTone(1568, 0.07, "square", 0.05);
        this.sfxNoise(0.12, 2600, 0.1, "bandpass", 0.1, 2);
        this.sfxTone(1319, 0.1, "sine", 0.09, undefined, 0.2);
        this.sfxTone(1760, 0.18, "sine", 0.09, undefined, 0.28);
        break;
      case "doorChime":
        this.sfxTone(1047, 0.28, "sine", 0.09);
        this.sfxTone(784, 0.4, "sine", 0.09, undefined, 0.16);
        break;
      case "footstepIn":
        this.sfxNoise(0.07, 320 + Math.random() * 120, 0.16, "lowpass");
        break;
      case "footstepOut":
        this.sfxNoise(0.1, 900 + Math.random() * 400, 0.1, "bandpass", 0, 0.6);
        break;
      case "cartRoll":
        this.sfxNoise(0.16, 2400, 0.035, "bandpass", 0, 3);
        this.sfxTone(180 + Math.random() * 60, 0.08, "sine", 0.03);
        break;
      case "hammer":
        this.sfxNoise(0.06, 1800, 0.22, "bandpass", 0, 1.4);
        this.sfxTone(210, 0.09, "sine", 0.16, 120);
        break;
      case "screwdriver":
        this.sfxTone(880, 0.28, "sawtooth", 0.035, 1320);
        this.sfxNoise(0.28, 3400, 0.03, "bandpass", 0, 4);
        break;
      case "saw":
        this.sfxNoise(0.4, 1500, 0.09, "bandpass", 0, 2.5);
        this.sfxTone(160, 0.4, "sawtooth", 0.03, 220);
        break;
      case "sizzle":
        this.sfxNoise(0.7, 5200, 0.07, "highpass");
        this.sfxNoise(0.5, 3200, 0.05, "bandpass", 0.12, 0.7);
        break;
      case "ding": this.sfxTone(1568, 0.5, "sine", 0.11); break;
      case "bell":
        this.sfxTone(2093, 0.45, "sine", 0.09);
        this.sfxTone(2637, 0.3, "sine", 0.04);
        break;
      case "truckHorn":
        this.sfxTone(370, 0.42, "sawtooth", 0.07);
        this.sfxTone(466, 0.42, "sawtooth", 0.07);
        break;
      case "truckStart":
        this.sfxTone(65, 0.9, "sawtooth", 0.12, 110);
        this.sfxNoise(0.9, 300, 0.08, "lowpass");
        break;
      case "reverseBeep":
        this.sfxTone(1250, 0.14, "square", 0.05);
        this.sfxTone(1250, 0.14, "square", 0.05, undefined, 0.24);
        break;
      case "whoosh": this.sfxNoise(0.32, 900, 0.1, "bandpass", 0, 0.8); break;
      case "alarm":
        this.sfxTone(880, 0.18, "square", 0.06, 660);
        this.sfxTone(880, 0.18, "square", 0.06, 660, 0.22);
        this.sfxTone(880, 0.24, "square", 0.06, 660, 0.44);
        break;
      case "thunder":
        this.sfxNoise(1.4, 140, 0.32, "lowpass");
        this.sfxNoise(0.5, 500, 0.12, "bandpass", 0.05, 0.6);
        break;
      case "paper": this.sfxNoise(0.18, 2800, 0.07, "bandpass", 0, 0.7); break;
      case "splash": this.sfxNoise(0.35, 1100, 0.12, "bandpass", 0, 0.7); break;
    }
  }

  /** 一般提示音（舊 beep 呼叫改走這裡，統一受音效開關與音量控制）。 */
  tone(freq: number, dur = 0.12, type: OscillatorType = "sine", gain = 0.05) {
    if (!this.settings.sfx || this.muted) return;
    this.ensureCtx();
    if (!this.ctx) return;
    this.safeResume();
    this.sfxTone(freq, dur, type, Number.isFinite(gain) ? Math.min(0.2, Math.max(0.0001, gain * 1.6)) : 0.05);
  }

  /** 依職位的工作站動作音效。 */
  workstationSfx(role: string, ok: boolean) {
    if (!ok) { this.sfx("error"); return; }
    switch (role) {
      case "cashier": case "customer": this.sfx("scan"); break;
      case "chef": this.sfx("sizzle"); break;
      case "server": this.sfx("ding"); break;
      case "assembly": case "manufacturing": this.sfx("screwdriver"); break;
      case "production": this.sfx("saw"); break;
      case "warehouse": this.sfx("paper"); break;
      case "driver": this.sfx("truckHorn"); break;
      case "cleaning": this.sfx("splash"); break;
      case "security": this.sfx("bell"); break;
      default: this.sfx("pop");
    }
  }

  // ---------------- 環境音（賣場人聲／雨聲） ----------------

  private startAmbience() {
    const ctx = this.ensureCtx();
    if (!ctx || !this.master || !this.noiseBuf || this.ambienceStarted) return;
    this.ambienceStarted = true;
    const makeLoop = (type: BiquadFilterType, freq: number, q: number) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = 0;
      src.connect(filter); filter.connect(g); g.connect(this.master!);
      src.start();
      return g;
    };
    this.crowdGain = makeLoop("bandpass", 520, 0.45);   // 賣場人聲嗡鳴
    this.rainGain = makeLoop("lowpass", 1600, 0.4);     // 雨聲
  }

  /** 依所在區域與天氣調整環境音（餐廳／收銀人聲較大、倉庫較安靜、下雨有雨聲）。 */
  setAmbience(zoneId: string, weather: string, active: boolean) {
    if (!active || this.muted || !this.settings.sfx) {
      if (this.crowdGain && this.ctx) {
        this.crowdGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4);
        this.rainGain?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4);
      }
      return;
    }
    this.startAmbience();
    if (!this.ctx || !this.crowdGain || !this.rainGain) return;
    const crowdByZone: Record<string, number> = {
      entrance: 0.016, market: 0.02, checkout: 0.018, living: 0.011,
      bedroom: 0.007, kitchen: 0.01, kids: 0.014, office: 0.008,
      bathroom: 0.005, lighting: 0.009, warehouse: 0.006, staff: 0.004,
      origin: 0.008, factory: 0.012,
    };
    const t = this.ctx.currentTime;
    this.crowdGain.gain.setTargetAtTime(crowdByZone[zoneId] ?? 0.01, t, 0.6);
    this.rainGain.gain.setTargetAtTime(weather === "rain" ? 0.035 : 0, t, 0.8);
  }
}

export const gameAudio = new GameAudio();
