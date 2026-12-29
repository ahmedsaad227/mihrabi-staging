/* Path B — the light comparison: align the model's phonemes to the reference
   phonemes of the chosen ayah with plain Levenshtein, in the browser, no Python.
   This is the fallback we would use if the Pyodide path is too slow on his phone.
   It does not replace quran-transcript's explanation: it reports where the
   predicted phonemes differ from the reference, nothing more. */

export function align(ref, hyp) {
  const n = ref.length, m = hyp.length;
  const W = m + 1;
  const dp = new Uint16Array((n + 1) * W);
  for (let i = 0; i <= n; i++) dp[i * W] = i;
  for (let j = 0; j <= m; j++) dp[j] = j;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = ref.charCodeAt(i - 1) === hyp.charCodeAt(j - 1) ? 0 : 1;
      const a = dp[(i - 1) * W + j] + 1;
      const b = dp[i * W + (j - 1)] + 1;
      const c = dp[(i - 1) * W + (j - 1)] + cost;
      dp[i * W + j] = Math.min(a, b, c);
    }
  }
  /* walk back for the operations */
  const ops = [];
  let i = n, j = m;
  while (i > 0 || j > 0) {
    const cur = dp[i * W + j];
    if (i > 0 && j > 0 && cur === dp[(i - 1) * W + (j - 1)] + (ref.charCodeAt(i - 1) === hyp.charCodeAt(j - 1) ? 0 : 1)) {
      if (ref.charCodeAt(i - 1) !== hyp.charCodeAt(j - 1)) ops.push({ op: 'sub', at: i - 1, ref: ref[i - 1], hyp: hyp[j - 1] });
      i--; j--;
    } else if (i > 0 && cur === dp[(i - 1) * W + j] + 1) {
      ops.push({ op: 'del', at: i - 1, ref: ref[i - 1], hyp: '' }); i--;
    } else {
      ops.push({ op: 'ins', at: i, ref: '', hyp: hyp[j - 1] }); j--;
    }
  }
  ops.reverse();
  const errors = ops.filter((o) => o.op !== 'match');
  return { distance: dp[n * W + m], errors, refLen: n, hypLen: m };
}

/* which word of the ayah a reference index falls in, using the per-word
   phoneme lengths (the reference is built by joining the words without spaces) */
export function wordAt(refWords, idx) {
  let at = 0;
  for (let w = 0; w < refWords.length; w++) {
    at += refWords[w].length;
    if (idx < at) return w;
  }
  return refWords.length - 1;
}

export function compare(refWords, hyp) {
  const ref = refWords.join('');
  const r = align(ref, hyp);
  return {
    distance: r.distance,
    refLen: r.refLen,
    hypLen: r.hypLen,
    ratio: r.refLen ? r.distance / r.refLen : 0,
    errors: r.errors.slice(0, 12).map((e) => ({
      op: e.op, at: e.at, word: wordAt(refWords, Math.min(e.at, ref.length - 1)),
      context: ref.slice(Math.max(0, e.at - 6), e.at + 6)
    })),
    errorCount: r.errors.length
  };
}
