import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { type Director } from '../engine/dialogue'
import { play, RuleError, view } from '../engine/game'
import { Conflict, GameStore } from './store'
import { runExperiment } from '../engine/experiment'
import { uuid, createInput, turnInput } from './validation'
import { ZodError } from 'zod'

interface Config {
  publicDir: string
  store: GameStore
  director?: Director
  model: string
  requestCap?: number
}
class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}
async function payload(req: IncomingMessage) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json')
    throw new HttpError(415, '请发送 JSON。')
  const bufs: Buffer[] = []
  let size = 0
  for await (const data of req) {
    size += data.length
    if (size > 8192) throw new HttpError(413, '请求内容过长。')
    bufs.push(data)
  }
  return JSON.parse(Buffer.concat(bufs).toString())
}

const assets: Record<string, string> = {
  '/': 'text/html; charset=utf-8',
  '/app.js': 'text/javascript; charset=utf-8',
  '/app.css': 'text/css; charset=utf-8',
  '/art/cast.webp': 'image/webp',
  '/art/town.webp': 'image/webp',
  '/art/clues.webp': 'image/webp',
  '/favicon.svg': 'image/svg+xml',
  '/art/mobile.webp': 'image/webp',
  '/art/serif.woff2': 'font/woff2',
  '/NOTICE.txt': 'text/plain; charset=utf-8',
}

export function api({ publicDir, store, director, model, requestCap = 20 }: Config) {
  const inflight = new Set<string>()
  const requests: number[] = []
  const run = async (req: IncomingMessage, res: ServerResponse) => {
    const { method, headers } = req
    const host = headers.host ?? ''
    if (
      !['127.0.0.1:' + req.socket.localPort, 'localhost:' + req.socket.localPort].includes(host) ||
      (headers.origin && headers.origin !== 'http://' + host) ||
      headers['sec-fetch-site'] === 'cross-site'
    )
      throw new HttpError(403, '请通过本机地址打开小镇。')
    const path = (req.url ?? '').split('?')[0]
    function ok(data: unknown, status = 200) {
      res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      })
      res.end(JSON.stringify({ code: 0, message: 'ok', data }))
    }
    if ((method === 'GET' || method === 'HEAD') && Object.hasOwn(assets, path)) {
      const file = await readFile(join(publicDir, path === '/' ? 'index.html' : path.slice(1)))
      res.writeHead(200, {
        'Content-Type': assets[path],
        'Cache-Control': path.startsWith('/art/') ? 'private, max-age=600' : 'no-cache',
        'Content-Security-Policy':
          "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
      })
      return res.end(method === 'HEAD' ? undefined : file)
    }
    if (method === 'GET' && path === '/api/v1/status')
      return ok({ model, available: Boolean(director), persistence: 'sqlite' })
    if (method === 'GET' && path === '/api/v1/experiments') {
      const q = new URL(req.url!, 'http://localhost').searchParams
      const actor = q.get('actor'),
        trust = q.get('trust'),
        follow = q.get('follow')
      if (
        (actor !== 'fang' && actor !== 'ye') ||
        (trust !== '0' && trust !== '1') ||
        (follow !== '0' && follow !== '1') ||
        q.size !== 3
      )
        throw new HttpError(400, '请指定有效的实验条件。')
      return ok(await runExperiment(actor, trust === '1', follow === '1'))
    }
    if (method === 'POST' && path === '/api/v1/games') {
      const { id } = createInput.parse(await payload(req))
      return ok(view(store.create(id)), 201)
    }
    const parts = path.match(/^\/api\/v1\/games\/([^/]+)(\/turns)?$/)
    if (!parts) throw new HttpError(404, '没有找到页面。')
    const id = uuid.parse(parts[1])
    if (!parts[2] && method === 'DELETE') {
      if (inflight.has(id)) throw new Conflict()
      store.erase(id)
      return ok(null)
    }
    if (!parts[2] && method === 'GET') {
      const state = store.load(id)
      if (!state) throw new HttpError(404, '没有找到存档。')
      return ok(view(state))
    }
    if (!parts[2] || method !== 'POST') throw new HttpError(405, '请求方法不适用。')
    const key = uuid.parse(headers['idempotency-key'])
    const input = turnInput.parse(await payload(req))
    const body = JSON.stringify(input)
    const g = store.load(id)
    if (!g) throw new HttpError(404, '没有找到存档。')
    const replay = store.replay(id, key, body)
    if (replay) return ok(replay)
    if (inflight.has(id) || g.revision !== input.revision) throw new Conflict()
    if (
      (input.action.type === 'ask' || input.action.type === 'call') &&
      input.action.mode === 'deepseek' &&
      director
    ) {
      const count = input.action.type === 'call' ? 2 : 1
      while (requests.length && requests[0] < Date.now() - 60000) requests.shift()
      if (requests.length + count > requestCap)
        throw new HttpError(429, '这一分钟问得太快了。稍等片刻或切换本地模式。')
      for (let i = 0; i < count; i++) requests.push(Date.now())
    }
    inflight.add(id)
    try {
      const { game, result } = await play(g, input.action, director)
      store.save(game, key, body, result)
      return ok(result, 201)
    } finally {
      inflight.delete(id)
    }
  }
  return createServer({ requestTimeout: 25000 }, (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    run(req, res).catch((err) => {
      if (res.headersSent) {
        res.end()
        return
      }
      const [status, message] =
        err instanceof HttpError
          ? [err.status, err.message]
          : err instanceof Conflict
            ? [409, '另一条操作正在执行或存档已更新，请重试。']
            : err instanceof RuleError
              ? [422, err.message]
              : err instanceof ZodError || err instanceof SyntaxError
                ? [400, '请求参数不正确。']
                : [500, '小镇暂时失去联系，请稍后重试。']
      res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      })
      res.end(JSON.stringify({ code: status * 100 + 1, message, data: null }))
    })
  })
}
