# مِحرابي ٢ — QCF4 sources and licences

## Page data
- Source: https://github.com/MohamadHajjRabee/quran-qcf4
- Commit: 5130511
- Retrieved: 2026-12-26
- Licence: MIT (Copyright (c) 2026 Mohamad Hajj Rabee) — see `LICENSE-qcf4.md`
- Copied unmodified: `pages/` (604 JSON files), `font-map.json`

## Fonts
- Source: same repository, `fonts-woff2/` (48 WOFF2 files, 36 MB): QCF4_Hafs_01..47 plus QCF4_QBSML
- Shipped unmodified and unsubset, as the Complex's terms require.
- The repository's own font note says the WOFF2/TTF conversions were prepared by a third
  party under a narrower licence; the basis for use is the King Fahd Complex's published
  permission for the digital mushaf and its fonts (free use in websites and software inside
  and outside Saudi Arabia; the only restriction is printing the mushaf on paper inside the
  Kingdom or importing it for commercial sale). A written confirmation from the Complex
  should be requested before public release.
- Not yet attempted: fetching the same fonts from fonts.qurancomplex.gov.sa directly.

## Nothing comes from the AlMosaly app
No asset, font or file was extracted from com.moslay.

## Tanzil check
`reports/tanzil-diff.txt` — 604 pages, 6,236 verses compared against the documented Tanzil
Uthmani v1.1 text. 74 verses differ at consonant level after normalisation (56 letter-level,
18 word-split), listed in full. Nothing was changed on either side.
