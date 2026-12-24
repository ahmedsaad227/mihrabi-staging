/* MIHRABI — ten additions for the day, each on a page of its own.
   Everything here is additive: it reads the app's own state and puts a small card or a
   button where it belongs. Nothing here touches the mushaf, its plates or its layout. */
(function () {
  'use strict';
  function M() { return window.MIH; }
  function ar(n) { try { return M().arNum(n); } catch (e) { return String(n); } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function route() { return (location.hash || '').replace(/^#\/?/, '').split('/').filter(Boolean)[0] || 'home'; }
  function store(k, v) {
    try { if (v === undefined) { var x = localStorage.getItem(k); return x ? JSON.parse(x) : null; } localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; }
  }
  function toast(t) { try { M().toast(t); } catch (e) { } }
  function el(id) { return document.getElementById(id); }

  /* ---------- 1. the khatma, on the home screen ---------- */
  function khatmaCard() {
    var st = null;
    try { st = M().khatmaState ? M().khatmaState() : null; } catch (e) { }
    var done = (st && st.juz && st.juz.length) ? st.juz.length : 0;
    var pct = Math.round(done / 30 * 100);
    return '<div class="card" id="x26-khatma" style="margin-top:14px">' +
      '<div class="rowflex" style="justify-content:space-between;align-items:center;gap:10px">' +
        '<div><div class="h3">تقدّم الختمة</div>' +
        '<div class="sub">' + (done ? ar(done) + ' من ٣٠ جزء · ' + ar(pct) + '٪' : 'لسه ما بدأتش — أول جزء بيفتح الختمة') + '</div></div>' +
        '<button class="btn btn-sm" data-action="nav" data-to="#/khatma">' + (done ? 'كمّل' : 'ابدأ') + '</button></div>' +
      '<div style="height:8px;border-radius:99px;background:rgba(36,75,105,.14);overflow:hidden;margin-top:10px">' +
        '<i style="display:block;height:100%;width:' + pct + '%;background:var(--green-700,#244B69)"></i></div></div>';
  }

  /* ---------- 2. the wird as a ring ---------- */
  function wirdRing() {
    var w = (M().state && M().state.wird) || {};
    var done = (w.date === (M().dayKey ? M().dayKey() : '')) ? (w.done || 0) : 0;
    var target = Math.max(1, w.target || 0);
    var pct = Math.min(100, Math.round(done / target * 100));
    var r = 26, c = 2 * Math.PI * r;
    return '<div class="card" id="x26-wird" style="margin-top:14px;display:flex;gap:14px;align-items:center">' +
      '<svg width="66" height="66" viewBox="0 0 66 66" aria-hidden="true" style="flex:0 0 auto">' +
        '<circle cx="33" cy="33" r="' + r + '" fill="none" stroke="rgba(36,75,105,.14)" stroke-width="7"></circle>' +
        '<circle cx="33" cy="33" r="' + r + '" fill="none" stroke="#D8B45A" stroke-width="7" stroke-linecap="round" ' +
          'stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + (c * (1 - pct / 100)).toFixed(1) + '" ' +
          'transform="rotate(-90 33 33)"></circle>' +
        '<text x="33" y="38" text-anchor="middle" font-size="15" font-weight="700" fill="#244B69">' + pct + '٪</text></svg>' +
      '<div><div class="h3">ورد اليوم</div><div class="sub">' + ar(done) + ' من ' + ar(target) + ' — الورد بيتصفّر كل يوم</div></div>' +
      '<button class="btn btn-sm btn-ghost" data-action="nav" data-to="#/wird" style="margin-inline-start:auto">افتح</button></div>';
  }

  /* ---------- 3. the last seven days of prayer, as a strip ---------- */
  function weekStrip() {
    var log = {};
    try { log = M().prayerLog ? M().prayerLog() : {}; } catch (e) { }
    var days = [], now = new Date();
    for (var i = 6; i >= 0; i--) {
      var d = new Date(now.getTime() - i * 86400000);
      var k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      var rec = log[k] || {};
      var filled = 0;
      ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].forEach(function (p) { if (rec[p] === 'ontime' || rec[p] === 'late' || rec[p] === 'onTime') filled++; });
      days.push({ k: k, n: filled, d: d });
    }
    var cells = days.map(function (x) {
      var col = x.n >= 5 ? '#244B69' : x.n >= 3 ? '#7FA3BF' : x.n >= 1 ? '#C8D6E2' : 'rgba(36,75,105,.10)';
      return '<span title="' + esc(x.k) + ' · ' + ar(x.n) + '/٥" style="flex:1;height:26px;border-radius:7px;background:' + col + '"></span>';
    }).join('');
    var total = days.reduce(function (a, b) { return a + b.n; }, 0);
    return '<div class="card" id="x26-week" style="margin-top:14px">' +
      '<div class="rowflex" style="justify-content:space-between;align-items:center">' +
        '<div class="h3">صلوات آخر ٧ أيام</div><div class="sub">' + ar(total) + ' من ٣٥</div></div>' +
      '<div class="rowflex" style="gap:6px;margin-top:10px">' + cells + '</div>' +
      '<div class="sub" style="margin-top:8px">كل مربع يوم: مايل للكحلي يعني خمس صلوات، والفاتح يعني أقل.</div></div>';
  }

  /* ---------- 4. the backup, and how old it is ---------- */
  function backupCard() {
    var at = store('mihrabi.backupAt');
    var line;
    if (!at) line = 'لسه ما عملتش نسخة — بياناتك على الجهاز ده بس.';
    else {
      var days = Math.floor((Date.now() - at) / 86400000);
      line = days <= 0 ? 'آخر نسخة النهاردة.' : 'آخر نسخة قبل ' + ar(days) + (days === 1 ? ' يوم' : ' أيام') + '.';
    }
    return '<div class="card" id="x26-backup" style="margin-top:14px;display:flex;gap:12px;align-items:center">' +
      '<div><div class="h3">نسخة احتياطية</div><div class="sub">' + esc(line) + '</div></div>' +
      '<button class="btn btn-sm" data-action="nav" data-to="#/backup" style="margin-inline-start:auto">افتح</button></div>';
  }

  /* ---------- 5. offline, said plainly ---------- */
  var offFlag = false;
  function offlineChip() {
    var on = offFlag || !navigator.onLine;
    var c = el('x26-offline');
    if (!on) { if (c) c.remove(); return; }
    if (c) return;
    c = document.createElement('div');
    c.id = 'x26-offline';
    c.textContent = 'بدون إنترنت — المصحف والصفحات المحفوظة شغالة';
    c.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:9999;background:#244B69;color:#fff;' +
      'font:600 12px/1 Cairo,system-ui,sans-serif;text-align:center;padding:6px 10px;padding-top:calc(6px + env(safe-area-inset-top,0px))';
    document.body.appendChild(c);
  }

  /* ---------- 6. the searches he made before ---------- */
  function recentSearches() {
    var box = el('mx-q');
    if (!box || el('x26-recent')) return;
    var list = store('mihrabi.searches') || [];
    if (!list.length) return;
    var chips = list.slice(0, 6).map(function (q) {
      return '<button class="chip" data-x26="search" data-q="' + esc(q) + '">' + esc(q) + '</button>';
    }).join(' ');
    var d = document.createElement('div');
    d.id = 'x26-recent';
    d.innerHTML = '<div class="sub" style="margin:12px 2px 6px">آخر عمليات البحث</div><div class="rowflex" style="gap:6px;flex-wrap:wrap">' + chips +
      ' <button class="chip" data-x26="clear-searches">مسح</button></div>';
    box.parentNode.insertBefore(d, box.nextSibling);
  }

  /* ---------- 7. copy a dhikr ---------- */
  function azkarCopy() {
    var root = document.querySelector('#app .view');
    if (!root || el('x26-azk')) return;
    var cards = root.querySelectorAll('.zikr-card, .azk-card, .card');
    if (!cards.length) return;
    var mark = document.createElement('div');
    mark.id = 'x26-azk';
    mark.style.display = 'none';
    root.appendChild(mark);
    Array.prototype.forEach.call(cards, function (c2) {
      var t = (c2.innerText || '').trim();
      if (t.length < 20) return;
      var b = document.createElement('button');
      b.className = 'btn btn-sm btn-ghost';
      b.textContent = 'نسخ الذكر';
      b.style.marginTop = '8px';
      b.setAttribute('data-x26', 'copy-dhikr');
      b.setAttribute('data-txt', t.slice(0, 900));
      c2.appendChild(b);
    });
  }

  /* ---------- 8. an event into the phone's calendar ---------- */
  function icsButton() {
    var root = document.querySelector('#app .view');
    if (!root || el('x26-ics')) return;
    var list = [];
    try { list = M().mxEvents ? M().mxEvents() : []; } catch (e) { list = []; }
    if (!list.length) return;
    var mark = document.createElement('div'); mark.id = 'x26-ics'; mark.style.display = 'none'; root.appendChild(mark);
    var rows = root.querySelectorAll('.rowflex');
    Array.prototype.forEach.call(rows, function (r, i) {
      var ev = list[i];
      if (!ev) return;
      var d = ev.date instanceof Date ? ev.date : new Date(ev.date);
      if (isNaN(d.getTime())) return;
      var b = document.createElement('button');
      b.className = 'btn btn-sm btn-ghost';
      b.textContent = 'أضف للتقويم';
      b.style.margin = '6px 0 0';
      b.setAttribute('data-x26', 'ics');
      b.setAttribute('data-title', (ev.ar || ev.en || 'مناسبة'));
      b.setAttribute('data-day', d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'));
      r.appendChild(b);
    });
  }
  function downloadIcs(title, day) {
    var d = day.replace(/-/g, '');
    var body = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//MIHRABI//AR//EN\r\nBEGIN:VEVENT\r\n' +
      'UID:' + d + '-' + Math.random().toString(36).slice(2) + '@mihrabi\r\n' +
      'DTSTAMP:' + d + 'T090000Z\r\nDTSTART;VALUE=DATE:' + d + '\r\nDTEND;VALUE=DATE:' + d + '\r\n' +
      'SUMMARY:' + title.replace(/[\r\n,;]/g, ' ') + '\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n';
    var a = document.createElement('a');
    a.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(body);
    a.download = 'mihrabi-' + d + '.ics';
    document.body.appendChild(a); a.click(); a.remove();
    toast('الملف اتنزّل — افتحه يضيف المناسبة لتقويمك');
  }

  /* ---------- 9. the nisab in his own money, from the day's gram price ---------- */
  function fmtMoney(n) {
    try { return new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 2 }).format(n); }
    catch (e) { return String(Math.round(n * 100) / 100); }
  }
  function nisabLine() {
    var out = el('x26-nisab'); if (!out) return;
    var g = parseFloat((el('x26-gp') || {}).value || '') || 0;
    var s = parseFloat((el('x26-sp') || {}).value || '') || 0;
    var cur = el('z-cur'); var code = cur ? cur.value : 'EGP';
    var parts = [];
    if (g > 0) parts.push('نصاب الذهب (٨٥ جرام): <b>' + fmtMoney(85 * g) + ' ' + esc(code) + '</b>');
    if (s > 0) parts.push('نصاب الفضة (٥٩٥ جرام): <b>' + fmtMoney(595 * s) + ' ' + esc(code) + '</b>');
    out.innerHTML = parts.length ? parts.join('<br>') : 'لسه مفيش سعر — اكتب سعر الجرام فوق.';
  }
  function zakatNisab() {
    var root = document.querySelector('#app .view');
    if (!root || el('x26-zak')) return;
    var saved = store('mihrabi.gramPrice') || {};
    var mark = document.createElement('div'); mark.id = 'x26-zak';
    mark.innerHTML = '<div class="card" style="margin-top:14px">' +
      '<div class="h3">النصاب بعملتك</div>' +
      '<div class="sub">اكتب سعر جرام الذهب أو الفضة النهارده، والتطبيق يقولك النصاب بعملتك.</div>' +
      '<div class="rowflex" style="gap:10px;margin-top:10px;flex-wrap:wrap">' +
        '<label class="sub" style="display:flex;gap:6px;align-items:center">الذهب <input id="x26-gp" class="input" inputmode="decimal" style="width:90px;text-align:center" value="' + esc(saved.g || '') + '" placeholder="0"></label>' +
        '<label class="sub" style="display:flex;gap:6px;align-items:center">الفضة <input id="x26-sp" class="input" inputmode="decimal" style="width:90px;text-align:center" value="' + esc(saved.s || '') + '" placeholder="0"></label>' +
      '</div>' +
      '<div id="x26-nisab" class="sub" style="margin-top:10px;line-height:2"></div>' +
      '</div>';
    var cash = el('z-cash');
    var host = cash ? (cash.closest('.card') || cash.parentNode) : null;
    if (host && host.parentNode) host.parentNode.insertBefore(mark, host.nextSibling);
    else root.appendChild(mark);
    nisabLine();
  }

  /* ---------- 10. tell someone about the app ---------- */
  function shareApp() {
    var v = document.querySelector('#app .view');
    if (!v || el('x26-share')) return;
    var b = document.createElement('button');
    b.id = 'x26-share';
    b.className = 'btn btn-ghost';
    b.textContent = 'شارك التطبيق';
    b.style.margin = '14px 2px 0';
    b.setAttribute('data-x26', 'share-app');
    v.appendChild(b);
  }

  /* ---------- one place that decides what goes where ---------- */
  var last = '';
  function apply() {
    if (!M() || !M().views) return;
    var r = route();
    var key = r + ':' + (location.hash || '');
    if (key === last) { offlineChip(); return; }
    last = key;
    offlineChip();
    if (r === 'home') {
      var host = document.querySelector('#app .view');
      if (host && !el('x26-khatma')) {
        var wrap = document.createElement('div');
        wrap.id = 'x26-block';
        wrap.innerHTML = khatmaCard() + wirdRing() + weekStrip() + backupCard();
        var anchor = el('zikr-home-card');
        if (anchor && anchor.parentNode) {
          while (wrap.firstChild) anchor.parentNode.insertBefore(wrap.firstChild, anchor.nextSibling);
        } else {
          while (wrap.firstChild) host.appendChild(wrap.firstChild);
        }
      }
    }
    if (r === 'search') recentSearches();
    if (r === 'azkar' || r === 'azkarCat') azkarCopy();
    if (r === 'mxEvents' || r === 'events') icsButton();
    if (r === 'zakat') zakatNisab();
    if (r === 'more' || r === 'settings') shareApp();
  }

  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-x26]') : null;
    if (!t) return;
    var a = t.getAttribute('data-x26');
    if (a === 'search') {
      var q = el('mx-q'); if (q) { q.value = t.getAttribute('data-q'); q.dispatchEvent(new Event('input', { bubbles: true })); }
      return;
    }
    if (a === 'clear-searches') { store('mihrabi.searches', []); var d = el('x26-recent'); if (d) d.remove(); last = ''; apply(); return; }
    if (a === 'copy-dhikr') {
      var txt = t.getAttribute('data-txt') || '';
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { toast('اتنسخ الذكر'); }, function () { toast('تعذر النسخ'); });
      else toast('تعذر النسخ');
      return;
    }
    if (a === 'ics') { downloadIcs(t.getAttribute('data-title') || 'مناسبة', t.getAttribute('data-day') || ''); return; }
    if (a === 'share-app') {
      var url = location.href.split('#')[0];
      if (navigator.share) navigator.share({ title: 'محرابي', url: url }).catch(function () { });
      else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { toast('اتنسخ رابط التطبيق'); });
      return;
    }
  }, true);

  /* the search box remembers what he looked for */
  document.addEventListener('input', function (e) {
    if (!e.target) return;
    if (e.target.id === 'x26-gp' || e.target.id === 'x26-sp') {
      var sv = store('mihrabi.gramPrice') || {};
      if (e.target.id === 'x26-gp') sv.g = e.target.value; else sv.s = e.target.value;
      store('mihrabi.gramPrice', sv);
      nisabLine();
      return;
    }
    if (e.target.id !== 'mx-q') return;
    var q = (e.target.value || '').trim();
    if (q.length < 3) return;
    clearTimeout(window.__x26t);
    window.__x26t = setTimeout(function () {
      var list = store('mihrabi.searches') || [];
      list = [q].concat(list.filter(function (x) { return x !== q; })).slice(0, 8);
      store('mihrabi.searches', list);
    }, 900);
  }, true);

  /* the backup view writes the date when he exports */
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-action="bk-export"], [data-action="backup-export"]') : null;
    if (t) store('mihrabi.backupAt', Date.now());
  }, true);

  window.addEventListener('online', function () { offFlag = false; offlineChip(); });
  window.addEventListener('offline', function () { offFlag = true; offlineChip(); });

  var tries = 0;
  (function boot() {
    if (!M() || !M().views) { if (tries++ < 200) setTimeout(boot, 150); return; }
    apply();
    setInterval(apply, 700);
  })();
})();
