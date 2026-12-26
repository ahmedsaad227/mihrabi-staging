/* One file per page: the ayah boxes, the text and the tafsir, ready for offline.
   Inputs are the data this repo already holds; nothing is fetched and nothing is guessed.
   Spaces: mushaf-ayah-boxes.json boxes are in the framed page box 360x780 (the box the reader
   draws the plate into), so they are written here as fractions of that box: x/360, y/780,
   w/360, h/780. A fraction of the page box is unchanged when the page's aspect is corrected. */
import fs from 'node:fs';
const R = new URL('..', import.meta.url).pathname;
const read = (p) => JSON.parse(fs.readFileSync(R + p, 'utf8'));
const boxes = read('data/mushaf-ayah-boxes.json');
const muy = read('data/tafsir-muyassar-1.0.1.json').ayahs;
const mok = read('data/mokhtasar-v1.json').ayat;
const VB = boxes.meta.viewBox || [0, 0, 360, 780];
const [VW, VH] = [VB[2], VB[3]];
fs.mkdirSync(R + 'data/ayahs', { recursive: true });
let noBox = 0, noTaf = 0, boxesN = 0, files = 0;
const seen = new Set();
for (const [p, page] of Object.entries(boxes.pages)) {
  const out = [];
  for (const ay of page.ayahs || []) {
    const k = ay.s + ':' + ay.a; seen.add(k); boxesN++;
    const [x, y, w, h] = ay.bbox;
    const cl = (v) => Math.min(1, Math.max(0, +v.toFixed(5)));
    const rects = (ay.bands || []).map(([bx, by, bw, bh]) => ({
      x: cl(bx / VW), y: cl(by / VH), w: cl(bw / VW), h: cl(bh / VH)
    }));
    const taf = muy[k] || mok[k] || '';
    if (!taf) noTaf++;
    out.push({
      surah: +ay.s, ayah: +ay.a,
      x: cl(x / VW), y: cl(y / VH), w: cl(w / VW), h: cl(h / VH),
      rects, tafsir: taf
    });
  }
  const name = 'data/ayahs/page_' + String(p).padStart(3, '0') + '.json';
  fs.writeFileSync(R + name, JSON.stringify({ page: +p, space: 'fractions of the framed page box ' + VW + 'x' + VH, ayat: out }));
  files++;
}
const total = 6236;
noBox = total - seen.size;
console.log('pages written:', files);
console.log('ayah boxes:', boxesN, 'unique ayat with coordinates:', seen.size);
console.log('ayat with NO coordinates:', noBox);
console.log('ayat with NO tafsir:', noTaf);
console.log('registration fallback ayat (from framed-ayahs meta):', read('data/framed-ayahs-v1.json').meta.registration_fallback);
