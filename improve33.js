/* MIHRABI - two repairs outside the mushaf reader:
   1) الذكر الآلي had no way in: its card lives in the retired home layout (.home-legacy, display:none),
      so a visible entry is added on «المزيد» and on «الأذكار», both opening #/reminder;
   2) «قصص من نور» drew before data/stories.js (594 KB) arrived, so a direct link showed 0 stories;
      the view is redrawn as soon as the data is there. */
(function () {
  'use strict';
  if (window.__mih33) return; window.__mih33 = 1;
  var AR = function () { try { return MIH.isAr ? MIH.isAr() : true; } catch (e) { return true; } };
  function every() { try { return parseInt(MIH.state.zikrEvery, 10) || 0; } catch (e) { return 0; } }
  function stateTxt() {
    var e = every();
    if (!e) return AR() ? 'متوقف' : 'Off';
    return AR() ? ('شغال كل ' + MIH.arNum(e) + ' دقيقة') : ('On every ' + e + ' min');
  }

  var css = document.createElement('style');
  css.textContent = [
    '#mih33-zikr{margin:14px 12px 4px;border:1px solid rgba(215,180,122,.42);border-radius:16px;background:var(--mih31-card,#fff);box-shadow:0 2px 10px rgba(18,34,52,.06);padding:14px}',
    '#mih33-zikr b{display:block;font-size:15px;margin-bottom:2px}',
    '#mih33-zikr .s{font-size:12.5px;opacity:.72;margin-bottom:10px}',
    '#mih33-zikr button{width:100%;padding:11px 14px;border-radius:12px;border:1px solid rgba(215,180,122,.7);background:rgba(215,180,122,.16);font:inherit;font-size:14px;color:inherit;cursor:pointer}',
    '#mih33-azkar{display:flex;align-items:center;gap:10px;width:100%;margin:12px 0 4px;padding:12px 14px;border-radius:14px;border:1px solid rgba(215,180,122,.42);background:rgba(215,180,122,.10);font:inherit;color:inherit;text-align:right;cursor:pointer}',
    '#mih33-azkar b{flex:1 1 auto;font-weight:600;font-size:14px}',
    '#mih33-azkar span{font-size:12px;opacity:.7}',
    '[data-theme=dark] #mih33-zikr{--mih31-card:#101c2a}'
  ].join('');
  (document.head || document.documentElement).appendChild(css);

  function open() { location.hash = '#/reminder'; }

  function mountMore() {
    if (location.hash.indexOf('#/more') !== 0) return;
    var view = document.querySelector('main .view');
    if (!view) return;
    var old = document.getElementById('mih33-zikr');
    if (old) { var s = old.querySelector('.s'); if (s) s.textContent = stateTxt(); return; }
    var box = document.createElement('div');
    box.id = 'mih33-zikr';
    box.innerHTML = '<b>' + (AR() ? 'الذكر الآلي' : 'Auto dhikr') + '</b>' +
      '<div class="s">' + stateTxt() + '</div>' +
      '<button type="button">' + (AR() ? 'افتح إعدادات الذكر الآلي' : 'Open the auto dhikr settings') + '</button>';
    box.querySelector('button').onclick = open;
    view.insertBefore(box, view.firstChild);
  }

  function mountAzkar() {
    if (location.hash.indexOf('#/azkar') !== 0) return;
    var view = document.querySelector('main .view');
    if (!view || view.querySelector('#mih33-azkar')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'mih33-azkar';
    b.innerHTML = '<b>' + (AR() ? 'الذكر الآلي' : 'Auto dhikr') + '</b><span>' + stateTxt() + ' ‹</span>';
    b.onclick = open;
    view.insertBefore(b, view.firstChild);
  }

  /* stories: draw again once data/stories.js lands */
  function fixStories() {
    if (location.hash.indexOf('#/stories') !== 0) return;
    var root = document.getElementById('sto-root');
    if (!root) return;
    var data = window.MIH_STORIES && window.MIH_STORIES.stories ? window.MIH_STORIES.stories.length : 0;
    if (!data) return;
    var badge = root.querySelector('.badge');
    var shown = badge ? parseInt(String(badge.textContent).replace(/[^\d٠-٩]/g, '') || '0', 10) : 0;
    if (String(badge && badge.textContent).indexOf('٨٣') > -1 || shown === data) return;
    var list = document.getElementById('sto-list');
    var items = list ? list.children.length : 0;
    if (items >= data) return;
    try { MIH.render(); } catch (e) { }
  }

  setInterval(function () { try { mountMore(); mountAzkar(); fixStories(); } catch (e) { } }, 700);
  window.addEventListener('hashchange', function () { setTimeout(function () { try { mountMore(); mountAzkar(); fixStories(); } catch (e) { } }, 300); });
})();


/* ---- إضافة: حديث اليوم على الرئيسية ----
   بطاقة تختار حديثًا من الأربعين النووية بحسب يوم السنة، بنصه كما هو من data/hadith.js
   ومن غير أي تصرف في النص. */
(function () {
  var MIH = window.MIH; if (!MIH) return;
  MIH.hadithOfDayCard = function () {
    try {
      var list = ((window.MIH_HADITH || {}).nawawi) || [];
      if (!list.length) return '';
      var d = new Date();
      var day = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 1)) / 86400000);
      var h = list[day % list.length];
      var txt = String(h.ar || '').replace(/\s+/g, ' ').trim();
      var short = txt.length > 190 ? txt.slice(0, 190).replace(/\s+\S*$/, '') + '\u2026' : txt;
      var ar = MIH.isAr();
      return '<div class="section-head"><h2 class="h2">' + MIH.esc(ar ? 'حديث اليوم' : 'Hadith of the day') + '</h2>' +
        '<button class="btn btn-sm btn-ghost" data-action="nav" data-to="#/hadith">' + MIH.esc(ar ? 'كل الأحاديث' : 'All') + '</button></div>' +
        '<a class="card" href="#/hadith" style="display:block;text-decoration:none;color:inherit">' +
        '<div class="row-sub">' + MIH.esc(ar ? ('الحديث ' + h.n + ' · الأربعون النووية') : ('Hadith ' + h.n)) + '</div>' +
        '<p style="margin:8px 0 0;font-size:15px;line-height:1.95">' + MIH.esc(short) + '</p>' +
        '<div class="rowflex" style="justify-content:space-between;align-items:center;margin-top:10px;gap:8px">' +
        '<span class="row-sub">' + MIH.esc(ar ? 'اقرأ الحديث كاملًا' : 'Read in full') + ' \u2039</span>' +
        '<span style="display:flex;gap:6px">' +
        '<button class="btn btn-sm btn-ghost" data-x="favhad" data-n="' + h.n + '" aria-label="' + MIH.esc(ar ? 'حفظ في المفضلة' : 'Save') + '">' + (MIH.xIsFav && MIH.xIsFav(h.n) ? '\u2605' : '\u2606') + '</button>' +
        '<button class="btn btn-sm btn-ghost" data-x="copyhad" data-t="' + MIH.esc(txt) + '" aria-label="' + MIH.esc(ar ? 'نسخ الحديث' : 'Copy') + '">' + MIH.esc(ar ? 'نسخ' : 'Copy') + '</button>' +
        '</span></div></a>';
    } catch (e) { return ''; }
  };
})();
