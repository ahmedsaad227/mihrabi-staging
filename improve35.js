/* MIHRABI - six small pieces of polish that never touch the mushaf page:
   1. nothing hides under the bottom bar (content clears it on every screen)
   2. a back-to-top button on long screens, after a real scroll
   3. a thin progress bar on every azkar card
   4. a «تم اليوم» tick on an azkar card that is finished
   5. the build the reader is actually running, at the foot of «المزيد»
   6. double-tap zoom off on the app shell (a stray second tap no longer zooms)
   11. one back-to-top button only (the older one is retired)
   12. the account chip in the header fits its icon and word instead of spilling off the edge */
(function () {
  'use strict';
  if (window.__mih35) return; window.__mih35 = 1;
  var AR = function () { try { return MIH.isAr ? MIH.isAr() : true; } catch (e) { return true; } };
  var doc = document;

  var css = doc.createElement('style');
  css.id = 'mih35-css';
  css.textContent = [
    /* 1. the bottom bar never sits on the last row of a screen */
    'body{padding-bottom:calc(var(--mih35-nav,64px) + env(safe-area-inset-bottom,0px))}',
    /* 2. back to top */
    '#mih35-top{position:fixed;inset-inline-start:14px;bottom:calc(var(--mih35-nav,64px) + 18px + env(safe-area-inset-bottom,0px));z-index:40;width:44px;height:44px;border-radius:50%;border:1px solid #d9b45b66;background:rgba(18,34,52,.92);color:#f4efe2;font-size:18px;line-height:1;display:none;place-items:center;box-shadow:0 6px 18px rgba(0,0,0,.28)}',
    '#mih35-top.on{display:grid}',
    /* 3. azkar progress */
    '.azkar-card{position:relative;overflow:hidden}',
    '.mih35-bar{position:absolute;left:0;right:0;bottom:0;height:3px;background:#ffffff1f}',
    '.mih35-bar i{display:block;height:100%;background:#d9b45b;width:0;transition:width .25s ease}',
    '.mih35-done{position:absolute;inset-inline-end:8px;top:8px;font-size:10.5px;font-weight:700;color:#12241E;background:#d9b45b;border-radius:999px;padding:2px 8px;line-height:1.4}',
    '.azkar-card.mih35-fin{padding-top:36px}',
    '.azkar-card.mih35-copied{outline:2px solid #d9b45b;outline-offset:-2px}',
    /* 5. build line */
    '#mih35-build{margin:18px 6px 6px;text-align:center;font-size:11.5px;color:#cdbf9d;opacity:.85}',
    /* 6. no double-tap zoom, no accidental pinch on the shell */
    'html{touch-action:manipulation}',
    /* 11. one back-to-top only: the old one from improve22 is retired */
    '#mih-top{display:none !important}',
    /* 12. the account chip holds an icon and a word, so it sizes to them instead of
       squeezing both into a 35px icon box (the word was spilling off the screen edge) */
    'html:root:root .topbar .icon-btn.acc-chip{width:auto !important;min-width:0 !important;max-width:none !important;flex:0 0 auto !important;padding:0 9px !important;gap:6px !important;overflow:hidden;white-space:nowrap}',
    'html:root:root .topbar .icon-btn.acc-chip>svg{width:20px !important;height:20px !important;min-width:20px !important;min-height:20px !important;flex:0 0 auto !important}',
    'html:root:root .topbar .icon-btn.acc-chip>.acc-nm{min-width:0 !important;min-height:0 !important;white-space:nowrap}',
    '@media (max-width:400px){html body .topbar{gap:6px !important;padding-left:10px !important;padding-right:10px !important}html:root:root .topbar .brand{width:auto !important;min-width:0 !important;max-width:none !important;flex:1 1 40px !important;overflow:hidden}}'
  ].join('\n');
  doc.head.appendChild(css);

  function navH() {
    var n = doc.querySelector('.nav');
    var h = n ? Math.round(n.getBoundingClientRect().height) : 64;
    if (h > 20) doc.documentElement.style.setProperty('--mih35-nav', h + 'px');
  }

  /* 2. back to top */
  var top = doc.createElement('button');
  top.id = 'mih35-top';
  top.type = 'button';
  top.setAttribute('aria-label', AR() ? 'ارجع لأول الصفحة' : 'Back to top');
  top.textContent = '\u2191';
  top.addEventListener('click', function () {
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
    var app = doc.getElementById('app');
    if (app && app.scrollTop) app.scrollTop = 0;
  });
  doc.body.appendChild(top);

  function scrollBox() {
    var app = doc.getElementById('app');
    if (app && app.scrollHeight > app.clientHeight + 40) return app;
    return null;
  }
  function onScroll() {
    var h = location.hash || '';
    if (h.indexOf('mushaf') >= 0 || h.indexOf('#/quran') === 0) { top.classList.remove('on'); return; }
    var box = scrollBox();
    var y = box ? box.scrollTop : (window.scrollY || 0);
    if (y > 600) top.classList.add('on'); else top.classList.remove('on');
  }

  /* 3 + 4. azkar progress */
  function azkar() {
    var cards = doc.querySelectorAll('.azkar-card');
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      var m = /(\d+)\s*\/\s*(\d+)/.exec(c.textContent || '');
      if (!m) continue;
      var done = +m[1], total = +m[2];
      var bar = c.querySelector('.mih35-bar');
      if (!bar) {
        bar = doc.createElement('span');
        bar.className = 'mih35-bar';
        bar.appendChild(doc.createElement('i'));
        c.appendChild(bar);
      }
      var fill = bar.firstChild;
      var pct = total ? Math.max(0, Math.min(100, Math.round(done / total * 100))) : 0;
      if (fill.style.width !== pct + '%') fill.style.width = pct + '%';
      var tick = c.querySelector('.mih35-done');
      var finished = total > 0 && done >= total;
      if (finished && !tick) {
        tick = doc.createElement('span');
        tick.className = 'mih35-done';
        tick.textContent = AR() ? 'تم اليوم' : 'Done today';
        c.appendChild(tick);
        c.classList.add('mih35-fin');
      } else if (!finished && tick) {
        tick.parentNode.removeChild(tick);
        c.classList.remove('mih35-fin');
      }
    }
  }


  /* 5. a short haptic tick when the bottom bar is tapped: the bar answers the finger */
  try {
    doc.addEventListener('pointerdown', function (e) {
      var n = e.target && e.target.closest ? e.target.closest('.nav .nav-btn') : null;
      if (!n) return;
      try { if (navigator.vibrate) navigator.vibrate(8); } catch (x) { }
    }, true);
  } catch (e) { }


  /* 7. press and hold an azkar card: its text goes to the clipboard */
  try {
    var holdTimer = null;
    doc.addEventListener('pointerdown', function (e) {
      var c = e.target && e.target.closest ? e.target.closest('.azkar-card') : null;
      if (!c) return;
      holdTimer = setTimeout(function () {
        var txt = (c.querySelector('b') ? c.querySelector('b').textContent : '') + ' — ' + (c.textContent || '').trim();
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt);
        } catch (x) { }
        try { if (MIH.toast) MIH.toast(AR() ? 'اتنسخ اسم الذكر' : 'Copied'); } catch (x2) { }
        c.classList.add('mih35-copied');
        setTimeout(function () { c.classList.remove('mih35-copied'); }, 600);
      }, 550);
    }, true);
    doc.addEventListener('pointerup', function () { if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; } }, true);
    doc.addEventListener('pointercancel', function () { if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; } }, true);
  } catch (e) { }

  /* 8. respect the phone's "reduce motion": no slide, no pulse, just the state */
  try {
    var rm = doc.createElement('style');
    rm.id = 'mih35-motion';
    rm.textContent = '@media (prefers-reduced-motion: reduce){*,*::before,*::after{animation-duration:.001ms !important;animation-iteration-count:1 !important;transition-duration:.001ms !important;scroll-behavior:auto !important}}';
    doc.head.appendChild(rm);
  } catch (e) { }

  /* 9. every header icon is a finger-sized target (44x44), not a 30px chip */
  try {
    var big = doc.createElement('style');
    big.id = 'mih35-targets';
    big.textContent = 'html body .icon-btn,html body .icon-btn>*{min-width:44px !important;min-height:44px !important}html body .icon-btn{display:inline-flex !important;align-items:center !important;justify-content:center !important;padding:0 4px !important}';
    doc.head.appendChild(big);
  } catch (e) { }

  /* 9b. the bottom bar's own buttons are a full finger tall */
  try {
    var navbig = doc.createElement('style');
    navbig.id = 'mih35-navbig';
    navbig.textContent = 'html body .nav .nav-btn{min-height:56px !important}';
    doc.head.appendChild(navbig);
  } catch (e) { }

  /* 10b. a visible focus ring for keyboard and switch-control readers */
  try {
    var foc = doc.createElement('style');
    foc.id = 'mih35-focus';
    foc.textContent = 'html body :focus-visible{outline:2px solid #d9b45b !important;outline-offset:2px !important}';
    doc.head.appendChild(foc);
  } catch (e) { }

  /* 10. azkar and long text can be selected and copied, like any other text */
  try {
    var sel = doc.createElement('style');
    sel.id = 'mih35-select';
    sel.textContent = '.azkar-card,.zk-body,.dhikr-text,.tafsir-text{-webkit-user-select:text;user-select:text}';
    doc.head.appendChild(sel);
  } catch (e) { }

  function tick() {
    navH();
    try { azkar(); } catch (e) { }
    onScroll();
  }

  var pending = 0;
  function schedule() {
    if (pending) return;
    pending = requestAnimationFrame(function () { pending = 0; tick(); });
  }
  doc.addEventListener('DOMContentLoaded', tick);
  window.addEventListener('load', tick);
  window.addEventListener('resize', schedule);
  window.addEventListener('scroll', schedule, true);
  window.addEventListener('hashchange', function () { setTimeout(tick, 60); setTimeout(tick, 400); });
  try { new MutationObserver(schedule).observe(doc.body, { childList: true, subtree: true }); } catch (e) { }
  setInterval(tick, 1200);
  tick();
})();
