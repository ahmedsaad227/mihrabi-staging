/* improve23.js - second daily batch. Every block is independent and only touches the screen it names. */
(function () {
  'use strict';
  function ar() { return window.MIH && MIH.isAr && MIH.isAr(); }
  function L(a, b) { return ar() ? a : b; }
  function btn(label, fn, extra) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.style.cssText = 'padding:8px 12px;border-radius:11px;border:1px solid var(--line);background:var(--bg-2);color:var(--ink);font:inherit;font-size:12.5px' + (extra || '');
    b.textContent = label;
    b.addEventListener('click', fn);
    return b;
  }
  function toast(m) { try { if (window.MIH && MIH.toast) MIH.toast(m); } catch (e) { } }
  function copy(txt, okMsg) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () { toast(okMsg); }, function () { toast(L('معرفناش ننسخ', 'Could not copy')); });
      } else {
        var ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select();
        document.execCommand('copy'); ta.remove(); toast(okMsg);
      }
    } catch (e) { toast(L('معرفناش ننسخ', 'Could not copy')); }
  }
  function anchor(before, el) { if (before && before.parentNode) before.parentNode.insertBefore(el, before); }

  /* 1. صلاتي: زر واحد يسجل الخمس في وقتها */
  function trackerAll() {
    if ((location.hash || '').indexOf('#/tracker') !== 0) return;
    var view = document.querySelector('.view'); if (!view) return;
    if (document.getElementById('mih-trk-all')) return;
    var rows = view.querySelectorAll('[data-action="prayer-set"]');
    if (rows.length < 5) return;
    var box = document.createElement('div');
    box.id = 'mih-trk-all';
    box.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 2px';
    box.appendChild(btn(L('صليت الخمس النهاردة', 'Mark all five today'), function () {
      /* the screen repaints after every mark, so the buttons are looked up again for each prayer */
      var i = 0;
      (function step() {
        if (i >= 5) { toast(L('اتسجل الخمس في وقتها', 'All five marked on time')); return; }
        var now = document.querySelectorAll('[data-action="prayer-set"]');
        var target = now[i * 3];
        i++;
        if (target) target.click();
        setTimeout(step, 220);
      })();
    }, ';font-weight:600'));
    var head = view.querySelector('.section-head');
    if (head && head.nextSibling) view.insertBefore(box, head.nextSibling); else view.insertBefore(box, view.firstChild);
  }

  /* 2. صلاتي: تصدير السجل CSV */
  function trackerCsv() {
    if ((location.hash || '').indexOf('#/tracker') !== 0) return;
    var box = document.getElementById('mih-trk-all'); if (!box || document.getElementById('mih-trk-csv')) return;
    var csvBtn = btn(L('صدّر السجل (CSV)', 'Export the log (CSV)'), function () {
      try {
        var st = MIH.state || {}; var log = st.prayerLog || st.trk || null;
        var rows = [['date', 'fajr', 'dhuhr', 'asr', 'maghrib', 'isha']];
        if (log && typeof log === 'object') {
          Object.keys(log).sort().forEach(function (d) {
            var v = log[d] || {};
            rows.push([d, v.fajr || '', v.dhuhr || '', v.asr || '', v.maghrib || '', v.isha || '']);
          });
        }
        if (rows.length === 1) { toast(L('مفيش سجل لتصديره بعد', 'No log to export yet')); return; }
        var csv = rows.map(function (r) { return r.join(','); }).join('\n');
        var blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a'); a.href = url; a.download = 'mihrabi-prayers.csv';
        document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1200);
        toast(L('اتعمل ملف السجل', 'The log file is ready'));
      } catch (e) { toast(L('معرفناش نصدّر الملف', 'Could not export')); }
    });
    csvBtn.id = 'mih-trk-csv';
    box.appendChild(csvBtn);
  }

  /* 10. صلاتي: انسخ ملخص الأسبوع */
  function trackerCopy() {
    if ((location.hash || '').indexOf('#/tracker') !== 0) return;
    var box = document.getElementById('mih-trk-all'); if (!box || document.getElementById('mih-trk-copy')) return;
    var b = btn(L('انسخ ملخصي', 'Copy my summary'), function () {
      var view = document.querySelector('.view');
      var lines = [];
      view.querySelectorAll('.rowflex, .md-row').forEach(function (r) {
        var t = (r.textContent || '').replace(/\s+/g, ' ').trim();
        if (t) lines.push(t);
      });
      if (!lines.length) { toast(L('مفيش بيانات لنسخها', 'Nothing to copy yet')); return; }
      copy(lines.slice(0, 12).join('\n'), L('اتنسخ الملخص', 'Summary copied'));
    });
    b.id = 'mih-trk-copy';
    box.appendChild(b);
  }

  /* 3. النوافل: سجل النهاردة كله */
  function nawafilAll() {
    if ((location.hash || '').indexOf('#/nawafil') !== 0) return;
    var view = document.querySelector('.view'); if (!view || document.getElementById('mih-nw-all')) return;
    var btns = view.querySelectorAll('button');
    if (!btns.length) return;
    var box = document.createElement('div');
    box.id = 'mih-nw-all';
    box.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 2px';
    box.appendChild(btn(L('سجلت النهاردة كله', 'Mark all today'), function () {
      var n = 0;
      for (var i = 0; i < btns.length; i++) {
        var t = (btns[i].textContent || '').trim();
        if (/^[٠-٩0-9]+\/|^\+/.test(t) || btns[i].hasAttribute('data-action')) { btns[i].click(); n++; if (n > 6) break; }
      }
      toast(L('اتسجل النهاردة', 'Today is marked'));
    }));
    var head = view.querySelector('.section-head');
    if (head) anchor(head.nextSibling, box); else view.insertBefore(box, view.firstChild);
  }

  /* 4. القبلة: انسخ الدرجة */
  function qiblaCopy() {
    if ((location.hash || '').indexOf('#/qibla') !== 0) return;
    var view = document.querySelector('.view'); if (!view || document.getElementById('mih-qb-copy')) return;
    var badge = view.querySelector('.badge.num') || view.querySelector('.badge');
    if (!badge) return;
    var box = document.createElement('div');
    box.id = 'mih-qb-copy';
    box.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 2px';
    box.appendChild(btn(L('انسخ درجة القبلة', 'Copy the qibla bearing'), function () {
      copy(badge.textContent.trim(), L('اتنسخت الدرجة', 'Bearing copied'));
    }));
    anchor(badge, box);
  }

  /* 5. الحديث: فلتر داخل القائمة */
  var hdQ = '';
  function applyHdFilter() {
    var q = hdQ; var items = document.querySelectorAll('.hadith-item');
    var shown = 0;
    for (var i = 0; i < items.length; i++) {
      var hit = !q || norm2(items[i].textContent).indexOf(q) >= 0;
      items[i].style.display = hit ? '' : 'none';
      if (hit) shown++;
    }
    var note = document.getElementById('mih-hd-note');
    if (note) note.textContent = q ? (L('ظاهر ', 'showing ') + shown + L(' من ', ' of ') + items.length) : '';
  }
  function norm2(t) {
    return String(t || '').replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627').replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647');
  }
  function hadithFilter() {
    if ((location.hash || '').indexOf('#/hadith') !== 0) return;
    var host = document.getElementById('hadith-nawawi'); if (!host || document.getElementById('mih-hd-q')) return;
    var box = document.createElement('div');
    box.style.cssText = 'margin:8px 0 4px';
    var inp = document.createElement('input');
    inp.id = 'mih-hd-q'; inp.type = 'search'; inp.autocomplete = 'off';
    inp.placeholder = L('ابحث في نص الأحاديث', 'Search the hadith text');
    inp.style.cssText = 'width:100%;padding:10px 12px;border-radius:12px;border:1px solid var(--line);background:var(--bg-2);color:var(--ink);font:inherit;font-size:14px';
    box.appendChild(inp);
    var note = document.createElement('div');
    note.id = 'mih-hd-note';
    note.className = 'sub'; note.style.cssText = 'margin:6px 2px 0;font-size:12px';
    box.appendChild(note);
    host.parentNode.insertBefore(box, host);
    function norm(t) {
      return String(t || '').replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627').replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647');
    }
    inp.addEventListener('input', function () { hdQ = norm2(this.value).trim(); applyHdFilter(); });
    inp.value = '';
    if (hdQ) { inp.value = hdQ; }
  }

  /* 6. البحث الشامل: زر مسح الخانة */
  function searchClear() {
    var inp = document.getElementById('mx-q'); if (!inp || document.getElementById('mih-mx-clear')) return;
    var b = document.createElement('button');
    b.id = 'mih-mx-clear'; b.type = 'button';
    b.style.cssText = 'margin-top:8px;padding:6px 10px;border-radius:999px;border:1px solid var(--line);background:var(--bg-2);color:var(--ink);font:inherit;font-size:12px';
    b.textContent = L('امسح البحث', 'Clear the search');
    b.addEventListener('click', function () {
      inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true }));
      try { inp.focus(); } catch (e) { }
    });
    inp.parentNode.insertBefore(b, inp.nextSibling);
  }

  /* 7 + 10. المناسبات: نسخ التاريخ + أضف الكل */
  function eventsTools() {
    if ((location.hash || '').indexOf('#/events') !== 0) return;
    var view = document.querySelector('.view'); if (!view) return;
    var list = (MIH.mxEvents ? MIH.mxEvents() : null) || [];
    var rows = view.querySelectorAll('.card .rowflex');
    for (var i = 0; i < rows.length && i < list.length; i++) {
      if (rows[i].querySelector('.mih-ev-copy')) continue;
      var ev = list[i];
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'mih-ev-copy';
      b.style.cssText = 'margin-top:6px;padding:5px 9px;border-radius:9px;border:1px solid var(--line);background:var(--bg-2);color:var(--ink);font:inherit;font-size:11.5px;white-space:nowrap';
      b.textContent = L('انسخ التاريخ', 'Copy date');
      (function (e2) {
        b.addEventListener('click', function () {
          var d = e2.date;
          var txt = (ar() ? e2.ar : e2.en) + ' — ' + d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear();
          copy(txt, L('اتنسخ التاريخ', 'Date copied'));
        });
      })(ev);
      var wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;flex-direction:column;align-items:flex-end;gap:0';
      wrap.appendChild(b);
      rows[i].appendChild(wrap);
    }
    if (!document.getElementById('mih-ev-all')) {
      var box = document.createElement('div');
      box.id = 'mih-ev-all';
      box.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 2px';
      box.appendChild(btn(L('أضف كل المناسبات للتقويم', 'Add every date to the calendar'), function () {
        var n = 0;
        for (var i = 0; i < list.length; i++) { if (MIH.mihIcs) { MIH.mihIcs((ar() ? list[i].ar : list[i].en) + (ar() ? ' (تقديري)' : ' (estimated)'), list[i].date); n++; } }
        toast(L('اتعمل ' + n + ' ملفات تقويم', n + ' calendar files made'));
      }));
      var head = view.querySelector('.section-head');
      if (head) anchor(head.nextSibling, box);
    }
  }

  /* 8. النسخ الاحتياطي: حجم البيانات على الجهاز */
  function backupSize() {
    if ((location.hash || '').indexOf('#/backup') !== 0) return;
    var b = document.querySelector('[data-action="backup-export"]'); if (!b || document.getElementById('mih-bk-size')) return;
    var line = document.createElement('div');
    line.id = 'mih-bk-size'; line.className = 'sub';
    line.style.cssText = 'margin:8px 2px 0;font-size:12.5px';
    line.textContent = L('بحساب حجم بياناتك…', 'Measuring your data…');
    b.parentNode.insertBefore(line, b.nextSibling);
    if (!navigator.storage || !navigator.storage.estimate) { line.textContent = L('المتصفح ده مايدعمش قياس الحجم', 'This browser cannot report the size'); return; }
    navigator.storage.estimate().then(function (e) {
      var mb = function (x) { return Math.round((x || 0) / 1048576 * 10) / 10; };
      line.textContent = L('بياناتك والكاش بياخدوا حوالي ' + mb(e.usage) + ' ميجا من ' + mb(e.quota) + ' ميجا متاحة',
        'Your data and cache take about ' + mb(e.usage) + ' MB of ' + mb(e.quota) + ' MB available');
    }).catch(function () { line.textContent = L('معرفناش نقيس الحجم', 'Could not measure the size'); });
  }

  /* 9. المزيد: آخر الشاشات اللي فتحتها */
  var REC = 'mih.recent.screens.v1';
  var SKIP = { '#/home': 1, '#/more/secPrayer': 1, '#/more/secQuran': 1, '#/more/secDhikr': 1, '#/more/secAudio': 1, '#/more/secTools': 1 };
  function recRead() { try { var a = JSON.parse(localStorage.getItem(REC) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function recWrite(a) { try { localStorage.setItem(REC, JSON.stringify(a.slice(0, 4))); } catch (e) { } }
  function recTrack() {
    var h = location.hash || '#/home';
    if (SKIP[h] || h.indexOf('#/more') === 0 || h.indexOf('mushaf') >= 0) return;
    var title = '';
    var h1 = document.querySelector('.view .h1');
    if (h1) title = h1.textContent.trim().slice(0, 40);
    if (!title) return;
    var a = recRead().filter(function (x) { return x.h !== h; });
    a.unshift({ h: h, t: title });
    recWrite(a);
  }
  function recentRow() {
    if ((location.hash || '').indexOf('#/more') !== 0) return;
    var grid = document.querySelector('.more-grid'); if (!grid || document.getElementById('mih-recent-screens')) return;
    var a = recRead(); if (!a.length) return;
    var box = document.createElement('div');
    box.id = 'mih-recent-screens';
    box.style.cssText = 'margin:10px 0 2px';
    var lab = document.createElement('div');
    lab.className = 'sub'; lab.style.cssText = 'font-size:11.5px;margin:0 2px 6px';
    lab.textContent = L('آخر اللي فتحته', 'Recently opened');
    box.appendChild(lab);
    var row = document.createElement('div');
    row.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px';
    a.forEach(function (x) {
      var b = btn(x.t, function () { location.hash = x.h; });
      b.className = 'chip';
      row.appendChild(b);
    });
    box.appendChild(row);
    var head = document.querySelector('.more-tabs');
    if (head) anchor(head, box);
  }

  function after() {
    try { trackerAll(); } catch (e) { } try { trackerCsv(); } catch (e) { } try { trackerCopy(); } catch (e) { } try { nawafilAll(); } catch (e) { }
    try { qiblaCopy(); } catch (e) { } try { hadithFilter(); } catch (e) { } try { searchClear(); } catch (e) { }
    try { eventsTools(); } catch (e) { } try { backupSize(); } catch (e) { } try { recentRow(); } catch (e) { }
    try { recTrack(); } catch (e) { }
  }
  function install() {
    if (!window.MIH || !MIH.render) { setTimeout(install, 250); return; }
    if (MIH.render.__impr23) return;
    var r = MIH.render;
    var w = function () { var out = r.apply(this, arguments); after(); return out; };
    w.__impr23 = 1; MIH.render = w;
    after();
  }
  if (document.readyState === 'complete') setTimeout(install, 0);
  else window.addEventListener('load', function () { setTimeout(install, 0); });
  setInterval(after, 900);
})();
