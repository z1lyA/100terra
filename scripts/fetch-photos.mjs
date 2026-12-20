import fs from 'node:fs/promises';
import path from 'node:path';

const OUT_DIR = path.resolve('public/photos');
await fs.mkdir(OUT_DIR, { recursive: true });

const TARGETS = [
  ['ur-richat', 'Richat Structure'],
  ['ur-uyuni', 'Salar de Uyuni'],
  ['ur-everest', 'Mount Everest'],
  ['ssr-grand-canyon', 'Grand Canyon'],
  ['ssr-danxia', 'Zhangye National Geopark'],
  ['ssr-great-blue-hole', 'Great Blue Hole'],
  ['ssr-okavango', 'Okavango Delta'],
  ['sr-nazca', 'Nazca Lines'],
  ['sr-giza', 'Giza pyramid complex'],
  ['sr-palmjumeirah', 'Palm Jumeirah'],
  ['sr-lenkois', 'Lençóis Maranhenses National Park'],
  ['sr-namib-dead', 'Deadvlei'],
  ['r-fuji', 'Mount Fuji'],
  ['r-vesuvius', 'Mount Vesuvius'],
  ['r-iguazu', 'Iguazu Falls'],
  ['r-yellowstone-prismatic', 'Grand Prismatic Spring'],
  ['r-uluru', 'Uluru'],
  ['r-guilin', 'Li River'],
  ['n-barringer', 'Meteor Crater'],
  ['n-suez', 'Suez Canal'],
  ['n-panama', 'Panama Canal'],
  ['n-west-lake', 'West Lake'],
  ['n-santorini', 'Santorini'],
  ['n-dead-sea', 'Dead Sea'],
];

const UA = '100Terra-Project/0.1 (local educational GIS project; contact: local)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Check which files are still missing
const missing = [];
for (const [id, title] of TARGETS) {
  const outPath = path.join(OUT_DIR, `${id}.jpg`);
  const st = await fs.stat(outPath).catch(() => null);
  if (!st || st.size <= 4000) {
    missing.push([id, title]);
  }
}

console.log(`Already cached: ${TARGETS.length - missing.length}, missing: ${missing.length}`);

if (missing.length === 0) {
  console.log('All photos downloaded!');
  process.exit(0);
}

// Single batched API call for all missing titles
const titlesParam = missing.map(([, t]) => t).join('|');
const apiUrl =
  `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(titlesParam)}` +
  `&prop=pageimages&pithumbsize=960&format=json&redirects=1`;

const res = await fetch(apiUrl, { headers: { 'User-Agent': UA } });
if (!res.ok) {
  throw new Error(`Batched API HTTP ${res.status}`);
}
const data = await res.json();
const normalizedMap = new Map();
for (const n of data?.query?.normalized ?? []) normalizedMap.set(n.from, n.to);
const redirectMap = new Map();
for (const r of data?.query?.redirects ?? []) redirectMap.set(r.from, r.to);

const thumbByTitle = new Map();
for (const page of Object.values(data?.query?.pages ?? {})) {
  if (page?.thumbnail?.source) {
    thumbByTitle.set(page.title, page.thumbnail.source);
  }
}

let okCount = 0;
let failCount = 0;

for (const [id, rawTitle] of missing) {
  const norm = normalizedMap.get(rawTitle) ?? rawTitle;
  const resolved = redirectMap.get(norm) ?? norm;
  const url = thumbByTitle.get(resolved) ?? thumbByTitle.get(norm) ?? thumbByTitle.get(rawTitle);
  if (!url) {
    console.log(`FAIL ${id}: no thumbnail resolved for "${rawTitle}"`);
    failCount++;
    continue;
  }
  await sleep(600);
  const imgRes = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!imgRes.ok) {
    console.log(`FAIL ${id}: IMG HTTP ${imgRes.status}`);
    failCount++;
    continue;
  }
  const buf = Buffer.from(await imgRes.arrayBuffer());
  await fs.writeFile(path.join(OUT_DIR, `${id}.jpg`), buf);
  console.log(`OK   ${id} (${Math.round(buf.length / 1024)} KB)`);
  okCount++;
}

console.log(`\nDone: ${okCount} downloaded, ${failCount} failed.`);
