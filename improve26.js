/* improve26.js - a visible gold frame on the right and left of the mushaf page view.
   Nothing in the page, its text, its splitting or its plate files changes: two strips are
   laid over the page edges - 8px of page surround and then a 1.5px gold line - so the page
   reads as inside a frame and no verse line sits on the screen edge. */
(function () {
  'use strict';
  var GOLD = '#B8862F';
  function mk(side) {
    var d = document.createElement('div');
    d.setAttribute('aria-hidden', 'true');
    d.style.cssText = 'position:absolute;top:0;bottom:0;width:9.5px;background:#FFFFFF;pointer-events:none;z-index:9;' +
      (side === 'l' ? 'left:0;border-right:1.5px solid ' + GOLD : 'right:0;border-left:1.5px solid ' + GOLD);
    return d;
  }
  function apply() {
    if ((location.hash || '').indexOf('#/mushaf') !== 0) return;
    var mvi = document.getElementById('mvi');
    var stage = document.getElementById('mvi-stage') || document.querySelector('.mvi-stage');
    if (!mvi || !stage) return;
    if (mvi.getAttribute('data-mode') !== 'page') return;
    if (stage.classList.contains('is-zoom')) return;
    if (getComputedStyle(stage).position === 'static') stage.style.position = 'relative';
    var l = document.getElementById('mih-frame-l'), r = document.getElementById('mih-frame-r');
    if (!l) { l = mk('l'); l.id = 'mih-frame-l'; stage.appendChild(l); }
    if (!r) { r = mk('r'); r.id = 'mih-frame-r'; stage.appendChild(r); }
    /* where the page itself starts: full-bleed pages take the screen edge, a page that
       already sits inside the screen (landscape) keeps the frame on its own edge */
    var img = stage.querySelector('.mvi-cell.on img') || stage.querySelector('img');
    var sr = stage.getBoundingClientRect();
    var il = 0, ir = sr.width;
    if (img) {
      var irr = img.getBoundingClientRect();
      if (irr.left - sr.left > 14) { il = Math.round(irr.left - sr.left) - 9.5; ir = Math.round(irr.right - sr.left) + 9.5; }
    }
    l.style.left = Math.max(0, il) + 'px';
    r.style.right = Math.max(0, sr.width - ir) + 'px';
  }
  setInterval(apply, 700);
  window.addEventListener('hashchange', function () { setTimeout(apply, 120); });
  if (document.readyState === 'complete') setTimeout(apply, 0);
  else window.addEventListener('load', function () { setTimeout(apply, 0); });
})();
