/** Public, spoiler-free information. Game-time advances in five minute steps. */
export const places = {
  museum: {
    name: '回声博物馆',
    short: '博物馆',
    x: 51,
    y: 34,
    tile: 0,
    spot: '空展柜',
    detail: '展厅的门没有上锁。天鹅绒底座上，只剩下一圈浅浅的压痕。',
  },
  cafe: {
    name: '月桂咖啡馆',
    short: '咖啡馆',
    x: 26,
    y: 68,
    tile: 1,
    spot: '收银台',
    detail: '铜铃轻响，柜台旁的尖钉上还压着几张湿润的收据。',
  },
  clock: {
    name: '钟楼工坊',
    short: '钟楼',
    x: 84,
    y: 38,
    tile: 2,
    spot: '报时机芯',
    detail: '狭窄的木梯通往钟楼顶层。齿轮背后传来均匀的咔嗒声。',
  },
  light: {
    name: '北岬灯塔',
    short: '灯塔',
    x: 17,
    y: 33,
    tile: 3,
    spot: '守塔日志',
    detail: '雾笛声从玻璃窗外传来。航海钟旁放着一本卷了角的日志。',
  },
  pier: {
    name: '旧港码头',
    short: '码头',
    x: 70,
    y: 71,
    tile: 4,
    spot: '待运货箱',
    detail: '最后一艘船还没有离港。栈桥尽头，木箱叠在一张蓝色渔网下。',
  },
} as const
export type Place = keyof typeof places
export const locations = Object.keys(places) as Place[]
export const cast = {
  lin: {
    name: '林见秋',
    job: '博物馆馆长',
    home: 'museum',
    face: 0,
    color: '#e1bf82',
    bio: '在小镇长大，接管博物馆已有七年。总在说话前把袖口抚平。',
    greeting: '侦探，您来得正好。灯一亮，我就发现夜莺不在了。请别惊动其他客人。',
    style: '克制讲礼数，称呼对方为您，惯于核对记录。',
    questions: ['展柜是谁保管的？', '停电前发生了什么？', '夜莺明天要去哪？'],
  },
  qiao: {
    name: '乔雨',
    job: '咖啡馆店主',
    home: 'cafe',
    face: 1,
    color: '#db9a72',
    bio: '总记得老客人的口味。窗边的那张桌子能看见去博物馆的路。',
    greeting: '坐吧，炉子还热。今晚最后一杯咖啡，到现在也没人喝完。',
    style: '热心、善于观察，会用咖啡与天气打比方，说话轻快。',
    questions: ['今晚最后一位客人是谁？', '你看见谁出门了？', '你跟钟表师熟吗？'],
  },
  shen: {
    name: '沈砚',
    job: '钟表修复师',
    home: 'clock',
    face: 2,
    color: '#afbdce',
    bio: '沉默寡言的修复师，耳朵比怀表还准。独自守着家里留下的工坊。',
    greeting: '先别碰桌上的零件。一颗游丝落了地，今晚就别想再找着了。',
    style: '话少，敏感而有些戒备，熟悉机械，遇到家庭话题声音放轻。',
    questions: ['停电时你在哪里？', '夜莺是谁做的？', '半点钟声是你敲的吗？'],
  },
  fang: {
    name: '方远山',
    job: '守塔人',
    home: 'light',
    face: 3,
    color: '#9fc7ca',
    bio: '退休船长。每隔五分钟记录一次海面状况，从不相信岸上的钟。',
    greeting: '别看雾大，灯塔每转一圈，总会照见些平时瞧不清的东西。',
    style: '年长诚恳，像老船长一样说话，重视亲眼所见和航海钟。',
    questions: ['灯塔照见什么了？', '停电是什么时候？', '码头有人经过吗？'],
  },
  ye: {
    name: '叶澜',
    job: '码头信使',
    home: 'pier',
    face: 4,
    color: '#d5af68',
    bio: '能凭脚步声认出镇上的人。负责末班船的信件和小件货物。',
    greeting: '末班船还没来。你若是来问那阵怪声，最好趁潮水盖过它之前。',
    style: '干脆利落，讲究承诺，带一点水手的俏皮。',
    questions: ['你听到了什么怪声？', '今晚送过什么信？', '最后一班船开了吗？'],
  },
} as const
export type Actor = keyof typeof cast
export const actors = Object.keys(cast) as Actor[]
export const motives = {
  sale: '转卖藏品换钱',
  debt: '抵偿修缮欠款',
  signature: '保住原作者的署名',
  gift: '送给即将离镇的人',
} as const
export type Motive = keyof typeof motives
export const caseName = '消失的夜莺'
export const brief = '今晚 20:30，全镇停电五分钟。来电时，博物馆的机械夜莺不翼而飞。谁带走了它？'
export const stamp = (tick: number) => {
  const minutes = (20 * 60 + 40 + tick * 5) % 1440
  return [Math.floor(minutes / 60), minutes % 60].map((n) => String(n).padStart(2, '0')).join(':')
}
export const dateAt = (tick: number) => {
  const d = new Date(Date.UTC(1932, 9, 27, 20, 40 + tick * 5))
  return d.getUTCMonth() + 1 + ' 月 ' + d.getUTCDate() + ' 日'
}

export type ClueId = Place | Actor
export interface Clue {
  id: ClueId
  title: string
  text: string
  tile: number
  source: string
  tick: number
}
export type Action =
  | { type: 'search'; place: Place }
  | { type: 'ask'; actor: Actor; text: string; show?: ClueId; mode: 'local' | 'deepseek' }
  | { type: 'wait'; steps: 1 | 3 | 6 }
  | { type: 'call'; actor: Actor; mode: 'local' | 'deepseek' }
  | { type: 'accuse'; suspect: Actor; location: Place; motive: Motive; proof: ClueId[] }
export type EventType =
  | 'opening'
  | 'move'
  | 'meet'
  | 'share'
  | 'search'
  | 'reveal'
  | 'talk'
  | 'report'
  | 'wait'
export interface WorldEvent {
  id: number
  tick: number
  kind: EventType
  text: string
  people: Actor[]
  place?: Place
}
export interface Exchange {
  tick: number
  question: string
  answer: string
  mode: 'local' | 'deepseek' | 'fallback'
  shown?: ClueId
  earned?: ClueId
  action: string
}
export interface Audit {
  tick: number
  actor: Actor
  mode: Exchange['mode']
  reason?: string
  model?: string
  inputTokens?: number
  outputTokens?: number
  cacheHits?: number
  ms: number
  recalled: string[]
  options: string[]
  selected: string
  gate: string
  mood: string
  turn: number
}
export interface PhoneLine {
  actor: Actor
  listener: Actor
  mode: Exchange['mode']
  content: string
  label: string
  shared: boolean
  model?: string
  tokens: number
  ms: number
  fallback?: string
}
export interface PhoneCall {
  tick: number
  lines: PhoneLine[]
}
export interface Verdict {
  solved: boolean
  text: string
  perfect: boolean
}
export interface ActorView {
  location: Place
  aim: string
  trust: number
  mood: string
  visits: number
  log: Exchange[]
  memories: { tick: number; label: string; text: string; from?: Actor; used?: boolean }[]
  links: Partial<Record<Actor, number>>
}
export interface View {
  id: string
  revision: number
  tick: number
  agents: Record<Actor, ActorView>
  events: WorldEvent[]
  clues: Clue[]
  audit: Audit[]
  verdict?: Verdict
  attempts: number
  hint: string
  calls: PhoneCall[]
  counters: { ai: number; offline: number; fallback: number; tokens: number; shares: number }
}
export interface GameResult {
  view: View
  event?: WorldEvent
  newClue?: Clue
  answer?: Exchange
}
export interface SessionInfo {
  model: string
  available: boolean
  persistence: 'browser' | 'sqlite'
}
