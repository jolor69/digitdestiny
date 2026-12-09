#!/usr/bin/env node
// Builds static, indexable pages for every Life Path number and every weton,
// in English and Indonesian, plus sitemap.xml and robots.txt.
//
//   node scripts/build-seo-pages.mjs            # use scripts/seo-content.json if present
//   node scripts/build-seo-pages.mjs --refresh  # re-fetch readings from the live API
//
// Content comes from the live Worker API, which serves the KV-cached AI readings
// (all cached keys → no new AI calls). Fetched content is saved to
// scripts/seo-content.json so rebuilds are offline and diffs are reviewable.
//
// Output (Digidest-v06/Upload/):
//   life-path/<n>.html          EN  → https://digitdestiny.neulab.xyz/life-path/<n>
//   id/jalur-hidup/<n>.html     ID
//   weton/<slug>.html           EN  (slug = senin-legi, ...)
//   id/weton/<slug>.html        ID
//   sitemap.xml, robots.txt

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const OUT = join(ROOT, 'Digidest-v06', 'Upload');
const CONTENT_FILE = join(ROOT, 'scripts', 'seo-content.json');
const API = 'https://digit-destiny-api.neuralstocks-dev.workers.dev';
const SITE = 'https://digitdestiny.neulab.xyz';
const LANGS = ['en', 'id'];
const READING_TYPES = ['core', 'strengths', 'shadow', 'love_work'];

const ARCHETYPES = {
  en: { 1: 'The Leader', 2: 'The Peacemaker', 3: 'The Creator', 4: 'The Builder', 5: 'The Explorer', 6: 'The Nurturer', 7: 'The Seeker', 8: 'The Achiever', 9: 'The Humanitarian' },
  id: { 1: 'Sang Pemimpin', 2: 'Sang Pendamai', 3: 'Sang Pencipta', 4: 'Sang Pembangun', 5: 'Sang Penjelajah', 6: 'Sang Pengasuh', 7: 'Sang Pencari', 8: 'Sang Pencapai', 9: 'Sang Humanis' },
};
const READING_LABELS = {
  en: { core: 'Core Reading', strengths: 'Strengths', shadow: 'Shadow Side', love_work: 'Love & Work' },
  id: { core: 'Bacaan Inti', strengths: 'Kekuatan', shadow: 'Sisi Gelap', love_work: 'Cinta & Pekerjaan' },
};
const DAY_ID = { Sunday: 'Minggu', Monday: 'Senin', Tuesday: 'Selasa', Wednesday: 'Rabu', Thursday: 'Kamis', Friday: 'Jumat', Saturday: 'Sabtu' };
const DAY_ORDER = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const PASARAN_ORDER = ['Legi', 'Pahing', 'Pon', 'Wage', 'Kliwon'];

const T = {
  en: {
    home: 'Back to Digit Destiny', cta: 'Calculate your own number', ctaWeton: 'Find your weton',
    otherNumbers: 'Other Life Path numbers', otherWeton: 'Other wetons', sameDay: 'Same day', samePasaran: 'Same pasaran',
    lpTitle: (n, a) => `Life Path Number ${n} Meaning — ${a}`,
    lpDesc: (n, a, t) => `Life Path ${n}, ${a}: personality, strengths, shadow side, love and work. ${t}`,
    lpEyebrow: 'Numerology · Life Path',
    wTitle: (w) => `Weton ${w.nameId} (${w.nameEn}) — Neptu ${w.neptu} Meaning`,
    wDesc: (w, t) => `Weton ${w.nameId}: neptu ${w.neptu} (${w.dayId} ${w.dayNeptu} + ${w.pasaran} ${w.pasaranNeptu}). Character reading from Primbon Jawa. ${t}`,
    wEyebrow: 'Primbon Jawa · Weton',
    facts: 'At a glance', day: 'Day', neptu: 'Neptu', total: 'Total neptu',
    lpHowTo: (n) => `Your Life Path number comes from adding every digit of your birth date and reducing it to a single digit (1–9). Life Path ${n} is one of nine archetypes.`,
    wHowTo: 'A weton combines the 7-day week with the 5-day Javanese pasaran cycle, so each weton repeats every 35 days. Its neptu (the sum of the day and pasaran values) is used in Primbon for character, compatibility (jodoh) and choosing good days.',
    guide: 'Read the guide', footerHow: 'How It Works', footerSupport: 'Support Us', note: 'For reflection and entertainment, not prediction.',
  },
  id: {
    home: 'Kembali ke Digit Destiny', cta: 'Hitung angkamu sendiri', ctaWeton: 'Cari wetonmu',
    otherNumbers: 'Angka Jalur Hidup lainnya', otherWeton: 'Weton lainnya', sameDay: 'Hari yang sama', samePasaran: 'Pasaran yang sama',
    lpTitle: (n, a) => `Arti Angka Jalur Hidup ${n} — ${a}`,
    lpDesc: (n, a, t) => `Jalur Hidup ${n}, ${a}: kepribadian, kekuatan, sisi gelap, cinta dan pekerjaan. ${t}`,
    lpEyebrow: 'Numerologi · Jalur Hidup',
    wTitle: (w) => `Weton ${w.nameId} — Arti Neptu ${w.neptu} & Watak`,
    wDesc: (w, t) => `Weton ${w.nameId}: neptu ${w.neptu} (${w.dayId} ${w.dayNeptu} + ${w.pasaran} ${w.pasaranNeptu}). Watak menurut Primbon Jawa. ${t}`,
    wEyebrow: 'Primbon Jawa · Weton',
    facts: 'Ringkasan', day: 'Hari', neptu: 'Neptu', total: 'Total neptu',
    lpHowTo: (n) => `Angka Jalur Hidup dihitung dengan menjumlahkan semua digit tanggal lahir lalu menyederhanakannya menjadi satu digit (1–9). Jalur Hidup ${n} adalah salah satu dari sembilan arketipe.`,
    wHowTo: 'Weton menggabungkan 7 hari dalam seminggu dengan 5 hari pasaran Jawa, sehingga setiap weton berulang tiap 35 hari. Neptu-nya (jumlah nilai hari dan pasaran) dipakai dalam Primbon untuk watak, kecocokan jodoh, dan memilih hari baik.',
    guide: 'Baca panduannya', footerHow: 'Cara Kerja', footerSupport: 'Dukung Kami', note: 'Untuk refleksi dan hiburan, bukan ramalan.',
  },
};

// ── content fetch ──
async function post(path, body) {
  const res = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`${path} → HTTP ${res.status}`);
  return res.json();
}

function addDays(iso, n) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

async function fetchContent() {
  const content = { lifePath: {}, weton: {} };
  const warnings = [];
  for (const lang of LANGS) {
    content.lifePath[lang] = {};
    for (let n = 1; n <= 9; n++) {
      content.lifePath[lang][n] = {};
      for (const type of READING_TYPES) {
        const r = await post('/api/reading', { number: n, type, lang });
        if (r.fallback) warnings.push(`life-path ${lang} ${n} ${type} is fallback text`);
        content.lifePath[lang][n][type] = r.text;
      }
    }
  }
  // 35 consecutive days cover every weton exactly once.
  for (let i = 0; i < 35; i++) {
    const date = addDays('2000-01-01', i);
    for (const lang of LANGS) {
      const r = await post('/api/weton/reading', { birth_date: date, lang });
      const w = r.weton;
      if (r.fallback) warnings.push(`weton ${lang} ${w.weton_name} is fallback text`);
      content.weton[w.weton_name] ??= {
        weekday: w.weekday, pasaran: w.pasaran, weekdayNeptu: w.weekday_neptu, pasaranNeptu: w.pasaran_neptu, neptu: w.neptu, text: {},
      };
      content.weton[w.weton_name].text[lang] = r.text;
    }
  }
  if (Object.keys(content.weton).length !== 35) throw new Error('expected 35 wetons');
  // Weton readings are cached per weton, so a reading that names a wuku (210-day
  // cycle) is wrong for most people with that weton. Worker v3 prompts avoid it;
  // if any still do, skip weton pages until the cache is regenerated.
  const stale = Object.entries(content.weton).filter(([, w]) => Object.values(w.text).some((t) => /wuku/i.test(t)));
  if (stale.length) {
    warnings.push(`${stale.length} weton readings mention wuku — skipping weton pages (regenerate: /api/warm?n=weton)`);
    content.weton = {};
  }
  return { content, warnings };
}

// ── rendering ──
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const snippet = (text, max = 110) => {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : t.slice(0, t.lastIndexOf(' ', max)) + '…';
};
const paragraphs = (text) => text.split(/\n{2,}/).map((p) => `<p>${esc(p.trim())}</p>`).join('\n      ');

function wetonInfo(name, w) {
  const dayId = DAY_ID[w.weekday];
  return {
    ...w, nameEn: name, dayId, dayNeptu: w.weekdayNeptu,
    nameId: `${dayId} ${w.pasaran}`, slug: `${dayId}-${w.pasaran}`.toLowerCase(),
  };
}

const lpPath = (lang, n) => (lang === 'en' ? `/life-path/${n}` : `/id/jalur-hidup/${n}`);
const wPath = (lang, slug) => (lang === 'en' ? `/weton/${slug}` : `/id/weton/${slug}`);

const STYLE = `
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    :root { --earth:#0C0A07; --vellum:#E8D5A3; --vellum-dim:#9A8C70; --vellum-ghost:#4A4030; --bronze:#9C7A3C; --bronze-dim:#5A4520; --temple:#C4A35A;
      --font-display:'Cormorant Garamond',Georgia,serif; --font-body:'IM Fell English',Georgia,serif; --font-mono:'Courier Prime','Courier New',monospace; }
    html { background:var(--earth); color:var(--vellum); font-family:var(--font-body); font-size:16px; line-height:1.65; -webkit-font-smoothing:antialiased; }
    body { min-height:100vh; display:flex; flex-direction:column; align-items:center; }
    .page { width:100%; max-width:760px; padding:48px 24px 80px; }
    .top-row { display:flex; justify-content:space-between; align-items:center; margin-bottom:32px; gap:12px; }
    .back-link, .lang-link { color:var(--bronze); text-decoration:none; font-family:var(--font-mono); font-size:0.85rem; letter-spacing:0.04em; }
    .lang-link { border:1px solid var(--vellum-ghost); padding:4px 10px; border-radius:3px; font-size:0.75rem; }
    .back-link:hover, .lang-link:hover { color:var(--temple); }
    .eyebrow { font-family:var(--font-mono); font-size:0.75rem; letter-spacing:0.15em; text-transform:uppercase; color:var(--bronze); margin-bottom:12px; }
    h1 { font-family:var(--font-display); font-weight:300; font-size:clamp(2rem,5vw,2.8rem); color:var(--vellum); margin-bottom:20px; line-height:1.2; }
    h2 { font-family:var(--font-display); font-weight:400; font-size:1.5rem; color:var(--temple); margin:40px 0 14px; }
    p, li { color:var(--vellum-dim); margin-bottom:12px; max-width:62ch; }
    .lead { font-size:1.05rem; color:var(--vellum); }
    .big { font-family:var(--font-display); font-size:5rem; font-weight:300; color:var(--temple); line-height:1; margin-bottom:8px; }
    .facts { border:1px solid var(--bronze-dim); background:rgba(156,122,60,0.06); padding:18px 20px; border-radius:4px; margin:20px 0; font-family:var(--font-mono); font-size:0.85rem; color:var(--vellum); }
    .facts div { margin-bottom:4px; }
    .cta { display:inline-block; margin:28px 0 8px; padding:12px 22px; border:1px solid var(--temple); color:var(--temple); text-decoration:none; font-family:var(--font-mono); font-size:0.85rem; letter-spacing:0.08em; text-transform:uppercase; border-radius:3px; }
    .cta:hover { background:rgba(196,163,90,0.1); }
    .links { display:flex; flex-wrap:wrap; gap:8px; margin-top:8px; }
    .links a { font-family:var(--font-mono); font-size:0.8rem; color:var(--bronze); text-decoration:none; border:1px solid var(--vellum-ghost); padding:4px 10px; border-radius:3px; }
    .links a:hover { color:var(--temple); border-color:var(--bronze); }
    .note { font-family:var(--font-mono); font-size:0.75rem; color:var(--vellum-dim); margin-top:24px; }
    footer { margin-top:60px; padding-top:24px; border-top:1px solid var(--vellum-ghost); font-family:var(--font-mono); font-size:0.8rem; color:var(--vellum-dim); }
    footer a { color:var(--bronze); }
    p a, li a { color:var(--temple); }
    p a:hover, li a:hover { color:var(--vellum); }`;

function layout({ lang, path, altPath, title, description, eyebrow, body, jsonLd }) {
  const t = T[lang];
  const enPath = lang === 'en' ? path : altPath;
  const idPath = lang === 'id' ? path : altPath;
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(title)} | Digit Destiny</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${SITE}${path}">
  <link rel="alternate" hreflang="en" href="${SITE}${enPath}">
  <link rel="alternate" hreflang="id" href="${SITE}${idPath}">
  <link rel="alternate" hreflang="x-default" href="${SITE}${enPath}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="Digit Destiny">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${SITE}${path}">
  <meta property="og:image" content="${SITE}/og-image.jpg">
  <meta property="og:locale" content="${lang === 'en' ? 'en_US' : 'id_ID'}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" type="image/svg+xml" href="/dd-logo-v1.svg">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@300;400&family=IM+Fell+English&family=Courier+Prime&display=swap" rel="stylesheet">
  <script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>
  <style>${STYLE}
  </style>
</head>
<body>
  <div class="page">
    <div class="top-row">
      <a class="back-link" href="/">&larr; ${esc(t.home)}</a>
      <a class="lang-link" href="${altPath}" hreflang="${lang === 'en' ? 'id' : 'en'}" onclick="try{localStorage.setItem('dd_lang','${lang === 'en' ? 'id' : 'en'}')}catch(e){}">${lang === 'en' ? 'Bahasa Indonesia' : 'English'}</a>
    </div>
    <div class="eyebrow">${esc(eyebrow)}</div>
${body}
    <p class="note">${esc(t.note)}</p>
    <footer>
      Digit Destiny &middot; <a href="/">Home</a> &middot; <a href="/technology.html">${esc(t.footerHow)}</a> &middot; <a href="/telegram">Telegram</a> &middot; <a href="/support.html">${esc(t.footerSupport)}</a> &middot; <a href="https://buymeacoffee.com/neulab" target="_blank" rel="noopener">☕ Buy me a coffee</a> &middot; <a href="https://trakteer.id/neulab" target="_blank" rel="noopener">🍵 Trakteer</a>
    </footer>
  </div>
  <script>try{localStorage.setItem('dd_lang','${lang}')}catch(e){}</script>
<link rel="stylesheet" href="/assistant.css"><script defer src="/assistant.js"></script>
<!-- Cloudflare Web Analytics --><script defer src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "f4d695878978405ab0c925822a349ef9"}'></script><!-- End Cloudflare Web Analytics -->
</body>
</html>
`;
}

function jsonLdFor({ lang, path, title, description, crumbs }) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article', headline: title, description, inLanguage: lang, url: SITE + path,
        image: SITE + '/og-image.jpg', mainEntityOfPage: SITE + path,
        publisher: { '@type': 'Organization', name: 'Digit Destiny', url: SITE, logo: { '@type': 'ImageObject', url: SITE + '/dd-logo-v1.svg' } },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: crumbs.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + p })),
      },
    ],
  };
}

function renderLifePath(lang, n, readings) {
  const t = T[lang];
  const a = ARCHETYPES[lang][n];
  const path = lpPath(lang, n);
  const altPath = lpPath(lang === 'en' ? 'id' : 'en', n);
  const title = t.lpTitle(n, a);
  const description = snippet(t.lpDesc(n, a, readings.core), 158);
  const sections = READING_TYPES.map((type) => `    <h2>${esc(READING_LABELS[lang][type])}</h2>\n      ${paragraphs(readings[type])}`).join('\n');
  const others = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((k) => k !== n)
    .map((k) => `<a href="${lpPath(lang, k)}">${k} · ${esc(ARCHETYPES[lang][k])}</a>`).join('\n      ');
  const body = `    <div class="big">${n}</div>
    <h1>${esc(title)}</h1>
    <p class="lead">${esc(t.lpHowTo(n))}</p>
${sections}
    <a class="cta" href="/">${esc(t.cta)} &rarr;</a>
    <p><a href="/guide-numerology.html">${esc(t.guide)}</a></p>
    <h2>${esc(t.otherNumbers)}</h2>
    <div class="links">
      ${others}
    </div>`;
  const crumbs = [['Digit Destiny', '/'], [lang === 'en' ? 'Life Path' : 'Jalur Hidup', path], [String(n), path]];
  return layout({ lang, path, altPath, title, description, eyebrow: t.lpEyebrow, body, jsonLd: jsonLdFor({ lang, path, title, description, crumbs: crumbs.slice(0, 1).concat([[title, path]]) }) });
}

function renderWeton(lang, w, all) {
  const t = T[lang];
  const path = wPath(lang, w.slug);
  const altPath = wPath(lang === 'en' ? 'id' : 'en', w.slug);
  const title = t.wTitle(w);
  const text = w.text[lang];
  const description = snippet(t.wDesc(w, text), 158);
  const dayLabel = lang === 'en' ? `${w.dayId} (${w.weekday})` : w.dayId;
  const link = (o) => `<a href="${wPath(lang, o.slug)}">${esc(o.nameId)} · ${o.neptu}</a>`;
  const sameDay = all.filter((o) => o.weekday === w.weekday && o.slug !== w.slug).map(link).join('\n      ');
  const samePasaran = all.filter((o) => o.pasaran === w.pasaran && o.slug !== w.slug).map(link).join('\n      ');
  const body = `    <div class="big">${w.neptu}</div>
    <h1>${esc(title)}</h1>
    <div class="facts">
      <div>${esc(t.day)}: ${esc(dayLabel)} — ${esc(t.neptu)} ${w.dayNeptu}</div>
      <div>Pasaran: ${esc(w.pasaran)} — ${esc(t.neptu)} ${w.pasaranNeptu}</div>
      <div>${esc(t.total)}: ${w.neptu}</div>
    </div>
    <p class="lead">${esc(t.wHowTo)}</p>
    <h2>${lang === 'en' ? 'Character' : 'Watak'}</h2>
      ${paragraphs(text)}
    <a class="cta" href="/">${esc(t.ctaWeton)} &rarr;</a>
    <p><a href="/guide-weton.html">${esc(t.guide)}</a></p>
    <h2>${esc(t.sameDay)}</h2>
    <div class="links">
      ${sameDay}
    </div>
    <h2>${esc(t.samePasaran)}</h2>
    <div class="links">
      ${samePasaran}
    </div>`;
  return layout({ lang, path, altPath, title, description, eyebrow: t.wEyebrow, body, jsonLd: jsonLdFor({ lang, path, title, description, crumbs: [['Digit Destiny', '/'], [title, path]] }) });
}

async function writeOut(relPath, html) {
  const file = join(OUT, relPath);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, html);
}

// ── main ──
const refresh = process.argv.includes('--refresh');
let content;
if (!refresh && existsSync(CONTENT_FILE)) {
  content = JSON.parse(await readFile(CONTENT_FILE, 'utf8'));
} else {
  const r = await fetchContent();
  content = r.content;
  r.warnings.forEach((w) => console.warn('WARN', w));
  await writeFile(CONTENT_FILE, JSON.stringify(content, null, 2) + '\n');
}

const urls = [];
for (const lang of LANGS) {
  for (let n = 1; n <= 9; n++) {
    await writeOut(lpPath(lang, n).slice(1) + '.html', renderLifePath(lang, n, content.lifePath[lang][n]));
    urls.push({ path: lpPath(lang, n), alt: lpPath(lang === 'en' ? 'id' : 'en', n), lang });
  }
}

const wetons = Object.entries(content.weton).map(([name, w]) => wetonInfo(name, w))
  .sort((a, b) => DAY_ORDER.indexOf(a.weekday) - DAY_ORDER.indexOf(b.weekday) || PASARAN_ORDER.indexOf(a.pasaran) - PASARAN_ORDER.indexOf(b.pasaran));
for (const lang of LANGS) {
  for (const w of wetons) {
    await writeOut(wPath(lang, w.slug).slice(1) + '.html', renderWeton(lang, w, wetons));
    urls.push({ path: wPath(lang, w.slug), alt: wPath(lang === 'en' ? 'id' : 'en', w.slug), lang });
  }
}

// sitemap
const today = new Date().toISOString().slice(0, 10);
// Extensionless: Pages 308-redirects *.html to these.
const staticPages = ['/', '/today', '/telegram', '/guide-numerology', '/guide-zodiac', '/guide-weton', '/technology', '/support'];
const entry = (loc, extra = '') => `  <url>\n    <loc>${SITE}${loc}</loc>\n    <lastmod>${today}</lastmod>${extra}\n  </url>`;
const alt = (u) => {
  const en = u.lang === 'en' ? u.path : u.alt;
  const id = u.lang === 'id' ? u.path : u.alt;
  return `\n    <xhtml:link rel="alternate" hreflang="en" href="${SITE}${en}"/>\n    <xhtml:link rel="alternate" hreflang="id" href="${SITE}${id}"/>\n    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${en}"/>`;
};
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${staticPages.map((p) => entry(p)).join('\n')}
${urls.map((u) => entry(u.path, alt(u))).join('\n')}
</urlset>
`;
await writeFile(join(OUT, 'sitemap.xml'), sitemap);
await writeFile(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);

console.log(`Wrote ${urls.length} pages + sitemap.xml (${urls.length + staticPages.length} URLs) + robots.txt`);
