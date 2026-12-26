import type { Action, GameResult, SessionInfo, View } from '../engine/world'
import type { Game } from '../engine/game'

declare const PORTABLE: boolean
const saveKey = PORTABLE ? 'echotown.local.1' : 'echotown.id.1'
export const get = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
export const save = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}
export const forget = (key: string) => {
  try {
    localStorage.removeItem(key)
  } catch {
    /* no persistent storage */
  }
}
export const portable = PORTABLE
export let storageAvailable = true
let inMemory: Game | undefined

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message)
  }
}
async function request<T>(url: string, body?: unknown, key?: string, remove = false): Promise<T> {
  const response = await fetch('/api/v1/' + url, {
    method: remove ? 'DELETE' : body ? 'POST' : 'GET',
    signal: AbortSignal.timeout(39500),
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(key ? { 'Idempotency-Key': key } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const out = await response.json()
  if (!response.ok) throw new ApiError(out.message, response.status)
  return out.data
}
export async function boot(reset = false): Promise<{ view: View; info: SessionInfo }> {
  const previous = get(saveKey)
  if (PORTABLE) {
    const game = await import('../engine/game')
    if (!reset && previous) {
      try {
        const state = JSON.parse(previous)
        if (state.id && typeof state.tick === 'number' && state.agents && state.counters) {
          const result = game.view(state)
          inMemory = state
          return { view: result, info: { available: false, model: '', persistence: 'browser' } }
        }
      } catch {
        /* incompatible local save */
      }
    }
    inMemory = game.newGame(crypto.randomUUID())
    storageAvailable = save(saveKey, JSON.stringify(inMemory))
    return { view: game.view(inMemory), info: { available: false, model: '', persistence: 'browser' } }
  }
  const info = await request<SessionInfo>('status')
  if (previous && !reset) {
    try {
      return { view: await request<View>('games/' + previous), info }
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 404)) throw e
    }
  }
  const id = crypto.randomUUID()
  const view = await request<View>('games', { id })
  if (reset && previous) await request('games/' + previous, undefined, undefined, true)
  storageAvailable = save(saveKey, id)
  return { view, info }
}
export async function turn(s: View, action: Action): Promise<GameResult> {
  if (PORTABLE) {
    const { play } = await import('../engine/game')
    if (!inMemory) throw new Error('未读取存档')
    const other = get(saveKey)
    if (other && storageAvailable) {
      const alt = JSON.parse(other)
      if (alt.id !== s.id || alt.revision !== s.revision) throw new ApiError('存档已在其他窗口更新。', 409)
    }
    const { game, result } = await play(inMemory, action)
    inMemory = game
    storageAvailable = save(saveKey, JSON.stringify(game))
    return result
  }
  const key = crypto.randomUUID()
  const post = () => request<GameResult>('games/' + s.id + '/turns', { action, revision: s.revision }, key)
  try {
    return await post()
  } catch (err) {
    if (err instanceof TypeError || (err instanceof Error && err.name === 'TimeoutError')) return post()
    throw err
  }
}

export async function experiment(actor: 'fang' | 'ye', trust: boolean, follow: boolean) {
  if (PORTABLE) return (await import('../engine/experiment')).runExperiment(actor, trust, follow)
  return request<import('../engine/experiment').Experiment>(
    'experiments?actor=' + actor + '&trust=' + Number(trust) + '&follow=' + Number(follow),
  )
}
