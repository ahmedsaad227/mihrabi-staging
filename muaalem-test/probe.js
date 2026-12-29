/* MIHRABI — tajweed-on-device probe page.
   Loads the obadx int8 fastconformer model in the browser, records (or plays a
   bundled recitation), and prints the measured timings. Nothing is uploaded. */
import { initModel, getModelCacheInfo, clearModelCache, createRecognizer } from './inference.js';
import { initQuran, quranSearch, quranExplain, quranMoshafDefaults } from './quran.js';
import { MicRecorder, fileToPcm } from './audio.js';
import { compare } from './compare.js';

const $ = (id) => document.getElementById(id);
const heapMB = () => (performance.memory ? performance.memory.usedJSHeapSize / 1048576 : null);
const ms = (x) => (x == null ? '—' : Math.round(x) + ' م.ث');
const MB = (b) => (b == null ? '—' : (b / 1048576).toFixed(1) + ' ميجا');

let modelInfo = null, quranReady = false, busy = false;
let REF = null;
const QP = new URLSearchParams(location.search);
const PATH_B = QP.get('path') === 'b';
async function loadRef() { if (!REF) REF = await (await fetch('data/ref-phonemes.json')).json(); }
function refWords() {
  const range = QP.get('ayah') || '113:1-3';
  const m = range.match(/^(\d+):(\d+)(?:-(\d+))?$/);
  if (!m) return null;
  const s = +m[1], a0 = +m[2], a1 = +(m[3] || m[2]);
  const words = [];
  for (let a = a0; a <= a1; a++) { const k = s + ':' + a; if (REF[k]) words.push(REF[k].phonemes); }
  return words.length ? words : null;
}
const T0 = performance.now();
function report(stage, extra) {
  try {
    fetch('/metric', { method: 'POST', body: JSON.stringify(Object.assign({
      stage: stage, at: Math.round(performance.now()), load: $('m-load').textContent,
      infer: $('m-infer').textContent, len: $('m-len').textContent,
      heap: $('m-heap').textContent, heap2: $('m-heap2').textContent,
      cache: $('m-cache').textContent, threads: $('m-threads').textContent
    }, extra || {})) });
  } catch (e) { }
}

function status(t, isErr) {
  $('status').textContent = t;
  $('status').style.color = isErr ? '#b0413a' : '';
}
function enable(on) {
  $('mic').disabled = !on || busy;
  $('sample').disabled = !on || busy;
  $('clear').disabled = !on || busy;
}

async function boot() {
  try {
    if (!PATH_B) {
      status('جارٍ تحميل quran-transcript (Pyodide)…');
      await initQuran(() => {});
      quranReady = true;
    } else {
      status('مسار ب: بدون بايثون — تحميل الموديل فقط…');
    }
    status('جارٍ تحميل الموديل (≈١٢٠ ميجا في أول مرة)…');
    $('bar').hidden = false;
    modelInfo = await initModel(
      (key) => status('تحميل: ' + key),
      (loaded, total) => {
        if (total) { $('bar').value = Math.round((loaded / total) * 100); }
      }
    );
    $('bar').hidden = true;
    const load = performance.now() - T0;
    $('m-load').textContent = ms(load);
    $('m-heap').textContent = MB(heapMB() * 1048576);
    $('m-threads').textContent = String(modelInfo.modelThreads || 1);
    const cache = await getModelCacheInfo();
    $('m-cache').textContent = MB(cache.bytes) + ' (' + cache.entries + ' ملف)';
    $('env').textContent = 'SAB: ' + (self.crossOriginIsolated ? 'متاح' : 'غير متاح') +
      ' · جهاز: ' + navigator.hardwareConcurrency + ' خيط · ' + navigator.userAgent.slice(0, 80);
    status('جاهز — سجّل أو استخدم التلاوة الجاهزة.');
    enable(true);
    report('ready');
  } catch (e) {
    console.error(e);
    status('تعذّر التحضير: ' + e.message, true);
  }
}

async function runSearch(phonemesText) {
  if (!quranReady) return null;
  const out = quranSearch(phonemesText, 0.1);
  const results = out.results || [];
  if (!results.length) { render(null, null); return null; }
  const r = results[0];
  let expl = null;
  try {
    expl = quranExplain(r.start[0], r.start[1], phonemesText, {
      snippet: r.uthmani, endSura: r.end[0], endAya: r.end[1],
      wordStart: r.start[2], wordEnd: r.end[2], settings: quranMoshafDefaults()
    });
  } catch (e) { console.warn('explain failed', e); }
  render(r, expl);
  return { r, expl };
}

function render(r, expl) {
  const box = $('out');
  box.replaceChildren();
  if (!r) { box.innerHTML = '<div class="muted">لم أتعرّف على آية مطابقة. أعد التسجيل.</div>'; return; }
  const head = document.createElement('div');
  head.className = 'muted';
  head.textContent = 'الآية المطابقة: سورة ' + r.start[0] + ' · الآية ' + r.start[1];
  const aya = document.createElement('div');
  aya.className = 'ayah';
  aya.textContent = (expl && expl.uthmani_text) || r.uthmani;
  box.append(head, aya);
  const errs = (expl && expl.errors) || [];
  if (!errs.length) {
    const p = document.createElement('div');
    p.className = 'muted';
    p.textContent = 'لم يرصد النموذج ملاحظات. اعرضها على شيخك للتأكد.';
    box.appendChild(p);
  }
  errs.slice(0, 8).forEach((e) => {
    const d = document.createElement('div');
    d.className = 'err';
    const rule = e.ref_tajweed_rules && e.ref_tajweed_rules[0] && e.ref_tajweed_rules[0].name && e.ref_tajweed_rules[0].name.ar;
    d.innerHTML = '<b>' + (e.error_type || 'ملاحظة') + '</b>' +
      (rule ? ' · ' + rule : '') +
      (e.expected_len > 0 && e.predicted_len >= 0 && e.expected_len !== e.predicted_len
        ? ' · المطلوب ' + e.expected_len + ' والمسموع ' + e.predicted_len : '');
    box.appendChild(d);
  });
  if (expl && expl.phonemes_text) {
    const ph = document.createElement('div');
    ph.className = 'ph';
    ph.textContent = expl.phonemes_text.slice(0, 400);
    box.appendChild(ph);
  }
}

/* ---- microphone ---- */
let rec = null, recognizer = null, recPromise = null, tStop = 0, seconds = 0;
$('mic').onclick = async () => {
  if (busy) return;
  if (rec) {                       /* stop */
    rec.stop();
    rec = null;
    $('mic').classList.remove('on');
    $('mic').textContent = '🎙️ سجّل';
    busy = true; enable(false);
    status('يعالج…');
    try {
      await recPromise;
      const res = await recognizer.flush();
      const infer = performance.now() - tStop;
      $('m-infer').textContent = ms(infer);
      $('m-len').textContent = seconds.toFixed(1) + ' ث';
      $('m-heap2').textContent = MB(heapMB() * 1048576);
      await runSearch(res.phonemesText);
      status('تم.');
    } catch (e) { console.error(e); status('خطأ في المعالجة: ' + e.message, true); }
    busy = false; enable(true);
    return;
  }
  busy = true;
  status('يفتح الميكروفون…');
  recognizer = createRecognizer({ onPhonemes: () => {} });
  rec = new MicRecorder();
  seconds = 0;
  const t0 = performance.now();
  recPromise = rec.start(() => {}, (chunk) => recognizer.feed(chunk)).then(() => {
    seconds = (performance.now() - t0) / 1000;
  });
  tStop = performance.now();
  $('mic').classList.add('on');
  $('mic').textContent = '⏹️ إيقاف';
  busy = false; enable(true);
  status('يسجّل… اضغط إيقاف عند نهاية الآية (١٠–١٥ ثانية).');
};

/* ---- bundled recitation, for a repeatable measurement ---- */
$('sample').onclick = async () => {
  if (busy) return;
  busy = true; enable(false);
  try {
    status('يقرأ التلاوة الجاهزة…');
    const name = (new URLSearchParams(location.search).get('sample')) || 'sample-12s.mp3';
    const blob = await (await fetch(name)).blob();
    const file = new File([blob], 'sample.mp3', { type: 'audio/mpeg' });
    const audio = await fileToPcm(file);
    $('m-len').textContent = audio.seconds.toFixed(1) + ' ث';
    recognizer = createRecognizer({ onPhonemes: () => {} });
    status('يعالج…');
    const t = performance.now();
    const chunk = 1600;
    for (let off = 0; off < audio.wav.length; off += chunk) {
      await recognizer.feed(audio.wav.subarray(off, off + chunk));
    }
    const res = await recognizer.flush();
    $('m-infer').textContent = ms(performance.now() - t);
    $('m-heap2').textContent = MB(heapMB() * 1048576);
    if (PATH_B) {
      await loadRef();
      const rw = refWords();
      if (rw) {
        const t2 = performance.now();
        const cmp = compare(rw, res.phonemesText);
        $('m-align').textContent = ms(performance.now() - t2);
        const box = $('out');
        box.replaceChildren();
        const h2 = document.createElement('div');
        h2.className = 'muted';
        h2.textContent = 'مسار ب — مقارنة فونيمات بدون بايثون · فرق ' + cmp.distance + ' من ' + cmp.refLen + ' (' + (cmp.ratio * 100).toFixed(1) + '٪) · ' + cmp.errorCount + ' موضع';
        const ph = document.createElement('div');
        ph.className = 'ph';
        ph.textContent = 'المرجع: ' + rw.join('').slice(0, 160) + '\nالمسموع: ' + res.phonemesText.slice(0, 160);
        box.append(h2, ph);
        cmp.errors.forEach((e) => {
          const d = document.createElement('div');
          d.className = 'err';
          d.textContent = e.op + ' · كلمة ' + (e.word + 1) + ' · …' + e.context + '…';
          box.appendChild(d);
        });
      }
      status('تم (مسار ب).');
      report('done-b');
    } else {
      await runSearch(res.phonemesText);
      status('تم.');
      report('done', { out: ($('out').innerText || '').slice(0, 300) });
    }
  } catch (e) { console.error(e); status('خطأ: ' + e.message, true); }
  busy = false; enable(true);
};

$('clear').onclick = async () => {
  const ok = await clearModelCache();
  const cache = await getModelCacheInfo();
  $('m-cache').textContent = MB(cache.bytes) + ' (' + cache.entries + ' ملف)';
  status(ok ? 'امتُسح كاش الموديل — المساحة رجعت. أعد التحميل لو أردت التصحيح.' : 'لا يوجد كاش.', !ok);
};

boot().then(() => {
  if (location.search.indexOf('auto') >= 0) setTimeout(() => { const b = $('sample'); if (b && !b.disabled) b.click(); }, 300);
});
