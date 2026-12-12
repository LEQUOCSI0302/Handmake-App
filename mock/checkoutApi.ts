import { sandboxConfig, paymentUrl, verifiedNotification } from './vnpay.ts'
import testCards from './test-cards.json' with { type: 'json' }
import form from './checkout-form.json' with { type: 'json' }
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

import type { IncomingMessage, ServerResponse } from 'node:http'

interface Product {
  id: number
  name: string
  stock: number
  price: number
  category: string
}
interface Line { id: number; quantity: number }
interface SavedOrder {
  fingerprint: string
  receipt: {
    orderId: string
    status: string
    createdAt: string
    total: number
    voucherCode?: string
    discount?: number
  }
  items: (Line & { name: string; price: number; subtotal: number })[]
  transactionNo?: string
  payment: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function matchesTestCard(card: unknown): boolean {
  if (!isRecord(card)) return false
  function label(value: unknown) {
    return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').toUpperCase() : ''
  }
  const number = typeof card.cardNumber === 'string' ? card.cardNumber.replace(/[ -]/g, '') : ''
  return testCards.some(sample =>
    label(card.bank) === label(sample.bank) && label(card.cardholder) === label(sample.cardholder) &&
    number === sample.cardNumber && label(card.expiry) === sample.expiry)
}

class InvalidOrder extends Error {}

export function checkoutApi(mockDir: string, orderDir = join(homedir(), '.handmake-demo', 'orders')) {
  const config = sandboxConfig(join(mockDir, '..'))
  const ipn = '/api/checkout/vnpay/ipn'
  const ordersFile = join(mockDir, 'orders.json')
  const previousFile = join(mockDir, '..', 'data', 'orders.json')
  type Entry = SavedOrder & { owner: string; requestId: string }
  function readOrders(): Entry[] {
    const records = new Map<string, Entry>()
    for (const file of [previousFile, ordersFile]) {
      if (!existsSync(file)) continue
      const rows: Entry[] = JSON.parse(readFileSync(file, 'utf8'))
      for (const row of rows) records.set(row.receipt.orderId, row)
    }
    return Array.from(records.values())
  }
  function withOrders<T>(action: (rows: Entry[], save: () => void) => T): T {
    const lock = ordersFile + '.lock'
    mkdirSync(lock)
    const temporary = join(mockDir, 'orders-' + randomUUID() + '.tmp')
    try {
      const rows = readOrders()
      return action(rows, () => {
        writeFileSync(temporary, JSON.stringify(rows, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
        renameSync(temporary, ordersFile)
      })
    } finally {
      if (existsSync(temporary)) unlinkSync(temporary)
      rmdirSync(lock)
    }
  }
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const path = req.url?.split('?')[0]
    if (!['/api/checkout/form', '/api/checkout/quote', '/api/checkout/orders', '/api/checkout/vouchers'].includes(path ?? '')) return next()
    function send(status: number, body: unknown) {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(body))
    }
    try {
      if (path === ipn) {
        if (req.method !== 'GET') return send(405, { RspCode: '99', Message: 'GET required' })
        const query = new URL(req.url!, 'http://localhost').searchParams
        const reply = (RspCode: string, Message: string) => send(200, { RspCode, Message })
        if (!config || !verifiedNotification(query, config)) return reply('97', 'Invalid signature')
        return withOrders((rows, save) => {
          const order = rows.find(row => row.payment === 'vnpay' && row.receipt.orderId === query.get('vnp_TxnRef'))
          if (!order) return reply('01', 'Order not found')
          if (query.get('vnp_Amount') !== String(order.receipt.total * 100)) return reply('04', 'Invalid amount')
          if (order.receipt.status !== 'pending_payment') return reply('02', 'Order already confirmed')
          const response = query.get('vnp_ResponseCode')
          const status = query.get('vnp_TransactionStatus')
          if (!response || !status) return reply('99', 'Missing payment status')
          order.receipt.status = response === '00' && status === '00' ? 'pending_processing'
            : response === '24' ? 'payment_cancelled' : 'payment_failed'
          order.transactionNo = query.get('vnp_TransactionNo') ?? undefined
          save()
          return reply('00', 'Confirm Success')
        })
      }
      if (path === '/api/checkout/form') {
        if (req.method !== 'GET') return send(405, { message: 'Hãy dùng GET.' })
        return send(200, { shippingFields: form.shippingFields, paymentMethods: form.paymentMethods, cardFields: form.cardFields })
      }
      if (path === '/api/checkout/vouchers') {
        if (req.method !== 'GET') return send(405, { message: 'Hãy dùng GET.' })
        const vouchersFile = join(mockDir, 'vouchers.json')
        return send(200, existsSync(vouchersFile) ? JSON.parse(readFileSync(vouchersFile, 'utf8')) : [])
      }
      let historyDir = ''
      let owner = ''
      if (path === '/api/checkout/orders') {
        const token = req.headers['x-order-history']
        if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) {
          return send(401, { message: 'Thiếu mã truy cập danh sách đơn.' })
        }
        owner = createHash('sha256').update(token).digest('hex')
        historyDir = join(orderDir, owner)
        if (req.method === 'GET') {
          const legacyFiles = existsSync(historyDir) ? readdirSync(historyDir) : []
          const orders = legacyFiles.filter(name => name.endsWith('.json')).map(name => {
            const order: SavedOrder = JSON.parse(readFileSync(join(historyDir, name), 'utf8'))
            return { ...order.receipt, items: order.items, payment: order.payment }
          })
          for (const order of readOrders().filter(row => row.owner === owner)) {
            orders.push({ ...order.receipt, items: order.items, payment: order.payment })
          }
          orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          return send(200, orders)
        }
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
      let data: unknown
      try { data = JSON.parse(Buffer.concat(chunks).toString('utf8')) }
      catch { throw new InvalidOrder('JSON không hợp lệ.') }
      if (!isRecord(data) || !Array.isArray(data.items) || !data.items.length) throw new InvalidOrder('Giỏ hàng trống.')
      const shipping: Record<string, string> = {}
      const input = isRecord(data.shipping) ? data.shipping : {}
      for (const key of ['name', 'phone', 'email', 'address', 'note']) {
        const value = input[key]
        shipping[key] = typeof value === 'string' ? value.trim() : ''
        if (!shipping[key] && key !== 'note') throw new InvalidOrder('Vui lòng điền đủ thông tin nhận hàng.')
      }
      if (!/^\+?\d{9,15}$/.test(shipping.phone.replace(/[\s().-]/g, ''))) throw new InvalidOrder('Số điện thoại chưa hợp lệ.')
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(shipping.email)) throw new InvalidOrder('Email chưa hợp lệ.')
      const payment = data.payment
      if (!form.paymentMethods.some(method => method.id === payment)) throw new InvalidOrder('Phương thức thanh toán chưa hợp lệ.')
      if (payment === 'transfer' && !matchesTestCard(data.card)) throw new InvalidOrder('Thẻ không hợp lệ.')
      const taxCode = data.payment === 'transfer' && typeof data.taxCode === 'string' ? data.taxCode.trim() : ''
      const ids = new Set<number>()
      const requested = data.items.map((line: unknown): Line => {
        if (!isRecord(line) || typeof line.id !== 'number' || typeof line.quantity !== 'number' || !Number.isSafeInteger(line.id) || !Number.isSafeInteger(line.quantity) || line.quantity < 1 || ids.has(line.id)) throw new InvalidOrder('Dòng sản phẩm hoặc số lượng không hợp lệ.')
        ids.add(line.id)
        return { id: line.id, quantity: line.quantity }
      })
      const creating = path === '/api/checkout/orders'
      const key = typeof data.requestId === 'string' ? data.requestId : ''
      if (creating && (typeof key !== 'string' || !/^[a-zA-Z0-9-]{16,80}$/.test(key))) throw new InvalidOrder('Thiếu mã yêu cầu đặt hàng.')
      const fingerprint = createHash('sha256').update(JSON.stringify([requested, shipping, data.payment, taxCode, data.expectedTotal])).digest('hex')
      const file = creating ? join(historyDir, key + '.json') : ''
      function publicReceipt(order: SavedOrder) {
        const receipt = order.receipt
        const url = config && order.payment === 'vnpay' && receipt.status === 'pending_payment'
          ? paymentUrl(config, receipt.orderId, receipt.total, req.socket.remoteAddress ?? '127.0.0.1', receipt.createdAt)
          : undefined
        return { ...receipt, items: order.items, payment: order.payment, paymentUrl: url }
      }
      function replayOrder(stored: SavedOrder) {
        if (stored.fingerprint !== fingerprint) return send(409, { message: 'Mã yêu cầu đã được sử dụng.' })
        return send(200, { ...stored.receipt, items: stored.items, payment: stored.payment })
      }
      if (creating) {
        if (existsSync(file)) return replayOrder(JSON.parse(readFileSync(file, 'utf8')))
        const stored = readOrders().find(row => row.owner === owner && row.requestId === key)
        if (stored) return replayOrder(stored)
      }
      const products: Product[] = JSON.parse(readFileSync(join(mockDir, 'products.json'), 'utf8'))
      const items = requested.map(({id, quantity}) => {
        const product = products.find(p => p.id === id)
        if (!product || quantity > product.stock) throw new InvalidOrder('Sản phẩm đã hết hoặc số lượng vượt tồn kho. Vui lòng kiểm tra giỏ hàng.')
        return { id, name: product.name, category: product.category, quantity, price: product.price, subtotal: product.price * quantity }
      })
      const subtotal = items.reduce((sum, line) => sum + line.subtotal, 0)
      let discount = 0
      const voucherCode = typeof data.voucherCode === 'string' ? data.voucherCode.trim() : ''
      if (voucherCode) {
        const vouchersFile = join(mockDir, 'vouchers.json')
        const vouchers = existsSync(vouchersFile) ? JSON.parse(readFileSync(vouchersFile, 'utf8')) : []
        const voucher = vouchers.find((v: any) => v.code === voucherCode)
        if (!voucher) throw new InvalidOrder('Voucher không tồn tại.')
        if (voucher.expiresAt < new Date().toISOString().slice(0, 10)) throw new InvalidOrder('Voucher đã hết hạn.')
        if (subtotal < voucher.minOrder) throw new InvalidOrder('Đơn hàng chưa đủ điều kiện dùng voucher.')
        const base = voucher.category
            ? items.filter(line => line.category === voucher.category).reduce((sum, line) => sum + line.subtotal, 0)
            : subtotal
        if (base <= 0) throw new InvalidOrder('Voucher không áp dụng cho sản phẩm trong đơn.')
        discount = voucher.type === 'percent'
            ? Math.min(Math.floor(base * voucher.value / 100), voucher.maxDiscount ?? Infinity)
            : Math.min(voucher.value, base)
      }
      const total = subtotal - discount
      if (!creating) return send(200, { items, total, requestId: randomUUID() })
      if (total !== data.expectedTotal) return send(409, { message: 'Giá đã thay đổi. Hãy quay lại để tính tổng mới.' })
      if (payment === 'vnpay' && !config) return send(503, { message: 'Chưa cấu hình VNPAY Sandbox trong .env.' })
      const receipt = { orderId: randomUUID().replaceAll('-', ''), status: payment === 'vnpay' ? 'pending_payment' : 'pending_processing', createdAt: new Date().toISOString(), total }
      return withOrders((rows, save) => {
      const receipt = { orderId: randomUUID(), status: 'pending_processing', createdAt: new Date().toISOString(), total, ...(voucherCode ? { voucherCode, discount } : {}) }
      const lock = ordersFile + '.lock'
      try {
        mkdirSync(lock)
      } catch (error) {
        if (error instanceof Error && 'code' in error && error.code === 'EEXIST') {
          return send(503, { message: 'Tệp đơn hàng đang được ghi. Vui lòng thử lại.' })
        }
        throw error
      }
      const temporary = join(mockDir, 'orders-' + randomUUID() + '.tmp')
      try {
        const rows = readOrders()
        const stored = rows.find(row => row.owner === owner && row.requestId === key)
        if (stored) return replayOrder(stored)
        const order = { owner, requestId: key, fingerprint, receipt, shipping, taxCode, payment: String(payment), items }
        rows.push(order)
        save()
        return send(201, publicReceipt(order))
      })
    } catch (error) {
      if (path === ipn) return send(200, { RspCode: '99', Message: 'Please retry' })
      return error instanceof InvalidOrder ? send(400, { message: error.message }) : send(500, { message: 'Không thể xử lý đơn hàng. Vui lòng thử lại.' })
    }
  }
}
