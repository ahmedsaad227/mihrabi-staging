/* تركيب الذكر الآلي: مكوّن صاحب المشروع (dhikr.js) جوه الإعدادات.
   التسجيلات الثمانية في audio/dhikr/ للاستماع داخل الصفحة، وبتتنسخ إلى res/raw وقت بناء الـAPK.
   الوضع الافتراضي: مكتوب + تنبيه قصير، والوضع الصوتي متاح. */
(function () {
  'use strict';
  if (!window.startDhikr) return;
  var mounted = null;
  function mount() {
    var el = document.getElementById('dhikr-mount');
    if (!el) { mounted = null; return; }
    if (mounted === el && el.getAttribute('data-ready') === '1') return;
    mounted = el;
    try {
      window.startDhikr({ el: el });
      el.setAttribute('data-ready', '1');
    } catch (e) {
      el.textContent = 'تعذّر تشغيل الذكر الآلي: ' + (e && e.message ? e.message : e);
    }
  }
  var t = setInterval(mount, 400);
  document.addEventListener('click', function () { setTimeout(mount, 60); });
  window.addEventListener('hashchange', function () { setTimeout(mount, 120); });
  setTimeout(function () { clearInterval(t); }, 120000);
  mount();
})();
