import { resolve } from 'node:path'
import { commentApi } from './mock/commentApi.ts'
import { checkoutApi } from './mock/checkoutApi.ts'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/data/**', '**/mock/orders.json', '**/mock/orders-*.tmp', '**/mock/orders.json.lock/**'] }, watch: { ignored: ['**/data/**', '**/mock/orders.json', '**/mock/orders-*.tmp', '**/mock/orders.json.lock/**', '**/mock/comments.local', '**/mock/comments.local.tmp'] } },
  plugins: [
    react(),
    {
      name: 'handmake-local-api',
      enforce: 'pre',
      configurePreviewServer(server) {
        server.middlewares.use(checkoutApi(resolve(server.config.root, 'mock')))
        server.middlewares.use(commentApi(resolve(server.config.root, 'mock')))
      },
      configureServer(server) {
        server.middlewares.use(checkoutApi(resolve(server.config.root, 'mock')))
        server.middlewares.use(commentApi(resolve(server.config.root, 'mock')))
      },
    },
  ],
})
