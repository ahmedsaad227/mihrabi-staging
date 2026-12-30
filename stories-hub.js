/* «قصص وعبر» — الواجهة الجديدة للقسم.
   المحتوى كله من ملفين بعتهم صاحب المشروع: ٣٠ يوم قصة وعمل، و١٢ قسم ملخصات.
   مفيش نص مكتوب هنا: الملف ده بيرسم اللي في data/stories-days.js و data/stories-cats.js.
   المسارات: #/stories (الواجهة) · #/stories/days · #/stories/day/N · #/stories/cats · #/stories/cat/N · #/stories/lib (المكتبة القديمة) */
(function () {
  'use strict';
  var MIH = window.MIH, esc = MIH.esc, prev = MIH.views.stories, KEY = 'mih.days.v1';
  var AR = '٠١٢٣٤٥٦٧٨٩';
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function DAYS() { return (window.MIH_DAYS || {}).days || []; }
  function CATS() { return (window.MIH_CATS || {}).cats || []; }
  function META() { return (window.MIH_DAYS || {}).meta || (window.MIH_CATS || {}).meta || {}; }
  function S() { var s; try { s = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { s = {}; } s.done = s.done || []; return s; }
  function put(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { } }
  function isDone(d) { return S().done.indexOf(d) > -1; }
  function css() {
    if (document.getElementById('soh-css')) return;
    var st = document.createElement('style'); st.id = 'soh-css';
    st.textContent =
      '.soh{padding-bottom:34px}' +
      '.soh-h{font-size:22px;font-weight:800;margin:14px 0 4px}' +
      '.soh-sub{font-size:13px;opacity:.72;line-height:1.7;margin:0 0 12px}' +
      '.soh-tiles{display:grid;gap:10px;margin:12px 0}' +
      '.soh-tile{display:block;text-decoration:none;color:inherit;border:1px solid rgba(127,127,127,.3);border-radius:18px;padding:16px;background:var(--surface,#fff)}' +
      '.soh-tile b{display:block;font-size:17px;margin-bottom:6px}' +
      '.soh-tile span{font-size:13px;opacity:.75;line-height:1.7;display:block}' +
      '.soh-tile .soh-n{float:left;font-size:12px;font-weight:700;color:#B08D4F}' +
      '.soh-row{display:flex;align-items:center;gap:10px;text-decoration:none;color:inherit;border:1px solid rgba(127,127,127,.26);border-radius:14px;padding:12px 13px;margin:8px 0;background:var(--surface,#fff)}' +
      '.soh-row .soh-d{flex:0 0 auto;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:700;border:1px solid rgba(127,127,127,.35)}' +
      '.soh-row.on .soh-d{background:#1F3A4D;color:#fff;border-color:#1F3A4D}' +
      '.soh-row b{display:block;font-size:14.5px}' +
      '.soh-row i{display:block;font-size:12px;opacity:.65;font-style:normal;margin-top:2px}' +
      '.soh-back{display:inline-block;margin:10px 0 4px;font-size:13.5px;text-decoration:none;color:inherit;opacity:.8}' +
      '.soh-card{border:1px solid rgba(127,127,127,.28);border-radius:18px;padding:16px;background:var(--surface,#fff);margin:10px 0}' +
      '.soh-lbl{font-size:12px;font-weight:700;letter-spacing:.2px;opacity:.6;margin:14px 0 5px}' +
      '.soh-txt{font-size:15px;line-height:1.95;margin:0}' +
      '.soh-ayah{font-family:"Scheherazade New","Amiri",serif;font-size:23px;line-height:2.15;margin:0;padding:12px 14px;border-radius:14px;background:rgba(176,141,79,.10);border:1px solid rgba(176,141,79,.35)}' +
      '.soh-ref{font-size:12px;opacity:.7;margin:6px 0 0}' +
      '.soh-q{font-size:15px;line-height:1.9;margin:0;font-weight:600}' +
      '.soh-act{display:flex;align-items:flex-start;gap:10px;font-size:15px;line-height:1.9;margin:0;cursor:pointer}' +
      '.soh-box{flex:0 0 auto;width:24px;height:24px;border-radius:7px;border:1.5px solid rgba(127,127,127,.5);display:grid;place-items:center;font-size:14px;margin-top:3px}' +
      '.soh-box.on{background:#1F3A4D;border-color:#1F3A4D;color:#fff}' +
      '.soh-pn{display:flex;gap:8px;margin:14px 0}' +
      '.soh-pn a{flex:1;text-align:center;text-decoration:none;color:inherit;border:1px solid rgba(127,127,127,.3);border-radius:14px;padding:11px;font-size:13.5px}' +
      '.soh-st{display:inline-block;font-size:11px;padding:2px 9px;border-radius:999px;border:1px solid currentColor;color:#B08D4F;margin-inline-start:8px;vertical-align:middle}' +
      '.soh-note{font-size:12px;opacity:.62;line-height:1.7;margin:10px 0 0}';
    document.head.appendChild(st);
  }
  function head(t, sub) { css(); return '<div class="soh"><a class="soh-back" href="#/stories">‹ القسم</a><h1 class="soh-h">' + esc(t) + '</h1>' + (sub ? '<p class="soh-sub">' + esc(sub) + '</p>' : ''); }

  function hub() {
    css();
    var days = DAYS(), cats = CATS(), done = S().done.length;
    var entries = cats.reduce(function (n, c) { return n + c.entries.length; }, 0);
    return '<div class="view soh">' +
      '<h1 class="soh-h">قصص وعبر</h1>' +
      '<p class="soh-sub">' + esc('المحتوى كما ورد في ملفَّي صاحب المشروع، بلا إضافة. كل مدخل مسجَّل «مسودة» حتى تُراجَع.') + '</p>' +
      '<div class="soh-tiles">' +
      '<a class="soh-tile" href="#/stories/days"><span class="soh-n">' + esc(ar(done) + ' / ' + ar(days.length)) + '</span><b>٣٠ يوم قصة وعمل</b><span>' + esc('قصة كل يوم، دليلها بمرجعه، سؤال للنقاش، وتطبيق بعلامة تُحفظ.') + '</span></a>' +
      '<a class="soh-tile" href="#/stories/cats"><span class="soh-n">' + esc(ar(cats.length) + ' قسمًا · ' + ar(entries) + ' مدخل') + '</span><b>الأقسام</b><span>' + esc('ملخصات مختصرة لجميع الأقسام، مع العبرة وحالة كل قصة.') + '</span></a>' +
      '</div>' +
      '<a class="soh-row" href="#/stories/lib"><b>المكتبة الحالية</b><i>' + esc('قصص من نور المنشورة قبل كده — زي ما هي، من غير حذف.') + '</i></a>' +
      '<p class="soh-note">' + esc('المصدر: ' + (META().source || '')) + '</p>' +
      '</div>';
  }

  function daysList() {
    var days = DAYS(), h = head('٣٠ يوم قصة وعمل', 'خطة يومية: اقرأ، ناقش، طبّق، وعلّم اليوم.');
    h += '<div>';
    days.forEach(function (e) {
      var on = isDone(e.d);
      h += '<a class="soh-row' + (on ? ' on' : '') + '" href="#/stories/day/' + e.d + '">' +
        '<span class="soh-d">' + (on ? '✓' : esc(ar(e.d))) + '</span>' +
        '<span><b>' + esc(e.title) + '</b><i>' + esc('اليوم ' + ar(e.d) + (e.ref ? ' · ' + e.ref : '')) + '</i></span></a>';
    });
    return h + '</div></div>';
  }

  function dayPage(n) {
    var days = DAYS(), e = null, i;
    for (i = 0; i < days.length; i++) if (days[i].d === n) e = days[i];
    if (!e) return head('اليوم غير موجود') + '<p class="soh-sub">ارجع لقائمة الأيام.</p></div>';
    var on = isDone(e.d);
    var h = head('اليوم ' + ar(e.d) + ': ' + e.title);
    h += '<div class="soh-card">';
    h += '<div class="soh-lbl">القصة</div><p class="soh-txt">' + esc(e.story) + '</p>';
    if (e.ayah) {
      h += '<div class="soh-lbl">الدليل</div><p class="soh-ayah" dir="rtl">﴿' + esc(e.ayah) + '﴾</p>';
      if (e.ref) h += '<p class="soh-ref">' + esc(e.ref) + '</p>';
    }
    if (e.q) h += '<div class="soh-lbl">للنقاش</div><p class="soh-q">' + esc(e.q) + '</p>';
    if (e.act) {
      h += '<div class="soh-lbl">طبقها النهارده</div>' +
        '<p class="soh-act" data-day-done="' + e.d + '" role="checkbox" aria-checked="' + (on ? 'true' : 'false') + '">' +
        '<span class="soh-box' + (on ? ' on' : '') + '">' + (on ? '✓' : '') + '</span><span>' + esc(e.act) + '</span></p>';
    }
    h += '</div>';
    var prevD = e.d > 1 ? e.d - 1 : 0, nextD = e.d < days.length ? e.d + 1 : 0;
    h += '<div class="soh-pn">' + (prevD ? '<a href="#/stories/day/' + prevD + '">‹ اليوم ' + ar(prevD) + '</a>' : '<a href="#/stories/days">كل الأيام</a>') +
      (nextD ? '<a href="#/stories/day/' + nextD + '">اليوم ' + ar(nextD) + ' ›</a>' : '<a href="#/stories/days">تمّت الثلاثين</a>') + '</div>';
    return h + '</div>';
  }

  function catsList() {
    var cats = CATS(), h = head('الأقسام', 'ملخصات مختصرة لجميع الأقسام — كما وردت في الملف.');
    cats.forEach(function (c, i) {
      h += '<a class="soh-row" href="#/stories/cat/' + i + '"><span class="soh-d">' + esc(ar(i + 1)) + '</span>' +
        '<span><b>' + esc(c.name) + '</b><i>' + esc(ar(c.entries.length) + ' مدخل') + '</i></span></a>';
    });
    return h + '</div>';
  }

  function catPage(i) {
    var cats = CATS(), c = cats[i];
    if (!c) return head('القسم غير موجود') + '<p class="soh-sub">ارجع لقائمة الأقسام.</p></div>';
    var h = head(c.name, ar(c.entries.length) + ' مدخل');
    c.entries.forEach(function (x) {
      h += '<div class="soh-card"><b style="font-size:16px">' + esc(x.title) + '</b>' +
        (x.status === 'draft' ? '<span class="soh-st">مسودة</span>' : '') +
        '<p class="soh-txt" style="margin-top:8px">' + esc(x.text) + '</p>';
      if (x.lesson) h += '<div class="soh-lbl">العبرة</div><p class="soh-txt">' + esc(x.lesson) + '</p>';
      h += '</div>';
    });
    h += '<p class="soh-note">' + esc('المصدر: ' + (META().source || '')) + '</p>';
    return h + '</div>';
  }

  MIH.views.stories = function (parts) {
    parts = parts || [];
    var p0 = parts[0] || '';
    if (!p0) return hub();
    if (p0 === 'days') return daysList();
    if (p0 === 'day') return dayPage(parseInt(parts[1], 10) || 0);
    if (p0 === 'cats') return catsList();
    if (p0 === 'cat') return catPage(parseInt(parts[1], 10) || 0);
    if (p0 === 'lib') return prev(['']);
    return prev(parts);
  };

  /* العلامة بتتحفظ بالضغط على التطبيق نفسه، والصف بيفضل مكانه */
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-day-done]') : null;
    if (!el) return;
    var d = parseInt(el.getAttribute('data-day-done'), 10);
    var s = S(), i = s.done.indexOf(d);
    if (i > -1) s.done.splice(i, 1); else s.done.push(d);
    put(s);
    var box = el.querySelector('.soh-box');
    var on = s.done.indexOf(d) > -1;
    if (box) { box.className = 'soh-box' + (on ? ' on' : ''); box.textContent = on ? '✓' : ''; }
    el.setAttribute('aria-checked', on ? 'true' : 'false');
    try { MIH.toast && MIH.toast(on ? 'تم اليوم' : 'اتشالت العلامة'); } catch (err) { }
  });

  /* فتح المسار مباشرة (أو ريلود عليه) بيخلي الراوتر يرسم شاشة القصص القديمة قبل ما الملف ده يشتغل،
     فالشاشة تفضل فاضية. نعيد الرسم مرة واحدة بعد ما ناخد المسار. */
  try {
    if ((location.hash || '').indexOf('#/stories') === 0 && typeof MIH.render === 'function') MIH.render();
  } catch (e) { }
})();
