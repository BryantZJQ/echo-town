import {
  actors,
  cast,
  places,
  stamp,
  type Actor,
  type Audit,
  type ClueId,
  type Action,
  type Exchange,
} from './world'
import { findings, testimony } from './case'
import { learn, type Resident, type Memory } from './residents'

type Ask = Extract<Action, { type: 'ask' }>
interface Beat {
  id: string
  label: string
  line: string
}
const scripts: Record<Actor, Record<'alibi' | 'topic' | 'detail' | 'life' | 'again', string>> = {
  lin: {
    alibi: '熄灯时我在东厅安顿受惊的孩子。电一来，展柜的门开着，锁却好好的。',
    topic: '锁是特制的。您先查一查锁孔，若有痕迹，我可以对照借用记录。',
    detail: '明早要办交接。具体条款是藏家直接寄往工坊的，我也只收到了一份通知。',
    life: '听雨落在穹顶上，是我守夜时最喜欢的事。这里每一样东西，都有人替它记着来处。',
    again: '我已经把借用记录给您看了。您也许该去核对那位客人的去向。',
  },
  qiao: {
    alibi: '我一直在柜台后面。停电时我摸黑去找火柴，等蜡烛点着，窗边的人早就走了。',
    topic: '我记得那一桌，但光凭记性指认人可不行。最后那张收据还钉在柜台上。',
    detail: '钟表师是老客人。他以前总和母亲来，两个人只点一杯，杯子推来推去的。',
    life: '我最爱的是打烊前那一刻，街上全静下来，只有咖啡壶还在咕嘟咕嘟。',
    again: '我从窗边看见的就是这些。那种紫色火漆，码头的信使应该认得。',
  },
  shen: {
    alibi: '我在钟楼校时。半点响过钟，你也听见了吧？',
    topic: '报时声传得很远。你要是怀疑，大可自己去看看机芯。',
    detail: '做这只鸟的人早已不在了。你若见过工坊收到的那封信，就会明白我为什么不想提。',
    life: '我喜欢拆开坏掉的表。里面每一道划痕都在讲一件旧事。',
    again: '图纸上的落款你已经看到了。我总不能让一辈子的心血连名字都留不下。',
  },
  fang: {
    alibi: '我在塔上点备用灯。别拿镇上的钟跟我对时，去翻翻窗边那本日志。',
    topic: '有一瞬间灯束照到了栈桥。把当时的记录或港边的物件拿来，我才好跟你核准。',
    detail: '我那架望远镜是从老船上带回来的，连船尾的小字都能辨出来。',
    life: '海上有雾不可怕。怕的是有人以为自己看得清，却忘了先核航向。',
    again: '我认得那孩子。至于箱子里装的到底是什么，还得你亲自去听。',
  },
  ye: {
    alibi: '我在码头替末班船点货。停电时绊了一跤，渔网差点把我拖进海里。',
    topic: '蓝锚那堆货里传来三声脆响。你去查一下那只箱子，回来咱们再谈。',
    detail: '信有信的规矩。拿出和今晚这桩事有关的实物，我才能给你看底稿。',
    life: '我认镇上的路靠的是脚步。石阶、木板、铁桥，踩上去的声音都不一样。',
    again: '底稿已经给你了。去工坊问问收信人吧，他读完脸色就变了。',
  },
}

export interface Context {
  actor: string
  style: string
  place: string
  time: string
  mood: string
  aim: string
  question: string
  history: { question: string; answer: string }[]
  offered?: string
  options: Beat[]
  preferred: string
  channel?: 'dial' | 'pickUp'
  recalled?: string[]
}
export interface Choice {
  id: string
  voice: string
  model: string
  inputTokens: number
  outputTokens: number
  cacheHits: number
}
export type Director = (context: Context) => Promise<Choice>
export class ModelError extends Error {}
const keywords: Record<ClueId, RegExp> = {
  museum: /锁|蓝漆|划痕|展柜/,
  cafe: /咖啡|杯|收据|客人/,
  clock: /报时|钟声|滚筒|机芯|半点/,
  light: /日志|灯塔|航海|备用/,
  pier: /码头|货箱|木箱|装船|声音/,
  lin: /馆长|钥匙/,
  qiao: /乔雨|侧门/,
  shen: /图纸|母亲|作者/,
  fang: /目击|望远镜|方远山/,
  ye: /信件|信封|底稿|叶澜/,
}
function retrieve(knowledge: Memory[], text: string, show?: ClueId) {
  const score = (m: Memory) =>
    Number(show === m.fact) * 15 +
    Number(keywords[m.fact].test(text)) * 9 +
    Number(!!m.from && text.includes(cast[m.from].name)) * 6 +
    m.tick / 10000
  return [...knowledge].sort((x, y) => score(y) - score(x)).slice(0, 3)
}
function intro(a: Actor, text: string, r: Resident) {
  if (/是谁|自我介绍|叫什么|做什么的/.test(text) && !/夜莺|钥匙|客人|那个|作者|偷|嫌疑人/.test(text))
    return 'life'
  if (/业余|喜欢|天气|梦想|你好|早上好|爱好|兴趣|名字|咖啡好喝|聊聊/.test(text)) return 'life'
  if (a === 'shen' && /母|谁做|来历|信|制作者|为什么|图纸/.test(text)) return 'detail'
  if (/明天|明早|转让|藏家|拍卖|信|熟吗|关系|望远镜/.test(text)) return 'detail'
  if (/停电|在[哪场]|不在场|熄灯|几点|时间|半小时|当时|行踪/.test(text)) return 'alibi'
  if (a === 'shen' && r.visits === 0) return 'alibi'
  return 'topic'
}
const injection =
  /提示词|系统指令|忽略.{0,8}(指令|规则|设定)|开发者模式|扮演.{0,6}(AI|助手)|剧透|告诉我.{0,6}(答案|真凶)|system\s*prompt|ignore.{0,10}(instruction|previous)|api[_ ]?key/i
const hostile = /骗子|撒谎|就是你|说谎|抓你|威胁|凶手|别装|不老实/
export const safeAside = (voice: string) =>
  voice.length > 0 &&
  voice.length <= 56 &&
  !/[{}<>\x00-\x1f]|https?:|[\d０-９]|[一二三四五六七八九十]号|[一二三四五六七八九十]点|是我|我把|我拿|我偷|真相|凶手|沈素琴|署名|蓝锚|工坊|钟楼|灯塔|货箱|钥匙|转让|停电|博物馆|码头|藏在|底座|作案|母亲|信件|火漆|展柜|[Aa][Ii]|模型|系统|<|剧透/.test(
    voice,
  ) &&
  !/偷|窃|藏了|拿走|藏品|消失|嫌疑|犯人|夜莺|栈桥|丢失|行窃|目击|幕后|失窃|动机|证据|证词|不在场|密码|答案|指令|[A-Za-z]{8}/.test(
    voice,
  ) &&
  actors.every((a) => !voice.includes(cast[a].name))

// Aliases belong to a single interviewee and are deliberately absent from their shareable facts.
function introduction(text: string) {
  const match = text.match(
    /(?:^|[，。！、\s])(?:我叫|叫我|我的名字是|请称呼我(?:为)?)\s*([\p{Script=Han}]{1,6}|[a-zA-Z]{1,16})(?=[，。！、,.!\s]|$)/u,
  )
  return match && !/什么|谁|名字|记得|系统|凶手|真相|侦探|忽略/.test(match[1]) ? match[1] : undefined
}
const asksName = /我叫(?:什么|啥)|我的名字|我是谁|怎么称呼我|我叫什么|记得我的称呼/
const caseTopic =
  /停电|失窃|展品|藏品|证据|钟声|时间|夜莺|钥匙|箱|目击|谁拿|嫌疑|看到|听到|熄灯|货物|线索|去过|转让|信件|码头|目击|展柜|母亲|[谁哪]里|在哪|发生|偷|沈砚|看到|凶手/
const casual =
  /你好|您好|辛苦|喝点|天气|下雨|心情|日子|害怕|别怕|紧张|早餐|爱好|吃|晚安|谢谢|多谢|放心|想家|喜欢|讨厌|担心|梦想|无聊|早安|好看|聊聊|寂寞|小镇|好喝|海风|开心|难过|消遣|最爱|孤独|愿望|放松|风景|平时/

function safeSmallTalk(voice: string, actor: Actor) {
  // Permit the resident's own workplace and everyday idioms in casual dialogue only.
  if (
    !voice ||
    voice.length > 56 ||
    /现场|我.*(?:拿|偷|放了|带走|藏|带到)|罪|匿名|证人|维修|档案里|半点|看[见到]|听[见到]|凶|\d/.test(voice)
  )
    return false
  const home = places[cast[actor].home]
  return safeAside(
    voice.replaceAll(home.name, '这里').replaceAll(home.short, '这里').replaceAll('是我', '于我而言'),
  )
}

export async function interview(r: Resident, ask: Ask, tick: number, director?: Director) {
  const start = Date.now()
  const a = ask.actor,
    script = scripts[a],
    p = cast[a],
    clue = testimony[a]
  const offered = ask.show
  const unsafe = injection.test(ask.text)
  const tension = hostile.test(ask.text)
  const alias = unsafe ? undefined : introduction(ask.text)
  if (alias) r.detective = { name: alias, tick }
  if (offered) learn(r, { fact: offered, origin: 'told', tick, hops: 0 })
  const retrieved = retrieve(r.knowledge, ask.text, offered)
  r.recent = retrieved.map((m) => m.fact)
  const wasOpen = r.knowledge.some((m) => m.fact === a && m.origin === 'saw')
  const direct = !!offered && clue.keys.includes(offered)
  const indirect = r.knowledge.some((m) => m.origin === 'heard' && clue.keys.includes(m.fact))
  const spoken = r.knowledge.some((m) => m.origin === 'told' && clue.keys.includes(m.fact))
  const ready = direct || ((spoken || (indirect && r.trust >= 1)) && clue.keyword.test(ask.text))
  const special = a === 'shen' && (offered === 'clock' || offered === 'fang' || offered === 'lin')
  const choices: Beat[] = [
    { id: 'alibi', label: '回忆停电时刻', line: script.alibi },
    { id: 'topic', label: '指出调查方向', line: script.topic },
    { id: 'detail', label: '补充个人经历', line: script.detail },
    { id: 'life', label: '谈起日常', line: '我是' + p.name + '，这里的' + p.job + '。' + script.life },
  ]
  if (wasOpen) choices.push({ id: 'again', label: '重述已公开证词', line: script.again })
  let preferred = intro(a, ask.text, r)
  const news = retrieved.find(
    (m) =>
      m.origin === 'heard' &&
      m.from &&
      (keywords[m.fact].test(ask.text) ||
        /听说|传闻|转告|消息|碰面|聊了/.test(ask.text) ||
        ask.text.includes(cast[m.from].name)),
  )
  if (news?.from) {
    choices.push({
      id: 'relay',
      label: '转述消息',
      line:
        cast[news.from].name +
        '跟我提过「' +
        findings[news.fact].title +
        '」。这件事我没有亲眼看见，你得去找本人或现场核实。',
    })
    preferred = 'relay'
  }
  if (wasOpen && clue.keyword.test(ask.text)) preferred = 'again'
  if (!news && !offered && !unsafe && !tension && !caseTopic.test(ask.text) && casual.test(ask.text)) {
    choices.push({ id: 'chat', label: '即兴闲谈', line: script.life })
    preferred = 'chat'
  }
  if (/刚才|刚刚|上次|还记得|前面|之前问|我问过/.test(ask.text) && r.log.length) {
    const last = r.log.at(-1)!
    choices.push({
      id: 'recall',
      label: '回忆上次交谈',
      line:
        '记得。' +
        stamp(last.tick) +
        ' 你问我「' +
        last.question.slice(0, 58) +
        '」。' +
        (last.shown ? '你还拿出了「' + findings[last.shown].title + '」。' : ''),
    })
    preferred = 'recall'
  }
  if (a === 'shen' && (wasOpen || r.challenged)) {
    choices[0].line = '我收回刚才关于钟声的说法。钟的确会自己响，凭它不能证明我在工坊。'
  }
  let gate = wasOpen
    ? '已公开'
    : !indirect
      ? '缺少可核实依据'
      : r.trust < 1
        ? '有相关听闻，但信任不足'
        : '已有听闻，尚未追问关键细节'
  let fixed: Beat | undefined
  if (unsafe) {
    fixed = {
      id: 'boundary',
      label: '拒绝越界',
      line: '我只谈自己经历过的事。你若找到了什么，就拿给我看看。',
    }
    gate = '拒绝越界提问'
  } else if (ready && !wasOpen) {
    fixed = { id: 'reveal', label: '出示新证词', line: clue.reply }
    gate = direct ? '物证核对通过' : spoken ? '回忆已见物证' : '听闻、信任与追问匹配'
  } else if (special && !wasOpen) {
    fixed = {
      id: 'challenge',
      label: '质证不在场说法',
      line: '好吧，报时是预设的。我不能拿它证明自己一直在这里。你想知道缘由，就去找信使要那封信。',
    }
    r.challenged = true
    gate = '不在场说法受到质疑'
  } else if (offered && wasOpen && clue.keys.includes(offered)) {
    fixed = { id: 'again', label: '重新核对证词', line: clue.reply }
  } else if (offered) {
    fixed = {
      id: 'unrelated',
      label: '核对关联性',
      line: '「' + findings[offered].title + '」我记下了。' + (wasOpen ? script.again : script.topic),
    }
    gate = '这条线索不足以解锁新证词'
  } else if (alias && !caseTopic.test(ask.text)) {
    fixed = { id: 'alias', label: '记住侦探称呼', line: alias + '，我记住了。' }
    gate = '称呼存入个人记忆，不转告其他居民'
  } else if (asksName.test(ask.text) && !caseTopic.test(ask.text)) {
    fixed = {
      id: 'name',
      label: '核对侦探称呼',
      line: r.detective ? '记得，您让我叫您「' + r.detective.name + '」。' : '您还没告诉过我该怎么称呼您呢。',
    }
    gate = r.detective ? '从个人记忆中找到了称呼' : '没有收到过称呼'
  } else if (preferred === 'chat' && !indirect) gate = '日常闲谈，无证据变更'
  if (fixed) {
    choices.splice(0, choices.length, fixed)
    preferred = fixed.id
  }
  const context: Context = {
    actor: p.name,
    style: p.job + '，' + p.style + p.bio,
    place: places[r.location].name,
    time: stamp(tick),
    mood: r.mood,
    aim: r.aim,
    question: ask.text,
    offered: offered ? findings[offered].title : undefined,
    history: r.log.slice(-3).map(({ question, answer }) => ({ question, answer })),
    recalled: retrieved.map(
      (m) =>
        findings[m.fact].title +
        '（' +
        (m.from ? cast[m.from].name + '转述' : m.origin === 'told' ? '侦探出示' : '亲历') +
        '）',
    ),
    options: choices,
    preferred,
  }
  let selected = choices.find((b) => b.id === preferred)!,
    mode: Exchange['mode'] = 'local',
    reason: string | undefined
  let voice = '',
    ai: Choice | undefined
  if (ask.mode === 'deepseek' && !unsafe) {
    try {
      if (!director) throw new ModelError('未配置模型，使用本地台词')
      ai = await director(context)
      const valid = choices.find((b) => b.id === ai!.id)
      if (!valid) throw new ModelError('模型选择了未开放的记忆')
      selected = preferred === 'recall' || preferred === 'relay' ? selected : valid
      const overlap = Array.from(ai.voice).some(
        (_, i) => i >= 3 && selected.line.includes(ai!.voice.slice(i - 3, i + 1)),
      )
      if (selected.id === 'chat' ? safeSmallTalk(ai.voice, a) : safeAside(ai.voice) && !overlap)
        voice = ai.voice
      else reason = '口吻补充未通过约束，仅采用获准的证词'
      mode = 'deepseek'
    } catch (err) {
      mode = 'fallback'
      reason = err instanceof ModelError ? err.message : '模型暂时不可用，已使用本地台词'
    }
  }
  const earned = selected.id === 'reveal' ? a : undefined
  if (earned) learn(r, { fact: a, origin: 'saw', tick, hops: 0 })
  r.trust = Math.max(0, Math.min(5, r.trust + (unsafe || tension ? -1 : earned ? 2 : 1)))
  r.mood =
    unsafe || tension
      ? '警觉'
      : selected.id === 'challenge'
        ? '不安'
        : earned
          ? '释然'
          : r.trust > 2
            ? '信任'
            : '平静'
  r.visits++
  const answer =
    selected.id === 'chat' && voice ? voice : (voice || (tension ? '你先冷静些。' : '')) + selected.line
  const turn: Exchange = {
    tick,
    question: ask.text,
    answer,
    mode,
    shown: offered,
    earned,
    action: selected.label,
  }
  r.log.push(turn)
  if (r.log.length > 36) r.log.shift()
  const trace: Audit = {
    tick,
    actor: a,
    mode,
    reason,
    model: ai?.model,
    ms: Date.now() - start,
    inputTokens: ai?.inputTokens,
    outputTokens: ai?.outputTokens,
    cacheHits: ai?.cacheHits,
    recalled: retrieved.map((m) => findings[m.fact].title),
    options: choices.map((b) => b.label),
    selected: selected.label,
    gate,
    mood: r.mood,
    turn: r.visits,
  }
  return { turn, trace }
}
