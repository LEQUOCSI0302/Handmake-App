import { spawn, type ChildProcess } from 'node:child_process'
import { createServer } from 'node:http'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { checkoutApi } from '../mock/checkoutApi.ts'

const root = fileURLToPath(new URL('../', import.meta.url))
const env = join(root, '.env.local')
if (existsSync(env)) process.loadEnvFile(env)
const browserUrl = new URL(process.env.VNP_RETURN_URL || 'http://localhost:5173/thanh-toan')
if (browserUrl.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(browserUrl.hostname)) {
  throw new Error('Để chạy trên máy, đặt VNP_RETURN_URL thành http://localhost:5173/thanh-toan trong .env.local.')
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
  if (!exe) throw new Error('Chưa tìm thấy cloudflared.exe. Trong PowerShell đã chạy được tunnel, nhập (Get-Command cloudflared).Source rồi điền đường dẫn đó vào CLOUDFLARED_PATH trong .env .')
  return exe
}
const cloudflared = tunnelCommand()
const ipnPath = '/api/checkout/vnpay/ipn'
const api = checkoutApi(join(root, 'mock'))
const listener = createServer((req, res) => {
  if (req.method !== 'GET' || req.url?.split('?')[0] !== ipnPath) {
    res.writeHead(404).end()
    return
  }
  void api(req, res, () => res.writeHead(404).end())
})
const children: ChildProcess[] = []
let stopping = false
function stop(code: number, message?: string) {
  if (stopping) return
  stopping = true
  if (message) console.error(message)
  process.exitCode = code
  for (const child of children) child.kill()
  if (listener.listening) {
    listener.close()
    listener.closeAllConnections()
  }
}
function start(command: string, args: string[], name: string, capture = false) {
  const child = spawn(command, args, { cwd: root, windowsHide: true, stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit' })
  children.push(child)
  child.once('error', err => stop(1, name + ': ' + err.message))
  child.once('exit', () => stop(1, name + ' đã dừng.'))
  return child
}
process.once('SIGINT', () => stop(0))
process.once('SIGTERM', () => stop(0))
listener.once('error', err => stop(1, 'Không mở được cổng IPN 3101. Dừng API cũ nếu đang chạy. ' + err.message))
listener.listen(3101, '127.0.0.1', () => {
  start(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), '--host', browserUrl.hostname,
    '--port', browserUrl.port || '80', '--strictPort'], 'Vite')
  const tunnel = start(cloudflared, ['tunnel', '--url', 'http://127.0.0.1:3101'], 'Cloudflare', true)
  for (const stream of [tunnel.stdout, tunnel.stderr]) {
    if (!stream) continue
    createInterface({ input: stream }).on('line', line => {
      const url = line.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/i)?.[0]
      if (url) console.log('\nIPN URL để điền vào VNPAY: ' + url + ipnPath + '\n')
      else if (/\b(ERR|error)\b/i.test(line)) console.error(line)
    })
  }
})
