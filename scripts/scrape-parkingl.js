#!/usr/bin/env node
// Scrapes private-car parking rates from parkingl.com (Parking L) into
// data/parkingl-carparks.json, in the same pricing-band shape the app's
// currentRate() already understands (see data/private-carparks.json / README).
// Zero dependencies — needs Node 18+ (global fetch). Run:
//
//   node scripts/scrape-parkingl.js [data/parkingl-carparks.json]
//
// Parking L serves its catalogue from a public Supabase REST endpoint; we read
// the `parking_locations` table with its published anon key (the same key its
// own web client ships). Each row carries a headline hourly_rate plus name
// (zh/en), address (zh/en), coordinates, height limit and an EV-charging flag,
// so the entries are richer than the carcarpark.com set.
//
// Rows already covered by the government vacancy feed (they carry a
// vacancy_park_id) are skipped, so these don't duplicate live gov markers.
// Rates are operator/community sourced — every lot is verified:false with its
// updated_at in `source`; confirm on-site before relying on it.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SUPABASE = 'https://jvsrdovexafqglcxoqpu.supabase.co/rest/v1/parking_locations';
// Public anon key shipped in parkingl.com's own client bundle (read-only).
const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp2c3Jkb3ZleGFmcWdsY3hvcXB1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA1MDU5NTAsImV4cCI6MjA4NjA4MTk1MH0.6crs2dNaKPheTmagtONF9dGz4brhVVcVxX3SfNM-fV0';
const OUT = process.argv[2] || path.join(__dirname, '..', 'data', 'parkingl-carparks.json');

const ALL_PH = ['MON','TUE','WED','THU','FRI','SAT','SUN','PH'];

// Pull the first dollar amount out of a rate string like "$20/小時".
function hourlyPrice(rate) {
  if (!rate) return null;
  const m = String(rate).match(/\$?\s*(\d+(?:\.\d+)?)/);
  if (!m) return null;
  const n = Number(m[1]);
  return n > 0 ? n : null;   // $0 = "no hourly rate", not a real free rate
}

// "2.05米" / "2.0m" → 2.05 (metres), or null.
function heightMetres(h) {
  if (!h) return null;
  const m = String(h).match(/(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : null;
}

function toLot(r) {
  const price = hourlyPrice(r.hourly_rate);
  if (price == null) return null;
  if (r.latitude == null || r.longitude == null) return null;
  if (r.vacancy_park_id) return null;   // already on the map via the gov feed

  const nameZh = (r.name || r.id || '').trim();
  const nameEn = (r.name_en || nameZh).trim();
  const addrZh = (r.address || [r.region, r.district].filter(Boolean).join(' · ') || '').trim();
  const addrEn = (r.address_en || addrZh).trim();
  const height = heightMetres(r.height_limit);

  return {
    park_Id: 'pl-' + crypto.createHash('sha1').update(String(r.id)).digest('hex').slice(0, 12),
    name: { zh: nameZh, en: nameEn },
    displayAddress: { zh: addrZh, en: addrEn },
    latitude: Number(r.latitude),
    longitude: Number(r.longitude),
    isPrivate: true,
    verified: false,
    source: `parkingl.com${r.updated_at ? ` (更新 ${r.updated_at})` : ''}`,
    lastVerified: null,
    facilities: r.ev_charging ? ['evCharger'] : [],
    heightLimits: height ? [{ height }] : [],
    privateCar: {
      // parkingl exposes a single headline hourly rate; emit one all-week band.
      // The freeform tiered `note` isn't machine-parseable into bands reliably.
      hourlyCharges: [{ weekdays: ALL_PH, periodStart: '00:00', periodEnd: '00:00', price }],
    },
  };
}

async function main() {
  const fields = 'id,name,name_en,region,district,address,address_en,hourly_rate,note,ev_charging,height_limit,latitude,longitude,vacancy_park_id,updated_at';
  const url = `${SUPABASE}?select=${fields}&limit=5000`;
  const res = await fetch(url, { headers: { apikey: ANON, Authorization: `Bearer ${ANON}` } });
  if (!res.ok) { console.error(`Supabase HTTP ${res.status}`); process.exit(1); }
  const rows = await res.json();

  const seen = new Set();
  const lots = [];
  let skippedGov = 0, skippedNoRate = 0;
  for (const r of rows) {
    if (r.vacancy_park_id && hourlyPrice(r.hourly_rate) != null) skippedGov++;
    const lot = toLot(r);
    if (!lot) { if (!r.vacancy_park_id) skippedNoRate++; continue; }
    if (seen.has(lot.park_Id)) continue;
    seen.add(lot.park_Id);
    lots.push(lot);
  }
  lots.sort((a, b) => a.park_Id.localeCompare(b.park_Id));

  const header = {
    _comment: `Private-car hourly rates scraped from parkingl.com (Parking L) by scripts/scrape-parkingl.js on ${new Date().toISOString().slice(0,10)}. Community/operator-sourced rates — all verified:false with their updated_at in 'source'; confirm on-site before relying on them. Same schema as data/private-carparks.json; loaded by the app the same way. Lots already in the government vacancy feed (vacancy_park_id) are skipped so they don't duplicate live gov markers.`,
  };
  fs.writeFileSync(OUT, JSON.stringify([header, ...lots], null, 2) + '\n');
  console.log(`Wrote ${lots.length} lot(s) to ${OUT} (from ${rows.length} rows; skipped ${skippedGov} already in gov feed, ${skippedNoRate} without a usable rate/coord)`);
}

main();
