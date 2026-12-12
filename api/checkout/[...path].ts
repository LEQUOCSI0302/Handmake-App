import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { checkoutApi } from '../../mock/checkoutApi.ts'
import products from '../../mock/products.json' with { type: 'json' }


const mockDir = '/tmp/handmake-mock'
mkdirSync(mockDir, { recursive: true })
writeFileSync(join(mockDir, 'products.json'), JSON.stringify(products))
if (!existsSync(join(mockDir, 'orders.json'))) {
    writeFileSync(join(mockDir, 'orders.json'), '[]\n')
}

const handler = checkoutApi(mockDir, '/tmp/handmake-orders')

export default async function vercelCheckout(req: IncomingMessage, res: ServerResponse) {
    const host = req.headers.host
    if (host && !process.env.VITE_API_BASE_URL) {
        process.env.VITE_API_BASE_URL = 'https://' + host
    }
    await handler(req, res, () => {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' })
        res.end(JSON.stringify({ message: 'Không tìm thấy đường dẫn thanh toán.' }))
    })
}
