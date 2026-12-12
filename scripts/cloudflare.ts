import { spawn, spawnSync } from 'node:child_process'
import { createReadStream, existsSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'
import { checkoutApi } from '../mock/checkoutApi.ts'
import { loadPaymentEnv } from '../mock/vnpay.ts'

const root = fileURLToPath(new URL('../', import.meta.url))
loadPaymentEnv(root)
function tunnelCommand(): string {
  if (process.env.CLOUDFLARED_PATH) return process.env.CLOUDFLARED_PATH
  if (process.platform !== 'win32') return 'cloudflared'
  const paths = (process.env.PATH || '').split(';')
      .map(dir => dir.trim().replace(/^"|"$/g, ''))
      .filter(Boolean)
      .map(dir => join(dir, 'cloudflared.exe'))
  for (const base of [process.env.ProgramW6432, process.env.ProgramFiles, process.env['ProgramFiles(x86)']]) {
    if (base) paths.push(join(base, 'cloudflared', 'cloudflared.exe'), join(base, 'Cloudflare', 'cloudflared.exe'))
  }
  if (process.env.LOCALAPPDATA) paths.push(join(process.env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links', 'cloudflared.exe'))
  const exe = paths.find(path => existsSync(path))
  if (!exe) throw new Error('Chưa tìm thấy cloudflared.exe. Trong PowerShell đã chạy được tunnel, nhập (Get-Command cloudflared).Source rồi điền đường dẫn đó vào CLOUDFLARED_PATH trong .env.')
  return exe
}

function getMockUrl() {
    let base = process.env.VITE_API_BASE_URL
    for (const name of ['.env.local', '.env']) {
        const file = join(root, name)
        if (!base && existsSync(file)) base = parseEnv(readFileSync(file, 'utf8')).VITE_API_BASE_URL
    }
    const url = new URL(base || 'http://localhost:3000')
    if (url.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
        throw new Error('VITE_API_BASE_URL phải trỏ tới Mockoon trên máy này.')
    }
    return url.href.replace(/\/+$/, '')
}

const mockUrl = getMockUrl()
const executable = tunnelCommand()
if (spawnSync(executable, ['--version'], { windowsHide: true }).status !== 0) {
    throw new Error('Không chạy được cloudflared. Kiểm tra cloudflared --version hoặc CLOUDFLARED_PATH.')
}

// Chỉ bản React dùng URL tương đối. Máy chủ vẫn kết nối Mockoon tại máy của anh.
process.env.VITE_API_BASE_URL = mockUrl
const build = spawnSync(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build'], {
    cwd: root,
    env: { ...process.env, VITE_API_BASE_URL: '/api/mock' },
    stdio: 'inherit'
})
if (build.status !== 0) throw new Error('Build thất bại. Hãy chạy npm ci và kiểm tra lỗi Vite phía trên.')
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

async function publicMock(req: IncomingMessage, res: ServerResponse, path: string) {
    // Không chuyển tiếp /users chứa mật khẩu mẫu hoặc /orders chứa thông tin nhận hàng.
    if (path === '/users' && req.method === 'GET') return json(res, 200, [])
    const allowed = ['/products', '/reviews', '/posts', '/comments', '/vouchers', '/policies']
    if (!allowed.includes(path)) return json(res, 404, { message: 'Không có API này.' })
    const post = path === '/comments' && req.method === 'POST'
    if (!post && req.method !== 'GET') return json(res, 405, { message: 'Sai phương thức.' })

    let body: string | undefined
    if (post) {
        let raw = ''
        req.setEncoding('utf8')
        for await (const chunk of req) {
            raw += chunk
            if (raw.length > 16384) return json(res, 413, { message: 'Bình luận quá dài.' })
        }
        const data = JSON.parse(raw)
        if (typeof data?.noiDung !== 'string' || !data.noiDung.trim() ||
            typeof data.postId !== 'string' || typeof data.ten !== 'string') {
            return json(res, 400, { message: 'Bình luận không hợp lệ.' })
        }
        body = JSON.stringify({
            postId: data.postId, ten: data.ten, noiDung: data.noiDung,
            ngay: new Date().toISOString(), traLoi: [],
            parentId: typeof data.parentId === 'string' ? data.parentId : undefined
        })
    }
    const response = await fetch(mockUrl + path, {
        method: req.method, body, redirect: 'error', signal: AbortSignal.timeout(5000),
        headers: { 'Content-Type': 'application/json' }
    })
    if (!response.ok) return json(res, response.status, { message: 'Mockoon không trả được dữ liệu.' })
    json(res, response.status, await response.json())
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

let checkout: ReturnType<typeof checkoutApi> | undefined
let publicUrl = ''
const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    try {
        const path = decodeURIComponent(new URL(req.url || '/', 'http://localhost').pathname)
        if (req.method === 'POST' && req.headers.origin !== publicUrl) {
            return json(res, 403, { message: 'Hãy mở đúng link Cloudflare.' })
        }
        if (path.startsWith('/api/mock/')) return await publicMock(req, res, path.slice('/api/mock'.length))
        if (path.startsWith('/api/checkout/') && checkout) {
            return await checkout(req, res, () => json(res, 404, {}))
        }
        if (path.startsWith('/api/')) return json(res, 404, {})
        if (!['GET', 'HEAD'].includes(req.method || '')) return res.writeHead(405).end()
        servePage(res, path)
    } catch {
        if (!res.headersSent) json(res, 502, { message: 'Kiểm tra Mockoon và dữ liệu yêu cầu.' })
        else res.end()
    }
})

await new Promise<void>((done, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', done)
})
const address = server.address()
if (!address || typeof address === 'string') throw new Error('Không mở được cổng web.')
const origin = 'http://127.0.0.1:' + address.port
const tunnel = spawn(executable, ['tunnel', '--url', origin], {
    cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe']
})

function stop(code: number) {
    process.exitCode = code
    if (tunnel.exitCode === null && !tunnel.killed) tunnel.kill()
    server.close()
    server.closeAllConnections()
}
process.once('SIGINT', () => stop(0))
process.once('SIGTERM', () => stop(0))
tunnel.once('error', error => { console.error(error.message); stop(1) })
tunnel.once('exit', code => {
    if (!tunnel.killed) {
        console.error('Cloudflare đã dừng. Kiểm tra nhật ký phía trên.')
        stop(code || 1)
    }
})
for (const input of [tunnel.stdout, tunnel.stderr]) {
    createInterface({ input }).on('line', line => {
        const url = line.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/i)?.[0]
        if (/ERR|WRN|error/i.test(line)) console.warn(line)
        if (!url || publicUrl) return
        publicUrl = url
        process.env.VNP_RETURN_URL = url + '/thanh-toan'
        try {
            checkout = checkoutApi(join(root, 'mock'))
        } catch (err) {
            console.error(err)
            stop(1)
            return
        }
        console.log('\nWebsite     ' + url)
        console.log('IPN URL     ' + url + '/api/checkout/vnpay/ipn')
        console.log('Return URL  ' + process.env.VNP_RETURN_URL)
        console.log('Chỉ dùng dữ liệu thử. Giữ cửa sổ này mở. Nhấn Ctrl+C để dừng.\n')
        if (!process.env.VNP_HASH_SECRET || !process.env.VNP_TMN_CODE) {
            console.warn('Chưa điền khóa Sandbox. Có thể thử thanh toán khi nhận hàng.')
        }
    })
}
