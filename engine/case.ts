import { actors, cast, places, type Action, type Actor, type Clue, type ClueId, type Verdict } from './world'

type Finding = Omit<Clue, 'id' | 'tick' | 'source'>
export const findings: Record<ClueId, Finding> = {
  museum: {
    title: '展锁上的蓝痕',
    tile: 0,
    text: '展柜的三角锁孔完好，边缘有一道新鲜的钴蓝色划痕。像是钥匙上的漆。',
  },
  cafe: {
    title: '一杯没喝完的咖啡',
    tile: 1,
    text: '最后一张收据写着「沈先生，20:18」。杯子旁有一张字条背面的压痕，依稀可辨「明早启运」。',
  },
  clock: {
    title: '定时报鸣的滚筒',
    tile: 2,
    text: '报时机芯有自动档。半点的销钉预先插好了，哪怕工坊无人，钟也会准时响。',
  },
  light: {
    title: '守塔日志',
    tile: 3,
    text: '20:30 镇上熄灯，20:32 备用灯恢复旋转，20:35 全镇复电。守塔人画了条从博物馆通向码头的虚线。',
  },
  pier: {
    title: '会唱歌的货箱',
    tile: 4,
    text: '蓝锚标记的七号箱内传出机械夜莺独有的三声颤音。箱盖锁住，箱角残留一小块新鲜蓝漆。',
  },
  lin: {
    title: '唯一的蓝钥匙',
    tile: 5,
    text: '馆长保管的主钥匙仍有完好的封蜡。唯一一枚涂蓝漆的维修钥匙，今晚由沈砚签领，尚未归还。',
  },
  qiao: {
    title: '窗边的目击者',
    tile: 1,
    text: '乔雨认出沈砚在 20:25 匆匆离店，走进博物馆的侧门。她还看见他把一封紫色火漆的信攥在手里。',
  },
  shen: {
    title: '被抹去的落款',
    tile: 6,
    text: '旧翼图上署名「沈素琴」。沈砚说那是母亲亲手做的第一只鸟。他只求她的名字别被磨掉，从没想过卖钱。',
  },
  fang: {
    title: '灯束里的身影',
    tile: 8,
    text: '方远山从望远镜里看见沈砚在 20:33 抱着会反光的鸟形物，掀起码头七号箱的盖子。',
  },
  ye: {
    title: '紫封转让信',
    tile: 7,
    text: '信使留着发信底稿。明早机械夜莺将交给藏家，交付前须磨掉底座的制作者姓名。工坊收件人签的是沈砚。',
  },
}
export function collect(id: ClueId, tick: number): Clue {
  return {
    id,
    tick,
    ...findings[id],
    source: actors.includes(id as Actor) ? cast[id as Actor].name : places[id as keyof typeof places].name,
  }
}

/** Only a matching exhibit or an acquired memory can open a protected testimony. */
export const testimony: Record<
  Actor,
  { keys: ClueId[]; hint: string; reply: string; keyword: RegExp; secret: string }
> = {
  lin: {
    keys: ['museum', 'qiao'],
    hint: '把展锁的痕迹交给林见秋辨认。',
    reply: '您看，主钥匙上的蜡还没破。备用的只有那枚蓝色维修钥匙。沈砚今晚签走了，登记簿上没写归还时间。',
    keyword: /钥匙|蓝|维修|三角|展锁|谁拿|谁领/,
    secret: '钥匙的借用记录',
  },
  qiao: {
    keys: ['cafe', 'lin', 'ye'],
    hint: '拿咖啡馆的收据问问乔雨。',
    reply:
      '我没敢说，是怕冤枉他。20:25，沈砚捏着一封紫色火漆的信从我这儿出去，径直进了博物馆侧门。我从窗边看得清清楚楚。',
    keyword: /沈|钟表|收据|客人|信|侧门|看见|看到/,
    secret: '窗外的去向',
  },
  shen: {
    keys: ['ye'],
    hint: '把信使手中的转让条款出示给沈砚。',
    reply:
      '你都看到了……这是当年的翼图，沈素琴，是我母亲。那只鸟的歌是她写给我的。钱？我只想保住底座上她的名字。',
    keyword: /信|母亲|谁做|落款|名字|署名|动机|为什么|转让|磨掉/,
    secret: '旧图纸的落款',
  },
  fang: {
    keys: ['light', 'pier'],
    hint: '给方远山看守塔日志或码头的发现。',
    reply:
      '航海钟指着 20:33。备用灯扫到栈桥，我拿望远镜认出了沈砚。他抱着一只泛银光的鸟，正把它放进蓝锚七号箱。',
    keyword: /看|光|过|码头|货箱|沈|目击|身影|日志/,
    secret: '灯束扫过的那一刻',
  },
  ye: {
    keys: ['cafe', 'qiao', 'pier'],
    hint: '把咖啡馆的收据或货箱的发现拿给叶澜。',
    reply: '好吧，这是紫封信的发信底稿。藏家明早来取鸟，偏要先把做鸟人的名字磨掉。今晚我亲手把信交给了沈砚。',
    keyword: /信|磨|收据|启运|转让|送|信封|署名|底稿/,
    secret: '最后一封信的内容',
  },
}

export function nextHint(owned: ClueId[]) {
  if (!owned.length) return '从回声博物馆的空展柜查起，或先听听居民们的说法。'
  if (!owned.includes('lin') && owned.includes('museum')) return testimony.lin.hint
  if (!owned.includes('fang') && (owned.includes('light') || owned.includes('pier')))
    return testimony.fang.hint
  if (!owned.includes('ye') && (owned.includes('cafe') || owned.includes('pier'))) return testimony.ye.hint
  if (!owned.includes('shen') && owned.includes('ye')) return testimony.shen.hint
  if (!owned.includes('museum')) return '去博物馆看看展柜是怎么打开的。'
  if (!owned.includes('pier')) return '到旧港码头查一查待运的货物。'
  if (!owned.includes('qiao') && owned.includes('cafe')) return testimony.qiao.hint
  if (owned.length < 10) return '可以尝试提交推理。想了解完整故事，还可以搜查其他地点、核对剩余证词。'
  return '所有线索均已收录。选择能说明人物、去向、动机的证据，提交你的推理。'
}

export function judge(a: Extract<Action, { type: 'accuse' }>, clues: Clue[]): Verdict {
  const proof = new Set(a.proof)
  const fail = (text: string): Verdict => ({ solved: false, perfect: false, text })
  if (proof.size !== 3 || [...proof].some((id) => !clues.some((c) => c.id === id)))
    return fail('请选择三件已经收录的不同线索。')
  if (!(['lin', 'qiao', 'fang'] as const).some((id) => proof.has(id)))
    return fail('还需要能把具体人物和今夜的行动联系起来的证词。')
  if (!(proof.has('pier') || proof.has('fang'))) return fail('这组证据没能说明夜莺的去向。再看看港边的线索。')
  if (!(proof.has('ye') || proof.has('shen'))) return fail('缺少能解释动机的材料。留意转让信和旧翼图。')
  if (a.suspect !== 'shen' || a.location !== 'pier' || a.motive !== 'signature')
    return fail('假设和镇上的证据有冲突。重新核对借用记录、港边的动静和交付条款，再试一次。')
  const perfect = clues.length === 10
  return {
    solved: true,
    perfect,
    text:
      '半点钟声如常响起，钟楼却空无一人。沈砚趁停电用蓝钥匙打开了展柜，把夜莺藏进旧港的七号箱。他想赶在清晨交付前保住母亲沈素琴的落款。' +
      (perfect
        ? '所有证词相互印证。次年春天，博物馆重新开馆，正门下挂着一块小小的铜牌——「机械夜莺，沈素琴制」。'
        : '夜莺回到了展厅，转让暂缓。至于那位工匠的故事，镇上还有人愿意告诉你。'),
  }
}
