import { createHmac, timingSafeEqual } from 'node:crypto'
import { parseEnv } from 'node:util'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export function loadPaymentEnv(root: string) {
  for (const name of ['.env', '.env.local']) {
    const file = resolve(root, name)
    if (!existsSync(file)) continue
    const values = parseEnv(readFileSync(file, 'utf8'))
    for (const key of ['VNP_TMN_CODE', 'VNP_HASH_SECRET', 'VNP_RETURN_URL', 'VNP_URL', 'CLOUDFLARED_PATH']) {
      if (!process.env[key] && values[key]) process.env[key] = values[key]
    }
  }
}

export function sandboxConfig(root: string) {
  loadPaymentEnv(root)
  const { VNP_TMN_CODE: merchant, VNP_HASH_SECRET: secret, VNP_RETURN_URL: returnUrl } = process.env
  if (!merchant || !secret || !returnUrl) return undefined
  const gateway = process.env.VNP_URL || 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html'
  if (!['https://sandbox.vnpayment.vn/paymentv2/vpcpay.html', 'https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html'].includes(gateway)) {
    throw new Error('Kiểm tra lại VNP_URL trong .env theo email VNPAY Sandbox.')
  }
  return { merchant, secret, returnUrl, gateway }
}
type Config = NonNullable<ReturnType<typeof sandboxConfig>>

function sign(params: URLSearchParams, secret: string) {
  params.sort()
  return createHmac('sha512', secret).update(params.toString()).digest('hex')
}

function timestamp(ms: number) {
  return new Date(ms + 7 * 3600000).toISOString().slice(0, 19).replace(/[-T:]/g, '')
}

export function paymentUrl(config: Config, id: string, total: number, ip: string, created: string) {
  const start = Date.parse(created)
  const params = new URLSearchParams({
    vnp_Version: '2.1.0', vnp_Command: 'pay', vnp_TmnCode: config.merchant,
    vnp_Amount: String(total * 100), vnp_CurrCode: 'VND', vnp_TxnRef: id,
    vnp_OrderInfo: 'Thanh toan don ' + id, vnp_OrderType: 'other', vnp_Locale: 'vn',
    vnp_ReturnUrl: config.returnUrl, vnp_IpAddr: ip.replace(/^::ffff:/, '').replace(/^::1$/, '127.0.0.1'),
    vnp_CreateDate: timestamp(start), vnp_ExpireDate: timestamp(start + 15 * 60000)
  })
  params.set('vnp_SecureHash', sign(params, config.secret))
  return config.gateway + '?' + params
}

export function verifiedNotification(query: URLSearchParams, config: Config) {
  const signature = query.get('vnp_SecureHash') ?? ''
  if (!/^[0-9a-f]{128}$/i.test(signature) || query.get('vnp_TmnCode') !== config.merchant) return false
  if (new Set(query.keys()).size !== Array.from(query.keys()).length) return false
  const params = new URLSearchParams(query)
  params.delete('vnp_SecureHash')
  params.delete('vnp_SecureHashType')
  return timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(sign(params, config.secret), 'hex'))
}
