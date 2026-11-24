import { resolve } from 'node:path'
import { commentApi } from './mock/commentApi.ts'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  server: { watch: { ignored: ['**/mock/comments.local', '**/mock/comments.local.tmp'] } },
  plugins: [
    react(),
    {
      name: 'comments-api',
      configurePreviewServer(server) {
        server.middlewares.use(commentApi(resolve(server.config.root, 'mock')))
      },
      configureServer(server) {
        server.middlewares.use(commentApi(resolve(server.config.root, 'mock')))
      },
    },
  ],
})
