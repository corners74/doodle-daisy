// Fetches a fresh, varied batch of flower photos from the Pexels API
// and saves them to app/flowers.json. Run by the weekly GitHub Action.
// The API key comes from the PEXELS_API_KEY secret — it is never stored in code.

import { writeFile } from "node:fs/promises";

const KEY = process.env.PEXELS_API_KEY;
if (!KEY) {
  console.error("No PEXELS_API_KEY found. Add it in GitHub: Settings → Secrets and variables → Actions.");
  process.exit(1);
}

const TARGET = 400;     // how many photos to keep
const PER_PAGE = 40;    // photos asked for per search

// A wide mix: gardens, wild, vases, close-ups, bunches, and many flower kinds.
const QUERIES = [
  "flowers", "garden flowers", "flower garden", "wildflowers", "wildflower meadow",
  "flowers in vase", "vase of flowers", "flower still life", "flower close up", "flower macro",
  "flower petals", "bouquet", "bunch of flowers", "flower arrangement",
  "rose", "tulip", "daisy", "peony", "sunflower", "lily", "orchid", "poppy",
  "lavender", "dahlia", "cherry blossom", "hydrangea", "magnolia", "ranunculus",
  "cosmos flower", "iris flower", "camellia", "anemone flower", "carnation",
  "chrysanthemum", "marigold", "lotus flower", "hibiscus", "daffodil", "zinnia",
  "sweet pea flower", "forget me not", "foxglove", "pansy", "gerbera", "freesia",
];

// Skip photos that are mostly about people rather than the flower.
const PEOPLE = /\b(woman|women|man|men|girl|girls|boy|boys|person|people|child|children|kid|kids|bride|groom|wedding|couple|lady|model|selfie|face)\b/i;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

async function search(query, page) {
  const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=${PER_PAGE}&page=${page}`;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(url, { headers: { Authorization: KEY } });
    if (res.ok) return (await res.json()).photos || [];
    if (res.status === 401 || res.status === 403) {
      throw new Error("Pexels refused the API key. Check the PEXELS_API_KEY secret is pasted correctly.");
    }
    console.warn(`"${query}" page ${page}: HTTP ${res.status}, attempt ${attempt}`);
    await sleep(2000 * attempt);
  }
  return [];
}

const groups = [];
for (const q of QUERIES) {
  const page = 1 + Math.floor(Math.random() * 3); // pages 1–3 for variety
  try {
    const photos = await search(q, page);
    const usable = photos
      .filter((p) => p?.src?.large2x && p.width && p.height)
      .filter((p) => !PEOPLE.test(p.alt || ""))
      .map((p) => ({
        id: p.id,
        w: p.width,
        h: p.height,
        src: p.src.large2x,
        alt: p.alt || "",
        color: p.avg_color || "#F8C8D4",
        photographer: p.photographer || "Unknown",
        photographer_url: p.photographer_url || "https://www.pexels.com",
        url: p.url || "https://www.pexels.com",
      }));
    groups.push(shuffle(usable));
    console.log(`"${q}" page ${page}: ${usable.length} usable`);
  } catch (err) {
    console.error(err.message);
    if (/API key/.test(err.message)) process.exit(1);
  }
  await sleep(300); // be gentle with the API
}

// Take photos from each search in turn, so no single kind dominates.
const seen = new Set();
const picked = [];
let added = true;
while (picked.length < TARGET && added) {
  added = false;
  for (const g of groups) {
    while (g.length) {
      const p = g.shift();
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      picked.push(p);
      added = true;
      break;
    }
    if (picked.length >= TARGET) break;
  }
}

if (picked.length < 50) {
  console.error(`Only found ${picked.length} photos, so the old list was kept.`);
  process.exit(1);
}

const out = {
  updated: new Date().toISOString(),
  count: picked.length,
  photos: shuffle(picked),
};
await writeFile(new URL("../app/flowers.json", import.meta.url), JSON.stringify(out, null, 1) + "\n");
console.log(`Saved ${picked.length} flowers.`);
