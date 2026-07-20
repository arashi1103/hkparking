### HKparking 整合了實時車位狀況與地理位置數據，簡化資訊獲取流程，讓駕駛者免受徘徊兜圈搵位之苦，在出發前即可優化行程行程。

### ✨ 核心功能

⚡ 實時車位追蹤：實時同步全港主要停車場的剩餘車位數目。
📱 漸進式網頁應用程式 (PWA)：藉由 Service Worker 快取機制與 Web Manifest 機制，可直接安裝至 iOS 或 Android 主畫面，帶來原生 App 般的操作體驗。
📴 離線運作能力：快取機制確保應用程式外殼（App Shell）能即時載入，即便經過隧道或地下結構等低訊號區域亦不受影響。若即時獲取失敗，系統將讀取 localStorage 的歷史紀錄，並清晰標記為過期數據（Stale）。
🔋 效能最佳化：採用純粹、輕量化的架構，將數據消耗降至最低，並最大化行動間的載入速度。
🔎 目的地搜尋：整合香港地理數據地址檢索服務，支援自由文本搜尋，讓您在出發前輕鬆預覽目的地周邊。
📋 列表檢視與收藏：提供按距離/價格排序的鄰近停車場列表，並設有「已儲存」分頁以紀錄常用車場（儲存於本地瀏覽器）。
🔌 電動車 (EV) 篩選：一鍵切換，僅顯示設有電動車充電站的停車場。
🧭 多平台導航跳轉：彈出視窗支援直接調用 Google 地圖、Apple 地圖、Waze 或 高德地圖（視乎車主手機已安裝的應用程式）。
🅿️ 私營停車場計費計算：針對政府數據未涵蓋的私營停車場（主要為私人物業與商場），系統內建計費邏輯，能自動根據平日/週末/公眾假期費率計算出當前的時租收費（currentRate()）。

### 🛠️ 技術棧
本專案不使用任何沉重的框架，以確保極致的讀取速度與極低的資源佔用：
前端介面：語義化 HTML5、CSS3（響應式與觸控最佳化佈局）
應用核心：原生 JavaScript / Service Workers (sw.js)
PWA 特性：網頁應用程式清單 (manifest.json)，用於跨平台安裝及生命週期管理。

### 📂 專案結構
Plaintext
hkparking/
├── index.html               # 主要應用程式介面與核心邏輯
├── manifest.json            # PWA 設定檔 (顯示模式、顏色、應用捷徑)
├── sw.js                    # 處理快取策略與離線載入的 Service Worker
├── icon-192.png             # 行動裝置主畫面 / 啟動畫面圖示 (192x192)
├── icon-512.png             # 高解析度圖示 / Play 商店標準 (512x512)
├── data/
│   ├── private-carparks.json   # 經篩選的私營停車場數據
│   ├── parkingl-carparks.json  # 從 Parking L 爬取的批量數據
│   └── holidays.json           # 香港公眾假期列表 (每年需從政府網站更新)
└── scripts/
    ├── csv-to-json.js          # 將試算表 CSV 轉換為 JSON 的輔助腳本
    ├── scrape-parkingl.js      # 爬取 parkingl.com 數據的腳本
    └── scrape-carcarpark.js    # 參考用之 泊車快 (carcarpark.com) 爬蟲腳本

### 🚀 快速開始
事前準備
若要在本地環境運行此專案，您只需要一個本地網頁伺服器（因為 Service Worker 需要安全上下文或 localhost 環境）。

本地開發設定
複製儲存庫：

Bash
git clone [https://github.com/arashi1103/hkparking.git](https://github.com/arashi1103/hkparking.git)
cd hkparking
啟動本地伺服器：

使用 Python 3：

Bash
python -m http.server 8080
使用 Node.js (透過 npx)：

Bash
npx serve .
訪問應用程式： 打開瀏覽器並前往 http://localhost:8080。

### 📲 PWA 安裝說明
iOS (Safari)：點擊分享按鈕，向下捲動並選擇加入主畫面。
Android (Chrome)：點擊右上角三點選單或注意螢幕底部的自動跳出橫幅，點擊安裝應用程式。

### 🗺️ 數據來源與私營停車場管理
本專案的核心基於政府公共部門的實時開放數據（包括停車場空位、路邊泊車位佔用情況、地址檢索），均串接自 data.gov.hk (資料一線通) 及 香港地理數據站。

1. 精選私營停車場 (data/private-carparks.json)
由於政府數據未涵蓋大部分私營商場，本檔案允許手動補全數據，並採用與政府 API 相同的費率區段格式。包含 park_Id、中英文名稱與地址 ({zh, en})、經緯度座標，以及 privateCar.hourlyCharges 費率陣列（支援 MON..SUN 平日與 PH 公眾假期區段）。
驗證標籤：手動輸入的資料預設為 verified: false，介面會顯示「來自網絡公開資料 · 請以現場為準」，直到進行實地核實。
本專案於 2026年7月 預載了 7 個主要商場的時租費率（時代廣場、朗豪坊、又一城、IFC 商場、圓方、太古廣場、apm），數據源自官方網頁及 ParkDuck / Parkopedia 等公開目錄。

透過試算表批量匯入：將 Google Sheet 匯出為符合 scripts/csv-to-json.js 定義之欄位的 CSV，然後執行：

Bash
node scripts/csv-to-json.js in.csv data/private-carparks.json
2. 批量爬取費率 (data/parkingl-carparks.json)
為了擴大覆蓋範圍，scripts/scrape-parkingl.js 會從 Parking L 的公開 Supabase 資料表中抓取約 688 個私營停車場的收費資料（已自動剔除與政府重複的項目）。

重新生成爬蟲數據 (需 Node 18+)：

Bash
node scripts/scrape-parkingl.js
備用爬蟲：專案中亦保留了 scripts/scrape-carcarpark.js（泊車快）作為參考，但因資料重複性高且較舊，預設不載入。

### 💡 前端渲染邏輯：當使用者點擊地圖上的停車場時，彈出視窗會顯示當前生效的收費時段。若停車場沒有實時空位數據，地圖標記會呈現「虛線圓環」並直接顯示當前時租價格，以防駕駛者混淆「無實時數據」與「車場已滿」。

### 📝 授權條款
本項目為開源專案。歡迎隨時進行 Fork、修改和分發，共同為優化香港的智慧出行盡一份力。

# 🚗 HKparking — Save your time on the road

`HKparking` is a lightweight, mobile-first Progressive Web App (PWA) designed to help drivers in Hong Kong find parking vacancies instantly. By providing streamlined access to real-time parking availability and location data, it eliminates the frustration of cruising for a spot and optimizes your journey before you even hit the road.

---

## ✨ Key Features

- **⚡ Real-Time Vacancy Tracking:** Instant updates on available parking spaces across major car parks in Hong Kong.
- **📱 Progressive Web App (PWA):** Installable directly onto your iOS or Android home screen with a app-like native feel, thanks to service worker caching and a modern web manifest.
- **📴 Offline Capability:** Cached resources ensure the shell of the app loads instantly, even when transitioning through low-connectivity zones like tunnels or underground structures. If a live fetch fails, the last successfully loaded data is shown from `localStorage`, clearly labelled as stale.
- **🔋 Performance Optimized:** Built using clean, lightweight architecture to minimize data consumption and maximize loading speeds on the move.
- **🔎 Destination search:** Free-text search (HK GeoData Address Lookup Service) to jump straight to an address before you're on the road.
- **📋 List view:** A distance/price-sorted list of nearby car parks, plus a "Saved" tab for favourites (persisted locally).
- **🔌 EV filter:** One-tap toggle to show only lots with an EV charger.
- **🧭 Multi-app directions:** Popups link out to Google Maps, Apple Maps, Waze, or Amap — whichever the driver has installed.
- **🅿️ Private car park pricing:** Lots not covered by the government feed (mainly private buildings) can be added with weekday/weekend/public-holiday tariffs — see below.

---

## 🛠️ Tech Stack

- **Frontend:** Semantic HTML5, CSS3 (Responsive & Touch-optimised Layouts)
- **Application Core:** Native Javascript / Service Workers (`sw.js`)
- **PWA Capabilities:** Web App Manifest (`manifest.json`) for cross-platform app installation and lifecycle management.

---

## 📂 Project Structure

```text
hkparking/
├── index.html        # Main application interface and application logic
├── manifest.json     # PWA configuration (display mode, colors, app shortcuts)
├── sw.js             # Service Worker handling caching strategies & offline delivery
├── icon-192.png      # App icon for mobile home screens / splash screens (192x192)
└── icon-512.png      # High-resolution app icon / Play Store standard (512x512)
```

---

## 🚀 Getting Started

### Prerequisites
To run this project locally, all you need is a local development server. 

### Local Development Setup

1. **Clone or Extract the Repository:**
   ```bash
   git clone https://github.com/yourusername/hkparking.git
   cd hkparking
   ```

2. **Launch a Local Server:**
   Because Service Workers require a secure context or a localized server environment (`localhost`), launch the app using a local HTTP server:

   *Using Python 3:*
   ```bash
   python -m http.server 8080
   ```
   
   *Using Node.js (via npx):*
   ```bash
   npx serve .
   ```

3. **Access the App:**
   Open your browser and navigate to `http://localhost:8080`.

---

## 📲 Installation (PWA)

- **On iOS (Safari):** Tap the **Share** button, scroll down, and select **Add to Home Screen**.
- **On Android (Chrome):** Tap the **three-dot menu** icon or look for the automated banner at the bottom, then select **Install App**.

---

## 🗺️ Data Source & Open Data Roadmap
The app is built around the integration of real-time public sector data (car park vacancy, parking meter occupancy, address lookup — all from **data.gov.hk** / **DATA.GOV.HK** / HK GeoData). Attribution is shown in the map's attribution control.

### Private car park data
Government feeds don't cover most private car parks (mall/building operators). `data/private-carparks.json` lets you add those lots manually, using the same pricing-band shape the government API already uses — the app's existing `currentRate()` logic just works with them:

- Each lot needs `park_Id`, `name`/`displayAddress` (`{zh, en}`), `latitude`/`longitude`, and a `privateCar.hourlyCharges` array of `{ weekdays, periodStart, periodEnd, price }` bands.
- `weekdays` accepts `MON`..`SUN` plus `PH` (Hong Kong general holiday — see `data/holidays.json`, which needs a yearly refresh from [gov.hk](https://www.gov.hk/en/about/abouthk/holiday/)). A lot without a `PH` band simply falls back to its `SAT`/`SUN` band on public holidays.
- Set `verified: false` (and a `source` note) until the tariff has been checked against an on-site sign or the operator's own listing — the app shows a "From public listings · confirm on-site" note on unverified lots so drivers know to double-check before relying on it.
- The repo currently ships **7 real major mall car parks** (Times Square, Langham Place, Festival Walk, IFC Mall, Elements, Pacific Place, apm) with weekday / weekend / public-holiday hourly rates sourced from the operators' parking pages and public parking directories (ParkDuck / Parkopedia) in July 2026. They are all `verified: false` because the figures came from published listings rather than a direct on-site check — **confirm and set `verified: true` (with a `lastVerified` date) before treating them as authoritative**, and add more lots the same way.
- To crowdsource entries from a spreadsheet: export a Google Sheet to CSV with the columns documented at the top of `scripts/csv-to-json.js`, then run `node scripts/csv-to-json.js in.csv data/private-carparks.json`.

### Bulk-scraped rates (`data/parkingl-carparks.json`)
For much wider coverage, `scripts/scrape-parkingl.js` pulls **~688 private-car car parks** from [parkingl.com](https://parkingl.com/) (Parking L) into `data/parkingl-carparks.json`, using the exact same schema as `private-carparks.json`. The app loads it through the same path, so those lots show a current price on the map just like the curated ones.

- Regenerate with `node scripts/scrape-parkingl.js` (needs Node 18+ for global `fetch`; it reads Parking L's public Supabase `parking_locations` table with the read-only anon key its own web client ships).
- Each lot carries name + address in **both Chinese and English**, coordinates, a height limit, and an **EV-charger** flag (feeds the app's EV filter). Only a single headline hourly rate is exposed, so one all-week band is emitted; the freeform tiered `note` isn't parsed. `$0` ("no hourly rate") rows are dropped.
- Lots already covered by the government vacancy feed (they carry a `vacancy_park_id`) are **skipped**, so the scraped set doesn't duplicate the live gov markers.
- Every scraped lot is `verified: false` and carries its source `updated_at` in its `source` field — these are **community/operator figures; confirm on-site before relying on them**. The curated 7 lots in `private-carparks.json` are kept separate and untouched.

> An alternative scraper, `scripts/scrape-carcarpark.js`, pulls a similar set from [carcarpark.com](https://carcarpark.com/) (泊車快) — including weekday/weekend and time-of-day rate bands. It's kept for reference but isn't loaded by the app (its data heavily overlapped Parking L's and was older). Run it with `node scripts/scrape-carcarpark.js` if you want that source instead.

When a car park is tapped, the popup shows the **current hourly rate** as a headline plus the **full weekday / weekend / public-holiday rate table**, with the band in effect right now highlighted. This applies to both government-fed car parks (which carry pricing in the API) and the private lots above. Lots with no live vacancy feed render as a dashed ring showing the current rate instead of a vacancy count, so "no data" and "definitely full" aren't visually confused.

---

## 📝 License
This project is open-source. Feel free to fork, modify, and distribute as needed to improve smart mobility in Hong Kong.
