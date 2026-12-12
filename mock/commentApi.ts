import { randomUUID } from 'node:crypto'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'

interface Comment {
  id: string
  postId: string
  ten: string
  noiDung: string
  ngay: string
  traLoi: Comment[]
  parentId?: string
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(body))
}

export function commentApi(directory: string) {
  const database = join(directory, 'comments.local')
  function readComments(): Comment[] {
    try {
      return JSON.parse(readFileSync(database, 'utf8'))
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
      return JSON.parse(readFileSync(join(directory, 'comments.json'), 'utf8'))
    }
  }

  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const path = req.url?.split('?')[0]
    if (path !== '/api/comments' && path !== '/api/posts') return next()
    try {
      if (path === '/api/posts') {
        if (req.method !== 'GET') return send(res, 405, { message: 'Phương thức không hợp lệ.' })
        return send(res, 200, JSON.parse(readFileSync(join(directory, 'posts.json'), 'utf8')))
      }
      if (req.method === 'GET') return send(res, 200, readComments())
      if (req.method !== 'POST') return send(res, 405, { message: 'Phương thức không hợp lệ.' })
      if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
        return send(res, 415, { message: 'Yêu cầu phải có định dạng JSON.' })
      }
      const chunks: Buffer[] = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > 65536) return send(res, 413, { message: 'Bình luận quá dài.' })
        chunks.push(chunk)
      }
      let data
      try {
        data = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      } catch {
        return send(res, 400, { message: 'Dữ liệu gửi lên không hợp lệ.' })
      }
      if (typeof data?.postId !== 'string' || !data.postId.trim() ||
          typeof data.noiDung !== 'string' || !data.noiDung.trim()) {
        return send(res, 400, { message: 'Thiếu mã bài viết hoặc nội dung.' })
      }
      const comments = readComments()
      if (data.parentId !== undefined && !comments.some(c =>
          !c.parentId && String(c.id) === data.parentId && String(c.postId) === data.postId)) {
        return send(res, 404, { message: 'Không tìm thấy bình luận cần trả lời.' })
      }
      const row: Comment = {
        id: randomUUID(),
        postId: data.postId,
        ten: typeof data.ten === 'string' && data.ten.trim() || 'Khách',
        noiDung: data.noiDung.trim(),
        ngay: new Date().toISOString(),
        traLoi: []
      }
      if (data.parentId) row.parentId = data.parentId
      comments.push(row)
      writeFileSync(database + '.tmp', JSON.stringify(comments, null, 2))
      renameSync(database + '.tmp', database)
      return send(res, 201, row)
    } catch {
      return send(res, 500, { message: 'Không đọc hoặc lưu được dữ liệu bình luận.' })
    }
  }
}
