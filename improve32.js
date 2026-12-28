/* MIHRABI - three small repairs, all outside the mushaf reader:
   1) turning auto-dhikr on asks for the notification permission (it was only ever a hint card);
   2) "add a bookmark at the current reading position" uses the page that is open now, not the old last-read;
   3) the memorisation test gets a "حفظتها" button that counts the surah in 0/114. */
(function () {
  'use strict';
  if (window.__mih32) return; window.__mih32 = 1;
  var AR = function () { try { return MIH.isAr ? MIH.isAr() : true; } catch (e) { return true; } };

  /* 1) notification permission on turning the reminder on */
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('[data-action="rm-power"]');
    if (!b) return;
    setTimeout(function () {
      try {
        if (!window.Notification) return;
        if (Notification.permission === 'default') Notification.requestPermission();
      } catch (err) { }
    }, 250);
  }, true);

  /* 2) the bookmark button on the marks screen: the page that is open now */
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('button, [role="button"]');
    if (!b) return;
    var txt = (b.textContent || '').trim();
    if (txt.indexOf('أضف علامة') !== 0 && txt.indexOf('Add a bookmark') !== 0) return;
    var pg = 0;
    try { pg = (MIH.__mvi && MIH.__mvi.page) ? MIH.__mvi.page() : 0; } catch (err) { }
    if (!pg) { try { pg = +MIH.state.mushafImgPage || 0; } catch (err) { } }
    if (!pg || !window.MIH_PAGES || !MIH_PAGES.p) return;      /* nothing to improve: leave the app's own path */
    e.preventDefault(); e.stopPropagation();
    var start = MIH_PAGES.p[pg - 1] || [1, 1];
    var s = +start[0], a = +start[1];
    var bm = MIH.state.bookmarks || (MIH.state.bookmarks = []);
    if (!bm.some(function (x) { return x.s === s && x.a === a; })) {
      bm.push({ s: s, a: a, n: (AR() ? 'صفحة ' : 'Page ') + pg });
      try { MIH.save(); } catch (err) { }
    }
    try { window.dispatchEvent(new HashChangeEvent('hashchange')); } catch (err) { location.hash = location.hash; }
  }, true);

  /* 3) "حفظتها" on the memorisation test screen */
  function hifzFix() {
    var m = /^#\/hifz\/(\d+)/.exec(location.hash || '');
    if (!m) return;
    var n = +m[1];
    var host = document.querySelector('main .view') || document.querySelector('main');
    if (!host || host.querySelector('#mih32-hifz')) return;
    if (!document.body.innerText || document.body.innerText.indexOf('اكشف') < 0) return;
    var done = false;
    try { done = (MIH.hifzDone ? MIH.hifzDone() : []).indexOf(n) > -1; } catch (e) { }
    var wrap = document.createElement('div');
    wrap.id = 'mih32-hifz';
    wrap.style.cssText = 'margin:12px 0 4px;display:flex;gap:8px;align-items:center;flex-wrap:wrap';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.style.cssText = 'padding:10px 16px;border-radius:12px;border:1px solid rgba(215,180,122,.7);background:rgba(215,180,122,.16);font:inherit;font-size:14px;color:inherit';
    var lab = document.createElement('span');
    lab.style.cssText = 'font-size:12.5px;opacity:.75';
    function paint() {
      var c = 0, total = 114;
      try { c = MIH.hifzDone().length; } catch (e) { }
      var has = false;
      try { has = MIH.hifzDone().indexOf(n) > -1; } catch (e) { }
      btn.textContent = has ? (AR() ? '✓ محفوظة' : '✓ Memorised') : (AR() ? 'حفظتها' : 'I memorised it');
      btn.disabled = false;
      lab.textContent = (AR() ? 'حفظت ' : 'Memorised ') + c + ' / ' + total;
    }
    btn.onclick = function () {
      try { MIH.hifzToggle(n); } catch (e) { }
      paint();
    };
    paint();
    wrap.appendChild(btn); wrap.appendChild(lab);
    host.insertBefore(wrap, host.firstChild.nextSibling || null);
  }
  setInterval(function () { try { hifzFix(); } catch (e) { } }, 800);
  window.addEventListener('hashchange', function () { setTimeout(hifzFix, 400); });
})();
