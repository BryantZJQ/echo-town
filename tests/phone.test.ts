import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newGame, play } from '../engine/game'
import { type Context, type Director, ModelError } from '../engine/dialogue'
import { deepseek } from '../server/deepseek'
import { cast } from '../engine/world'
import { findings } from '../engine/case'

const call = { type: 'call', actor: 'ye', mode: 'deepseek' } as const
const pick = (id: string) => ({
  id,
  voice: '喂，听得清我说话吗？',
  model: 'test',
  inputTokens: 8,
  outputTokens: 5,
  cacheHits: 0,
})

test('Two distinct decision contexts, one directed call and two attributable memories', async () => {
  const seen: Context[] = []
  const spy: Director = async (c) => {
    seen.push(c)
    return pick(c.channel === 'dial' ? 'fang_pier' : 'ye_light')
  }
  const { game, result } = await play(newGame('abc'), call, spy)
  assert.deepEqual(
    seen.map((x) => x.actor),
    [cast.ye.name, cast.fang.name],
  )
  assert.deepEqual(
    seen.map((x) => x.channel),
    ['dial', 'pickUp'],
  )
  const lines = game.calls[0].lines
  assert.ok(seen[1].question.includes(lines[0].content))
  assert.ok(lines.every((l) => l.shared && l.mode === 'deepseek'))
  assert.ok(game.agents.fang.knowledge.some((m) => m.fact === 'pier' && m.from === 'ye' && m.hops === 1))
  assert.ok(game.agents.ye.knowledge.some((m) => m.fact === 'light' && m.from === 'fang'))
  assert.equal(result.view.clues.length, 0)
  assert.equal(game.counters.tokens, 26)
  assert.equal(game.counters.ai, 2)
  assert.equal(game.tick, 1)
  assert.equal(game.agents.ye.links.fang, 3)
})
test('A resident chooses whom to phone, without carrying detective chat or secret evidence', async () => {
  const g = (await play(newGame('id'), { type: 'ask', actor: 'ye', mode: 'local', text: '我叫阿喜' })).game
  const seen: Context[] = []
  const { game } = await play(g, call, async (c) => {
    seen.push(c)
    return pick(c.channel === 'dial' ? 'lin_pier' : 'ye_listen')
  })
  assert.doesNotMatch(JSON.stringify(seen), /阿喜|沈素琴|藏在|紫封转让信/)
  assert.equal(game.calls[0].lines[0].listener, 'lin')
  assert.equal(game.calls[0].lines[1].actor, 'lin')
  assert.equal(game.calls[0].lines[1].shared, false)
  assert.ok(!game.agents.lin.detective)
})
test('An invalid contact and an unavailable model fall back independently and cannot leak credentials', async () => {
  const { game } = await play(newGame('id'), call, async (c) => {
    if (c.channel === 'dial') return pick('ye_secret')
    throw new Error('PRIVATE_DATA')
  })
  assert.ok(game.calls[0].lines.every((l) => l.mode === 'fallback'))
  assert.doesNotMatch(JSON.stringify(game), /PRIVATE_DATA/)
  assert.equal(game.counters.fallback, 2)
  assert.equal(game.calls[0].lines[0].listener, game.calls[0].lines[1].actor)
})
test('A call can change which evidence can be corroborated under questioning', async () => {
  const begin = (await play(newGame('control'), { type: 'ask', actor: 'fang', text: '你好', mode: 'local' }))
    .game
  const compare = async (id: string) => {
    const { game } = await play(begin, call, async (c) => pick(c.channel === 'dial' ? id : 'ye_listen'))
    return play(game, { type: 'ask', actor: 'fang', text: '看到了什么？', mode: 'local' })
  }
  const gossip = await compare('fang_pier'),
    quiet = await compare('fang_listen')
  assert.equal(gossip.game.tick, quiet.game.tick)
  assert.equal(gossip.result.newClue?.title, findings.fang.title)
  assert.ok(!quiet.result.newClue)
})
test('The provider uses bounded JSON output and an isolated API credential; errors have public names', async () => {
  let calls = 0
  const transport: typeof fetch = async (url, init) => {
    assert.equal(url, 'https://api.deepseek.com/chat/completions')
    assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer placeholder')
    const body = JSON.parse(String(init?.body))
    assert.equal(body.response_format.type, 'json_object')
    assert.equal(body.thinking.type, 'disabled')
    assert.doesNotMatch(String(init?.body), /placeholder/)
    calls++
    return Response.json({
      choices: [{ message: { content: JSON.stringify({ id: 'life', voice: '很高兴见到您。' }) } }],
      usage: { prompt_tokens: 11, completion_tokens: 7, prompt_cache_hit_tokens: 2 },
    })
  }
  const director = deepseek('placeholder', 'deepseek-flash', transport)
  const { game } = await play(
    newGame('x'),
    { type: 'ask', mode: 'deepseek', actor: 'lin', text: '您是谁？' },
    director,
  )
  assert.equal(calls, 1)
  assert.equal(game.audit[0].cacheHits, 2)
  assert.equal(game.counters.tokens, 18)
  assert.doesNotMatch(JSON.stringify(game), /placeholder/)
  const unit: Context = {
    actor: '甲',
    style: '',
    place: '',
    time: '',
    mood: '',
    aim: '',
    question: '',
    history: [],
    options: [],
    preferred: '',
  }
  for (const [response, pattern] of [
    [new Response('PRIVATE_DATA', { status: 401 }), /验证/],
    [new Response('{}'), /格式/],
    [new Response(null, { status: 429 }), /繁忙/],
  ] as const) {
    await assert.rejects(
      deepseek('x', 'test', async () => response)(unit),
      (err) => err instanceof ModelError && pattern.test(err.message),
    )
  }
})

test('Controlled phone experiments isolate sharing, trust and relevant questioning in two stories', async () => {
  const { runExperiment } = await import('../engine/experiment')
  for (const subject of ['fang', 'ye'] as const)
    for (const trust of [true, false])
      for (const follow of [true, false]) {
        const out = await runExperiment(subject, trust, follow)
        assert.equal(out.shared.unlocked, trust && follow)
        assert.equal(out.silent.unlocked, false)
        assert.equal(out.shared.trust, out.silent.trust)
        assert.equal(out.shared.received, true)
        assert.equal(out.silent.received, false)
        assert.equal(out.shared.recalled, true)
        assert.equal(out.silent.recalled, false)
        assert.doesNotMatch(JSON.stringify(out), /20:33|沈砚|沈素琴|磨掉/)
      }
})

test('A dialer does not phone a resident already standing beside them', async () => {
  const { game } = await play(newGame('room'), { type: 'wait', steps: 3 })
  assert.equal(game.agents.ye.location, game.agents.fang.location)
  const options: string[] = []
  const after = await play(game, call, async (c) => {
    if (c.channel === 'dial') options.push(...c.options.map((o) => o.id))
    return pick(c.preferred)
  })
  assert.ok(options.length && !options.some((id) => id.startsWith('fang_')))
  assert.notEqual(after.game.calls[0].lines[0].listener, 'fang')
})

test('A valid routing decision never licenses an invented incident in the greeting', async () => {
  const { game } = await play(newGame('filter'), call, async (c) => ({
    ...pick(c.preferred),
    voice: '滚筒的声音不对，我看见有人。',
  }))
  for (const line of game.calls[0].lines) {
    assert.equal(line.mode, 'deepseek')
    assert.doesNotMatch(line.content, /滚筒的声音不对/)
  }
})
