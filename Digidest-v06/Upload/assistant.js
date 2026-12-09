// Digit Destiny assistant: floating "Ask" chat (AI, answers from the site's
// own guides) + "Feedback" form (sent to the developer). Loaded on every page.
// Open from anywhere with a link to #ask or #feedback, or window.ddAssistant.open('feedback').
(function () {
  'use strict';
  if (window.ddAssistant) return;
  var API = 'https://digit-destiny-api.neuralstocks-dev.workers.dev';
  var HIST_KEY = 'dd_chat_history';

  var T = {
    en: {
      open: 'Ask', openLabel: 'Ask — open the Digit Destiny assistant', close: 'Close',
      tabAsk: 'Ask AI', tabFeedback: 'Feedback',
      intro: 'Hi! Ask me anything about Digit Destiny: your Life Path number, Chinese zodiac, weton, neptu, jodoh or good days. Include a date as YYYY-MM-DD and I will use the app\'s exact calculation.',
      chips: ['What does Life Path 7 mean?', 'What is my weton if I was born 1995-08-17?', 'How is jodoh calculated?', 'Is 2027-01-04 a good day to move house?'],
      placeholder: 'Type your question…', send: 'Send', thinking: 'Thinking…',
      note: 'AI answers can be wrong. Chats are not stored. Don\'t share private information.',
      error: 'Could not reach the assistant. Please try again.', clear: 'New chat',
      fbIntro: 'Found a mistake, have an idea or a question for the developer? Your message goes straight to them.',
      fbKind: 'Type', kinds: { feedback: 'General feedback', correction: 'Correction (primbon, numbers…)', bug: 'Something is broken', idea: 'Idea / request' },
      fbMessage: 'Message', fbContact: 'Email or Telegram (optional, if you want a reply)',
      fbSend: 'Send feedback', fbSending: 'Sending…', fbThanks: 'Thank you! Your message was sent.', fbTg: 'Get the reply on Telegram', fbTgNote: 'Open the bot and tap Start; the developer can then answer you there.',
      fbShort: 'Please write at least a few words.', fbError: 'Could not send. Please try again in a minute.',
      fbPrivacy: 'We store your message and the page you were on. Your contact is optional and only used to reply.'
    },
    id: {
      open: 'Tanya', openLabel: 'Tanya — buka asisten Digit Destiny', close: 'Tutup',
      tabAsk: 'Tanya AI', tabFeedback: 'Masukan',
      intro: 'Halo! Tanyakan apa saja tentang Digit Destiny: angka Jalur Hidup, zodiak Tionghoa, weton, neptu, jodoh, atau hari baik. Tulis tanggal sebagai YYYY-MM-DD dan saya akan memakai perhitungan pasti dari aplikasi.',
      chips: ['Apa arti Jalur Hidup 7?', 'Apa wetonku kalau lahir 1995-08-17?', 'Bagaimana jodoh dihitung?', 'Apakah 2027-01-04 hari baik untuk pindah rumah?'],
      placeholder: 'Tulis pertanyaanmu…', send: 'Kirim', thinking: 'Sedang berpikir…',
      note: 'Jawaban AI bisa keliru. Percakapan tidak disimpan. Jangan bagikan informasi pribadi.',
      error: 'Asisten tidak dapat dihubungi. Coba lagi.', clear: 'Obrolan baru',
      fbIntro: 'Menemukan kesalahan, punya ide, atau pertanyaan untuk pengembang? Pesanmu langsung sampai ke mereka.',
      fbKind: 'Jenis', kinds: { feedback: 'Masukan umum', correction: 'Koreksi (primbon, angka…)', bug: 'Ada yang rusak', idea: 'Ide / permintaan' },
      fbMessage: 'Pesan', fbContact: 'Email atau Telegram (opsional, jika ingin dibalas)',
      fbSend: 'Kirim masukan', fbSending: 'Mengirim…', fbThanks: 'Terima kasih! Pesanmu sudah terkirim.', fbTg: 'Terima balasan di Telegram', fbTgNote: 'Buka bot lalu ketuk Mulai; pengembang bisa membalasmu di sana.',
      fbShort: 'Tulis setidaknya beberapa kata.', fbError: 'Gagal mengirim. Coba lagi sebentar lagi.',
      fbPrivacy: 'Kami menyimpan pesanmu dan halaman tempatmu berada. Kontak bersifat opsional dan hanya dipakai untuk membalas.'
    }
  };

  function lang() {
    var l = null;
    try { l = localStorage.getItem('dd_lang'); } catch (e) {}
    if (!l) l = document.documentElement.getAttribute('data-lang') || document.documentElement.lang;
    return l === 'id' ? 'id' : 'en';
  }
  function t() { return T[lang()]; }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function birthDate() {
    try { return (window.state && window.state.birthDate) || null; } catch (e) { return null; }
  }
  function loadHist() {
    try { var h = JSON.parse(sessionStorage.getItem(HIST_KEY) || '[]'); return Array.isArray(h) ? h.slice(-20) : []; } catch (e) { return []; }
  }
  function saveHist() { try { sessionStorage.setItem(HIST_KEY, JSON.stringify(history.slice(-20))); } catch (e) {} }

  var history = loadHist();
  var root, panel, launcher, log, input, sendBtn, tabs = {}, views = {}, busy = false, built = false;

  function build() {
    if (built) return;
    built = true;
    root = el('div', 'dda-root');

    launcher = el('button', 'dda-launcher');
    launcher.type = 'button';
    launcher.innerHTML = '<span aria-hidden="true">&#10022;</span> <span class="dda-launcher-text"></span>';
    launcher.addEventListener('click', function () { toggle(); });

    panel = el('div', 'dda-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'false');
    panel.hidden = true;

    var head = el('div', 'dda-head');
    var tabRow = el('div', 'dda-tabs');
    tabRow.setAttribute('role', 'tablist');
    ['ask', 'feedback'].forEach(function (name) {
      var b = el('button', 'dda-tab');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.addEventListener('click', function () { show(name); });
      tabs[name] = b;
      tabRow.appendChild(b);
    });
    var closeBtn = el('button', 'dda-close', '×');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', close);
    head.appendChild(tabRow);
    head.appendChild(closeBtn);
    panel.appendChild(head);

    // Ask view
    var ask = el('div', 'dda-view');
    log = el('div', 'dda-log');
    log.setAttribute('aria-live', 'polite');
    var form = el('form', 'dda-form');
    input = el('textarea', 'dda-input');
    input.rows = 2;
    input.maxLength = 1000;
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submitAsk(); }
    });
    sendBtn = el('button', 'dda-send');
    sendBtn.type = 'submit';
    form.addEventListener('submit', function (e) { e.preventDefault(); submitAsk(); });
    form.appendChild(input);
    form.appendChild(sendBtn);
    var foot = el('div', 'dda-foot');
    var note = el('span', 'dda-note');
    var clear = el('button', 'dda-clear');
    clear.type = 'button';
    clear.addEventListener('click', function () { history = []; saveHist(); renderLog(); input.focus(); });
    foot.appendChild(note);
    foot.appendChild(clear);
    ask.appendChild(log);
    ask.appendChild(form);
    ask.appendChild(foot);
    views.ask = ask;

    // Feedback view
    var fb = el('form', 'dda-view dda-fb');
    fb.innerHTML =
      '<p class="dda-fb-intro"></p>' +
      '<label class="dda-label"><span class="dda-l-kind"></span><select class="dda-field" name="kind"></select></label>' +
      '<label class="dda-label"><span class="dda-l-msg"></span><textarea class="dda-field" name="message" rows="5" maxlength="2000" required></textarea></label>' +
      '<label class="dda-label"><span class="dda-l-contact"></span><input class="dda-field" name="contact" maxlength="200" autocomplete="email"></label>' +
      '<label class="dda-hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>' +
      '<button class="dda-send dda-fb-send" type="submit"></button>' +
      '<p class="dda-fb-status" role="status"></p>' +
      '<p class="dda-note dda-fb-privacy"></p>';
    fb.addEventListener('submit', function (e) { e.preventDefault(); submitFeedback(fb); });
    views.feedback = fb;

    panel.appendChild(ask);
    panel.appendChild(fb);
    root.appendChild(panel);
    root.appendChild(launcher);
    document.body.appendChild(root);

    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) close(); });
    applyText();
    renderLog();
  }

  function applyText() {
    var s = t();
    launcher.querySelector('.dda-launcher-text').textContent = s.open;
    launcher.setAttribute('aria-label', s.openLabel);
    panel.setAttribute('aria-label', s.openLabel);
    panel.querySelector('.dda-close').setAttribute('aria-label', s.close);
    tabs.ask.textContent = s.tabAsk;
    tabs.feedback.textContent = s.tabFeedback;
    input.placeholder = s.placeholder;
    input.setAttribute('aria-label', s.placeholder);
    sendBtn.textContent = s.send;
    panel.querySelector('.dda-note').textContent = s.note;
    panel.querySelector('.dda-clear').textContent = s.clear;
    var fb = views.feedback;
    fb.querySelector('.dda-fb-intro').textContent = s.fbIntro;
    fb.querySelector('.dda-l-kind').textContent = s.fbKind;
    fb.querySelector('.dda-l-msg').textContent = s.fbMessage;
    fb.querySelector('.dda-l-contact').textContent = s.fbContact;
    fb.querySelector('.dda-fb-send').textContent = s.fbSend;
    fb.querySelector('.dda-fb-privacy').textContent = s.fbPrivacy;
    var sel = fb.querySelector('select');
    var cur = sel.value;
    sel.replaceChildren();
    Object.keys(s.kinds).forEach(function (k) {
      var o = el('option', null, s.kinds[k]);
      o.value = k;
      sel.appendChild(o);
    });
    if (cur) sel.value = cur;
  }

  function bubble(role, text) {
    var b = el('div', 'dda-msg dda-' + role);
    // Linkify site URLs only; everything else stays plain text.
    var parts = String(text).split(/(https?:\/\/[^\s)]+)/g);
    parts.forEach(function (p) {
      if (/^https?:\/\//.test(p)) {
        var clean = p.replace(/[.,;:]+$/, '');
        var a = el('a', null, clean);
        a.href = clean;
        if (clean.indexOf('digitdestiny.neulab.xyz') === -1) { a.target = '_blank'; a.rel = 'noopener'; }
        b.appendChild(a);
        if (clean !== p) b.appendChild(document.createTextNode(p.slice(clean.length)));
      } else {
        b.appendChild(document.createTextNode(p));
      }
    });
    return b;
  }

  function renderLog() {
    log.replaceChildren();
    log.appendChild(bubble('assistant', t().intro));
    if (!history.length) {
      var chips = el('div', 'dda-chips');
      t().chips.forEach(function (c) {
        var b = el('button', 'dda-chip', c);
        b.type = 'button';
        b.addEventListener('click', function () { input.value = c; submitAsk(); });
        chips.appendChild(b);
      });
      log.appendChild(chips);
    }
    history.forEach(function (m) { log.appendChild(bubble(m.role, m.content)); });
    log.scrollTop = log.scrollHeight;
  }

  function submitAsk() {
    var q = input.value.trim();
    if (!q || busy) return;
    busy = true;
    sendBtn.disabled = true;
    input.value = '';
    history.push({ role: 'user', content: q.slice(0, 1000) });
    saveHist();
    renderLog();
    var wait = bubble('assistant', t().thinking);
    wait.classList.add('dda-wait');
    log.appendChild(wait);
    log.scrollTop = log.scrollHeight;
    fetch(API + '/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: history.slice(-10), lang: lang(), birth_date: birthDate() })
    })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d && d.reply) {
          if (!d.limited) { history.push({ role: 'assistant', content: d.reply }); saveHist(); renderLog(); }
          else { renderLog(); log.appendChild(bubble('assistant', d.reply)); }
        } else { renderLog(); log.appendChild(bubble('assistant', t().error)); }
      })
      .catch(function () { renderLog(); log.appendChild(bubble('assistant', t().error)); })
      .then(function () { busy = false; sendBtn.disabled = false; log.scrollTop = log.scrollHeight; input.focus(); });
  }

  function submitFeedback(form) {
    var status = form.querySelector('.dda-fb-status');
    var btn = form.querySelector('.dda-fb-send');
    var msg = form.message.value.trim();
    if (msg.length < 5) { status.textContent = t().fbShort; return; }
    btn.disabled = true;
    status.textContent = t().fbSending;
    fetch(API + '/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: form.kind.value, message: msg, contact: form.contact.value.trim(),
        website: form.website.value, page: location.pathname, lang: lang()
      })
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (res.ok && res.d.ok) {
          status.textContent = t().fbThanks + ' ';
          if (res.d.telegram && /^https:\/\/t\.me\//.test(res.d.telegram)) {
            var a = el('a', 'dda-tg', t().fbTg + ' \u2197');
            a.href = res.d.telegram; a.target = '_blank'; a.rel = 'noopener';
            status.appendChild(a);
            status.appendChild(el('span', 'dda-note dda-tg-note', t().fbTgNote));
          }
          form.message.value = ''; form.contact.value = '';
        }
        else status.textContent = t().fbError;
      })
      .catch(function () { status.textContent = t().fbError; })
      .then(function () { btn.disabled = false; });
  }

  function show(name) {
    build();
    ['ask', 'feedback'].forEach(function (n) {
      var on = n === name;
      views[n].hidden = !on;
      tabs[n].setAttribute('aria-selected', String(on));
      tabs[n].classList.toggle('active', on);
    });
    var focusEl = name === 'ask' ? input : views.feedback.querySelector('textarea');
    setTimeout(function () { focusEl.focus(); }, 30);
  }
  function open(name) {
    build();
    applyText();
    renderLog();
    panel.hidden = false;
    launcher.setAttribute('aria-expanded', 'true');
    root.classList.add('dda-open');
    show(name === 'feedback' ? 'feedback' : 'ask');
  }
  function close() {
    panel.hidden = true;
    launcher.setAttribute('aria-expanded', 'false');
    root.classList.remove('dda-open');
    launcher.focus();
  }
  function toggle() { if (panel && !panel.hidden) close(); else open('ask'); }

  window.ddAssistant = { open: open, close: close };

  function fromHash() {
    if (location.hash === '#feedback' || location.hash === '#ask') open(location.hash.slice(1));
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href="#feedback"], a[href="#ask"]');
    if (a) { e.preventDefault(); open(a.getAttribute('href').slice(1)); }
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { build(); fromHash(); });
  else { build(); fromHash(); }
  window.addEventListener('hashchange', fromHash);
  // Pages switch language in place (data-lang on <html>); follow it.
  new MutationObserver(function () { if (built) { applyText(); if (!panel.hidden) renderLog(); } })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-lang', 'lang'] });
})();
