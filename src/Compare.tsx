import { useState, useEffect } from 'react'
import { ArrowLeft, ArrowRight, FlaskConical, Lock, Unlock, Phone, Check, Minus } from 'lucide-react'
import { cast } from '../engine/world'
import type { Experiment, Receiver } from '../engine/experiment'
import { experiment } from './client'
import { Portrait } from './ui'

export function Compare({ back }: { back: () => void }) {
  const [actor, subject] = useState<Receiver>('fang')
  const [trust, befriend] = useState(true),
    [follow, probe] = useState(true)
  const [data, set] = useState<Experiment>()
  const [failed, fail] = useState(false)
  useEffect(() => {
    let current = true
    fail(false)
    experiment(actor, trust, follow)
      .then((x) => {
        if (current) set(x)
      })
      .catch(() => {
        if (current) fail(true)
      })
    return () => {
      current = false
    }
  }, [actor, trust, follow])

  return (
    <div className="scroll compare">
      <div className="sectionTitle">
        <button className="textBtn" onClick={back}>
          <ArrowLeft size={16} />
          返回观察室
        </button>
        <small>
          <FlaskConical size={14} />
          独立模拟 · 不读写存档 · 零模型调用
        </small>
      </div>
      <h2>一通电话，能改变证词吗？</h2>
      <p>两条时间线里，来电人、接听人和提问完全相同。唯一的区别是来电人有没有分享消息。</p>
      <div className="conditions">
        <label>
          来电人和接听人
          <select aria-label="实验人物" value={actor} onChange={(e) => subject(e.target.value as Receiver)}>
            <option value="fang">叶澜 → 方远山</option>
            <option value="ye">乔雨 → 叶澜</option>
          </select>
        </label>
        <label>
          与侦探的关系
          <select
            aria-label="信任条件"
            value={Number(trust)}
            onChange={(e) => befriend(e.target.value === '1')}
          >
            <option value="1">打过招呼 · 信任 1</option>
            <option value="0">素未谋面 · 信任 0</option>
          </select>
        </label>
        <label>
          侦探的提问
          <select
            aria-label="提问条件"
            value={Number(follow)}
            onChange={(e) => probe(e.target.value === '1')}
          >
            <option value="1">追问关键细节</option>
            <option value="0">只聊日常</option>
          </select>
        </label>
      </div>
      {failed ? (
        <p role="alert">暂时无法运行实验，请返回观察室重试。</p>
      ) : !data ? (
        <p>正在模拟两条时间线…</p>
      ) : (
        <>
          <div className="compScene">
            <div>
              <Portrait who={data.sender} />
              <ArrowRight size={16} />
              <Portrait who={data.receiver} />
            </div>
            <div>
              <small>
                20:45　
                <Phone size={12} />　{cast[data.sender].name}致电{cast[data.receiver].name}　·　{data.fact}
              </small>
              <p>20:50　侦探问「{data.text}」</p>
            </div>
          </div>
          <div className="branches" aria-live="polite">
            {[data.silent, data.shared].map((b, i) => (
              <section key={i} className={b.unlocked ? 'unlocked' : ''}>
                <small>{i ? 'B　/　透露消息' : 'A　/　保留消息'}</small>
                <h3>
                  {b.unlocked ? <Unlock /> : <Lock />}
                  {b.unlocked ? '愿意出示证词' : '未出示证词'}
                </h3>
                <div className="criteria">
                  <span>{b.received ? <Check /> : <Minus />}收到消息</span>
                  <span>{b.recalled ? <Check /> : <Minus />}检索到消息</span>
                  <span>{b.trust > 0 ? <Check /> : <Minus />}信任侦探</span>
                </div>
                <p>{b.gate}</p>
              </section>
            ))}
          </div>
          <p className="conclusion">
            {data.shared.unlocked
              ? '此时，来电带来的消息改变了回答。试着把信任调为 0 或只聊日常，观察差异。'
              : !data.shared.trust
                ? '即使听过消息，居民也不愿向陌生人作证。试试先打个招呼。'
                : '接听人有了新记忆，但侦探还没问到关键处。试试追问细节。'}
          </p>
        </>
      )}
    </div>
  )
}
