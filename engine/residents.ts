import {
  actors,
  cast,
  places,
  type Actor,
  type ActorView,
  type ClueId,
  type Place,
  type WorldEvent,
} from './world'
import { findings } from './case'

export interface Memory {
  tick: number
  fact: ClueId
  from?: Actor
  origin: 'saw' | 'heard' | 'told'
  hops: number
}
export interface Resident extends Omit<ActorView, 'memories'> {
  knowledge: Memory[]
  recent: ClueId[]
  lastPartner?: Actor
  challenged?: boolean
  detective?: { name: string; tick: number }
}
export type Residents = Record<Actor, Resident>
export interface World {
  agents: Residents
  events: WorldEvent[]
  tick: number
  serial: number
  shares: number
}

const routes: Record<Actor, { friend: Actor; patrol: Place; act: string; personal: string; rapport: Actor }> =
  {
    lin: { friend: 'qiao', patrol: 'cafe', act: '核对来宾名单', personal: '查清藏品的下落', rapport: 'fang' },
    qiao: {
      friend: 'lin',
      patrol: 'pier',
      act: '给值夜的人送热饮',
      personal: '确认老客人平安',
      rapport: 'ye',
    },
    shen: {
      friend: 'ye',
      patrol: 'museum',
      act: '检查老钟的走时',
      personal: '打听末班船的消息',
      rapport: 'qiao',
    },
    fang: { friend: 'lin', patrol: 'pier', act: '巡看防波堤', personal: '核实灯光下的人影', rapport: 'ye' },
    ye: {
      friend: 'fang',
      patrol: 'clock',
      act: '沿街投递信件',
      personal: '确认包裹是否妥当',
      rapport: 'shen',
    },
  }
export function makeResidents(): Residents {
  return Object.fromEntries(
    actors.map((a) => {
      const p = cast[a]
      const resident: Resident = {
        location: p.home,
        aim: routes[a].personal,
        trust: 0,
        mood: '平静',
        visits: 0,
        log: [],
        recent: [],
        links: { [routes[a].friend]: 2, [routes[a].rapport]: 1 },
        knowledge: [{ tick: 0, fact: p.home, origin: 'saw', hops: 0 }],
      }
      return [a, resident]
    }),
  ) as Residents
}

export function record(
  s: World,
  kind: WorldEvent['kind'],
  text: string,
  people: Actor[] = [],
  place?: Place,
) {
  const event = { id: ++s.serial, tick: s.tick, kind, text, people, place }
  s.events.push(event)
  if (s.events.length > 150) s.events.splice(0, s.events.length - 150)
  return event
}

export function learn(r: Resident, m: Memory) {
  const previous = r.knowledge.find((x) => x.fact === m.fact)
  if (previous && previous.hops <= m.hops) return false
  if (previous) r.knowledge.splice(r.knowledge.indexOf(previous), 1)
  r.knowledge.push(m)
  return true
}

const groups: Actor[][] = [
  ['qiao', 'ye'],
  ['fang', 'shen'],
  ['lin', 'ye'],
  ['qiao', 'fang'],
  ['lin', 'shen'],
]
/** Decide against the same pre-move snapshot. Stagger departures so sites stay legible. */
export function plan(a: Actor, world: World): { location: Place; aim: string } {
  const r = world.agents[a],
    home = cast[a].home
  const phase = Math.floor(world.tick / 2)
  if (!phase) return { location: home, aim: routes[a].personal }
  if (phase % 2 === 0) return { location: home, aim: '回到' + places[home].short + '，' + routes[a].personal }
  if (!groups[Math.floor(phase / 2) % groups.length].includes(a))
    return { location: home, aim: routes[a].personal }
  const available = actors.filter(
    (b) => a !== b && !groups[Math.floor(phase / 2) % groups.length].includes(b),
  )
  const rank = (b: Actor) => {
    // Estimate novelty from the other resident's trade, never by reading their notebook.
    const unknown = r.knowledge.some((x) => x.fact === cast[b].home) ? 0 : 1
    const friendship = r.links[b] ?? 0
    return (
      (b === r.lastPartner ? -6 : 0) +
      (b === routes[a].friend ? 3 : 0) +
      friendship +
      Math.min(2, unknown) +
      (r.mood === '警觉' && b === routes[a].rapport ? 6 : 0)
    )
  }
  const target = available.sort((b, c) => rank(c) - rank(b))[0]
  if (!target || rank(target) < 1) return { location: routes[a].patrol, aim: routes[a].act }
  return { location: cast[target].home, aim: '找' + cast[target].name + '，' + routes[a].personal }
}

/** One fact per meeting. No forwarding private scripts, questions, or unrevealed testimony. */
function share(world: World, a: Actor, b: Actor, snapshot: Memory[]) {
  const giver = world.agents[a],
    receiver = world.agents[b]
  const rapport = giver.links[b] ?? 0
  const candidate = snapshot
    .filter(
      (m) =>
        m.hops < 2 &&
        !receiver.knowledge.some((k) => k.fact === m.fact) &&
        (!actors.includes(m.fact as Actor) || (rapport >= 2 && m.origin === 'told')),
    )
    .sort((x, y) => Number(y.origin === 'told') - Number(x.origin === 'told') || y.tick - x.tick)[0]
  if (!candidate || (giver.mood === '警觉' && rapport < 2)) return
  learn(receiver, {
    tick: world.tick,
    fact: candidate.fact,
    from: a,
    origin: 'heard',
    hops: candidate.hops + 1,
  })
  world.shares++
  record(
    world,
    'share',
    cast[a].name + '向' + cast[b].name + '提起「' + findings[candidate.fact].title + '」。',
    [a, b],
    giver.location,
  )
}

export function advance(world: World, steps: number) {
  for (let t = 0; t < steps; t++) {
    world.tick++
    if (world.tick % 2 !== 0) continue
    const plans = actors.map((a) => ({ a, ...plan(a, world) }))
    const moved = new Set<Actor>()
    for (const { a, location, aim } of plans) {
      const r = world.agents[a]
      r.aim = aim
      if (r.location === location) continue
      r.location = location
      moved.add(a)
      record(world, 'move', cast[a].name + '去了' + places[location].name + '。', [a], location)
    }
    const before = structuredClone(world.agents)
    for (const [i, a] of actors.entries()) {
      for (const b of actors.slice(i + 1)) {
        const left = world.agents[a],
          right = world.agents[b]
        if (left.location !== right.location || !(moved.has(a) || moved.has(b))) continue
        record(
          world,
          'meet',
          cast[a].name + '与' + cast[b].name + '在' + places[left.location].name + '碰面。',
          [a, b],
          left.location,
        )
        share(world, a, b, before[a].knowledge)
        share(world, b, a, before[b].knowledge)
        for (const [x, y] of [
          [a, b],
          [b, a],
        ] as const) {
          const r = world.agents[x]
          r.links[y] = Math.min(5, (r.links[y] ?? 0) + 1)
          r.lastPartner = y
        }
      }
    }
  }
}

export function observe(r: Resident, owned: ClueId[]): ActorView {
  const { knowledge, recent, lastPartner: _, challenged: _challenged, detective, ...view } = r
  return {
    ...view,
    memories: [
      ...(detective
        ? [{ tick: detective.tick, label: '私聊 · 不转述', text: '侦探的称呼是「' + detective.name + '」。' }]
        : []),
      ...knowledge.map((m) => ({
        tick: m.tick,
        from: m.from,
        used: recent.includes(m.fact),
        label:
          m.origin === 'heard'
            ? '听闻 · ' + cast[m.from!].name
            : m.origin === 'told'
              ? '侦探出示'
              : '本人经历',
        text: owned.includes(m.fact) ? findings[m.fact].text : '待核实 · ' + findings[m.fact].title,
      })),
    ],
  }
}
