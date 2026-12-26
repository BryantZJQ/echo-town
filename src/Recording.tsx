import { useState } from 'react'
import { ArrowLeft, ArrowRight, Archive, Clock3, Cpu } from 'lucide-react'
import sample from '../assets/example-trace.json'
import { cast, type Actor, stamp } from '../engine/world'
import { Portrait } from './ui'

// The archived transcript is bundled with the client. No live actions or sessions are attached.
export function Recording({ back }: { back: () => void }) {
  const [index, set] = useState(0)
  const steps = sample.captured.flatMap((x) => {
    if (x.trace)
      return [
        {
          actor: x.trace.actor,
          model: x.trace.model,
          ms: x.trace.ms,
          tick: x.trace.tick,
          action: x.trace.selected,
          input: x.question!,
          output: x.answer!,
          tokens: x.trace.inputTokens + x.trace.outputTokens,
          memory: x.trace.recalled.join('、'),
          gate: x.trace.gate,
        },
      ]
    return x.lines!.map((line, i) => ({
      actor: line.actor,
      model: line.model,
      ms: line.ms,
      tick: x.tick!,
      action: i ? '接听并回应' : '主动拨号',
      input: i
        ? cast[x.lines![0].actor as Actor].name + '说「' + x.lines![0].content + '」'
        : '自行选择联系对象和愿意分享的消息。',
      output: line.content,
      tokens: line.tokens,
      memory: line.label,
      gate: cast[line.listener as Actor].name + (line.shared ? '新增一条听闻' : '没有新增听闻'),
    }))
  })
  const current = steps[index],
    person = current.actor as Actor
  return (
    <div className="scroll compare recording">
      <div className="sectionTitle">
        <button className="textBtn" onClick={back}>
          <ArrowLeft size={16} />
          返回观察室
        </button>
        <small>
          <Archive size={14} />
          样例回放 · 本次不调用模型
        </small>
      </div>
      <h2>DeepSeek 实录</h2>
      <p>来自一次独立存档的真实对话与居民通话。以下内容均为当时的记录，和当前案件进度无关。</p>
      <div className="recordSteps">
        {['闲谈', '案情问答', '拨出电话', '接听电话'].map((name, i) => (
          <button key={name} aria-pressed={index === i} onClick={() => set(i)}>
            <span>0{i + 1}</span>
            {name}
          </button>
        ))}
      </div>
      <section className="exhibit enter" key={index} aria-live="polite">
        <div className="heading">
          <Portrait who={person} />
          <div>
            <h3>
              {cast[person].name} · {current.action}
            </h3>
            <small>
              {stamp(current.tick)}　{cast[person].job}
            </small>
          </div>
        </div>
        <p>{current.input}</p>
        <blockquote>{current.output}</blockquote>
        <div className="recordDetails">
          <span>
            {index > 1 ? '传递话题' : '召回记忆'}　{current.memory}
          </span>
          <span>{current.gate}</span>
        </div>
      </section>
      <div className="recordDetails">
        <span>
          <Cpu size={15} />
          {current.model}
        </span>
        <span>
          <Clock3 size={14} />
          {current.ms} ms
        </span>
        <span>{current.tokens} Token</span>
        <button className="textBtn" onClick={() => set((index + 1) % steps.length)}>
          {index === steps.length - 1 ? '回到开头' : '下一条'}
          <ArrowRight size={15} />
        </button>
      </div>
      <p className="explain">
        {
          [
            '这次闲谈由模型生成，经过内容校验后直接显示，不增加证据。',
            '模型选定回答方向并补充语气。停电时的行动由可公开的剧本提供。',
            '来电人从自己可用的联系人和记忆中做出选择。引擎只转交选中的话题，不发送侦探私聊。',
            '接听人独立做出选择。通话双方各用一次模型请求，新的听闻能影响后续问话。',
          ][index]
        }
      </p>
    </div>
  )
}
