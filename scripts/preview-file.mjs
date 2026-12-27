// The whole prototype as one file that opens by double-click, in ARIA's own lettering:
//   ARIA_FONTS=<folder with ARIA's font files> npm run preview:file   ->  preview/ARIA-survivorship-with-StJude-font.html
//   npm run preview:file                                              ->  preview/ARIA-survivorship.html (Open Sans)
// St. Jude Sans is licensed and this repository and its website are public. The font, and a file that contains it,
// stay on the computer of somebody who may use it: preview/ is ignored by git, and the website is built without this script.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { build } from 'vite'

const work = '.cache/preview'
const fonts = process.env.ARIA_FONTS
// The cuts and weights of ARIA 6.3.0. "Medium" (700) is lighter than "Book" (600): that is how ARIA has it
const FACES = [['regular', 400], ['regular-italic', 400, 'italic'], ['book', 600], ['book-italic', 600, 'italic'], ['medium', 700], ['bold', 800]]
const data = (file, type) => `data:${type};base64,${readFileSync(file).toString('base64')}`

let faces = ''
if (fonts) {
  const file = (name) => join(fonts, `sjs-${name}.woff2`)
  const missing = ['regular', 'book', 'bold'].filter((name) => !existsSync(file(name)))
  if (missing.length) throw new Error(`Not in ${fonts}: ${missing.map((name) => `sjs-${name}.woff2`).join(', ')}`)
  faces = FACES.filter(([name]) => existsSync(file(name)))
    .map(([name, weight, style = 'normal']) => `@font-face{font-family:'St. Jude Sans';font-weight:${weight};font-style:${style};src:url(${data(file(name), 'font/woff2')}) format('woff2')}`).join('')
}

await build({
  logLevel: 'warn',
  base: './',
  build: {
    outDir: work, emptyOutDir: true, assetsInlineLimit: 100_000_000, cssCodeSplit: false, modulePreload: false, chunkSizeWarningLimit: 100_000,
    rollupOptions: { output: { inlineDynamicImports: true } }
  }
})
const only = (ending) => {
  const found = readdirSync(`${work}/assets`).filter((f) => f.endsWith(ending))
  if (found.length !== 1) throw new Error(`Expected one ${ending} file, found ${found.length}`)
  return readFileSync(`${work}/assets/${found[0]}`, 'utf8')
}
const css = only('.css').replace(/url\((['"]?)[^)'"]*?(OpenSans-aria-\d+\.woff2)\1\)/g, (_, q, file) => `url(${data(`public/fonts/${file}`, 'font/woff2')})`)
const js = only('.js').replace(/<\/(script)/gi, '<\\/$1').replace(/(["'`])[^"'`\s]*\baria-logo\.png\1/g, () => JSON.stringify(data('public/aria-logo.png', 'image/png')))
const html = readFileSync(`${work}/index.html`, 'utf8')
  .replace(/<script[^>]*type="module"[^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`)
  .replace(/<link rel="icon"[^>]*>/, () => `<link rel="icon" type="image/png" href="${data('public/favicon.ico', 'image/png')}">`)
  .replace('</head>', () => `${faces && `<style>${faces}</style>`}\n</head>`)
  .replace('</body>', () => `<script type="module">${js}</script>\n</body>`)
const left = html.match(/(?:src|href)="\.?\/assets\/[^"]+"/)
if (left) throw new Error(`The file still needs ${left[0]}`)

const name = `ARIA-survivorship${faces ? '-with-StJude-font' : ''}.html`
mkdirSync('preview', { recursive: true })
writeFileSync(`preview/${name}`, html)
rmSync(work, { recursive: true, force: true })
console.log(`preview/${name} written (${Math.round(html.length / 1024)} kB)`)
