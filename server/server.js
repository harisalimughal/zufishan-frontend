import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer, request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const serverDir = fileURLToPath(new URL('.', import.meta.url))
const dist = join(serverDir, '..', 'client', 'dist')
const backend = process.env.BACKEND_URL ? new URL(process.env.BACKEND_URL) : null
if (backend && !['http:', 'https:'].includes(backend.protocol)) {
  throw new Error('BACKEND_URL must use HTTP or HTTPS')
}
const types = { '.txt':'text/plain', '.xml':'application/xml', '.css': 'text/css', '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
const send = (res, file) => { res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' }); createReadStream(file).pipe(res) }

function proxyApi(req, res, url) {
  const fail = (status) => {
    if (res.headersSent) {
      res.destroy()
      return
    }
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify({ success: false, message: 'The API is unavailable' }))
  }
  if (!backend) {
    req.resume()
    fail(503)
    return
  }
  const target = new URL(backend)
  target.pathname = url.pathname === '/api/health' ? '/health' : url.pathname
  target.search = url.search
  const request = target.protocol === 'https:' ? httpsRequest : httpRequest
  const headers = { ...req.headers, host: target.host }
  delete headers.connection
  headers['x-forwarded-for'] = req.socket.remoteAddress
  const upstream = request(target, { method: req.method, headers, timeout: 30000 }, (response) => {
    const responseHeaders = { ...response.headers, 'cache-control': 'no-store' }
    delete responseHeaders.connection
    res.writeHead(response.statusCode, responseHeaders)
    response.on('error', () => res.destroy())
    response.pipe(res)
  })
  upstream.on('timeout', () => upstream.destroy(new Error('API timeout')))
  upstream.on('error', () => fail(502))
  req.on('error', () => upstream.destroy())
  res.on('close', () => { if (!res.writableEnded) upstream.destroy() })
  req.pipe(upstream)
}

createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://localhost')
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
    proxyApi(req, res, url)
    return
  }
  let pathname
  try { pathname = decodeURIComponent(url.pathname) } catch {
    res.writeHead(400).end('Invalid URL')
    return
  }
  if (/^\/(legacy\/pages\/|.*(dashboard|profile)|login|signup)/.test(pathname)) res.setHeader('X-Robots-Tag','noindex')
  res.setHeader('X-Content-Type-Options','nosniff')
  const requested = normalize(join(dist, pathname))
  const file = requested.startsWith(dist + sep) && existsSync(requested) && statSync(requested).isFile() ? requested : join(dist, 'index.html')
  if (!existsSync(file)) { res.writeHead(503, { 'Content-Type': 'text/plain' }); res.end('Build the client first: npm run build'); return }
  send(res, file)
}).listen(process.env.PORT || 3000, () => console.log(`Zulfishan is running on http://localhost:${process.env.PORT || 3000}`))
