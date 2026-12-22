/* improve26.js - mushaf page inside a gold frame, no letter cut, gold line in the white
   space outside the page (never on the printed ornament).
   variant A: the page keeps its printed ornament, clipped a few px inside the frame.
   variant B: the printed side ornament is cropped away completely and the frame sits in
   clean paper white. Both scale the plate by its TEXT box, so no letter is ever cut. */
(function () {
  'use strict';
  var GOLD = '#B8862F', LINE = 1.5;
  var TX0 = 48, TX1 = 757, TY0 = 143, TY1 = 1131, NW = 807, NH = 1205;
  function variant() { return 'B'; }
  function landVariant() { return 'B'; } /* landscape always fills the width and scrolls down */
  function pageMode() {
    if ((location.hash || '').indexOf('#/mushaf') !== 0) return null;
    var mvi = document.getElementById('mvi');
    if (!mvi || mvi.getAttribute('data-mode') !== 'page') return null;
    var stage = document.getElementById('mvi-stage') || document.querySelector('.mvi-stage');
    if (!stage || stage.classList.contains('is-zoom')) return null;
    var img = stage.querySelector('.mvi-cell.on img') || stage.querySelector('.mvi-cell img');
    return img ? { stage: stage, img: img } : null;
  }
  function apply() {
    var o = pageMode(); if (!o) return;
    var img = o.img, cell = img.parentNode; if (!cell) return;
    cell.style.setProperty('position', 'absolute', 'important');
    cell.style.setProperty('inset', '0', 'important');
    cell.style.setProperty('overflow', 'hidden', 'important');
    cell.style.setProperty('padding', '0', 'important');
    var isB = variant() === 'B';
    var PAD = isB ? 8 : 12, PAPER = isB ? 4 : 6;
    var W = cell.clientWidth, H = cell.clientHeight;
    var win = PAD + LINE + PAPER;
    var aw = W - win * 2, ah = H - win * 2;
    if (aw < 40 || ah < 40) return;
    var tw = TX1 - TX0, th = TY1 - TY0;
    var land = W > H && landVariant() === 'B';
    var zoomPan = false; /* portrait keeps the exact size it has live: no pan */
    /* landscape B: the page fills the width and scrolls vertically inside the frame */
    var s = land ? (aw / tw) : Math.min(aw / tw, ah / th);
    if (zoomPan) s = s * 1.35; /* a page bigger than the screen: it scrolls inside the frame */
    var w = Math.round(NW * s), h = Math.round(NH * s);
    cell.style.setProperty('overflow-y', (land || zoomPan) ? 'auto' : 'hidden', 'important');
    cell.style.setProperty('overflow-x', zoomPan ? 'auto' : 'hidden', 'important');
    if (land) cell.style.setProperty('overflow-x', 'hidden', 'important');
    cell.style.setProperty('-webkit-overflow-scrolling', 'touch', 'important');
    img.style.setProperty('width', w + 'px', 'important');
    img.style.setProperty('height', h + 'px', 'important');
    img.style.setProperty('max-width', 'none', 'important');
    img.style.setProperty('max-height', 'none', 'important');
    var imgLeft = (W - w) / 2, imgTop = (land || zoomPan) ? 0 : (H - h) / 2;
    var cl, cr;
    if (isB || land) {
      /* the ornament is gone: clip exactly at the printed frame around the text */
      cl = TX0 * s; cr = (NW - TX1) * s;
    } else {
      cl = win - imgLeft; cr = (imgLeft + w) - (W - win);
    }
    img.style.setProperty('clip-path', 'inset(0px ' + Math.max(0, Math.round(cr)) + 'px 0px ' + Math.max(0, Math.round(cl)) + 'px)', 'important');
    var f = document.getElementById('mih-m26-frame');
    if (!f) {
      f = document.createElement('div'); f.id = 'mih-m26-frame'; f.setAttribute('aria-hidden', 'true');
      f.style.cssText = 'position:absolute;pointer-events:none;z-index:9;border-left:' + LINE + 'px solid ' + GOLD + ';border-right:' + LINE + 'px solid ' + GOLD;
      cell.appendChild(f);
    }
    f.style.left = PAD + 'px'; f.style.right = PAD + 'px';
    f.style.top = land ? '8px' : Math.max(0, Math.round((H - h) / 2) - 8) + 'px';
    f.style.bottom = land ? '8px' : Math.max(0, Math.round((H - h) / 2) - 8) + 'px';
  }
  setInterval(apply, 500);
  window.addEventListener('hashchange', function () { setTimeout(apply, 150); });
  window.addEventListener('resize', function () { setTimeout(apply, 150); });
  if (document.readyState === 'complete') setTimeout(apply, 0);
  else window.addEventListener('load', function () { setTimeout(apply, 0); });
})();
