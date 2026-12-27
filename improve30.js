/* MIHRABI - reading screen chrome around the plate: a search strip above the page, one play bar
   under it, and a five-item bar at the bottom. All of it is added from outside; quran-img.js,
   quran-v2.css, the plate and the ayah order are not touched. The reader's own floating auto bar
   is retired here and its work is done by the play bar, so there is one bar and not two. */
(function () {
  'use strict';
  var MIH = window.MIH;

  var ICON = {
    read: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15.5H6.5A2.5 2.5 0 0 0 4 21z"/><path d="M4 18.5V5.5"/><path d="M8 7.5h7"/><path d="M8 11h5"/></svg>',
    audio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h3l5 4V5L7 9z"/><path d="M16 8.5a5 5 0 0 1 0 7"/><path d="M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>',
    tafsir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6.5C10 5 7.5 4.5 4 4.5v13c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2v-13c-3.5 0-6 .5-8 2z"/><path d="M12 6.5v13"/></svg>',
    trans: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path d="M12 3.5c2.2 2.4 3.3 5.3 3.3 8.5S14.2 18.1 12 20.5c-2.2-2.4-3.3-5.3-3.3-8.5S9.8 5.9 12 3.5z"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="6" height="6" rx="1.6"/><rect x="14" y="4" width="6" height="6" rx="1.6"/><rect x="4" y="14" width="6" height="6" rx="1.6"/><rect x="14" y="14" width="6" height="6" rx="1.6"/></svg>',
    mic: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3.5"/></svg>'
  };

  var CSS =
    /* the reader's own bars step aside: the bottom bar below replaces them, and the floating
       auto bar is the one this play bar takes over, so it is never on the page twice */
    '#mvi .mvi-bars,#mvi #mvi-bars{display:none!important}' +
    /* one player bar only: it is the last row of the screen, under the five items */
    '@keyframes mih30bump{0%{transform:scale(1)}40%{transform:scale(1.14)}100%{transform:scale(1)}}' +
    '#mih30-play.bump .mih30-lbl{animation:mih30bump .45s ease}' +
    /* the round auto-browse button and its mini player are the chrome this bar replaced:
       they have no work left here and must never sit over the ayahs, bars or no bars */
    'body:has(#mvi) #mih-ab-fab,body:has(#mvi) #mih-ab-mini,body:has(#mvi) #mih-ab-panel,' +
    'body:has(#mvi) #ab-resume,body:has(#mvi) #ab-bar{display:none!important}' +
    '#mvi .mvi-top{display:none!important}' +
    '#mvi #mvi-auto{display:none!important}' +
    '#mvi.no-bars #mih30-search,#mvi.no-bars #mih30-play,#mvi.no-bars #mih30-nav{display:none}' +
    /* search strip, above the page */
    '#mih30-search{display:flex;align-items:center;gap:8px;padding:6px 10px 8px;background:#122234;border-bottom:1px solid var(--mv-line);flex:0 0 auto}' +
    '#mih30-search input{flex:1 1 auto;min-width:0;height:40px;border-radius:12px;border:1px solid var(--mv-line);background:rgba(255,255,255,.06);color:var(--mv-ink);font:inherit;font-size:14px;padding:0 12px;text-align:right}' +
    '#mih30-search input::placeholder{color:rgba(244,233,204,.55)}' +
    '#mih30-search .mih30-menu{flex:0 0 auto;width:40px;height:40px;border-radius:12px;border:1px solid var(--mv-line);background:rgba(255,255,255,.06);color:var(--mv-ink);font-size:17px;line-height:1;padding:0;display:flex;align-items:center;justify-content:center}' +
    '#mih30-search .mih30-mic.on{border-color:var(--mv-gold);background:rgba(215,180,122,.18)}' +
    '#mih30-search .mih30-mic{flex:0 0 auto;width:40px;height:40px;border-radius:12px;border:1px solid var(--mv-line);background:rgba(255,255,255,.06);color:#E8C888;display:flex;align-items:center;justify-content:center;padding:0}' +
    /* play bar, under the page */
    '#mih30-play{display:flex;align-items:center;gap:10px;padding:8px 12px;background:#122234;border-top:1px solid var(--mv-line);flex:0 0 auto}' +
    '#mih30-play .mih30-lbl{flex:1 1 auto;min-width:0;text-align:right;direction:rtl;line-height:1.25;padding-inline-end:2px}' +
    '#mih30-play .mih30-lbl b{display:block;font-size:13.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#mih30-play .mih30-lbl span{display:block;font-size:11px;opacity:.75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#mih30-play button{flex:0 0 auto;width:38px;height:38px;border-radius:50%;border:1px solid var(--mv-line);background:rgba(255,255,255,.06);color:var(--mv-ink);font-size:18px;line-height:1;padding:0;display:flex;align-items:center;justify-content:center}' +
    '#mih30-play.run{border-top:1px solid var(--mv-gold);background:#122234}' +
    '#mih30-play.run .mih30-lbl b{color:#E8C888}' +
    '#mih30-play .mih30-pb{width:46px;height:46px;border:2px solid var(--mv-gold);color:#E8C888;background:rgba(215,180,122,.12);font-size:16px}' +
    /* five items at the bottom */
    '#mih30-nav{display:flex;align-items:stretch;background:#122234;border-top:1px solid var(--mv-line);padding:4px 2px calc(4px + env(safe-area-inset-bottom,0px));flex:0 0 auto}' +
    '#mih30-nav button{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;gap:3px;border:0;background:transparent;color:var(--mv-ink);opacity:.75;font:inherit;font-size:10.5px;padding:4px 2px;line-height:1.2}' +
    '#mih30-nav button svg{width:20px;height:20px}' +
    '#mih30-nav button.on{opacity:1;color:#E8C888}';

  function style() {
    if (document.getElementById('mih30-css')) return;
    var s = document.createElement('style'); s.id = 'mih30-css'; s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  function navBtn(k, label, icon, on, native) {
    return '<button type="button" data-mih30="' + k + '"' + (native ? ' data-mvi="' + native + '"' : '') +
      (on ? ' class="on"' : '') + '>' + icon + '<span>' + label + '</span></button>';
  }

  function bar(id) { return document.getElementById(id); }

  function buildSearch() {
    var d = document.createElement('div');
    d.id = 'mih30-search';
    d.innerHTML = '<button type="button" class="mih30-menu" data-mvi="menu" aria-label="قائمة المصحف">\u2630</button>' +
      '<input id="mih30-q" type="search" readonly placeholder="ابحث في المصحف…" aria-label="بحث في المصحف">' +
      '<button type="button" class="mih30-mic" id="mih30-mic" aria-label="بحث بالصوت">' + ICON.mic + '</button>';
    return d;
  }
  function buildPlay() {
    var d = document.createElement('div');
    d.id = 'mih30-play';
    d.innerHTML = '<div class="mih30-lbl"><b id="mih30-sura"></b><span id="mih30-juz"></span></div>' +
      '<button type="button" data-mih30="minus" aria-label="أقل">\u2212</button>' +
      '<button type="button" class="mih30-pb" data-mih30="play" id="mih30-pb" aria-label="تشغيل">\u25B6</button>' +
      '<button type="button" data-mih30="plus" aria-label="أكثر">+</button>';
    return d;
  }
  function buildNav() {
    var d = document.createElement('nav');
    d.id = 'mih30-nav';
    d.innerHTML = navBtn('read', 'القراءة', ICON.read, true) +
      navBtn('audio', 'تلاوات', ICON.audio, false, 'd-audio') +
      navBtn('tafsir', 'تفاسير', ICON.tafsir, false, 'd-tafsir') +
      navBtn('trans', 'ترجمات', ICON.trans, false, 'd-trans') +
      navBtn('more', 'المزيد', ICON.more, false);
    return d;
  }

  function st() { try { return (MIH && MIH.__mvi && MIH.__mvi.state) ? MIH.__mvi.state() : {}; } catch (e) { return {}; } }
  function tapNative(v) { var b = document.querySelector('#mvi [data-mvi="' + v + '"]'); if (b) b.click(); }

  function sync() {
    var su = document.getElementById('mvi-sura'), sub = document.getElementById('mvi-sub');
    var a = document.getElementById('mih30-sura'), b = document.getElementById('mih30-juz');
    if (a && su) { var t = (su.textContent || '').trim(); if (a.textContent !== t) a.textContent = t; }
    if (b && sub) { var u = (sub.textContent || '').trim(); if (b.textContent !== u) b.textContent = u; }
    var pb = document.getElementById('mih30-pb');
    if (autoRaf) return;
    if (pb) {
      var on = !!st().auto;
      var want = on ? '\u25A0' : '\u25B6';
      if (pb.textContent !== want) { pb.textContent = want; pb.setAttribute('aria-label', on ? 'إيقاف' : 'تشغيل'); }
    }
  }

  /* the plate is drawn as wide as --mvi-pagew, so its height follows the width. Driving that
     number from the stage height is what keeps the page filling the screen, bars shown or hidden,
     and it leaves the plate, its text and the ayah order exactly as they are. */
  function fillPage() {
    var st = document.getElementById('mvi-stage');
    var img = document.getElementById('mvi-img');
    var root = document.getElementById('mvi');
    if (!st || !img || !root) return;
    var nw = img.naturalWidth || 0, nh = img.naturalHeight || 0;
    if (!nw || !nh) return;
    var h = st.clientHeight;
    if (!h) return;
    var w = Math.round(h * (nw / nh));
    if (w > 0) root.style.setProperty('--mvi-pagew', w + 'px');
  }
  function refit() {
    fillPage();
    try { if (MIH && MIH.mushafImgGo && MIH.__mvi) MIH.mushafImgGo(MIH.__mvi.page()); } catch (e) { }
  }

  /* the page keeps its own size: the bars are flex rows, so the plate is measured again
     after they land and is never covered */
  var seen = null, obs = null;
  function mount() {
    var root = document.getElementById('mvi');
    if (!root) return;
    if (root !== seen) { seen = root; if (obs) obs.disconnect(); obs = new MutationObserver(function () { tick(); }); obs.observe(root, { childList: true }); }
    tick();
  }
  /* the two rows never swap places: whatever the reader repaints, the play bar is the last
     row and the five items sit right above it */
  function ensureOrder() {
    var root = document.getElementById('mvi');
    var nav = document.getElementById('mih30-nav'), play = document.getElementById('mih30-play');
    if (!root || !nav || !play) return;
    if (play.previousElementSibling === nav && root.lastElementChild === play) return;
    root.appendChild(nav);
    root.appendChild(play);
    fillPage();
  }
  function tick() {
    var root = document.getElementById('mvi');
    if (!root) return;
    style();
    var added = false;
    var top = root.querySelector('.mvi-top');
    if (!bar('mih30-search')) { var s = buildSearch(); if (top && top.nextSibling) root.insertBefore(s, top.nextSibling); else root.appendChild(s); added = true; }
    if (!bar('mih30-nav')) { root.appendChild(buildNav()); added = true; }
    if (!bar('mih30-play')) { root.appendChild(buildPlay()); added = true; }
    ensureOrder();
    sync();
    fillPage();
    if (added) { setTimeout(refit, 60); setTimeout(refit, 400); }
  }

  setInterval(mount, 500);

  /* a rotate or a browser bar changing height re-measures the plate too */
  var rt = null;
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(refit, 220); });

  /* label follows the reader's own header, whatever repaints it */
  setInterval(function () { if (document.getElementById('mvi')) sync(); }, 700);

  function openSearch(q) {
    try { if (location.hash !== '#/search') location.hash = '#/search'; } catch (e) { }
    var n = 0, t = setInterval(function () {
      n++;
      var i = document.getElementById('mx-q') || document.getElementById('gs-q');
      if (i) {
        clearInterval(t);
        if (q) { i.value = q; try { i.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) { } }
        try { i.focus(); } catch (e) { }
      }
      if (n > 40) clearInterval(t);
    }, 120);
  }
  /* the microphone is the app's own recogniser (the one its search and tasmee already use);
     what it hears lands in the search box on the search page */
  function voiceSearch() {
    var V = MIH && MIH.voice;
    if (!V || !V.listen) { openSearch(''); return; }
    if (V.canListen && !V.canListen()) { openSearch(''); return; }
    var mb = document.getElementById('mih30-mic');
    if (mb) mb.classList.add('on');
    try {
      V.listen(function (text) {
        if (mb) mb.classList.remove('on');
        openSearch(text || '');
      }, { bg: true, lang: 'ar' });
    } catch (e) { if (mb) mb.classList.remove('on'); openSearch(''); }
  }

  /* Auto-browse that actually moves: the reader's own auto turn waits a whole page interval
     before its first turn and never leaves the page view, so it looked dead. Here the button
     switches the reader to its continuous vertical view (through the reader's own mode button)
     and walks it down the page, and stopping puts it back on the page it reached. */
  var autoRaf = null, autoLast = 0;
  /* walking speed in px per second, five clear steps; the middle one is the default */
  var SPEEDS = [10, 16, 24, 34, 48], speedIx = 2, autoSpeed = SPEEDS[speedIx];
  function flowBoxEl() { return document.getElementById('mvi-flowwrap'); }
  /* the reader's own mode buttons live inside its drawer and only exist once it is opened,
     so the mode is set on the reader's state and the view is re-rendered: the same result
     the drawer's buttons produce, without opening the drawer */
  function setMode(m) {
    /* the reader's mode switch lives in its drawer; opening it, pressing the mode and
       closing it is the reader's own path, so nothing here re-implements its layout */
    var menu = document.querySelector('#mvi [data-mvi="menu"]');
    if (menu) menu.click();
    var mb = document.querySelector('#mvi-dw [data-mvi="mode"][data-m="' + m + '"]');
    if (mb) mb.click();
    try { if (MIH && MIH.mviClosePanels) MIH.mviClosePanels(); } catch (e) { }
  }
  function runLabel(p) {
    var b = document.getElementById('mih30-sura'), j = document.getElementById('mih30-juz');
    if (b) b.textContent = 'التصفح التلقائي';
    if (j) j.textContent = 'سرعة ' + (speedIx + 1) + '/5';
    var bar = document.getElementById('mih30-play');
    if (bar) bar.classList.add('run');
    var pb = document.getElementById('mih30-pb');
    if (pb) { pb.textContent = '\u25A0'; pb.setAttribute('aria-label', 'إيقاف'); }
  }
  function step(now) {
    var box = flowBoxEl();
    if (!box) { autoRaf = null; return; }
    if (!autoLast) autoLast = now;
    var dt = Math.min(0.12, (now - autoLast) / 1000); autoLast = now;
    box.scrollTop = box.scrollTop + autoSpeed * dt;
    var y = box.scrollTop + 40, blocks = box.querySelectorAll('.mvi-blk'), cur = 0;
    for (var i = 0; i < blocks.length; i++) {
      if (blocks[i].offsetTop <= y) cur = +blocks[i].getAttribute('data-p'); else break;
    }
    if (cur) { try { MIH.__mvi.state().page = cur; } catch (e) { } }
    runLabel(cur || 0);
    autoRaf = requestAnimationFrame(step);
  }
  /* − and + walk the speed down and up while the auto browse is running; in the page view
     they keep the reader's own work, so nothing here touches that path */
  function bumpSpeed(d) {
    var nx = Math.max(0, Math.min(SPEEDS.length - 1, speedIx + d));
    if (nx === speedIx) return;
    speedIx = nx; autoSpeed = SPEEDS[speedIx];
    runLabel((function () { try { return MIH.__mvi.state().page; } catch (e) { return 0; } })());
    var bar = document.getElementById('mih30-play');
    if (bar) { bar.classList.remove('bump'); void bar.offsetWidth; bar.classList.add('bump'); }
  }
  function startRun() {
    setMode('flow');
    setTimeout(function () {
      var box = flowBoxEl();
      if (box) { var blk = box.querySelector('.mvi-blk[data-p="' + (MIH.__mvi ? MIH.__mvi.page() : 1) + '"]'); if (blk) box.scrollTop = blk.offsetTop; }
      autoLast = 0;
      if (autoRaf) cancelAnimationFrame(autoRaf);
      autoRaf = requestAnimationFrame(step);
      runLabel(MIH.__mvi ? MIH.__mvi.page() : 0);
    }, 350);
  }
  function stopRun() {
    if (autoRaf) { cancelAnimationFrame(autoRaf); autoRaf = null; }
    setMode('page');
    var bar = document.getElementById('mih30-play'); if (bar) bar.classList.remove('run');
    setTimeout(function () { var pb = document.getElementById('mih30-pb'); if (pb) pb.textContent = '\u25B6'; sync(); }, 120);
  }
  function toggleRun() { if (autoRaf) stopRun(); else startRun(); }

  /* A tap on the page itself shows or hides the bars. A tap on an ayah keeps its own work:
     the words open the ayah card, the number keeps its bookmark toggle. One tap never does both. */
  var tx = 0, ty = 0, tt = 0, tmove = false, lastTouch = 0;
  function inStage(el) { return !!(el && el.closest && el.closest('#mvi-stage')); }
  function onAyah(x, y) {
    try {
      var h = (MIH && MIH.__mvi && MIH.__mvi.hit) ? MIH.__mvi.hit(x, y) : null;
      return !!(h && !h.outside);
    } catch (e) { return false; }
  }
  function flipBars() {
    var r = document.getElementById('mvi'); if (!r) return;
    r.classList.toggle('no-bars');
    setTimeout(refit, 80);
    setTimeout(refit, 320);
  }
  function tapDown(x, y) { tx = x; ty = y; tt = Date.now(); tmove = false; }
  function tapMove(x, y) { if (Math.abs(x - tx) > 12 || Math.abs(y - ty) > 12) tmove = true; }
  function tapUp(x, y) {
    if (!tt || tmove || Date.now() - tt > 700) { tt = 0; return; }
    tt = 0;
    if (st().auto) return;      /* the reader's own tap pauses the auto turn; it is not ours to take */
    if (onAyah(x, y)) return;   /* an ayah keeps its card */
    flipBars();
  }
  document.addEventListener('touchstart', function (e) {
    if (!inStage(e.target)) return;
    var t = e.touches && e.touches[0]; if (!t) return;
    lastTouch = Date.now(); tapDown(t.clientX, t.clientY);
  }, true);
  document.addEventListener('touchmove', function (e) {
    if (!inStage(e.target)) return;
    var t = e.touches && e.touches[0]; if (!t) return;
    tapMove(t.clientX, t.clientY);
  }, true);
  document.addEventListener('touchend', function (e) {
    if (!inStage(e.target)) return;
    var t = e.changedTouches && e.changedTouches[0]; if (!t) return;
    lastTouch = Date.now(); tapUp(t.clientX, t.clientY);
  }, true);
  document.addEventListener('click', function (e) {
    if (Date.now() - lastTouch < 900) return;  /* the touch already decided this tap */
    if (!inStage(e.target)) return;
    if (e.target.closest && e.target.closest('[data-mvi],button,a')) return;
    tapDown(e.clientX, e.clientY); tapUp(e.clientX, e.clientY);
  }, true);

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var b = t.closest('[data-mih30]');
    if (b && b.closest('#mih30-search,#mih30-play,#mih30-nav')) {
      var k = b.getAttribute('data-mih30');
      if (k === 'read') { try { if (MIH && MIH.mviClosePanels) MIH.mviClosePanels(); } catch (x) { } e.preventDefault(); return; }
      if (k === 'more') { e.preventDefault(); location.hash = '#/more'; return; }
      if (k === 'minus') { e.preventDefault(); if (autoRaf) bumpSpeed(-1); else { tapNative('a-minus'); sync(); } return; }
      if (k === 'plus') { e.preventDefault(); if (autoRaf) bumpSpeed(1); else { tapNative('a-plus'); sync(); } return; }
      if (k === 'play') { e.preventDefault(); toggleRun(); return; }
      return; /* the three native items carry data-mvi and are handled by the reader itself */
    }
    if (t.closest('#mih30-q')) { e.preventDefault(); openSearch(''); return; }
    if (t.closest('#mih30-mic')) { e.preventDefault(); voiceSearch(); }
  }, true);
})();
