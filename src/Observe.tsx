import { useState } from 'react'
import {
  BrainCircuit,
  Eye,
  MessageSquareText,
  MapPin,
  Network,
  ArrowRight,
  Activity,
  Clock,
  ChevronsRight,
  Check,
  Cpu,
  PhoneCall,
} from 'lucide-react'
import {
  actors,
  cast,
  places,
  stamp,
  type Actor,
  type View,
  type SessionInfo,
  type Action,
  type GameResult,
} from '../engine/world'
import { Modal, Portrait, EventRow } from './ui'
import { FlaskConical, PlayCircle } from 'lucide-react'
import { Recording } from './Recording'
import { Compare } from './Compare'

interface Props {
  s: View
  info: SessionInfo
  mode: string
  close: () => void
  who?: Actor
  execute: (a: Action) => Promise<GameResult | undefined>
  busy: boolean
  ask: (a: Actor) => void
}
const dataNames = { local: '规则对话', deepseek: 'DeepSeek', fallback: '本地接管' }
export function Observe({ s, info, mode, close, who, execute, busy, ask }: Props) {
  const [selected, setSelected] = useState<Actor>(who ?? s.audit.at(-1)?.actor ?? 'lin')
  const [panel, setPanel] = useState(who ? '记忆' : '关系')
  const [compare, showComparison] = useState(false)
  const [replay, showReplay] = useState(false)
  const r = s.agents[selected],
    p = cast[selected]
  const history = s.events.filter((e) => e.kind === 'share' || e.kind === 'meet')
  const traces = s.audit.filter((t) => t.actor === selected).reverse()
  const points = actors.map((_, i) => [
    50 + Math.sin((i * 2 * Math.PI) / 5) * 35,
    50 - Math.cos((i * 2 * Math.PI) / 5) * 36,
  ])
  function focus(a: Actor) {
    setSelected(a)
    if (panel === '关系') setPanel('记忆')
  }
  return (
    <Modal title="智能体观察室" icon={BrainCircuit} sub="AGENT LAB" close={close} kind="observe">
      {replay ? (
        <Recording back={() => showReplay(false)} />
      ) : compare ? (
        <Compare back={() => showComparison(false)} />
      ) : (
        <>
          <div className="obStatus">
            <span className="runtime">
              <Cpu />
              {mode === 'deepseek' ? info.model : '本地推演'}
            </span>
            <span className="tick">
              <Clock />
              {stamp(s.tick)}
            </span>
            <button className="textBtn replayLink" disabled={busy} onClick={() => showReplay(true)}>
              <PlayCircle size={15} />
              DeepSeek 实录
            </button>
            <button className="quiet compareLink" disabled={busy} onClick={() => showComparison(true)}>
              <FlaskConical />
              对照实验
            </button>
            <button className="quiet" disabled={busy} onClick={() => execute({ type: 'wait', steps: 3 })}>
              <ChevronsRight />
              推进 15 分钟
            </button>
          </div>
          <div className="metrics">
            {[
              ['居民', 5],
              ['消息传递', s.counters.shares],
              ['模型调用成功', s.counters.ai],
              ['本地接管', s.counters.fallback],
              ['已知 Token', s.counters.tokens.toLocaleString()],
            ].map(([name, n]) => (
              <div key={name}>
                <strong>{n}</strong>
                <small>{name}</small>
              </div>
            ))}
          </div>
          <div className="obGrid">
            <aside className="relations">
              <div className="web">
                <svg viewBox="0 0 100 100" aria-hidden>
                  {[22, 36, 47].map((rad) => (
                    <circle
                      cx="50"
                      cy="50"
                      key={rad}
                      r={rad}
                      fill="none"
                      stroke="#8097a6"
                      opacity=".16"
                      strokeWidth=".35"
                      strokeDasharray="1 2"
                    />
                  ))}
                  {actors.map((a, i) =>
                    actors.slice(i + 1).map((b, n) => {
                      const j = i + 1 + n
                      const latest = s.events
                        .filter((e) => e.kind === 'share' && e.people.includes(a) && e.people.includes(b))
                        .at(-1)
                      const rel = Math.max(s.agents[a].links[b] || 0, s.agents[b].links[a] || 0)
                      const active = a === selected || b === selected
                      if (!rel) return null
                      return (
                        <line
                          key={a + b}
                          x1={points[i][0]}
                          y1={points[i][1]}
                          x2={points[j][0]}
                          y2={points[j][1]}
                          stroke={latest ? '#e2bd74' : '#7aacae'}
                          strokeWidth={0.32 + rel * 0.12}
                          strokeDasharray={latest ? undefined : '1.8 1'}
                          opacity={active || latest?.tick === s.tick ? 1 : 0.42}
                        />
                      )
                    }),
                  )}
                </svg>
                {actors.map((a, i) => (
                  <button
                    key={a}
                    style={{ left: points[i][0] + '%', top: points[i][1] + '%' }}
                    className={selected === a ? 'active' : ''}
                    onClick={() => focus(a)}
                  >
                    <Portrait who={a} />
                    <span>{cast[a].name}</span>
                  </button>
                ))}
              </div>
              <small>虚线为相识 · 金线为已交换消息</small>
            </aside>
            <main className="memoryPane">
              <div className="tabs">
                {['关系', '通话', '记忆', '调用'].map((t, i) => {
                  const Icon = [Network, PhoneCall, Eye, Activity][i]
                  return (
                    <button key={t} className={t === panel ? 'active' : ''} onClick={() => setPanel(t)}>
                      <Icon size={16} />
                      {['事件传播', '居民通话', '独立记忆', '对话追踪'][i]}
                    </button>
                  )
                })}
              </div>
              {panel !== '关系' && (
                <div className="actorBar">
                  <select
                    aria-label="观察对象"
                    value={selected}
                    onChange={(e) => setSelected(e.target.value as Actor)}
                  >
                    {actors.map((a) => (
                      <option value={a} key={a}>
                        {cast[a].name}
                      </option>
                    ))}
                  </select>
                  <span>
                    <MapPin size={13} />
                    {places[r.location].short}
                  </span>
                  <button disabled={busy} onClick={() => ask(selected)} className="textBtn">
                    交谈
                    <ArrowRight size={14} />
                  </button>
                </div>
              )}
              <div className="scroll" key={panel + selected + (panel === '通话' ? s.revision : '')}>
                {panel === '通话' && (
                  <>
                    <p>
                      指定发起人，由居民自行选择联系人和要分享的消息。接听人只知道自己掌握的情况及刚刚的来电。
                    </p>
                    <button
                      className="gold full callBtn"
                      disabled={busy}
                      onClick={() =>
                        execute({
                          type: 'call',
                          actor: selected,
                          mode: mode === 'deepseek' ? 'deepseek' : 'local',
                        })
                      }
                    >
                      <PhoneCall />
                      {busy ? '等待居民回应…' : '让' + p.name + '打电话'}
                    </button>
                    <small>
                      +5 分钟　·　{mode === 'deepseek' ? '本次最多调用两次 DeepSeek' : '本地决策，不调用模型'}
                      　·　保留 15 通
                    </small>
                    {[...s.calls].reverse().map((c) => (
                      <article key={c.tick} className="phoneLog enter">
                        <h4>
                          {stamp(c.tick)}　{cast[c.lines[0].actor].name} → {cast[c.lines[0].listener].name}
                        </h4>
                        {c.lines.map((l) => (
                          <div className="phoneLine" key={l.actor}>
                            <Portrait who={l.actor} />
                            <div>
                              <small>
                                {cast[l.actor].name} · {dataNames[l.mode]} · {l.ms} ms{' '}
                                {l.tokens > 0 ? '· ' + l.tokens + ' Token' : ''}
                              </small>
                              <p>{l.content}</p>
                              <small className={l.shared ? 'bright' : ''}>
                                {l.shared ? '对方新增记忆' : '未新增记忆'} · {l.label}
                                {l.fallback ? ' · ' + l.fallback : ''}
                              </small>
                            </div>
                          </div>
                        ))}
                      </article>
                    ))}
                  </>
                )}
                {panel === '关系' && (
                  <>
                    <p>
                      每两次行动，居民会按目标和关系选择去向。同处一地时，双方可交换各自知晓的线索。私聊原文不会在居民之间传播。
                    </p>
                    {history.length === 0 ? (
                      <div className="empty">
                        <Network size={36} />
                        <p>还没有发生碰面。推进 15 分钟，看看谁会先出门。</p>
                      </div>
                    ) : (
                      <ol className="log">
                        {[...history].reverse().map((e) => (
                          <EventRow key={e.id} item={e} />
                        ))}
                      </ol>
                    )}
                  </>
                )}
                {panel === '记忆' && (
                  <>
                    <div className="thought">
                      <span>当前目标</span>
                      <b>{r.aim}</b>
                      <span>
                        {r.mood}　·　对你的信任 {r.trust} / 5　·　{r.visits} 次交谈
                      </span>
                    </div>
                    <h4>{p.name}的记忆</h4>
                    <p>未核实的细节已隐藏。标亮的条目来自最近一次问话的检索。</p>
                    {[...r.memories].reverse().map((m, i) => (
                      <article className={'memory' + (m.used ? ' used' : '')} key={i}>
                        <small>
                          {stamp(m.tick)}　{m.label}
                          {m.used && '　·　已检索'}
                        </small>
                        <p>{m.text}</p>
                      </article>
                    ))}
                    {r.log.length > 0 && <h4>近期交谈</h4>}
                    {r.log
                      .slice(-3)
                      .reverse()
                      .map((l) => (
                        <article className="memory" key={l.tick}>
                          <small>
                            {stamp(l.tick)}　{l.action}
                          </small>
                          <p>{l.question}</p>
                        </article>
                      ))}
                  </>
                )}
                {panel === '调用' && (
                  <>
                    {traces.length === 0 ? (
                      <div className="empty">
                        <MessageSquareText size={30} />
                        <p>还没有这位居民的问话记录。先和{p.name}聊聊。</p>
                      </div>
                    ) : (
                      traces.map((tr, i) => (
                        <details className="trace" open={i === 0} key={tr.tick}>
                          <summary>
                            {stamp(tr.tick)}　{tr.selected}
                            <span>{dataNames[tr.mode]}</span>
                          </summary>
                          <dl>
                            <dt>问题</dt>
                            <dd>{r.log.find((l) => l.tick === tr.tick)?.question ?? '早期对话已归档'}</dd>
                            <dt>召回</dt>
                            <dd>{tr.recalled.join('、') || '未召回'}</dd>
                            <dt>候选</dt>
                            <dd>{tr.options.join('、')}</dd>
                            <dt>判定</dt>
                            <dd>{tr.gate}</dd>
                            <dt>结果</dt>
                            <dd>
                              <Check size={14} />
                              {tr.selected} · {tr.mood}
                            </dd>
                            <dt>耗时</dt>
                            <dd>
                              {tr.ms} ms · {tr.model ?? '本地规则'}
                            </dd>
                            {tr.inputTokens !== undefined && (
                              <>
                                <dt>Token</dt>
                                <dd>
                                  输入 {tr.inputTokens} / 输出 {tr.outputTokens} / 缓存命中 {tr.cacheHits}
                                </dd>
                              </>
                            )}
                            {tr.reason && (
                              <>
                                <dt>说明</dt>
                                <dd>{tr.reason}</dd>
                              </>
                            )}
                          </dl>
                        </details>
                      ))
                    )}
                  </>
                )}
              </div>
            </main>
          </div>
        </>
      )}
    </Modal>
  )
}
