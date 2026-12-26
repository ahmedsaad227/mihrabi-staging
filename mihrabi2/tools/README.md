# tools

`measure.html` — measures the printed line boxes from the approved page SVGs.
Serve the site locally with a `p62b/` folder of the page SVGs, open this page, then:

    window.measure([1,2,3])   // -> {page: {w, h, lines:[{id,type,x0,x1,y0,y1}]}}

The result for all 604 pages is checked in as `../linepos.json`: 602 pages with 15 boxes,
pages 1 and 2 with 8. Coordinates are in the SVG's own 390x844 page units.
