import fs from 'node:fs/promises';
import path from 'node:path';

const OUT_DIR = path.resolve('public/photos');
await fs.mkdir(OUT_DIR, { recursive: true });

const MANIFEST = JSON.parse(
  await fs.readFile(path.resolve('scripts/extra-photo-manifest.json'), 'utf8')
);

const UA = '100Terra-Project/0.2 (local educational GIS project)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Filter missing only
const missing = [];
for (const item of MANIFEST) {
  const outPath = path.join(OUT_DIR, `${item.id}.jpg`);
  const st = await fs.stat(outPath).catch(() => null);
  if (!st || st.size <= 4000) missing.push(item);
}

console.log(`Already cached: ${MANIFEST.length - missing.length}, missing: ${missing.length}`);

async function resolveBatch(items) {
  const titlesParam = items.map((i) => i.title).join('|');
  const apiUrl =
    `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(titlesParam)}` +
    `&prop=pageimages&pithumbsize=800&format=json&redirects=1`;
  const res = await fetch(apiUrl, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`API HTTP ${res.status}`);
  const data = await res.json();

  const normMap = new Map();
  for (const n of data?.query?.normalized ?? []) normMap.set(n.from, n.to);
  const redirMap = new Map();
  for (const r of data?.query?.redirects ?? []) redirMap.set(r.from, r.to);

  const thumbMap = new Map();
  for (const page of Object.values(data?.query?.pages ?? {})) {
    if (page?.thumbnail?.source) thumbMap.set(page.title, page.thumbnail.source);
  }

  return items.map((it) => {
    const n = normMap.get(it.title) ?? it.title;
    const r = redirMap.get(n) ?? n;
    return {
      ...it,
      url: thumbMap.get(r) ?? thumbMap.get(n) ?? thumbMap.get(it.title) ?? null,
    };
  });
}

let ok = 0;
const failed = [];

for (let i = 0; i < missing.length; i += 25) {
  const chunk = missing.slice(i, i + 25);
  console.log(`Batch ${Math.floor(i / 25) + 1}: resolving ${chunk.length} titles...`);
  const resolved = await resolveBatch(chunk);
  for (const item of resolved) {
    if (!item.url) {
      failed.push({ id: item.id, title: item.title, reason: 'no thumbnail' });
      console.log(`FAIL ${item.id}: no thumbnail (${item.title})`);
      continue;
    }
    try {
      await sleep(380);
      const r = await fetch(item.url, { headers: { 'User-Agent': UA } });
      if (!r.ok) {
        failed.push({ id: item.id, title: item.title, reason: `HTTP ${r.status}` });
        console.log(`FAIL ${item.id}: HTTP ${r.status}`);
        continue;
      }
      const buf = Buffer.from(await r.arrayBuffer());
      await fs.writeFile(path.join(OUT_DIR, `${item.id}.jpg`), buf);
      ok++;
      if (ok % 10 === 0 || ok === missing.length) {
        console.log(`Progress: ${ok} saved...`);
      }
    } catch (err) {
      failed.push({ id: item.id, title: item.title, reason: String(err) });
      console.log(`FAIL ${item.id}: ${String(err)}`);
    }
  }
  if (i + 25 < missing.length) await sleep(1200);
}

console.log(`\nSummary: ${ok} downloaded, ${failed.length} failed.`);
if (failed.length) {
  await fs.writeFile(
    path.resolve('scripts/failed-photos.json'),
    JSON.stringify(failed, null, 2),
    'utf8'
  );
  console.log('Failed items written to scripts/failed-photos.json');
}
