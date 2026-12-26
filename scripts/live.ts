import { existsSync } from 'node:fs'
import { deepseek } from '../server/deepseek'
import { newGame, play } from '../engine/game'
if (existsSync('.env')) process.loadEnvFile()
const key = process.env.DEEPSEEK_API_KEY?.trim()
if (!key) throw Error('Set DEEPSEEK_API_KEY for this optional live test.')
const model = process.env.DEEPSEEK_MODEL || 'deepseek-flash'
const director = deepseek(key, model)
const start = newGame('live-smoke')
const one = await play(
  start,
  { type: 'ask', actor: 'lin', mode: 'deepseek', text: '守在这里这么久，您平时怎么放松？' },
  director,
)
const two = await play(
  one.game,
  { type: 'ask', actor: 'lin', mode: 'deepseek', text: '馆长，你不用紧张，熄灯时你在什么地方？' },
  director,
)
const last = await play(two.game, { type: 'call', actor: 'ye', mode: 'deepseek' }, director)
const { calls, counters, audit } = last.result.view
for (const [i, t] of audit.entries()) {
  console.log(t.model ?? t.mode, t.selected, t.ms + 'ms', last.game.agents.lin.log[i].answer, t.reason || '')
}
for (const l of calls[0].lines)
  console.log(l.model ?? l.mode, l.actor, '→', l.listener, l.ms + 'ms', l.content, l.fallback || '')
console.log(counters)
if (counters.ai !== 4 || counters.fallback || last.game.clues.length) process.exitCode = 1
