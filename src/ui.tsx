import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react'
import {
  X,
  ChevronRight,
  MapPin,
  Check,
  MessageCircle,
  NotebookPen,
  ScanSearch,
  Hourglass,
  Milestone,
  Radio,
  Flag,
  type LucideIcon,
} from 'lucide-react'
import {
  cast,
  actors,
  places,
  stamp,
  type Actor,
  type Clue,
  type View,
  type EventType,
  type WorldEvent,
} from '../engine/world'

export const DialogNotice = createContext<ReactNode>(null)

export function Portrait({ who, className = '' }: { who: Actor | 'bird'; className?: string }) {
  const index = who === 'bird' ? 5 : cast[who].face
  return (
    <span
      role="img"
      aria-label={who === 'bird' ? '机械夜莺' : cast[who].name}
      className={'portrait ' + className}
      style={{ backgroundPosition: (index % 3) * 50 + '% ' + Math.floor(index / 3) * 100 + '%' }}
    />
  )
}
export function Tile({ index, className = '' }: { index: number; className?: string }) {
  return (
    <span
      className={'tile ' + className}
      aria-hidden
      style={{ backgroundPosition: (index % 3) * 50 + '% ' + Math.floor(index / 3) * 50 + '%' }}
    />
  )
}
export function Modal({
  title,
  children,
  close,
  kind = '',
  icon: Icon,
  sub,
}: {
  title: string
  children: ReactNode
  close: () => void
  kind?: string
  icon?: LucideIcon
  sub?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={'modal ' + kind}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="window">
        <div className="modalHeader">
          <div className="heading">
            {Icon && <Icon size={21} />}
            <h2>{title}</h2>
            {sub && <span>{sub}</span>}
          </div>
          <button aria-label="关闭" onClick={close} className="icon close">
            <X />
          </button>
        </div>
        {useContext(DialogNotice)}
        {children}
      </div>
    </dialog>
  )
}
export function Residents({
  s,
  select,
  list = actors,
}: {
  s: View
  select: (a: Actor) => void
  list?: Actor[]
}) {
  return (
    <div className="residents">
      {list.map((id) => {
        const p = cast[id],
          r = s.agents[id]
        return (
          <button className="resident" key={id} onClick={() => select(id)} aria-label={'询问' + p.name}>
            <span className="frame">
              <Portrait who={id} />
              {s.clues.some((c) => c.id === id) && (
                <span className="check">
                  <Check size={11} strokeWidth={3} />
                </span>
              )}
            </span>
            <span className="who">
              <b>{p.name}</b>
              <small>{p.job}</small>
            </span>
            <span className="where">
              <MapPin size={13} />
              {places[r.location].short}
            </span>
            <ChevronRight size={15} className="go" />
          </button>
        )
      })}
    </div>
  )
}
export const eventIcons: Record<EventType, LucideIcon> = {
  opening: Radio,
  move: MapPin,
  meet: Milestone,
  share: MessageCircle,
  search: ScanSearch,
  reveal: NotebookPen,
  talk: MessageCircle,
  report: Flag,
  wait: Hourglass,
}
export function EventRow({ item }: { item: WorldEvent }) {
  const Icon = eventIcons[item.kind]
  return (
    <li className={'event ' + item.kind}>
      <time>{stamp(item.tick)}</time>
      <i>
        <Icon size={15} />
      </i>
      <span>{item.text}</span>
    </li>
  )
}
export function Caption({ clue }: { clue: Clue }) {
  return (
    <small>
      {actors.includes(clue.id as Actor) ? '证词' : '物证'} · {clue.source} · {stamp(clue.tick)}
    </small>
  )
}
