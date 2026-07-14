# Vite `build.chunkImportMap`: import map maps to a never-emitted file for shared pure-CSS chunks

With `build.chunkImportMap: true` (Vite 8.1 experimental, rolldown-generated),
a chunk that ends up **CSS-only** (its JS is empty after extraction and is
not emitted) still gets an import-map entry — and the entry's **value points
at a `.js` file that does not exist** in the output. Anything that resolves
that placeholder 404s.

Reproduces on `vite@8.1.4` / `rolldown@1.1.5`. No manual chunking config
needed — default chunking, one shared CSS file, two dynamic importers.

## Repro

```sh
npm install
npm run repro   # vite build && node verify.mjs
```

Output:

```
dist/importmap.json:
  "/assets/theme-CmRq1C4J.js": "/assets/theme-DP2DvWxx.js"

dist/assets/:
  theme-68HPhJly.css      <- the CSS was emitted
  (no theme-*.js at all)  <- the mapped JS target was never emitted
```

`verify.mjs` cross-checks every reference in the output and exits 1 on the
mismatch:

```
importmap["/assets/theme-CmRq1C4J.js"] -> /assets/theme-DP2DvWxx.js — TARGET NOT EMITTED (404)
```

## Setup that triggers it

- `src/theme.css` — shared stylesheet
- `src/pages/page1.js` and `src/pages/page2.js` — both `import '../theme.css'`,
  each dynamically imported from the entry

Because the CSS module is shared by two dynamic importers, it gets its own
chunk. After CSS extraction that chunk has no JS, so no `.js` file is
emitted — but the import map still contains a placeholder→hash entry for it,
pointing at the phantom file.

## Why this breaks real apps

In a larger application (~350 chunks) we additionally observe importer
chunks that retain a bare side-effect import of the placeholder:

```js
import "./assignment_view_presenter-DSURZ400.js";
```

where `assignment_view_presenter` emitted only its `.css`. The browser
resolves the placeholder through the import map to the never-emitted `.js`
and fails the chunk load:

```
importmap: "/assets/assignment_view_presenter-DSURZ400.js": "/assets/assignment_view_presenter-DPvvXz7h.js"
dist:      assignment_view_presenter-Ck0GOc_H.css   (no .js emitted)
```

Related, but distinct from:

- rolldown/rolldown#9929 (importmap used `.js` extension for CSS chunks — fixed)
- vitejs/vite#22740 (chunkImportMap fails to import CSS with multiple entries)
- rolldown/rolldown#9557 (stabilize chunkImportMap)
