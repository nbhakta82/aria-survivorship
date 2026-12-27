// The whole prototype as one file that opens by double-click:  npm run preview:file  ->  preview/ARIA-survivorship.html
// The file contains St. Jude Sans, which is licensed to St. Jude (THIRD-PARTY-NOTICES.md).
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { build } from 'vite'

const work = '.cache/preview'
const data = (file, type) => `data:${type};base64,${readFileSync(file).toString('base64')}`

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
const css = only('.css').replace(/url\((['"]?)[^)'"]*?((?:OpenSans-aria|sjs)-[\w-]+\.woff2)\1\)/g, (_, q, file) => `url(${data(`public/fonts/${file}`, 'font/woff2')})`)
const js = only('.js').replace(/<\/(script)/gi, '<\\/$1').replace(/(["'`])[^"'`\s]*\baria-logo\.png\1/g, () => JSON.stringify(data('public/aria-logo.png', 'image/png')))
const html = readFileSync(`${work}/index.html`, 'utf8')
  .replace(/<script[^>]*type="module"[^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`)
  .replace(/<link rel="icon"[^>]*>/, () => `<link rel="icon" type="image/png" href="${data('public/favicon.ico', 'image/png')}">`)
  .replace('</body>', () => `<script type="module">${js}</script>\n</body>`)
const left = html.match(/(?:src|href)="\.?\/assets\/[^"]+"/)
if (left) throw new Error(`The file still needs ${left[0]}`)

mkdirSync('preview', { recursive: true })
writeFileSync('preview/ARIA-survivorship.html', html)
rmSync(work, { recursive: true, force: true })
console.log(`preview/ARIA-survivorship.html written (${Math.round(html.length / 1024)} kB)`)
