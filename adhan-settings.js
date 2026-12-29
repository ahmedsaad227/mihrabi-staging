/* إعدادات المؤذن — مِحرابي
   initAdhan({
     el: document.getElementById('adhan'),
     muezzins: ['مشاري العفاسي', ...],              // أسماء ملفات الأذان المتاحة عندك
     times: { fajr: '05:17', ... },                  // اختياري، من حساب المواقيت عندك
     onChange: settings => { ... جدولة الإشعارات ... }
   }); */
function initAdhan({ el, muezzins, times = {}, onChange = () => {} }) {
  const PRAYERS = [['fajr', 'الفجر'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']];
  const FIELDS = [
    ['mode', 'التنبيه', [['adhan', 'أذان'], ['beep', 'تنبيه قصير'], ['silent', 'صامت']]],
    ['voice', 'المؤذن', muezzins.map(m => [m, m])],
    ['before', 'تذكير قبل الأذان', [0, 5, 10, 15, 30].map(n => [n, n ? `${n} دقيقة` : 'بدون'])],
    ['iqama', 'تذكير الإقامة', [0, 10, 15, 20, 25].map(n => [n, n ? `بعد ${n} دقيقة` : 'بدون'])]
  ];
  const GENERAL = [
    ['method', 'طريقة الحساب', [['egypt', 'الهيئة المصرية للمساحة'], ['makkah', 'أم القرى'], ['mwl', 'رابطة العالم الإسلامي']]],
    ['madhab', 'وقت العصر', [['standard', 'الجمهور'], ['hanafi', 'الحنفي']]]
  ];
  const one = () => ({ on: true, mode: 'adhan', voice: muezzins[0], before: 0, iqama: 0 });
  let s = { method: 'egypt', madhab: 'standard', prayers: {} };
  try { s = { ...s, ...JSON.parse(localStorage.getItem('adhan')) }; } catch {}
  for (const [id] of PRAYERS) s.prayers[id] = { ...one(), ...s.prayers[id] };
  let openId = 'fajr';

  const save = () => {
    try { localStorage.setItem('adhan', JSON.stringify(s)); } catch {}
    onChange(structuredClone(s));
  };
  const make = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };
  function field([key, label, options], target) {
    const row = make('label', 'ad-row', label), sel = make('select');
    for (const [v, t] of options) sel.add(new Option(t, v));
    sel.value = target[key];
    sel.onchange = () => {
      target[key] = typeof options[0][0] === 'number' ? Number(sel.value) : sel.value;
      save();
      render();
    };
    row.appendChild(sel);
    return row;
  }

  function render() {
    el.innerHTML = `<style>
      .ad{direction:rtl;background:#0e1826;color:#f4efe2;padding:16px;min-height:100%;box-sizing:border-box}
      .ad h2{margin:0 0 12px;color:#d9b45b}
      .ad-card{background:#ffffff0d;border:1px solid #ffffff1a;border-radius:18px;margin-bottom:10px;padding:0 14px}
      .ad-card.open{border-color:#d9b45b}
      .ad-head{display:flex;align-items:center;gap:10px;padding:14px 0}
      .ad-head button{flex:1;display:flex;flex-direction:column;align-items:flex-start;background:none;border:0;color:inherit;font:inherit;font-size:19px;cursor:pointer}
      .ad-head small{font-size:12px;opacity:.65}
      .ad-head input{width:24px;height:24px;accent-color:#d9b45b}
      .ad-row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 0;border-top:1px solid #ffffff14}
      .ad select{font:inherit;background:#17283f;color:inherit;border:1px solid #ffffff26;border-radius:10px;padding:6px;max-width:58%}
      .ad-all{width:100%;margin:4px 0 12px;padding:10px;border-radius:12px;border:1px solid #d9b45b;background:none;color:#d9b45b;font:inherit}
    </style><div class="ad"><h2>المؤذن</h2></div>`;
    const root = el.querySelector('.ad');
    for (const [id, name] of PRAYERS) {
      const p = s.prayers[id], open = id === openId;
      const card = make('div', 'ad-card' + (open ? ' open' : ''));
      const head = make('div', 'ad-head'), title = make('button', '', `${name} ${times[id] || ''}`);
      title.type = 'button';
      title.setAttribute('aria-expanded', open);
      title.appendChild(make('small', '', !p.on ? 'متوقف' : p.mode === 'adhan' ? `أذان: ${p.voice || ''}` : p.mode === 'beep' ? 'تنبيه قصير' : 'صامت'));
      title.onclick = () => { openId = open ? '' : id; render(); };
      const sw = make('input');
      sw.type = 'checkbox';
      sw.checked = p.on;
      sw.setAttribute('aria-label', `تنبيه ${name}`);
      sw.onchange = () => { p.on = sw.checked; save(); render(); };
      head.append(title, sw);
      card.appendChild(head);
      if (open) {
        for (const f of FIELDS) if (f[0] !== 'voice' || p.mode === 'adhan') card.appendChild(field(f, p));
        const all = make('button', 'ad-all', 'طبّق على كل الصلوات');
        all.type = 'button';
        all.onclick = () => {
          for (const [other] of PRAYERS) s.prayers[other] = { ...p };
          save();
          render();
        };
        card.appendChild(all);
      }
      root.appendChild(card);
    }
    const general = make('div', 'ad-card');
    for (const f of GENERAL) general.appendChild(field(f, s));
    root.appendChild(general);
  }
  render();
  onChange(structuredClone(s));
  return { get: () => structuredClone(s) };
}
