// Fetches a fresh, varied batch of flower photos from the Unsplash API
// and saves them to app/flowers.json. Run by the weekly GitHub Action.
// The key comes from the UNSPLASH_ACCESS_KEY secret — it is never stored in code.

import { writeFile } from "node:fs/promises";

const KEY = process.env.UNSPLASH_ACCESS_KEY;
if (!KEY) {
  console.error("No UNSPLASH_ACCESS_KEY found. Add it in GitHub: Settings → Secrets and variables → Actions.");
  process.exit(1);
}

const TARGET = 400;   // how many photos to keep
const PER_PAGE = 30;  // the most Unsplash gives per search
// Unsplash's free ("demo") key allows 50 requests an hour, so keep searches under that.
const UTM = "utm_source=doodle_daisy&utm_medium=referral";

// A wide mix: gardens, wild, vases, close-ups, bunches, and many flower kinds.
const QUERIES = [
  "flowers", "garden flowers", "wildflowers", "wildflower meadow",
  "flowers in vase", "flower still life", "flower close up", "flower macro",
  "bouquet", "bunch of flowers",
  "rose", "tulip", "daisy", "peony", "sunflower", "lily", "orchid", "poppy",
  "lavender", "dahlia", "cherry blossom", "hydrangea", "magnolia", "ranunculus",
  "cosmos flower", "iris flower", "camellia", "anemone flower", "chrysanthemum",
  "lotus flower", "hibiscus", "daffodil", "zinnia", "foxglove", "pansy",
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
const withUtm = (url) => url + (url.includes("?") ? "&" : "?") + UTM;

let outOfRequests = false;

async function search(query, page) {
  const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}` +
    `&per_page=${PER_PAGE}&page=${page}&content_filter=high`;
  const res = await fetch(url, {
    headers: { Authorization: `Client-ID ${KEY}`, "Accept-Version": "v1" },
  });
  if (res.ok) return (await res.json()).results || [];
  if (res.status === 401) {
    throw new Error("Unsplash refused the key. Check the UNSPLASH_ACCESS_KEY secret holds the Access Key (not the Secret key).");
  }
  if (res.status === 403 || res.status === 429) {
    outOfRequests = true; // hourly limit reached — keep what we have
    return [];
  }
  console.warn(`"${query}" page ${page}: HTTP ${res.status}`);
  return [];
}

const groups = [];
for (const q of QUERIES) {
  if (outOfRequests) break;
  const page = 1 + Math.floor(Math.random() * 3); // pages 1–3 for variety
  try {
    const photos = await search(q, page);
    const usable = photos
      .filter((p) => p?.urls?.raw && p.width && p.height && p.user)
      .filter((p) => !p.premium && !p.plus && !p.sponsorship)
      .filter((p) => !PEOPLE.test(`${p.alt_description || ""} ${p.description || ""}`))
      .map((p) => ({
        id: p.id,
        w: p.width,
        h: p.height,
        // Unsplash resizes on the fly: 1200px wide is sharp on an iPhone screen
        src: `${p.urls.raw}&w=1200&fit=max&q=80&auto=format`,
        alt: p.alt_description || "",
        color: p.color || "#F8C8D4",
        photographer: p.user.name || p.user.username || "Unknown",
        photographer_url: withUtm(p.user.links?.html || `https://unsplash.com/@${p.user.username}`),
        url: withUtm(p.links?.html || "https://unsplash.com"),
      }));
    groups.push(shuffle(usable));
    console.log(`"${q}" page ${page}: ${usable.length} usable`);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
  await sleep(300); // be gentle with the API
}
if (outOfRequests) console.warn("Reached Unsplash's hourly limit; using the photos found so far.");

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
