# deck/audio — 配樂 loop（v2：極簡背景、無旋律）

一隻台灣藍鵲 投影片動畫配樂。10 個 bed（13 幕，相鄰幕共用）+ 1 支天燈放飛 stinger。
設計原則：**幾乎只有背景，無旋律、無鼓**；只用持續和弦、pad、drone、輕微脈動。

- **來源**：Suno v6 自行生成的純音樂（uLove Music 樂佬音創，付費方案），無第三方素材，可公開放在此 repo。
  原始 prompt 與 WAV：`uLove-Suno-Lab/Projects/20261209_藍鵲_cinematic_deck/`（`Bed *` 為本版）。
- **調性**：D 調（gorge 為 D minor 色彩）。
- **格式**：Opus in Ogg、48kHz 立體聲、72kbps；-18 LUFS，peak ≤ -1 dBFS。整套約 5.9MB，單檔 ≤ 0.9MB。
- **loop**：頭尾已做 4 秒等功率交叉淡化，首尾相接即無縫（接點取樣差 < 0.01）。
  Opus 尾端多約 6.5ms → 建議 `loopStart=0, loopEnd=<該檔長度>`。
  **各檔長度不同**（見下表）：合併 bed 為 90 秒，loopEnd 需依檔案設定。

| 檔名 | 負責的幕 | 內容 | 長度 | take / 取段起點 |
|---|---|---|---|---|
| title.ogg | 0 片頭 | 柔和木吉他持續和弦 + 靜音 pad | 48s | a / 65s |
| workshop.ogg | 1 竹山 | **木吉他開場**，持續和弦餘響 + 暖 pad | 48s | b / 55s |
| paddy.ogg | 2 池上 + 3 八掌溪 | 空靈 pad + 吉他泛音，稀疏和弦 | 90s | b / 70s |
| forest.ogg | 4 檜木林 + 5 林鐵 | 極輕木質脈動 + 暖 pad + 稀疏和弦撥奏 | 90s | a / 50s |
| gorge.ogg | 6 太魯閣 | 大提琴低音 drone + 暗色 pad | 48s | b / 135s |
| houses.ogg | 7 山腳 | 暖 pad + 靜音鋼琴持續和弦 | 48s | b / 65s |
| lagoon.ogg | 8 七股 + 9 坪林 | 輕掃木吉他和弦 + 閃爍 pad，穩定前進 | 90s | a / 55s |
| ridge.ogg | 10 合歡山 | 寬廣弦樂 pad，緩慢起伏 | 48s | b / 100s |
| lanterns.ogg | 11 天燈 | 暖 pad 漸升 + 靜音鋼琴和弦 | 48s | b / 55s |
| lanterns-release.ogg | 11 放飛 | 一次性 stinger 9 秒（沿用 v1，含鐘琴滑奏，非本版重生成） | 9s | — |
| finale.ogg | 12 片尾 | 木吉他和弦 + 暖 pad，收束 | 48s | a / 40s |

BPM 為 prompt 設定值（40–80），未實測。river/rail/tea 不再單獨提供（分別沿用 paddy/forest/lagoon）。

## 注意
- 取段依「響度最穩定」自動挑選，**未逐段試聽**。forest 含脈動，穩定度分數最差（3.5），若覺得起伏明顯可換 take。
- 每個 bed 在 Suno 都有 a、b 兩個 take 可重切。

---
# 環境音與動物音效（amb-* / sfx-*）

設計：每幕一條環境音 loop（單聲道 Opus 36kbps，-20 LUFS）＋ 少量真實動物/事件單發（單聲道 40kbps，-18 LUFS，0.4–5 秒）。
配置見 `sfx.json`（隨機池、間隔、固定 cue）。**全部來自 Freesound，授權皆為 CC0（公眾領域貢獻，免署名）**，仍在此逐條列出供查證。
整套音訊約 8.0MB。

| 檔案 | 素材名稱 | 作者 | Freesound 連結 |
|---|---|---|---|
| amb-workshop.ogg | Amb - Bamboos creaking and rustling with the wind | nyoz | https://freesound.org/people/nyoz/sounds/615748/ |
| amb-paddy.ogg | Wind shaking a tree and birds singing, recorded near a pond early in the morning in the countryside in Nebraska | felix.blume | https://freesound.org/people/felix.blume/sounds/649862/ |
| amb-river.ogg | 260622_162153_Taiwan Alishan 28th Giant Tree - Distant River Stream - Water Ambience_台灣阿里山28號巨木_溪流-遠 | BayTsai | https://freesound.org/people/BayTsai/sounds/860229/ |
| amb-forest.ogg | Mountain Soundscape.wav | BotanicalVan | https://freesound.org/people/BotanicalVan/sounds/577263/ |
| amb-rail.ogg | Old metal train in Romania speeding on tracks | fluierasAnaCristina | https://freesound.org/people/fluierasAnaCristina/sounds/500249/ |
| amb-gorge.ogg | Mountain River, Large 002.wav | Auxide_Audio | https://freesound.org/people/Auxide_Audio/sounds/588176/ |
| amb-houses.ogg | Village Night Crickets | savvah | https://freesound.org/people/savvah/sounds/400353/ |
| amb-lagoon.ogg | Calm ocean waves | SamsterBirdies | https://freesound.org/people/SamsterBirdies/sounds/578524/ |
| amb-tea.ogg | country rural mountain village quiet morning birds and distant truck back up and idle and dump 2 loads of gravel Peru, South America.wav | kyles | https://freesound.org/people/kyles/sounds/413848/ |
| amb-ridge.ogg | Wind blowing in an electric post on the High Atlas mountain (Morocco). | felix.blume | https://freesound.org/people/felix.blume/sounds/157193/ |
| amb-lanterns.ogg | Ambience Stereo_Crowded Atmosphere Of A Bar Terrace_Night_Barcelona_2 | JORDI77RS | https://freesound.org/people/JORDI77RS/sounds/830809/ |
| amb-finale.ogg | River bank in early morning with birds, insects sometimes, soft foliage, recorded in Amazon rainforest | felix.blume | https://freesound.org/people/felix.blume/sounds/674086/ |
| sfx-workshop-magpie.ogg | Magpie call | carthny | https://freesound.org/people/carthny/sounds/707267/ |
| sfx-finale-magpie.ogg（同上） | Magpie call | carthny | https://freesound.org/people/carthny/sounds/707267/ |
| sfx-workshop-owl.ogg | owl_hooting_000102_0145S3 002-070 000-002 007-015.wav | Gerent | https://freesound.org/people/Gerent/sounds/558398/ |
| sfx-workshop-bamboo.ogg | Bamboo Knock.wav | Romeo_Kaleikau | https://freesound.org/people/Romeo_Kaleikau/sounds/588244/ |
| sfx-workshop-paper.ogg | paper_rustle_2.wav | StarTowerStudio | https://freesound.org/people/StarTowerStudio/sounds/426815/ |
| sfx-paddy-egret.ogg | Cranes 4.wav | straget | https://freesound.org/people/straget/sounds/424141/ |
| sfx-paddy-sparrow.ogg | Sparrows03.wav | Kimskell | https://freesound.org/people/Kimskell/sounds/628953/ |
| sfx-forest-woodpecker.ogg | Woodpecker Pecking | Terry93D | https://freesound.org/people/Terry93D/sounds/342096/ |
| sfx-rail-whistle.ogg | Steam Whistle.mp3 | Bidone | https://freesound.org/people/Bidone/sounds/71778/ |
| sfx-gorge-rockfall.ogg | Rocks Falling.wav | MTJohnson | https://freesound.org/people/MTJohnson/sounds/426318/ |
| sfx-houses-hammer.ogg | Hammer on Wood | L.i.Z.e.L.l.E_+ | https://freesound.org/people/L.i.Z.e.L.l.E_+/sounds/707864/ |
| sfx-houses-kettle.ogg | full kettle boil whistle.wav | itinerantmonk108 | https://freesound.org/people/itinerantmonk108/sounds/609826/ |
| sfx-houses-dog.ogg | Dogs Barking in Distance_Rural.wav | rvandemark | https://freesound.org/people/rvandemark/sounds/581478/ |
| sfx-lagoon-gull.ogg | Seabirds - Ring-billed Gull; Single Call | TheKingOfGeeks360 | https://freesound.org/people/TheKingOfGeeks360/sounds/836859/ |
| sfx-tea-bird.ogg | Nightingale 17 | qubodup | https://freesound.org/people/qubodup/sounds/854981/ |
| sfx-ridge-flock.ogg | 121003 Pigeon flock fly away, wing flaps, Toronto.wav | TRP | https://freesound.org/people/TRP/sounds/616623/ |
| amb-lanterns.ogg（疊加火焰劈啪層） | fire_near.wav | antonXY | https://freesound.org/people/antonXY/sounds/657358/ |
| sfx-lanterns-whoosh.ogg | Whoosh_LargeVerb_ER_SFX_7.wav | Alex_hears_things | https://freesound.org/people/Alex_hears_things/sounds/521039/ |

## 注意
- **台灣藍鵲叫聲**：Freesound 的 CC0 裡沒有真正的台灣藍鵲錄音，`sfx-workshop-magpie` / `sfx-finale-magpie` 目前用「Magpie call」（喜鵲）暫代，**不是台灣藍鵲**；若找到可公開使用的真實錄音再替換同檔名。
- 素材為依檔名與長度自動挑選，**未逐條試聽**；`amb-ridge` 為高山風（含電線桿共鳴）、`amb-lanterns` 為夜間人群（酒吧露台，非天燈活動）疊加火焰劈啪聲，`sfx-tea-bird` 為夜鶯，皆為近似替代。
- 環境音 loop 頭尾已做 3 秒交叉淡化；各檔長度為 45 / 38 / 32 秒，loopEnd 依檔案長度設定。
- 響度修正（v2.1）：環境音 loop 已重做，實測 -20 ~ -25 LUFS（受限於峰值上限 -1 dBFS，部分檔案略低於 -20）。
