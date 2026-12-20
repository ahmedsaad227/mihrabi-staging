/* ============================================================================
   MIHRABI — محرّك أحكام التجويد (tajweed rule engine)
   tajweed-engine/tajweed-engine.js

   What this is: a deterministic rule engine over the Uthmani text the app
   already ships (Tanzil, CC BY 3.0). Given one ayah it returns every tajweed
   rule present in it: the rule, the word, the letters, what the reader must
   do, and for the madd family the count in harakat.

   What it is not: a scholar's review, and not a judgement of a recording.
   The rules are implemented here from the standard teaching of Hafs 'an
   'Asim (Tuhfat al-Atfal / al-Jazariyya / التجويد الميسر, King Fahd Complex,
   cited reference, not copied). Everything is labelled draft until a
   specialist reviews it, which is the app's standing rule for tajweed.

   No dependencies. Works in the browser and in node:
     window.TJ / module.exports

   Text model: Tanzil Uthmani. Letters carry their own diacritics; the small
   marks the mushaf prints are read as follows (checked against the text):
     U+0653 maddah after a madd letter .... that madd is 4-6, not 2
     U+0670 superscript alef .............. long a on the letter it follows
     U+06E5 / U+06E6 small waw / yeh ...... silah after haa al-damir
     U+06DF small rounded zero ............ this letter is not pronounced
     U+06E2 / U+06ED small meem ........... ghunnah site (the mark, not the rule)
     U+06D6..U+06DC, U+06E0 ............... waqf signs, see WAQF below
   ========================================================================== */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TJ = api;
}(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this), function () {
  'use strict';

  /* ---------- code points ---------- */
  var CP = {
    HAMZA: 0x621, ALEF_HAMZA_ABOVE: 0x623, ALEF_HAMZA_BELOW: 0x625, WAW_HAMZA: 0x624, YEH_HAMZA: 0x626,
    ALEF: 0x627, BEH: 0x628, TEH: 0x62A, THEH: 0x62B, JEEM: 0x62C, HAH: 0x62D, KHAH: 0x62E,
    DAL: 0x62F, THAL: 0x630, REH: 0x631, ZAIN: 0x632, SEEN: 0x633, SHEEN: 0x634, SAD: 0x635,
    DAD: 0x636, TAH: 0x637, ZAH: 0x638, AIN: 0x639, GHAIN: 0x63A, FEH: 0x641, QAF: 0x642,
    KAF: 0x643, LAM: 0x644, MEEM: 0x645, NOON: 0x646, HEH: 0x647, WAW: 0x648, ALEF_MAQSURA: 0x649,
    YEH: 0x64A, ALEF_WASLA: 0x671,
    FATHATAN: 0x64B, DAMMATAN: 0x64C, KASRATAN: 0x64D, FATHA: 0x64E, DAMMA: 0x64F, KASRA: 0x650,
    SHADDA: 0x651, SUKUN: 0x652, MADDAH: 0x653, HAMZA_ABOVE: 0x654, HAMZA_BELOW: 0x655,
    SUP_ALEF: 0x670, TATWEEL: 0x640,
    SMALL_WAW: 0x6E5, SMALL_YEH: 0x6E6, MEEM_HIGH: 0x6E2, MEEM_LOW: 0x6ED,
    ZERO_ROUND: 0x6DF, ZERO_RECT: 0x6E0, SMALL_SEEN_LOW: 0x6E3, SMALL_NOON_HIGH: 0x6E8,
    WAQ_SAD_LAM_ALEF: 0x6D6, WAQ_QAF_LAM_ALEF: 0x6D7, WAQ_MEEM: 0x6D8, WAQ_LAM_ALEF: 0x6D9,
    WAQ_JEEM: 0x6DA, WAQ_THREE_DOTS: 0x6DB, WAQ_SEEN: 0x6DC, RUB: 0x6DE, SAJDA: 0x6E9,
    LOW_STOP: 0x6EA, HIGH_STOP: 0x6EB, FILLED_STOP: 0x6EC
  };

  var BASE = {};
  (function () {
    for (var c = 0x621; c <= 0x64A; c++) BASE[c] = 1;
    BASE[CP.ALEF_WASLA] = 1;
  }());

  var MARKS = {};
  [CP.FATHATAN, CP.DAMMATAN, CP.KASRATAN, CP.FATHA, CP.DAMMA, CP.KASRA, CP.SHADDA, CP.SUKUN,
   CP.MADDAH, CP.HAMZA_ABOVE, CP.HAMZA_BELOW, CP.SUP_ALEF, CP.SMALL_WAW, CP.SMALL_YEH,
   CP.MEEM_HIGH, CP.MEEM_LOW, CP.ZERO_ROUND, CP.ZERO_RECT, CP.SMALL_SEEN_LOW, CP.SMALL_NOON_HIGH,
   CP.TATWEEL].forEach(function (c) { MARKS[c] = 1; });

  var SIGNS = {};
  [CP.WAQ_SAD_LAM_ALEF, CP.WAQ_QAF_LAM_ALEF, CP.WAQ_MEEM, CP.WAQ_LAM_ALEF, CP.WAQ_JEEM,
   CP.WAQ_THREE_DOTS, CP.WAQ_SEEN, CP.RUB, CP.SAJDA, CP.LOW_STOP, CP.HIGH_STOP, CP.FILLED_STOP,
   CP.ZERO_RECT].forEach(function (c) { SIGNS[c] = 1; });

  /* the seven letters of isti'la — always mufakhkham */
  var ISTILA = {}; [CP.KHAH, CP.SAD, CP.DAD, CP.GHAIN, CP.TAH, CP.QAF, CP.ZAH].forEach(function (c) { ISTILA[c] = 1; });
  /* qalqalah letters */
  var QALQALA = {}; [CP.QAF, CP.TAH, CP.BEH, CP.JEEM, CP.DAL].forEach(function (c) { QALQALA[c] = 1; });
  /* huroof al-halq */
  var HALQI = {}; [CP.HAMZA, CP.ALEF_HAMZA_ABOVE, CP.ALEF_HAMZA_BELOW, CP.WAW_HAMZA, CP.YEH_HAMZA,
    CP.HEH, CP.AIN, CP.HAH, CP.GHAIN, CP.KHAH].forEach(function (c) { HALQI[c] = 1; });
  /* idgham bighunnah: ي ن م و ; bilaghunnah: ل ر */
  var IDGHAM_GHUNNA = {}; [CP.YEH, CP.NOON, CP.MEEM, CP.WAW].forEach(function (c) { IDGHAM_GHUNNA[c] = 1; });
  var IDGHAM_NO_GHUNNA = {}; [CP.LAM, CP.REH].forEach(function (c) { IDGHAM_NO_GHUNNA[c] = 1; });
  /* lam shamsiyyah letters */
  var SUN = {}; [CP.TEH, CP.THEH, CP.DAL, CP.THAL, CP.REH, CP.ZAIN, CP.SEEN, CP.SHEEN, CP.SAD,
    CP.DAD, CP.TAH, CP.ZAH, CP.LAM, CP.NOON].forEach(function (c) { SUN[c] = 1; });

  /* ---------- the rule catalogue ----------
     group: madd | noon | meem | qalqala | lam | ra | ghunna | tafkhim | waqf | letter
     Each entry: labelAr, labelEn, what the reader does (actionAr), and the
     harakat where the rule carries a count. */
  var RULES = {
    madd_tabii: { g: 'madd', ar: 'مد طبيعي', en: 'Natural madd', n: [2, 2], act: 'أشبع الصوت بحرف المد حركتين فقط، من غير زيادة ولا نقص.' },
    madd_badal: { g: 'madd', ar: 'مد بدل', en: 'Badal madd', n: [2, 2], act: 'حركتان، لأن حرف المد مسبوق بهمزة.' },
    madd_silah_sughra: { g: 'madd', ar: 'مد الصلة الصغرى', en: 'Minor silah', n: [2, 2], act: 'هاء الضمير يوصلها بواو أو ياء خفيفة حركتين.' },
    madd_silah_kubra: { g: 'madd', ar: 'مد الصلة الكبرى', en: 'Major silah', n: [4, 5], act: 'هاء الضمير قبل همزة: ٤ أو ٥ حركات.' },
    madd_muttasil: { g: 'madd', ar: 'مد متصل', en: 'Connected madd', n: [4, 5], act: 'حرف المد والهمزة في كلمة واحدة: ٤ أو ٥ حركات وجوبًا.' },
    madd_munfasil: { g: 'madd', ar: 'مد منفصل', en: 'Separated madd', n: [4, 5], act: 'حرف المد آخر كلمة والهمزة أول الكلمة التالية: ٤ أو ٥ حركات.' },
    madd_lazim_kalimi_muthaqqal: { g: 'madd', ar: 'مد لازم كلمي مثقل', en: 'Obligatory madd, heavy word', n: [6, 6], act: '٦ حركات، لأن بعد حرف المد حرفًا مشددًا في الكلمة.' },
    madd_lazim_kalimi_mukhaffaf: { g: 'madd', ar: 'مد لازم كلمي مخفف', en: 'Obligatory madd, light word', n: [6, 6], act: '٦ حركات، لأن بعد حرف المد سكونًا أصليًا في الكلمة.' },
    madd_harfi_tabii: { g: 'madd', ar: 'مد حرفي طبيعي', en: 'Natural madd in a letter name', n: [2, 2], act: 'حركتان في الحرف المقطّع.' },
    madd_lazim_harfi: { g: 'madd', ar: 'مد لازم حرفي', en: 'Obligatory madd, letter name', n: [6, 6], act: '٦ حركات في الحرف المقطّع.' },
    madd_lazim_harfi_khafif: { g: 'madd', ar: 'مد لازم حرفي مخفف', en: 'Obligatory madd, light letter name', n: [6, 6], act: '٦ حركات في الحرف المقطّع، غير مشدد.' },
    madd_arid_lissukun: { g: 'madd', ar: 'مد عارض للسكون', en: 'Temporary madd for sukoon', n: [2, 6], act: 'عند الوقف: ٢ أو ٤ أو ٦ حركات. عند الوصل لا مد زائد.' },
    madd_lin: { g: 'madd', ar: 'مد لين', en: 'Soft madd', n: [2, 6], act: 'عند الوقف على واو أو ياء ساكنة بعد فتح: ٢ أو ٤ أو ٦ حركات.' },

    izhar_halqi: { g: 'noon', ar: 'إظهار حلقي', en: 'Clear pronunciation (throat letter)', act: 'تُنطق النون الساكنة أو التنوين واضحة بلا غنة قبل حرف من حروف الحلق.' },
    idgham_bighunnah: { g: 'noon', ar: 'إدغام بغنة', en: 'Merging with ghunnah', act: 'تُدغم النون أو التنوين في الحرف التالي مع غنة حركتين.' },
    idgham_bilaghunnah: { g: 'noon', ar: 'إدغام بغير غنة', en: 'Merging without ghunnah', act: 'تُدغم النون أو التنوين في اللام أو الراء بلا غنة.' },
    iqlab: { g: 'noon', ar: 'إقلاب', en: 'Conversion to meem', act: 'تُقلب النون أو التنوين ميمًا مخفاة مع غنة حركتين قبل الباء.' },
    ikhfa: { g: 'noon', ar: 'إخفاء', en: 'Concealment', act: 'تُخفى النون أو التنوين مع غنة حركتين قبل أحد حروف الإخفاء الخمسة عشر.' },
    izhar_mutlaq: { g: 'noon', ar: 'إظهار مطلق', en: 'Absolute clear pronunciation', act: 'تُنطق النون الساكنة ظاهرة في هذه الكلمة استثناءً من الإدغام.' },

    ikhfa_shafawi: { g: 'meem', ar: 'إخفاء شفوي', en: 'Labial concealment', act: 'تُخفى الميم الساكنة مع غنة حركتين قبل الباء.' },
    idgham_mithlain: { g: 'meem', ar: 'إدغام متماثلين شفوي', en: 'Labial merging', act: 'تُدغم الميم الساكنة في الميم مع غنة حركتين.' },
    izhar_shafawi: { g: 'meem', ar: 'إظهار شفوي', en: 'Labial clear pronunciation', act: 'تُنطق الميم الساكنة واضحة قبل غير الميم والباء.' },

    qalqalah_sughra: { g: 'qalqalah', ar: 'قلقلة صغرى', en: 'Minor qalqalah', act: 'اضطراب خفيف بالحرف الساكن في وسط الكلمة أو آخرها وصلاً.' },
    qalqalah_kubra: { g: 'qalqalah', ar: 'قلقلة كبرى', en: 'Major qalqalah', act: 'اضطراب أقوى بالحرف عند الوقف عليه.' },

    lam_shamsiyyah: { g: 'lam', ar: 'لام شمسية', en: 'Assimilated lam', act: 'لا تُنطق لام التعريف، ويُشدد الحرف بعدها.' },
    lam_qamariyyah: { g: 'lam', ar: 'لام قمرية', en: 'Pronounced lam', act: 'تُنطق لام التعريف ساكنة ظاهرة.' },
    lam_jalalah_tafkhim: { g: 'lam', ar: 'تفخيم لام لفظ الجلالة', en: 'Heavy lam of Allah', act: 'تُفخّم لام لفظ الجلالة بعد فتح أو ضم.' },
    lam_jalalah_tarqiq: { g: 'lam', ar: 'ترقيق لام لفظ الجلالة', en: 'Light lam of Allah', act: 'تُرقّق لام لفظ الجلالة بعد كسر.' },
    lam_fil_tarqiq: { g: 'lam', ar: 'ترقيق اللام الأصلية', en: 'Light original lam', act: 'اللام الأصلية في الفعل أو الاسم تُرقّق دائمًا إلا في لفظ الجلالة.' },

    ra_tafkhim: { g: 'ra', ar: 'تفخيم الراء', en: 'Heavy ra', act: 'تُفخّم الراء لفتح أو ضم قبلها، أو لسكون بعد فتح أو ضم، أو لاستعلاء بعد كسر عارض.' },
    ra_tarqiq: { g: 'ra', ar: 'ترقيق الراء', en: 'Light ra', act: 'تُرقّق الراء لكسر، أو لسكون بعد كسر أصلي ليس بعده حرف استعلاء.' },

    ghunnah_mushaddadah: { g: 'ghunna', ar: 'غنة الحرف المشدد', en: 'Ghunnah on doubled letter', act: 'غنة حركتين في النون أو الميم المشددة.' },

    tafkhim_istila: { g: 'tafkhim', ar: 'حرف استعلاء مفخّم', en: 'Heavy letter', act: 'هذا الحرف من حروف الاستعلاء السبعة، يُفخّم دائمًا.' },

    hamzat_wasl: { g: 'letter', ar: 'همزة وصل', en: 'Connecting hamza', act: 'تُنطق عند الابتداء بها وتسقط عند الوصل.' },
    silent_letter: { g: 'letter', ar: 'حرف لا يُنطق', en: 'Silent letter', act: 'هذا الحرف مكتوب ولا يُنطق.' },
    idgham_mutajanisayn: { g: 'letter', ar: 'إدغام متجانسين', en: 'Homorganic merging', act: 'حرفان اتحدا مخرجًا واختلفا صفة: يُدغم الأول في الثاني.' },
    idgham_mutaqaribayn: { g: 'letter', ar: 'إدغام متقاربين', en: 'Near-homorganic merging', act: 'حرفان تقاربا مخرجًا وصفة: يُدغم الأول في الثاني.' },
    saktah: { g: 'waqf', ar: 'سكتة', en: 'Brief pause', act: 'سكتة لطيفة بلا تنفس، ثم تكمل.' },
    waqf_ayah: { g: 'waqf', ar: 'وقف آخر الآية', en: 'Stop at the end of the ayah', act: 'الوقف على آخر الآية سُنّة، ويُبتدأ بما بعدها.' },
    waqf_lazim: { g: 'waqf', ar: 'وقف لازم', en: 'Obligatory stop', act: 'الوقف هنا لازم، والوصل يُفسد المعنى.' },
    waqf_jaiz: { g: 'waqf', ar: 'وقف جائز', en: 'Permitted stop', act: 'يجوز الوقف ويجوز الوصل.' },
    waqf_awla: { g: 'waqf', ar: 'الوقف أولى', en: 'Stop preferred', act: 'الوقف هنا أفضل من الوصل.' },
    wasl_awla: { g: 'waqf', ar: 'الوصل أولى', en: 'Continuing preferred', act: 'الوصل هنا أفضل من الوقف.' },
    waqf_mamnu: { g: 'waqf', ar: 'لا تقف', en: 'Do not stop', act: 'لا تقف هنا، فإن وقفت فاعد القراءة من قبله.' },
    waqf_muanaqah: { g: 'waqf', ar: 'وقف التعانق', en: 'Paired stop', act: 'وقفان متعانقان: تقف على أحدهما لا كليهما.' },
    waqf_sign: { g: 'waqf', ar: 'علامة وقف', en: 'Stop sign', act: 'علامة مطبوعة في المصحف، راجع دلالتها عند معلمك.' },
    sajda: { g: 'waqf', ar: 'موضع سجدة', en: 'Prostration verse', act: 'آية سجدة تلاوة.' }
  };

  /* ---------- scanning ---------- */
  function isBase(cp) { return !!BASE[cp]; }

  /* Build words and letters. A letter owns every diacritic that follows it,
     up to the next base letter or space. Signs stand alone. */
  function scan(text) {
    var words = [], letters = [], marks = [];
    var w = -1, cur = null, i = 0, n = text.length;
    while (i < n) {
      var cp = text.charCodeAt(i);
      if (cp === 32 || cp === 9 || cp === 10 || cp === 0x0A0) { cur = null; i++; continue; }
      if (isBase(cp)) {
        if (!cur) { w++; cur = { i: w, text: '', start: i, letters: [] }; words.push(cur); }
        var L = {
          cp: cp, ch: text.charAt(i), at: i, w: w, from: i, to: i + 1,
          haraka: null, tanween: null, shadda: false, sukun: false, supAlef: false,
          maddah: false, hamza: false, smallWaw: false, smallYeh: false,
          meemMark: false, silent: false, wasla: cp === CP.ALEF_WASLA, i: letters.length
        };
        cur.letters.push(L); letters.push(L); cur.text += text.charAt(i); i++; continue;
      }
      if (MARKS[cp]) {
        if (SIGNS[cp]) { marks.push({ cp: cp, at: i, w: cur ? cur.i : -1 }); i++; continue; }
        if (!cur || !cur.letters.length) { i++; continue; }
        var last = cur.letters[cur.letters.length - 1];
        last.to = i + 1; cur.text += text.charAt(i);
        switch (cp) {
          case CP.FATHA: last.haraka = 'a'; break;
          case CP.DAMMA: last.haraka = 'u'; break;
          case CP.KASRA: last.haraka = 'i'; break;
          case CP.FATHATAN: last.tanween = 'a'; break;
          case CP.DAMMATAN: last.tanween = 'u'; break;
          case CP.KASRATAN: last.tanween = 'i'; break;
          case CP.SHADDA: last.shadda = true; break;
          case CP.SUKUN: last.sukun = true; break;
          case CP.MADDAH: last.maddah = true; break;
          case CP.SUP_ALEF: last.supAlef = true; break;
          case CP.SMALL_WAW: last.smallWaw = true; break;
          case CP.SMALL_YEH: last.smallYeh = true; break;
          case CP.MEEM_HIGH: case CP.MEEM_LOW: last.meemMark = true; break;
          case CP.ZERO_ROUND: last.silent = true; break;
          case CP.HAMZA_ABOVE: case CP.HAMZA_BELOW: last.hamza = true; break;
          default: break;
        }
        i++; continue;
      }
      if (SIGNS[cp]) { marks.push({ cp: cp, at: i, w: cur ? cur.i : -1 }); i++; continue; }
      i++;
    }
    /* link neighbours */
    for (var k = 0; k < letters.length; k++) {
      letters[k].prev = k > 0 ? letters[k - 1] : null;
      letters[k].next = k < letters.length - 1 ? letters[k + 1] : null;
      letters[k].wordEnd = !letters[k].next || letters[k].next.w !== letters[k].w;
    }
    /* real neighbours: silent letters are written but not heard, so rules look
       past them (قَالُوا۟ ends on the waw, not on the silent alef after it) */
    for (var m = 0; m < letters.length; m++) {
      var p = m - 1;
      while (p >= 0 && letters[p].silent) p--;
      letters[m].realPrev = p >= 0 ? letters[p] : null;
      var q = m + 1;
      while (q < letters.length && letters[q].silent) q++;
      letters[m].realNext = q < letters.length ? letters[q] : null;
    }
    letters.forEach(function (L) {
      L.lastReal = !L.realNext;
      L.wordEndReal = !L.realNext || L.realNext.w !== L.w;
    });
    words.forEach(function (W) {
      W.first = W.letters[0]; W.last = W.letters[W.letters.length - 1];
      W.start = W.first.from; W.end = W.last.to;
    });
    return { text: text, words: words, letters: letters, marks: marks };
  }

  /* vowel of a letter as a single char, tanween counted as its own vowel */
  function vowel(L) { return L ? (L.haraka || L.tanween || null) : null; }
  function isHamza(L) {
    if (!L) return false;
    return L.cp === CP.HAMZA || L.cp === CP.ALEF_HAMZA_ABOVE || L.cp === CP.ALEF_HAMZA_BELOW ||
      L.cp === CP.WAW_HAMZA || L.cp === CP.YEH_HAMZA || L.hamza;
  }
  function isMaddLetter(L) {
    if (!L || L.silent) return false;
    if (L.cp === CP.ALEF) return true;
    if (L.cp === CP.ALEF_MAQSURA) return L.sukun || L.wordEnd;
    if (L.cp === CP.WAW) return (L.sukun || L.wordEnd) && vowel(L.prev) === 'u';
    if (L.cp === CP.YEH) return (L.sukun || L.wordEnd) && vowel(L.prev) === 'i';
    return false;
  }
  function isSila(L) { return L && (L.smallWaw || L.smallYeh); }
  function wordOf(S, L) { return S.words[L.w]; }
  function nextLetter(L) { return L ? L.next : null; }
  function nextWordFirst(S, W) {
    var N = S.words[W.i + 1];
    return N ? N.first : null;
  }
  function isAyahFinal(L) { return L && L.i === -1; }

  /* ---------- findings ---------- */
  function push(out, id, S, from, to, extra) {
    var R = RULES[id];
    var f = { id: id, g: R.g, ar: R.ar, en: R.en, act: R.act, from: from, to: to, n: R.n || null };
    if (extra) for (var k in extra) f[k] = extra[k];
    out.push(f);
    return f;
  }

  /* the four words where a noon sakinah is shown, not merged */
  var IZHAR_WORDS = ['دُنْيَا', 'بُنْيَٰن', 'بُنْيَان', 'صِنْوَان', 'قِنْوَان'];

  /* noon sakinah and tanween */
  function noonRules(S, out) {
    S.letters.forEach(function (L) {
      var site = (L.cp === CP.NOON && isSakin(L)) || !!L.tanween;
      if (!site) return;
      var N = L.next;
      if (L.tanween) {                       /* the alef/maqsura after a fathatan spells the vowel */
        while (N && N.w === L.w && (N.cp === CP.ALEF || N.cp === CP.ALEF_MAQSURA || N.supAlef)) N = N.next;
      }
      if (!N) return;                        /* end of the ayah: nothing follows */
      var extra = { site: L.tanween ? 'tanween' : 'noon', next: N.ch || String.fromCharCode(N.cp) };
      if (N.w === L.w && (N.cp === CP.YEH || N.cp === CP.WAW)) {
        var wt = S.words[L.w].text;
        for (var q = 0; q < IZHAR_WORDS.length; q++) {
          if (wt.indexOf(IZHAR_WORDS[q]) >= 0) { push(out, 'izhar_mutlaq', S, L.from, N.to, extra); return; }
        }
      }
      if (HALQI[N.cp]) push(out, 'izhar_halqi', S, L.from, N.to, extra);
      else if (N.cp === CP.BEH) push(out, 'iqlab', S, L.from, N.to, extra);
      else if (IDGHAM_GHUNNA[N.cp]) push(out, 'idgham_bighunnah', S, L.from, N.to, extra);
      else if (IDGHAM_NO_GHUNNA[N.cp]) push(out, 'idgham_bilaghunnah', S, L.from, N.to, extra);
      else push(out, 'ikhfa', S, L.from, N.to, extra);
    });
  }

  /* meem sakinah */
  function meemRules(S, out) {
    S.letters.forEach(function (L) {
      if (L.cp !== CP.MEEM || !isSakin(L)) return;
      var N = L.next; if (!N) return;
      var extra = { next: N.ch || String.fromCharCode(N.cp) };
      if (N.cp === CP.BEH) push(out, 'ikhfa_shafawi', S, L.from, N.to, extra);
      else if (N.cp === CP.MEEM) push(out, 'idgham_mithlain', S, L.from, N.to, extra);
      else push(out, 'izhar_shafawi', S, L.from, N.to, extra);
    });
  }

  /* qalqalah: sughra inside the reading, kubra at the stop */
  function qalqalaRules(S, out, ctx) {
    if (ctx && isMuqattaat(S, ctx)) return;
    var lastWord = S.words[S.words.length - 1];
    var lastL = lastWord ? lastWord.last : null;
    S.letters.forEach(function (L) {
      if (!QALQALA[L.cp] || L.shadda) return;
      if (L === lastL) return;               /* handled as the stop below */
      if (L.sukun) push(out, 'qalqalah_sughra', S, L.from, L.to, {});
    });
    if (lastL && QALQALA[lastL.cp]) {
      push(out, 'qalqalah_kubra', S, lastL.from, lastL.to, { stop: true, note: lastL.shadda ? 'أشدّ' : '' });
    }
  }

  /* ghunnah on a doubled noon or meem */
  function ghunnaRules(S, out) {
    S.letters.forEach(function (L) {
      if ((L.cp === CP.NOON || L.cp === CP.MEEM) && L.shadda) push(out, 'ghunnah_mushaddadah', S, L.from, L.to, {});
    });
  }

  function isJalalah(S, W) {
    var a = W.letters;
    for (var i = 0; i + 2 < a.length; i++) {
      if (a[i].cp === CP.LAM && a[i + 1].cp === CP.LAM && a[i + 2].cp === CP.HEH && a[i + 1].shadda) return a[i + 1];
    }
    return null;
  }

  /* lam of the definite article, lam of Allah, and every other lam */
  function lamRules(S, out) {
    var used = {};
    S.words.forEach(function (W) {
      for (var j = 0; j + 2 < W.letters.length; j++) {
        var a = W.letters[j], b = W.letters[j + 1], c = W.letters[j + 2];
        if ((a.cp === CP.ALEF_WASLA || (a.cp === CP.LAM && j === 0)) && b.cp === CP.LAM) {
          used[b.i] = 1;
          push(out, SUN[c.cp] ? 'lam_shamsiyyah' : 'lam_qamariyyah', S, b.from, c.to, { word: W.text });
          break;
        }
      }
    });
    S.words.forEach(function (W) {
      var jl = isJalalah(S, W);
      if (!jl) return;
      used[jl.i] = 1;
      /* the vowel that decides is the one heard just before the lam: walk back
         past the article lam and the connecting hamza, across the word boundary */
      var P = jl.realPrev, pv = null;
      while (P && !vowel(P)) P = P.realPrev;
      pv = P ? vowel(P) : null;
      if (pv === 'i') push(out, 'lam_jalalah_tarqiq', S, jl.from, jl.to, { word: W.text });
      else push(out, 'lam_jalalah_tafkhim', S, jl.from, jl.to, { word: W.text });
    });
    S.letters.forEach(function (L) {
      if (L.cp !== CP.LAM || used[L.i]) return;
      push(out, 'lam_fil_tarqiq', S, L.from, L.to, { implicit: true });
    });
  }

  /* ra: heavy or light */
  function raRules(S, out) {
    S.letters.forEach(function (L) {
      if (L.cp !== CP.REH) return;
      var v = vowel(L), P = L.prev, pv = P ? vowel(P) : null;
      var note = '';
      if (P && (P.cp === CP.ALEF || P.cp === CP.ALEF_MAQSURA || P.supAlef)) pv = 'a';
      else if (P && (P.cp === CP.WAW || P.cp === CP.YEH) && P.sukun) pv = P.prev ? vowel(P.prev) : null;
      if (v === 'a' || v === 'u') return push(out, 'ra_tafkhim', S, L.from, L.to, { why: 'فتح أو ضم' });
      if (v === 'i') return push(out, 'ra_tarqiq', S, L.from, L.to, { why: 'كسر' });
      /* sakinah, or word-final and stopped on */
      if (pv === 'i') {
        var N = L.next;
        if (N && ISTILA[N.cp]) { note = 'كسر عارض قبل حرف استعلاء'; return push(out, 'ra_tafkhim', S, L.from, L.to, { why: note }); }
        return push(out, 'ra_tarqiq', S, L.from, L.to, { why: 'سكون بعد كسر' });
      }
      push(out, 'ra_tafkhim', S, L.from, L.to, { why: 'سكون بعد فتح أو ضم' });
    });
  }

  /* letters that are written and not pronounced, and connecting hamza */
  function letterRules(S, out) {
    S.letters.forEach(function (L) {
      if (L.silent) push(out, 'silent_letter', S, L.from, L.to, {});
      else if (L.cp === CP.WAW && L.supAlef) {
        var bare = S.words[L.w].text.replace(/[\u064B-\u0652\u0670\u0653\u0671]/g, '');
        if (/^(و|ف|ب|ل|ك)?(ٱل)?(صلوة|زكوة|حيوة|ربوا|غدوة|نجوة)$/.test(bare)) push(out, 'silent_letter', S, L.from, L.to, { word: S.words[L.w].text });
      }
      if (!L.wasla) return;
      var art = L.next && L.next.cp === CP.LAM && L.next.w === L.w;
      push(out, 'hamzat_wasl', S, L.from, L.to, art ? { implicit: true } : {});
    });
  }

  /* the seven heavy letters */
  function tafkhimRules(S, out) {
    S.letters.forEach(function (L) {
      if (ISTILA[L.cp]) push(out, 'tafkhim_istila', S, L.from, L.to, { implicit: true });
    });
  }

  /* printed stop signs */
  var WAQF_MAP = {};
  WAQF_MAP[CP.WAQ_SAD_LAM_ALEF] = 'wasl_awla';
  WAQF_MAP[CP.WAQ_QAF_LAM_ALEF] = 'waqf_awla';
  WAQF_MAP[CP.WAQ_MEEM] = 'waqf_lazim';
  WAQF_MAP[CP.WAQ_LAM_ALEF] = 'waqf_mamnu';
  WAQF_MAP[CP.WAQ_JEEM] = 'waqf_jaiz';
  WAQF_MAP[CP.WAQ_THREE_DOTS] = 'waqf_muanaqah';
  WAQF_MAP[CP.WAQ_SEEN] = 'saktah';
  WAQF_MAP[CP.SAJDA] = 'sajda';
  function waqfRules(S, out) {
    S.marks.forEach(function (M) {
      if (M.cp === CP.RUB) return;
      var id = WAQF_MAP[M.cp] || 'waqf_sign';
      push(out, id, S, M.at, M.at + 1, { sign: String.fromCharCode(M.cp) });
    });
  }

  /* إدغام المتجانسين والمتقاربين — the classic pairs only */
  var MUTAJ = {};
  [[CP.DAL, CP.TEH], [CP.TEH, CP.DAL], [CP.TEH, CP.TAH], [CP.TAH, CP.TEH], [CP.THAL, CP.ZAH],
   [CP.ZAH, CP.THAL], [CP.THAL, CP.THEH], [CP.THEH, CP.THAL], [CP.BEH, CP.MEEM], [CP.MEEM, CP.BEH]
  ].forEach(function (p) { MUTAJ[p[0] + ':' + p[1]] = 1; });
  var MUTAQ = {};
  [[CP.LAM, CP.REH], [CP.QAF, CP.KAF], [CP.JEEM, CP.SHEEN], [CP.TAH, CP.TEH], [CP.THEH, CP.THAL],
   [CP.DAL, CP.SEEN]
  ].forEach(function (p) { MUTAQ[p[0] + ':' + p[1]] = 1; });
  function idghamPairRules(S, out) {
    S.letters.forEach(function (L) {
      if (!isSakin(L) || !L.next) return;
      if (L.cp === CP.NOON || L.cp === CP.MEEM || L.tanween) return;
      if (L.cp === CP.LAM && L.realPrev && (L.realPrev.cp === CP.ALEF_WASLA || (L.realPrev.cp === CP.LAM && L.realPrev.w === L.w))) return;
      var k = L.cp + ':' + L.next.cp;
      if (MUTAJ[k]) push(out, 'idgham_mutajanisayn', S, L.from, L.next.to, { pair: L.ch + L.next.ch });
      else if (MUTAQ[k]) push(out, 'idgham_mutaqaribayn', S, L.from, L.next.to, { pair: L.ch + L.next.ch });
    });
  }

  /* ---------- madd ---------- */
  var MUQ = {};
  [CP.LAM, CP.MEEM, CP.SAD, CP.KAF, CP.SEEN, CP.QAF, CP.NOON].forEach(function (c) { MUQ[c] = 6; });
  [CP.ALEF, CP.HAH, CP.TAH, CP.REH, CP.HEH, CP.YEH, CP.AIN].forEach(function (c) { MUQ[c] = MUQ[c] || 2; });
  var MUQ_SURAHS = { 2: 1, 3: 1, 7: 1, 10: 1, 11: 1, 12: 1, 13: 1, 14: 1, 15: 1, 19: 1, 20: 1, 26: 1, 27: 1, 28: 1, 29: 1, 30: 1, 31: 1, 32: 1, 36: 1, 38: 1, 40: 1, 41: 1, 42: 1, 43: 1, 44: 1, 45: 1, 46: 1, 50: 1, 68: 1 };
  /* how each muqatta'at letter's name ends, for the heavy/light split */
  var NAME_END = {};
  NAME_END[CP.LAM] = CP.MEEM; NAME_END[CP.MEEM] = CP.MEEM; NAME_END[CP.SAD] = CP.DAL;
  NAME_END[CP.KAF] = CP.FEH; NAME_END[CP.SEEN] = CP.NOON; NAME_END[CP.QAF] = CP.FEH;
  NAME_END[CP.NOON] = CP.NOON; NAME_END[CP.ALEF] = CP.FEH; NAME_END[CP.HAH] = CP.ALEF;
  NAME_END[CP.TAH] = CP.ALEF; NAME_END[CP.REH] = CP.ALEF; NAME_END[CP.HEH] = CP.ALEF;
  NAME_END[CP.YEH] = CP.ALEF; NAME_END[CP.AIN] = CP.NOON;

  function isMuqattaat(S, ctx) {
    if (ctx.ayah > 2 || !MUQ_SURAHS[ctx.surah]) return false;
    var W = S.words[0];
    if (!W || !W.letters.length || W.letters.length > 5) return false;
    return W.letters.every(function (L) { return !!MUQ[L.cp] && !L.haraka && !L.tanween; });
  }

  /* a letter with no haraka and no tanween is sakin in this text: the Uthmani
     spelling leaves the madd letters bare (قَالَ has no sukun on the alef) */
  function isSakin(L) { return !!L && !L.shadda && (L.sukun || (!L.haraka && !L.tanween)); }
  function maddSite(L) {
    if (!L || L.silent) return false;
    if (L.cp === CP.ALEF) return true;
    if (L.supAlef) return true;
    if (L.cp === CP.ALEF_MAQSURA) return isSakin(L);
    if (L.cp === CP.WAW) return isSakin(L) && vowel(L.realPrev) === 'u';
    if (L.cp === CP.YEH) return isSakin(L) && vowel(L.realPrev) === 'i';
    return false;
  }

  function maddRules(S, out, ctx) {
    if (isMuqattaat(S, ctx)) {
      S.words[0].letters.forEach(function (L, i) {
        var n = MUQ[L.cp] || 2, next = S.words[0].letters[i + 1];
        var heavy = next && (NAME_END[L.cp] === CP.MEEM || NAME_END[L.cp] === CP.NOON) && (next.cp === CP.MEEM || next.cp === CP.NOON);
        var id = n === 2 ? 'madd_harfi_tabii' : (heavy ? 'madd_lazim_harfi' : 'madd_lazim_harfi_khafif');
        push(out, id, S, L.from, L.to, { letter: L.ch, harf: true });
        L.harf = true;
      });
    }
    var lastWord = S.words[S.words.length - 1];
    var lastReal = null;
    for (var k = S.letters.length - 1; k >= 0; k--) { if (!S.letters[k].silent) { lastReal = S.letters[k]; break; } }

    S.letters.forEach(function (L) {
      if (L.harf) return;
      /* صلة of haa al-damir */
      if (L.smallWaw || L.smallYeh) {
        var nx = L.realNext, hamzaNext = nx && isHamza(nx);
        if (L.maddah || (hamzaNext && nx.w !== L.w)) push(out, 'madd_silah_kubra', S, L.from, L.to, { harf: L.smallWaw ? 'ۥ' : 'ۦ' });
        else push(out, 'madd_silah_sughra', S, L.from, L.to, { harf: L.smallWaw ? 'ۥ' : 'ۦ' });
        return;
      }
      if (!maddSite(L)) return;
      var N = L.realNext;
      var badal = (L.cp === CP.ALEF || L.cp === CP.ALEF_MAQSURA || L.cp === CP.WAW || L.cp === CP.YEH) && isHamza(L.realPrev);
      var extra = { letter: L.ch, word: S.words[L.w].text };
      if (!N) {                                   /* madd letter ends the ayah */
        push(out, badal ? 'madd_badal' : 'madd_tabii', S, L.from, L.to, extra); return;
      }
      var sameWord = N.w === L.w;
      if (sameWord) {
        if (isHamza(N)) {
          /* يا أيها is one word in this spelling but two in origin, so the madd is munfasil */
          var wl = S.words[L.w].letters;
          var voc = wl[0] === L && L.supAlef && L.maddah && wl[1] && isHamza(wl[1]) &&
            (L.cp === CP.YEH || (L.cp === CP.HEH && wl[1].cp === CP.ALEF_HAMZA_ABOVE));
          if (voc) { push(out, 'madd_munfasil', S, L.from, L.to, extra); return; }
          push(out, 'madd_muttasil', S, L.from, L.to, extra); return;
        }
        if (N.shadda) { push(out, 'madd_lazim_kalimi_muthaqqal', S, L.from, L.to, extra); return; }
        if (isSakin(N) && !isMaddLetter(N)) {
          var after = N.realNext;
          push(out, after && after.w === N.w && after.shadda ? 'madd_lazim_kalimi_muthaqqal' : 'madd_lazim_kalimi_mukhaffaf', S, L.from, L.to, extra);
          return;
        }
      } else if (isHamza(N)) {
        push(out, 'madd_munfasil', S, L.from, L.to, extra); return;
      }
      /* last word, and the only letter left is the one we stop on */
      if (L.w === lastWord.i && N === lastReal && !isMaddLetter(N)) {
        push(out, 'madd_arid_lissukun', S, L.from, L.to, extra); return;
      }
      push(out, badal ? 'madd_badal' : 'madd_tabii', S, L.from, L.to, extra);
    });

    /* مد لين: a soft waw/yeh before the letter we stop on */
    if (lastWord && lastReal && lastReal.w === lastWord.i) {
      var before = lastReal.realPrev;
      if (before && (before.cp === CP.WAW || before.cp === CP.YEH) && before.sukun && vowel(before.realPrev) === 'a' && !isMaddLetter(lastReal)) {
        push(out, 'madd_lin', S, before.from, before.to, { letter: before.ch, word: lastWord.text });
      }
    }
  }

  /* ---------- the whole ayah ---------- */
  var PRIORITY = { madd: 9, noon: 8, meem: 8, qalqalah: 7, ghunna: 7, lam: 6, ra: 6, letter: 5, tafkhim: 2, waqf: 4 };
  function prio(f) {
    if (f.id === 'idgham_mutajanisayn' || f.id === 'idgham_mutaqaribayn') return 8;
    if (f.id === 'silent_letter') return 10;
    return PRIORITY[f.g] || 0;
  }

  function analyze(text, opts) {
    opts = opts || {};
    var S = scan(text);
    var out = [];
    var ctx = { surah: opts.surah || 0, ayah: opts.ayah || 0 };
    letterRules(S, out);
    noonRules(S, out);
    meemRules(S, out);
    idghamPairRules(S, out);
    qalqalaRules(S, out, ctx);
    ghunnaRules(S, out);
    lamRules(S, out);
    raRules(S, out);
    tafkhimRules(S, out);
    maddRules(S, out, ctx);
    waqfRules(S, out);

    /* one colour per character, strongest rule wins */
    var chars = new Array(text.length).fill(null);
    out.slice().sort(function (a, b) { return prio(a) - prio(b); }).forEach(function (f) {
      for (var i = f.from; i < f.to && i < chars.length; i++) chars[i] = f.id;
    });
    out.forEach(function (f) {
      var wi = -1;
      for (var z = 0; z < S.words.length; z++) { if (f.from >= S.words[z].start && f.from < S.words[z].end) { wi = z; break; } }
      f.w = wi; f.words = wi >= 0 ? S.words[wi].text : '';
    });
    out.sort(function (a, b) { return a.from - b.from || prio(b) - prio(a); });

    var byGroup = {}, byRule = {};
    out.forEach(function (f) {
      byGroup[f.g] = (byGroup[f.g] || 0) + 1;
      byRule[f.id] = (byRule[f.id] || 0) + 1;
    });
    return { text: text, words: S.words.map(function (w) { return w.text; }), letters: S.letters,
      marks: S.marks, rules: out, chars: chars, byGroup: byGroup, byRule: byRule,
      counts: out.filter(function (f) { return f.g === 'madd'; }) };
  }

  return { CP: CP, RULES: RULES, scan: scan, analyze: analyze, vowel: vowel, isHamza: isHamza,
    isMaddLetter: isMaddLetter, isSila: isSila, nextWordFirst: nextWordFirst, maddSite: maddSite,
    ISTILA: ISTILA, QALQALA: QALQALA, HALQI: HALQI, IDGHAM_GHUNNA: IDGHAM_GHUNNA,
    IDGHAM_NO_GHUNNA: IDGHAM_NO_GHUNNA, SUN: SUN, MARKS: MARKS, SIGNS: SIGNS,
    push: push, noonRules: noonRules, meemRules: meemRules, qalqalaRules: qalqalaRules,
    ghunnaRules: ghunnaRules, lamRules: lamRules, raRules: raRules, letterRules: letterRules,
    tafkhimRules: tafkhimRules, waqfRules: waqfRules, idghamPairRules: idghamPairRules, maddRules: maddRules };
}));
