/* improve22.js - local additions, 22 Dec 2026. Two independent bits, each installs itself. */
(function () {
  'use strict';
  var Q = '';

  function norm(s) {
    return String(s || '')
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/\s+/g, ' ').trim().toLowerCase();
  }

  /* ---------- 1. المزيد: filter box over the tool tiles ---------- */
  function applyFilter() {
    var grid = document.querySelector('.more-grid');
    if (!grid) return;
    var tiles = grid.querySelectorAll('.more-tile');
    var q = norm(Q), shown = 0;
    for (var i = 0; i < tiles.length; i++) {
      var hit = !q || norm(tiles[i].textContent).indexOf(q) >= 0;
      tiles[i].style.display = hit ? '' : 'none';
      if (hit) shown++;
    }
    var empty = document.getElementById('mih-more-empty');
    if (!empty) {
      empty = document.createElement('div');
      empty.id = 'mih-more-empty';
      empty.className = 'note';
      empty.style.marginTop = '10px';
      empty.innerHTML = '<svg><use href="#i-info"/></svg><span></span>';
      grid.parentNode.insertBefore(empty, grid.nextSibling);
    }
    empty.style.display = (q && !shown) ? '' : 'none';
    var sp = empty.querySelector('span');
    if (sp) sp.textContent = MIH.isAr() ? 'مفيش أداة بالاسم ده في القسم الحالي — جرّب قسم تاني فوق.' : 'No tool by that name in this section - try another tab above.';
  }

  function moreAfter() {
    var h = location.hash || '';
    if (h.indexOf('#/more') !== 0) return;
    var tabs = document.querySelector('.more-tabs');
    if (!tabs) return;
    var box = document.getElementById('mih-more-filter');
    if (!box) {
      box = document.createElement('div');
      box.id = 'mih-more-filter';
      box.style.cssText = 'margin:10px 0 2px';
      var inp = document.createElement('input');
      inp.id = 'mih-more-q';
      inp.type = 'search';
      inp.autocomplete = 'off';
      inp.setAttribute('placeholder', MIH.isAr() ? 'ابحث في الأدوات' : 'Search the tools');
      inp.setAttribute('aria-label', MIH.isAr() ? 'بحث في الأدوات' : 'Search the tools');
      inp.className = 'field';
      inp.style.cssText = 'width:100%;padding:10px 12px;border-radius:12px;border:1px solid var(--line);background:var(--bg-2);color:var(--ink);font:inherit;font-size:14px';
      inp.value = Q;
      inp.addEventListener('input', function () { Q = this.value; applyFilter(); });
      box.appendChild(inp);
      tabs.parentNode.insertBefore(box, tabs);
    } else {
      var i2 = box.querySelector('input');
      if (i2 && i2.value !== Q) i2.value = Q;
    }
    applyFilter();
  }

  /* ---------- 2. المناسبات: add an event to the phone calendar (.ics) ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function icsDay(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function icsText(s) { return String(s || '').replace(/[\\;,]/g, function (m) { return '\\' + m; }).replace(/\n/g, '\\n'); }
  function buildICS(name, date, desc) {
    var end = new Date(date.getTime()); end.setDate(end.getDate() + 1);
    var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MIHRABI//AR//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      'UID:' + icsDay(date) + '-' + Math.abs(name.length * 7919) + '@mihrabi', 'DTSTAMP:' + stamp,
      'DTSTART;VALUE=DATE:' + icsDay(date), 'DTEND;VALUE=DATE:' + icsDay(end),
      'SUMMARY:' + icsText(name), 'STATUS:TENTATIVE'];
    if (desc) lines.push('DESCRIPTION:' + icsText(desc));
    lines.push('TRANSP:TRANSPARENT', 'END:VEVENT', 'END:VCALENDAR', '');
    return lines.join('\r\n');
  }
  function saveICS(name, date) {
    try {
      var desc = MIH.isAr()
        ? 'تاريخ تقديري بحسب تقويم أم القرى، ويتأكد بالرؤية الشرعية، وليس موعدا نهائيا.'
        : 'Estimated date by the Umm al-Qura calendar - confirm by sighting; not a final date.';
      var blob = new Blob([buildICS(name, date, desc)], { type: 'text/calendar;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = 'mihrabi-' + icsDay(date) + '.ics';
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
      if (MIH.toast) MIH.toast(MIH.isAr() ? 'اتعمل ملف التقويم — افتحه يضيف المناسبة' : 'Calendar file made - open it to add the date');
    } catch (e) {
      if (MIH.toast) MIH.toast(MIH.isAr() ? 'تعذر إنشاء ملف التقويم' : 'Could not make the calendar file');
    }
  }
  try { MIH.mihIcs = saveICS; } catch (e) { }
  function eventsAfter() {
    var h = location.hash || '';
    if (h.indexOf('#/events') !== 0) return;
    var list = MIH.mxEvents ? MIH.mxEvents() : null;
    if (!list || !list.length) return;
    var rows = document.querySelectorAll('.view .card .rowflex');
    for (var i = 0; i < rows.length && i < list.length; i++) {
      var row = rows[i];
      if (row.querySelector('.mih-ics')) continue;
      var ev = list[i];
      var b = document.createElement('button');
      b.className = 'mih-ics';
      b.type = 'button';
      b.style.cssText = 'margin-top:6px;padding:6px 10px;border-radius:10px;border:1px solid var(--line);background:var(--bg-2);color:var(--ink);font:inherit;font-size:12px;white-space:nowrap';
      b.textContent = MIH.isAr() ? 'أضف للتقويم' : 'Add to calendar';
      (function (ev2) {
        b.addEventListener('click', function () {
          var nm = (MIH.isAr() ? ev2.ar : ev2.en) + (MIH.isAr() ? ' (تقديري)' : ' (estimated)');
          saveICS(nm, ev2.date);
        });
      })(ev);
      var holder = row.lastElementChild;
      var wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;flex-direction:column;align-items:flex-end;gap:0';
      wrap.appendChild(b);
      row.appendChild(wrap);
    }
  }


  /* ---------- 3. البحث الشامل: آخر ما بحثت عنه ---------- */
  var RQ = 'mih.recentq.v1';
  function rqRead() {
    try { var a = JSON.parse(window.localStorage.getItem(RQ) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function rqWrite(a) { try { window.localStorage.setItem(RQ, JSON.stringify(a.slice(0, 6))); } catch (e) { } }
  var rqT = null;
  function rqSave(q) {
    q = String(q || '').trim();
    if (q.length < 2) return;
    var a = rqRead().filter(function (x) { return x !== q; });
    a.unshift(q); rqWrite(a);
    rqPaint();
  }
  function rqPaint() {
    var inp = document.getElementById('mx-q');
    if (!inp) return;
    var a = rqRead();
    var box = document.getElementById('mih-recent');
    if (!a.length) { if (box) box.remove(); return; }
    if (!box) {
      box = document.createElement('div');
      box.id = 'mih-recent';
      box.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-top:8px';
      inp.parentNode.insertBefore(box, inp.nextSibling);
    }
    box.innerHTML = '';
    var lab = document.createElement('span');
    lab.style.cssText = 'font-size:11.5px;opacity:.7;align-self:center';
    lab.textContent = MIH.isAr() ? 'آخر بحث:' : 'Recent:';
    box.appendChild(lab);
    a.forEach(function (q) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.style.cssText = 'padding:6px 10px;border-radius:999px;border:1px solid var(--line);background:var(--bg-2);color:var(--ink);font:inherit;font-size:12px';
      b.textContent = q;
      b.addEventListener('click', function () {
        var i2 = document.getElementById('mx-q'); if (!i2) return;
        i2.value = q; i2.dispatchEvent(new Event('input', { bubbles: true }));
        try { i2.focus(); } catch (e) { }
      });
      box.appendChild(b);
    });
  }
  function searchAfter() {
    var inp = document.getElementById('mx-q');
    if (!inp) return;
    rqPaint();
    if (!inp.__rq) {
      inp.__rq = 1;
      inp.addEventListener('input', function () {
        var v = this.value; clearTimeout(rqT); rqT = setTimeout(function () { rqSave(v); }, 900);
      });
    }
  }

  /* ---------- 4. زر "أعلى" في الشاشات الطويلة ---------- */
  function topBtn() {
    var h = location.hash || '';
    var b = document.getElementById('mih-top');
    if (h.indexOf('mushaf') >= 0 || h.indexOf('#/quran') === 0) { if (b) b.style.display = 'none'; return; }
    if (!b) {
      b = document.createElement('button');
      b.id = 'mih-top';
      b.type = 'button';
      b.setAttribute('aria-label', MIH.isAr() ? 'أعلى الصفحة' : 'Back to top');
      b.innerHTML = '↑';
      b.style.cssText = 'position:fixed;left:14px;bottom:86px;z-index:40;width:40px;height:40px;border-radius:50%;' +
        'border:1px solid var(--line);background:var(--surface);color:var(--ink);font-size:18px;line-height:1;' +
        'box-shadow:0 4px 14px rgba(0,0,0,.22);display:none';
      b.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
      document.body.appendChild(b);
      window.addEventListener('scroll', paintTop, { passive: true });
    }
    paintTop();
  }
  function paintTop() {
    var b = document.getElementById('mih-top');
    if (!b) return;
    b.style.display = (window.scrollY > 420) ? 'block' : 'none';
  }

  /* ---------- 5. الحديث: كمل من آخر حديث فتحته ---------- */
  var HQ = 'mih.hadith.last.v1';
  function hqGet() { try { return parseInt(window.localStorage.getItem(HQ) || '-1', 10); } catch (e) { return -1; } }
  function hqSet(i) { try { window.localStorage.setItem(HQ, String(i)); } catch (e) { } }
  document.addEventListener('toggle', function (e) {
    var d = e.target;
    if (!d || !d.classList || !d.classList.contains('hadith-item') || !d.open) return;
    var all = document.querySelectorAll('.hadith-item');
    for (var i = 0; i < all.length; i++) if (all[i] === d) { hqSet(i); break; }
  }, true);
  function hadithAfter() {
    if ((location.hash || '').indexOf('#/hadith') !== 0) return;
    var all = document.querySelectorAll('.hadith-item');
    if (!all.length) return;
    var last = hqGet();
    var view = all[0].closest('.view') || all[0].parentNode.parentNode;
    if (last >= 0 && last < all.length) {
      var chip = document.getElementById('mih-hd-resume');
      if (!chip) {
        chip = document.createElement('button');
        chip.id = 'mih-hd-resume';
        chip.type = 'button';
        chip.style.cssText = 'display:block;width:100%;text-align:center;margin:10px 0 2px;padding:10px;border-radius:12px;border:1px solid var(--line);background:var(--bg-2);color:var(--ink);font:inherit;font-size:13px';
        var head = view.querySelector('.section-head');
        if (head && head.parentNode) head.parentNode.insertBefore(chip, head.nextSibling);
      }
      chip.textContent = MIH.isAr() ? ('كمل من الحديث رقم ' + (last + 1)) : ('Resume at hadith #' + (last + 1));
      chip.onclick = function () {
        var el = document.querySelectorAll('.hadith-item')[last];
        if (!el) return;
        el.open = true;
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      };
    }
  }


  /* ---------- 6. النسخ الاحتياطي: عمر آخر نسخة ---------- */
  var BQ = 'mih.bk.last.v1';
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-action="backup-export"]') : null;
    if (!b) return;
    try { window.localStorage.setItem(BQ, String(Date.now())); } catch (err) { }
    setTimeout(backupAfter, 400);
  }, true);
  function backupAfter() {
    if ((location.hash || '').indexOf('#/backup') !== 0) return;
    var btn = document.querySelector('[data-action="backup-export"]');
    if (!btn) return;
    var line = document.getElementById('mih-bk-age');
    if (!line) {
      line = document.createElement('div');
      line.id = 'mih-bk-age';
      line.className = 'sub';
      line.style.cssText = 'margin:8px 2px 0;font-size:12.5px';
      btn.parentNode.insertBefore(line, btn.nextSibling);
    }
    var last = 0;
    try { last = parseInt(window.localStorage.getItem(BQ) || '0', 10); } catch (e) { }
    var ar = MIH.isAr();
    if (!last) { line.textContent = ar ? 'لسه ما عملتش نسخة على الجهاز ده.' : 'No backup made on this device yet.'; return; }
    var days = Math.floor((Date.now() - last) / 86400000);
    var when = days <= 0 ? (ar ? 'النهاردة' : 'today') : (ar ? ('منذ ' + days + (days === 1 ? ' يوم' : ' يوم')) : ('days ago: ' + days));
    line.textContent = (ar ? 'آخر نسخة: ' : 'Last backup: ') + when;
    if (days >= 30) line.style.color = 'var(--gold, #D8B45A)';
  }

  /* ---------- 7. شريط التبويب يستخبى مع النزول ويرجع مع الطلوع ---------- */
  var lastY = 0;
  function barAuto() {
    var h = location.hash || '';
    var bar = document.getElementById('nav') || document.querySelector('.nav, .tabbar');
    if (!bar) return;
    if (h.indexOf('mushaf') >= 0 || h.indexOf('#/quran') === 0) { bar.style.transform = ''; return; }
    var y = window.scrollY || 0;
    if (y > lastY + 6 && y > 220) bar.style.transform = 'translateY(110%)';
    else if (y < lastY - 6) bar.style.transform = '';
    bar.style.transition = 'transform .22s ease';
    lastY = y;
  }

  /* ---------- 8. الحديث: افتح الكل / اقفل الكل ---------- */
  function hadithAll() {
    if ((location.hash || '').indexOf('#/hadith') !== 0) return;
    var all = document.querySelectorAll('.hadith-item');
    if (!all.length) return;
    var host = document.getElementById('hadith-nawawi');
    if (!host) return;
    var bar = document.getElementById('mih-hd-all');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'mih-hd-all';
      bar.style.cssText = 'display:flex;gap:8px;margin:6px 0 2px';
      var mk = function (txt, open) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip';
        b.style.cssText = 'flex:1;padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:var(--bg-2);color:var(--ink);font:inherit;font-size:12.5px';
        b.textContent = txt;
        b.addEventListener('click', function () {
          var items = document.querySelectorAll('.hadith-item');
          for (var i = 0; i < items.length; i++) items[i].open = open;
        });
        return b;
      };
      bar.appendChild(mk(MIH.isAr() ? 'افتح الكل' : 'Open all', true));
      bar.appendChild(mk(MIH.isAr() ? 'اقفل الكل' : 'Close all', false));
      host.parentNode.insertBefore(bar, host);
    }
  }

  /* ---------- 9. رجوع للشاشة يرجّعك لنفس مكان التمرير ---------- */
  var SY = 'mih.scroll.v1';
  function syRead() { try { return JSON.parse(window.localStorage.getItem(SY) || '{}') || {}; } catch (e) { return {}; } }
  function syWrite(o) { try { window.localStorage.setItem(SY, JSON.stringify(o)); } catch (e) { } }
  var syLast = '', syT = null;
  function syRemember() {
    var h = location.hash || '#/home';
    if (h.indexOf('mushaf') >= 0 || h.indexOf('#/quran') === 0 || h.indexOf('#/home') === 0) return;
    var y = window.scrollY || 0;
    var o = syRead();
    if (y > 120) o[h] = y; else delete o[h];
    syWrite(o);
  }
  function scrollTrack() {
    var h = location.hash || '#/home';
    syLast = h;
    if (h.indexOf('mushaf') >= 0 || h.indexOf('#/quran') === 0 || h.indexOf('#/home') === 0) return;
    var o2 = syRead();
    var want = o2[h];
    if (want && Math.abs((window.scrollY || 0) - want) > 40) {
      var tries = [80, 300, 700];
      tries.forEach(function (ms) {
        setTimeout(function () {
          if (location.hash === h && Math.abs((window.scrollY || 0) - want) > 40) window.scrollTo(0, want);
        }, ms);
      });
    }
  }

  window.addEventListener('scroll', function(){ try{barAuto();}catch(e){} clearTimeout(syT); syT=setTimeout(function(){try{syRemember();}catch(e){}},200); }, {passive:true});
  window.addEventListener('hashchange', function(){ try{scrollTrack();}catch(e){} });

  /* ---------- 10. الزكاة: سجل آخر الحسابات ---------- */
  var ZQ = 'mih.zak.hist.v1';
  function zRead() { try { var a = JSON.parse(window.localStorage.getItem(ZQ) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function zWrite(a) { try { window.localStorage.setItem(ZQ, JSON.stringify(a.slice(0, 5))); } catch (e) { } }
  function zakatAfter() {
    if ((location.hash || '').indexOf('#/zakat') !== 0) return;
    var out = document.getElementById('z-out');
    if (!out) return;
    var btn = document.getElementById('mih-zak-save');
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'mih-zak-save';
      btn.type = 'button';
      btn.style.cssText = 'width:100%;margin:10px 0 0;padding:10px;border-radius:12px;border:1px solid var(--line);background:var(--bg-2);color:var(--ink);font:inherit;font-size:13px';
      btn.textContent = MIH.isAr() ? 'احفظ الحساب في السجل' : 'Save this calculation';
      btn.addEventListener('click', function () {
        var rows = out.querySelectorAll('.rowflex');
        if (!rows.length) return;
        var net = rows[0].querySelector('b') ? rows[0].querySelector('b').textContent.trim() : '';
        var last = rows[rows.length - 1].querySelector('b') ? rows[rows.length - 1].querySelector('b').textContent.trim() : '';
        var a = zRead();
        a.unshift({ t: Date.now(), net: net, due: last });
        zWrite(a);
        if (MIH.toast) MIH.toast(MIH.isAr() ? 'اتحفظ في السجل' : 'Saved to the log');
        zakatAfter();
      });
      out.parentNode.insertBefore(btn, out.nextSibling);
    }
    var host = document.getElementById('mih-zak-hist');
    if (!host) {
      host = document.createElement('div');
      host.id = 'mih-zak-hist';
      host.style.cssText = 'margin-top:10px';
      btn.parentNode.insertBefore(host, btn.nextSibling);
    }
    var a2 = zRead();
    if (!a2.length) { host.innerHTML = ''; return; }
    var ar = MIH.isAr();
    var h = '<div class="card"><div class="sub" style="margin-bottom:6px">' + (ar ? 'سجل الحسابات' : 'Saved calculations') + '</div>';
    a2.forEach(function (r) {
      var d = new Date(r.t);
      var ds = d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear();
      h += '<div class="rowflex" style="justify-content:space-between;align-items:flex-start;gap:10px;margin:7px 0;font-size:12.5px">' +
        '<span class="num" dir="ltr" style="opacity:.72;white-space:nowrap">' + ds + '</span>' +
        '<span style="text-align:right;line-height:1.6">' + (ar ? 'الصافي ' : 'net ') + r.net +
        '<br>' + (ar ? 'الزكاة ' : 'due ') + r.due + '</span></div>';
    });
    h += '<button type="button" id="mih-zak-clear" class="chip" style="margin-top:6px;padding:6px 10px;border-radius:10px;border:1px solid var(--line);background:var(--bg-2);color:var(--ink);font:inherit;font-size:12px">' + (ar ? 'امسح السجل' : 'Clear the log') + '</button></div>';
    host.innerHTML = h;
    var cl = document.getElementById('mih-zak-clear');
    if (cl) cl.addEventListener('click', function () { zWrite([]); zakatAfter(); });
  }


  /* ---------- 11. تنزيل المصحف كاملاً (٦٠٤ صفحة) ---------- */
  var PLATE_CACHE = 'mih-plates-v1';
  var PLATE_BASE = 'https://ahmedsaad227.github.io/mihrabi-mushaf-pages/p/';
  var TOTAL_PAGES = 604;
  var dl = null;   /* {done, failed, cancelled, ctl:Set} while running */

  function plateUrl(n) { return PLATE_BASE + ('00' + n).slice(-3) + '.jpg'; }
  function dlAr() { return MIH.isAr && MIH.isAr(); }
  function dlNum(n) { try { return MIH.arNum ? MIH.arNum(n) : String(n); } catch (e) { return String(n); } }

  function platesHave() {
    if (!window.caches) return Promise.resolve(new Set());
    return caches.open(PLATE_CACHE).then(function (c) { return c.keys(); }).then(function (keys) {
      var set = new Set();
      keys.forEach(function (r) {
        var m = /\/p\/(\d{3})\.jpg$/.exec(new URL(r.url).pathname);
        if (m) set.add(parseInt(m[1], 10));
      });
      return set;
    }).catch(function () { return new Set(); });
  }

  function overlay() {
    var el = document.getElementById('mih-dl-overlay');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'mih-dl-overlay';
    el.style.cssText = 'position:fixed;inset:0;z-index:120;background:var(--bg,rgba(0,0,0,.6));overflow:auto;padding:18px 16px 90px;display:flex;align-items:flex-start;justify-content:center';
    el.innerHTML = '<div style="max-width:520px;width:100%;margin:8vh auto 0">' +
      '<div class="card" style="padding:16px">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px">' +
      '<b id="mih-dl-title"></b>' +
      '<button type="button" id="mih-dl-close" style="border:0;background:transparent;color:var(--ink);font-size:20px;line-height:1">\u00d7</button></div>' +
      '<div class="sub" id="mih-dl-count" style="margin:6px 0 10px"></div>' +
      '<div class="dl-bar" style="height:8px;border-radius:999px;background:rgba(36,75,105,.16);overflow:hidden;margin:6px 0 10px"><i id="mih-dl-bar" style="display:block;height:100%;width:0;background:var(--gold-500,#D8B45A);transition:width .2s linear"></i></div>' +
      '<div class="sub" id="mih-dl-state" style="margin:0 0 12px"></div>' +
      '<div id="mih-dl-btns" style="display:flex;flex-wrap:wrap;gap:8px"></div>' +
      '<div class="sub" style="margin-top:14px;opacity:.8" id="mih-dl-note"></div>' +
      '</div></div>';
    document.body.appendChild(el);
    el.querySelector('#mih-dl-close').addEventListener('click', function () { el.remove(); });
    return el;
  }

  function dlButton(label, fn) {
    var b = document.createElement('button');
    b.type = 'button';
    b.style.cssText = 'padding:9px 12px;border-radius:11px;border:1px solid var(--line);background:var(--bg-2);color:var(--ink);font:inherit;font-size:13px';
    b.textContent = label;
    b.addEventListener('click', fn);
    return b;
  }

  function paintDownload() {
    var el = document.getElementById('mih-dl-overlay');
    if (!el) return;
    var ar = dlAr();
    el.querySelector('#mih-dl-title').textContent = ar ? 'تنزيل المصحف كاملاً' : 'Download the full mushaf';
    var count = el.querySelector('#mih-dl-count');
    var state = el.querySelector('#mih-dl-state');
    var bar = el.querySelector('#mih-dl-bar');
    var btns = el.querySelector('#mih-dl-btns');
    var note = el.querySelector('#mih-dl-note');
    note.textContent = ar ? 'الصفحات تُحفظ في كاش دائم لا يتمسح مع تحديث التطبيق. المساحة التقريبية ١٠٠ ميجا.'
                          : 'Pages are kept in a permanent cache that app updates do not clear. About 100 MB.';
    platesHave().then(function (have) {
      var n = have.size;
      bar.style.width = Math.round(n / TOTAL_PAGES * 100) + '%';
      count.textContent = ar ? (dlNum(n) + ' من ' + dlNum(TOTAL_PAGES) + ' صفحة محفوظة على جهازك')
                             : (n + ' of ' + TOTAL_PAGES + ' pages stored on this device');
      btns.innerHTML = '';
      if (dl) {
        state.textContent = (ar ? 'جارٍ التنزيل… ' : 'Downloading… ') + dlNum(dl.done) + ' / ' + dlNum(TOTAL_PAGES) +
          (dl.failed ? (ar ? ' · ' + dlNum(dl.failed) + ' فشلت وستُعاد' : ' · ' + dl.failed + ' failed, will retry') : '');
        btns.appendChild(dlButton(ar ? 'إيقاف (يبقى اللي نزل)' : 'Stop (keeps what downloaded)', stopDownload));
      } else {
        state.textContent = n >= TOTAL_PAGES ? (ar ? 'المصحف كامل على جهازك.' : 'The whole mushaf is on your device.')
                                              : (ar ? 'تقدر تكمل القراءة وأنت بتنزل؛ كل صفحة تتخزن لوحدها.' : 'You can keep reading while it downloads; each page is stored on its own.');
        if (n < TOTAL_PAGES) btns.appendChild(dlButton(n ? (ar ? 'استئناف التنزيل' : 'Resume the download') : (ar ? 'تنزيل المصحف كاملاً' : 'Download the full mushaf'), startDownload));
        if (n) btns.appendChild(dlButton(ar ? 'مسح الصفحات المنزلة' : 'Delete downloaded pages', clearPlates));
      }
    });
  }

  function startDownload() {
    if (dl || !window.caches) return;
    caches.open(PLATE_CACHE).then(function (cache) {
      return platesHave().then(function (have) {
        dl = { done: have.size, failed: 0, cancelled: false, ctl: new Set() };
        var queue = [];
        for (var i = 1; i <= TOTAL_PAGES; i++) if (!have.has(i)) queue.push(i);
        var idx = 0;
        paintDownload();
        function one(n, attempt) {
          if (dl.cancelled) return Promise.resolve();
          var c = new AbortController(); dl.ctl.add(c);
          return fetch(plateUrl(n), { signal: c.signal, mode: 'cors' }).then(function (res) {
            dl.ctl.delete(c);
            if (!res || !res.ok) throw new Error('http');
            return cache.put(plateUrl(n), res);
          }).then(function () { dl.done++; })
            .catch(function () {
              dl.ctl.delete(c);
              if (dl.cancelled) return;
              if (attempt < 2) return new Promise(function (r) { setTimeout(r, 500 * (attempt + 1)); }).then(function () { return one(n, attempt + 1); });
              dl.failed++;
            });
        }
        function worker() {
          if (dl.cancelled || idx >= queue.length) return Promise.resolve();
          var n = queue[idx++];
          return one(n, 0).then(function () { if (dl.done % 8 === 0) paintDownload(); return worker(); });
        }
        var ws = [];
        for (var w = 0; w < 3; w++) ws.push(worker());
        return Promise.all(ws).then(function () {
          var st = { done: dl.done, failed: dl.failed, cancelled: dl.cancelled };
          dl = null;
          paintDownload();
          if (MIH.toast) MIH.toast(st.cancelled ? (dlAr() ? 'اتوقف التنزيل وبقي اللي نزل' : 'Stopped; downloaded pages kept')
            : (st.done >= TOTAL_PAGES ? (dlAr() ? 'المصحف كامل على جهازك' : 'The full mushaf is on your device')
              : (dlAr() ? 'نزل ' + dlNum(st.done) + ' صفحة، كمّل لما يكون فيه نت' : st.done + ' pages downloaded')));
        });
      });
    });
  }

  function stopDownload() {
    if (!dl) return;
    dl.cancelled = true;
    dl.ctl.forEach(function (c) { try { c.abort(); } catch (e) { } });
    paintDownload();
  }

  function clearPlates() {
    if (!window.caches) return;
    stopDownload();
    caches.delete(PLATE_CACHE).then(function () { paintDownload(); if (MIH.toast) MIH.toast(dlAr() ? 'اتمسحت الصفحات المنزلة' : 'Downloaded pages cleared'); });
  }

  function openDownload() { overlay(); paintDownload(); }

  function dlTile() {
    /* he asked for it to go: the mushaf is part of the app, so there is nothing to download.
       The tile is removed here and any copy already on the screen is taken away with it. */
    var oldT = document.getElementById('mih-dl-tile');
    if (oldT && oldT.parentNode) oldT.parentNode.removeChild(oldT);
    return;
    var grid = document.querySelector('.more-grid');
    if (!grid || document.getElementById('mih-dl-tile')) return;
    var b = document.createElement('button');
    b.id = 'mih-dl-tile';
    b.type = 'button';
    b.className = 'quick-btn tile more-tile';
    b.innerHTML = '<span class="tile-disc"><svg><use href="#i-book"/></svg></span><span>' + (dlAr() ? 'تنزيل المصحف' : 'Download mushaf') + '</span>';
    b.addEventListener('click', openDownload);
    grid.appendChild(b);
  }

  function after() { try { moreAfter(); } catch (e) { } try { eventsAfter(); } catch (e) { } try { searchAfter(); } catch (e) { } try { topBtn(); } catch (e) { } try { hadithAfter(); } catch (e) { } try { backupAfter(); } catch (e) { } try { hadithAll(); } catch (e) { } try { barAuto(); } catch (e) { } try { zakatAfter(); } catch (e) { } try { dlTile(); } catch (e) { } }
  function install() {
    if (!window.MIH || !MIH.render) { setTimeout(install, 250); return; }
    if (MIH.render.__impr22) return;
    var r = MIH.render;
    var w = function () { var out = r.apply(this, arguments); after(); return out; };
    w.__impr22 = 1; MIH.render = w;
    after();
  }
  if (document.readyState === 'complete') setTimeout(install, 0);
  else window.addEventListener('load', function () { setTimeout(install, 0); });
  setInterval(after, 900);
})();
