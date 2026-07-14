// Cross-checks the build output for the "stale baked hash" bug.
//
// With build.chunkImportMap, chunks reference each other through
// placeholder hashed names that the injected import map remaps to the
// actually-emitted filenames. That is fine. The BUG is when:
//   1. an import-map VALUE points at a file that was never emitted, or
//   2. a chunk (or index.html) references a hashed name that is neither
//      emitted nor covered by an import-map key.
// Either way the browser 404s on chunk load.
import fs from 'node:fs'
import path from 'node:path'

const dist = 'dist'
const assetsDir = path.join(dist, 'assets')
const emitted = new Set(fs.readdirSync(assetsDir))

const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8')
const importMapMatch = html.match(
  /<script type="importmap"[^>]*>([\s\S]*?)<\/script>/,
)
const map = importMapMatch
  ? JSON.parse(importMapMatch[1]).imports ?? {}
  : {}
const mapKeys = new Set(Object.keys(map).map((k) => path.basename(k)))

const problems = []
let checked = 0

// 1. Every import-map value must be an emitted file.
for (const [key, value] of Object.entries(map)) {
  checked++
  if (!emitted.has(path.basename(value))) {
    problems.push(
      `importmap["${key}"] -> ${value} — TARGET NOT EMITTED (404)`,
    )
  }
}

// 2. Every hashed .js reference in chunks/index.html must be emitted or
//    remappable through an import-map key.
function checkRef(source, ref) {
  checked++
  const base = path.basename(ref)
  if (!emitted.has(base) && !mapKeys.has(base)) {
    problems.push(`${source} references ${base} — NOT EMITTED, NOT IN MAP (404)`)
  }
}

for (const m of html.matchAll(/(?:src|href)="([^"]*assets\/[^"]+\.js)"/g)) {
  checkRef('index.html', m[1])
}
for (const file of emitted) {
  if (!file.endsWith('.js')) continue
  const code = fs.readFileSync(path.join(assetsDir, file), 'utf8')
  for (const m of code.matchAll(
    /["'`]((?:\.{0,2}\/)?(?:assets\/)?[\w./-]+-[\w-]{8}\.js)["'`]/g,
  )) {
    checkRef(file, m[1])
  }
}

console.log(`checked ${checked} chunk references against ${emitted.size} emitted files`)
if (problems.length > 0) {
  console.error('\nSTALE REFERENCES (browser would 404):')
  for (const p of problems) console.error('  ' + p)
  process.exit(1)
}
console.log('all references resolve — no repro on this build')
