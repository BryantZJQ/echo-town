import { useState } from 'react'
import {
  NotebookPen,
  Search,
  Clock3,
  FileQuestion,
  ChevronRight,
  Feather,
  PenLine,
  MessageCircle,
  Check,
  Scale,
  RotateCcw,
  Lightbulb,
  Library,
} from 'lucide-react'
import {
  actors,
  cast,
  places,
  locations,
  motives,
  caseName,
  brief,
  type Actor,
  type Place,
  type ClueId,
  type View,
  type Motive,
} from '../engine/world'
import { Tile, Modal, Portrait, Caption, EventRow } from './ui'
import { get, save } from './client'
import type { Execute } from './Interview'
interface Base {
  s: View
  close: () => void
}
export function Journal({
  s,
  close,
  ask,
  accuse,
}: { ask: (a: Actor, e: ClueId) => void; accuse: () => void } & Base) {
  const [selected, setSelected] = useState<ClueId | undefined>(s.clues.at(-1)?.id)
  const [tab, setTab] = useState('全部')
  const [notes, setNotes] = useState(get('notes.' + s.id) ?? '')
  const [saved, setSaved] = useState(true)
  const found = s.clues.find((c) => c.id === selected)
  const filter = (id: ClueId, t: string) =>
    t === '全部' || (actors.includes(id as Actor) ? t === '证词' : t === '物证')
  return (
    <Modal title="线索手账" sub={s.clues.length + ' / 10'} icon={NotebookPen} close={close} kind="journal">
      <div className="journalGrid">
        <aside>
          <div className="switch">
            {['全部', '物证', '证词', '笔记'].map((t) => (
              <button
                key={t}
                className={tab === t ? 'active' : ''}
                onClick={() => {
                  setTab(t)
                  setSelected(s.clues.filter((c) => filter(c.id, t)).at(-1)?.id)
                }}
              >
                {t}
              </button>
            ))}
          </div>
          {tab !== '笔记' ? (
            <div className="scroll clueRows">
              {s.clues
                .filter((c) => filter(c.id, tab))
                .map((c) => (
                  <button
                    key={c.id}
                    className={'clueRow ' + (selected === c.id ? 'active' : '')}
                    onClick={() => setSelected(c.id)}
                  >
                    <Tile index={c.tile} />
                    <div>
                      <b>{c.title}</b>
                      <Caption clue={c} />
                    </div>
                    <ChevronRight size={16} />
                  </button>
                ))}
              {([...(tab !== '证词' ? locations : []), ...(tab !== '物证' ? actors : [])] as ClueId[])
                .filter((id) => !s.clues.some((c) => c.id === id))
                .map((id) => (
                  <div className="clueRow blank" key={id}>
                    {actors.includes(id as Actor) ? <MessageCircle /> : <Search />}
                    <span>
                      {actors.includes(id as Actor)
                        ? cast[id as Actor].name + ' · 待取证'
                        : places[id as Place].name + ' · 待搜查'}
                    </span>
                  </div>
                ))}
            </div>
          ) : (
            <div className="manual">
              <PenLine />
              <h3>我的调查笔记</h3>
              <p>记下可疑的时间、矛盾的说法或下次想问的问题。笔记保存在当前浏览器，不会发给角色。</p>
            </div>
          )}
        </aside>
        <main className="sheet scroll">
          {tab === '笔记' ? (
            <div className="notes">
              <h3>调查笔记</h3>
              <textarea
                aria-label="调查笔记"
                value={notes}
                maxLength={5000}
                placeholder="从这里记下你的猜想…"
                onChange={(e) => {
                  setNotes(e.target.value)
                  setSaved(save('notes.' + s.id, e.target.value))
                }}
              />
              <small>
                {saved ? '本机自动保存' : '浏览器存储不可用，请另行保存'} · {notes.length} / 5000
              </small>
            </div>
          ) : found ? (
            <div key={found.id} className="enter content">
              <Tile index={found.tile} />
              <Caption clue={found} />
              <h2>{found.title}</h2>
              <p>{found.text}</p>
              <div className="sectionTitle">
                <h4>向居民出示</h4>
                <small>选择交谈对象</small>
              </div>
              <div className="showPeople">
                {actors.map((a) => (
                  <button key={a} onClick={() => ask(a, found.id)}>
                    <Portrait who={a} />
                    {cast[a].name}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="empty">
              <FileQuestion size={36} />
              <h3>等待新的发现</h3>
              <p>{s.hint}</p>
              <button className="quiet" onClick={close}>
                返回小镇
              </button>
            </div>
          )}
        </main>
      </div>
      <div className="modalBottom">
        <span>
          <Lightbulb size={15} />
          {s.hint}
        </span>
        <button className="gold" onClick={accuse}>
          <Scale />
          {s.verdict?.solved ? '查看结局' : '提交推理'}
        </button>
      </div>
    </Modal>
  )
}

export function Timeline({ s, close }: Base) {
  const [focus, set] = useState<Actor | 'all'>('all')
  const entries = [...s.events].reverse().filter((e) => focus === 'all' || e.people.includes(focus))
  return (
    <Modal title="小镇动态" icon={Clock3} kind="timeline" close={close} sub="最近 150 条">
      <div className="tabs">
        {(['all', ...actors] as const).map((a) => (
          <button key={a} className={a === focus ? 'active' : ''} onClick={() => set(a)}>
            {a === 'all' ? '全部' : cast[a].name}
          </button>
        ))}
      </div>
      <ol className="scroll log">
        {entries.map((e) => (
          <EventRow item={e} key={e.id} />
        ))}
        {!entries.length && <li className="empty">这位居民还没有新的动静。</li>}
      </ol>
    </Modal>
  )
}
export function CaseFile({ s, close }: { s: View; close: () => void }) {
  return (
    <Modal title="案件卷宗" icon={Library} close={close} kind="scene">
      <div className="scroll guide">
        <div className="titleBlock">
          <Portrait who="bird" />
          <div>
            <div className="overline">CASE 01</div>
            <h2>{caseName}</h2>
          </div>
        </div>
        <p>{brief} 赶在这座海港再次天亮之前，弄清去向与动机。没有倒计时或行动上限。</p>
        <h4>一　搜查与询问</h4>
        <p>
          点地图上的地点名搜查，点圆形头像询问。收录的物证会出现在手账，点「出示」并发送，试试让居民改口。
        </p>
        <h4>二　留意碰面</h4>
        <p>
          搜查和询问各用 5
          分钟。点时钟旁的快进键也能推进时间。居民会移动和互通消息，听闻可帮助追问，但不能代替证词。
        </p>
        <h4>三　提交推理</h4>
        <p>
          选择带走夜莺的人、藏匿地和动机，附上三条支持判断的线索。答错可继续调查，收齐十条线索会有额外尾声。
        </p>
        <div className="hintLine">
          <Lightbulb size={16} />
          {s.hint}
        </div>
        <button className="gold full" onClick={close}>
          {s.revision ? '继续调查' : '开始调查'}
          <ChevronRight />
        </button>
      </div>
    </Modal>
  )
}

export function Verdict({
  s,
  close,
  execute,
  busy,
  reset,
}: Base & { execute: Execute; busy: boolean; reset: () => void }) {
  const [who, suspect] = useState<Actor>()
  const [where, locate] = useState<Place>()
  const [why, because] = useState<Motive>()
  const [proof, pick] = useState<ClueId[]>([])
  const [error, fail] = useState('')
  const finished = s.verdict?.solved
  const allowed = who && where && why && proof.length === 3
  const check = async () => {
    if (!who || !where || !why || proof.length !== 3) return
    const result = await execute({ type: 'accuse', suspect: who, location: where, motive: why, proof })
    if (result?.view.verdict && !result.view.verdict.solved) fail(result.view.verdict.text)
  }
  return (
    <Modal title={finished ? '结案档案' : '提交推理'} close={close} kind="verdict" icon={Scale}>
      {finished ? (
        <div className="scroll ending enter">
          <Portrait who="bird" />
          <div className="overline">CASE CLOSED　·　{s.verdict?.perfect ? '完整尾声' : '案件告破'}</div>
          <h2>{s.verdict?.perfect ? '刻在银翼上的名字' : '雾散时，夜莺再唱'}</h2>
          <p>{s.verdict?.text}</p>
          <span>
            调查 {s.tick * 5} 分钟　·　线索 {s.clues.length} / 10　·　推理 {s.attempts} 次
          </span>
          <div className="buttonRow">
            <button className="quiet" onClick={reset}>
              <RotateCcw />
              重新开局
            </button>
            <button className="gold" onClick={close}>
              {s.verdict?.perfect ? '返回小镇' : '补齐线索'}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="scroll claim">
            <h4>谁带走了机械夜莺？</h4>
            <div className="showPeople">
              {actors.map((a) => (
                <button key={a} className={who === a ? 'active' : ''} onClick={() => suspect(a)}>
                  <Portrait who={a} />
                  {cast[a].name}
                </button>
              ))}
            </div>
            <div className="rowDos">
              <label>
                夜莺藏在哪里？
                <select value={where ?? ''} onChange={(e) => locate(e.target.value as Place)}>
                  <option value="">选择地点</option>
                  {locations.map((p) => (
                    <option value={p} key={p}>
                      {places[p].name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                动机是什么？
                <select value={why ?? ''} onChange={(e) => because(e.target.value as Motive)}>
                  <option value="">选择动机</option>
                  {Object.entries(motives).map(([v, t]) => (
                    <option key={v} value={v}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="sectionTitle">
              <h4>用三件线索支持你的推理</h4>
              <small>{proof.length} / 3</small>
            </div>
            <div className="proof">
              {s.clues.map((c) => (
                <button
                  key={c.id}
                  className={proof.includes(c.id) ? 'active' : ''}
                  title={c.text}
                  disabled={proof.length >= 3 && !proof.includes(c.id)}
                  onClick={() =>
                    pick(proof.includes(c.id) ? proof.filter((p) => p !== c.id) : [...proof, c.id])
                  }
                >
                  <Tile index={c.tile} />
                  {c.title}
                  {proof.includes(c.id) && <Check size={15} />}
                </button>
              ))}
            </div>
            {s.clues.length < 3 && (
              <p className="hintLine">
                <Lightbulb size={16} />
                至少需要三条线索。{s.hint}
              </p>
            )}
            {error && (
              <p className="hintLine" role="alert">
                {error}
              </p>
            )}
          </div>
          <div className="modalBottom">
            <button onClick={close} className="quiet">
              继续调查
            </button>
            <button className="gold" onClick={check} disabled={!allowed || busy}>
              <Feather />
              核实推理
            </button>
          </div>
        </>
      )}
    </Modal>
  )
}
