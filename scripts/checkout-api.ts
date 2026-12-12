import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { checkoutApi } from '../mock/checkoutApi.ts'

const host = '127.0.0.1'
const port = 3101
const handler = checkoutApi(fileURLToPath(new URL('../mock/', import.meta.url)))
const server = createServer((req, res) => {
  const origin = req.headers.origin
  const allowed = !origin || /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin)
  if (req.method === 'GET' && req.url?.split('?')[0] === '/api/checkout/vnpay/ipn') {
    void handler(req, res, () => res.writeHead(404).end())
    return
  }
  if (req.headers.host !== host + ':' + port || !allowed) {
    res.writeHead(403).end()
    return
  }
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
  }
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Accept, Content-Type, X-Order-History'
    }).end()
    return
  }
  void handler(req, res, () => res.writeHead(404, { 'Content-Type': 'application/json' }).end(JSON.stringify({ message: 'Route không tồn tại.' })))
})
server.on('error', error => {
  console.error('Không mở được API cổng ' + port + ': ' + error.message)
  process.exitCode = 1
})
server.listen(port, host, () => console.log('API checkout: http://' + host + ':' + port + '/api/checkout/form'))
