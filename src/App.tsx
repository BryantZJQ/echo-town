import { createRoot } from 'react-dom/client'
import { useState, useEffect, useRef, type ReactNode } from 'react'
import {
  Map as MapIcon,
  NotebookPen,
  Clock3,
  Scale,
  BrainCircuit,
  Settings,
  Volume2,
  VolumeX,
  BookOpen,
  ChevronRight,
  Lightbulb,
  UsersRound,
  RotateCcw,
  ArrowRight,
  Check,
  ChevronDown,
  CloudMoon,
  Flag,
  ChevronsRight,
  CircleHelp,
  AlertCircle,
  Search,
  FileText,
} from 'lucide-react'
import {
  type Action,
  type Actor,
  type View,
  type Place,
  type ClueId,
  type SessionInfo,
  stamp,
  dateAt,
  brief,
  caseName,
} from '../engine/world'
import { boot, turn, portable, ApiError, get, save, forget, storageAvailable } from './client'
import { DialogNotice, Modal, Portrait, Residents } from './ui'
import { TownMap } from './Map'
import { Interview, Scene, type Execute } from './Interview'
import { Journal, Timeline, Verdict, CaseFile } from './Journal'
import { Observe } from './Observe'
import { toggleSea } from './sound'

type Panel =
  | 'guide'
  | 'journal'
  | 'timeline'
  | 'verdict'
  | 'observe'
  | 'wait'
  | 'settings'
  | 'reset'
  | 'hint'
  | 'people'
  | { ask: Actor; first?: ClueId }
  | { scene: Place }
  | { observe: Actor }
const modelPref = 'echo.pref'
function Beacon() {
  return (
    <svg viewBox="0 0 54 58" aria-hidden className="beacon">
      <g fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" strokeLinecap="round">
        <path d="M7 41A23 23 0 0 1 24 6M30 6A23 23 0 0 1 47 41M16 42l5-2 6 2 6-2 5 2M8 45q4 3 9 0t10 0 10 0 9 0M15 50q4-3 8 0t9 0 8 0M23 54l4 1 4-1" />
        <path d="M20 39l3-19h8l3 19M20 20h14M22 18v-5h10v5M20 13l7-6 7 6M27 7V2M22 29l10-5M21 36l12-6M11 13l8 3m-11 5 10-2M43 13l-8 3m11 5-10-2" />
      </g>
      <path fill="currentColor" d="M25 14h4v5h-4zM22 22h9l1 3-11 5zM21 36l12-6 1 9H20z" />
    </svg>
  )
}
function App() {
  const [s, set] = useState<View>(),
    [info, status] = useState<SessionInfo>(),
    [panel, open] = useState<Panel>(),
    [err, error] = useState(''),
    [toast, tell] = useState('')
  const [busy, work] = useState(false),
    [online, choose] = useState(get(modelPref) !== 'local'),
    [audio, sound] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const lock = useRef(false)
  const note = (str: string) => {
    clearTimeout(timer.current)
    tell(str)
    timer.current = setTimeout(() => tell(''), 3600)
  }
  const load = async (reset = false) => {
    try {
      error('')
      const { view, info } = await boot(reset)
      if (reset && s) forget('notes.' + s.id)
      status(info)
      set(view)
      open(undefined)
      if (!storageAvailable) note('当前浏览器不允许保存，请保持页面打开。')
    } catch {
      error('没有读到小镇的存档。请检查本地服务后重试。')
    }
  }
  useEffect(() => {
    void load()
    return () => clearTimeout(timer.current)
  }, [])
  if (!s || !info)
    return (
      <main className="loading">
        <Beacon />
        <h2>回声镇</h2>
        <p>{err || '正在点亮街灯…'}</p>
        {err && (
          <button className="gold" onClick={() => load()}>
            重新连接
          </button>
        )}
      </main>
    )
  const mode = info.available && online ? 'deepseek' : 'local'
  const execute: Execute = async (action: Action) => {
    if (lock.current) return
    lock.current = true
    work(true)
    error('')
    try {
      const result = await turn(s, action)
      set(result.view)
      if (result.answer?.mode === 'fallback')
        error((result.view.audit.at(-1)?.reason ?? '模型不可用') + '，已使用本地台词。')
      if (result.newClue) note('已收录 · ' + result.newClue.title)
      if (action.type === 'wait') note('时间已推进 ' + action.steps * 5 + ' 分钟')
      if (!s.verdict?.perfect && result.view.verdict?.perfect) open('verdict')
      return result
    } catch (e) {
      if (e instanceof ApiError && [409, 404].includes(e.status)) {
        await load()
        note('已同步新的存档，请重新操作。')
      } else error(e instanceof ApiError ? e.message : '连接中断。请重新载入存档后再试。')
      return undefined
    } finally {
      work(false)
      lock.current = false
    }
  }
  const close = () => {
    if (!busy) {
      open(undefined)
      error('')
    }
  }
  const ask = (a: Actor, first?: ClueId) => open({ ask: a, first })
  const visit = (id: Place) => open({ scene: id })
  const solved = s.verdict?.solved
  const props = { s, close, execute, busy }
  const active = (name: Panel) => (panel === name ? 'active' : '')
  const title = solved ? '结案档案' : '提交推理'
  const swapAudio = async () => {
    try {
      await toggleSea(!audio)
      sound(!audio)
      note(audio ? '海浪声已关闭' : '海浪声已开启')
    } catch {
      note('浏览器暂时不能播放环境音。')
    }
  }
  let modal: ReactNode = null
  if (typeof panel === 'object') {
    if ('scene' in panel) modal = <Scene {...props} id={panel.scene} ask={ask} />
    if ('ask' in panel)
      modal = (
        <Interview
          {...props}
          id={panel.ask}
          first={panel.first}
          mode={mode}
          inspect={() => open({ observe: panel.ask })}
        />
      )
  }
  if (panel === 'observe' || (typeof panel === 'object' && 'observe' in panel))
    modal = (
      <Observe
        {...props}
        who={typeof panel === 'object' ? panel.observe : undefined}
        ask={ask}
        info={info}
        mode={mode}
      />
    )
  if (panel === 'journal') modal = <Journal {...props} ask={ask} accuse={() => open('verdict')} />
  if (panel === 'timeline') modal = <Timeline {...props} />
  if (panel === 'guide') modal = <CaseFile {...props} />
  if (panel === 'people')
    modal = (
      <Modal title="小镇居民" icon={UsersRound} close={close} kind="scene">
        <div className="scroll guide">
          <Residents s={s} select={ask} />
        </div>
      </Modal>
    )
  if (panel === 'verdict') modal = <Verdict {...props} reset={() => open('reset')} />
  if (panel === 'hint')
    modal = (
      <Modal title="下一步提示" icon={Lightbulb} close={close}>
        <div className="guide scroll">
          <p>{s.hint}</p>
          <div className="buttonRow">
            <button className="quiet" onClick={() => open('guide')}>
              查看玩法
            </button>
            <button className="gold" onClick={close}>
              继续调查
            </button>
          </div>
        </div>
      </Modal>
    )
  if (panel === 'wait')
    modal = (
      <Modal title="推进时间" icon={Clock3} close={close}>
        <div className="guide scroll">
          <div className="bigTime">
            <CloudMoon />
            {stamp(s.tick)}
            <span>{dateAt(s.tick)}</span>
          </div>
          <p>居民会按各自的计划出门，碰面时可能交换消息。等待不会消耗模型额度。</p>
          {([1, 3, 6] as const).map((n) => (
            <button
              key={n}
              className="timeOpt"
              disabled={busy}
              onClick={async () => {
                if (await execute({ type: 'wait', steps: n })) close()
              }}
            >
              <ChevronsRight size={18} />
              {n * 5} 分钟后
              <span>
                {stamp(s.tick + n)}
                <ArrowRight size={16} />
              </span>
            </button>
          ))}
        </div>
      </Modal>
    )
  if (panel === 'settings')
    modal = (
      <Modal title="设置" icon={Settings} close={close}>
        <div className="guide scroll settings">
          <h4>居民对话</h4>
          <div className="switch">
            <button
              className={mode === 'local' ? 'active' : ''}
              onClick={() => {
                choose(false)
                save(modelPref, 'local')
              }}
            >
              本地模式
            </button>
            <button
              disabled={!info.available}
              className={mode === 'deepseek' ? 'active' : ''}
              onClick={() => {
                choose(true)
                save(modelPref, 'deepseek')
              }}
            >
              DeepSeek
            </button>
          </div>
          <p>
            {portable
              ? '这是可离线游玩的独立版本。运行本地服务并配置密钥，可开启 DeepSeek 角色对话。'
              : !info.available
                ? '未配置 DEEPSEEK_API_KEY，当前提供完整的本地案件。'
                : mode === 'deepseek'
                  ? '问话时，' +
                    info.model +
                    ' 会收到本次提问、角色最近三轮交谈、相关记忆与台词摘要。居民通话只带各自的情境、听闻和可选消息。问话最多请求一次，通话最多两次。按用量计费，请勿输入敏感信息。'
                  : '使用本地规则选择台词，无需联网。'}
          </p>
          <button className="pref" onClick={swapAudio}>
            {audio ? <Volume2 /> : <VolumeX />}海浪环境音<span>{audio ? '开启' : '关闭'}</span>
          </button>
          <button className="pref" onClick={() => open('guide')}>
            <CircleHelp />
            游戏说明
            <ChevronRight />
          </button>
          <button className="pref" onClick={() => open('reset')}>
            <RotateCcw />
            重新开局
            <ChevronRight />
          </button>
          <small>
            回声镇 1.0　·　{!storageAvailable ? '临时会话' : portable ? '浏览器本机存档' : '本机 SQLite 存档'}
            　·　第 {s.revision} 次行动
          </small>
        </div>
      </Modal>
    )
  if (panel === 'reset')
    modal = (
      <Modal title="重新开局？" icon={RotateCcw} close={close}>
        <div className="guide scroll">
          <p>将清除本局的询问记录、手账和居民记忆，回到 20:40。此操作无法撤销。</p>
          <div className="buttonRow">
            <button className="quiet" onClick={close}>
              取消
            </button>
            <button
              className="gold"
              disabled={busy}
              onClick={async () => {
                work(true)
                await load(true)
                work(false)
              }}
            >
              重新开局
            </button>
          </div>
        </div>
      </Modal>
    )
  return (
    <div className="shell">
      <header className="mast">
        <div className="brand">
          <Beacon />
          <div>
            <h1>回声镇</h1>
            <span>ECHO TOWN</span>
          </div>
        </div>
        <nav>
          <button onClick={close} className={panel ? '' : 'active'}>
            <MapIcon />
            小镇地图
          </button>
          <button className={active('journal')} onClick={() => open('journal')}>
            <NotebookPen />
            线索手账{s.clues.length > 0 && <span className="counter">{s.clues.length}</span>}
          </button>
          <button className={active('timeline')} onClick={() => open('timeline')}>
            <Clock3 />
            时间线
          </button>
        </nav>
        <div className="utils">
          <button aria-label="智能体观察室" className="lab" onClick={() => open('observe')}>
            <BrainCircuit size={18} />
            <span>智能体观察室</span>
          </button>
          <i />
          <button className="icon help" aria-label="游戏说明" title="游戏说明" onClick={() => open('guide')}>
            <CircleHelp />
          </button>
          <button
            className="icon audio"
            onClick={swapAudio}
            title={audio ? '关闭海浪声' : '开启海浪声'}
            aria-label={audio ? '关闭海浪声' : '开启海浪声'}
          >
            {audio ? <Volume2 /> : <VolumeX />}
          </button>
          <button className="icon" title="设置" aria-label="设置" onClick={() => open('settings')}>
            <Settings />
          </button>
        </div>
      </header>
      <main className="board">
        <TownMap s={s} ask={ask} visit={visit} wait={() => open('wait')} timeline={() => open('timeline')} />
        <aside className="dossier">
          <div className="sideScroll">
            <div className="case">
              <Portrait who="bird" className="feature" />
              <button aria-label="查看案件卷宗" className="caseLink" onClick={() => open('guide')}>
                <span className="overline">
                  <BookOpen size={15} />
                  案件卷宗 <em>№ 01</em>
                </span>
                <h2>
                  {caseName}
                  <ChevronRight size={17} />
                </h2>
              </button>
              <p>{solved ? '机械夜莺回到了展厅。打开结案档案，回顾这段雾夜往事。' : brief}</p>
            </div>
            <button className="progress" aria-label="打开线索手账" onClick={() => open('journal')}>
              <span>
                <Search size={15} />
                调查进度{' '}
                <strong>
                  {s.clues.length} <span>/ 10</span>
                </strong>
                <ChevronRight size={14} />
              </span>
              <span className="bar">
                {Array.from({ length: 10 }, (_, i) => (
                  <i key={i} className={i < s.clues.length ? 'on' : ''} />
                ))}
              </span>
            </button>
            <section className="local">
              <div className="sectionTitle">
                <h3>
                  <UsersRound size={18} />
                  小镇居民
                </h3>
                <button className="status" onClick={() => open('settings')}>
                  <i className={mode} />
                  {mode === 'deepseek' ? 'DeepSeek' : '本地模式'}
                  <ChevronDown size={13} />
                </button>
              </div>
              <Residents s={s} select={ask} />
            </section>
          </div>
          <div className="actions">
            <button
              className="quiet hint"
              aria-label="下一步提示"
              title="下一步提示"
              onClick={() => open('hint')}
            >
              <Lightbulb />
            </button>
            <button className="gold" onClick={() => open('verdict')}>
              {solved ? <Flag /> : <Scale />}
              {title}
            </button>
          </div>
        </aside>
      </main>
      <div className="mobile">
        <button onClick={() => open('guide')}>
          <FileText />
          卷宗
        </button>
        <button onClick={() => open('people')}>
          <UsersRound />
          居民
        </button>
        <button onClick={() => open('journal')}>
          <NotebookPen />
          手账 {s.clues.length}
        </button>
        <button onClick={() => open('timeline')}>
          <Clock3 />
          动态
        </button>
        <button onClick={() => open('verdict')}>
          <Scale />
          推理
        </button>
      </div>
      <DialogNotice.Provider
        value={
          err ? (
            <button role="alert" className="inlineWarn" onClick={() => error('')}>
              <AlertCircle size={17} />
              {err}
            </button>
          ) : null
        }
      >
        {modal}
      </DialogNotice.Provider>
      {!panel && toast && (
        <div className="toast" role="status">
          <Check size={17} />
          {toast}
        </div>
      )}
      {err && !panel && (
        <button onClick={() => error('')} className="toast warn">
          <AlertCircle size={17} />
          {err}
        </button>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
