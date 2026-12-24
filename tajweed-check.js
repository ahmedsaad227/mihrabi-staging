/* MIHRABI — تصحيح التجويد (tajweed check screen).

   Pick a surah and an ayah, see it coloured by the tajweed engine, read the rules
   it carries, hear the reciter, record yourself, and hear the two back to back.
   The measurement is the engine's own: TJ.analyze for the rules, TJCorrector for
   the recording. Everything happens on the device — the recording is never sent
   anywhere, and there is no network call for it at all.

   An estimate is labelled as an estimate: «تقدير آلي — قد يخطئ، راجع معلمك».
   A madd the corrector cannot locate is shown as not measured, never guessed,
   and a percentage is only shown when every madd in the ayah was located. */
(function () {
  'use strict';
  function boot(tries) {
    var MIH = window.MIH;
    if (!MIH || !MIH.views) {
      if ((tries || 0) < 100) setTimeout(function () { boot((tries || 0) + 1); }, 100);
      return;
    }
    start(MIH);
  }

  function start(MIH) {

    /* the screen's own styles, scoped to #tjc so nothing else in the app moves */
    (function () {
      if (document.getElementById('tjc-css')) return;
      var st2 = document.createElement('style');
      st2.id = 'tjc-css';
      st2.textContent = [
        '#tjc{padding-bottom:24px}',
        '#tjc .tjc-head{display:flex;align-items:center;gap:10px;padding:12px 14px 4px}',
        '#tjc .tjc-head b{flex:1;text-align:center;font-size:17px}',
        '#tjc .tjc-back{width:34px;height:34px;border-radius:50%;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit;font-size:19px;line-height:1}',
        '#tjc .card{margin:10px 14px}',
        '#tjc .tjc-intro b{display:block;margin-bottom:4px}',
        '#tjc .tjc-lbl{display:block;font-size:12px;opacity:.7;margin:10px 0 4px}',
        '#tjc .tjc-step{display:flex;align-items:center;justify-content:center;gap:16px;margin-top:2px}',
        '#tjc .tjc-step button{width:46px;height:46px;border-radius:14px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit;font-size:20px;line-height:1}',
        '#tjc .tjc-step b{font-size:20px;min-width:44px;text-align:center}',
        '#tjc .tjc-sum{text-align:center;font-size:13px;opacity:.72;margin-top:8px}',
        '#tjc .tjc-ayah-h{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}',
        '#tjc .tjc-text{font-size:25px;line-height:2.15;text-align:center;direction:rtl;padding:6px 2px 2px;word-spacing:2px}',
        '#tjc .tjc-listen{display:flex;align-items:center;gap:10px;margin-top:12px}',
        '#tjc .tjc-rec-chip{font-size:12px;opacity:.75;border:1px solid rgba(127,127,127,.3);border-radius:99px;padding:3px 10px}',
        '#tjc .tjc-legend{display:flex;flex-wrap:wrap;gap:8px 12px;font-size:11px;opacity:.8;margin-top:12px;align-items:center}',
        '#tjc .tjc-legend small{flex-basis:100%;opacity:.7;line-height:1.6;margin-top:4px}',
        '#tjc .tj-dot{width:9px;height:9px;border-radius:50%;display:inline-block;flex:none}',
        '#tjc .tjc-rule{display:flex;align-items:flex-start;gap:9px;padding:9px 0;border-top:1px solid rgba(127,127,127,.16)}',
        '#tjc .tjc-rule:first-of-type{border-top:0}',
        '#tjc .tjc-rule>span{flex:1;min-width:0}',
        '#tjc .tjc-rule b{font-size:14px;font-weight:600}',
        '#tjc .tjc-rule small{display:block;font-size:11.5px;opacity:.65;font-weight:400;line-height:1.6;margin-top:2px}',
        '#tjc .tjc-n{font-size:11.5px;opacity:.8;font-weight:500;margin-inline-start:6px}',
        '#tjc .tjc-c{font-size:12px;opacity:.6;font-weight:600;padding-top:2px}',
        '#tjc .tjc-mic{width:86px;height:86px;border-radius:50%;display:grid;place-items:center;margin:8px auto 6px;border:2px solid rgba(176,141,79,.55);background:rgba(176,141,79,.10);color:inherit}',
        '#tjc .tjc-mic.on{border-color:#b0413a;background:rgba(176,65,58,.16);animation:tjcPulse 1.2s infinite}',
        '@keyframes tjcPulse{0%,100%{box-shadow:0 0 0 0 rgba(176,65,58,.35)}50%{box-shadow:0 0 0 12px rgba(176,65,58,0)}}',
        '#tjc .tjc-reclbl{text-align:center;font-size:13px;opacity:.8}',
        '#tjc .tjc-timer{text-align:center;font-size:20px;margin-top:4px;letter-spacing:1px}',
        '#tjc .tjc-plays{display:flex;gap:8px;justify-content:center;margin-top:10px;flex-wrap:wrap}',
        '#tjc .tjc-err{text-align:center;font-size:12.5px;color:#b0413a;margin-top:8px}',
        '#tjc .tjc-hint{font-size:11.5px;opacity:.65;line-height:1.6;margin-top:8px;text-align:center}',
        '#tjc .tjc-res-card{text-align:center}',
        '#tjc .tjc-ring{display:flex;justify-content:center;margin:4px 0 2px}',
        '#tjc .tjc-ring svg{display:block}',
        '#tjc .tjc-ring-t{position:relative;margin-top:-118px;height:118px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}',
        '#tjc .tjc-ring-t b{font-size:19px}',
        '#tjc .tjc-ring-t span{font-size:13px;opacity:.75}',
        '#tjc .tjc-est{font-size:11.5px;opacity:.7;margin-top:34px}',
        '#tjc .tjc-count{font-size:13px;margin-top:6px}',
        '#tjc .tjc-find{border:1px solid rgba(127,127,127,.22);border-radius:14px;padding:11px 12px;margin:10px 0}',
        '#tjc .tjc-find-h{display:flex;align-items:center;gap:8px}',
        '#tjc .tjc-find-h b{flex:1;font-size:14px}',
        '#tjc .tjc-find-n{font-size:11px;opacity:.5}',
        '#tjc .tjc-find-w{font-size:19px;margin:8px 0 4px;text-align:center}',
        '#tjc .tjc-find-t{font-size:12.5px;opacity:.85;line-height:1.7}',
        '#tjc .tjc-find-b{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}',
        '#tjc .tjc-find-b button{font-size:12px;padding:6px 10px;border-radius:9px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit}',
        '#tjc .tjc-note b{display:block;margin-bottom:4px}'
      ].join('\n');
      document.head.appendChild(st2);
    }());

    var esc = MIH.esc || function (x) { return String(x == null ? '' : x); };
    var S = MIH.state || (MIH.state = {});
    function T(a, e) { return (MIH.isAr && !MIH.isAr()) ? e : a; }
    function ar(n) { return MIH.arNum ? MIH.arNum(n) : String(n); }
    function save() { try { MIH.save(); } catch (e) { } }
    function q(id) { return document.getElementById(id); }
    function st() {
      if (!S.tjCheck || typeof S.tjCheck !== 'object') S.tjCheck = {};
      if (!S.tjCheck.s) S.tjCheck.s = 1;
      if (!S.tjCheck.a) S.tjCheck.a = 1;
      return S.tjCheck;
    }

    /* colour per rule group; the noisy groups (every plain lam, every isti'la
       letter) are not coloured at all, they are listed instead */
    var GC = { madd: 'm', qalqalah: 'c', noon: 'k', meem: 'i', ghunna: 'g', waqf: 'x' };
    var GL = { madd: 'مد', qalqalah: 'قلقلة', noon: 'نون ساكنة والتنوين', meem: 'ميم ساكنة', ghunna: 'غنة', waqf: 'وقف', lam: 'لام', ra: 'راء', tafkhim: 'تفخيم', letter: 'حروف' };

    var AY = null, AYCACHE = {};
    function ayahText(s, a) { try { var r = MIH.ayahOf(s, a); return r ? (r[0] || '') : ''; } catch (e) { return ''; } }
    function surahName(s) { try { return MIH.surahName(s); } catch (e) { return String(s); } }
    function ayahCount(s) { try { return window.MIH_QURAN.s[s - 1][4]; } catch (e) { return 7; } }
    function engineOK() { return !!(window.TJ && window.TJ.analyze); }

    function analyzed(s, a) {
      var k = s + ':' + a;
      if (AYCACHE[k]) return AYCACHE[k];
      if (!engineOK()) return null;
      var txt = ayahText(s, a);
      if (!txt) return null;
      var r = null;
      try { r = window.TJ.analyze(txt, { surah: s, ayah: a }); } catch (e) { r = null; }
      if (r) { r.text = txt; r.s = s; r.a = a; AYCACHE[k] = r; }
      return r;
    }

    /* the ayah, coloured from the engine's own per-character rule map */
    function coloured(s, a) {
      var r = analyzed(s, a);
      if (!r) return esc(ayahText(s, a));
      var txt = r.text, chars = r.chars || [], rules = r.rules || [];
      var cls = [], i;
      for (i = 0; i < rules.length; i++) {
        var f = rules[i];
        if (f.implicit) continue;
        var c = GC[f.g];
        if (!c) continue;
        for (var p = f.from; p < f.to && p < txt.length; p++) if (!cls[p]) cls[p] = c;
      }
      var out = '', last = null;
      for (i = 0; i < txt.length; i++) {
        var cc = cls[i] || null;
        if (cc !== last) { if (last) out += '</span>'; if (cc) out += '<span class="tj-' + cc + '">'; last = cc; }
        out += esc(txt.charAt(i));
      }
      if (last) out += '</span>';
      return out;
    }

    function rulesIn(s, a) {
      var r = analyzed(s, a);
      if (!r) return [];
      var seen = {}, out = [];
      (r.rules || []).forEach(function (f) {
        if (f.implicit) return;
        var key = f.g + '|' + f.ar + '|' + (f.n ? f.n.join('-') : '');
        if (seen[key]) { seen[key].count++; return; }
        seen[key] = { g: f.g, ar: f.ar, n: f.n, count: 1, cls: GC[f.g] || 'x', word: f.words || '', act: f.act || '' };
        out.push(seen[key]);
      });
      return out;
    }

    /* ---- recording, through the engine's own corrector ---- */
    var rec = null, RES = null, err = '';
    function recorder() {
      if (rec) return rec;
      if (!window.TJCorrector || !window.TJCorrector.record) return null;
      rec = window.TJCorrector.record({
        onstate: function (s2, why) { if (why) rec.lastFail = why; paintRec(s2); },
        ondone: function (blob) {
          var v = st(), ay = analyzed(v.s, v.a);
          RES = null; paintResult();
          if (!ay) { RES = { ok: false, reason: 'no-ayah' }; paintResult(); return; }
          window.TJCorrector.analyze(blob, ay, function (out) { RES = out; paintResult(); });
        }
      });
      return rec;
    }
    function fmt(ms) { var s2 = Math.floor(ms / 1000); return ('0' + Math.floor(s2 / 60)).slice(-2) + ':' + ('0' + (s2 % 60)).slice(-2); }
    function recName() {
      var id = S.ayahReciter || 'ar.alafasy', list = MIH.ayahReciters || [];
      for (var i = 0; i < list.length; i++) if (list[i][0] === id) return (MIH.isAr && !MIH.isAr()) ? (list[i][3] || list[i][2]) : list[i][2];
      return T('مشاري العفاسي', 'al-Afasy');
    }
    function reciterURL() {
      var v = st(), g = 0, i;
      try { for (i = 1; i < v.s; i++) g += ayahCount(i); } catch (e) { return ''; }
      g += v.a;
      return 'https://cdn.islamic.network/quran/audio/128/' + (S.ayahReciter || 'ar.alafasy') + '/' + g + '.mp3';
    }

    /* ---- the view ---- */
    MIH.views.tajweedCheck = function () {
      var v = st(), sOpts = '';
      try { for (var s2 = 1; s2 <= 114; s2++) sOpts += '<option value="' + s2 + '"' + (s2 === v.s ? ' selected' : '') + '>' + esc(surahName(s2)) + '</option>'; } catch (e) { }
      var rules = rulesIn(v.s, v.a);
      var ruleRows = rules.length ? rules.map(function (r) {
        return '<div class="tjc-rule"><i class="tj-dot tj-bg-' + r.cls + '"></i><span>' + esc(r.ar) +
          (r.n && r.n.length ? ' <b class="num">' + esc(ar(r.n[0])) + (r.n[1] !== r.n[0] ? '-' + esc(ar(r.n[1])) : '') + '</b>' : '') +
          '</span><b class="num">' + esc(ar(r.count)) + '</b></div>';
      }).join('') : '<div class="tjc-hint">' + esc(engineOK() ? T('لا أحكام في هذه الآية.', 'No rules in this ayah.') : T('محرّك التجويد لم يُحمّل.', 'The engine is not loaded.')) + '</div>';
      return '<div class="view" id="tjc">' +
        '<div class="tjc-head"><button class="tjc-back" data-tjc="back" aria-label="' + esc(T('رجوع', 'Back')) + '">\u2039</button>' +
        '<b>' + esc(T('تصحيح التجويد', 'Tajweed check')) + '</b><span></span></div>' +
        '<div class="card tjc-intro"><b>' + esc(T('سجّل تلاوتك، وراجع أحكام التجويد كلمة كلمة', 'Record your recitation and go over the rules')) + '</b>' +
        '<p class="row-sub">' + esc(T('تختار آية، تسمعها من الشيخ، تسجّل تلاوتك، وتسمع الاثنين وراء بعض. والأحكام التي في الآية معروضة تحتها.',
          'Pick an ayah, hear the reciter, record yourself, then play both. The rules present in the ayah are listed under it.')) + '</p></div>' +
        '<div class="card tjc-pick"><div class="h2">' + esc(T('اختر الآية', 'Choose the ayah')) + '</div>' +
        '<label class="tjc-lbl">' + esc(T('السورة', 'Surah')) + '</label>' +
        '<select id="tjc-s" class="input" aria-label="' + esc(T('السورة', 'Surah')) + '">' + sOpts + '</select>' +
        '<label class="tjc-lbl">' + esc(T('الآية', 'Ayah')) + '</label>' +
        '<div class="tjc-step"><button data-tjc="minus" aria-label="' + esc(T('أنقص', 'Minus')) + '">\u2212</button>' +
        '<b class="num" id="tjc-an">' + esc(ar(v.a)) + '</b>' +
        '<button data-tjc="plus" aria-label="' + esc(T('زد', 'Plus')) + '">+</button></div>' +
        '<div class="tjc-sum" id="tjc-sum">' + esc(surahName(v.s)) + ' \u00B7 ' + esc(T('الآية ', 'Ayah ')) + esc(ar(v.a)) + '</div></div>' +
        '<div class="card tjc-ayah"><div class="tjc-ayah-h"><b>' + esc(T('الآيات المختارة', 'Selected ayah')) + '</b>' +
        '<span class="tjc-tag">' + esc(T('التجويد', 'Tajweed')) + '</span></div>' +
        '<div class="tjc-text" id="tjc-text">' + coloured(v.s, v.a) + '</div>' +
        '<div class="tjc-listen"><button class="btn tjc-listen-b" data-tjc="listen">\u25B6 ' + esc(T('استمع', 'Listen')) + '</button>' +
        '<span class="tjc-rec-chip" id="tjc-chip">' + esc(recName()) + '</span></div>' +
        legend() + '</div>' +
        '<div class="card tjc-rules">' + rulesHtml(v.s, v.a) + '</div>' +
        '<div class="card tjc-rec" id="tjc-rec">' + recHtml() + '</div>' +
        '<div id="tjc-res"></div>' +
        '<div class="card tjc-note"><b>' + esc(T('ما يقيسه التقدير وما لا يقيسه', 'What the estimate measures and what it does not')) + '</b>' +
        '<p class="row-sub">' + esc(T('يقيس أطوال المدود في تسجيلك مقابل وحدتك في القراءة، ويقارنها بما يطلبه الحكم. لا يسمع مخارج الحروف ولا الغنة ولا الإخفاء ولا يصحح النطق، ولا يرسل صوتك إلى أي جهة — التحليل كله داخل جهازك.',
          'It measures how long you hold the madds against your own reading unit and compares that with the rule. It does not hear articulation, ghunnah or ikhfa, and it does not correct pronunciation. Your voice is not sent anywhere - the analysis runs on your device.')) + '</p></div>' +
        '</div>';
    };
    function rulesHtml(s, a) {
      var rules = rulesIn(s, a);
      return '<div class="h2">' + esc(T('أحكام التجويد في هذه الآية', 'Tajweed rules in this ayah')) + '</div>' +
        (rules.length ? rules.map(function (r) {
          return '<div class="tjc-rule"><i class="tj-dot tj-bg-' + r.cls + '"></i><span><b>' + esc(r.ar) +
            (r.n && r.n.length ? ' <span class="num tjc-n">' + esc(ar(r.n[0])) + (r.n[1] !== r.n[0] ? '-' + esc(ar(r.n[1])) : '') + ' ' + esc(T('حركات', 'harakat')) + '</span>' : '') +
            '</b>' + (r.act ? '<small>' + esc(r.act) + '</small>' : '') + '</span>' +
            (r.count > 1 ? '<b class="num tjc-c">' + esc(ar(r.count)) + '×</b>' : '') + '</div>';
        }).join('') : '<div class="tjc-hint">' + esc(engineOK() ? T('لا أحكام في هذه الآية.', 'No rules in this ayah.') : T('محرّك التجويد لم يُحمّل.', 'The engine is not loaded.')) + '</div>');
    }
    function legend() {
      return '<div class="tjc-legend">' + ['g', 'k', 'i', 'c', 'm', 'x'].map(function (c) {
        var label = { g: 'غنة', k: 'إخفاء/نون', i: 'ميم', c: 'قلقلة', m: 'مد', x: 'وقف' }[c];
        return '<span><i class="tj-dot tj-bg-' + c + '"></i>' + esc(T(label, label)) + '</span>';
      }).join('') + '<small>' + esc(T('المحرّك يحسب الأحكام من نص تنزيل داخل التطبيق، من دروس التجويد المعتمدة، ولم يراجعه عالم بعد.',
        'The engine works the rules out from the app\'s own Tanzil text, from the standard teaching, and no scholar has reviewed it yet.')) + '</small></div>';
    }
    function recHtml(s2) {
      var r = rec, on = r && r.state === 'rec';
      var body = '<button class="tjc-mic' + (on ? ' on' : '') + '" data-tjc="mic" aria-label="' + esc(T('تسجيل', 'Record')) + '">' +
        '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path fill="currentColor" d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-6a3.5 3.5 0 1 0-7 0v6A3.5 3.5 0 0 0 12 15Zm6-3.5a6 6 0 0 1-5 5.9V20h-2v-2.6a6 6 0 0 1-5-5.9h2a4 4 0 0 0 8 0Z"/></svg></button>' +
        '<div class="tjc-reclbl">' + esc(on ? T('اضغط للإيقاف', 'Tap to stop') : ((r && r.state === 'done') ? T('سجّل من جديد', 'Record again') : T('اضغط للتسجيل', 'Tap to record'))) + '</div>' +
        (on ? '<div class="tjc-timer num">' + fmt(r.elapsed ? r.elapsed() : 0) + '</div>' : '');
      if (r && r.state === 'fail') body += '<div class="tjc-err">' + esc(r.fail === 'denied' || (r.lastFail === 'denied') ? T('لم يُسمح باستخدام الميكروفون', 'Microphone permission was refused') : T('تعذّر فتح الميكروفون', 'Could not open the microphone')) + '</div>';
      if (r && r.state === 'done') {
        body += '<div class="tjc-plays">' +
          '<button class="btn btn-ghost" data-tjc="mine">\u25B6 ' + esc(T('تلاوتي', 'My recitation')) + '</button>' +
          '<button class="btn btn-ghost" data-tjc="compare">\u21C4 ' + esc(T('قارن', 'Compare')) + '</button></div>' +
          '<div class="tjc-hint">' + esc(T('«قارن» يشغّل الشيخ ثم تسجيلك وراءه.', 'Compare plays the reciter, then your recording.')) + '</div>';
      }
      return body;
    }
    function paintRec() { var box = q('tjc-rec'); if (box) box.innerHTML = recHtml(); }

    /* ---- the result, from the engine's rows ---- */
    function paintResult() {
      var box = q('tjc-res'); if (!box) return;
      if (!RES) { box.innerHTML = ''; return; }
      if (!RES.ok) {
        var why = RES.reason === 'no-audio' ? T('هذا المتصفح لا يدعم تحليل الصوت.', 'This browser cannot analyse audio.')
          : RES.reason === 'decode' ? T('تعذّر قراءة التسجيل.', 'The recording could not be read.')
            : RES.reason === 'no-ayah' ? T('لم يُحمّل نص الآية.', 'The ayah text is not loaded.') : T('لم يُقس شيء.', 'Nothing was measured.');
        box.innerHTML = '<div class="card tjc-note"><b>' + esc(T('لم يُقس شيء', 'Nothing measured')) + '</b><p class="row-sub">' + esc(why) + '</p></div>';
        return;
      }
      var band = RES.band, head = '';
      if (band) {
        var pct = RES.pct || 0, R = 78, C = 2 * Math.PI * R, dash = RES.complete ? C * pct / 100 : 0;
        head = '<div class="card tjc-res-card">' +
          '<div class="tjc-ring"><svg viewBox="0 0 180 180" width="168" height="168" aria-hidden="true">' +
          '<circle cx="90" cy="90" r="' + R + '" fill="none" stroke="rgba(127,127,127,.18)" stroke-width="12"></circle>' +
          '<circle cx="90" cy="90" r="' + R + '" fill="none" stroke="#B08D4F" stroke-width="12" stroke-linecap="round" ' +
          'stroke-dasharray="' + dash.toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 90 90)"></circle>' +
          '</svg><div class="tjc-ring-t"><b>' + esc(T(band.ar, band.en)) + '</b>' +
          (RES.complete ? '<span class="num">' + esc(ar(pct)) + '%</span>' : '<span>' + esc(T('قياس ناقص', 'partial')) + '</span>') + '</div></div>' +
          '<div class="tjc-est">\u24D8 ' + esc(T('تقدير آلي — قد يخطئ، راجع معلمك', 'An automatic estimate - it can be wrong, check with your teacher')) + '</div>' +
          '<div class="tjc-count">' + esc(RES.okCount === 1 ? T('ملاحظة واحدة', 'One note') : (RES.okCount === 0 ? T('لا ملاحظات', 'No notes') : ar(RES.okCount) + ' ' + T('ملاحظات', 'notes'))) + '</div>' +
          '<div class="tjc-hint">' + esc(T('قِيست ' + ar(RES.measured) + ' من ' + ar(RES.total) + ' موضع مدّ. الوحدة المقدّرة ' + ar(Math.round((RES.unit || 0) * 1000)) + ' مللي ثانية.',
            'Measured ' + RES.measured + ' of ' + RES.total + ' madd positions. Estimated unit ' + Math.round((RES.unit || 0) * 1000) + ' ms.')) + '</div>' +
          '</div>';
      } else {
        head = '<div class="card tjc-note"><b>' + esc(T('لم تُقس مدود هذه الآية', 'No madd was measured in this ayah')) + '</b>' +
          '<p class="row-sub">' + esc(T('عدد المقاطع الصوتية في تسجيلك لا يطابق مواضع المدّ في الآية، فلم نطابق بينهما بدل أن نخمّن. هذا يحدث كثيرا: تحديد موضع المدّ في الصوت يحتاج نموذج تعلّم آلي.',
            'The voiced runs in your recording do not match the madd positions in the ayah, so nothing was paired rather than guessed. That is common: locating a madd in the audio needs a speech model.')) + '</p></div>';
      }
      var cards = (RES.rows || []).filter(function (r) { return r.state !== 'ok'; }).map(function (r, i) {
        var f = r.f || {};
        var msg;
        if (r.state === 'unmeasured') msg = T('لم يُقس هذا الموضع في تسجيلك.', 'This position could not be located in your recording.');
        else if (r.state === 'short') msg = T('نقص المدّ — نطقتها ' + ar(r.got) + ' والصواب ' + ar(r.want[0]) + ' حركات', 'Madd too short - you held ' + r.got + ', the rule asks for ' + r.want[0]);
        else msg = T('زيادة المدّ — نطقتها ' + ar(r.got) + ' والصواب لا يزيد عن ' + ar(r.want[1]) + ' حركات', 'Madd too long - you held ' + r.got + ', the rule allows up to ' + r.want[1]);
        return '<div class="tjc-find">' +
          '<div class="tjc-find-h"><i class="tj-dot tj-bg-m"></i><b>' + esc(f.ar || T('مد', 'Madd')) + '</b><span class="tjc-find-n num">' + esc(ar(i + 1)) + '</span></div>' +
          '<div class="tjc-find-w">' + esc(f.words || '') + '</div>' +
          '<div class="tjc-find-t">' + esc(msg) + '</div>' +
          '<div class="tjc-find-b">' +
          '<button data-tjc="hear">\u25B6 ' + esc(T('اسمع الصواب', 'Hear the right one')) + '</button>' +
          '<button data-tjc="mine">\u25B6 ' + esc(T('تلاوتي', 'My recitation')) + '</button>' +
          '<button data-tjc="report">' + esc(T('النتيجة غير دقيقة؟', 'Result looks wrong?')) + '</button>' +
          '</div></div>';
      }).join('');
      box.innerHTML = head + cards;
    }

    function paintAyah() {
      var v = st();
      var t = q('tjc-text'); if (t) t.innerHTML = coloured(v.s, v.a);
      var an = q('tjc-an'); if (an) an.textContent = ar(v.a);
      var sum = q('tjc-sum'); if (sum) sum.textContent = surahName(v.s) + ' \u00B7 ' + T('الآية ', 'Ayah ') + ar(v.a);
      var rl = document.querySelector('#tjc .tjc-rules'); if (rl) rl.innerHTML = rulesHtml(v.s, v.a);
      var chip = q('tjc-chip'); if (chip) chip.textContent = recName();
      RES = null; paintResult();
    }
    function setSurah(s) { var v = st(); v.s = Math.max(1, Math.min(114, s)); v.a = 1; save(); paintAyah(); }
    function setAyah(a) { var v = st(); v.a = Math.max(1, Math.min(ayahCount(v.s), a)); save(); paintAyah(); }

    function playMine() { var r = rec; if (!r || !r.url) return; var a = new Audio(r.url); a.play().catch(function () { }); }
    function compare() {
      var u = reciterURL(); if (!u) return;
      var a = new Audio(u);
      a.onended = function () { playMine(); };
      a.play().catch(function () { playMine(); });
    }

    function onClick(e) {
      var b = e.target.closest ? e.target.closest('[data-tjc]') : null;
      if (!b) return;
      var w = b.getAttribute('data-tjc'), v = st();
      if (w === 'back') { location.hash = '#/tajweed'; return; }
      if (w === 'plus') { setAyah(v.a + 1); return; }
      if (w === 'minus') { setAyah(v.a - 1); return; }
      if (w === 'listen') { if (MIH.playAyah) MIH.playAyah(v.s, v.a); return; }
      if (w === 'mic') {
        var r = recorder(); if (!r) return;
        if (r.state === 'rec') r.stop(); else r.start();
        return;
      }
      if (w === 'mine') { playMine(); return; }
      if (w === 'compare') { compare(); return; }
      if (w === 'hear') { if (MIH.playAyah) MIH.playAyah(v.s, v.a); return; }
      if (w === 'report') {
        MIH.sheet(T('النتيجة غير دقيقة؟', 'Result looks wrong?'),
          '<p style="line-height:1.9">' + esc(T('التقدير يقيس مدة المدّ فقط، ويقيسها على سرعتك أنت. لو كان في الآية مدّ لم نستطع مطابقته، أو قرأت بسرعة مختلفة عن المعتاد، فقد يخطئ الرقم. معلمك أعلم من هذا الرقم.',
            'The estimate measures madd duration only, against your own pace. If a madd could not be paired, or you read at a different speed than usual, the number can be wrong. Your teacher knows better than this number.')) + '</p>' +
          '<button class="btn btn-block" data-action="close-sheet" style="margin-top:10px">' + esc(T('فهمت', 'Got it')) + '</button>');
        return;
      }
    }
    function onChange(e) { if (e.target && e.target.id === 'tjc-s') setSurah(parseInt(e.target.value, 10) || 1); }

    var mounted = 0;
    function mount() {
      var root = q('tjc');
      if (!root) { mounted = 0; if (rec && rec.state === 'rec') rec.stop(); return; }
      if (root.__tjc) return;
      root.__tjc = 1; mounted = 1;
      root.addEventListener('click', onClick);
      root.addEventListener('change', onChange);
    }
    setInterval(function () {
      if (q('tjc')) { if (!mounted) mount(); }
      else if (mounted) { mounted = 0; if (rec && rec.state === 'rec') rec.stop(); }
    }, 350);
    try {
      if (location.hash.indexOf('#/tajweed-check') === 0 && MIH.render) setTimeout(function () { try { MIH.render(); } catch (e) { } }, 60);
    } catch (e0) { }
  }
  boot(0);
})();
