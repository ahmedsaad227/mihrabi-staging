/* نظام الأذان: المواقيت + الإعدادات + الإشعارات — مِحرابي
   يحتاج قبله: adhan.umd.min.js ثم adhan-settings.js
   startAdhan({
     el: document.getElementById('adhan'),
     sounds: { 'مشاري العفاسي': 'mishary.mp3' }   // الملفات في android/app/src/main/res/raw
   }); */
function startAdhan({ el, sounds }) {
  const NAMES = { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
  const BASE = 70000, DAYS = 7;
  const LN = window.Capacitor?.Plugins?.LocalNotifications;
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  let place = read('adhan:place') || { lat: 30.0444, lng: 31.2357, label: 'القاهرة (افتراضي)' };
  let settings, queue = Promise.resolve();

  function timesFor(date, s) {
    const method = { egypt: 'Egyptian', makkah: 'UmmAlQura', mwl: 'MuslimWorldLeague' }[s.method];
    const params = adhan.CalculationMethod[method]();
    params.madhab = s.madhab === 'hanafi' ? adhan.Madhab.Hanafi : adhan.Madhab.Shafi;
    return new adhan.PrayerTimes(new adhan.Coordinates(place.lat, place.lng), date, params);
  }

  async function schedule(s) {
    if (!LN) return 'الإشعارات تعمل داخل تطبيق أندرويد فقط.';
    let perm = await LN.checkPermissions();
    if (perm.display !== 'granted') perm = await LN.requestPermissions();
    if (perm.display !== 'granted') return 'فعّل إذن الإشعارات من إعدادات الموبايل.';

    const old = (await LN.getPending()).notifications.filter(n => n.id >= BASE && n.id < BASE + 1000);
    if (old.length) await LN.cancel({ notifications: old.map(n => ({ id: n.id })) });

    const list = [], channels = new Map();
    for (let d = 0; d < DAYS; d++) {
      const date = new Date();
      date.setDate(date.getDate() + d);
      const t = timesFor(date, s);
      Object.keys(NAMES).forEach((key, k) => {
        const p = s.prayers[key], name = NAMES[key];
        if (!p.on) return;
        const add = (slot, mins, title, mode) => {
          const at = new Date(t[key].getTime() + mins * 60000);
          if (at <= new Date()) return;
          const sound = mode === 'adhan' ? sounds[p.voice] : undefined;
          // القناة لا يتغير صوتها بعد إنشائها، لذلك لكل صوت قناة
          const channelId = mode === 'silent' ? 'silent' : sound ? `adhan-${sound}` : 'beep';
          channels.set(channelId, { id: channelId, name: sound ? `أذان ${p.voice}` : mode === 'silent' ? 'صامت' : 'تنبيه',
            sound, importance: mode === 'silent' ? 2 : 5 });
          list.push({ id: BASE + d * 15 + k * 3 + slot, title, body: place.label, channelId,
            schedule: { at, allowWhileIdle: true } });
        };
        add(0, 0, `حان الآن أذان ${name}`, p.mode);
        if (p.before) add(1, -p.before, `باقي ${p.before} دقيقة على ${name}`, 'beep');
        if (p.iqama) add(2, p.iqama, `إقامة صلاة ${name}`, 'beep');
      });
    }
    for (const c of channels.values()) await LN.createChannel(c);
    if (list.length) await LN.schedule({ notifications: list });
    const exact = await LN.checkExactNotificationSetting?.();
    if (exact && exact.exact_alarm !== 'granted') return 'فعّل «المنبهات والتذكيرات» حتى لا يتأخر الأذان.';
    return `تمت جدولة ${list.length} تنبيه لمدة ${DAYS} أيام.`;
  }

  el.innerHTML = `<div dir="rtl">
    <p data-status aria-live="polite"></p>
    <button type="button" data-loc>📍 تحديد موقعي</button>
    <div data-settings></div></div>`;
  const status = el.querySelector('[data-status]');

  // عملية جدولة واحدة في المرة
  const refresh = () => {
    const s = settings;
    queue = queue.then(() => schedule(s))
      .catch(() => 'تعذرت جدولة الأذان. أعد المحاولة.')
      .then(msg => (status.textContent = `${place.label} — ${msg}`));
  };

  function draw() {
    const t = timesFor(new Date(), read('adhan') || { method: 'egypt', madhab: 'standard' });
    const times = {};
    for (const k in NAMES) times[k] = t[k].toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' });
    let last = '';
    initAdhan({
      el: el.querySelector('[data-settings]'), muezzins: Object.keys(sounds), times,
      onChange: s => {
        const calc = s.method + s.madhab;
        const redraw = last && calc !== last;
        last = calc;
        settings = s;
        if (redraw) setTimeout(draw); else refresh();
      }
    });
  }

  el.querySelector('[data-loc]').onclick = () => {
    status.textContent = 'جارٍ تحديد الموقع…';
    navigator.geolocation.getCurrentPosition(pos => {
      place = { lat: pos.coords.latitude, lng: pos.coords.longitude, label: 'موقعك الحالي' };
      try { localStorage.setItem('adhan:place', JSON.stringify(place)); } catch {}
      draw();
    }, () => (status.textContent = 'تعذر تحديد الموقع. تأكد من الإذن وتشغيل GPS.'), { timeout: 15000 });
  };
  draw();
}
