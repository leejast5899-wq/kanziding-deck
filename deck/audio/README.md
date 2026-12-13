# 崁仔頂音訊與實景聲景授權清單（100% CC0 無人聲機器朗讀）

- 所有環境音（`amb-kanziding-*.ogg`）、市場吆喝聲景（`sfx-bid-*.ogg`）與 Foley 擬音（`sfx-*.ogg`）均取自 Freesound CC0 公開實錄素材，經 48kHz Mono Opus 編碼與 EBU R128 響度標準化（`-18 ~ -26 LUFS`，`Peak <= -1.2 dBFS`）。
- **零國語 TTS／macOS `say` 合成語音**：已徹底移除機器朗讀，改以實錄市場攤商吆喝切片（Freesound CC0 `709283`、`659634`）經低通濾波與紅磚騎樓空間殘響處理，疊合鏟碎冰與魚箱拍擊聲。
- **真人台語唱價直接替換接口**：日後在崁仔頂田野實錄到糶手台語唱價時，直接覆蓋以下同名檔案（48kHz Opus `.ogg`）並執行 `npm run build` 即可無縫替換：
  - `sfx-bid-open.ogg`（開盤叫賣起標）
  - `sfx-bid-rapid.ogg`（快節奏連喊加價）
  - `sfx-bid-fresh.ogg`（遠景現流吆喝）
  - `sfx-bid-towel.ogg`（毛巾蓋手成交定音）
