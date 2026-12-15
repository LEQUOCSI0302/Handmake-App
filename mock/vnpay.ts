import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import { parseEnv } from 'node:util'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export function loadPaymentEnv(root: string) {
  if (process.env.RENDER === 'true' || process.env.HANDMAKE_HOSTED === '1') return
  for (const name of ['.env', '.env.local']) {
    const file = resolve(root, name)
    if (!existsSync(file)) continue
    const values = parseEnv(readFileSync(file, 'utf8'))
    for (const key of ['VNP_TMN_CODE', 'VNP_HASH_SECRET', 'VNP_RETURN_URL', 'VNP_URL', 'VNP_QUERY_URL', 'CLOUDFLARED_PATH']) {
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
  const queryUrl = process.env.VNP_QUERY_URL || 'https://sandbox.vnpayment.vn/merchant_webapi/api/transaction'
  if (!['https://sandbox.vnpayment.vn/merchant_webapi/api/transaction',
    'https://sandbox.vnpaytest.vn/merchant_webapi/api/transaction'].includes(queryUrl)) {
    throw new Error('VNP_QUERY_URL cần là địa chỉ tra cứu giao dịch Sandbox.')
  }
  return { merchant, secret, returnUrl, gateway, queryUrl }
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
    vnp_Version: '2.1.0',
    vnp_Command: 'pay',
    vnp_TmnCode: config.merchant,
    vnp_Amount: String(total * 100),
    vnp_CurrCode: 'VND',
    vnp_TxnRef: id,
    vnp_OrderInfo: 'Thanh toan don ' + id,
    vnp_OrderType: 'other',
    vnp_Locale: 'vn',
    vnp_ReturnUrl: config.returnUrl,
    vnp_IpAddr: ip.replace(/^::ffff:/, '').replace(/^::1$/, '127.0.0.1'),
    vnp_CreateDate: timestamp(start),
    vnp_ExpireDate: timestamp(start + 15 * 60000)
  })
  params.set('vnp_SecureHash', sign(params, config.secret))
  return config.gateway + '?' + params
}

export function verifiedNotification(query: URLSearchParams, config: Config) {
  const signature = query.get('vnp_SecureHash') ?? ''
  if (!/^[0-9a-f]{128}$/i.test(signature) || query.get('vnp_TmnCode') !== config.merchant) return false
  if (new Set(query.keys()).size !== Array.from(query.keys()).length) return false
  const params = new URLSearchParams(Array.from(query).filter(([key]) => key.startsWith("vnp_")))
  params.delete('vnp_SecureHash')
  params.delete('vnp_SecureHashType')
  return timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(sign(params, config.secret), 'hex'))
}

export class LookupError extends Error {}

const lookupErrors: Record<string, string> = {
  '02': 'Kiểm tra mã website VNP_TMN_CODE của môi trường Sandbox.',
  '03': 'Yêu cầu tra cứu sai định dạng.',
  '91': 'VNPAY chưa tìm thấy giao dịch của đơn này.',
  '94': 'VNPAY giới hạn tra cứu lặp. Vui lòng chờ 5 phút trước khi kiểm tra lại.',
  '97': 'Chữ ký yêu cầu tra cứu sai. Kiểm tra cặp mã website và khóa Sandbox.'
}

export async function queryPayment(config: Config, receipt: { orderId: string; total: number; createdAt: string }) {
  const request = {
    vnp_RequestId: randomUUID().replaceAll('-', ''),
    vnp_Version: '2.1.0',
    vnp_Command: 'querydr',
    vnp_TmnCode: config.merchant,
    vnp_TxnRef: receipt.orderId,
    vnp_TransactionDate: timestamp(Date.parse(receipt.createdAt)),
    vnp_CreateDate: timestamp(Date.now()),
    vnp_IpAddr: '127.0.0.1',
    vnp_OrderInfo: 'Tra cuu don ' + receipt.orderId
  }
  const checksum = createHmac('sha512', config.secret).update(Object.values(request).join('|')).digest('hex')
  let response: Response
  try {
    response = await fetch(config.queryUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...request, vnp_SecureHash: checksum }),
      redirect: 'manual',
      signal: AbortSignal.timeout(10000)
    })
  } catch (error) {
    if (error instanceof Error && error.name === 'TimeoutError') throw new LookupError('VNPAY chưa trả lời sau 10 giây.')
    throw new LookupError('Máy chủ Handmake chưa kết nối được API tra cứu VNPAY.')
  }
  if (!response.ok) throw new LookupError('API tra cứu VNPAY trả HTTP ' + response.status + '. Kiểm tra VNP_QUERY_URL.')
  const data = await response.json().catch (() => null) as Record<string, string> | null
  if (!data || typeof data !== 'object' || !/^\d{2}$/.test(data.vnp_ResponseCode)) {
    throw new LookupError('Phản hồi tra cứu VNPAY sai định dạng. Kiểm tra VNP_QUERY_URL.')
  }
  const code = data.vnp_ResponseCode
  if (code !== '00') throw new LookupError('VNPAY ' + code + ' · ' + (lookupErrors[code] || 'Tra cứu chưa thành công.'))
  const fields = ['ResponseId', 'Command', 'ResponseCode', 'Message', 'TmnCode', 'TxnRef',
    'Amount', 'BankCode', 'PayDate', 'TransactionNo', 'TransactionType', 'TransactionStatus',
    'OrderInfo', 'PromotionCode', 'PromotionAmount']
  const raw = fields.map(field => data['vnp_' + field] ?? '').join('|')
  const digest = createHmac('sha512', config.secret).update(raw).digest()
  if (!/^[a-f0-9]{128}$/i.test(data.vnp_SecureHash ?? '') ||
      !timingSafeEqual(digest, Buffer.from(data.vnp_SecureHash, 'hex'))) {
    throw new LookupError('Chữ ký phản hồi VNPAY không khớp. Kiểm tra khóa Sandbox.')
  }
  if (data.vnp_Command !== 'querydr' || data.vnp_TmnCode !== config.merchant ||
      data.vnp_TxnRef !== receipt.orderId || data.vnp_TransactionType !== '01') {
    throw new LookupError('Kết quả VNPAY không khớp với đơn đang tra cứu.')
  }
  if (String(data.vnp_Amount) !== String(receipt.total * 100)) {
    throw new LookupError('Số tiền VNPAY trả về khác tổng đơn hàng.')
  }
  if (data.vnp_TransactionStatus !== '00') return undefined
  if (!data.vnp_TransactionNo) throw new LookupError('VNPAY chưa trả về mã giao dịch.')
  return data.vnp_TransactionNo
}
