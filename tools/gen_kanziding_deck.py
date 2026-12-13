"""Generate STORY.md, deck/deck.json, deck/facts.js, deck/script.js, deck/scenes/lib/kanziding.js,
and all 9 scene modules for 《凌晨兩點的崁仔頂》 (T14 Group: 李丞凱 & 孔祥暐)."""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
DECK = ROOT / "deck"
SCENES = DECK / "scenes"
LIB = SCENES / "lib"
STORY = ROOT / "story"

STORY.mkdir(parents=True, exist_ok=True)
SCENES.mkdir(parents=True, exist_ok=True)
LIB.mkdir(parents=True, exist_ok=True)

# 1. story/STORY.md
story_md = """# 《凌晨兩點的崁仔頂：基隆百年街屋魚市「糶手」的眼力與手藝去留》— 3D 故事簡報藍圖

> **課程**：115-1 C565 傳播企劃與論文寫作（王毓莉老師）
> **組別**：第 14 組（T14）｜大傳 3B 李丞凱（B3233362）、大傳 3B 孔祥暐（B3232056）
> **對齊文件**：`T14 V3 提案.docx`（涵蓋期末企畫書 10 大要件與 19 筆《新聞學研究》APA 參考文獻）

## 0. 核心命題（Premise）

基隆仁愛區孝一路白天是拉下鐵門的安靜老街，午夜過後卻變身為北台灣最大的生鮮魚貨批發集散地「崁仔頂漁市」。在都會批發市場全面改用電腦電子拍賣鐘的今天，這裡仍由私營街屋魚行聘請「糶手（ㄊㄧㄠˋ ㄕㄡˇ）」在騎樓下憑眼力與手感三秒定價、以「毛巾蓋手」無紙契約成交。本片延續組員合作《黑手》的輕便紀實默契，拉開「深夜喊價 × 白天作息」24 小時對照，探討野生現流魚為何無法被電腦取代，以及當百工面臨接班斷層時，老職人的看魚智慧如何轉化為食魚教育與公共文化記憶。

## 1. 視覺語言與色彩規則（Look & Palette）

- **材質語言**：手工層疊紙雕微縮劇場（Hand-cut Paper Diorama），霧面紙纖維質感搭配細金箔切邊高光。
- **色彩對比**：深夜騎樓採「鹵素燈暖琥珀（`#ffae42`）× 碎冰魚箱冷青藍（`#58c0e6`）」高反差；白日休市空巷與居家補眠轉為「雨都冷灰藍（`#7d92ab`）」。

## 2. 八大章節與終章地圖（對齊期末 10 大要件）

| 場次 | ID | 標題 | 對應企畫書要件 | 核心一句話 | 重點投影片 |
|---|---|---|---|---|---|
| S1 | `prologue` | 02:15 孝一路 | 一、前言與選題動機 | 午夜鹵素燈亮起，我們以一機一收音貼近百年魚市糶手的深夜信用現場。 | 01｜前言與選題動機 |
| S2 | `history` | 百年街屋魚市 | 二之一、議題背景與全台查核 | 全台唯一不在港區、由私營街屋魚行在市中心騎樓各自喊價的百年魚市。 | 02｜議題背景與全台查核 |
| S3 | `literature` | 七類報導缺口 | 二之二、既有作品與範本借鏡 | 盤點七類既有作品，補上糶手白日作息與突發微反應的敘事缺口。 | 03｜文獻盤點與範本借鏡 |
| S4 | `credit` | 幾秒內的信用 | 三、問題點與新聞切入點 | 野生現流魚無法靠電腦定價；毛巾蓋手無紙契約，喊錯價當場自賠。 | 04｜問題點與新聞切入點 |
| S5 | `daynight` | 日夜二十四小時 | 四之一、作息對照與五段分鏡 | 拉開二十四小時作息對照：半夜鬧鐘穿雨鞋上工，正午拉下鐵門補眠。 | 05｜日夜作息與五段分鏡 |
| S6 | `blocking` | 柱邊抗噪站位 | 四之三、窄巷機位與雙軌收音 | 兩米半窄騎樓不進圓心，A機貼柱斜角拍攝、B音雙軌分離抗碎冰噪音。 | 06｜窄巷站位與雙軌收音 |
| S7 | `interviews` | 四類田野受訪 | 五、採訪對象與訪談題綱 | 四類受訪者交叉互證：老糶手、中青學徒、日料買家與食魚導覽團隊。 | 07｜四類採訪對象與題綱 |
| S8 | `production` | 雙版本與可行性 | 六至九、刊出、器材、預算與時程 | 十五分鐘長版與十分鐘專題雙軌投件，自有器材零外租、自籌五千元。 | 08｜刊出、器材、預算與時程 |
| Finale | `finale` | 終章總覽 | 十、參考資料與期末十大要件總表 | 從凌晨一點鬧鐘到破曉洗地，留下北台灣百年街屋魚市的聲音與信用檔案。 | 全片八章總覽地圖 |
"""
(STORY / "STORY.md").write_text(story_md, encoding="utf-8")

# 2. deck/deck.json
deck_json = {
    "name": "kanziding-deck",
    "title": "凌晨兩點的崁仔頂：百年魚市糶手的眼力與手藝去留",
    "lang": "zh-Hant",
    "card": {
        "kicker": "115-1 傳播企畫期末專題提案　·　第 14 組（T14）",
        "title": "凌晨兩點的崁仔頂",
        "sub": "基隆百年街屋魚市「糶手」的眼力與手藝去留",
        "credit": "大傳 3B 李丞凱（B3233362） · 孔祥暐（B3232056） ｜ 指導：王毓莉老師",
    },
    "slide": {
        "lesson": "章節 {n}",
        "footer": "《凌晨兩點的崁仔頂》T14 企畫提案　·　大傳 3B 李丞凱、孔祥暐",
        "refs": "參考出處",
    },
    "lint": {"minScenes": 3, "maxScenes": 15},
    "perf": {
        "gpu": {
            "jankPct": 2, "worstInterval": 150, "costP50": 8, "sceneCostP50": 10,
            "sceneJankPct": 5, "playbackLongTaskMs": 200, "transitionCostP50": 12, "transitionJankPct": 5,
        },
        "igpu": {
            "jankPct": 8, "worstInterval": 250, "costP50": 14, "sceneCostP50": 16,
            "sceneJankPct": 15, "playbackLongTaskMs": 250, "transitionCostP50": 18, "transitionJankPct": 10,
        },
    },
    "music": {
        "level": 0.72,
        "stingerLevel": 0.65,
        "loops": {
            "prologue": "arena",
            "history": "daily",
            "literature": "daily",
            "credit": "tension",
            "daynight": "daily",
            "blocking": "tension",
            "interviews": "daily",
            "production": "climax",
            "finale": "climax",
        },
        "stingers": {},
        "exclude": [],
    },
    "audio": {
        "minFileLUFS": -40,
        "maxFilePeak": -0.5,
        "maxSceneOverLU": 2,
        "ambUnder": [12, 22],
    },
}
(DECK / "deck.json").write_text(json.dumps(deck_json, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

# 3. deck/facts.js
facts_js = """// Verified field facts & APA sources from 《凌晨兩點的崁仔頂》 T14 V3 提案.
export const FACTS = {
  'F-01': {
    claim: '基隆孝一路崁仔頂漁市起源於清治與日治旭川河水運，1970年代河道加蓋後轉型為生鮮「現流仔」批發，是全台唯一不在港區、由二三十家私營街屋魚行在市中心騎樓各自聘請糶手開盤的百年魚市。',
    short: '旭川河歷史與全台糶手制度對照',
    source: '鄧慧純（2022年9月）《台灣光華雜誌》；江懿倫等（2023）《雨都漫步》',
    url: 'https://www.taiwan-panorama.com/',
    verified: true,
  },
  'F-02': {
    claim: '盤點公視《我又在市場待了一整天》、八大《台灣第一等》、鏡週刊、中央社、海大專刊等 7 類既有作品，並借鏡《百工圖》《與匠同行》《南方，寂寞鐵道》與張念慈記者微反應觀察法。',
    short: '7類作品缺口與職人紀錄片範本',
    source: '公共電視（2021）；海大海洋教育中心（2023）；張念慈（2026）',
    url: 'https://www.pts.org.tw/',
    verified: true,
  },
  'F-03': {
    claim: '主片約 15 分鐘（10–20 分鐘區間）投件《社會光明面新聞報導獎》《神腦原鄉踏查》《全球華文永續報導獎》，另剪 10 分鐘內專題版投《PeoPo 公民新聞獎》；自有 ZV-E1 與雙軌收音零外租，自籌 NT$5,000。',
    short: '雙版本投件與自籌預算可行性',
    source: 'T14 V3 企畫提案（2026/12/13 定稿）',
    url: 'https://www.newsaward.org/',
    verified: true,
  },
};
"""
(DECK / "facts.js").write_text(facts_js, encoding="utf-8")

# 4. deck/script.js
script_js = """import { phoneDur, readTime } from '../engine/src/engine/beatclock.js';
// 《凌晨兩點的崁仔頂：基隆百年街屋魚市「糶手」的眼力與手藝去留》 — T14 期末提案 3D 簡報

export const SCRIPT = [
  {
    id: 'prologue', title: '02:15 孝一路', place: '基隆・孝一路騎樓　深夜',
    core: '午夜鹵素燈亮起，我們以一機一收音貼近百年魚市糶手的深夜信用現場。',
    enterWith: 'fade', bed: 'arena', heroBeat: 1,
    beats: [{ dur: 6, delay: 1.5, hold: 2 }, { dur: 11, hold: 3.5 }, { dur: 6, hold: 2.5 }],
    headlines: ['', '午夜十二點醒來的魚市', '延續《黑手》的紀實默契'],
    captions: [
      '白天的基隆孝一路只是拉下鐵門的老騎樓；過了午夜十二點，上百盞鹵素燈亮起，整條街在半小時內變成北台灣最大魚貨集散地。',
      '站在魚籃中央主持喊價的拍賣官，台語叫做「糶手」。幾秒內看魚鰓、壓魚腹、毛巾蓋手摸指節就拍板成交。',
      '組員李丞凱住基隆，我們延續先前拍攝修車廠紀錄片《黑手》的兩人編制，從半夜鬧鐘一路跟拍到天亮洗地。',
    ],
    notes: [
      '一、前言與選題動機（T14：大傳 3B 李丞凱、孔祥暐）：以白天與深夜的強烈空間反差破題。',
      '片長拉實為 10 至 20 分鐘（暫定約 15 分鐘），下學期續修延續製作，把深夜現場與白日居家作息拍出厚度。',
      '現場不做全知旁白說教，而是透過高密度台語唱價聲景與手部特寫讓觀眾進入現場。',
    ],
    sources: [null, 'F-01', null], illustration: [false, true, false],
  },
  {
    id: 'history', title: '百年街屋魚市', place: '基隆・旭川河舊道　夜',
    core: '全台唯一不在港區、由私營街屋魚行在市中心騎樓各自喊價的百年魚市。',
    enterWith: 'dip', bed: 'daily', heroBeat: 1,
    beats: [{ dur: 6, delay: 1.5, hold: 2 }, { dur: 11, hold: 3.5 }, { dur: 6, hold: 2.5 }],
    headlines: ['旭川河運「崁仔」起家', '全台唯一私營街屋騎樓魚市', '致電漁會核對第一手數據'],
    captions: [
      '崁仔頂起源於清治與日治時期的旭川河水運，漁船靠岸卸貨、挑夫抬魚走上河岸石階「崁仔」交易因而得名。',
      '全台查核對照：台北台中大型魚市已用電腦拍賣鐘，東港南方澳屬漁會公營拍賣館；唯獨基隆是私營街屋魚行在騎樓各自開盤。',
      '1970 年代旭川河加蓋後由義隆魚行帶頭轉型現流批發，前期田野將致電基隆與新港區漁會查核專職糶手人數。',
    ],
    notes: [
      '二、議題背景爬梳（回應 12/08 老師提問）：精準區分「都會電腦拍賣」「產地漁會公營糶手」與「基隆私營街屋騎樓」三層制度。',
      '強調只有釐清全台分布，才能證明為何非來基隆崁仔頂拍不可。',
      '前期田野階段將向基隆區漁會、台北漁產運銷公司與台東新港區漁會查證數據。',
    ],
    sources: ['F-01', 'F-01', null], illustration: [false, true, false],
  },
  {
    id: 'literature', title: '七類報導缺口', place: '文獻檔案室・夜讀',
    core: '盤點七類既有作品，補上糶手白日作息與突發微反應的敘事缺口。',
    enterWith: 'match', cut: { from: [0.5, 0.5], to: [0.5, 0.5] }, bed: 'daily', heroBeat: 1,
    beats: [{ dur: 6, delay: 1.5, hold: 2 }, { dur: 11, hold: 3.5 }, { dur: 6, hold: 2.5 }],
    headlines: ['盤點七類既有魚市作品', '借鏡《百工圖》與《與匠同行》', '捕捉未排練的突發微反應'],
    captions: [
      '從公視《我又在市場待了一整天》、鏡週刊紀實到雨都漫步與海大專刊，既有作品多停留在美食觀光或歷史口述。',
      '研讀《百工圖》《與匠同行》《南方，寂寞鐵道》六大面向，採「黑畫面聲音先行」與零旁白紀實，追蹤單一糶手完整作息。',
      '納入張念慈記者觀察法：不只拍大聲喊價，更留鏡頭捕捉魚貨破損、買家猶豫時老糶手用眼神替各方圓場的微反應。',
    ],
    notes: [
      '二之二＆二之三：盤點 7 類既有媒體作品，找出「缺少單一糶手白天生活、賠錢壓力與買家評價」的切入缺口。',
      '真正消化台灣職人紀錄片教材清單，轉化為開場聲音懸疑與清晨收工訪談的具體技法。',
      '結合老師 12/11 補充提示，建立「非語言微反應觀察清單」。',
    ],
    sources: ['F-02', 'F-02', null], illustration: [false, true, true],
  },
  {
    id: 'credit', title: '幾秒內的信用', place: '孝一路・魚籃中央　02:30',
    core: '野生現流魚無法靠電腦定價；毛巾蓋手無紙契約，喊錯價當場自賠。',
    enterWith: 'wipe', cut: { dir: 1 }, bed: 'tension', heroBeat: 1,
    beats: [{ dur: 6, delay: 1.5, hold: 2 }, { dur: 11, hold: 3.5 }, { dur: 6, hold: 2.5 }],
    headlines: ['野生現流魚不能按電腦鍵', '毛巾蓋手，喊錯價當場自賠', '從硬求接班轉向文化引路'],
    captions: [
      '養殖與冷凍漁獲規格整齊可按電子鐘，野生現流魚每尾肥瘦鮮度不同，全仰賴糶手三秒內翻魚鰓、壓魚腹喊出公道價。',
      '震耳欲聾的騎樓沒有書面合約，買家挑眉點頭或毛巾下摸指節就定音成交；一旦看走眼喊錯價，糶手與魚行當場自賠。',
      '面對科技與少子化，不硬湊年輕人接班的假團圓，而是追問老職人能否轉型為食魚教育與夜間走讀的文化引路人。',
    ],
    notes: [
      '三、提出問題點和新聞切入點：回應老師紅字追問，將冷鏈分級、海大專刊與雨都漫步扣回職人工作本身。',
      '冷鏈濾掉了大宗標準冷凍貨，反而凸顯半夜親自來搶野生現流魚的日料主廚對糶手眼力的依賴。',
      '職人精神核心：「無紙契約下的信用與擔當」。',
    ],
    sources: [null, 'F-01', 'F-02'], illustration: [false, true, true],
  },
  {
    id: 'daynight', title: '日夜二十四小時', place: '基隆・臥室與空巷　日夜',
    core: '拉開二十四小時作息對照：半夜鬧鐘穿雨鞋上工，正午拉下鐵門補眠。',
    enterWith: 'dissolve', bed: 'daily', heroBeat: 1,
    beats: [{ dur: 6, delay: 1.5, hold: 2 }, { dur: 11, hold: 3.5 }, { dur: 6, hold: 2.5 }],
    headlines: ['00:45 漆黑臥室鬧鐘響起', '05:30 洗地後喝熱湯談行話', '13:00 鐵門拉下的白日代價'],
    captions: [
      '序幕採黑畫面聲音先行後，切回凌晨一點主角家中微光鬧鐘，看他放輕動作穿長筒雨鞋騎過空無一人的基隆雨夜。',
      '尖峰喊價後，清晨五點半強力水柱沖洗血水碎冰，上班族剛出門，糶手才脫下濕手套喝一碗熱湯當「晚餐」。',
      '正午孝一路拉下鐵門安靜如普通老街，主角在午後短暫清醒時泡茶護嗓、滑看海象，又得準備傍晚補眠。',
    ],
    notes: [
      '四之一＆四之二：納入老師課堂點子，從凌晨在家鬧鐘起床切入，做出「深夜工作，他們的白天呢？」的強烈對比。',
      '五段式分鏡（15 分鐘主片）：序幕聲音懸疑 → 街屋拍賣場 → 信用與買家互證 → 白日代價 → 技藝去向與文化留存。',
      '全片以現場環境音為主導，不在半夜最忙時硬訪，改於清晨喝熱湯時深談。',
    ],
    sources: [null, null, null], illustration: [true, true, true],
  },
  {
    id: 'blocking', title: '柱邊抗噪站位', place: '孝一路・兩柱之間　03:00',
    core: '兩米半窄騎樓不進圓心，A機貼柱斜角拍攝、B音雙軌分離抗碎冰噪音。',
    enterWith: 'fade', bed: 'tension', heroBeat: 1,
    beats: [{ dur: 6, delay: 1.5, hold: 2 }, { dur: 11, hold: 3.5 }, { dur: 6, hold: 2.5 }],
    headlines: ['不進圓心，嚴禁大三腳架', 'A 機貼柱斜角 × B 音顧動線', '圍裙領夾安全軌＋槍麥抗噪'],
    captions: [
      '孝一路騎樓寬度僅兩米半到三公尺，馬路側冷藏車卸貨、內側買家圍半圓，嚴禁張開大三腳架以免絆倒搬魚推車。',
      'A 機（李丞凱）以單腳架固定站於兩柱間內側牆角 45 度斜拍；B 音（孔祥暐）貼柱站立，兼顧收音與後方推車安全。',
      '主糶手圍裙內側夾防潮無線領夾（開 -6dB 安全軌）收清晰台語喊價，機頂超指向槍麥收碎冰環境音，雙軌分離不糊音。',
    ],
    notes: [
      '四之三：具體落地現場站位點與抗噪收音工程，避免拍攝變成擋路觀光客。',
      '若拍到非受訪買家，採側面、手部特寫或景深虛化處理，並事先徵得魚行同意。',
      '深度人物專訪一律避開半夜尖峰，約在清晨收攤後室內或白天店面進行。',
    ],
    sources: [null, null, null], illustration: [false, true, false],
  },
  {
    id: 'interviews', title: '四類田野受訪', place: '基隆・魚行與店面　清晨',
    core: '四類受訪者交叉互證：老糶手、中青學徒、日料買家與食魚導覽團隊。',
    enterWith: 'match', cut: { from: [0.5, 0.5], to: [0.5, 0.5] }, bed: 'daily', heroBeat: 1,
    beats: [{ dur: 6, delay: 1.5, hold: 2 }, { dur: 11, hold: 3.5 }, { dur: 6, hold: 2.5 }],
    headlines: ['資深主糶手：看魚與賠錢規矩', '中青學徒 × 日料買家雙互證', '海大專刊與雨都漫步導覽團隊'],
    captions: [
      '優先拜訪義隆魚行彭瑞祺會長或執業逾二十年老糶手，問前三秒看魚部位、印象最深的賠錢經驗與日夜作息。',
      '訪問中青學徒試喊小籃魚貨的心理門檻，並進日料主廚店內拍攝，印證為何不叫冷凍宅配而半夜親自搶標。',
      '訪談海大海洋教育中心與雨都漫步團隊，探討夜間走讀如何與攤商磨合動線，讓老糶手參與食魚教育傳承。',
    ],
    notes: [
      '五、預計採訪對象和訪談題綱：共規劃 4 類受訪對象（4–5 人），每類設計 3–4 題具體生活與實務題綱。',
      '摒棄「你覺得傳統文化重不重要」等誘導式空話，改問具體經驗與現場細節。',
      '訪談外同步執行「非語言微反應觀察清單」。',
    ],
    sources: ['F-01', 'F-02', 'F-02'], illustration: [false, true, true],
  },
  {
    id: 'production', title: '雙版本與可行性', place: '基隆・大傳系器材桌　夜',
    core: '十五分鐘長版與十分鐘專題雙軌投件，自有器材零外租、自籌五千元。',
    enterWith: 'blackout', bed: 'climax', heroBeat: 1,
    beats: [{ dur: 6, delay: 1.5, hold: 2 }, { dur: 11, hold: 3.5 }, { dur: 6, hold: 2.5 }],
    headlines: ['15 分鐘長版 × 10 分鐘專題版', '自有 ZV-E1 零外租・自籌五千', '12/18 定稿，寒假實拍五月投件'],
    captions: [
      '約 15 分鐘完整版投《社會光明面》《神腦原鄉踏查》與《全球華文永續報導獎》長版；另剪 10 分鐘內版投《PeoPo 公民新聞獎》。',
      '主機 Sony ZV-E1＋24-70mm F2.8、一對二領夾與槍麥、單腳架及 T7 SSD 雙備份全數自備零外租，自籌預算 NT$5,000。',
      '12/18 完成期末定稿，年底夜間不帶大機具場勘，明年寒假至三月實拍、三至五月完成雙版本剪輯與參賽報名。',
    ],
    notes: [
      '六、刊出管道 ＋ 七、預期效果 ＋ 八、器材需求 ＋ 九、預算表 ＋ 四之四、執行時程一次完整呈現。',
      '預算 5,000 元精準編列：深夜交通 2,000、受訪禮品早點 1,500、防潮雨鞋耗材 800、配樂列印 700。',
      '下學期續修延續製作，時間充裕，兼顧學術嚴謹度與作品完成度。',
    ],
    sources: ['F-03', 'F-03', 'F-03'], illustration: [false, true, false],
  },
  {
    id: 'finale', title: '終章總覽', place: '第 14 組（T14）・大傳 3B',
    core: '從凌晨一點鬧鐘到破曉洗地，留下北台灣百年街屋魚市的聲音與信用檔案。',
    finale: true, enterWith: 'fade', bed: 'climax', heroBeat: 1,
    beats: [{ dur: 6, delay: 1.5, hold: 2.5 }, { dur: 10, hold: 4 }],
    headlines: ['', ''],
    captions: [
      '八大章節完整對齊王毓莉老師規定之期末企畫書十大要件，並依《新聞學研究》APA 體例收錄十九筆參考文獻。',
      '《凌晨兩點的崁仔頂》T14 企畫提案｜大傳 3B 李丞凱、孔祥暐。',
    ],
    notes: [
      '終章總覽地圖：可由右上角目錄快速跳回任一章節與重點投影片，應對 12/15 討論與 12/22、12/29 期末報告提問。',
      '組員聯絡：大傳 3B 李丞凱（B3233362）、孔祥暐（B3232056）｜指導老師：王毓莉老師。',
    ],
    sources: [null, null], illustration: [false, false],
  },
];

// 每章結尾重點投影片（按 S 鍵或點擊進入滿版講解）
export const SLIDES = {
  prologue: {
    title: '01｜前言與選題動機',
    points: [
      '組別：T14 大傳 3B 李丞凱、孔祥暐',
      '題目：凌晨兩點的崁仔頂「糶手」手藝去留',
      '切入：聲景先行，拍深夜喊價到白天居家',
      '基礎：延續《黑手》一機一收音紀實默契',
    ],
    cap: '檔案 01｜企畫書第一項：前言、問題意識與團隊拍攝基礎。',
    note: '下學期續修延續製作，主片拉實至 10–20 分鐘（暫定約 15 分鐘）。',
  },
  history: {
    title: '02｜議題背景與全台查核',
    points: [
      '歷史：旭川河運起家，1970年代轉型現流',
      '對照：都會用電腦鐘，產地漁港屬漁會公營',
      '唯一：基隆為私營街屋魚行騎樓各自開盤',
      '查核：致電基隆與新港區漁會核對糶手數據',
    ],
    cap: '檔案 02｜企畫書第二項（一）：百年歷史脈絡與全台糶手制度查核。',
    note: '精準區分台北台中電子鐘、東港南方澳漁會公營與基隆街屋私營三種制度。',
  },
  literature: {
    title: '03｜文獻盤點與範本借鏡',
    points: [
      '缺口：既有報導缺單一糶手白日作息與賠錢壓力',
      '範本：借鏡《百工圖》《與匠同行》零旁白紀實',
      '細節：捕捉突發狀況下眼神圓場的微反應',
      '立場：不靠受訪者口號，用行動證明專業',
    ],
    cap: '檔案 03｜企畫書第二項（二、三）：七類既有作品缺口與紀錄片範本轉化。',
    note: '結合老師提供之台灣職人紀錄片片單與張念慈記者微反應觀察法。',
  },
  credit: {
    title: '04｜問題點與新聞切入點',
    points: [
      '不可替代：野生現流魚憑眼力手感三秒定價',
      '無紙契約：毛巾蓋手摸指節，喊錯當場自賠',
      '冷鏈影響：濾掉大宗凍貨，留下搶鮮熟客買家',
      '轉化出路：不硬湊接班，轉型食魚文化引路人',
    ],
    cap: '檔案 04｜企畫書第三項：核心衝突、冷鏈影響與文化留存解方。',
    note: '職人精神核心：無紙契約下的信用與擔當。',
  },
  daynight: {
    title: '05｜日夜作息與五段分鏡',
    points: [
      '00:45 鬧鐘出門：穿雨鞋走進空無一人雨夜',
      '01:30 騎樓戰場：翻魚鰓驗貨、毛巾蓋手競標',
      '05:30 洗地熱湯：收工最放鬆時段做現場訪談',
      '13:00 鐵門空巷：白日泡茶護嗓與家庭作息代價',
    ],
    cap: '檔案 05｜企畫書第四項（一、二）：24 小時作息對照與五段式分鏡表。',
    note: '以現場環境音（Diegetic Sound）為主導，清晨喝熱湯時做深度訪談。',
  },
  blocking: {
    title: '06｜窄巷站位與雙軌收音',
    points: [
      '站位原則：不進圓心、貼柱 45° 斜角避卸貨動線',
      '兩人分工：A 機李丞凱單腳架、B 音孔祥暐顧安全',
      '雙軌收音：領夾 -6dB 安全軌＋超指向槍麥抗噪',
      '深訪時機：避開半夜尖峰，改清晨收攤後專訪',
    ],
    cap: '檔案 06｜企畫書第四項（三）：騎樓 2.5m 窄巷機位站位與雙軌抗噪工程。',
    note: '嚴禁張開大型三腳架，單腳架貼柱穩拍特寫並隨時可收攏讓路。',
  },
  interviews: {
    title: '07｜四類採訪對象與題綱',
    points: [
      '老糶手（彭瑞祺等）：看魚門道、賠錢信用與去留',
      '中青學徒：第一次試喊心理門檻與冷鏈影響',
      '日料買家：不叫冷凍宅配、半夜親自搶標理由',
      '海大／雨都漫步：不擋動線磨合與食魚教育轉化',
    ],
    cap: '檔案 07｜企畫書第五項：四類田野受訪對象與具體實務題綱。',
    note: '同步建立「非語言微反應觀察清單」，記錄現場本能應變動作。',
  },
  production: {
    title: '08｜刊出、器材、預算與時程',
    points: [
      '雙版本：15 分鐘投光明面／神腦，10 分內投 PeoPo',
      '器材：自有 ZV-E1 搭單腳架與防潮套，外租 0 元',
      '預算：自籌 NT$5,000（交通2千、禮品1千5、防潮）',
      '時程：12/18定稿→寒假實拍→明年3至5月參賽',
    ],
    cap: '檔案 08｜企畫書第六至九項：刊出管道、預期效果、器材、預算與時程。',
    note: '下學期續修延續製作，確保前期田野與實拍品質。',
  },
};

export const REFS = {};

for (const s of SCRIPT) {
  const sl = SLIDES[s.id]; if (!sl) continue;
  s.slide = { ...sl, refs: REFS[s.id] || null };
  s.phoneBeat = s.beats.length;
  s.beats.push({ dur: phoneDur(sl.points.length), hold: readTime(sl.points.length), phone: true });
  s.headlines.push(''); s.captions.push(sl.cap); s.notes.push(sl.note); s.sources.push(null); s.illustration.push(false);
}

export const byId = (id) => SCRIPT.find((s) => s.id === id);
"""
(DECK / "script.js").write_text(script_js, encoding="utf-8")

# 5. deck/scenes/lib/kanziding.js — shared 3D Keelung Xiao 1st Road brick arcade, halogen lamps, ice crates & paper cards
kanziding_lib_js = """// Shared 3D hand-cut paper-diorama set pieces for 《凌晨兩點的崁仔頂》
import * as THREE from 'three';
import { CAST } from './cast.js';
import { paperMat, card, scatter } from './paper.js';
import { signTex, makeSoftSpot, makeDust } from './noir.js';

export { signTex, makeSoftSpot, makeDust };

// Textured dark wet Keelung asphalt street with warm amber halogen puddle reflections
export function wetStreetTex(daytime = false) {
  return signTex((g, w, h) => {
    g.fillStyle = daytime ? '#7c848e' : '#101622';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      const x = (i * 97) % w, y = (i * 53) % h;
      g.fillStyle = daytime ? 'rgba(255,255,255,0.05)' : 'rgba(130,175,220,0.04)';
      g.fillRect(x, y, 18 + (i % 34), 3);
    }
    if (!daytime) {
      const rg1 = g.createRadialGradient(w * 0.45, h * 0.52, 10, w * 0.45, h * 0.52, w * 0.28);
      rg1.addColorStop(0, 'rgba(255, 182, 72, 0.26)');
      rg1.addColorStop(1, 'rgba(255, 182, 72, 0)');
      g.fillStyle = rg1; g.fillRect(0, 0, w, h);

      const rg2 = g.createRadialGradient(w * 0.68, h * 0.62, 10, w * 0.68, h * 0.62, w * 0.22);
      rg2.addColorStop(0, 'rgba(95, 195, 235, 0.18)');
      rg2.addColorStop(1, 'rgba(95, 195, 235, 0)');
      g.fillStyle = rg2; g.fillRect(0, 0, w, h);
    }
  }, 512, 512);
}

// Red-brick arcade pillars & arches along Xiao 1st Road
export function buildArcade(scene, W, { count = 4, spacing = 3.6, xWall = 2.6, daytime = false } = {}) {
  const grp = new THREE.Group();
  const brickM = paperMat(W, {
    color: daytime ? '#8e4538' : '#7a3428',
    color2: daytime ? '#6b3127' : '#4a1d17',
    solid: true, mottle: 2.8, gold: 0.45, rim: 0.35,
  });
  const baseM = paperMat(W, { color: daytime ? '#7a838e' : '#475569', solid: true, gold: 0.35 });
  const backWallM = paperMat(W, {
    color: daytime ? '#64707d' : '#141923',
    color2: daytime ? '#525d69' : '#0b0e14',
    solid: true, mottle: 1.8,
  });

  const totalLen = count * spacing + 2.0;
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.4, totalLen), backWallM);
  backWall.position.set(xWall + 0.35, 2.2, -totalLen * 0.32);
  grp.add(backWall);

  // Overhead timber ceiling rafters
  const ceil = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, totalLen), paperMat(W, { color: '#2b211c', solid: true }));
  ceil.position.set(xWall - 1.15, 4.15, -totalLen * 0.32);
  grp.add(ceil);

  const lamps = [];
  for (let i = 0; i < count; i++) {
    const z = 1.6 - i * spacing;
    // Pillar
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 3.8, 0.46), brickM);
    pillar.position.set(xWall - 2.35, 1.9, z);
    grp.add(pillar);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.52, 0.54), baseM);
    plinth.position.set(xWall - 2.35, 0.26, z);
    grp.add(plinth);

    // Top brick fascia beam
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.65, spacing), brickM);
    beam.position.set(xWall - 2.35, 3.85, z - spacing * 0.5);
    grp.add(beam);

    // Closed metal shutter if daytime
    if (daytime) {
      const shutter = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 3.3, spacing - 0.52),
        paperMat(W, { color: '#6b7785', color2: '#525d6b', solid: true, mottle: 2.2 })
      );
      shutter.position.set(xWall + 0.22, 1.65, z - spacing * 0.5);
      grp.add(shutter);
    }

    // Hanging halogen lamp
    const lampGrp = new THREE.Group();
    lampGrp.position.set(xWall - 1.15, 3.15, z - spacing * 0.48);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.95, 8), new THREE.MeshBasicMaterial({ color: '#1c2026' }));
    cord.position.y = 0.48;
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.2, 20, 1, true),
      paperMat(W, { color: daytime ? '#64748b' : '#3a332e', solid: true, gold: 0.65 })
    );
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 14, 12),
      new THREE.MeshBasicMaterial({ color: daytime ? '#cbd5e1' : '#fff2bd' })
    );
    bulb.position.y = -0.06;
    lampGrp.add(cord, shade, bulb);
    grp.add(lampGrp);

    if (!daytime) {
      const cone = makeSoftSpot(W, {
        color: '#ffae42', opacity: 0.14, r: 1.55, h: 3.3,
        pos: [xWall - 1.15, 1.5, z - spacing * 0.48],
      });
      grp.add(cone.mesh);
      lamps.push({ bulb, cone, phase: i * 1.3 });
    }
  }
  scene.add(grp);
  return { group: grp, lamps };
}

// White styrofoam fish boxes brimming with crushed ice & silver fresh fish
export function buildFishCrates(scene, W, positions = []) {
  const grp = new THREE.Group();
  const boxM = paperMat(W, { color: '#eef2f6', color2: '#d8e0e8', solid: true, mottle: 1.4, gold: 0.25 });
  const iceM = paperMat(W, { color: '#bae6fd', color2: '#7dd3fc', trans: 0.45, mottle: 2.5 });
  const fishM = paperMat(W, { color: '#94a3b8', color2: '#e2e8f0', solid: true, gold: 0.55 });

  for (let i = 0; i < positions.length; i++) {
    const [x, y, z, ry = 0] = positions[i];
    const c = new THREE.Group();
    c.position.set(x, y, z);
    c.rotation.y = ry;

    const box = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.36, 0.58), boxM);
    box.position.y = 0.18;
    const ice = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.5), iceM);
    ice.position.y = 0.36;

    const f1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), fishM);
    f1.scale.set(1.7, 0.32, 0.55); f1.position.set(-0.12, 0.41, 0.06); f1.rotation.y = 0.22;
    const f2 = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), fishM);
    f2.scale.set(1.6, 0.3, 0.5); f2.position.set(0.14, 0.41, -0.06); f2.rotation.y = -0.3;

    c.add(box, ice, f1, f2);
    grp.add(c);
  }
  scene.add(grp);
  return grp;
}

// Standing cut-out character standee with subtle gold rim & ground contact shadow
export function makeStandee(ctx, key, { h = 1.72, x = 0, y = 0, z = 0, ry = 0 } = {}) {
  const asp = CAST[key] || 0.32;
  const w = h * asp;
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = ry;

  const tex = ctx.tex(key);
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, alphaTest: 0.08, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.position.y = h * 0.5;

  const sh = new THREE.Mesh(
    new THREE.CircleGeometry(w * 0.58, 24),
    new THREE.MeshBasicMaterial({ color: '#04060a', transparent: true, opacity: 0.45, depthWrite: false })
  );
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.01;

  grp.add(sh, mesh);
  return { group: grp, mesh };
}

// Framed editorial diorama card floating in 3D space with brushed-gold trim & title header
export function makeDioramaCard(ctx, W, key, {
  h = 1.9, title = '', sub = '', accent = '#e8c98a',
} = {}) {
  const asp = CAST[key] || 1.7778;
  const pw = h * asp, ph = h;
  const grp = new THREE.Group();
  const pad = 0.08;
  const fw = pw + pad * 2, fh = ph + pad * 2;

  const backing = new THREE.Mesh(
    new THREE.BoxGeometry(fw, fh, 0.05),
    paperMat(W, { color: '#111622', color2: '#1b2436', solid: true, gold: 0.45 })
  );
  grp.add(backing);

  const trimM = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.85 });
  const tB = 0.018;
  const top = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.02, tB, 0.06), trimM); top.position.y = fh / 2;
  const bot = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.02, tB, 0.06), trimM); bot.position.y = -fh / 2;
  const lft = new THREE.Mesh(new THREE.BoxGeometry(tB, fh + 0.02, 0.06), trimM); lft.position.x = -fw / 2;
  const rgt = new THREE.Mesh(new THREE.BoxGeometry(tB, fh + 0.02, 0.06), trimM); rgt.position.x = fw / 2;
  grp.add(top, bot, lft, rgt);

  const photo = new THREE.Mesh(
    new THREE.PlaneGeometry(pw, ph),
    new THREE.MeshBasicMaterial({ map: ctx.tex(key) })
  );
  photo.position.z = 0.03;
  grp.add(photo);

  if (title) {
    const lblTex = signTex((g, cw, ch) => {
      g.fillStyle = 'rgba(10, 14, 24, 0.90)'; g.fillRect(0, 0, cw, ch);
      g.strokeStyle = accent; g.lineWidth = 5; g.strokeRect(4, 4, cw - 8, ch - 8);
      g.fillStyle = '#f8f3e8'; g.font = '700 38px "NotoSansTC", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(title, cw / 2, sub ? ch * 0.38 : ch * 0.5);
      if (sub) {
        g.fillStyle = '#cbd5e1'; g.font = '400 24px "NotoSansTC", sans-serif';
        g.fillText(sub, cw / 2, ch * 0.72);
      }
    }, 768, 128);
    const lblMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(fw * 0.88, 0.34),
      new THREE.MeshBasicMaterial({ map: lblTex, transparent: true })
    );
    lblMesh.position.set(0, -fh / 2 - 0.24, 0.03);
    grp.add(lblMesh);
  }
  return { group: grp };
}

// Floating paper placard with bold Traditional Chinese text
export function makePaperSlate(text, { w = 1.6, h = 0.42, border = '#e8c98a', textCol = '#f8f3e8', bg = 'rgba(12, 18, 30, 0.90)' } = {}) {
  const tex = signTex((g, cw, ch) => {
    g.fillStyle = bg; g.fillRect(0, 0, cw, ch);
    g.strokeStyle = border; g.lineWidth = 8; g.strokeRect(8, 8, cw - 16, ch - 16);
    g.fillStyle = textCol; g.font = '700 48px "NotoSansTC", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, cw / 2, ch / 2);
  }, 640, 168);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
}
"""
(LIB / "kanziding.js").write_text(kanziding_lib_js, encoding="utf-8")

# 6. Generate the 8 story scenes + finale.js + index.js
SCENE_DEFS = [
    (
        "prologue",
        {
            "daytime": "false",
            "sky": "['#060b16', '#101c30', '#1d283a']",
            "key": "'#ffcf8c'",
            "lamp": "'#ffae42'",
            "crates": "[[-0.3, 0, 1.3, 0.15], [0.75, 0, 0.6, -0.25], [-0.55, 0, -0.6, 0.35], [0.85, 0, -1.6, -0.1]]",
            "standees": [
                ("cast_auctioneer", 1.76, 0.15, 0, 0.2, -0.35),
                ("cast_buyer", 1.70, -1.25, 0, 1.05, 0.72),
            ],
            "cards": [
                ("card_market_overview", 1.85, "孝一路 02:15 深夜現場", "北台灣最大生鮮魚貨批發集散地", -2.2, 2.1, -1.6, 0.36),
            ],
            "slates": [
                ("午夜 02:15 亮燈", 1.55, 0.4, -1.4, 3.05, 0.4, "#ffae42"),
                ("台語唱價 × 毛巾蓋手", 1.75, 0.4, 0.6, 2.85, -0.4, "#58c0e6"),
                ("一機一收音貼近現場", 1.75, 0.4, -0.5, 2.55, 1.1, "#e8c98a"),
            ],
            "cams": [
                ("{ p: [-1.4, 1.85, 5.4], t: [0.2, 1.35, -0.4], fov: 35 }",),
                ("{ p: [-0.6, 1.62, 3.2], t: [0.15, 1.25, 0.1], fov: 31, ease: 2.4 }",),
                ("{ p: [-2.3, 2.05, 3.9], t: [-0.9, 1.55, -0.6], fov: 33, ease: 2.0 }",),
            ],
        },
    ),
    (
        "history",
        {
            "daytime": "false",
            "sky": "['#070d1a', '#13243d', '#1c314f']",
            "key": "'#ffd8a0'",
            "lamp": "'#ffae42'",
            "crates": "[[0.6, 0, 1.2, 0.1], [0.9, 0, -0.3, -0.2], [0.5, 0, -1.8, 0.25]]",
            "standees": [
                ("cast_auctioneer_inspect", 1.74, 0.35, 0, 0.35, -0.45),
            ],
            "cards": [
                ("card_market_overview", 1.75, "清治日治旭川河運「崁仔」", "1970年代加蓋後轉型現流批發", -2.15, 2.05, -0.9, 0.32),
            ],
            "slates": [
                ("都會魚市：電腦拍賣鐘", 1.85, 0.42, -1.85, 3.15, 0.4, "#94a3b8"),
                ("產地漁港：漁會公營拍賣館", 1.95, 0.42, -1.75, 2.58, 0.65, "#58c0e6"),
                ("基隆崁仔頂：私營街屋騎樓", 2.05, 0.44, -1.65, 1.98, 0.9, "#ffae42"),
            ],
            "cams": [
                ("{ p: [-1.6, 1.95, 5.2], t: [-0.6, 1.65, -0.3], fov: 35 }",),
                ("{ p: [-1.2, 2.25, 3.8], t: [-1.4, 2.2, 0.4], fov: 32, ease: 2.4 }",),
                ("{ p: [-0.3, 1.75, 4.1], t: [0.2, 1.35, -0.2], fov: 33, ease: 2.0 }",),
            ],
        },
    ),
    (
        "literature",
        {
            "daytime": "false",
            "sky": "['#080c18', '#141d30', '#1e2942']",
            "key": "'#ffe2b8'",
            "lamp": "'#e8c98a'",
            "crates": "[[0.9, 0, 0.8, 0.2], [1.1, 0, -0.8, -0.15]]",
            "standees": [
                ("cast_auctioneer", 1.72, 1.1, 0, 0.1, -0.5),
            ],
            "cards": [
                ("card_towel_bid", 1.65, "既有 7 類作品未深入的缺口", "單一糶手白日作息與突發微反應", -2.05, 2.15, -0.8, 0.32),
                ("card_bedroom_1am", 1.45, "借鏡《百工圖》《與匠同行》", "黑畫面聲音先行・零旁白紀實", -0.15, 2.05, -1.8, 0.08),
            ],
            "slates": [
                ("7 類既有媒體盤點", 1.75, 0.4, -1.8, 3.25, 0.3, "#58c0e6"),
                ("六大紀錄片觀察轉化", 1.8, 0.4, -0.2, 3.15, -0.6, "#e8c98a"),
                ("張念慈微反應觀察清單", 1.9, 0.4, 0.85, 2.65, 0.6, "#ffae42"),
            ],
            "cams": [
                ("{ p: [-1.5, 1.9, 5.1], t: [-0.8, 1.8, -0.8], fov: 35 }",),
                ("{ p: [-0.4, 1.95, 3.5], t: [-0.3, 1.9, -1.4], fov: 31, ease: 2.4 }",),
                ("{ p: [0.3, 1.75, 3.9], t: [0.85, 1.65, 0.2], fov: 32, ease: 2.0 }",),
            ],
        },
    ),
    (
        "credit",
        {
            "daytime": "false",
            "sky": "['#070a14', '#141928', '#221d24']",
            "key": "'#ffcf87'",
            "lamp": "'#ff9f38'",
            "crates": "[[-0.1, 0, 0.9, 0.05], [0.85, 0, 0.3, -0.2], [-0.85, 0, -0.2, 0.3]]",
            "standees": [
                ("cast_auctioneer", 1.76, 0.55, 0, 0.4, -0.58),
                ("cast_buyer", 1.72, -0.85, 0, 0.55, 0.65),
            ],
            "cards": [
                ("card_towel_bid", 1.85, "毛巾蓋手・無紙契約", "摸指節定音成交，喊錯價當場自賠", -1.9, 2.15, -1.4, 0.3),
            ],
            "slates": [
                ("野生現流魚三秒定價", 1.8, 0.4, 0.2, 2.85, 0.4, "#58c0e6"),
                ("無紙契約・喊錯自賠", 1.8, 0.4, -1.4, 3.25, -0.4, "#ff6b4a"),
                ("轉型食魚文化引路人", 1.85, 0.4, 0.85, 2.55, -0.7, "#e8c98a"),
            ],
            "cams": [
                ("{ p: [-0.4, 1.8, 4.9], t: [-0.2, 1.4, 0.1], fov: 34 }",),
                ("{ p: [-1.1, 1.9, 3.1], t: [-1.2, 1.8, -0.7], fov: 30, ease: 2.4 }",),
                ("{ p: [0.2, 1.75, 4.2], t: [0.3, 1.45, -0.2], fov: 33, ease: 2.0 }",),
            ],
        },
    ),
    (
        "daynight",
        {
            "daytime": "true",
            "sky": "['#5b7087', '#8da0b5', '#c5d0dc']",
            "key": "'#e6eef8'",
            "lamp": "'#94a3b8'",
            "crates": "[]",
            "standees": [
                ("cast_auctioneer_inspect", 1.72, 0.75, 0, 0.4, -0.45),
            ],
            "cards": [
                ("card_bedroom_1am", 1.65, "00:45 鬧鐘與長筒雨鞋", "半夜漆黑臥室靜悄悄出門", -2.25, 2.1, -0.5, 0.38),
                ("card_day_alley", 1.65, "13:00 拉下鐵門的孝一路", "白日安靜老街與補眠護嗓代價", -0.35, 2.1, -1.7, 0.1),
            ],
            "slates": [
                ("00:45 鬧鐘出門", 1.55, 0.38, -2.1, 3.15, -0.2, "#58c0e6"),
                ("05:30 洗地喝熱湯訪談", 1.8, 0.38, -0.35, 3.15, -1.2, "#ffae42"),
                ("13:00 鐵門空巷日夜代價", 1.9, 0.38, 0.9, 2.65, 0.3, "#e8c98a"),
            ],
            "cams": [
                ("{ p: [-1.8, 1.9, 4.7], t: [-1.6, 1.9, -0.4], fov: 34 }",),
                ("{ p: [-0.4, 1.95, 3.6], t: [-0.35, 1.9, -1.4], fov: 31, ease: 2.4 }",),
                ("{ p: [0.3, 1.75, 4.4], t: [0.45, 1.55, -0.1], fov: 34, ease: 2.0 }",),
            ],
        },
    ),
    (
        "blocking",
        {
            "daytime": "false",
            "sky": "['#060b14', '#101b2e', '#1a263b']",
            "key": "'#ffd699'",
            "lamp": "'#ffae42'",
            "crates": "[[0.65, 0, 0.6, 0.08], [0.95, 0, -0.9, -0.15]]",
            "standees": [
                ("cast_auctioneer", 1.74, 0.85, 0, 0.15, -0.65),
                ("cast_dp", 1.74, 1.85, 0, 1.45, -2.2),
                ("cast_sound", 1.74, 0.15, 0, 1.65, -2.5),
            ],
            "cards": [],
            "slates": [
                ("騎樓寬 2.5m・禁大三腳架", 1.95, 0.4, -1.45, 2.85, 0.5, "#ff6b4a"),
                ("A 機李丞凱：柱邊 45° 單腳架", 2.05, 0.4, 1.55, 2.55, 1.2, "#58c0e6"),
                ("B 音孔祥暐：領夾 -6dB＋槍麥", 2.05, 0.4, -0.35, 2.45, 1.4, "#e8c98a"),
            ],
            "cams": [
                ("{ p: [-1.4, 2.35, 5.4], t: [0.5, 1.25, 0.6], fov: 36 }",),
                ("{ p: [-0.8, 1.85, 4.1], t: [0.95, 1.3, 1.1], fov: 32, ease: 2.4 }",),
                ("{ p: [-1.2, 1.7, 3.8], t: [0.35, 1.35, 1.2], fov: 32, ease: 2.0 }",),
            ],
        },
    ),
    (
        "interviews",
        {
            "daytime": "false",
            "sky": "['#080d1a', '#132036', '#1e2f4a']",
            "key": "'#ffdfb3'",
            "lamp": "'#e8c98a'",
            "crates": "[[0.85, 0, 0.9, 0.12]]",
            "standees": [
                ("cast_auctioneer", 1.74, -1.65, 0, 0.4, 0.35),
                ("cast_apprentice", 1.72, -0.45, 0, -0.2, 0.15),
                ("cast_buyer", 1.72, 0.75, 0, 0.1, -0.25),
                ("cast_guide", 1.68, 1.85, 0, 0.75, -0.55),
            ],
            "cards": [],
            "slates": [
                ("1. 資深主糶手（彭瑞祺會長等）", 2.0, 0.38, -1.65, 2.45, 0.3, "#ffae42"),
                ("2. 中青學徒 × 3. 日料主廚買家", 2.05, 0.38, 0.15, 2.55, -0.2, "#58c0e6"),
                ("4. 海大專刊與雨都漫步團隊", 1.95, 0.38, 1.75, 2.35, 0.6, "#e8c98a"),
            ],
            "cams": [
                ("{ p: [-1.6, 1.75, 5.2], t: [-0.9, 1.3, 0.2], fov: 35 }",),
                ("{ p: [0.0, 1.7, 4.6], t: [0.1, 1.3, 0.1], fov: 34, ease: 2.4 }",),
                ("{ p: [1.2, 1.75, 4.8], t: [1.1, 1.3, 0.3], fov: 34, ease: 2.0 }",),
            ],
        },
    ),
    (
        "production",
        {
            "daytime": "false",
            "sky": "['#070b15', '#111a2b', '#1b263b']",
            "key": "'#ffe2b8'",
            "lamp": "'#ffae42'",
            "crates": "[[0.8, 0, 0.5, 0.1]]",
            "standees": [
                ("cast_dp", 1.74, -1.25, 0, 0.6, 0.3),
                ("cast_sound", 1.74, -0.15, 0, 0.3, -0.1),
            ],
            "cards": [
                ("card_market_overview", 1.55, "雙版本投件 × 自籌 NT$5,000", "15分鐘長版＋10分鐘內 PeoPo 專題", 1.35, 2.05, -0.7, -0.32),
            ],
            "slates": [
                ("15m 社會光明面／神腦／永續", 2.0, 0.38, 1.25, 3.15, -0.4, "#ffae42"),
                ("自有 ZV-E1 零外租・自籌 5,000", 2.05, 0.38, -0.75, 2.45, 0.5, "#58c0e6"),
                ("12/18定稿→寒假實拍→5月報名", 2.05, 0.38, 0.35, 2.75, 0.4, "#e8c98a"),
            ],
            "cams": [
                ("{ p: [0.4, 1.9, 5.0], t: [0.7, 1.75, -0.4], fov: 35 }",),
                ("{ p: [-0.8, 1.75, 4.3], t: [-0.6, 1.35, 0.4], fov: 33, ease: 2.4 }",),
                ("{ p: [0.1, 1.85, 4.8], t: [0.3, 1.65, -0.2], fov: 35, ease: 2.0 }",),
            ],
        },
    ),
]

for sid, cfg in SCENE_DEFS:
    standee_lines = []
    for idx, (key, h, x, y, z, ry) in enumerate(cfg["standees"]):
        standee_lines.append(
            f"    const st_{idx} = makeStandee(ctx, '{key}', {{ h: {h}, x: {x}, y: {y}, z: {z}, ry: {ry} }});\n"
            f"    scene.add(st_{idx}.group);"
        )
    card_lines = []
    for idx, (key, h, title, sub, x, y, z, ry) in enumerate(cfg["cards"]):
        card_lines.append(
            f"    const cd_{idx} = makeDioramaCard(ctx, W, '{key}', {{ h: {h}, title: {json.dumps(title, ensure_ascii=False)}, sub: {json.dumps(sub, ensure_ascii=False)} }});\n"
            f"    cd_{idx}.group.position.set({x}, {y}, {z}); cd_{idx}.group.rotation.y = {ry}; scene.add(cd_{idx}.group);"
        )
    slate_lines = []
    for idx, (txt, w, h, x, y, z, col) in enumerate(cfg["slates"]):
        slate_lines.append(
            f"    const sl_{idx} = makePaperSlate({json.dumps(txt, ensure_ascii=False)}, {{ w: {w}, h: {h}, border: '{col}' }});\n"
            f"    sl_{idx}.position.set({x}, {y}, {z}); sl_{idx}.lookAt(0, {y}, 4.5); scene.add(sl_{idx});"
        )
    cam_keys = ",\n      ".join(c[0] for c in cfg["cams"])

    scene_code = f"""// {sid} — 《凌晨兩點的崁仔頂》 3D 紙雕場景
import * as THREE from 'three';
import {{ stage, E }} from '@engine/scene.js';
import {{ byId }} from '../script.js';
import {{ shell }} from './lib/shell.js';
import {{ rig }} from './lib/kit.js';
import {{ paperWorld, backdrop }} from './lib/paper.js';
import {{
  wetStreetTex, buildArcade, buildFishCrates, makeStandee, makeDioramaCard, makePaperSlate, makeDust,
}} from './lib/kanziding.js';

const S = byId('{sid}');

export const {sid} = {{
  id: S.id, title: S.title, enterWith: S.enterWith, bed: S.bed, beats: S.beats, notes: S.notes,
  create(ctx) {{
    const st = stage(ctx, {{
      sky: null, fov: 35, near: 0.05, far: 300,
      look: {{
        exposure: 1.02, bloom: 0.58, threshold: 0.90, knee: 0.55,
        contrast: 1.12, saturation: 1.05, vignette: 0.46, grain: 0.036,
      }},
    }});
    const {{ scene, cam }} = st;
    const W = paperWorld(scene, {{
      key: {cfg['key']}, keyDir: [0.35, 0.76, 0.45], keyI: 2.0,
      sky: '#1d2d44', ground: '#0c1018', hemiI: 0.34,
      fog: '#0c121e', density: 0.022,
      lamp: {cfg['lamp']}, lampI: 2.8, lampR: 9.0, lampP: [1.4, 3.2, 0.4],
    }});
    const skyCols = {cfg['sky']};
    scene.add(backdrop(W, {{ top: skyCols[0], mid: skyCols[1], bottom: skyCols[2], horizon: 0.16 }}));

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 24),
      new THREE.MeshBasicMaterial({{ map: wetStreetTex({cfg['daytime']}) }})
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const arcade = buildArcade(scene, W, {{ count: 4, spacing: 3.6, xWall: 2.6, daytime: {cfg['daytime']} }});
    buildFishCrates(scene, W, {cfg['crates']});

{chr(10).join(standee_lines)}
{chr(10).join(card_lines)}
{chr(10).join(slate_lines)}

    const dust = makeDust(scene, {{ color: '#ffd49e', color2: '#58c0e6', count: 110 }});

    const camRig = rig(cam, [
      {cam_keys},
    ], {{
      drift(s, P) {{ P.x += Math.sin(s.t * 0.22) * 0.10; P.y += Math.cos(s.t * 0.18) * 0.035; }},
    }});

    const sh = shell(ctx, st, '{sid}', {{ scrimStrength: 0.52 }});
    return {{
      update(s) {{
        W.tick(s, cam);
        if (dust.U) dust.U.uT.value = s.t;
        arcade.lamps.forEach((lp) => {{
          lp.cone.u.uA.value = 0.12 + 0.025 * Math.sin(s.t * 2.1 + lp.phase);
        }});
        camRig(s);
        sh.update(s);
      }},
      render(rt, s) {{ st.render(rt, s); }},
    }};
  }},
}};
"""
    (SCENES / f"{sid}.js").write_text(scene_code, encoding="utf-8")

# 7. finale.js
finale_js = """// 終章 — 《凌晨兩點的崁仔頂》T14 企畫提案總覽地圖
import * as THREE from 'three';
import { E, clamp } from '@engine/scene.js';
import { byId, SCRIPT } from '../script.js';
import { shell } from './lib/shell.js';

const S = byId('finale');
const GOLD = '#e8c98a', PAPERC = '#f6f0e4', DIM = '#b8c0cc', AMBER = '#ffae42';

export const finale = {
  id: S.id, title: S.title, enterWith: S.enterWith, bed: S.bed, beats: S.beats, notes: S.notes,
  create(ctx) {
    const { gfx, view } = ctx;
    const st = { ov: ctx.overlay(), post: null };
    const art = ctx.tex('keyart', { srgb: false });
    const bg = gfx.pass(`uniform sampler2D tA; uniform vec4 uView; uniform float uZ,uA,uT;
      void main(){ vec2 L=vec2(uView.x+vUv.x*uView.z, uView.y+(1.-vUv.y)*uView.w); vec2 q=L/vec2(1920.,1080.);
        vec2 c=vec2(.62,.44); vec2 u=(q-c)/uZ+c; vec3 a=texture(tA,vec2(u.x,1.-u.y)).rgb;
        float l=dot(a,vec3(.3,.59,.11)); a=mix(vec3(l),a,.88)*vec3(1.02,.96,.94);
        float veil=.54+.28*smoothstep(.42,.75,q.x)+.18*(1.-smoothstep(.0,.35,q.x))*smoothstep(.1,.6,q.y);
        veil+=.24*(1.-smoothstep(.1,.5,q.x))*smoothstep(.38,.8,q.y);
        veil+=.25*smoothstep(.55,1.1,length((q-vec2(.5))*vec2(1.3,1.)));
        vec3 night=vec3(.03,.04,.07); a=mix(a,night,clamp(veil,0.,.92));
        float g=fract(sin(dot(vUv*vec2(1920.,1080.)+uT,vec2(12.9898,78.233)))*43758.5453)-.5;
        o=vec4(a*uA+g*.012,1.); }`,
      { tA: art, uView: new THREE.Vector4(), uZ: 1.06, uA: 0, uT: 0 });

    const ov = st.ov, T = (str, o) => ov.add(ctx.text(str, { shadow: 0, valign: 'middle', order: 5, ...o }));
    const X = 150;
    const kick = T('終章　·　期末企畫十大要件一張地圖', { x: X + 86, y: 245, size: 20, weight: 300, color: GOLD, tracking: 0.45 });
    const kickRule = ov.add(new ctx.Panel({ x: X, y: 245, w: 64, h: 1, color: GOLD, order: 5 }));
    const title = T('凌晨兩點的崁仔頂', { x: X - 6, y: 350, size: 96, weight: 900, font: 'serif', color: PAPERC, tracking: 0.05 });
    const sub = T('基隆百年街屋魚市「糶手」的眼力與手藝去留', { x: X, y: 446, size: 26, weight: 500, font: 'serif', color: AMBER, tracking: 0.06 });
    const credit = T('第 14 組（T14）｜大傳 3B 李丞凱（B3233362）・孔祥暐（B3232056）｜指導：王毓莉老師', { x: X, y: 512, size: 18, weight: 300, color: DIM, tracking: 0.1 });

    const archiveItems = SCRIPT.filter((q) => q.slide);
    const LX = 1060, L0 = 215, LG = 76;
    const lessons = archiveItems.map((q, i) => ({
      no: T(String(i + 1).padStart(2, '0'), { x: LX, y: L0 + i * LG, size: 20, weight: 500, font: 'mono', color: GOLD, tracking: 0.08 }),
      t: T(q.title, { x: LX + 56, y: L0 + i * LG, size: 30, weight: 600, font: 'serif', color: PAPERC, tracking: 0.04 }),
      dot: ov.add(new ctx.Panel({ x: LX - 24, y: L0 + i * LG - 2, w: 5, h: 5, r: 2.5, color: AMBER, order: 5 })),
    }));
    const spineH = LG * Math.max(lessons.length - 1, 1);
    const spine = ov.add(new ctx.Panel({ x: LX - 22, y: L0, w: 1, h: spineH, color: GOLD, order: 4 }));

    const rule = ov.add(new ctx.Panel({ x: X, y: 685, w: 620, h: 1, color: GOLD, color2: 'rgba(0,0,0,0)', gradAngle: 0, order: 5 }));
    const close = T('在沒有紙本合約的騎樓下，一聲定音的信用與文化留存', { x: X, y: 735, size: 24, weight: 500, font: 'serif', color: '#ede5d5', tracking: 0.08 });
    const site = T('下學期續修實拍', { x: X - 4, y: 825, size: 68, weight: 700, font: 'serif', color: GOLD, tracking: 0.06 });
    const siteSub = T('15 分鐘長版（社會光明面／神腦／永續） × 10 分鐘內專題（PeoPo）', { x: X, y: 896, size: 18, weight: 300, color: DIM, tracking: 0.14 });

    const sh = shell(ctx, st, 'finale', { scrimStrength: 0 });
    return {
      update(s) {
        sh.update(s);
        const out = 1 - clamp(s.exit * 1.6);
        bg.u.uA.value = (0.25 + 0.75 * s.k(0, 0, 1.6, E.out2)) * out;
        bg.u.uZ.value = 1.075 - 0.075 * E.out3(clamp(s.t / 40));
        bg.u.uT.value = Math.floor(s.t * 24);
        const sh1 = (txt, a, z, style = 'fade') => txt.show(s.k(0, a, z, E.lin) * out, { style, by: style === 'blur' ? 'glyph' : 'line', stagger: style === 'blur' ? 0.5 : 0 });
        sh1(kick, 0.2, 1.0); kickRule.alpha(s.k(0, 0.2, 1.0, E.lin) * out);
        title.show(s.k(0, 0.4, 2.2, E.lin) * out, { style: 'blur', by: 'glyph', stagger: 0.55 });
        sh1(sub, 1.6, 2.6); credit.alpha = 0.8; sh1(credit, 2.0, 3.0);
        const spk = s.k(0, 1.0, 2.4, E.io2);
        spine.alpha(0.32 * spk * out); spine.set(LX - 22, L0, 1, spineH * spk);
        lessons.forEach((q, i) => {
          const a = 1.2 + i * 0.28, k = s.k(0, a, a + 0.65, E.lin) * out;
          q.no.show(k, { style: 'fade', by: 'line', stagger: 0 });
          q.t.show(k, { style: 'rise', by: 'line', stagger: 0 });
          q.dot.alpha(k);
        });
        const r = s.k(1, 0.3, 1.5, E.io3);
        rule.set(X, 685, 620 * r, 1); rule.alpha(0.7 * out * (r > 0 ? 1 : 0));
        close.show(s.k(1, 0.8, 1.8, E.lin) * out, { style: 'fade', by: 'line', stagger: 0 });
        site.show(s.k(1, 1.6, 3.2, E.lin) * out, { style: 'blur', by: 'glyph', stagger: 0.5 });
        siteSub.alpha = 0.85; siteSub.show(s.k(1, 2.6, 3.6, E.lin) * out, { style: 'fade', by: 'line', stagger: 0 });
      },
      render(rt, s) {
        bg.u.uView.value.set(view.x0, view.y0, view.w, view.h);
        bg.render(rt); if (st.post) st.post(rt, s); ov.render(rt);
      },
    };
  },
};
"""
(SCENES / "finale.js").write_text(finale_js, encoding="utf-8")

# 8. deck/scenes/index.js
ids = [s[0] for s in SCENE_DEFS] + ["finale"]
index_js = (
    "\n".join(f"import {{ {sid} }} from './{sid}.js';" for sid in ids)
    + f"\n\nexport const SCENES = [{', '.join(ids)}];\n"
)
(SCENES / "index.js").write_text(index_js, encoding="utf-8")
print("Generated STORY.md, deck.json, facts.js, script.js, kanziding.js, and", len(ids), "scene modules.")
