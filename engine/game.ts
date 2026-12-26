import {
  actors,
  cast,
  places,
  type Actor,
  type Action,
  type View,
  type GameResult,
  type Clue,
  type Exchange,
} from './world'
import { makeResidents, advance, observe, record, type World } from './residents'
import { interview, type Director } from './dialogue'
import { call } from './telephone'
import { collect, judge, nextHint } from './case'

export interface Game extends World, Omit<View, 'agents' | 'hint'> {}
export class RuleError extends Error {}

export function newGame(id: string): Game {
  const g: Game = {
    id,
    tick: 0,
    revision: 0,
    agents: makeResidents(),
    serial: 0,
    shares: 0,
    events: [],
    clues: [],
    audit: [],
    calls: [],
    attempts: 0,
    counters: { ai: 0, offline: 0, fallback: 0, tokens: 0, shares: 0 },
  }
  record(g, 'opening', '来电后，馆长发现展柜空了。调查从这里开始。', ['lin'], 'museum')
  return g
}

export function view(g: Game): View {
  const { id, tick, revision, events, clues, audit, attempts, verdict, counters } = g
  const owned = clues.map((c) => c.id)
  const agents = Object.fromEntries(actors.map((a) => [a, observe(g.agents[a], owned)])) as View['agents']
  return {
    id,
    tick,
    revision,
    events,
    clues,
    audit,
    calls: g.calls ?? [],
    attempts,
    verdict,
    counters,
    agents,
    hint: verdict?.solved ? '夜莺已寻回。你可以继续调查其余线索，或重新开局。' : nextHint(owned),
  }
}

export async function play(
  original: Game,
  a: Action,
  director?: Director,
): Promise<{ game: Game; result: GameResult }> {
  const g = structuredClone(original)
  let event, newClue: Clue | undefined, answer: Exchange | undefined
  const owns = (id: string) => g.clues.some((c) => c.id === id)
  const storeClue = (id: Clue['id']) => {
    if (owns(id)) throw new RuleError('这条线索已收入手账。')
    newClue = collect(id, g.tick)
    g.clues.push(newClue)
  }
  if (a.type === 'search') {
    storeClue(a.place)
    event = record(g, 'search', '在' + places[a.place].name + '发现「' + newClue!.title + '」。', [], a.place)
    advance(g, 1)
  } else if (a.type === 'wait') {
    advance(g, a.steps)
    event = record(g, 'wait', '时钟向前走了 ' + a.steps * 5 + ' 分钟。')
  } else if (a.type === 'call') {
    const conversation = await call(g, a, director)
    g.calls = [...(g.calls ?? []).slice(-14), conversation]
    for (const l of conversation.lines) {
      g.counters[l.mode === 'deepseek' ? 'ai' : l.mode === 'local' ? 'offline' : 'fallback']++
      g.counters.tokens += l.tokens
    }
    event = g.events.at(-1)
    advance(g, 1)
  } else if (a.type === 'ask') {
    if (a.show && !owns(a.show)) throw new RuleError('只能出示已收录的线索。')
    if (!a.text.trim() || a.text.length > 280) throw new RuleError('请输入 1 至 280 字的问话。')
    const who: Actor = a.actor
    const { turn, trace } = await interview(g.agents[who], { ...a, text: a.text.trim() }, g.tick, director)
    g.audit.push(trace)
    if (g.audit.length > 60) g.audit.shift()
    g.counters[turn.mode === 'deepseek' ? 'ai' : turn.mode === 'local' ? 'offline' : 'fallback']++
    g.counters.tokens += (trace.inputTokens ?? 0) + (trace.outputTokens ?? 0)
    answer = turn
    if (answer.earned) storeClue(answer.earned)
    event = record(
      g,
      answer.earned ? 'reveal' : 'talk',
      answer.earned
        ? cast[who].name + '交出证词「' + newClue!.title + '」。'
        : '与' + cast[who].name + '交谈。',
      [who],
      g.agents[who].location,
    )
    advance(g, 1)
  } else {
    if (g.verdict?.solved && (g.verdict.perfect || g.clues.length < 10)) throw new RuleError('本案已有结论。')
    if (a.proof.length !== 3 || new Set(a.proof).size !== 3 || !a.proof.every(owns))
      throw new RuleError('请选择三件已收录的不同证据。')
    const verdict = judge(a, g.clues)
    if (g.verdict?.solved && !verdict.solved) throw new RuleError('已结案，原有结论不变。')
    g.verdict = verdict
    g.attempts++
    event = record(
      g,
      'report',
      g.verdict.solved ? '机械夜莺重回展厅，案件告破。' : '推理尚未成立，调查继续。',
    )
  }
  if (g.verdict?.solved && !g.verdict.perfect && g.clues.length === 10) {
    g.verdict = judge(
      {
        type: 'accuse',
        suspect: 'shen',
        location: 'pier',
        motive: 'signature',
        proof: ['lin', 'pier', 'shen'],
      },
      g.clues,
    )
    record(g, 'report', '全部证据归档，解锁完整尾声。')
  }
  g.counters.shares = g.shares
  g.revision++
  return { game: g, result: { view: view(g), event, newClue, answer } }
}
