/* الذكر الآلي — مِحرابي
   startDhikr({ el: document.getElementById('dhikr') });
   التسجيلات: نسخة في audio/dhikr/ للتجربة داخل الصفحة، ونسخة في res/raw للإشعارات */
function startDhikr({ el }) {
  const LIST = [
    ['salawat', 'اللهم صلِّ وسلِّم على نبينا محمد'],
    ['subhan', 'سبحان الله'],
    ['hamd', 'الحمد لله'],
    ['tahlil', 'لا إله إلا الله'],
    ['takbir', 'الله أكبر'],
    ['istighfar', 'أستغفر الله'],
    ['hawqala', 'لا حول ولا قوة إلا بالله'],
    ['bihamdih', 'سبحان الله وبحمده، سبحان الله العظيم']
  ];
  const LN = window.Capacitor?.Plugins?.LocalNotifications;
  const BASE = 80000, MAX = 200;
  let s = { on: false, mode: 'text', every: 30, quiet: true, ids: ['salawat', 'subhan'] };
  try { s = { ...s, ...JSON.parse(localStorage.getItem('dhikr')) }; } catch {}
  let queue = Promise.resolve();
  const audio = new Audio();

  el.innerHTML = `
    <style>
      .dk{direction:rtl;color:#f4efe2;background:#234a69;padding:16px;border-radius:20px}
      .dk button,.dk select{font:inherit;color:inherit;background:#2d5878;border:1px solid #ffffff33;border-radius:14px;padding:10px 14px}
      .dk .dk-power{width:100%;font-size:22px;padding:18px}
      .dk .on{border-color:#d9b45b;background:#d9b45b33}
      .dk-line{display:flex;justify-content:space-between;align-items:center;margin:12px 0;gap:8px;flex-wrap:wrap}
      .dk-line select{max-width:100%;min-width:0;flex:1 1 140px}
      .dk-line input[type=checkbox]{width:22px;height:22px}
      .dk h3{margin:14px 0 8px}
      .dk-item{display:flex;gap:8px;margin-bottom:8px}
      .dk-item button:first-child{flex:1;text-align:right}
    </style>
    <div class="dk">
      <button type="button" class="dk-power"></button>
      <p data-status aria-live="polite"></p>
      <label class="dk-line">طريقة التذكير
        <select data-k="mode"><option value="voice">صوت وكتابة</option><option value="text">مكتوب بدون صوت</option></select></label>
      <label class="dk-line">كل
        <select data-k="every">${[10, 15, 30, 60, 120].map(n => `<option value="${n}">${n} دقيقة</option>`).join('')}</select></label>
      <label class="dk-line">هدوء من 10 مساءً إلى 6 صباحاً <input type="checkbox" data-k="quiet"></label>
      <h3 data-count>الأذكار</h3>
      <div data-list></div>
    </div>`;
  const $ = q => el.querySelector(q);
  const status = $('[data-status]'), power = $('.dk-power');

  async function schedule(c) {
    if (!LN) return 'التذكير يعمل داخل تطبيق أندرويد فقط.';
    const old = (await LN.getPending()).notifications.filter(n => n.id >= BASE && n.id < BASE + 1000);
    if (old.length) await LN.cancel({ notifications: old.map(n => ({ id: n.id })) });
    if (!c.on) return 'متوقف';
    if (!c.ids.length) return 'اختر ذكراً واحداً على الأقل.';
    let perm = await LN.checkPermissions();
    if (perm.display !== 'granted') perm = await LN.requestPermissions();
    if (perm.display !== 'granted') return 'فعّل إذن الإشعارات.';

    const chosen = LIST.filter(([id]) => c.ids.includes(id));
    if (c.mode === 'voice')
      for (const [id, text] of chosen)
        await LN.createChannel({ id: `dhikr-${id}`, name: text, sound: `${id}.mp3`, importance: 4 });
    else await LN.createChannel({ id: 'dhikr-text', name: 'ذكر مكتوب', importance: 2 });

    const list = [], now = Date.now(), end = now + 7 * 86400000;
    for (let t = now + c.every * 60000; t < end && list.length < MAX; t += c.every * 60000) {
      const at = new Date(t), h = at.getHours();
      if (c.quiet && (h >= 22 || h < 6)) continue;
      const [id, text] = chosen[list.length % chosen.length];
      list.push({ id: BASE + list.length, title: 'ذكر', body: text,
        channelId: c.mode === 'voice' ? `dhikr-${id}` : 'dhikr-text',
        schedule: { at, allowWhileIdle: true } });
    }
    await LN.schedule({ notifications: list });
    const last = list[list.length - 1].schedule.at;
    return `شغال. الجاي ${list[0].schedule.at.toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' })}، ومجدول حتى ${last.toLocaleDateString('ar-EG', { weekday: 'long' })}.`;
  }

  function apply() {
    try { localStorage.setItem('dhikr', JSON.stringify(s)); } catch {}
    draw();
    const c = { ...s, ids: [...s.ids] };
    queue = queue.then(() => schedule(c))
      .catch(() => 'تعذرت الجدولة. حاول مرة أخرى.')
      .then(m => (status.textContent = m));
  }

  function draw() {
    power.textContent = s.on ? '⏸️ إيقاف التذكير' : '▶️ تشغيل التذكير';
    power.classList.toggle('on', s.on);
    el.querySelectorAll('[data-k]').forEach(i => {
      if (i.type === 'checkbox') i.checked = s[i.dataset.k];
      else i.value = s[i.dataset.k];
    });
    /* the count sits on the heading, so he sees how many he picked without counting rows */
    var hd = $('[data-count]');
    if (hd) hd.textContent = 'الأذكار · ' + s.ids.length.toLocaleString('ar-EG') + ' مختار';
    const box = $('[data-list]');
    box.textContent = '';
    for (const [id, text] of LIST) {
      const row = document.createElement('div'), pick = document.createElement('button'), play = document.createElement('button');
      row.className = 'dk-item';
      const on = s.ids.includes(id);
      pick.type = play.type = 'button';
      pick.textContent = `${on ? '✓ ' : ''}${text}`;
      pick.className = on ? 'on' : '';
      pick.setAttribute('aria-pressed', on);
      pick.onclick = () => { s.ids = on ? s.ids.filter(x => x !== id) : [...s.ids, id]; apply(); };
      play.textContent = '🔊';
      play.setAttribute('aria-label', `استماع: ${text}`);
      play.onclick = () => {
        audio.src = `audio/dhikr/${id}.mp3`;
        audio.play().catch(() => (status.textContent = `لم أجد تسجيل ${id}.mp3`));
      };
      row.append(pick, play);
      box.appendChild(row);
    }
  }

  power.onclick = () => { s.on = !s.on; apply(); };
  el.querySelectorAll('[data-k]').forEach(i => i.onchange = () => {
    const k = i.dataset.k;
    s[k] = i.type === 'checkbox' ? i.checked : k === 'every' ? Number(i.value) : i.value;
    apply();
  });
  apply();
}
