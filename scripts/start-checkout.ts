import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { createServer } from 'vite'

const root = fileURLToPath(new URL('../', import.meta.url))
const vite = await createServer({
  root,
  configFile: join(root, 'vite.config.ts'),
  server: { host: 'localhost', open: false }
})

try {
  await vite.listen()
  const address = vite.httpServer?.address()
  if (!address || typeof address === 'string') throw new Error('Không xác định được cổng Vite.')
  const { port } = address
  const origin = 'http://localhost:' + port
  const response = await fetch(origin + '/api/checkout/form', { headers: { Accept: 'application/json' } })
  const config = await response.json() as { shippingFields?: unknown; paymentMethods?: unknown; cardFields?: unknown } | null
  if (!response.ok || !Array.isArray(config?.shippingFields) || !Array.isArray(config?.paymentMethods) || !Array.isArray(config?.cardFields)) {
    throw new Error('GET /api/checkout/form: HTTP ' + response.status + ', ' + response.headers.get('content-type'))
  }
  // An empty cart must be rejected by the checkout handler, without creating an order.
  const quote = await fetch(origin + '/api/checkout/quote', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ items: [] })
  })
  const validation = await quote.json() as { message?: string } | null
  if (quote.status !== 400 || !validation?.message) {
    throw new Error('POST /api/checkout/quote: HTTP ' + quote.status)
  }
  console.log('API thanh toán đã sẵn sàng. Mở trang: ' + origin + '/thanh-toan')
} catch (error) {
  await vite.close()
  console.error('Không thể khởi động trang thanh toán:', error instanceof Error ? error.message : String(error))
  process.exitCode = 1
}
