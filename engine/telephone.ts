import {
  actors,
  cast,
  places,
  stamp,
  type PhoneLine,
  type PhoneCall,
  type Actor,
  type Action,
  type ClueId,
} from './world'
import { findings } from './case'
import { learn, record, type World, type Memory } from './residents'
import { safeAside, ModelError, type Choice, type Director, type Context } from './dialogue'

/** Hearsay is deliberately less specific than testimony. Leads have provenance and a hop limit. */
const leads: Record<ClueId, string> = {
  museum: '展柜上有蓝色的痕迹。你认得那种漆吗？',
  cafe: '柜台上那张收据，背面似乎压过字。',
  clock: '报时的钟未必需要人守着。你听见那一声了吗？',
  light: '备用灯亮的时候，海边还有人走动。',
  pier: '潮水声中夹着三声很轻的颤音，就在栈桥附近。',
  lin: '维修用的钥匙有人领走了，得去查查登记记录。',
  fang: '雾里有个身影，去过装货的栈桥。',
  qiao: '最后一位客人匆匆离开了，连咖啡也没喝完。',
  ye: '有封加急的信，要求明早送走一样东西。',
  shen: '老图纸上还留着原作者的笔迹。',
}

type Option = { id: string; peer: Actor; line: string; label: string; fact?: Memory; score: number }
type LocalPolicy = (context: Context) => string
async function speak(
  world: World,
  a: Actor,
  mode: 'local' | 'deepseek',
  director?: Director,
  first?: PhoneLine,
  policy?: LocalPolicy,
): Promise<PhoneLine> {
  const start = Date.now(),
    me = world.agents[a],
    p = cast[a]
  const candidates: Option[] = []
  // Residents can see who is standing beside them, but never the other notebooks.
  const others = actors.filter((b) => b !== a)
  const remote = others.filter((b) => world.agents[b].location !== me.location)
  const peers = first ? [first.actor] : remote.length ? remote : others
  for (const b of peers) {
    const trust = me.links[b] ?? 0,
      closeness =
        (trust > 1 ? '熟悉' : trust === 1 ? '相识' : '不熟') + (b === me.lastPartner ? '，刚联系过' : '')
    const score = trust - (b === me.lastPartner ? 5 : 0)
    const facts = me.knowledge.filter(
      (m) =>
        m.hops < 2 &&
        m.from !== b &&
        (!actors.includes(m.fact as Actor) || (m.origin === 'told' && trust >= 2)),
    )
    for (const m of facts.sort((x, y) => y.tick - x.tick).slice(0, 3)) {
      const line = (m.from ? '有人跟我提起，' : '') + leads[m.fact]
      candidates.push({
        id: b + '_' + m.fact,
        peer: b,
        line,
        label: cast[b].name + '（' + closeness + '）· ' + findings[m.fact].title,
        fact: m,
        score: score + Number(m.origin === 'told') * 2 + Math.min(m.tick, 0.5),
      })
    }
    candidates.push({
      id: b + '_listen',
      peer: b,
      label: cast[b].name + '（' + closeness + '）· 暂时保留',
      line: first ? '我先记下了。等我核对清楚，再给你回话。' : '今晚的事，你那边有没有什么消息？',
      score: score + (me.mood === '警觉' && trust < 2 ? 2 : -3),
    })
  }
  candidates.sort((x, y) => y.score - x.score)
  const fallback = candidates[0]
  const context: Context = {
    channel: first ? 'pickUp' : 'dial',
    actor: p.name,
    style: p.style,
    place: places[me.location].name,
    time: stamp(world.tick),
    mood: me.mood,
    aim: me.aim,
    question: first
      ? cast[first.actor].name + '来电说「' + first.content + '」'
      : '现在拿起电话，你想和谁商量什么？',
    history: [],
    recalled: me.knowledge.map(
      (k) => findings[k.fact].title + ' · ' + (k.from ? cast[k.from].name + '转告' : '已知'),
    ),
    options: candidates.map(({ id, line, label }) => ({ id, line, label })),
    preferred: fallback.id,
  }
  let selected = fallback,
    choice: Choice | undefined,
    reason: string | undefined,
    voice = ''
  if (mode === 'local' && policy) {
    const id = policy(context)
    const decision = candidates.find((o) => o.id === id)
    if (!decision) throw new Error('No such choice for the local experiment')
    selected = decision
  }
  if (mode === 'deepseek') {
    try {
      if (!director) throw new ModelError('模型未配置')
      choice = await director(context)
      const matched = candidates.find((opt) => opt.id === choice?.id)
      if (!matched) throw new ModelError('选项越界')
      selected = matched
      if (
        safeAside(choice.voice) &&
        !/有人|记下|给你回|想问问|灯|货|滚筒|信|机芯|钟|唱|海边|潮水|熄|[看听][见到]|不对|声音|栈桥|图纸|昨晚|收据|客人/.test(
          choice.voice,
        )
      )
        voice = choice.voice
    } catch (e) {
      reason = e instanceof ModelError ? e.message : '模型暂时不可用'
    }
  }
  const { peer, fact, line } = selected
  if (!first) record(world, 'meet', p.name + '拨通了' + cast[peer].name + '的电话。', [a, peer])
  const shared =
    !!fact &&
    learn(world.agents[peer], {
      origin: 'heard',
      tick: world.tick,
      from: a,
      fact: fact.fact,
      hops: fact.hops + 1,
    })
  if (shared) {
    world.shares++
    record(
      world,
      'share',
      p.name + '在电话里向' + cast[peer].name + '提起「' + findings[fact!.fact].title + '」。',
      [a, peer],
    )
  }
  me.lastPartner = peer
  me.links[peer] = Math.min((me.links[peer] ?? 0) + 1, 5)
  return {
    actor: a,
    listener: peer,
    content: voice + line,
    label: fact ? findings[fact.fact].title : '保留意见',
    shared,
    mode: reason ? 'fallback' : choice ? 'deepseek' : 'local',
    tokens: (choice?.inputTokens ?? 0) + (choice?.outputTokens ?? 0),
    ms: Date.now() - start,
    model: choice?.model,
    fallback: reason,
  }
}

export async function call(
  world: World,
  action: Extract<Action, { type: 'call' }>,
  director?: Director,
  policy?: LocalPolicy,
): Promise<PhoneCall> {
  const first = await speak(world, action.actor, action.mode, director, undefined, policy)
  const reply = await speak(world, first.listener, action.mode, director, first, policy)
  return { tick: world.tick, lines: [first, reply] }
}
