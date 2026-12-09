import form from './checkout-form.json' with { type: 'json' }
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'

interface Product { id: number; name: string; price: number; stock: number }
class InvalidOrder extends Error {}

export function checkoutApi(mockDir: string, orderDir = join(homedir(), '.handmake-demo', 'orders')) {
  const read = (name: string) => JSON.parse(readFileSync(join(mockDir, name), 'utf8'))
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const path = req.url?.split('?')[0]
    if (!['/api/checkout/form', '/api/checkout/quote', '/api/checkout/orders'].includes(path ?? '')) return next()
    function send(status: number, body: unknown) {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(body))
    }
    try {
      if (path === '/api/checkout/form') {
        if (req.method !== 'GET') return send(405, { message: 'Hãy dùng GET.' })
        return send(200, { shippingFields: form.shippingFields, paymentMethods: form.paymentMethods, cardFields: form.cardFields })
      }
      if (req.method !== 'POST') return send(405, { message: 'Hãy dùng POST.' })
      if (req.headers['content-type']?.split(';')[0] !== 'application/json') return send(415, { message: 'Yêu cầu dữ liệu JSON.' })
      const chunks: Buffer[] = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > 32768) return send(413, { message: 'Dữ liệu quá dài.' })
        chunks.push(chunk)
      }
      let data
      try { data = JSON.parse(Buffer.concat(chunks).toString('utf8')) }
      catch { throw new InvalidOrder('JSON không hợp lệ.') }
      if (!Array.isArray(data?.items) || !data.items.length) throw new InvalidOrder('Giỏ hàng trống.')
      const shipping: Record<string, string> = {}
      for (const key of ['name', 'phone', 'email', 'address', 'note']) {
        const value = data.shipping?.[key]
        shipping[key] = typeof value === 'string' ? value.trim() : ''
        if (!shipping[key] && key !== 'note') throw new InvalidOrder('Vui lòng điền đủ thông tin nhận hàng.')
      }
      if (!/^\+?\d{9,15}$/.test(shipping.phone.replace(/[\s().-]/g, ''))) throw new InvalidOrder('Số điện thoại chưa hợp lệ.')
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(shipping.email)) throw new InvalidOrder('Email chưa hợp lệ.')
      if (!form.paymentMethods.some((method: { id: string }) => method.id === data.payment)) throw new InvalidOrder('Phương thức thanh toán chưa hợp lệ.')
      const taxCode = data.payment === 'transfer' && typeof data.taxCode === 'string' ? data.taxCode.trim() : ''
      const ids = new Set<number>()
      const requested = data.items.map((line: { id: number; quantity: number }) => {
        if (!Number.isSafeInteger(line?.id) || !Number.isSafeInteger(line.quantity) || line.quantity < 1 || ids.has(line.id)) throw new InvalidOrder('Dòng sản phẩm hoặc số lượng không hợp lệ.')
        ids.add(line.id)
        return { id: line.id, quantity: line.quantity }
      }) as {id: number; quantity: number}[]
      const creating = path === '/api/checkout/orders'
      const key = data.requestId
      if (creating && (typeof key !== 'string' || !/^[a-zA-Z0-9-]{16,80}$/.test(key))) throw new InvalidOrder('Thiếu mã yêu cầu đặt hàng.')
      const fingerprint = createHash('sha256').update(JSON.stringify([requested, shipping, data.payment, taxCode, data.expectedTotal])).digest('hex')
      const file = creating ? join(orderDir, key + '.json') : ''
      if (creating && existsSync(file)) {
        const stored = JSON.parse(readFileSync(file, 'utf8'))
        if (stored.fingerprint !== fingerprint) return send(409, { message: 'Mã yêu cầu đã được sử dụng.' })
        return send(200, stored.receipt)
      }
      const products: Product[] = read('products.json')
      const items = requested.map(({id, quantity}) => {
        const product = products.find(p => p.id === id)
        if (!product || quantity > product.stock) throw new InvalidOrder('Sản phẩm đã hết hoặc số lượng vượt tồn kho. Vui lòng kiểm tra giỏ hàng.')
        return { id, name: product.name, quantity, price: product.price, subtotal: product.price * quantity }
      })
      const total = items.reduce((sum, line) => sum + line.subtotal, 0)
      if (!creating) return send(200, { items, total, requestId: randomUUID() })
      if (total !== data.expectedTotal) return send(409, { message: 'Giá đã thay đổi. Hãy quay lại để tính tổng mới.' })
      const receipt = { orderId: randomUUID(), status: 'pending_payment', total }
      mkdirSync(orderDir, { recursive: true, mode: 0o700 })
      writeFileSync(file + '.tmp', JSON.stringify({ fingerprint, receipt, shipping, taxCode, payment: data.payment, items }), { mode: 0o600 })
      renameSync(file + '.tmp', file)
      return send(201, receipt)
    } catch (error) {
      return error instanceof InvalidOrder ? send(400, { message: error.message }) : send(500, { message: 'Không thể xử lý đơn hàng. Vui lòng thử lại.' })
    }
  }
}
