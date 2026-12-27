/**
 * Tiny static file server built only with Node.js core modules.
 * ES modules cannot be loaded from file:// urls, so the game needs a server:
 *
 *   npm start
 *
 * @module tools/serve
 */

import { createServer } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const PORT = Number(process.env.PORT) || 8080

/** Minimal mime map for the files this project serves. */
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
}

/**
 * Resolves a request path to a file inside the project root.
 * @param {string} urlPath - Path part of the request url.
 * @returns {string|null} Absolute file path, or null when it does not exist.
 */
function resolveFile (urlPath) {
  const withoutQuery = decodeURIComponent(String(urlPath).split('?')[0])
  const isRoot = withoutQuery === '/' || withoutQuery === ''
  const clean = normalize(withoutQuery)
  const relative = isRoot ? 'index.html' : clean.replace(/^[/\\]+/, '')
  const absolute = join(ROOT, relative)

  if (!absolute.startsWith(ROOT)) {
    return null
  }

  if (!existsSync(absolute) || !statSync(absolute).isFile()) {
    return null
  }

  return absolute
}

const server = createServer((request, response) => {
  const file = resolveFile(request.url || '/')

  if (!file) {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    response.end('404 Not found')
    return
  }

  response.writeHead(200, {
    'Content-Type': MIME[extname(file)] || 'application/octet-stream',
    'Cache-Control': 'no-store'
  })
  createReadStream(file).pipe(response)
})

server.listen(PORT, () => {
  process.stdout.write(`Ember Vault running on http://localhost:${PORT}\n`)
})
