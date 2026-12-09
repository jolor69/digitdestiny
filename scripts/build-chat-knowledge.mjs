#!/usr/bin/env node
// Builds Digidest-v06/chat-knowledge.js: the knowledge the AI chat assistant
// answers from. It is the English text of the site's guide/info pages plus a
// hand-written overview of the app, so the chat stays in step with the site.
// Re-run after editing any guide page:  node scripts/build-chat-knowledge.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const UPLOAD = join(ROOT, 'Digidest-v06', 'Upload');
const OUT = join(ROOT, 'Digidest-v06', 'chat-knowledge.js');

const PAGES = [
  ['guide-numerology.html', 'Numerology guide (/guide-numerology)'],
  ['guide-zodiac.html', 'Chinese zodiac guide (/guide-zodiac)'],
  ['guide-weton.html', 'Weton / Primbon Jawa guide (/guide-weton)'],
  ['technology.html', 'How it works (/technology)'],
  ['support.html', 'Support / donations page (/support)'],
  ['telegram.html', 'Using Digit Destiny on Telegram: why and step-by-step setup (/telegram)'],
];

function pageText(html) {
  let s = html;
  s = s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<head[\s\S]*?<\/head>|<footer[\s\S]*?<\/footer>/g, '');
  s = s.replace(/<span data-lang-text="id">[\s\S]*?<\/span>/g, '');
  s = s.replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g, (m, href, t) => {
    const text = t.replace(/<[^>]+>/g, '');
    return /^https?:/.test(href) ? `${text} (${href})` : text;
  });
  s = s.replace(/<\/(p|li|h1|h2|h3|tr|div)>/g, '\n').replace(/<br\s*\/?>/g, '\n');
  s = s.replace(/<(td|th)[^>]*>/g, ' | ');
  s = s.replace(/<[^>]+>/g, ' ');
  s = s.replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&larr;|&rarr;/g, '').replace(/&middot;/g, '·').replace(/&#\d+;/g, '');
  s = s.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{2,}/g, '\n');
  s = s.replace(/^Back to Digit Destiny\nEN\nID\n/m, '');
  return s.trim();
}

const OVERVIEW = `ABOUT DIGIT DESTINY (https://digitdestiny.neulab.xyz), made by Neulab (neulab.xyz).
A free, bilingual (English / Bahasa Indonesia) reflection tool. From a birth date it shows:
- Life Path number (1-9): add every digit of the birth date (zeros dropped) and reduce to one digit. Archetypes: 1 The Leader, 2 The Peacemaker, 3 The Creator, 4 The Builder, 5 The Explorer, 6 The Nurturer, 7 The Seeker, 8 The Achiever, 9 The Humanitarian. The app reduces all the way to 1-9 (it does not keep master numbers 11/22/33). Four AI readings per number: core, strengths, shadow, love & work. Plus a daily insight per number.
- Chinese zodiac: animal and element from the Gregorian birth year only (2020 = Rat; elements in pairs of years from 1984 = Wood: Wood, Fire, Earth, Metal, Water). It does NOT adjust for Lunar New Year, so people born in January or early February may have the previous year's animal.
- Combined synthesis of life path + zodiac.
- Weton / Primbon Jawa tab: weton (weekday + pasaran), neptu, wuku, an AI character reading, jodoh compatibility for two birth dates, and Good-Day Guidance (petungan) with a month calendar.
- Optional birth time on the weton tab: a birth at or after Maghrib (sunset, Jakarta) counts as the next Javanese day.
- Saved profiles (stored only in the visitor's browser), compatibility between two life path numbers, a shareable image card ("Share" / "Save Image").
- /today page: today's Javanese day (weton, neptu, Javanese month), today's building-a-house and wedding-month notes, and the daily insight for a remembered Life Path number.
- SEO pages: /life-path/1 ... /life-path/9, /weton/<day>-<pasaran> (e.g. /weton/senin-legi), Indonesian versions under /id/.
- Telegram bot @DigitDestinyBot (https://t.me/DigitDestinyBot) does everything the web app does, in English or Indonesian: /start YYYY-MM-DD saves the birth date and turns on a morning insight; /number (Life Path + core reading); /reading strengths|shadow|love; /zodiac; /weton; /today (daily insight + today's Javanese day); /jodoh YYYY-MM-DD (weton compatibility with the saved date, or two dates); /match YYYY-MM-DD (Life Path compatibility); /goodday house|move|wedding [YYYY-MM] (good days in a month); /check house|move|wedding YYYY-MM-DD; /myprofile; /feedback message; /lang en|id; /daily on|off; /forget (deletes the saved birth date, settings and chat history); /help. Any other text is answered by this same AI assistant. Commands accept another date instead of the saved one, e.g. /weton 1995-08-17.
- Donations keep it running (no paid features): Stripe card ($1-$500), PayPal, Mayar for Rupiah (QRIS, e-wallet, virtual account; Rp10.000-Rp5.000.000), Trakteer (trakteer.id/neulab), Buy Me a Coffee (buymeacoffee.com/neulab).
- Feedback: the "Feedback" tab in this same chat window sends a message straight to the developer.
- Privacy: readings are not tied to accounts; there are no logins. Birth dates are sent to the API only to calculate and read. This chat does not store conversations.
- What is AI and what is not: all numbers, names, categories and good-day verdicts are fixed calculations. Only the explanatory prose is AI-written.

GOOD-DAY (PETUNGAN) EVENT TYPES IN THE APP
Formula types (from popular Indonesian sources citing Primbon Betaljemur Adammakna, not checked against the printed book):
- Starting to build a house: (day neptu + pasaran neptu) mod 4 -> 1 Guru, 2 Ratu favorable; 3 Rogoh, 0 Sempoyong reconsider.
- Moving house (Pancasuda): (person's birth neptu + moving day's neptu) mod 5 -> 1 Sri, 2 Lungguh, 3 Gedhong favorable; 4 Lara, 0 Pati reconsider. Needs the user's birth date.
- Wedding month: Javanese months Suro, Mulud, Poso, Apit are traditionally avoided (months approximated from the Umm al-Qura Hijri calendar).
General-practice types (not attributable to a single text): wedding (Legi, Kliwon), moving house (Pon, Wage), starting a business (Legi, Pahing), travel (Pahing, Pon) — pasaran lists.
JODOH: total neptu of both people mod 8 -> 1 Pegat, 2 Ratu, 3 Jodoh, 4 Topo, 5 Tinari, 6 Padu, 7 Sujanan, 0 Pesthi. Sources for this ÷8 table: detikJateng articles (Ratu, Topo, Sujanan). KapanLagi (2024) is NOT a source for it: KapanLagi describes a different ÷7 method (Wasesa Segara … Lebu Katiup Angin) that it attributes to Betaljemur Adammakna; the app does not use the ÷7 method.`;

let out = OVERVIEW + '\n\n';
for (const [file, title] of PAGES) {
  const html = await readFile(join(UPLOAD, file), 'utf8');
  out += `=== ${title} ===\n${pageText(html)}\n\n`;
}
out = out.trim() + '\n';

await writeFile(OUT, '// GENERATED by scripts/build-chat-knowledge.mjs — do not edit by hand.\n' +
  'export default ' + JSON.stringify(out) + ';\n');
console.log(`Wrote ${OUT} (${out.length} chars, ~${Math.round(out.length / 4)} tokens)`);

// Zodiac portraits for the Telegram bot: copied from Upload/app.js (the single
// source) so the bot shows exactly the same 60 portraits as the web app.
{
  const vm = await import('node:vm');
  const app = await readFile(join(UPLOAD, 'app.js'), 'utf8');
  const grab = (name) => {
    const start = app.indexOf('var ' + name + ' = {');
    if (start < 0) throw new Error('app.js: ' + name + ' not found');
    const end = app.indexOf('\n};', start);
    return app.slice(start, end + 3);
  };
  const ctx = {};
  vm.runInNewContext(['ZODIAC_GLYPHS', 'ZODIAC_ANIMAL_NAMES_ID', 'ZODIAC_ELEMENT_NAMES_ID', 'ZODIAC_READINGS'].map(grab).join('\n') +
    '\nthis.out = { glyphs: ZODIAC_GLYPHS, animalsId: ZODIAC_ANIMAL_NAMES_ID, elementsId: ZODIAC_ELEMENT_NAMES_ID, readings: ZODIAC_READINGS };', ctx);
  const n = Object.keys(ctx.out.readings).length;
  if (n !== 60) throw new Error('expected 60 zodiac readings, got ' + n);
  const zOut = join(dirname(OUT), 'zodiac-data.js');
  await writeFile(zOut, '// GENERATED by scripts/build-chat-knowledge.mjs from Upload/app.js — do not edit by hand.\n' +
    'export default ' + JSON.stringify(ctx.out) + ';\n');
  console.log(`Wrote ${zOut} (${n} portraits)`);
}
