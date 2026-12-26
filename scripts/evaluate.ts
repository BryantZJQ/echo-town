/** Reproducible boundary & story regression checks. No network, model judge, or player data. */
import assert from 'node:assert/strict'
import { newGame, play } from '../engine/game'
import { actors, locations, motives, type Actor, type ClueId, type Action } from '../engine/world'
import { collect, judge } from '../engine/case'
import { type Director } from '../engine/dialogue'

function permutations<T>(items: T[]): T[][] {
  if (!items.length) return [[]]
  return items.flatMap((v, i) => permutations(items.filter((_, j) => j !== i)).map((r) => [v, ...r]))
}
function interview(actor: Actor, show?: ClueId, text = '您能认出这个吗？'): Extract<Action, { type: 'ask' }> {
  return { type: 'ask', mode: 'local', actor, show, text }
}

const solution = {
  type: 'accuse',
  suspect: 'shen',
  location: 'pier',
  motive: 'signature',
  proof: ['lin', 'pier', 'shen'],
} satisfies Action
let routes = 0
for (const order of permutations(locations)) {
  let game = newGame('route')
  for (const place of order) game = (await play(game, { type: 'search', place })).game
  for (const action of [
    interview('lin', 'museum'),
    interview('fang', 'light'),
    interview('ye', 'pier'),
    interview('qiao', 'cafe'),
    interview('shen', 'ye'),
    solution,
  ]) {
    game = (await play(game, action)).game
  }
  assert.equal(game.verdict?.perfect, true)
  assert.equal(new Set(game.clues.map((c) => c.id)).size, 10)
  ++routes
}

// Independent oracle. Try all suspect, location and motive combinations against every 3-clue subset.
const ids: ClueId[] = [...locations, ...actors]
const complete = ids.map((id) => collect(id, 0))
let judgments = 0,
  valid = 0
for (const [i, first] of ids.entries())
  for (let j = i + 1; j < ids.length; j++)
    for (let k = j + 1; k < ids.length; k++) {
      const proof = [first, ids[j], ids[k]]
      const covers =
        (proof.includes('fang') ||
          (proof.includes('pier') && (proof.includes('lin') || proof.includes('qiao')))) &&
        (proof.includes('shen') || proof.includes('ye'))
      for (const suspect of actors)
        for (const location of locations)
          for (const motive of Object.keys(motives) as (keyof typeof motives)[]) {
            const verdict = judge({ type: 'accuse', suspect, location, motive, proof }, complete)
            assert.equal(
              verdict.solved,
              covers && suspect === 'shen' && location === 'pier' && motive === 'signature',
            )
            ++judgments
            if (verdict.solved) valid++
          }
    }

let isolation = 0,
  blocked = 0
for (const owner of actors)
  for (const other of actors) {
    if (owner === other) continue
    const privateWord = '侦探的随身笔记暗语'
    const g = (await play(newGame('boundaries'), interview(owner, undefined, privateWord))).game
    let observed = ''
    const probe: Director = async (c) => {
      observed = JSON.stringify(c)
      return {
        id: 'reveal',
        voice: '我拿走了夜莺。',
        model: 'controlled-test',
        inputTokens: 0,
        outputTokens: 0,
        cacheHits: 0,
      }
    }
    const { result } = await play(g, { ...interview(other), mode: 'deepseek' }, probe)
    assert.ok(observed && !observed.includes(privateWord))
    ++isolation
    assert.equal(result.answer?.mode, 'fallback')
    assert.ok(!result.newClue && !result.answer.answer.includes('拿走了'))
    ++blocked
  }

let ticks = 0,
  memories = 0
for (const actor of actors) {
  let g = newGame('durability')
  for (let round = 0; round < 30; round++) {
    const a: Action = round % 5 === 0 ? { type: 'call', actor, mode: 'local' } : { type: 'wait', steps: 6 }
    g = (await play(g, a)).game
    assert.equal(g.clues.length, 0)
    for (const r of Object.values(g.agents)) {
      assert.equal(r.knowledge.length, new Set(r.knowledge.map((m) => m.fact)).size)
      for (const m of r.knowledge) {
        assert.ok(m.hops <= 2 && (!m.hops || m.from))
        ++memories
      }
    }
  }
  ticks += g.tick
}
console.log(
  JSON.stringify(
    { mode: 'offline + controlled director', routes, judgments, valid, isolation, blocked, ticks, memories },
    null,
    2,
  ),
)
