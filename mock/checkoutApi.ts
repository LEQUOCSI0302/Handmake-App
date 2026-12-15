import { parseEnv } from 'node:util'
import { fetchVouchers, checkVoucher } from '../src/utils/voucher.ts'
import { LookupError, queryPayment, sandboxConfig, paymentUrl, verifiedNotification } from './vnpay.ts'
import testCards from './test-cards.json' with { type: 'json' }
import form from './checkout-form.json' with { type: 'json' }
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

import type { IncomingMessage, ServerResponse } from 'node:http'

const routes = {
    form: '/api/checkout/form',
    quote: '/api/checkout/quote',
    orders: '/api/checkout/orders',
    check: '/api/checkout/vnpay/check',
    browserReturn: '/api/checkout/vnpay/return',
    ipn: '/api/checkout/vnpay/ipn'
}

interface Product {
    category: string
    id: number
    name: string
    stock: number
    price: number
}

interface Line {
    id: number
    quantity: number
}

interface OrderItem extends Line {
    name: string
    price: number
    subtotal: number
}

interface Receipt {
    voucherCode?: string
    discount?: number
    orderId: string
    status: string
    createdAt: string
    total: number
}

interface SavedOrder {
    fingerprint: string
    receipt: Receipt
    items: OrderItem[]
    transactionNo?: string
    confirmationSource?: string
    payment: string
    shipping?: Record<string, string>
}

interface Entry extends SavedOrder {
    owner: string
    requestId: string
    shipping: Record<string, string>
    taxCode: string
}

class RequestError extends Error {
    status: number

    constructor(message: string, status = 400) {
        super(message)
        this.status = status
    }
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
    })
    res.end(JSON.stringify(body))
}

function parseJson(text: string, errorMessage: string): unknown {
    try {
        return JSON.parse(text)
    } catch {
        throw new RequestError(errorMessage)
    }
}

function getOwner(req: IncomingMessage, message = 'Thiếu mã truy cập danh sách đơn.') {
    const token = req.headers['x-order-history']
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) {
        throw new RequestError(message, 401)
    }
    return createHash('sha256').update(token).digest('hex')
}

async function readCheckoutBody(req: IncomingMessage) {
    if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
        throw new RequestError('Yêu cầu dữ liệu JSON.', 415)
    }

    const chunks: Buffer[] = []
    let size = 0
    for await (const chunk of req) {
        size += chunk.length
        if (size > 32768) throw new RequestError('Dữ liệu quá dài.', 413)
        chunks.push(chunk)
    }

    const data = parseJson(Buffer.concat(chunks).toString('utf8'), 'JSON không hợp lệ.')
    if (!isRecord(data) || !Array.isArray(data.items) || !data.items.length) {
        throw new RequestError('Giỏ hàng trống.')
    }
    return { data, items: data.items }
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

function validateShipping(value: unknown) {
    const input = isRecord(value) ? value : {}
    const shipping: Record<string, string> = {}

    for (const key of ['name', 'phone', 'email', 'address', 'note']) {
        const field = input[key]
        shipping[key] = typeof field === 'string' ? field.trim() : ''
        if (key !== 'note' && !shipping[key]) {
            throw new RequestError('Vui lòng điền đủ thông tin nhận hàng.')
        }
    }

    const phone = shipping.phone.replace(/[\s().-]/g, '')
    if (!/^\+?\d{9,15}$/.test(phone)) throw new RequestError('Số điện thoại chưa hợp lệ.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(shipping.email)) {
        throw new RequestError('Email chưa hợp lệ.')
    }
    return shipping
}

function validatePayment(data: Record<string, unknown>) {
    const payment = data.payment
    if (typeof payment !== 'string' || !form.paymentMethods.some(method => method.id === payment)) {
        throw new RequestError('Phương thức thanh toán chưa hợp lệ.')
    }
    if (payment === 'transfer' && !matchesTestCard(data.card)) {
        throw new RequestError('Thẻ không hợp lệ.')
    }
    return payment
}

function validateItems(items: unknown[]): Line[] {
    const ids = new Set<number>()
    const invalid = 'Dòng sản phẩm hoặc số lượng không hợp lệ.'

    return items.map((item: unknown) => {
        if (!isRecord(item)) throw new RequestError(invalid)
        const { id, quantity } = item
        if (typeof id !== 'number' || !Number.isSafeInteger(id) || ids.has(id)) {
            throw new RequestError(invalid)
        }
        if (typeof quantity !== 'number' || !Number.isSafeInteger(quantity) || quantity < 1) {
            throw new RequestError(invalid)
        }
        ids.add(id)
        return { id, quantity }
    })
}

// Giá và tồn kho luôn được lấy từ danh mục của cửa hàng.
function mockBaseUrl(mockDir: string) {
    if (process.env.VITE_API_BASE_URL) return process.env.VITE_API_BASE_URL
    for (const name of ['.env.local', '.env']) {
        const file = join(mockDir, '..', name)
        if (!existsSync(file)) continue
        const url = parseEnv(readFileSync(file, 'utf8')).VITE_API_BASE_URL
        if (url) return url
    }
    return ''
}

async function calculateTotal(mockDir: string, lines: Line[], voucherCode: string) {
    const vouchers = voucherCode
        ? await fetchVouchers(mockBaseUrl(mockDir)).catch(() => {
            throw new RequestError('Không kiểm tra được mã giảm giá. Hãy bật Mockoon hoặc gỡ mã.', 503)
        })
        : []
    const products: Product[] = JSON.parse(readFileSync(join(mockDir, 'products.json'), 'utf8'))
    const items = lines.map(({ id, quantity }) => {
        const product = products.find(product => product.id === id)
        if (!product || quantity > product.stock) {
            throw new RequestError('Sản phẩm đã hết hoặc số lượng vượt tồn kho. Vui lòng kiểm tra giỏ hàng.')
        }
        return {
            id,
            name: product.name,
            category: product.category,
            quantity,
            price: product.price,
            subtotal: product.price * quantity
        }
    })
    const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0)
    const result = voucherCode ? checkVoucher(voucherCode, vouchers, items) : { discount: 0, error: '' }
    if (result.error) throw new RequestError(result.error)
    return { items, subtotal, voucherCode, discount: result.discount, total: subtotal - result.discount }
}

function orderSummary(order: SavedOrder) {
    return { ...order.receipt, items: order.items, payment: order.payment, receiverName: order.shipping?.name }
}

function paymentStatus(response: string, status: string) {
    if (response === '00' && status === '00') return 'processed'
    if (response === '24') return 'payment_cancelled'
    return 'payment_failed'
}

async function readBrowserReturn(req: IncomingMessage) {
    let body = ''
    req.setEncoding('utf8')
    for await (const chunk of req) {
        body += chunk
        if (body.length > 16384) throw new RequestError('Phản hồi quá dài.', 413)
    }
    const payload = parseJson(body, 'Kết quả VNPAY sai định dạng.')
    if (!isRecord(payload) || typeof payload.search !== 'string') {
        throw new RequestError('Thiếu kết quả VNPAY.')
    }
    return new URLSearchParams(payload.search)
}

export function checkoutApi(mockDir: string, orderDir = join(homedir(), '.handmake-demo', 'orders')) {
    const config = sandboxConfig(join(mockDir, '..'))
    const ordersFile = join(mockDir, 'orders.json')
    const previousFile = join(mockDir, '..', 'data', 'orders.json')

    // Đọc cả dữ liệu cũ. Nếu trùng mã đơn, ưu tiên bản trong mock/orders.json.
    function readOrders(): Entry[] {
        const records = new Map<string, Entry>()
        for (const file of [previousFile, ordersFile]) {
            if (!existsSync(file)) continue
            const rows: Entry[] = JSON.parse(readFileSync(file, 'utf8'))
            for (const row of rows) {
                // Đơn VNPAY cũ cần có mã giao dịch để được xem là đã thanh toán.
                if (row.payment === 'vnpay' && row.receipt.status === 'pending_processing') {
                    row.receipt.status = row.transactionNo ? 'processed' : 'pending_payment'
                }
                records.set(row.receipt.orderId, row)
            }
        }
        return Array.from(records.values())
    }

    // Chỉ một yêu cầu được ghi tại một thời điểm. Ghi xong tệp tạm mới thay tệp chính.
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

    function listOrders(owner: string) {
        const historyDir = join(orderDir, owner)
        const files = existsSync(historyDir) ? readdirSync(historyDir) : []
        const orders: ReturnType<typeof orderSummary>[] = []

        for (const name of files) {
            if (!name.endsWith('.json')) continue
            const order: SavedOrder = JSON.parse(readFileSync(join(historyDir, name), 'utf8'))
            orders.push(orderSummary(order))
        }
        for (const order of readOrders()) {
            if (order.owner === owner) orders.push(orderSummary(order))
        }
        return orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    }

    function truTonKho(items: OrderItem[]) {
        const productsFile = join(mockDir, 'products.json')
        const products = JSON.parse(readFileSync(productsFile, 'utf8'))
        for (const item of items) {
            const product = products.find((row: Product) => row.id === item.id)
            if (product) {
                product.stock = Math.max(0, product.stock - item.quantity)
            }
        }
        const temporary = join(mockDir, 'products-' + randomUUID() + '.tmp')
        writeFileSync(temporary, JSON.stringify(products, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
        renameSync(temporary, productsFile)
    }
    function publicReceipt(order: SavedOrder, ip: string) {
        const summary = orderSummary(order)
        if (!config || order.payment !== 'vnpay' || summary.status !== 'pending_payment') return summary
        return {
            ...summary,
            paymentUrl: paymentUrl(config, summary.orderId, summary.total, ip, summary.createdAt)
        }
    }

    // Báo giá và đặt hàng dùng chung các bước kiểm tra dữ liệu.
    async function checkout(req: IncomingMessage, res: ServerResponse, owner?: string) {
        const { data, items: cartItems } = await readCheckoutBody(req)
        const voucherCode = typeof data.voucherCode === 'string' ? data.voucherCode.trim().toUpperCase() : ''
        const shipping = validateShipping(data.shipping)
        const payment = validatePayment(data)
        const lines = validateItems(cartItems)
        if (!owner) {
            const quote = await calculateTotal(mockDir, lines, voucherCode)
            return sendJson(res, 200, { ...quote, requestId: randomUUID() })
        }

        const requestId = data.requestId
        if (typeof requestId !== 'string' || !/^[a-zA-Z0-9-]{16,80}$/.test(requestId)) {
            throw new RequestError('Thiếu mã yêu cầu đặt hàng.')
        }

        const taxCode = payment === 'transfer' && typeof data.taxCode === 'string' ? data.taxCode.trim() : ''
        const contents = JSON.stringify([lines, shipping, payment, taxCode, data.expectedTotal, ...(voucherCode ? [voucherCode] : [])])
        const fingerprint = createHash('sha256').update(contents).digest('hex')
        const ip = req.socket.remoteAddress ?? '127.0.0.1'

        // Gửi lại cùng yêu cầu thì trả đơn đã lưu, tránh tạo hai đơn.
        function replay(order: SavedOrder) {
            if (order.fingerprint !== fingerprint) throw new RequestError('Mã yêu cầu đã được sử dụng.', 409)
            return sendJson(res, 200, publicReceipt(order, ip))
        }
        const sameRequest = (row: Entry) => row.owner === owner && row.requestId === requestId
        const oldFile = join(orderDir, owner, requestId + '.json')
        if (existsSync(oldFile)) return replay(JSON.parse(readFileSync(oldFile, 'utf8')))
        const previous = readOrders().find(sameRequest)
        if (previous) return replay(previous)

        const { items, total, discount } = await calculateTotal(mockDir, lines, voucherCode)
        if (total !== data.expectedTotal) throw new RequestError('Giá đã thay đổi. Hãy quay lại để tính tổng mới.', 409)
        if (payment === 'vnpay' && !config) {
            throw new RequestError('Chưa cấu hình VNPAY Sandbox trong .env hoặc .env.local.', 503)
        }
        const receipt: Receipt = {
            ...(voucherCode ? { voucherCode, discount } : {}),
            orderId: randomUUID().replaceAll('-', ''),
            status: payment === 'vnpay' ? 'pending_payment' : 'pending_processing',
            createdAt: new Date().toISOString(),
            total
        }
        const order: Entry = { owner, requestId, fingerprint, receipt, shipping, taxCode, payment, items }
        return withOrders((rows, save) => {
            const existing = rows.find(sameRequest)
            if (existing) return replay(existing)
            rows.push(order)
            if (payment !== 'vnpay') truTonKho(items)
            save()
            return sendJson(res, 201, publicReceipt(order, ip))
        })
    }

    // VNPAY gọi IPN trực tiếp. Trang Sandbox gửi kết quả quay về qua POST.
    function handleNotification(res: ServerResponse, query: URLSearchParams, browserOwner?: string) {
        const fromBrowser = browserOwner !== undefined
        const reply = (RspCode: string, Message: string) => {
            if (fromBrowser) {
                if (RspCode === '00' || RspCode === '02') return sendJson(res, 200, { received: true })
                return sendJson(res, 400, { message: 'Kết quả VNPAY chưa khớp với đơn hàng (mã ' + RspCode + ').' })
            }
            console.info('[VNPAY IPN]', RspCode, Message)
            return sendJson(res, 200, { RspCode, Message })
        }
        if (!config) return reply('97', 'Missing configuration')
        if (!query.get('vnp_SecureHash')) {
            console.warn('[VNPAY] Thiếu vnp_SecureHash trên ' + (fromBrowser ? 'Return URL' : 'IPN'))
            if (fromBrowser) return sendJson(res, 400, { message: 'Thiếu chữ ký VNPAY trả về.' })
            return reply('97', 'Missing signature')
        }
        if (!verifiedNotification(query, config)) {
            if (fromBrowser) return sendJson(res, 400, { message: 'Chữ ký trả về không khớp.' })
            return reply('97', 'Invalid signature')
        }
        return withOrders((rows, save) => {
            const order = rows.find(row => row.payment === 'vnpay' && row.receipt.orderId === query.get('vnp_TxnRef'))
            if (!order || (fromBrowser && order.owner !== browserOwner)) return reply('01', 'Order not found')
            if (query.get('vnp_Amount') !== String(order.receipt.total * 100)) return reply('04', 'Invalid amount')
            if (order.receipt.status !== 'pending_payment') return reply('02', 'Order already confirmed')
            const response = query.get('vnp_ResponseCode')
            const status = query.get('vnp_TransactionStatus')
            if (!response || !status) return reply('99', 'Missing payment status')
            if (response === '00' && status === '00' && !query.get('vnp_TransactionNo')) {
                return reply('99', 'Missing transaction number')
            }
            order.receipt.status = paymentStatus(response, status)
            order.confirmationSource = fromBrowser ? 'sandbox_return' : 'ipn'
            order.transactionNo = query.get('vnp_TransactionNo') ?? undefined
            if (order.receipt.status === 'processed') truTonKho(order.items)
            save()
            return reply('00', 'Confirm Success')
        })
    }

    // Tra cứu khi chưa nhận được kết quả thanh toán.
    async function checkPayment(res: ServerResponse, owner: string, id: string | null) {
        if (!config) return sendJson(res, 503, { message: 'Thiếu cấu hình VNPAY Sandbox.' })
        const match = (row: Entry) => row.owner === owner && row.payment === 'vnpay' && row.receipt.orderId === id
        const order = readOrders().find(match)
        if (!order) return sendJson(res, 400, { message: 'Không tìm thấy đơn VNPAY trong tài khoản này.' })
        if (order.receipt.status !== 'pending_payment') return sendJson(res, 200, order.receipt)
        let transactionNo
        try {
            transactionNo = await queryPayment(config, order.receipt)
        } catch (error) {
            const latest = readOrders().find(match)
            if (latest && latest.receipt.status !== 'pending_payment') return sendJson(res, 200, latest.receipt)
            const message = error instanceof LookupError ? error.message : 'Chưa tra cứu được giao dịch VNPAY.'
            console.warn('[VNPAY querydr]', message)
            return sendJson(res, 502, { message })
        }
        if (!transactionNo) return sendJson(res, 200, readOrders().find(match)?.receipt ?? order.receipt)
        // IPN có thể đã cập nhật đơn trong lúc chờ VNPAY trả lời.
        return withOrders((rows, save) => {
            const current = rows.find(match)
            if (!current || current.receipt.total !== order.receipt.total) return sendJson(res, 409, { message: 'Đơn đã thay đổi.' })
            if (current.receipt.status === 'pending_payment') {
                current.confirmationSource = 'querydr'
                current.transactionNo = transactionNo
                current.receipt.status = 'processed'
                truTonKho(current.items)
                save()
            }
            return sendJson(res, 200, current.receipt)
        })
    }

    // Bắt đầu đọc luồng xử lý từ đây. Mỗi đường dẫn gọi một chức năng riêng.
    return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
        const path = req.url?.split('?')[0] ?? ''
        if (!Object.values(routes).includes(path)) return next()
        const query = new URL(req.url ?? '/', 'http://localhost').searchParams

        try {
            switch (path) {
                case routes.form: {
                    if (req.method !== 'GET') throw new RequestError('Hãy dùng GET.', 405)
                    const { shippingFields, paymentMethods, cardFields } = form
                    return sendJson(res, 200, { shippingFields, paymentMethods, cardFields })
                }
                case routes.quote:
                    if (req.method !== 'POST') throw new RequestError('Hãy dùng POST.', 405)
                    return await checkout(req, res)

                case routes.orders: {
                    const owner = getOwner(req)
                    if (req.method === 'GET') return sendJson(res, 200, listOrders(owner))
                    if (req.method !== 'POST') throw new RequestError('Hãy dùng POST.', 405)
                    return await checkout(req, res, owner)
                }
                case routes.check: {
                    const owner = getOwner(req)
                    if (req.method !== 'POST') throw new RequestError('Hãy dùng POST.', 405)
                    return await checkPayment(res, owner, query.get('id'))
                }
                case routes.browserReturn: {
                    if (req.method !== 'POST') throw new RequestError('Sai phương thức.', 405)
                    const owner = getOwner(req, 'Thiếu mã lịch sử đơn.')
                    return handleNotification(res, await readBrowserReturn(req), owner)
                }
                case routes.ipn:
                    if (req.method !== 'GET') throw new RequestError('Sai phương thức.', 405)
                    return handleNotification(res, query)
            }
        } catch (error) {
            if (error instanceof RequestError) return sendJson(res, error.status, { message: error.message })
            if (path === routes.ipn) return sendJson(res, 200, { RspCode: '99', Message: 'Please retry' })
            if (error instanceof Error && 'code' in error && error.code === 'EEXIST') {
                return sendJson(res, 503, { message: 'Tệp đơn hàng đang được ghi. Vui lòng thử lại.' })
            }
            return sendJson(res, 500, { message: 'Không thể xử lý đơn hàng. Vui lòng thử lại.' })
        }
    }
}
