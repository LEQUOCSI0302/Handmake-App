import { readFile } from 'node:fs/promises'
import { createReadStream, existsSync, realpathSync, statSync, mkdirSync, copyFileSync } from 'node:fs'
import { createServer, type ServerResponse } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkoutApi } from '../mock/checkoutApi.ts'
import { commentApi } from '../mock/commentApi.ts'

const root = fileURLToPath(new URL('../', import.meta.url))
process.env.HANDMAKE_HOSTED = '1'
const port = Number(process.env.PORT || 10000)
const origin = new URL(process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:' + port).origin
process.env.VNP_RETURN_URL = origin + '/thanh-toan'
process.env.VITE_API_BASE_URL = 'http://127.0.0.1:' + port + '/api'

// Tách dữ liệu người dùng khỏi mã nguồn. Có thể đặt DATA_DIR trên ổ đĩa bền vững.
const data = resolve(process.env.DATA_DIR || join(root, '.runtime'))
mkdirSync(data, { recursive: true })
for (const name of ['products.json', 'posts.json', 'comments.json']) {
    // Chỉ khởi tạo tồn kho lần đầu để không ghi đè số lượng đã bán.
    if (name === 'products.json' && existsSync(join(data, name))) continue
    copyFileSync(join(root, 'mock', name), join(data, name))
}
const checkout = checkoutApi(data, join(data, 'legacy'))
const blog = commentApi(data)
const catalog = new Map([
    ['/api/products', 'products.json'],
    ['/api/reviews', 'reviews.json'],
    ['/api/vouchers', 'vouchers.json']
])

const dist = realpathSync(join(root, 'dist'))
const types: Record<string, string> = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
    '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml',
    '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.ico': 'image/x-icon',
    '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf'
}

function json(res: ServerResponse, status: number, value: unknown) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify(value))
}

function servePage(res: ServerResponse, path: string) {
    const asset = /^\/(assets|images)\//.test(path) || ['/favicon.svg', '/icons.svg'].includes(path)
    if (!asset && path !== '/index.html' && /[.\\]/.test(path)) return res.writeHead(404).end()
    const file = asset ? resolve(dist, '.' + path) : join(dist, 'index.html')
    const mime = types[extname(file).toLowerCase()]
    if (!mime || !file.startsWith(dist + sep) || !existsSync(file) ||
        !realpathSync(file).startsWith(dist + sep) || !statSync(file).isFile()) {
        return res.writeHead(404).end()
    }
    res.writeHead(200, { 'Content-Type': mime })
    createReadStream(file).on('error', () => res.destroy()).pipe(res)
}

const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    try {
        const path = decodeURIComponent(new URL(req.url || '/', origin).pathname)
        if (req.method === 'POST' && req.headers.origin !== origin) {
            return json(res, 403, { message: 'Hãy mở đúng địa chỉ website.' })
        }
        if (req.method === 'GET') {
            if (path === '/healthz') return json(res, 200, { ok: true })
            if (path === '/api/users') return json(res, 200, [])
            const file = catalog.get(path)
            if (file) {
                const source = file === 'products.json' ? join(data, file) : join(root, 'mock', file)
                return json(res, 200, JSON.parse(await readFile(source, 'utf8')))
            }
        }
        const missing = () => json(res, 404, { message: 'Không tìm thấy API.' })
        if (path.startsWith('/api/checkout/')) return await checkout(req, res, missing)
        if (path.startsWith('/api/')) return await blog(req, res, missing)
        if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end()
        servePage(res, path)
    } catch {
        if (!res.headersSent) json(res, 500, { message: 'Không xử lý được yêu cầu.' })
        else res.end()
    }
})

server.listen(port, '0.0.0.0', () => {
    console.log('Website', origin)
    console.log('VNPAY IPN', origin + '/api/checkout/vnpay/ipn')
})
