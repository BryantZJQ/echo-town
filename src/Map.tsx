import { useRef, useState, useEffect, type PointerEvent as ReactPointer, type CSSProperties } from 'react'
import {
  Landmark,
  Coffee,
  Anchor,
  Clock3,
  Telescope,
  ChevronsRight,
  MoonStar,
  ChevronRight,
  Check,
  Maximize,
  Plus,
  Minus,
  Pin,
  MapPin,
  Move,
  RotateCcw,
} from 'lucide-react'
import {
  cast,
  places,
  locations,
  actors,
  stamp,
  dateAt,
  type Actor,
  type Place,
  type View,
} from '../engine/world'
import { Portrait, eventIcons } from './ui'

const symbols = { museum: Landmark, cafe: Coffee, clock: Clock3, light: Telescope, pier: Anchor }
type Props = {
  s: View
  ask: (a: Actor) => void
  visit: (p: Place) => void
  wait: () => void
  timeline: () => void
}
export function TownMap({ s, ask, visit, wait, timeline }: Props) {
  const [zoom, setZoom] = useState(1)
  const [markers, setMarkers] = useState(true)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const drag = useRef({ x: 0, y: 0, held: false })
  const viewport = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 1, h: 1 })
  useEffect(() => {
    const observer = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect
      setBox({ w: width, h: height })
    })
    observer.observe(viewport.current!)
    return () => observer.disconnect()
  }, [])
  const portrait = box.w / box.h < 0.92
  const ratio = portrait ? 9 / 16 : 1.5
  const w = Math.max(box.w, Math.min(box.h * ratio, box.w * 1.08)) * zoom
  const h = Math.max(box.h, Math.min(box.w / ratio, box.h * 1.17)) * zoom
  const limit = (value: number, size: number, full: number) =>
    Math.max((size - full) / 2, Math.min((full - size) / 2, value))
  const dx = limit(offset.x, box.w, w),
    dy = limit(offset.y, box.h, h)
  function begin(e: ReactPointer<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest('button') || zoom <= 1) return
    drag.current = { x: e.clientX - dx, y: e.clientY - dy, held: true }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function change(z: number) {
    setZoom(z)
    if (z === 1) setOffset({ x: 0, y: 0 })
  }
  const news = [...s.events].reverse().find((e) => e.kind !== 'wait')!
  const NewsIcon = eventIcons[news.kind]
  return (
    <section className="town" aria-label="回声镇地图" ref={viewport}>
      <div
        className={'mapPan' + (zoom > 1 ? ' zoomed' : '')}
        onPointerDown={begin}
        onPointerMove={(e) => {
          if (drag.current.held) setOffset({ x: e.clientX - drag.current.x, y: e.clientY - drag.current.y })
        }}
        onLostPointerCapture={() => (drag.current.held = false)}
        onPointerUp={() => (drag.current.held = false)}
      >
        <div
          className="canvas"
          style={{
            width: w,
            height: h,
            transform: 'translate(calc(-50% + ' + dx + 'px),calc(-50% + ' + dy + 'px))',
          }}
        >
          <div className={'picture' + (portrait ? ' vertical' : '')} />
          <div className="water" />
          <div className="lights">
            {Array.from({ length: 22 }, (_, i) => (
              <i
                key={i}
                style={{
                  left: ((i * 37) % 96) + 2 + '%',
                  top: 30 + ((i * 31) % 64) + '%',
                  animationDelay: -i * 1.95 + 's',
                }}
              />
            ))}
          </div>
          {markers &&
            locations.map((id) => {
              const p = places[id],
                Icon = symbols[id],
                searched = s.clues.some((c) => c.id === id)
              const occupants = actors.filter((a) => s.agents[a].location === id)
              const [x, y] = portrait
                ? { museum: [54, 32], cafe: [25, 63], pier: [73, 69], clock: [81, 46], light: [18, 33] }[id]
                : [p.x, p.y]
              return (
                <div className={'site place-' + id} key={id} style={{ left: x + '%', top: y + '%' }}>
                  <div className="occupants">
                    {occupants.map((a) => (
                      <button
                        className="pin"
                        key={a}
                        aria-label={'与' + cast[a].name + '交谈'}
                        style={{ '--person': cast[a].color } as CSSProperties}
                        onClick={() => ask(a)}
                        title={cast[a].name + ' · ' + cast[a].job}
                      >
                        <Portrait who={a} />
                        {s.clues.some((c) => c.id === a) && (
                          <span className="check">
                            <Check size={12} strokeWidth={3} />
                          </span>
                        )}
                        <span className="pinTip">{cast[a].name}</span>
                      </button>
                    ))}
                  </div>
                  <button
                    className={'label' + (searched ? ' visited' : '')}
                    onClick={() => visit(id)}
                    aria-label={'调查' + p.name}
                  >
                    {searched ? <Check size={14} /> : <Icon size={15} />}
                    <span>{p.name}</span>
                    {!s.revision && id === 'museum' && <i className="new" />}
                  </button>
                </div>
              )
            })}
        </div>
      </div>
      <div className="shade" />
      <div className="mapTime glass">
        <MoonStar className="moon" strokeWidth={1.45} size={25} />
        <div>
          <b>{stamp(s.tick)}</b>
          <small>{dateAt(s.tick)} · 薄雾</small>
        </div>
        <button onClick={wait} aria-label="推进时间" title="推进时间">
          <ChevronsRight size={21} />
        </button>
      </div>
      <button
        className="glass hideMap"
        title={markers ? '隐藏地图标记' : '显示地图标记'}
        aria-label={markers ? '隐藏地图标记' : '显示地图标记'}
        onClick={() => {
          setMarkers(!markers)
          if (!markers) change(1)
        }}
      >
        {markers ? <MapPin size={18} /> : <Pin size={18} />}
      </button>
      <div className="mapControls glass">
        <button
          aria-label="放大地图"
          title="放大地图"
          disabled={zoom >= 2}
          onClick={() => change(zoom + 0.25)}
        >
          <Plus />
        </button>
        <button
          aria-label="缩小地图"
          title="缩小地图"
          disabled={zoom <= 1}
          onClick={() => change(zoom - 0.25)}
        >
          <Minus />
        </button>
        <button
          aria-label="复位地图"
          title="复位地图"
          onClick={() => {
            change(1)
            setMarkers(true)
          }}
        >
          {zoom > 1 ? <RotateCcw /> : <Maximize />}
        </button>
      </div>
      {zoom > 1 && (
        <div className="dragInfo">
          <Move size={12} />
          拖动地图
        </div>
      )}
      <button className="news glass" onClick={timeline} aria-label="查看小镇动态">
        <span className="newsTag">
          <NewsIcon size={15} />
          小镇动态
        </span>
        <span className="newsText" key={news.id}>
          {s.revision ? news.text : '点击地点搜查现场，点击头像询问居民。'}
        </span>
        <ChevronRight size={16} />
      </button>
    </section>
  )
}
