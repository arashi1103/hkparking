#!/usr/bin/env node
// Converts a crowdsourced CSV (e.g. exported from a Google Sheet) into
// data/private-carparks.json. Zero dependencies — run with `node scripts/csv-to-json.js <in.csv> <out.json>`.
//
// Expected CSV columns (header row required):
// park_Id,name_zh,name_en,address_zh,address_en,latitude,longitude,verified,source,lastVerified,
// facilities,height,
// wd_start,wd_end,wd_price,   (weekday band, weekdays = MON-FRI)
// we_start,we_end,we_price,   (weekend band, weekdays = SAT,SUN)
// ph_start,ph_end,ph_price    (public holiday band, weekdays = PH; leave blank to omit)
//
// Rows are one lot each. This covers the common single weekday-band / weekend-band /
// PH-band case; for lots with multiple time-of-day bands, edit the JSON directly.

const fs = require('fs');

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  const header = lines[0].split(',').map(h => h.trim());
  return lines.slice(1).filter(Boolean).map(line => {
    const cells = line.split(',').map(c => c.trim());
    const row = {};
    header.forEach((h, i) => { row[h] = cells[i] ?? ''; });
    return row;
  });
}

function toCarpark(row) {
  const hourlyCharges = [];
  if (row.wd_price) {
    hourlyCharges.push({ weekdays: ['MON','TUE','WED','THU','FRI'], periodStart: row.wd_start || '00:00', periodEnd: row.wd_end || '00:00', price: Number(row.wd_price) });
  }
  if (row.we_price) {
    hourlyCharges.push({ weekdays: ['SAT','SUN'], periodStart: row.we_start || '00:00', periodEnd: row.we_end || '00:00', price: Number(row.we_price) });
  }
  if (row.ph_price) {
    hourlyCharges.push({ weekdays: ['PH'], periodStart: row.ph_start || '00:00', periodEnd: row.ph_end || '00:00', price: Number(row.ph_price) });
  }
  return {
    park_Id: row.park_Id,
    name: { zh: row.name_zh, en: row.name_en },
    displayAddress: { zh: row.address_zh, en: row.address_en },
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    isPrivate: true,
    verified: row.verified === 'true' || row.verified === '1' || row.verified === 'TRUE',
    source: row.source || '',
    lastVerified: row.lastVerified || null,
    facilities: row.facilities ? row.facilities.split('|').map(s => s.trim()).filter(Boolean) : [],
    heightLimits: row.height ? [{ height: Number(row.height) }] : [],
    privateCar: { hourlyCharges },
  };
}

const [,, inPath, outPath] = process.argv;
if (!inPath || !outPath) {
  console.error('Usage: node scripts/csv-to-json.js <in.csv> <out.json>');
  process.exit(1);
}

const rows = parseCsv(fs.readFileSync(inPath, 'utf8'));
const lots = rows.map(toCarpark);
fs.writeFileSync(outPath, JSON.stringify(lots, null, 2) + '\n');
console.log(`Wrote ${lots.length} lot(s) to ${outPath}`);
