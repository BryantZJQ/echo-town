import { useEffect, useState, useRef, type FormEvent } from 'react'
import {
  MapPin,
  MessagesSquare,
  Send,
  Paperclip,
  X,
  ChevronRight,
  Check,
  BookOpen,
  Search,
  Clock3,
  Eye,
  UserRound,
  Lightbulb,
} from 'lucide-react'
import {
  type View,
  type Actor,
  cast,
  type Place,
  places,
  actors,
  type ClueId,
  stamp,
  type Action,
  type GameResult,
} from '../engine/world'
import { Modal, Portrait, Tile, Residents, Caption } from './ui'

export type Execute = (action: Action) => Promise<GameResult | undefined>
interface Common {
  s: View
  close: () => void
  busy: boolean
  execute: Execute
}
export function Scene({
  s,
  id,
  close,
  execute,
  busy,
  ask,
}: { id: Place; ask: (id: Actor) => void } & Common) {
  const p = places[id],
    found = s.clues.find((c) => c.id === id)
  const here = actors.filter((a) => s.agents[a].location === id)
  return (
    <Modal title={p.name} icon={MapPin} close={close} kind="scene">
      <div className="scroll">
        <div className="locationArt" style={{ backgroundPosition: p.x + '% ' + Math.max(0, p.y - 7) + '%' }}>
          <span>{stamp(s.tick)} · 薄雾</span>
        </div>
        <div className="sceneBody">
          {found ? (
            <div className="found enter">
              <Tile index={found.tile} />
              <div>
                <Caption clue={found} />
                <h3>{found.title}</h3>
                <p>{found.text}</p>
              </div>
            </div>
          ) : (
            <>
              <p>{p.detail}</p>
              <button
                disabled={busy}
                onClick={() => execute({ type: 'search', place: id })}
                className="gold full"
              >
                <Search />
                搜查{p.spot}
                <span className="duration">+5 分钟</span>
              </button>
            </>
          )}
          {found && (
            <div className="hintLine">
              <Lightbulb size={16} />
              {s.hint}
            </div>
          )}
          <div className="sectionTitle">
            <h4>此刻在这里</h4>
            <small>{here.length} 人</small>
          </div>
          {here.length ? (
            <Residents s={s} select={ask} list={here} />
          ) : (
            <p>暂时没有居民在此停留。可回地图寻找他们。</p>
          )}
          {found && (
            <button className="quiet full" onClick={close}>
              <Check />
              已记入手账，返回地图
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}

export function Interview({
  s,
  id,
  close,
  execute,
  busy,
  mode,
  first,
  inspect,
}: { id: Actor; mode: 'deepseek' | 'local'; first?: ClueId; inspect: () => void } & Common) {
  const a = cast[id],
    r = s.agents[id],
    [text, setText] = useState(''),
    [picked, pick] = useState<ClueId | undefined>(first),
    [showList, setList] = useState(false)
  const thread = useRef<HTMLDivElement>(null)
  const item = s.clues.find((c) => c.id === picked)
  useEffect(() => {
    const box = thread.current
    if (box) box.scrollTop = box.scrollHeight
  }, [r.visits, busy, showList])
  async function submit(e: FormEvent | undefined, override?: string) {
    e?.preventDefault()
    if (busy) return
    const question = override || text.trim() || (item ? '你能解释一下「' + item.title + '」吗？' : '')
    if (!question) return
    const result = await execute({ type: 'ask', mode, actor: id, text: question, show: picked })
    if (result) {
      setText('')
      pick(undefined)
      setList(false)
    }
  }
  const location = places[r.location]
  const last = r.log.at(-1)
  const suggestions: string[] = [...a.questions].filter((q) => !r.log.some((t) => t.question === q))
  if (r.memories.some((m) => m.from) && last?.question !== '听到什么新消息了吗？')
    suggestions.unshift('听到什么新消息了吗？')
  if (!suggestions.length) suggestions.push('还记得上次我问了什么吗？', '你平时最喜欢做什么？')
  return (
    <Modal
      title={'询问' + a.name}
      sub={mode === 'deepseek' ? 'DeepSeek 对话' : '本地对话'}
      icon={MessagesSquare}
      close={close}
      kind="interview"
    >
      <div className="talkGrid">
        <div className="profile">
          <Portrait who={id} />
          <div className="bio">
            <div className="overline">
              <MapPin size={13} />
              {location.name}
            </div>
            <h2>{a.name}</h2>
            <span className="job">{a.job}</span>
            <p>{a.bio}</p>
            <div className="rapport">
              <span>{r.mood}</span>
              <span className="trust">
                信任度{' '}
                {Array.from({ length: 5 }, (_, i) => (
                  <i key={i} className={i < r.trust ? 'on' : ''} />
                ))}
              </span>
            </div>
            <button className="quiet full" onClick={inspect}>
              <Eye />
              查看角色记忆
            </button>
          </div>
        </div>
        <div className="dialogue">
          <div ref={thread} className="conversation scroll" role="log">
            <div className="part">
              <Clock3 size={13} /> {stamp(r.log[0]?.tick ?? s.tick)}　开始交谈
            </div>
            <div className="talkLine">
              <Portrait who={id} />
              <div className="bubble">{a.greeting}</div>
            </div>
            {r.log.map((entry, i) => (
              <div key={entry.tick + '-' + i} className={entry === last ? 'enter' : ''}>
                <div className="talkLine mine">
                  <div className="bubble">
                    {entry.shown && (
                      <small>
                        <Paperclip size={12} />
                        {s.clues.find((c) => c.id === entry.shown)?.title}
                      </small>
                    )}
                    {entry.question}
                  </div>
                  <div className="self">
                    <UserRound size={18} />
                  </div>
                </div>
                <div className="talkLine">
                  <Portrait who={id} />
                  <div>
                    <div className="bubble">{entry.answer}</div>
                    <small className={'by ' + entry.mode}>
                      {a.name} · {stamp(entry.tick)} ·{' '}
                      {entry.mode === 'deepseek'
                        ? 'DeepSeek'
                        : entry.mode === 'fallback'
                          ? '模型暂不可用，已用本地台词'
                          : '本地'}
                    </small>
                  </div>
                </div>
                {entry.earned && (
                  <div className="earned">
                    <BookOpen size={15} />
                    已收录「{s.clues.find((c) => c.id === entry.earned)?.title}」
                  </div>
                )}
              </div>
            ))}
            {busy && (
              <div className="talkLine">
                <Portrait who={id} />
                <div className="bubble thinking">
                  正在回想 <i />
                  <i />
                  <i />
                </div>
              </div>
            )}
          </div>
          <div className="composer">
            {showList && (
              <div className="picker">
                <div className="sectionTitle">
                  <b>选择要出示的线索</b>
                  <button className="icon" aria-label="收起线索" onClick={() => setList(false)}>
                    <X size={16} />
                  </button>
                </div>
                <div className="scroll">
                  {s.clues.map((c) => (
                    <button
                      className="pickLine"
                      key={c.id}
                      onClick={() => {
                        pick(c.id)
                        setList(false)
                      }}
                    >
                      <Tile index={c.tile} />
                      {c.title}
                      <ChevronRight size={15} />
                    </button>
                  ))}
                  {!s.clues.length && <p>手账还是空的。点击地图上的地点名，先搜查现场。</p>}
                </div>
              </div>
            )}
            {item ? (
              <button className="showing" onClick={() => pick(undefined)} title="撤回出示">
                <Paperclip size={14} />
                将出示「{item.title}」<X size={13} />
              </button>
            ) : (
              <div className="suggest">
                {suggestions.slice(0, 3).map((q) => (
                  <button key={q} disabled={busy} onClick={() => submit(undefined, q)}>
                    {q}
                  </button>
                ))}
              </div>
            )}
            <form onSubmit={(e) => submit(e)}>
              <button
                type="button"
                aria-label="出示线索"
                title="出示线索"
                className="paper"
                onClick={() => setList(!showList)}
                disabled={busy}
              >
                <Paperclip size={17} />
                <span>出示</span>
              </button>
              <input
                maxLength={280}
                aria-label="输入问题"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={item ? '直接发送，或输入问题…' : '向' + a.name + '提问…'}
                disabled={busy}
              />
              <button
                className="send"
                disabled={busy || (!text.trim() && !item)}
                type="submit"
                aria-label="发送问题"
              >
                <Send size={18} />
              </button>
            </form>
            <small className="footnote">每次询问经过 5 分钟 · 居民只会为自己知道的事情作证</small>
          </div>
        </div>
      </div>
    </Modal>
  )
}
