/* ten.js — small additions with a home of their own. Nothing here touches the mushaf page,
   its colours, its fill or its frame. Each block is inserted into an existing screen. */
(function () {
  'use strict';
  var MIH = window.MIH;
  if (!MIH || !MIH.views) return;
  function T(ar, en) { return MIH.isAr() ? ar : en; }
  function esc(x) { return MIH.esc ? MIH.esc(x) : String(x); }
  function dayKey() { try { return MIH.dayKey ? MIH.dayKey() : new Date().toISOString().slice(0, 10); } catch (e) { return new Date().toISOString().slice(0, 10); } }
  function num(n) { try { return MIH.arNum ? MIH.arNum(n) : String(n); } catch (e) { return String(n); } }

  var CSS = '' +
    '.mih-ten{margin-bottom:12px}' +
    '.mih-ten .mih-line{display:flex;justify-content:space-between;align-items:baseline;gap:10px}' +
    '.mih-ten .mih-bar{display:block!important;height:6px!important;min-height:6px;border-radius:99px;background:rgba(18,34,52,.14)!important;margin:10px 0 2px;overflow:hidden}' +
    '.mih-ten .mih-bar>i{display:block!important;height:6px!important;border-radius:99px;background:#244b69!important;animation:mih-fill .9s cubic-bezier(.2,.7,.2,1) both}' +
    '@keyframes mih-fill{from{width:0}}' +
    '.mih-ten .mih-adddua{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:10px;text-decoration:none;color:inherit}' +
    '.mih-done.card{margin-bottom:12px;display:flex;align-items:center;gap:10px}' +
    '.mih-done .mih-tick{flex:0 0 auto;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:var(--green-700,#244b69);color:#fff;font-size:15px;animation:mih-land .45s cubic-bezier(.2,1.4,.4,1) both}' +
    '@keyframes mih-land{from{opacity:0;transform:scale(.4) translateY(-6px)}}' +
    '@media (prefers-reduced-motion:reduce){.mih-bar>i,.mih-done .mih-tick{animation:none}}';

  function style() {
    try {
      if (document.getElementById('mih-ten-css')) return;
      var s = document.createElement('style');
      s.id = 'mih-ten-css'; s.textContent = CSS;
      (document.head || document.documentElement).appendChild(s);
    } catch (e) { }
  }
  style();

  /* ---- 1. the daily portion, and a door into the dua journal ---- */
  function wirdBlock() {
    var w = MIH.state.wird || {};
    var target = Math.max(1, parseInt(w.target, 10) || 20);
    var done = (w.date === dayKey() ? (parseInt(w.done, 10) || 0) : 0);
    var pct = Math.min(100, Math.round(done / target * 100));
    return '<div class="card mih-ten">' +
      '<div class="mih-line"><b>' + T('ورد اليوم', 'Today’s portion') + '</b>' +
      '<span class="num" style="opacity:.8">' + num(done) + ' ' + T('آية من', 'verses of') + ' ' + num(target) + '</span></div>' +
      '<div role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '" style="display:block;position:static;height:6px;border-radius:99px;background:rgba(18,34,52,.14);margin:12px 0 0;overflow:hidden">' +
      '<span style="display:block;height:6px;border-radius:99px;background:#244b69;width:' + pct + '%;animation:mih-fill .9s cubic-bezier(.2,.7,.2,1) both"></span></div>' +
      '<a class="mih-adddua" href="#/dua-journal" style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:16px;padding-top:12px;border-top:1px solid rgba(18,34,52,.10);text-decoration:none;color:inherit">' +
      '<span><b style="display:block">' + T('أضف دعوة', 'Add a dua') + '</b>' +
      '<span class="row-sub">' + T('يفتح دفتر الدعاء جاهز للكتابة', 'Opens the dua journal ready to type') + '</span></span><span aria-hidden="true">›</span></a>' +
      '</div>';
  }
  var _home = MIH.views.home;
  MIH.views.home = function () {
    var h = _home.apply(this, arguments);
    try {
      var at = h.indexOf('id="home-quick"');
      if (at < 0) return h;
      var i = h.lastIndexOf('<', at);
      if (i < 0) return h;
      return h.slice(0, i) + wirdBlock() + h.slice(i);
    } catch (e) { return h; }
  };

  /* the shell may already have painted home before this file ran */
  setTimeout(function () { try { if (document.querySelector('.mih-ten') || (location.hash || '').indexOf('#/home') < 0) return; MIH.render(); } catch (e) { } }, 60);

  /* ---- 2. a set of adhkar that is finished today wears a tick ---- */
  function doneSets() {
    var out = [];
    try {
      if (MIH.state.azkarDay !== dayKey()) return out;
      var c = MIH.state.azkarCounts || {};
      Object.keys(c).forEach(function (k) {
        var arr = c[k];
        if (!arr || !arr.length) return;
        var all = true;
        for (var i = 0; i < arr.length; i++) { if ((parseInt(arr[i], 10) || 0) > 0) { all = false; break; } }
        if (!all) return;
        var cat = MIH.azkar && MIH.azkar[parseInt(k, 10)];
        var name = cat && (cat.n || cat.name || cat.t) ? (cat.n || cat.name || cat.t) : '';
        if (!name) return;
        out.push(name);
      });
    } catch (e) { }
    return out;
  }
  var _azkar = MIH.views.azkar;
  MIH.views.azkar = function () {
    var h = _azkar.apply(this, arguments);
    try {
      var names = doneSets();
      if (!names.length) return h;
      var strip = '<div class="card mih-done"><span class="mih-tick" aria-hidden="true">✓</span>' +
        '<span><b style="display:block">' + T('تم اليوم', 'Done today') + '</b>' +
        '<span class="row-sub">' + esc(names.join(' · ')) + '</span></span></div>';
      var i = h.indexOf('>');
      if (i < 0) return h;
      return h.slice(0, i + 1) + strip + h.slice(i + 1);
    } catch (e) { return h; }
  };
})();
