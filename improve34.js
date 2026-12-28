/* MIHRABI - the audio download inside the APK: when the native service gives up, the page's own
   queue finishes the same surah instead of showing «التنزيل ما كملش»; and every stop now says
   where it stopped and why, not a generic line. */
(function () {
  'use strict';
  if (window.__mih34) return; window.__mih34 = 1;
  if (!window.MIH) return;
  var AR = function () { try { return MIH.isAr ? MIH.isAr() : true; } catch (e) { return true; } };

  /* clearer reasons: the two the old code left unmapped */
  var oldReason = MIH.dlReason;
  MIH.dlReason = function (e) {
    var m = String((e && e.message) || e || '');
    if (m === 'dl-stopped') return AR() ? 'خدمة التحميل وقفت من غير ما تقول السبب — جربناها تاني من المتصفح' : 'The download service stopped without a reason - the page took over';
    if (m === 'dl-timeout') return AR() ? 'التحميل وقف من غير أي تقدم لمدة ساعة' : 'The download made no progress for an hour';
    if (m.indexOf('stopped @') === 0) return AR() ? ('التحميل وقف عند: ' + m.slice(10)) : ('Download stopped at: ' + m.slice(10));
    if (m === 'no-url') return AR() ? 'مفيش رابط للقارئ ده' : 'No URL for that reciter';
    if (/^http \d+/.test(m)) return AR() ? ('السيرفر رفض الملف (' + m + ')') : ('The server refused the file (' + m + ')');
    try { return oldReason ? oldReason(e) : m; } catch (err) { return m; }
  };

  /* the page queue, used when the native service stops */
  function queueDownload(rid, n, onProgress) {
    if (!window.MIH_DLQ || !MIH_DLQ.startAudio) return Promise.reject(new Error('service'));
    var k = 'a:' + rid + ':' + n;
    return MIH_DLQ.startAudio(rid, n).then(function () {
      return new Promise(function (resolve, reject) {
        var t0 = Date.now();
        var iv = setInterval(function () {
          MIH_DLQ.list().then(function (rows) {
            var r = rows.filter(function (x) { return x.k === k; })[0];
            if (!r) return;
            if (r.state === 'done') {
              clearInterval(iv);
              if (!MIH.state.downloads || typeof MIH.state.downloads !== 'object') MIH.state.downloads = {};
              MIH.state.downloads[String(rid) + ':' + String(n)] = { bytes: r.got || 0, at: new Date().toISOString() };
              try { MIH.save(); } catch (e) { }
              if (onProgress) onProgress(100, r.got || 0);
              resolve(r.got || 1);
            } else if (Date.now() - t0 > 10 * 60 * 1000) {
              clearInterval(iv); reject(new Error('dl-timeout'));
            } else if (onProgress && r.got) {
              onProgress(Math.min(99, Math.round(r.got / 2000000 * 100)), r.got);
            }
          });
        }, 900);
      });
    });
  }

  var orig = MIH.dlSurah;
  if (typeof orig === 'function') {
    MIH.dlSurah = function (rid, n, onProgress, signal) {
      return orig.call(MIH, rid, n, onProgress, signal).catch(function (e) {
        var m = String((e && e.message) || '');
        /* only the native side's own failures fall back; a real HTTP refusal is reported as it is */
        if (!/^(service|dl-stopped|dl-timeout|stopped @)/.test(m)) throw e;
        try { MIH.toast && MIH.toast(AR() ? 'خدمة التطبيق وقفت — بنكمل من المتصفح' : 'The app service stopped - finishing in the page'); } catch (x) { }
        return queueDownload(rid, n, onProgress);
      });
    };
  }
})();
