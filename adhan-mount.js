/* تركيب قسم الأذان: مكوّنات صاحب المشروع (adhan.umd.min.js ثم adhan-settings.js ثم adhan-system.js)
   في نفس مكان قسم الأذان القديم جوه الإعدادات. مفيش قسم تاني ولا شاشة جديدة.
   الأصوات: ملفات الأذان الأربعة عندنا بالاسم نفسه، وبتتنسخ إلى res/raw وقت بناء الـAPK. */
(function () {
  'use strict';
  var MIH = window.MIH;
  if (!MIH || !window.startAdhan) return;
  var SOUNDS = {
    'الحرم المكي': 'adhan_alharam_makki',
    'إسلام صبحي': 'adhan_islam_sobhi',
    'محمد طارق': 'adhan_mohamed_tarek',
    'ناصر القطامي': 'adhan_nasser_alqatami'
  };
  var mounted = null;
  function mount() {
    var el = document.getElementById('adhan-mount');
    if (!el) { mounted = null; return; }
    if (mounted === el && el.getAttribute('data-ready') === '1') return;
    mounted = el;
    try {
      window.startAdhan({ el: el, sounds: SOUNDS });
      el.setAttribute('data-ready', '1');
    } catch (e) {
      el.textContent = 'تعذّر تشغيل قسم الأذان: ' + (e && e.message ? e.message : e);
    }
  }
  /* the settings view is re-rendered on every visit, so the mount follows the node */
  var t = setInterval(mount, 400);
  document.addEventListener('click', function () { setTimeout(mount, 60); });
  window.addEventListener('hashchange', function () { setTimeout(mount, 120); });
  setTimeout(function () { clearInterval(t); }, 120000);
  mount();
})();
