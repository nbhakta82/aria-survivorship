// Serves the built prototype with a strict Content Security Policy, for the browser tests.
import http from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const DIST = fileURLToPath(new URL('../dist/', import.meta.url))
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.svg': 'image/svg+xml' }

/** The policy the module is known to work under. See SECURITY.md. */
export const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"

export async function serve({ csp = true } = {}) {
  if (!existsSync(join(DIST, 'index.html'))) throw new Error('Run "npm run build" first.')
  const server = http.createServer((request, response) => {
    let file = join(DIST, normalize(decodeURIComponent(request.url.split('?')[0])))
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')
    if (!file.startsWith(DIST) || !existsSync(file)) return response.writeHead(404).end()
    const headers = { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }
    if (csp) headers['content-security-policy'] = CSP
    response.writeHead(200, headers).end(readFileSync(file))
  })
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready))
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() }
}

/** Counts results; the command fails if any check failed. */
export function reporter() {
  let failed = 0
  return {
    ok(name, value, detail = '') { if (!value) failed++; console.log(value ? 'PASS' : 'FAIL', name, value ? '' : detail) },
    end() { console.log(failed ? `${failed} check(s) failed` : 'All checks passed'); process.exitCode = failed ? 1 : 0 }
  }
}
