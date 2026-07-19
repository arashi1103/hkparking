#!/usr/bin/env node
// Scrapes hourly private-car parking rates from carcarpark.com (泊車快) into
// data/scraped-carparks.json, using the same pricing-band shape the app's
// currentRate() already understands (see data/private-carparks.json / README).
// Zero dependencies — needs Node 18+ (global fetch). Run:
//
//   node scripts/scrape-carcarpark.js [data/scraped-carparks.json]
//
// Each district listing page carries two useful things:
//   1. per-car-park cards  — detail id, name, and a 私家車 (private car) rate line
//   2. a Google-Maps marker array — { lat, lng, description:'<detail id>', hr }
// We join them on the detail id to get name + coordinates + hourly price.
//
// Only 私家車 (private car) hourly (時租) rates are emitted; parking meters
// (咪錶) are not part of this source. Rates on carcarpark.com are
// user-contributed and carry an 更新日期 (last-updated) that is often years
// old, so every lot is written verified:false with its source updateDate —
// confirm on-site before relying on it.

const fs = require('fs');
const path = require('path');

const BASE = 'https://carcarpark.com';
const OUT = process.argv[2] || path.join(__dirname, '..', 'data', 'scraped-carparks.json');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';

// districtId → { region, name } (region = HK Island / Kowloon / New Territories)
const DISTRICTS = {
  101:['香港島','西環'],102:['香港島','上環'],103:['香港島','中環'],104:['香港島','蘇豪'],
  105:['香港島','蘭桂坊'],106:['香港島','半山'],107:['香港島','山頂'],108:['香港島','金鐘'],
  109:['香港島','灣仔'],110:['香港島','跑馬地'],111:['香港島','銅鑼灣'],112:['香港島','大坑'],
  113:['香港島','天后'],114:['香港島','北角'],115:['香港島','鰂魚涌'],116:['香港島','太古'],
  117:['香港島','西灣河'],118:['香港島','筲箕灣'],119:['香港島','杏花邨'],120:['香港島','柴灣'],
  121:['香港島','薄扶林'],122:['香港島','數碼港'],123:['香港島','香港仔'],124:['香港島','鴨脷洲'],
  125:['香港島','深水灣'],126:['香港島','黃竹坑'],127:['香港島','淺水灣'],128:['香港島','石澳'],
  129:['香港島','赤柱'],
  201:['九龍','美孚'],202:['九龍','荔枝角'],203:['九龍','長沙灣'],204:['九龍','深水埗'],
  205:['九龍','太子'],206:['九龍','旺角'],207:['九龍','大角咀'],208:['九龍','油麻地'],
  209:['九龍','佐敦'],210:['九龍','尖沙咀'],211:['九龍','諾士佛臺'],212:['九龍','紅磡'],
  213:['九龍','何文田'],214:['九龍','土瓜灣'],215:['九龍','石硤尾'],216:['九龍','九龍塘'],
  217:['九龍','九龍城'],218:['九龍','樂富'],219:['九龍','黃大仙'],220:['九龍','新蒲崗'],
  221:['九龍','鑽石山'],222:['九龍','慈雲山'],223:['九龍','彩虹'],224:['九龍','九龍灣'],
  225:['九龍','牛頭角'],226:['九龍','觀塘'],227:['九龍','藍田'],228:['九龍','油塘'],
  229:['九龍','鯉魚門'],
  301:['新界','大圍'],302:['新界','沙田'],303:['新界','火炭'],304:['新界','馬鞍山'],
  305:['新界','大埔'],306:['新界','太和'],307:['新界','粉嶺'],308:['新界','上水'],
  309:['新界','葵芳'],310:['新界','葵涌'],311:['新界','荃灣'],312:['新界','青衣'],
  313:['新界','馬灣'],314:['新界','深井'],315:['新界','屯門'],316:['新界','元朗'],
  317:['新界','天水圍'],318:['新界','流浮山'],319:['新界','西貢'],320:['新界','將軍澳'],
};

const ALL = ['MON','TUE','WED','THU','FRI','SAT','SUN'];
const decode = s => s.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>')
                      .replace(/&quot;/g,'"').replace(/&#0?39;|&apos;/g,"'").replace(/&nbsp;/g,' ');

// Turn a carcarpark 時租 (hourly) line into hourlyCharges bands the app can read.
// Handles the three shapes seen in the data:
//   時租:$20                                   → flat, all week
//   時租:$16[星期一至五,公眾假期除外] / 其他:$18  → weekday split (primary + 其他)
//   時租:$21[06:00-19:00] / 其他:$15            → time-of-day split
// Specific bands are listed before the fallback so currentRate()'s first-match
// wins during the qualified window and falls back to 其他 outside it.
function parseHourly(line) {
  const seg = line.match(/時租[:：]\s*\$?(\d+)([^/\n]*)?(?:\/\s*其他[:：]\s*\$?(\d+))?/);
  if (!seg) return null;
  const primary = Number(seg[1]);
  const qualifier = (seg[2] || '').trim();
  let other = seg[3] != null ? Number(seg[3]) : null;
  if (!(Number.isFinite(other) && other > 0)) other = null;   // ignore $0 / bad 其他
  // 時租:$0 is the site's placeholder for "No parking / No time rental", not a
  // real free rate — treat the lot as having no usable hourly price.
  if (!Number.isFinite(primary) || primary <= 0) return null;

  const bands = [];
  const weekdaySet = parseWeekdays(qualifier);
  const timeRange = qualifier.match(/(\d{1,2})[:：]?(\d{2})?\s*[-–]\s*(\d{1,2})[:：]?(\d{2})?/);

  if (weekdaySet) {
    // primary applies on the named weekdays; 其他 covers the rest incl. PH.
    bands.push({ weekdays: weekdaySet, periodStart:'00:00', periodEnd:'00:00', price: primary });
    if (other != null) {
      const rest = ALL.filter(d => !weekdaySet.includes(d)).concat('PH');
      if (rest.length) bands.push({ weekdays: rest, periodStart:'00:00', periodEnd:'00:00', price: other });
    } else if (!weekdaySet.includes('PH')) {
      // no explicit 其他 rate — reuse primary so a price still shows the rest
      // of the week; harmless when the split is unknown.
      const rest = ALL.filter(d => !weekdaySet.includes(d)).concat('PH');
      bands.push({ weekdays: rest, periodStart:'00:00', periodEnd:'00:00', price: primary });
    }
  } else if (timeRange && other != null) {
    // time-of-day split: primary inside the window, 其他 as an all-day fallback.
    const pad = (h,m) => `${String(h).padStart(2,'0')}:${String(m||'00').padStart(2,'0')}`;
    const start = pad(timeRange[1], timeRange[2]);
    const end   = pad(timeRange[3], timeRange[4]);
    bands.push({ weekdays: ALL.concat('PH'), periodStart:start, periodEnd:end, price: primary });
    bands.push({ weekdays: ALL.concat('PH'), periodStart:'00:00', periodEnd:'00:00', price: other });
  } else {
    // flat rate for the whole week (ignores any time-window note we can't model).
    bands.push({ weekdays: ALL.concat('PH'), periodStart:'00:00', periodEnd:'00:00', price: primary });
  }
  return bands;
}

// Map a Chinese weekday qualifier to a MON..SUN set, or null if it isn't one.
function parseWeekdays(q) {
  if (!q) return null;
  if (/平日|星期一至五|週一至五|周一至五/.test(q)) return ['MON','TUE','WED','THU','FRI'];
  if (/星期一至六|週一至六|周一至六/.test(q)) return ['MON','TUE','WED','THU','FRI','SAT'];
  if (/星期一至四|週一至四|周一至四/.test(q)) return ['MON','TUE','WED','THU'];
  return null;
}

function parseDistrict(id, htmlText) {
  const [region, district] = DISTRICTS[id];
  // marker array: { lat: .., lng: .., description: '<detail id>', hr: '..' }
  const coords = {};
  const mre = /\{lat:\s*([-0-9.]+)\s*,\s*lng:\s*([-0-9.]+)\s*,\s*description:\s*'([^']*)'\s*,\s*hr:\s*'([^']*)'\s*\}/g;
  let mm;
  while ((mm = mre.exec(htmlText))) {
    coords[mm[3]] = { lat: Number(mm[1]), lng: Number(mm[2]) };
  }
  // per-car-park cards
  const out = [];
  const cre = /href="\/carparkdetail\/(\d+)\/[^"]*">([^<]*)<\/a>[\s\S]*?<div class="explore-person">[\s\S]*?<p>([\s\S]*?)<\/p>/g;
  let cm;
  while ((cm = cre.exec(htmlText))) {
    const detailId = cm[1];
    const name = decode(cm[2]).replace(/\s+/g, ' ').trim();
    const body = decode(cm[3].replace(/<[^>]+>/g, '\n'));
    if (!/時租/.test(body)) continue;           // no hourly private-car rate → skip
    const bands = parseHourly(body);
    if (!bands || !bands.length) continue;
    const coord = coords[detailId];
    if (!coord || !Number.isFinite(coord.lat) || !Number.isFinite(coord.lng)) continue; // need a map position
    const updated = (body.match(/更新日期[:：]\s*([0-9-]+)/) || [])[1] || null;
    out.push({
      park_Id: `cc-${detailId}`,
      name: { zh: name, en: name },
      displayAddress: { zh: `${region} · ${district}`, en: `${region} · ${district}` },
      latitude: coord.lat,
      longitude: coord.lng,
      isPrivate: true,
      verified: false,
      source: `carcarpark.com/carparkdetail/${detailId} (更新 ${updated || '?'})`,
      lastVerified: null,
      facilities: [],
      heightLimits: [],
      privateCar: { hourlyCharges: bands },
    });
  }
  return out;
}

async function main() {
  const seen = new Set();
  const lots = [];
  let ok = 0, fail = 0;
  for (const id of Object.keys(DISTRICTS)) {
    const url = `${BASE}/carparklist/${id}/x`;
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA } });
      if (!res.ok) { fail++; console.warn(`  ${id} HTTP ${res.status}`); continue; }
      const html = await res.text();
      for (const lot of parseDistrict(Number(id), html)) {
        if (seen.has(lot.park_Id)) continue;   // a lot can appear in >1 district map
        seen.add(lot.park_Id);
        lots.push(lot);
      }
      ok++;
    } catch (e) { fail++; console.warn(`  ${id} ${e.message}`); }
  }
  lots.sort((a, b) => a.park_Id.localeCompare(b.park_Id, undefined, { numeric: true }));
  const header = {
    _comment: `Private-car hourly rates scraped from carcarpark.com (泊車快) by scripts/scrape-carcarpark.js on ${new Date().toISOString().slice(0,10)}. User-contributed rates whose on-site 更新日期 is often years old — all verified:false, confirm on-site before relying on them. Same schema as data/private-carparks.json; loaded by the app the same way. Excludes parking meters (咪錶). Coordinates from the site's own Google-Maps markers.`,
  };
  fs.writeFileSync(OUT, JSON.stringify([header, ...lots], null, 2) + '\n');
  console.log(`Wrote ${lots.length} lot(s) to ${OUT} (${ok} districts ok, ${fail} failed)`);
}

main();
