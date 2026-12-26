import { build } from 'esbuild'
import { mkdir, readFile, writeFile, cp } from 'node:fs/promises'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
const out = 'dist/www'
await mkdir(out, { recursive: true })
await cp('public', out, { recursive: true })
await build({
  entryPoints: ['server/main.ts'],
  platform: 'node',
  target: 'node22',
  format: 'esm',
  bundle: true,
  outfile: 'dist/server.mjs',
})
const browser = {
  entryPoints: ['src/App.tsx'],
  platform: 'browser',
  target: ['chrome109', 'safari16', 'firefox110'],
  define: { 'process.env.NODE_ENV': '"production"', PORTABLE: 'false' },
  bundle: true,
  minify: true,
  charset: 'utf8',
  jsx: 'automatic',
  legalComments: 'inline',
  format: 'iife',
}
const css = await readFile('src/style.css', 'utf8')
const html = await readFile('src/base.html', 'utf8')
await Promise.all([
  build({ ...browser, outfile: join(out, 'app.js') }),
  writeFile(join(out, 'app.css'), css),
  writeFile(join(out, 'index.html'), html),
])
// This build has NO server import. Its rule engine runs entirely in the browser.
const embedded = await build({ ...browser, define: { ...browser.define, PORTABLE: 'true' }, write: false })
const data = async (file, mime) =>
  'data:' + mime + ';base64,' + (await readFile(join('public', file))).toString('base64')
let single = css
for (const filename of ['town.webp', 'cast.webp', 'clues.webp', 'mobile.webp', 'serif.woff2']) {
  const url = await data('art/' + filename, filename.endsWith('woff2') ? 'font/woff2' : 'image/webp')
  single = single.replaceAll('./art/' + filename, () => url)
}
const js = embedded.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
const license =
  (await readFile('assets/OFL.txt', 'utf8')) + '\n' + (await readFile('assets/THIRD_PARTY.txt', 'utf8'))
// Publish only the portable client, never a database, a service or a model key.
const site = 'dist/site'
const version = (bytes) => createHash('sha256').update(bytes).digest('hex').slice(0, 12)
const siteHTML = html
  .replace('./app.css', './app.css?v=' + version(css))
  .replace('./app.js', './app.js?v=' + version(embedded.outputFiles[0].contents))
await mkdir(site, { recursive: true })
await cp('public', site, { recursive: true })
await Promise.all([
  writeFile(join(site, 'app.js'), embedded.outputFiles[0].text),
  writeFile(join(site, 'index.html'), siteHTML),
  writeFile(join(site, 'app.css'), css),
  writeFile(join(site, '.nojekyll'), ''),
  writeFile(join(site, 'NOTICE.txt'), license),
  writeFile(join(out, 'NOTICE.txt'), license),
])
const offline = html
  .replace('./favicon.svg', await data('favicon.svg', 'image/svg+xml'))
  .replace(
    '<link rel="stylesheet" href="./app.css">',
    () => '<style>/* ' + license.replaceAll('*/', '* /') + ' */' + single + '</style>',
  )
  .replace('<script defer src="./app.js"></script>', () => '<script>' + js + '</script>')
await writeFile('dist/EchoTown.html', offline)
console.log(
  'Built local server and self-contained EchoTown.html · ' +
    (Buffer.byteLength(offline) / 1048576).toFixed(1) +
    ' MiB',
)
