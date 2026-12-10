## Handoff: Digit Destiny — security hardening, SEO pages, Mayar/Trakteer (2026-12-09)

**Completed (all pushed to `main` and deployed by GitHub Actions):**
- `4411d84` API hardening
  - `/api/warm` fails closed if `DIGDEST_ADMIN_SECRET` is unset; accepts `Authorization: Bearer <secret>` (legacy `?secret=` still works); constant-time compare.
  - `AI_RATE_LIMITER` binding (wrangler.toml, 10 uncached AI calls / 60 s per IP). Over the limit → the handler's normal fallback text, no OpenRouter call. Cache hits never limited.
  - `/api/synthesis` `zodiac_key` whitelisted to the 60 `<Element> <Animal>` combos (was free text → unbounded paid calls + prompt injection).
  - Stripe checkout capped $1–$500 (server + support page).
  - PayPal `/api/donate/paypal/log` verifies the order with PayPal Orders API (OAuth client credentials), logs only `COMPLETED`, stores PayPal's amount, idempotent per order.
  - `kvSet` catch block referenced undefined `env` — fixed.
- `9bf953c`, `032d079`, `dc4b6bc`, `fd6e78e` SEO
  - `scripts/build-seo-pages.mjs` generates 88 static pages + `sitemap.xml` (94 URLs, hreflang alternates) + `robots.txt` into `Digidest-v06/Upload/`. Content snapshot: `scripts/seo-content.json`.
  - URLs: `/life-path/1-9`, `/id/jalur-hidup/1-9`, `/weton/<hari>-<pasaran>`, `/id/weton/<hari>-<pasaran>` (slug uses Javanese day, e.g. `senin-legi`).
  - Each page: canonical, hreflang, OG, Article + Breadcrumb JSON-LD, internal links. Numerology guide links to all 9 Life Path pages.
  - Weton wuku bug fixed: readings were cached per weton (35) but the prompt included the first requester's wuku (210-day cycle). Prompt no longer mentions wuku, uses Javanese name; cache bumped to `v3:weton:reading:` (`WETON_READING_PREFIX`). All 70 regenerated and checked (no wuku, correct names).
- `38643da` Donations
  - Mayar (IDR, QRIS / e-wallet / VA): `POST /api/donate/mayar/checkout` (Rp10.000–Rp5.000.000, email required) and `GET /api/donate/mayar/status?id=dd…` (re-reads the transaction from Mayar: paid + same tx + echoed orderId). No webhook — the Mayar webhook is account-wide and points at Telusur (Telusur ignores foreign orders). Same Mayar account as Telusur.
  - Trakteer `https://trakteer.id/neulab`: card on support page + footer link on every page (incl. generated SEO pages).
- `8b2df99` `/api/warm?n=weton` processes at most `&batch=` AI calls (default 8, max 20) and returns `remaining`.

**Status:**
- Site: https://digitdestiny.neulab.xyz (Pages project `digit-destiny-v06`)
- API: https://digit-destiny-api.neuralstocks-dev.workers.dev (Worker `digit-destiny-api`)
- Cloudflare account: **neuralstocks.dev** (`neuralstocks.dev@gmail.com`, `97fddbb5e146dc6d2296115140ea68ef`) — added to `~/.claude/CLAUDE.md` account map.
- Worker secrets set: ADMIN_SECRET (rotated 2026-12-09), MAYAR_API_KEY, OPENROUTER_API_KEY, PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET (Live), STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET (all `DIGDEST_` prefixed).
- Verified live: admin 403 without auth; bad zodiac rejected; Stripe cap; PayPal verification returns `PAYPAL_ORDER_NOT_FOUND` for a fake order (credentials valid, Live); Mayar checkout opens a real `neulab.myr.id` invoice (Rp10.000 test invoice left unpaid, expires 2026-12-10); Trakteer link; Life Path and weton pages render (Chrome).
- Search Console (neulab.xyz Domain property): sitemap `https://digitdestiny.neulab.xyz/sitemap.xml` submitted 2026-12-09. Shows "Couldn't fetch" with no "Last read" — pending, not an error (URL Inspection live test: "URL is available to Google"; PageSpeed SEO 100). Indexing requested for `/`, `/life-path/7`, `/weton/senin-legi`, `/id/weton/senin-legi`, `/id/jalur-hidup/7`.

**Next steps:**
1. [MANUAL] Ask Mayar admin (WhatsApp in Telusur handoff) to change invoice business name "Neural Melodies" → "Neulab".
2. [MANUAL, optional] One real Rp10.000 QRIS donation to confirm the paid path; support page should show "Pembayaran diterima" and KV `donation:mayar:<id>` should flip to `paid`.
3. [MANUAL, ~2026-12-16] Search Console: sitemap status should be Success (~94 discovered); check Indexing → Pages. If a sitemap shows a "Last read" date but still "Couldn't fetch", investigate (would affect all neulab.xyz sitemaps).
4. [MANUAL, ~2027-12-04] Mayar API key renewal — update `DIGDEST_MAYAR_API_KEY` here as well as in Telusur.
5. [NEXT SESSION] Telegram webhook still fails open if `DIGDEST_TELEGRAM_WEBHOOK_SECRET` is unset (`worker.js` handleTelegramWebhook). The secret is now set in production, so it is safe to make it fail closed like `isAdmin()`.
6. [NEXT SESSION] Remaining ideas from the review: dynamic per-result OG share images, web push/email daily insight, saved profiles in localStorage, more petungan event types + good-day calendar, Cloudflare Web Analytics, split `index.html` CSS/JS, single cache-version constant for all `v2:` keys, accessibility (PageSpeed a11y 85 on SEO pages).
7. [NEXT SESSION, optional] Guard against AI-invented weton names: reject/regenerate readings that don't contain the expected Javanese or English weton name (two slipped through: "Wetonday Legi", "Kamariah Pahing").
8. [NOTE] PayPal "Monthly" toggle only creates one-time orders (no PayPal subscription); logs record `interval: null`.

**Context for next session:**
- Files: `Digidest-v06/worker.js` (single-file Worker, router at the bottom), `Digidest-v06/wrangler.toml`, `Digidest-v06/Upload/` (static site; `index.html` is the app), `scripts/build-seo-pages.mjs`.
- Deploy = push to `main` (`.github/workflows/deploy-worker.yml`, `deploy-pages.yml`). Default local wrangler login is ai.neulab.inc, which cannot touch this account; use the dashboard or `XDG_CONFIG_HOME=~/.wrangler-neuralstocks npx wrangler login` with neuralstocks.dev.
- Regenerate SEO pages: `node scripts/build-seo-pages.mjs --refresh` (pulls cached readings from the live API; skips weton pages if any reading mentions wuku). Without `--refresh` it rebuilds from `scripts/seo-content.json`.
- Admin warm: `curl -H "Authorization: Bearer $SECRET" "https://digit-destiny-api.neuralstocks-dev.workers.dev/api/warm?n=weton"` (repeat until `remaining` is 0). Uncached readings can also be generated through the public endpoints, paced under the rate limit.
- Cache keys: readings `v2:reading:`, daily `v2:daily:`, synthesis `v2:synthesis:`, weton `v3:weton:reading:`, jodoh `v2:weton:compat:`, formula good-day `v3:weton:goodday:`; donations `do## Follow-up sessions (2026-12-09 → 12-10)

All pushed to `main` and deployed (Worker `digit-destiny-api` + Pages `digit-destiny-v06`, both on Cloudflare account **neuralstocks.dev**). Last commit at the time of writing: `019cc7c`.

**Completed**

Security, quality, infrastructure
- `f5a7f11` Telegram webhook fails closed without `DIGDEST_TELEGRAM_WEBHOOK_SECRET`; constant-time compare (verified live: 403).
- `58b1ac4` `validateWetonReading()`: weton AI texts that mention wuku or a wrong/invented day+pasaran are rejected before caching (0 false positives on the 70 cached readings).
- `c1ab110` Accessibility: Lighthouse a11y 100 on app, guides, support, technology, SEO pages (re-checked with the chat widget: still 100).
- `f8cfbc6` Cloudflare Web Analytics (neuralstocks.dev dashboard → Web analytics, site `digitdestiny.neulab.xyz`; manual beacon on every page).
- `ae54643` `index.html` split into `Upload/app.css` + `Upload/app.js` (classic script, global functions, `state` is global).

Features
- `247628a`, `25a163d` **Share image card** (`renderShareCard` in app.js): 1080×1350 PNG, frame inset 96px (some viewers draw their toolbar over the image edge), quote ≤5 lines; Web Share with pre-rendered file for Safari, else download.
- `a6da6e1` **Formula petungan + calendar + /today**: `building_house` (mod 4), `moving_house_pancasuda` (mod 5, needs birth date), `wedding_month` (Suro/Mulud/Poso/Apit avoided; Javanese month ≈ Umm al-Qura via Intl). Sources in the comment above `PETUNGAN_FORMULAS`. `POST /api/weton/calendar`, `GET /api/today`. `/today` page.
- `abeeb1b` **Maghrib fix**: a birth at/after Maghrib moves the weton FORWARD a day.
- `2c9077e`..`940d3f2` **AI chat + feedback widget** (`Upload/assistant.js/.css`, every page, bottom-left "Ask/Tanya"; `#ask`/`#feedback` links open it; follows in-page language switches):
  - `POST /api/chat`: rules + server-computed FACTS (dates in the question, user's birth date) + `Digidest-v06/chat-knowledge.js`. `CHAT_RATE_LIMITER` 6/min, 10 turns × 1000 chars, not stored.
  - `POST /api/feedback`: KV `feedback:<iso>:<rand>` (1 year, no IP) + Telegram alert to `DIGDEST_TELEGRAM_OWNER_CHAT_ID = "6031779675"` (wrangler.toml var). Honeypot + `FEEDBACK_RATE_LIMITER` 3/min. List: `curl -H "Authorization: Bearer $DIGDEST_ADMIN_SECRET" ".../api/feedback?limit=50"`. Feedback is Telegram-only by decision (no email).
  - `b343e6a` Web feedback returns a one-time link `t.me/DigitDestinyBot?start=fb_<token>` (KV `fbtok:`, 30 days). When the sender taps Start, their chat is linked to the feedback, their language saved, and the owner gets a ready `/reply <chatId> …` line.
- `0c4fa9a`, `75f92b2` **Telegram bot = full app** (`processTelegramMessage`, texts `TG_TEXT` en/id): /start date, /number, /reading, /zodiac (full portrait), /weton, /today, /jodoh, /match, /goodday house|move|wedding [YYYY-MM], /check, /myprofile, /feedback, /lang, /daily on|off, /forget, /help (+ Indonesian aliases); free text → AI assistant (`tgchat:` 1h). `tg:<chatId>` = {number, birth_date, lang, active}. Replies via `ctx.waitUntil`. Menu set by setMyCommands when `TG_COMMANDS_VERSION` changes. Owner-only `/reply`, `/chatid`. Morning message 01:00 UTC (08:00 WIB) in the user's language.
- `6cc4da5`, `019cc7c` **`/telegram` page** (why Telegram vs web, 6 setup steps, command table, example chats, privacy, troubleshooting); in the top nav, every footer, sitemap (96 URLs) and chat knowledge.

Content and language
- Worked examples in all three guides: weton (`abeeb1b`, 6 + Sources section `8c4155e`), numerology and zodiac (`cd8b838`; Lunar New Year cases checked with Intl chinese calendar). Numerology guide no longer claims Destiny/Soul Urge numbers.
- `d1f0213` Indonesian archetypes (Sang Pemimpin…) in the bot, chat and web result (`ARCHETYPES_ID` in worker.js mirrors app.js; `/api/calculate` returns `archetype_id`).
- `25a163d`, `a291df0` Indonesian AI prompts now get Indonesian archetype/zodiac names. `idTextStale()` treats cached Indonesian readings/synthesis containing English names ("sang Peacemaker") as stale → regenerated on request. All 36 Indonesian readings regenerated/verified; `/id/jalur-hidup/*` rebuilt.
- `f35f130` Indonesian zodiac names are animal first everywhere (Ayam Jantan Tanah); English stays element first.

**Status**
- Live: https://digitdestiny.neulab.xyz (app, `/today`, `/telegram`, guides, 88 SEO pages), API https://digit-destiny-api.neuralstocks-dev.workers.dev, bot @DigitDestinyBot.
- Feedback alerts confirmed arriving in the owner's Telegram. Two test entries exist ("TEST from Claude setup").
- Not yet verified live by a human: the web-feedback → "Get the reply on Telegram" → `/reply` flow (mock-tested only).

**Next steps**
1. [MANUAL] Send a Masukan from the site, tap the Telegram link, press Start, answer with the `/reply` line.
2. [MANUAL] In Telegram, check the "/" menu lists all commands (set on the first webhook after deploy).
3. [OPTIONAL] Older Indonesian Combined portraits (`v2:synthesis:id:*`) with element-first Indonesian names are not detected as stale; they refresh only if regenerated.
4. [IDEAS] Single cache-version constant for `v2:` keys; check formula petungan against a printed Betaljemur Adammakna; legacy petungan prompts still pass raw event keys (e.g. "moving_house") to the AI; `callAI()` sends `system` as a top-level field (OpenRouter may ignore it; `callAIChat()` uses a system message correctly).

**Context for the next session**
- Regenerate after edits: `node scripts/build-chat-knowledge.mjs` (guides or the `/telegram` page → `chat-knowledge.js`; app.js zodiac portraits → `zodiac-data.js`), `node scripts/build-seo-pages.mjs [--refresh]` (SEO pages, sitemap, footer template).
- Bot changes: bump `TG_COMMANDS_VERSION` if the command list changes. Test locally with a mocked fetch/KV harness (pattern: import worker.js default, call `fetch` with a webhook Request carrying `X-Telegram-Bot-Api-Secret-Token`).
- Telegram deep links only allow `[A-Za-z0-9_-]` in `start=`; the web app's Telegram button uses `?start=YYYY-MM-DD`.
