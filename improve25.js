/* improve25.js - batch 3. Functional changes only: no copy buttons. Each block owns one screen. */
(function () {
  'use strict';
  function ar() { return window.MIH && MIH.isAr && MIH.isAr(); }
  function L(a, b) { return ar() ? a : b; }
  function toast(m) { try { if (window.MIH && MIH.toast) MIH.toast(m); } catch (e) { } }
  function ls(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function mk(tag, cls, css) { var e = document.createElement(tag); if (cls) e.className = cls; if (css) e.style.cssText = css; return e; }
  function chip(label, fn, css) {
    var b = mk('button', 'chip', 'padding:8px 12px;border-radius:11px;border:1px solid var(--line);background:var(--bg-2);color:var(--ink);font:inherit;font-size:12.5px' + (css || ''));
    b.type = 'button'; b.textContent = label; b.addEventListener('click', fn); return b;
  }
  function view() { return document.querySelector('.view'); }
  function after(el, node) { if (el && el.parentNode) el.parentNode.insertBefore(node, el.nextSibling); }
  function secHead(t) { return '<div class="section-head"><h2 class="h2">' + t + '</h2></div>'; }
  function num(n) { return (window.MIH && MIH.arNum) ? MIH.arNum(n) : String(n); }
  function dnum(d) { return d.y * 10000 + d.m * 100 + d.d; }
  function habits() { var s = ls('mihrabi.habits.v1', {}) || {}; s.khushu = s.khushu || {}; s.nawafil = s.nawafil || {}; return s; }

  /* 2. الحديث: متابعة القراءة */
  var HKEY = 'mihrabi.hadith.read.v1';
  function hadithItems() { return Array.prototype.slice.call(document.querySelectorAll('.hadith-item')); }
  function hadithMark(i) { var a = ls(HKEY, []); if (a.indexOf(i) === -1) { a.push(i); lset(HKEY, a); } }
  function hadithProgress() {
    if ((location.hash || '').indexOf('#/hadith') !== 0) return;
    var items = hadithItems(); if (!items.length) return;
    items.forEach(function (it, i) { it.setAttribute('data-mih-i', i); });
    var read = ls(HKEY, []);
    var n = read.filter(function (i) { return i < items.length; }).length;
    if (document.getElementById('mih-hd-prog')) {
      var p0 = document.getElementById('mih-hd-prog-n'); if (p0) p0.textContent = num(n);
      return;
    }
    var next = 0; for (var i = 0; i < items.length; i++) { if (read.indexOf(i) === -1) { next = i; break; } }
    var box = mk('div', '', 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0 2px');
    box.id = 'mih-hd-prog';
    var lab = mk('div', 'sub', 'font-size:12px');
    lab.innerHTML = L('قرأت <b class="num" id="mih-hd-prog-n">' + num(n) + '</b> من ' + num(items.length) + ' حديث', 'Read <b class="num" id="mih-hd-prog-n">' + n + '</b> of ' + items.length);
    box.appendChild(lab);
    var nextLbl = mk('span', 'sub', 'font-size:11.5px;align-self:center');
    nextLbl.textContent = L('العدّاد بيزيد لما تفتح حديث.', 'The count goes up as you open a hadith.');
    box.appendChild(nextLbl);
    var head = view().querySelector('.section-head');
    if (head) after(head, box);
  }

  /* 3. الحفظ: كمّل من أول سورة مش محفوظة */
  function hifzDone() { var s = ls('mihrabi.hifz.v1', { done: [] }); return (s && Array.isArray(s.done)) ? s.done : []; }
  function hifzContinue() {
    if ((location.hash || '').indexOf('#/hifz') !== 0) return;
    var v = view(); if (!v || document.getElementById('mih-hifz-next')) return;
    var done = hifzDone(), n = 1;
    while (n <= 114 && done.indexOf(n) !== -1) n++;
    var box = mk('div', '', 'display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 2px');
    box.id = 'mih-hifz-next';
    if (n > 114) {
      var d = mk('div', 'sub', 'font-size:12px'); d.textContent = L('محفوظ كله — ١١٤ سورة', 'All 114 marked'); box.appendChild(d);
    } else {
      var name = (window.MIH && MIH.quran && MIH.quran.s[n - 1]) ? MIH.quran.s[n - 1][0] : String(n);
      box.appendChild(chip(L('كمّل من سورة ' + name, 'Continue at ' + name), function () {
        location.hash = '#/hifz/' + n;
      }, ';font-weight:600'));
      var s = mk('span', 'sub', 'font-size:11.5px;align-self:center');
      s.textContent = L('أول سورة لسه مش متعلّمة', 'First surah not marked yet');
      box.appendChild(s);
    }
    var head = v.querySelector('.section-head');
    if (head) after(head, box);
  }

  /* 4. الأطفال: نجمة الصلاة والأذكار والحفظ بضغطة واحدة لكل طفل */
  function kidsBulk() {
    if ((location.hash || '').indexOf('#/kids') !== 0) return;
    var cards = Array.prototype.slice.call(document.querySelectorAll('.card'));
    cards.forEach(function (card, ci) {
      if (card.querySelector('.mih-kids-all')) return;
      var b = card.querySelector('[data-action="kid-star"]'); if (!b) return;
      var kid = b.getAttribute('data-kid'); if (!kid) return;
      var box = mk('div', '', 'margin-top:8px');
      box.className = 'mih-kids-all';
      box.appendChild(chip(L('النجوم الثلاثة مع بعض', 'All three stars'), function () {
        try { MIH.kidStar(kid, 'salah'); MIH.kidStar(kid, 'adhkar'); MIH.kidStar(kid, 'hifz'); } catch (e) { }
        if (MIH.render) MIH.render();
        toast(L('٣ نجوم', '3 stars'));
      }));
      card.appendChild(box);
    });
  }

  /* 5. النوافل: خريطة ١٤ يوم لكل نوع */
  function nawafilMap() {
    if ((location.hash || '').indexOf('#/nawafil') !== 0) return;
    var v = view(); if (!v || document.getElementById('mih-nw-map')) return;
    var s = habits();
    var types = [['duha', 'الضحى', 'Duha'], ['rawatib', 'الرواتب', 'Rawatib'], ['witr', 'الوتر', 'Witr'], ['qiyam', 'القيام', 'Qiyam']];
    var days = [];
    for (var i = 13; i >= 0; i--) days.push(dnum(MIH.addDays(MIH.cityNow(), -i)));
    var rows = types.map(function (t) {
      var dots = days.map(function (d) {
        var on = (s.nawafil[String(d)] || []).indexOf(t[0]) !== -1;
        return '<i style="display:inline-block;width:9px;height:9px;border-radius:3px;margin-inline-end:4px;background:' + (on ? 'var(--green-700)' : 'var(--bg-2)') + '"></i>';
      }).join('');
      return '<div class="rowflex" style="justify-content:space-between;gap:8px;margin:7px 0"><span style="font-size:12.5px;min-width:58px">' + L(t[1], t[2]) + '</span><span dir="ltr">' + dots + '</span></div>';
    }).join('');
    var card = mk('div', 'card', 'margin-top:12px');
    card.id = 'mih-nw-map';
    card.innerHTML = '<b style="font-size:13px">' + L('آخر ١٤ يوم', 'Last 14 days') + '</b>' + rows +
      '<div class="sub" style="font-size:11px;margin-top:6px">' + L('كل مربع يوم — الأخضر يعني سجلته.', 'One square per day - green means you logged it.') + '</div>';
    var host = document.getElementById('hb-nw') || v.querySelector('.card');
    if (host) after(host.parentNode === v ? host : host, card);
  }

  /* 6. الخشوع: اتجاه آخر ٧ أيام */
  function khushuTrend() {
    if ((location.hash || '').indexOf('#/khushu') !== 0) return;
    var v = view(); if (!v || document.getElementById('mih-kh-trend')) return;
    var s = habits(), PR = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
    var days = [], max = 5;
    for (var i = 6; i >= 0; i--) {
      var d = MIH.addDays(MIH.cityNow(), -i), rec = s.khushu[String(dnum(d))] || {};
      var sum = 0, c = 0;
      PR.forEach(function (p) { if (rec[p]) { sum += rec[p]; c++; } });
      days.push({ d: d, avg: c ? sum / c : 0 });
    }
    var bars = days.map(function (x) {
      var h = Math.round(x.avg / max * 46);
      return '<div style="flex:1;text-align:center">' +
        '<div style="height:48px;display:flex;align-items:flex-end;justify-content:center"><i style="display:block;width:16px;height:' + (h || 2) + 'px;border-radius:4px;background:' + (x.avg ? 'var(--green-700)' : 'var(--bg-2)') + '"></i></div>' +
        '<div class="num" style="font-size:10px;margin-top:4px">' + num(x.d.d) + '</div></div>';
    }).join('');
    var filled = days.filter(function (x) { return x.avg; });
    var card = mk('div', 'card', 'margin-top:12px');
    card.id = 'mih-kh-trend';
    card.innerHTML = '<b style="font-size:13px">' + L('اتجاه آخر ٧ أيام', 'Last 7 days') + '</b>' +
      '<div class="rowflex" style="gap:4px;margin-top:10px">' + bars + '</div>' +
      '<div class="sub" style="font-size:11px;margin-top:6px">' +
      L(filled.length ? 'متوسط كل يوم من ٥، محسوب من تقييماتك.' : 'مافيش تقييم في آخر ٧ أيام.', filled.length ? 'Daily average out of 5, from your own ratings.' : 'No ratings in the last 7 days.') + '</div>';
    var host = document.getElementById('hb-bars');
    if (host) after(host, card);
  }

  /* 7. صلاتي: سجّل أمس */
  function yKey() { var d = MIH.addDays(MIH.cityNow(), -1); return d.y + '-' + ('0' + d.m).slice(-2) + '-' + ('0' + d.d).slice(-2); }
  function trackerYesterday() {
    if ((location.hash || '').indexOf('#/tracker') !== 0) return;
    var v = view(); if (!v || document.getElementById('mih-trk-y')) return;
    var log = (MIH.state.prayerLog || {})[yKey()] || {};
    var PR = [['fajr', 'الفجر', 'Fajr'], ['dhuhr', 'الظهر', 'Dhuhr'], ['asr', 'العصر', 'Asr'], ['maghrib', 'المغرب', 'Maghrib'], ['isha', 'العشاء', 'Isha']];
    var card = mk('div', 'card', 'margin-top:12px');
    card.id = 'mih-trk-y';
    var rows = PR.map(function (p) {
      var st = log[p[0]] || '';
      function pill(val, txt) {
        return '<button class="prayer-pill' + (st === val ? ' on ' + val : '') + '" data-mih-y="' + p[0] + '" data-v="' + val + '">' + txt + '</button>';
      }
      return '<div class="row prayer-row"><span class="row-main"><span class="row-title">' + L(p[1], p[2]) + '</span></span>' +
        '<span class="prayer-pills">' + pill('ontime', L('وقتها', 'On time')) + pill('late', L('متأخرة', 'Late')) + pill('missed', L('فايتة', 'Missed')) + '</span></div>';
    }).join('');
    card.innerHTML = '<div class="rowflex" style="justify-content:space-between;align-items:center"><b style="font-size:13px">' + L('سجل أمس', 'Yesterday') + '</b>' +
      '<span class="sub num" style="font-size:11.5px">' + yKey() + '</span></div>' + rows +
      '<div class="sub" style="font-size:11px;margin-top:6px">' + L('لو نسيت تسجل أمس، سجله هنا — بيتحفظ في سجلك.', 'If you missed yesterday, log it here - it goes into your record.') + '</div>';
    card.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-mih-y]'); if (!b) return;
      var p = b.getAttribute('data-mih-y'), val = b.getAttribute('data-v');
      var pl = MIH.prayerLog(); var k = yKey();
      if (!pl[k]) pl[k] = {};
      if (pl[k][p] === val) delete pl[k][p]; else pl[k][p] = val;
      try { MIH.save(); } catch (e2) { }
      if (MIH.render) MIH.render();
    });
    var host = document.getElementById('trk-list');
    if (host) { var cardHost = host.closest('.card'); if (cardHost) after(cardHost, card); }
  }

  /* 9. الزكاة: قارن الحساب الحالي بآخر حساب محفوظ في سجل improve22 */
  var ZQ = 'mih.zak.hist.v1';
  function zakNum(t) {
    var d = String(t == null ? '' : t).replace(/[^\d.]/g, '');
    return parseFloat(d) || 0;
  }
  function zakatCompare() {
    if ((location.hash || '').indexOf('#/zakat') !== 0) return;
    var v = view(); if (!v || document.getElementById('mih-zak-cmp')) return;
    var hist = []; try { hist = JSON.parse(localStorage.getItem(ZQ) || '[]') || []; } catch (e) { }
    if (!hist.length) return;
    var r = null; try { r = MIH.zakatCompute ? MIH.zakatCompute(MIH.state.zakat || {}) : null; } catch (e) { }
    if (!r) return;
    var cur = Math.round(r.due), prev = Math.round(zakNum(hist[0].due));
    var diff = cur - prev;
    var dTxt = diff === 0 ? L('زي آخر مرة', 'Same as last time') : (diff > 0 ? L('أكتر بـ ' + num(Math.abs(diff)), '+' + Math.abs(diff)) : L('أقل بـ ' + num(Math.abs(diff)), '-' + Math.abs(diff)));
    var d0 = new Date(hist[0].t || Date.now());
    var ds = d0.getDate() + '/' + (d0.getMonth() + 1) + '/' + d0.getFullYear();
    var card = mk('div', 'card', 'margin-top:12px');
    card.id = 'mih-zak-cmp';
    card.innerHTML = '<b style="font-size:13px">' + L('مقارنة بآخر حساب', 'Compared with your last one') + '</b>' +
      '<div class="rowflex" style="justify-content:space-between;margin-top:8px"><span class="sub" style="font-size:12px">' + L('آخر حساب محفوظ', 'Last saved') + '</span><b class="num" style="font-size:12.5px">' + num(prev) + '</b></div>' +
      '<div class="rowflex" style="justify-content:space-between;margin-top:4px"><span class="sub" style="font-size:12px">' + L('الحساب الحالي', 'This one') + '</span><b class="num" style="font-size:12.5px">' + num(cur) + '</b></div>' +
      '<div class="rowflex" style="justify-content:space-between;margin-top:4px"><span class="sub" style="font-size:12px">' + L('الفرق', 'Change') + '</span><b class="num" style="font-size:12.5px">' + dTxt + '</b></div>' +
      '<div class="sub num" style="font-size:11px;margin-top:6px">' + ds + '</div>';
    var host = document.getElementById('mih-zak-hist');
    if (host) host.parentNode.insertBefore(card, host); else v.appendChild(card);
  }

  /* 11. صلاتي: التزامك بكل صلاة في آخر ٣٠ يوم */
  function trackerAdherence() {
    if ((location.hash || '').indexOf('#/tracker') !== 0) return;
    var v = view(); if (!v || document.getElementById('mih-trk-adh')) return;
    var log = MIH.state.prayerLog || {};
    var PR = [['fajr', 'الفجر', 'Fajr'], ['dhuhr', 'الظهر', 'Dhuhr'], ['asr', 'العصر', 'Asr'], ['maghrib', 'المغرب', 'Maghrib'], ['isha', 'العشاء', 'Isha']];
    var days = [];
    for (var i = 0; i < 30; i++) {
      var d = MIH.addDays(MIH.cityNow(), -i);
      days.push(d.y + '-' + ('0' + d.m).slice(-2) + '-' + ('0' + d.d).slice(-2));
    }
    var rows = PR.map(function (p) {
      var ok = 0;
      days.forEach(function (k) { var r = (log[k] || {})[p[0]]; if (r === 'ontime' || r === 'late') ok++; });
      var pct = Math.round(ok / 30 * 100);
      return '<div class="rowflex" style="justify-content:space-between;gap:10px;margin:7px 0">' +
        '<span style="font-size:12.5px;min-width:56px">' + L(p[1], p[2]) + '</span>' +
        '<div style="flex:1;height:7px;background:var(--bg-2);border-radius:5px;overflow:hidden"><div style="width:' + pct + '%;height:100%;background:var(--green-700)"></div></div>' +
        '<span class="num" style="font-size:12px;min-width:42px;text-align:end">' + num(ok) + '/٣٠</span></div>';
    }).join('');
    var card = mk('div', 'card', 'margin-top:12px');
    card.id = 'mih-trk-adh';
    card.innerHTML = '<b style="font-size:13px">' + L('التزامك بكل صلاة — ٣٠ يوم', 'Each prayer, last 30 days') + '</b>' + rows +
      '<div class="sub" style="font-size:11px;margin-top:6px">' + L('بيتحسب اللي سجلته في وقته أو متأخر.', 'Counts what you logged on time or late.') + '</div>';
    var y = document.getElementById('mih-trk-y');
    if (y) after(y, card);
  }

  /* 12. الأطفال: تفصيل نجوم الأسبوع لكل طفل */
  function kidsBreakdown() {
    if ((location.hash || '').indexOf('#/kids') !== 0) return;
    var kids = Array.isArray(MIH.state.kids) ? MIH.state.kids : [];
    if (!kids.length) return;
    var cards = Array.prototype.slice.call(document.querySelectorAll('.card'));
    kids.forEach(function (k) {
      var el = null;
      cards.forEach(function (c) { if (!el && c.textContent.indexOf(k.name) !== -1) el = c; });
      if (!el || el.querySelector('.mih-kids-bd')) return;
      var now = Date.now(), t = { salah: 0, adhkar: 0, hifz: 0 };
      (k.log || []).forEach(function (e) { if (now - new Date(e.d).getTime() < 7 * 86400000 && t[e.k] !== undefined) t[e.k]++; });
      var box = mk('div', 'mih-kids-bd', 'margin-top:8px;font-size:11.5px;opacity:.9');
      box.innerHTML = L('آخر ٧ أيام: صلاة ' + num(t.salah) + ' · أذكار ' + num(t.adhkar) + ' · حفظ ' + num(t.hifz), 'Last 7 days: prayer ' + t.salah + ' · adhkar ' + t.adhkar + ' · hifz ' + t.hifz);
      var host = el.querySelector('.mih-kids-all');
      if (host) el.insertBefore(box, host); else el.appendChild(box);
    });
  }

  /* 10. صلاتي: تنبيه قبل الصلاة بـ N دقيقة */
  var LEADKEY = 'mihrabi.lead.v1';
  function leadVal() { var v = parseInt(ls(LEADKEY, 0), 10); return isNaN(v) ? 0 : v; }
  function leadCard() {
    if ((location.hash || '').indexOf('#/tracker') !== 0) return;
    var v = view(); if (!v || document.getElementById('mih-lead')) return;
    var mins = leadVal(), np = null;
    try { np = MIH.nextPrayer(); } catch (e) { }
    var when = '';
    if (np && mins) {
      var t = np.at * 60 - mins; if (t < 0) t += 1440;
      var h = Math.floor(t / 60) % 24, mi = Math.round(t % 60);
      when = L('هينبهك ' + MIH.fmt(h + mi / 60) + ' قبل ' + MIH.t(np.key), 'Alert at ' + MIH.fmt(h + mi / 60) + ' before ' + np.key);
    } else if (np) {
      when = L('التنبيه في وقت الصلاة نفسها.', 'Alert at the prayer time itself.');
    }
    var card = mk('div', 'card', 'margin-top:12px');
    card.id = 'mih-lead';
    card.innerHTML = '<div class="rowflex" style="justify-content:space-between;align-items:center"><b style="font-size:13px">' + L('تنبيه قبل الصلاة', 'Alert before prayer') + '</b>' +
      '<span class="num" style="font-size:12.5px">' + (mins ? num(mins) + ' ' + L('دقيقة', 'min') : L('وقت الصلاة', 'On time')) + '</span></div>' +
      '<div class="rowflex" style="gap:6px;margin-top:10px;flex-wrap:wrap" id="mih-lead-btns"></div>' +
      '<div class="sub" style="font-size:11px;margin-top:6px" id="mih-lead-when">' + when + '</div>';
    var host = document.getElementById('trk-list');
    var cardHost = host ? host.closest('.card') : null;
    if (cardHost) after(cardHost, card); else v.appendChild(card);
    var slot = card.querySelector('#mih-lead-btns');
    [0, 5, 10, 15, 20].forEach(function (m) {
      var b = chip(m ? L('قبل ' + num(m) + ' د', m + ' min') : L('في وقتها', 'On time'), function () {
        lset(LEADKEY, m); toast(L('اتحفظ', 'Saved')); if (MIH.render) MIH.render();
      });
      if (m === mins) b.classList.add('on');
      slot.appendChild(b);
    });
  }
  var lastFired = '';
  function leadTick() {
    var mins = leadVal(); if (!mins) return;
    if (!window.Notification || Notification.permission !== 'granted') return;
    if (!(MIH.state.notif && MIH.state.notif.prayer)) return;
    var np; try { np = MIH.nextPrayer(); } catch (e) { return; }
    var left = np.at * 60 - np.nowMin; if (np.tomorrow) left += 1440;
    var k = np.key + ':' + Math.round(np.at);
    if (left <= mins && left > mins - 1 && lastFired !== k) {
      lastFired = k;
      try { new Notification(MIH.t('app') + ' — ' + MIH.t(np.key), { body: L('باقي ' + num(Math.max(1, Math.round(left))) + ' دقيقة', Math.max(1, Math.round(left)) + ' min left'), icon: 'icon-192.png', tag: 'lead-' + k }); } catch (e2) { }
    }
  }

  function after2() {
    try { hadithProgress(); } catch (e) { } try { hifzContinue(); } catch (e) { }
    try { kidsBulk(); } catch (e) { } try { kidsBreakdown(); } catch (e) { } try { nawafilMap(); } catch (e) { } try { khushuTrend(); } catch (e) { }
    try { trackerYesterday(); } catch (e) { } try { trackerAdherence(); } catch (e) { } try { zakatCompare(); } catch (e) { }
    try { leadCard(); } catch (e) { }
  }
  function install() {
    if (!window.MIH || !MIH.render) { setTimeout(install, 250); return; }
    if (MIH.render.__impr25) return;
    var r = MIH.render;
    var w = function () { var out = r.apply(this, arguments); after2(); return out; };
    w.__impr25 = 1; MIH.render = w;
    after2();
    setInterval(function () { try { leadTick(); } catch (e) { } }, 20000);
  }
  if (document.readyState === 'complete') setTimeout(install, 0);
  else window.addEventListener('load', function () { setTimeout(install, 0); });
  setInterval(after2, 900);
})();
