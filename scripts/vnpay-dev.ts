import { spawn, type ChildProcess } from 'node:child_process'
import { createServer } from 'node:http'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { sandboxConfig, loadPaymentEnv } from '../mock/vnpay.ts'
import { checkoutApi } from '../mock/checkoutApi.ts'

const root = fileURLToPath(new URL('../', import.meta.url))
loadPaymentEnv(root)
const browserUrl = new URL(process.env.VNP_RETURN_URL || 'http://localhost:5173/thanh-toan')
if (browserUrl.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(browserUrl.hostname)) {
  throw new Error('Để chạy trên máy, đặt VNP_RETURN_URL thành http://localhost:5173/thanh-toan trong .env.')
}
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

async function choosePort(host: string, first: number) {
  for (let port = first; port < first + 10 && port <= 65535; port++) {
    const probe = createServer()
    const free = await new Promise<boolean>((resolve, reject) => {
      probe.once('error', (error: NodeJS.ErrnoException) => {
        if (error.code === 'EADDRINUSE') resolve(false)
        else reject(error)
      })
      probe.listen(port, host, () => probe.close(() => resolve(true)))
    })
    if (free) return port
  }
  throw new Error('Các cổng web đang bận. Hãy dừng phiên Vite cũ và chạy lại.')
}

const preferred = Number(browserUrl.port || 80)
const port = await choosePort(browserUrl.hostname, preferred)
if (port !== preferred) {
  console.warn('Cổng ' + preferred + ' đang bận. Phiên này dùng cổng ' + port +
      '. Giỏ hàng và lịch sử của trình duyệt được lưu riêng theo cổng.')
}
browserUrl.port = String(port)
browserUrl.pathname = '/thanh-toan'
browserUrl.search = ''
browserUrl.hash = ''
process.env.VNP_RETURN_URL = browserUrl.href
const config = sandboxConfig(root)
if (config) console.log('VNPAY Sandbox đã có cấu hình. Địa chỉ quay về: ' + config.returnUrl)
else console.warn('Cần điền VNP_TMN_CODE và VNP_HASH_SECRET trong .env hoặc .env.local để mở VNPAY.')

const ipnPath = '/api/checkout/vnpay/ipn'
const api = checkoutApi(join(root, 'mock'))
const listener = createServer((req, res) => {
  if (req.method !== 'GET' || req.url?.split('?')[0] !== ipnPath) {
    res.writeHead(404).end()
    return
  }
  void api(req, res, () => res.writeHead(404).end())
})

let stopping = false
let tunnel: ChildProcess | undefined
let retry: NodeJS.Timeout | undefined
const vite = spawn(process.execPath, [
  join(root, 'node_modules/vite/bin/vite.js'), '--host', browserUrl.hostname,
  '--port', String(port), '--strictPort'
], { cwd: root, windowsHide: true, stdio: 'inherit' })

function stop(code: number) {
  if (stopping) return
  stopping = true
  process.exitCode = code
  clearTimeout(retry)
  tunnel?.kill()
  if (vite.exitCode === null) vite.kill()
  listener.close()
  listener.closeAllConnections()
}

process.once('SIGINT', () => stop(0))
process.once('SIGTERM', () => stop(0))
vite.once('error', error => {
  console.error(error.message)
  stop(1)
})
vite.once('exit', code => stop(code ?? 1))

function startTunnel(address: string, fallback = false) {
  if (stopping) return
  const args = ['tunnel', '--url', address]
  if (fallback) args.push('--protocol', 'http2')
  try {
    tunnel = spawn(tunnelCommand(), args, { cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
  } catch (error) {
    console.warn(error instanceof Error ? error.message : error)
    return
  }
  tunnel.once('error', error => console.warn('Cloudflare: ' + error.message))
  for (const stream of [tunnel.stdout, tunnel.stderr]) {
    if (!stream) continue
    createInterface({ input: stream }).on('line', line => {
      console.log(line)
      const url = line.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/i)?.[0]
      if (url) console.log('\nIPN URL để điền vào VNPAY: ' + url + ipnPath + '\n')
    })
  }
  tunnel.once('close', (code, signal) => {
    if (stopping) return
    console.warn('Cloudflare đã dừng (' + (signal ?? code) + '). Web vẫn chạy tại ' + browserUrl.origin)
    if (!fallback) {
      console.warn('Thử lại bằng HTTP/2 sau 3 giây…')
      retry = setTimeout(() => startTunnel(address, true), 3000)
    } else {
      console.warn('IPN tạm ngắt. Sau khi thanh toán, mở Đơn hàng và chọn Kiểm tra thanh toán VNPAY.')
    }
  })
}

listener.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE' && !stopping) {
    console.warn('Cổng 3101 đang bận. Dùng cổng IPN tự động cho phiên này.')
    listener.listen(0, '127.0.0.1')
  } else console.warn('Không mở được cổng IPN: ' + error.message)
})
listener.once('listening', () => {
  const address = listener.address()
  if (address && typeof address !== 'string') startTunnel('http://127.0.0.1:' + address.port)
})
listener.listen(3101, '127.0.0.1')
