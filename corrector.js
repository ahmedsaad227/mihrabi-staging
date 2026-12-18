/* ============================================================================
   MIHRABI — مصحّح التلاوة (recitation corrector), the measurement half.

   What it does, and only this:
     · records the reader with MediaRecorder,
     · decodes the recording in the browser with Web Audio (nothing is sent
       anywhere, no key, no service),
     · splits it into voiced runs and estimates the reader's own harakah unit
       from the short runs,
     · measures the madd segments it can locate and compares each with the
       count the rule engine expects.

   What it does not do: hear a wrong letter, a wrong word, or a madd it could
   not locate. Those come back as "لم يُقس" (not measured), never as a guess.
   The result carries «تقدير آلي — قد يخطئ، راجع معلمك» exactly as the
   reference screen does.

   Nothing here needs a server, a model or money. Word-level checking would
   need speech-to-text; the seam is TJCorrector.stt, left null on purpose.
   ========================================================================== */
(function (root) {
  'use strict';

  var TJC = {
    stt: null,                 /* (blob, text, cb) — a speech-to-text backend, when one exists */
    last: null
  };

  function median(a) {
    if (!a.length) return 0;
    var b = a.slice().sort(function (x, y) { return x - y; });
    var m = b.length >> 1;
    return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2;
  }

  /* voiced runs from the sample buffer */
  function segments(buf) {
    var ch = buf.getChannelData(0), sr = buf.sampleRate;
    var win = Math.round(sr * 0.025), hop = Math.round(sr * 0.01);
    var n = Math.floor((ch.length - win) / hop), rms = [], i, j;
    for (i = 0; i < n; i++) {
      var acc = 0;
      for (j = 0; j < win; j++) { var v = ch[i * hop + j]; acc += v * v; }
      rms.push(Math.sqrt(acc / win));
    }
    if (!rms.length) return { segs: [], sr: sr, unit: 0 };
    /* a recitation keeps a steady level, so the gate sits between the noise
       floor and the speech: below it is a gap between words, above it is sound */
    var sorted = rms.slice().sort(function (a, b) { return a - b; });
    var noise = sorted[Math.floor(sorted.length * 0.10)] || 0;
    var peak = sorted[Math.floor(sorted.length * 0.95)] || 0;
    var thr = Math.max(noise * 2.5, peak * 0.08);
    if (!(thr > 0)) return { segs: [], sr: sr };
    var on = rms.map(function (r) { return r > thr; });
    var runs = [], start = -1;
    for (i = 0; i < on.length; i++) {
      if (on[i] && start < 0) start = i;
      else if (!on[i] && start >= 0) { runs.push({ s: start * hop / sr, e: i * hop / sr }); start = -1; }
    }
    if (start >= 0) runs.push({ s: start * hop / sr, e: on.length * hop / sr });
    var segs = [], cur = null;
    runs.forEach(function (g) {
      if (cur && g.s - cur.e < 0.035) { cur.e = g.e; return; }
      if (cur) segs.push(cur);
      cur = { s: g.s, e: g.e };
    });
    if (cur) segs.push(cur);
    /* the 25ms window smears every edge by half its length at each side, so the
       measured run is longer than the sound: take the window back off */
    segs = segs.filter(function (g) { return g.e - g.s >= 0.06; });
    segs.forEach(function (g) { g.d = Math.max(0.03, (g.e - g.s) - win / sr); });
    return { segs: segs, sr: sr };
  }

  /* the reader's own harakah: the shortest runs he repeats are one vowel */
  function harakahUnit(segs) {
    if (segs.length < 4) return 0;
    var d = segs.map(function (g) { return g.d; });
    var lo = d.slice().sort(function (a, b) { return a - b; });
    var cut = Math.max(3, Math.floor(lo.length * 0.4));
    var u = median(lo.slice(0, cut));
    return u > 0 ? u : 0;
  }

  /* pair long runs with the madd positions of the ayah, in reading order */
  function measure(segs, madds) {
    var unit = harakahUnit(segs);
    var out = { unit: unit, pairs: [], unpaired: 0, aligned: false };
    if (!unit) return out;
    var longs = segs.filter(function (g) { return g.d >= unit * 1.55; });
    if (!madds.length) return out;
    if (longs.length !== madds.length) { out.unpaired = Math.abs(longs.length - madds.length); return out; }
    out.aligned = true;
    madds.forEach(function (m, i) {
      var g = longs[i];
      out.pairs.push({ madd: m, seconds: g.d, harakat: Math.round(g.d / unit), start: g.s });
    });
    return out;
  }

  function band(pct) {
    if (pct >= 90) return { ar: 'ممتاز', en: 'Excellent', cls: 'ok' };
    if (pct >= 75) return { ar: 'جيد', en: 'Good', cls: 'good' };
    if (pct >= 50) return { ar: 'مقبول', en: 'Fair', cls: 'fair' };
    return { ar: 'يحتاج مراجعة', en: 'Needs review', cls: 'low' };
  }

  /* analyse a recording against an analysed ayah */
  TJC.analyze = function (blob, ayah, cb) {
    var madds = (ayah.rules || []).filter(function (f) { return f.g === 'madd'; });
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { cb({ ok: false, reason: 'no-audio', text: ayah.text }); return; }
    var fr = new FileReader();
    fr.onload = function () {
      var ac = new AC();
      ac.decodeAudioData(fr.result.slice(0), function (buf) {
        var seg = segments(buf);
        var m = measure(seg.segs, madds);
        var rows = [];
        var measured = 0, okCount = 0;
        madds.forEach(function (f, i) {
          var p = null;
          for (var k = 0; k < m.pairs.length; k++) if (m.pairs[k].madd === f) p = m.pairs[k];
          if (!p) { rows.push({ f: f, state: 'unmeasured' }); return; }
          measured++;
          var lo = f.n ? f.n[0] : 2, hi = f.n ? f.n[1] : 2;
          var good = p.harakat >= lo && p.harakat <= hi;
          if (good) okCount++;
          rows.push({ f: f, state: good ? 'ok' : (p.harakat < lo ? 'short' : 'long'), got: p.harakat, want: [lo, hi], sec: p.seconds });
        });
        var pct = measured ? Math.round(100 * okCount / measured) : 0;
        /* complete only when every madd in the ayah was located: a percentage
           over the ones that happened to be found is not a grade */
        var complete = madds.length > 0 && measured === madds.length;
        var b = !measured ? null : (complete ? band(pct) : { ar: 'قياس ناقص', en: 'Partial measurement', cls: 'partial' });
        TJC.last = { text: ayah.text, unit: m.unit, rows: rows, measured: measured, okCount: okCount,
          total: madds.length, aligned: m.aligned, pct: pct, complete: complete };
        cb({ ok: true, unit: m.unit, rows: rows, measured: measured, okCount: okCount, total: madds.length,
          aligned: m.aligned, pct: pct, complete: complete, band: b, segs: seg.segs.length });
        try { ac.close(); } catch (e) { }
      }, function () { cb({ ok: false, reason: 'decode' }); });
    };
    fr.onerror = function () { cb({ ok: false, reason: 'read' }); };
    fr.readAsArrayBuffer(blob);
  };

  /* recording controller */
  TJC.record = function (hooks) {
    hooks = hooks || {};
    var st = { state: 'idle', mr: null, stream: null, chunks: [], t0: 0, timer: null, url: '' };
    function fail(why) { st.state = 'fail'; if (hooks.onstate) hooks.onstate(st, why); }
    st.start = function () {
      if (!navigator.mediaDevices || !window.MediaRecorder) return fail('unsupported');
      /* every one of these three is processing on the signal we then measure.
         Noise suppression and echo cancellation attenuate a sustained vowel —
         exactly the madd being timed — so the count comes out short and the
         panel reports a deficit the reader does not have. Auto gain control
         moves the level under the gate the same way. All three off. */
      navigator.mediaDevices.getUserMedia({ audio: {
        echoCancellation: false, noiseSuppression: false, autoGainControl: false
      } }).then(function (stream) {
        st.stream = stream;
        var mr = new MediaRecorder(stream);
        st.mr = mr; st.chunks = [];
        mr.ondataavailable = function (e) { if (e.data && e.data.size) st.chunks.push(e.data); };
        mr.onstop = function () {
          try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { }
          var blob = new Blob(st.chunks, { type: (st.chunks[0] && st.chunks[0].type) || 'audio/webm' });
          if (st.url) { try { URL.revokeObjectURL(st.url); } catch (e) { } }
          st.url = URL.createObjectURL(blob); st.blob = blob;
          st.state = 'done'; clearInterval(st.timer); st.timer = null;
          if (hooks.onstate) hooks.onstate(st);
          if (hooks.ondone) hooks.ondone(blob, st.url);
        };
        st.state = 'rec'; st.t0 = Date.now(); mr.start();
        st.timer = setInterval(function () { if (hooks.onstate) hooks.onstate(st); }, 250);
        if (hooks.onstate) hooks.onstate(st);
      }).catch(function (e) { fail(e && e.name === 'NotAllowedError' ? 'denied' : 'nodevice'); });
    };
    st.stop = function () { try { if (st.mr && st.mr.state !== 'inactive') st.mr.stop(); } catch (e) { } };
    st.elapsed = function () { return st.t0 ? Date.now() - st.t0 : 0; };
    return st;
  };

  TJC.DISCLAIMER_AR = 'تقدير آلي — قد يخطئ، راجع معلمك';
  TJC.DISCLAIMER_EN = 'Automated estimate — it can be wrong, check with your teacher';

  /* exposed for the node tests: the maths is the part that must be checked */
  TJC._segments = segments;
  TJC._harakahUnit = harakahUnit;
  TJC._measure = measure;

  root.TJCorrector = TJC;
  if (typeof module === 'object' && module.exports) module.exports = TJC;
}(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this)));
