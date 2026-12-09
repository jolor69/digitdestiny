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
- Cache keys: readings `v2:reading:`, daily `v2:daily:`, synthesis `v2:synthesis:`, weton `v3:weton:reading:`, jodoh `v2:weton:compat:`; donations `donation:{stripe,paypal,mayar}:`.

---

## Follow-up session (2026-12-09, later)

All pushed to `main` and deployed:
- `f5a7f11` Telegram webhook fails closed if `DIGDEST_TELEGRAM_WEBHOOK_SECRET` is unset; constant-time compare. Verified live: 403 without/with wrong header.
- `58b1ac4` `validateWetonReading()` in worker.js: weton readings are rejected before caching if they mention wuku or if any `<word> <pasaran>` pair names the wrong day/pasaran or an invented capitalised name. Used in `/api/weton/reading` and `/api/warm?n=weton` (status `rejected_or_failed`). Tested: 0 false positives on all 70 cached readings.
- `c1ab110` Accessibility: contrast fixes (footer, notes, inline links, app banners) + guide box headings h3→h2. Lighthouse a11y 100 on app, guides, support, technology, SEO pages.
- `f8cfbc6` Cloudflare Web Analytics (account neuralstocks.dev, site `digitdestiny.neulab.xyz`, manual JS snippet since the zone is in ai.neulab.inc). Beacon on every page incl. generated SEO pages. Dashboard: Analytics → Web analytics.
- `ae54643` index.html split: inline CSS → `Upload/app.css`, inline JS → `Upload/app.js` (classic script, still global functions).
- `247628a` Share image card: 1080×1350 PNG drawn on canvas (number, archetype, zodiac, weton if computed, first sentence, URL). "Share" sends the image via Web Share where supported (pre-rendered for Safari), else text; new "Save Image" button downloads it.

- `a6da6e1` Good-day calendar + formula petungan + /today:
  - New event types (method `formula`, labelled "from secondary sources"): `building_house` ((day+pasaran neptu) mod 4: Guru/Ratu good), `moving_house_pancasuda` ((birth neptu + day neptu) mod 5: Sri/Lungguh/Gedhong good; needs `birth_date`), `wedding_month` (Suro/Mulud/Poso/Apit avoided; Javanese month ≈ Umm al-Qura Hijri month via Intl). Sources and worked-example checks are in the worker.js comment above `PETUNGAN_FORMULAS`. The 4 old types are unchanged and now labelled "general practice".
  - `POST /api/weton/calendar {event_type, month:'YYYY-MM', birth_date?, lang}`: no AI, no KV. `GET /api/today?lang=`: Jakarta date's weton, neptu, Javanese month, building/wedding verdicts.
  - Formula AI texts are cached per category under `v3:weton:goodday:<lang>:<type>:f:<Category>`. One bad v2 text (`v2:weton:goodday:id:moving_house_pancasuda:f:Lungguh`, with a title line and the raw key) is orphaned and harmless.
  - App: month calendar under the petungan form (tap a day → reading); verdict line shows the arithmetic.
  - `/today` (`Upload/today.html`): today's Javanese day + two good-day notes + daily insight for a remembered Life Path number (`localStorage dd_today_number`, falls back to the first saved profile; the app sets it on reveal). Linked in the nav and the sitemap (95 URLs).

Remaining ideas: web push/email for the daily insight (decided against for now), single cache-version constant for `v2:` keys, check the formula rules against a printed Betaljemur Adammakna if one turns up. Known gap: legacy petungan prompts still pass the raw event key (e.g. "moving_house") to the AI; their cached v2 texts may contain it.
- `abeeb1b` Weton guide "Worked examples / Contoh perhitungan" (neptu tables + 6 examples, all computed by the worker). **Maghrib fix:** `resolveJavaneseDate()` now moves a birth at/after Maghrib FORWARD a day (Thursday night = malam Jumat); it used to move pre-Maghrib births back a day. Only affects users who enter a birth time; weton readings are cached per weton so no cache change was needed.
- `2c9077e`..`940d3f2` **AI chat + feedback** (widget `Upload/assistant.js/.css` on every page, bottom-left "Ask"; `#ask` / `#feedback` links open it):
  - `POST /api/chat`: system prompt = rules + FACTS computed server-side (today's weton; the user's birth date from the app; up to 3 dates parsed from the question → life path, zodiac, weton, building/wedding/Pancasuda verdicts, jodoh) + `Digidest-v06/chat-knowledge.js`. **Regenerate knowledge after editing any guide: `node scripts/build-chat-knowledge.mjs`.** `CHAT_RATE_LIMITER` 6/min/IP, max 10 turns × 1000 chars, 500 output tokens, conversations not stored (sessionStorage only).
  - `POST /api/feedback` → KV `feedback:<iso>:<rand>` (365-day TTL, no IP) + Telegram to `DIGDEST_TELEGRAM_OWNER_CHAT_ID` (plain var in wrangler.toml, set to the owner chat). Honeypot + `FEEDBACK_RATE_LIMITER` 3/min. Read them: `curl -H "Authorization: Bearer $SECRET" ".../api/feedback?limit=50"`. One test entry ("TEST from Claude setup") exists.
  - Bot `/chatid` replies with the chat's ID (to fill in the owner var).
- Zodiac portraits for the bot: `Digidest-v06/zodiac-data.js`, generated from `Upload/app.js` ZODIAC_READINGS by `node scripts/build-chat-knowledge.mjs` (re-run after editing portraits).
- **Telegram bot = full app** (worker.js `processTelegramMessage`, texts in `TG_TEXT` en/id): /start date, /number, /reading, /zodiac, /weton, /today (+Javanese day), /jodoh, /match, /goodday house|move|wedding [YYYY-MM], /check, /myprofile, /feedback, /lang, /daily on|off, /forget, /help; free text → AI assistant (history in KV `tgchat:<id>`, 1h TTL, CHAT_RATE_LIMITER keyed by chat). Record `tg:<id>` now also stores `birth_date` and `lang` (old subscribers are asked to /start again for date-based commands). Replies run in `ctx.waitUntil`. Command menu is set via setMyCommands on the first webhook after a bump of `TG_COMMANDS_VERSION` (flag `tgmeta:commands`). Owner-only `/reply <chatId> <text>` answers a feedback sender. Web feedback returns a one-time link `t.me/DigitDestinyBot?start=fb_<token>` (KV `fbtok:`, 30 days); when the sender taps Start the owner gets a `/reply <chatId>` line.
