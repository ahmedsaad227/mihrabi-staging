/* MIHRABI — تصحيح التجويد (tajweed check screen).

   What this screen really does: pick a surah and an ayah, show the ayah with the
   tajweed colouring the app already has, list the rules present in it, play the
   reciter, record the reader, and play the two back to back.

   What it does not do: judge the recording. Automatic correction needs a speech
   model and money; nothing here pretends to hear a mistake. The screen says so.

   Tajweed spans: data/tajweed.js (cpfair/quran-tajweed, CC BY 4.0), the same
   file the mushaf already colours from. Not reviewed by a scholar. */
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
    var esc = MIH.esc || function (x) { return String(x == null ? '' : x); };
    var S = MIH.state || (MIH.state = {});
    function T(a, e) { return (MIH.isAr && !MIH.isAr()) ? e : a; }
    function ar(n) { return MIH.arNum ? MIH.arNum(n) : String(n); }
    function save() { try { MIH.save(); } catch (e) { } }
    function st() {
      if (!S.tjCheck || typeof S.tjCheck !== 'object') S.tjCheck = {};
      if (!S.tjCheck.s) S.tjCheck.s = 1;
      if (!S.tjCheck.a) S.tjCheck.a = 1;
      return S.tjCheck;
    }
    function q(id) { return document.getElementById(id); }

    /* ---- the rule set already in the app ---- */
    var CAT = {
      ghunnah: ['غنة', 'g'], idghaam_ghunnah: ['إدغام بغنة', 'i'], idghaam_no_ghunnah: ['إدغام بغير غنة', 'i'],
      idghaam_mutajanisayn: ['إدغام متجانسين', 'i'], idghaam_mutaqaribayn: ['إدغام متقاربين', 'i'],
      idghaam_shafawi: ['إدغام شفوي', 'i'], ikhfa: ['إخفاء', 'k'], ikhfa_shafawi: ['إخفاء شفوي', 'k'],
      iqlab: ['إقلاب', 'q'], qalqalah: ['قلقلة', 'c'], madd_2: ['مد طبيعي', 'm'], madd_246: ['مد ٢ أو ٤ أو ٦', 'm'],
      madd_munfasil: ['مد منفصل', 'm'], madd_muttasil: ['مد متصل', 'm'], madd_6: ['مد ٦ حركات', 'm'],
      hamzat_wasl: ['همزة وصل', 'x'], lam_shamsiyyah: ['لام شمسية', 'x'], silent: ['حرف لا يُنطق', 'x']
    };
    var CLS = { g: 'غنة', i: 'إدغام', k: 'إخفاء', q: 'إقلاب', c: 'قلقلة', m: 'مد', x: 'وصل / لا يُنطق' };

    function ayahRow(s, a) { try { return MIH.ayahOf(s, a); } catch (e) { return null; } }
    function ayahText(s, a) { var r = ayahRow(s, a); return r ? (r[0] || '') : ''; }
    function surahName(s) { try { return MIH.surahName(s); } catch (e) { return String(s); } }
    function ayahCount(s) { try { return window.MIH_QURAN.s[s - 1][4]; } catch (e) { return 7; } }
    function tjData() { return window.MIH_TAJWEED || null; }
    function spans(s, a) { var D = tjData(); return D && D.d && D.d[s + '|' + a] || null; }

    /* the same colour mapping the mushaf uses, written out here so this screen
       does not depend on the reader's closure */
    function coloured(s, a) {
      var txt = ayahText(s, a), sp = spans(s, a);
      if (!txt) return '';
      if (!sp) return esc(txt);
      var cls = new Array(txt.length), i, k, D = tjData();
      for (k = 0; k < sp.length; k++) {
        var nm = D.r[sp[k][0]], c = (CAT[nm] || ['', 'x'])[1];
        for (i = sp[k][1]; i < sp[k][2] && i < txt.length; i++) cls[i] = c;
      }
      var words = txt.split(' '), pos = 0;
      return words.map(function (w) {
        var h = '', last, j;
        for (j = 0; j < w.length; j++) {
          var cc = cls[pos + j];
          if (cc !== last) { if (last) h += '</span>'; if (cc) h += '<span class="tj-' + cc + '">'; last = cc; }
          h += esc(w.charAt(j));
        }
        if (last) h += '</span>';
        pos += w.length + 1;
        return h;
      }).join(' ');
    }
    function rulesIn(s, a) {
      var sp = spans(s, a), D = tjData(), out = {}, order = [];
      if (!sp || !D) return [];
      sp.forEach(function (x) {
        var nm = D.r[x[0]], info = CAT[nm] || [nm, 'x'];
        if (!out[info[0]]) { out[info[0]] = { label: info[0], cls: info[1], n: 0 }; order.push(info[0]); }
        out[info[0]].n++;
      });
      return order.map(function (k) { return out[k]; });
    }

    /* ---- recording ---- */
    var rec = { state: 'idle', url: '', t0: 0, timer: null, mr: null, stream: null, err: '' };
    function stopStream() {
      if (rec.stream) { try { rec.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { } rec.stream = null; }
    }
    function startRec() {
      if (!navigator.mediaDevices || !window.MediaRecorder) { rec.state = 'fail'; rec.err = T('المتصفح لا يدعم التسجيل هنا', 'Recording is not supported here'); paintRec(); return; }
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        rec.stream = stream;
        var mr = new MediaRecorder(stream), chunks = [];
        rec.mr = mr;
        mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        mr.onstop = function () {
          stopStream();
          var blob = new Blob(chunks, { type: (chunks[0] && chunks[0].type) || 'audio/webm' });
          if (rec.url) { try { URL.revokeObjectURL(rec.url); } catch (e) { } }
          rec.url = URL.createObjectURL(blob);
          rec.state = 'done'; rec.size = blob.size; rec.blob = blob;
          clearInterval(rec.timer); rec.timer = null;
          paintRec();
          AN = null; paintResult();
          var v0 = st();
          analyze(blob, v0.s, v0.a, function (r) { AN = r; paintResult(); });
        };
        rec.state = 'rec'; rec.t0 = Date.now(); rec.err = '';
        mr.start();
        paintRec();
        rec.timer = setInterval(paintRec, 500);
      }).catch(function (e) {
        rec.state = 'fail';
        rec.err = (e && e.name === 'NotAllowedError') ? T('لم يُسمح باستخدام الميكروفون', 'Microphone permission was refused') : T('تعذّر فتح الميكروفون', 'Could not open the microphone');
        paintRec();
      });
    }
    function stopRec() { try { if (rec.mr && rec.mr.state !== 'inactive') rec.mr.stop(); } catch (e) { } }
    function fmt(ms) { var s = Math.floor(ms / 1000); return ('0' + Math.floor(s / 60)).slice(-2) + ':' + ('0' + (s % 60)).slice(-2); }
    function playMine() { if (!rec.url) return; var a = new Audio(rec.url); a.play().catch(function () { }); }
    function reciterURL() {
      var s = st().s, a = st().a, g = 0, i;
      try { for (i = 1; i < s; i++) g += ayahCount(i); } catch (e) { return ''; }
      g += a;
      var rid = S.ayahReciter || 'ar.alafasy';
      return 'https://cdn.islamic.network/quran/audio/128/' + rid + '/' + g + '.mp3';
    }
    function compare() {
      var u = reciterURL();
      if (!u) return;
      var a = new Audio(u);
      a.onended = function () { playMine(); };
      a.play().catch(function () { playMine(); });
    }


    /* ---- measurement ---------------------------------------------------------
       There is no speech model here and nothing is sent anywhere. The recording
       is decoded in the browser, split into voiced runs by energy, and the
       reader's own harakah unit is estimated from the short runs he makes most
       often. A madd span is then measured as a multiple of that unit. Only madd
       positions are measured: if the number of long runs does not match the
       number of madd spans in the ayah, nothing is paired and the result says
       so instead of guessing. Every number shown is an estimate. */
    var AN = null, DUR = {};
    function refDuration(s, a, cb) {
      var key = s + ':' + a;
      if (DUR[key]) { cb(DUR[key]); return; }
      var g = 0;
      try { for (var i = 1; i < s; i++) g += ayahCount(i); } catch (e) { cb(0); return; }
      g += a;
      var au = new Audio();
      au.preload = 'metadata';
      au.onloadedmetadata = function () { DUR[key] = au.duration || 0; cb(DUR[key]); };
      au.onerror = function () { cb(0); };
      au.src = 'https://cdn.islamic.network/quran/audio/128/' + (S.ayahReciter || 'ar.alafasy') + '/' + g + '.mp3';
    }
    var EXPECT = { madd_2: [2, 2], madd_246: [2, 6], madd_munfasil: [4, 5], madd_muttasil: [4, 5], madd_6: [6, 6] };
    var LBL = { madd_2: 'مد طبيعي', madd_246: 'مد عارض للسكون', madd_munfasil: 'مد منفصل', madd_muttasil: 'مد متصل', madd_6: 'مد لازم' };

    function median(a) { if (!a.length) return 0; var b = a.slice().sort(function (x, y) { return x - y; }); var m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; }

    function segments(buf) {
      var ch = buf.getChannelData(0), sr = buf.sampleRate;
      var win = Math.round(sr * 0.025), hop = Math.round(sr * 0.01);
      var n = Math.floor((ch.length - win) / hop), rms = [], i, j, acc, peak = 0;
      for (i = 0; i < n; i++) {
        acc = 0;
        for (j = 0; j < win; j++) { var v = ch[i * hop + j]; acc += v * v; }
        var r = Math.sqrt(acc / win);
        rms.push(r); if (r > peak) peak = r;
      }
      if (!peak) return [];
      /* a global threshold does not work on a continuous recitation: the level barely
         moves. Gate each frame against the average level around it instead, so the
         dips between words are what split the sound. */
      var k = Math.round(0.3 * sr / hop), on = [];
      for (i = 0; i < rms.length; i++) {
        var a2 = 0, c2 = 0;
        for (j = Math.max(0, i - k); j <= Math.min(rms.length - 1, i + k); j++) { a2 += rms[j]; c2++; }
        on.push(rms[i] > (a2 / c2) * 0.6);
      }
      var segs = [], start = -1;
      for (i = 0; i < on.length; i++) {
        if (on[i] && start < 0) start = i;
        else if (!on[i] && start >= 0) { segs.push({ s: start * hop / sr, e: i * hop / sr }); start = -1; }
      }
      if (start >= 0) segs.push({ s: start * hop / sr, e: on.length * hop / sr });
      /* join runs split by a short silence, drop clicks */
      var out = [], cur = null;
      segs.forEach(function (g) {
        if (cur && g.s - cur.e < 0.08) { cur.e = g.e; return; }
        if (cur) out.push(cur);
        cur = { s: g.s, e: g.e };
      });
      if (cur) out.push(cur);
      return out.filter(function (g) { return g.e - g.s >= 0.12; })
        .map(function (g) { return { s: g.s, e: g.e, d: g.e - g.s }; });
    }

    function maddSpans(s, a) {
      var D = tjData(), sp = spans(s, a), txt = ayahText(s, a);
      if (!D || !sp || !txt) return [];
      var words = txt.split(' '), bounds = [], pos = 0;
      words.forEach(function (w, i) { bounds.push([pos, pos + w.length, i]); pos += w.length + 1; });
      var out = [];
      sp.forEach(function (x) {
        var nm = D.r[x[0]];
        if (!EXPECT[nm]) return;
        var wi = 0;
        for (var k = 0; k < bounds.length; k++) { if (x[1] >= bounds[k][0] && x[1] <= bounds[k][1]) { wi = bounds[k][2]; break; } }
        out.push({ rule: nm, word: words[wi] || '', w: wi, from: x[1], to: x[2] });
      });
      return out;
    }

    function analyze(blob, s, a, cb) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { cb({ ok: false, why: 'no-audio-api' }); return; }
      var ctx;
      try { ctx = new AC(); } catch (e) { cb({ ok: false, why: 'no-audio-api' }); return; }
      blob.arrayBuffer().then(function (ab) {
        return new Promise(function (res, rej) { ctx.decodeAudioData(ab, res, rej); });
      }).then(function (buf) {
        var segs = segments(buf);
        var total = buf.duration;
        if (segs.length < 3) { cb({ ok: false, why: "too-short", total: total }); return; }
        var med = median(segs.map(function (g) { return g.d; }));
        var shorts = segs.map(function (g) { return g.d; }).filter(function (d) { return d < med; });
        var unit = median(shorts.length ? shorts : segs.map(function (g) { return g.d; }));
        /* the unit is only usable when the runs really are syllable-sized. On a
           continuous recitation the gate below the level of a word merges whole
           phrases, and then every number after it would be wrong: stop here. */
        if (!(unit > 0.1 && unit < 0.3) || segs.length < 8) {
          cb({ ok: true, buf: buf, total: total, segs: segs.length, unit: unit, longs: 0, spans: maddSpans(s, a).length, measured: 0, good: 0, findings: [], why: 'unit', longest: segs.reduce(function (m, g) { return g.d > m ? g.d : m; }, 0) });
          return;
        }
        var longs = segs.filter(function (g) { return g.d / unit >= 2.2; });
        var longest = segs.reduce(function (m, g) { return g.d > m ? g.d : m; }, 0);
        var spansM = maddSpans(s, a);
        var res = { ok: true, buf: buf, total: total, segs: segs.length, longest: longest, unit: unit, longs: longs.length, spans: spansM.length, findings: [], measured: 0, good: 0 };
        if (!spansM.length) { res.why = 'no-madds'; cb(res); return; }
        if (longs.length !== spansM.length) {
          /* the runs and the madd positions do not line up: say so, do not pair */
          res.why = 'unpaired'; res.spansList = spansM.map(function (m) { return { rule: m.rule, label: LBL[m.rule] || m.rule, word: m.word }; });
          cb(res); return;
        }
        spansM.forEach(function (m, i) {
          var g = longs[i], h = Math.round(g.d / unit), ex = EXPECT[m.rule];
          var state = h < ex[0] ? 'short' : (h > ex[1] ? 'long' : 'ok');
          res.measured++;
          if (state === 'ok') res.good++;
          res.findings.push({ rule: m.rule, label: LBL[m.rule] || m.rule, word: m.word, h: h, ex: ex, state: state, s: g.s, e: g.e });
        });
        cb(res);
      }).catch(function (e) { cb({ ok: false, why: 'decode', err: String((e && e.message) || e) }); })
        .then(function () { try { ctx.close(); } catch (e) { } });
    }


    /* ---- the result state ---- */
    function band(p) {
      if (p >= 90) return 'ممتاز';
      if (p >= 75) return 'جيد جدا';
      if (p >= 60) return 'جيد';
      return 'يحتاج مراجعة';
    }
    function playBuf(from, to) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC || !AN || !AN.buf) return;
      try {
        var ac = new AC(), src = ac.createBufferSource();
        src.buffer = AN.buf; src.connect(ac.destination);
        src.onended = function () { try { ac.close(); } catch (e) { } };
        src.start(0, Math.max(0, from), Math.max(0.05, to - from));
      } catch (e) { }
    }
    function refLine() {
      var d = DUR[st().s + ':' + st().a];
      if (!d) return '';
      return '<div class="tjc-hint">' + esc(T('الشيخ في نفس الآية: ' + d.toFixed(1) + ' ث.', 'The reciter on the same ayah: ' + d.toFixed(1) + ' s.')) + '</div>';
    }
    function paintResult() {
      var box = q('tjc-res'); if (!box) return;
      if (!AN) { box.innerHTML = ''; return; }
      if (!AN.ok) {
        var why = AN.why === 'too-short' ? T('التسجيل قصير جدا للقياس.', 'The recording is too short to measure.')
          : AN.why === 'no-audio-api' ? T('هذا المتصفح لا يدعم تحليل الصوت.', 'This browser cannot analyse audio.')
            : T('تعذّر قراءة التسجيل.', 'The recording could not be read.');
        box.innerHTML = '<div class="card tjc-note"><b>' + esc(T('لم يُقس شيء', 'Nothing measured')) + '</b><p class="row-sub">' + esc(why) + '</p></div>';
        return;
      }
      var measured = AN.measured || 0, good = AN.good || 0;
      var pct = measured ? Math.round(good / measured * 100) : 0;
      var notes = (AN.findings || []).filter(function (f) { return f.state !== 'ok'; });
      var head = '';
      if (measured) {
        var R = 78, C = 2 * Math.PI * R, dash = C * pct / 100;
        head = '<div class="card tjc-res-card">' +
          '<div class="tjc-ring"><svg viewBox="0 0 180 180" width="168" height="168" aria-hidden="true">' +
          '<circle cx="90" cy="90" r="' + R + '" fill="none" stroke="rgba(127,127,127,.18)" stroke-width="12"></circle>' +
          '<circle cx="90" cy="90" r="' + R + '" fill="none" stroke="#B08D4F" stroke-width="12" stroke-linecap="round" ' +
          'stroke-dasharray="' + dash.toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 90 90)"></circle>' +
          '</svg><div class="tjc-ring-t"><b>' + esc(band(pct)) + '</b><span class="num">' + esc(ar(pct)) + '%</span></div></div>' +
          '<div class="tjc-est">\u24D8 ' + esc(T('تقدير آلي — قد يخطئ، راجع معلمك', 'An automatic estimate - it can be wrong, check with your teacher')) + '</div>' +
          '<div class="tjc-count">' + esc(notes.length ? (notes.length === 1 ? T('ملاحظة واحدة', 'One note') : ar(notes.length) + ' ' + T('ملاحظات', 'notes'))
            : T('لا ملاحظات في المدود المقيسة', 'No notes on the madds measured')) + '</div>' +
          '<div class="tjc-hint">' + esc(T('قِيست ' + ar(measured) + ' من ' + ar(AN.spans) + ' موضع مدّ. الوحدة المقدّرة ' + ar(Math.round(AN.unit * 1000)) + ' مللي ثانية.',
            'Measured ' + measured + ' of ' + AN.spans + ' madd positions. Estimated unit ' + Math.round(AN.unit * 1000) + ' ms.')) + '</div>' +
          '</div>';
      } else {
        head = '<div class="card tjc-note"><b>' + esc(T('لم تُقس مدود هذه الآية', 'No madd was measured in this ayah')) + '</b>' +
          '<p class="row-sub">' + esc(AN.why === 'no-madds' ? T('هذه الآية لا مدّ فيها.', 'This ayah has no madd.')
            : T('عدد المقاطع الصوتية في تسجيلك لا يطابق عدد مواضع المدّ في الآية، فلم نطابق بينهما بدل أن نخمّن. هذا يحدث كثيرا: تحديد موضع المدّ في الصوت يحتاج نموذج تعلّم آلي.',
              'The voiced runs in your recording do not match the number of madd positions in the ayah, so nothing was paired rather than guessed. That is common: locating a madd in the audio needs a speech model.')) + '</p>' +
          '<div class="tjc-hint">' + esc(T('ما قِيس فعلا: طول تلاوتك ' + (AN.total ? AN.total.toFixed(1) : '0') + ' ث، وأطول وقفة صوت متصلة ' + (AN.longest ? AN.longest.toFixed(2) : '0') + ' ث، ووحدتك التقديرية ' + ar(Math.round(AN.unit * 1000)) + ' مللي ثانية.',
            'What was measured: your recitation ' + (AN.total || 0).toFixed(1) + ' s, the longest continuous voiced run ' + (AN.longest || 0).toFixed(2) + ' s, and your estimated unit ' + Math.round(AN.unit * 1000) + ' ms.')) + '</div>' +
          refLine() + '</div>';
      }
      var cards = notes.map(function (f, i) {
        var msg = f.state === 'short'
          ? T('نقص المدّ — نطقتها ' + ar(f.h) + ' والصواب ' + ar(f.ex[0]) + ' حركات', 'Madd too short - you held ' + f.h + ', the rule asks for ' + f.ex[0])
          : T('زيادة المدّ — نطقتها ' + ar(f.h) + ' والصواب لا يزيد عن ' + ar(f.ex[1]) + ' حركات', 'Madd too long - you held ' + f.h + ', the rule allows up to ' + f.ex[1]);
        return '<div class="tjc-find">' +
          '<div class="tjc-find-h"><i class="tj-dot tj-bg-m"></i><b>' + esc(f.label) + '</b><span class="tjc-find-n num">' + esc(ar(i + 1)) + '</span></div>' +
          '<div class="tjc-find-w">' + esc(f.word) + '</div>' +
          '<div class="tjc-find-t">' + esc(msg) + '</div>' +
          '<div class="tjc-find-b">' +
          '<button data-tjc="hear">\u25B6 ' + esc(T('اسمع الصواب', 'Hear the right one')) + '</button>' +
          '<button data-tjc="seg" data-i="' + i + '">\u25B6 ' + esc(T('تلاوتي', 'My recitation')) + '</button>' +
          '<button data-tjc="report">' + esc(T('النتيجة غير دقيقة؟', 'Result looks wrong?')) + '</button>' +
          '</div></div>';
      }).join('');
      box.innerHTML = head + cards;
    }

    /* ---- the view ---- */
    MIH.views.tajweedCheck = function () {
      var v = st();
      if (!tjData() && MIH.tajweedLoad) MIH.tajweedLoad();
      var sOpts = '';
      try {
        for (var s = 1; s <= 114; s++) sOpts += '<option value="' + s + '"' + (s === v.s ? ' selected' : '') + '>' + esc(surahName(s)) + '</option>';
      } catch (e) { }
      var rules = rulesIn(v.s, v.a);
      var ruleRows = rules.length ? rules.map(function (r) {
        return '<div class="tjc-rule"><i class="tj-dot tj-bg-' + r.cls + '"></i><span>' + esc(r.label) + '</span><b class="num">' + esc(ar(r.n)) + '</b></div>';
      }).join('') : '<div class="tjc-hint">' + esc(T('لا توجد بيانات تجويد محمّلة لهذه الآية بعد.', 'No tajweed data is loaded for this ayah yet.')) + '</div>';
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
        '<div class="card tjc-rules"><div class="h2">' + esc(T('أحكام التجويد في هذه الآية', 'Tajweed rules in this ayah')) + '</div>' + ruleRows + '</div>' +
        '<div class="card tjc-rec" id="tjc-rec">' + recHtml() + '</div>' +
        '<div id="tjc-res"></div>' +
        '<div class="card tjc-note"><b>' + esc(T('ما يقيسه التقدير وما لا يقيسه', 'What the estimate measures and what it does not')) + '</b>' +
        '<p class="row-sub">' + esc(T('يقيس أطوال المدود في تسجيلك مقابل وحدتك في القراءة، ويقارنها بما يطلبه الحكم. لا يسمع مخارج الحروف ولا الغنة ولا الإخفاء ولا يصحح النطق، ولا يرسل صوتك إلى أي جهة — التحليل كله داخل جهازك.',
          'It measures how long you hold the madds against your own reading unit and compares that with the rule. It does not hear articulation, ghunnah or ikhfa, and it does not correct pronunciation. Your voice is not sent anywhere - the analysis runs on your device.')) + '</p></div>' +
        '</div>';
    };
    function recName() {
      var id = S.ayahReciter || 'ar.alafasy', list = MIH.ayahReciters || [];
      for (var i = 0; i < list.length; i++) if (list[i][0] === id) return (MIH.isAr && !MIH.isAr()) ? (list[i][3] || list[i][2]) : list[i][2];
      return T('مشاري العفاسي', 'al-Afasy');
    }
    function legend() {
      return '<div class="tjc-legend">' + ['g', 'i', 'k', 'q', 'c', 'm', 'x'].map(function (c) {
        return '<span><i class="tj-dot tj-bg-' + c + '"></i>' + esc(CLS[c]) + '</span>';
      }).join('') + '<small>' + esc(T('المصدر: cpfair/quran-tajweed (CC BY 4.0) عبر مصاحف دار المعرفة وReciteQuran. لم تراجع شرعيا.',
        'Source: cpfair/quran-tajweed (CC BY 4.0), from the Dar al-Maarifah mushafs and ReciteQuran. Not reviewed by a scholar.')) + '</small></div>';
    }
    function recHtml() {
      var on = rec.state === 'rec';
      var body = '<button class="tjc-mic' + (on ? ' on' : '') + '" data-tjc="mic" aria-label="' + esc(T('تسجيل', 'Record')) + '">' +
        '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path fill="currentColor" d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-6a3.5 3.5 0 1 0-7 0v6A3.5 3.5 0 0 0 12 15Zm6-3.5a6 6 0 0 1-5 5.9V20h-2v-2.6a6 6 0 0 1-5-5.9h2a4 4 0 0 0 8 0Z"/></svg></button>' +
        '<div class="tjc-reclbl">' + esc(on ? T('اضغط للإيقاف', 'Tap to stop') : (rec.state === 'done' ? T('سجّل من جديد', 'Record again') : T('اضغط للتسجيل', 'Tap to record'))) + '</div>' +
        (on ? '<div class="tjc-timer num">' + fmt(Date.now() - rec.t0) + '</div>' : '');
      if (rec.state === 'fail') body += '<div class="tjc-err">' + esc(rec.err) + '</div>';
      if (rec.state === 'done') {
        body += '<div class="tjc-plays">' +
          '<button class="btn btn-ghost" data-tjc="mine">\u25B6 ' + esc(T('تلاوتي', 'My recitation')) + '</button>' +
          '<button class="btn btn-ghost" data-tjc="compare">\u21C4 ' + esc(T('قارن', 'Compare')) + '</button></div>' +
          '<div class="tjc-hint">' + esc(T('«قارن» يشغّل الشيخ ثم تسجيلك وراءه.', 'Compare plays the reciter, then your recording.')) + '</div>';
      }
      return body;
    }
    function paintRec() { var box = q('tjc-rec'); if (box) box.innerHTML = recHtml(); }
    function paintAyah() {
      var v = st();
      var t = q('tjc-text'); if (t) t.innerHTML = coloured(v.s, v.a);
      var an = q('tjc-an'); if (an) an.textContent = ar(v.a);
      var sum = q('tjc-sum'); if (sum) sum.textContent = surahName(v.s) + ' \u00B7 ' + T('الآية ', 'Ayah ') + ar(v.a);
      var rl = document.querySelector('#tjc .tjc-rules');
      if (rl) {
        var rules = rulesIn(v.s, v.a);
        rl.innerHTML = '<div class="h2">' + esc(T('أحكام التجويد في هذه الآية', 'Tajweed rules in this ayah')) + '</div>' +
          (rules.length ? rules.map(function (r) {
            return '<div class="tjc-rule"><i class="tj-dot tj-bg-' + r.cls + '"></i><span>' + esc(r.label) + '</span><b class="num">' + esc(ar(r.n)) + '</b></div>';
          }).join('') : '<div class="tjc-hint">' + esc(T('لا توجد بيانات تجويد محمّلة لهذه الآية بعد.', 'No tajweed data is loaded for this ayah yet.')) + '</div>');
      }
      var chip = q('tjc-chip'); if (chip) chip.textContent = recName();
    }
    function setSurah(s) { var v = st(); v.s = Math.max(1, Math.min(114, s)); v.a = 1; save(); paintAyah(); refDuration(v.s, v.a, function () { paintResult(); }); }
    function setAyah(a) { var v = st(); v.a = Math.max(1, Math.min(ayahCount(v.s), a)); save(); paintAyah(); refDuration(v.s, v.a, function () { paintResult(); }); }

    function onClick(e) {
      var b = e.target.closest ? e.target.closest('[data-tjc]') : null;
      if (!b) return;
      var w = b.getAttribute('data-tjc'), v = st();
      if (w === 'back') { location.hash = '#/tajweed'; return; }
      if (w === 'plus') { setAyah(v.a + 1); return; }
      if (w === 'minus') { setAyah(v.a - 1); return; }
      if (w === 'listen') { if (MIH.playAyah) MIH.playAyah(v.s, v.a); return; }
      if (w === 'mic') { if (rec.state === 'rec') stopRec(); else startRec(); return; }
      if (w === 'mine') { playMine(); return; }
      if (w === 'compare') { compare(); return; }
      if (w === 'hear') { if (MIH.playAyah) MIH.playAyah(v.s, v.a); return; }
      if (w === 'seg') {
        var f = AN && AN.findings && AN.findings[+b.getAttribute('data-i')];
        if (f) playBuf(f.s - 0.05, f.e + 0.05);
        return;
      }
      if (w === 'report') {
        MIH.sheet(T('النتيجة غير دقيقة؟', 'Result looks wrong?'),
          '<p style="line-height:1.9">' + esc(T('التقدير يقيس مدة المدّ فقط، ويقيسها على سرعتك أنت. لو كانت الآية فيها مدّ لم نستطع مطابقته، أو قرأت بسرعة مختلفة عن المعتاد، فقد يخطئ الرقم. القاعدة الذهبية: معلمك أعلم من هذا الرقم.',
            'The estimate measures madd duration only, against your own pace. If a madd could not be paired, or you read at a different speed than usual, the number can be wrong. Your teacher knows better than this number.')) + '</p>' +
          '<button class="btn btn-block" data-action="close-sheet" style="margin-top:10px">' + esc(T('فهمت', 'Got it')) + '</button>');
        return;
      }
    }
    function onChange(e) {
      if (e.target && e.target.id === 'tjc-s') setSurah(parseInt(e.target.value, 10) || 1);
    }
    var mounted = 0;
    function mount() {
      var root = q('tjc');
      if (!root) { mounted = 0; if (rec.state === 'rec') stopRec(); return; }
      if (root.__tjc) return;
      root.__tjc = 1; mounted = 1;
      root.addEventListener('click', onClick);
      root.addEventListener('change', onChange);
      if (!tjData() && MIH.tajweedLoad) {
        var tries = 0;
        var w = setInterval(function () {
          tries++;
          if (tjData() || tries > 40) { clearInterval(w); if (q('tjc')) paintAyah(); }
        }, 250);
      }
    }
    setInterval(function () { if (q('tjc')) { if (!mounted) mount(); } else if (mounted) { mounted = 0; if (rec.state === 'rec') stopRec(); } }, 350);
    /* read-only diagnostics, nothing on screen */
    MIH.__tjc = {
      analyze: analyze, segments: segments, madds: maddSpans,
      result: function () { return AN; }
    };
    try {
      if (location.hash.indexOf('#/tajweed-check') === 0 && MIH.render) setTimeout(function () { try { MIH.render(); } catch (e) { } }, 60);
    } catch (e0) { }
  }
  boot(0);
})();
