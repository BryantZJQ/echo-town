import { newGame, play } from './game'
import { advance } from './residents'
import { call } from './telephone'
import { findings } from './case'

const scenarios = {
  fang: { sender: 'ye', fact: 'pier', follow: '备用灯亮起时，你看到了什么？' },
  ye: { sender: 'qiao', fact: 'cafe', follow: '最后发出的信里写了什么？' },
} as const
export type Receiver = keyof typeof scenarios

/** Control one decision in an otherwise identical pair of fresh worlds. Never read the player's save,
 *  contact a remote model or return actual protected testimony from the experiment. */
export async function runExperiment(receiver: Receiver, trust: boolean, follow: boolean) {
  const { sender, fact, follow: question } = scenarios[receiver]
  const text = follow ? question : '平时喜欢做什么？'
  const initial = (
    await play(
      newGame('lab'),
      trust ? { type: 'ask', actor: receiver, mode: 'local', text: '您好。' } : { type: 'wait', steps: 1 },
    )
  ).game
  const branch = async (send: boolean) => {
    const world = structuredClone(initial)
    const conversation = await call(world, { type: 'call', actor: sender, mode: 'local' }, undefined, (c) =>
      c.channel === 'dial' ? receiver + '_' + (send ? fact : 'listen') : sender + '_listen',
    )
    advance(world, 1)
    const person = world.agents[receiver]
    const { result } = await play(world, { type: 'ask', actor: receiver, mode: 'local', text })
    const audit = result.view.audit.at(-1)!
    return {
      trust: person.trust,
      received: conversation.lines[0].shared,
      recalled: audit.recalled.includes(findings[fact].title),
      decision: audit.selected,
      gate: audit.gate,
      unlocked: result.newClue?.id === receiver,
    }
  }
  return {
    sender,
    receiver,
    text,
    fact: findings[fact].title,
    silent: await branch(false),
    shared: await branch(true),
  }
}
export type Experiment = Awaited<ReturnType<typeof runExperiment>>
