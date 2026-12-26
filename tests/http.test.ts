import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { type AddressInfo } from 'node:net'
import { join } from 'node:path'
import { mkdtemp, unlink, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { api } from '../server/http'
import { GameStore, Conflict } from '../server/store'
import { play } from '../engine/game'
import { type Director } from '../engine/dialogue'

async function open(t: TestContext, director?: Director, requestCap?: number) {
  const store = new GameStore(':memory:')
  const server = api({ store, director, requestCap, model: 'test', publicDir: 'public' })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    const done = once(server, 'close')
    server.close()
    server.closeAllConnections()
    await done
    store.close()
  })
  const base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port
  const request = async (
    url: string,
    method = 'GET',
    body?: unknown,
    options: Record<string, string> = {},
  ) => {
    const res = await fetch(base + '/api/v1/' + url, {
      method,
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
      headers: { 'content-type': 'application/json', ...options },
    })
    assert.equal(res.headers.get('cache-control'), 'no-store')
    const json = await res.json()
    assert.deepEqual(Object.keys(json), ['code', 'message', 'data'])
    if (!res.ok) {
      assert.equal(json.data, null)
      assert.equal(json.code, res.status * 100 + 1)
      assert.doesNotMatch(json.message, /SELECT|Error|stack|node_modules|\.ts:/i)
    } else assert.equal(json.code, 0)
    return { status: res.status, ...json }
  }
  const id = randomUUID(),
    path = 'games/' + id
  const send = (action: unknown, revision = 0, key: string = randomUUID()) =>
    request(path + '/turns', 'POST', { action, revision }, { 'idempotency-key': key })
  return { base, request, id, path, send, store, create: () => request('games', 'POST', { id }) }
}
const move = { type: 'search', place: 'museum' }
const chat = { type: 'ask', actor: 'lin', mode: 'deepseek', text: '看到了什么？' }
const ok: Director = async (c) => ({
  id: c.preferred,
  model: 'test',
  voice: '我想想啊。',
  inputTokens: 1,
  outputTokens: 1,
  cacheHits: 0,
})

test('Create is idempotent; last retry replays its exact result; revisions and deletes are checked', async (t) => {
  const { request, create, path, send } = await open(t)
  assert.equal((await request(path)).status, 404)
  assert.equal((await create()).status, 201)
  const key = randomUUID()
  const result = await send(move, 0, key)
  assert.equal(result.status, 201)
  assert.equal(result.data.newClue.id, 'museum')
  assert.equal((await create()).data.revision, 1)
  const replay = await send(move, 0, key)
  assert.equal(replay.status, 200)
  assert.deepEqual(replay.data, result.data)
  assert.equal((await send({ type: 'wait', steps: 1 }, 1, key)).status, 409)
  assert.equal((await send(move)).status, 409)
  assert.equal((await send(move, 1)).status, 422)
  assert.equal((await request(path)).data.revision, 1)
  assert.equal((await request(path, 'DELETE')).status, 200)
  assert.equal((await request(path, 'DELETE')).status, 200)
  assert.equal((await request(path)).status, 404)
})
test('Strict payloads, request limits and unowned evidence yield stable client errors', async (t) => {
  const { request, create, path, send } = await open(t)
  await create()
  assert.equal((await request('games', 'POST', { id: 'x' })).status, 400)
  assert.equal((await request('games', 'POST', 'not-json')).status, 400)
  assert.equal((await request('games', 'POST', '{}', { 'content-type': 'text/plain' })).status, 415)
  assert.equal((await request('games', 'POST', 'x'.repeat(8300))).status, 413)
  assert.equal((await request(path + '/turns', 'POST', { action: move, revision: 0 })).status, 400)
  for (const a of [
    { type: 'wait', steps: 800 },
    { type: 'search', place: 'elsewhere' },
    { ...chat, history: [] },
    { ...chat, text: ' ' },
    { ...chat, text: 'x'.repeat(281) },
    { ...chat, actor: 'another' },
  ]) {
    assert.equal((await send(a)).status, 400)
  }
  assert.equal((await send({ ...chat, show: 'cafe' })).status, 422)
  assert.equal((await request(path, 'PATCH', {})).status, 405)
  assert.equal((await request(path)).data.revision, 0)
})
test('Only the local origin and the explicit asset list are served', async (t) => {
  const { base, request } = await open(t)
  const res = await request('status')
  assert.deepEqual(res.data, { available: false, model: 'test', persistence: 'sqlite' })
  assert.equal((await request('status', 'GET', undefined, { origin: 'https://example.org' })).status, 403)
  assert.equal((await request('status', 'GET', undefined, { 'sec-fetch-site': 'cross-site' })).status, 403)
  assert.equal((await fetch(base + '/.env')).status, 404)
  assert.equal((await fetch(base + '/engine/case.ts')).status, 404)
  const image = await fetch(base + '/favicon.svg')
  assert.equal(image.headers.get('content-type'), 'image/svg+xml')
  assert.ok(image.headers.get('content-security-policy')?.includes("frame-ancestors 'none'"))
})
test('Two simultaneous clients cannot spend twice, erase inflight work or write stale data', async (t) => {
  let start!: () => void,
    release!: () => void,
    n = 0
  const started = new Promise<void>((r) => {
      start = r
    }),
    gate = new Promise<void>((r) => {
      release = r
    })
  const { request, create, path, send } = await open(t, async (c) => {
    n++
    start()
    await gate
    return ok(c)
  })
  await create()
  const key = randomUUID(),
    first = send(chat, 0, key)
  await started
  try {
    assert.equal((await send(chat, 0, key)).status, 409)
    assert.equal((await send(chat, 0)).status, 409)
    assert.equal((await request(path, 'DELETE')).status, 409)
    assert.equal((await request(path)).data.revision, 0)
  } finally {
    release()
  }
  assert.equal((await first).status, 201)
  assert.equal((await send(chat, 0, key)).status, 200)
  assert.equal(n, 1)
})
test('A two-person phone conversation charges the request budget twice; waiting and local interviews remain available', async (t) => {
  const { create, send } = await open(t, ok, 2)
  await create()
  assert.equal((await send({ type: 'call', actor: 'lin', mode: 'deepseek' })).status, 201)
  assert.equal((await send(chat, 1)).status, 429)
  assert.equal((await send({ ...chat, mode: 'local' }, 1)).status, 201)
  assert.equal((await send({ type: 'wait', steps: 3 }, 2)).status, 201)
})
test('SQLite survives a restart; two independent connections cannot overwrite each other', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'echotown-test-')),
    path = join(dir, 'session.sqlite')
  const id = randomUUID(),
    key = randomUUID(),
    one = new GameStore(path),
    two = new GameStore(path)
  try {
    const g = one.create(id)
    const turn = await play(g, { type: 'search', place: 'pier' })
    one.save(turn.game, key, 'input', turn.result)
    assert.throws(() => two.save(turn.game, 'new-key', 'input', turn.result), Conflict)
  } finally {
    one.close()
    two.close()
  }
  const read = new GameStore(path)
  try {
    assert.equal(read.load(id)!.clues[0].id, 'pier')
    assert.equal(read.replay(id, key, 'input')!.view.revision, 1)
  } finally {
    read.close()
    await unlink(path)
    await rmdir(dir)
  }
})

test('Experiment GET validates the controlled settings, does not use the director, mutate saves or reveal testimony', async (t) => {
  let called = false
  const { create, path, request } = await open(t, async (c) => {
    called = true
    return ok(c)
  })
  await create()
  assert.equal((await request('experiments?actor=other&trust=1&follow=1')).status, 400)
  assert.equal((await request('experiments?actor=ye&trust=1&follow=1&foo=1')).status, 400)
  const { data } = await request('experiments?actor=fang&trust=1&follow=1')
  assert.equal(data.shared.unlocked, true)
  assert.equal(data.silent.unlocked, false)
  assert.doesNotMatch(JSON.stringify(data), /沈砚|20:33/)
  assert.equal((await request(path)).data.revision, 0)
  assert.equal(called, false)
})
