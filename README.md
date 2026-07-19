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
