import { test, expect, type Page } from '@playwright/test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const portable = pathToFileURL(resolve('dist/EchoTown.html')).href
const btn = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const close = async (p: Page) =>
  p.getByRole('dialog').getByRole('button', { name: '关闭', exact: true }).click()
async function search(p: Page, place: string, object: string) {
  await btn(p, '调查' + place).click()
  await p
    .getByRole('dialog')
    .getByRole('button', { name: new RegExp('搜查' + object) })
    .click()
  await expect(p.locator('.found')).toBeVisible()
  await close(p)
}
async function present(p: Page, name: string, title: string) {
  await btn(p, '与' + name + '交谈').click()
  await btn(p, '出示线索').click()
  await p.locator('.pickLine').filter({ hasText: title }).click()
  await btn(p, '发送问题').click()
  await expect(p.locator('.earned').last()).toBeVisible()
  await close(p)
}
async function ask(p: Page, text: string) {
  await p.getByLabel('输入问题').fill(text)
  await btn(p, '发送问题').click()
  await expect(p.getByLabel('输入问题')).toHaveValue('')
}

for (const [name, url] of [
  ['SQLite', '/'],
  ['single HTML', portable],
]) {
  test('Full investigation, wrong theory, recovery and ending · ' + name, async ({ page: p }) => {
    const errors: string[] = [],
      external: string[] = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('request', (r) => {
      if (r.url().startsWith('http') && !r.url().startsWith('http://127.0.0.1:14328/')) external.push(r.url())
    })
    await p.goto(url)
    await search(p, '回声博物馆', '空展柜')
    await present(p, '林见秋', '展锁上的蓝痕')
    await search(p, '旧港码头', '待运货箱')
    await present(p, '叶澜', '会唱歌的货箱')
    await present(p, '沈砚', '紫封转让信')
    await btn(p, '打开线索手账').click()
    await btn(p, '笔记').click()
    await p.getByLabel('调查笔记').fill('最后一班船。')
    await p.reload()
    await btn(p, '打开线索手账').click()
    await btn(p, '笔记').click()
    await expect(p.getByLabel('调查笔记')).toHaveValue('最后一班船。')
    await close(p)
    await btn(p, '提交推理').click()
    const modal = p.getByRole('dialog')
    const accuse = modal.getByRole('button', { name: '核实推理' })
    await expect(accuse).toBeDisabled()
    await modal.locator('.showPeople button').filter({ hasText: '乔雨' }).click()
    await modal.locator('select').nth(0).selectOption('pier')
    await modal.locator('select').nth(1).selectOption('signature')
    for (const title of ['唯一的蓝钥匙', '会唱歌的货箱', '被抹去的落款']) await btn(p, title).click()
    await accuse.click()
    await expect(modal.getByRole('alert')).toContainText('冲突')
    await modal.locator('.showPeople button').filter({ hasText: '沈砚' }).click()
    await accuse.click()
    await expect(p.locator('.ending')).toContainText('案件告破')
    await close(p)
    for (const [loc, object] of [
      ['北岬灯塔', '守塔日志'],
      ['月桂咖啡馆', '收银台'],
      ['钟楼工坊', '报时机芯'],
    ])
      await search(p, loc, object)
    await present(p, '方远山', '守塔日志')
    await btn(p, '与乔雨交谈').click()
    await btn(p, '出示线索').click()
    await p.locator('.pickLine').filter({ hasText: '一杯没喝完的咖啡' }).click()
    await btn(p, '发送问题').click()
    await expect(p.locator('.ending')).toContainText('完整尾声')
    await expect(p.locator('.ending')).toContainText('10 / 10')
    await p.reload()
    await btn(p, '结案档案').click()
    await btn(p, '重新开局').click()
    await btn(p, '重新开局').click()
    await expect(p.locator('.mapTime b')).toHaveText('20:40')
    await expect(p.locator('.progress .on')).toHaveCount(0)
    expect(errors).toEqual([])
    expect(external).toEqual([])
  })
}

test('An observer can phone, verify a transfer, see memory and trace local interviews', async ({
  page: p,
}) => {
  await p.goto('/')
  await btn(p, '智能体观察室').click()
  await btn(p, '居民通话').click()
  await p.getByLabel('观察对象').selectOption('ye')
  await btn(p, '让叶澜打电话').click()
  await expect(p.locator('.phoneLine')).toHaveCount(2)
  await expect(p.locator('.phoneLog h4')).toContainText('叶澜 → 方远山')
  await expect(p.locator('.phoneLog .bright')).toHaveCount(2)
  await btn(p, '独立记忆').click()
  await p.getByLabel('观察对象').selectOption('fang')
  await expect(p.locator('.memoryPane')).toContainText('听闻 · 叶澜')
  await btn(p, '交谈').click()
  await ask(p, '您好，我叫阿喜。')
  await ask(p, '你看到了什么？')
  await expect(p.locator('.earned')).toHaveCount(1)
  await btn(p, '查看角色记忆').click()
  await expect(p.locator('.memoryPane')).toContainText('阿喜')
  await btn(p, '对话追踪').click()
  await expect(p.locator('.trace').first()).toContainText('听闻、信任与追问匹配')
  await btn(p, '推进 15 分钟').click()
  await btn(p, '事件传播').click()
  await expect(p.locator('.log')).toContainText('碰面')
})

for (const [width, height] of [
  [390, 844],
  [360, 640],
  [768, 1024],
]) {
  test('Mobile map, search, interview, controls and observer ' + width, async ({ page: p }) => {
    await p.setViewportSize({ width, height })
    await p.goto(portable)
    await expect(p.locator('.pin')).toHaveCount(5)
    await btn(p, '隐藏地图标记').click()
    await expect(p.locator('.pin')).toHaveCount(0)
    await btn(p, '显示地图标记').click()
    await btn(p, '放大地图').click()
    await expect(p.locator('.mapPan')).toHaveClass(/zoomed/)
    await btn(p, '复位地图').click()
    await search(p, '回声博物馆', '空展柜')
    await present(p, '林见秋', '展锁上的蓝痕')
    await btn(p, '推进时间').click()
    await p.locator('.timeOpt').nth(1).click()
    await expect(p.locator('.mapTime b')).toHaveText('21:05')
    await btn(p, '智能体观察室').click()
    await btn(p, '居民通话').click()
    await btn(p, '让林见秋打电话').click()
    await expect(p.locator('.phoneLine')).toHaveCount(2)
    expect(await p.locator('dialog').evaluate((d) => d.scrollWidth - d.clientWidth)).toBe(0)
    await close(p)
    await btn(p, '设置').click()
    await expect(btn(p, 'DeepSeek')).toBeDisabled()
  })
}
test('A second open tab with a stale view reloads before submitting again', async ({ page: p, context }) => {
  await p.goto('/')
  await expect(p.locator('.mast')).toBeVisible()
  const other = await context.newPage()
  await other.goto('/')
  await expect(other.locator('.mast')).toBeVisible()
  await search(p, '回声博物馆', '空展柜')
  await btn(other, '推进时间').click()
  await other.locator('.timeOpt').nth(0).click()
  await expect(other.getByRole('status')).toContainText('已同步')
  await expect(other.locator('.progress .on')).toHaveCount(1)
})

for (const [name, url] of [
  ['Desktop', '/'],
  ['Mobile', portable],
]) {
  test('Experiment compares two branches without advancing the main town · ' + name, async ({ page: p }) => {
    if (name === 'Mobile') await p.setViewportSize({ width: 360, height: 640 })
    await p.goto(url)
    await btn(p, '智能体观察室').click()
    await btn(p, '对照实验').click()
    await expect(p.locator('.branches .unlocked')).toHaveCount(1)
    await p.getByLabel('信任条件').selectOption('0')
    await expect(p.locator('.conclusion')).toContainText('陌生人')
    await expect(p.locator('.branches .unlocked')).toHaveCount(0)
    await p.getByLabel('提问条件').selectOption('0')
    await p.getByLabel('信任条件').selectOption('1')
    await expect(p.locator('.conclusion')).toContainText('还没问')
    await p.getByLabel('实验人物').selectOption('ye')
    await expect(p.locator('.compScene')).toContainText('乔雨致电叶澜')
    await p.getByLabel('提问条件').selectOption('1')
    await expect(p.locator('.branches .unlocked')).toHaveCount(1)
    await btn(p, '返回观察室').click()
    await close(p)
    await expect(p.locator('.mapTime b')).toHaveText('20:40')
    await expect(p.locator('.progress .on')).toHaveCount(0)
  })
}

test('The archived DeepSeek transcript works without a server or changes to the town', async ({
  page: p,
}) => {
  const httpCalls: string[] = []
  p.on('request', (req) => {
    if (req.url().startsWith('http')) httpCalls.push(req.url())
  })
  await p.setViewportSize({ width: 375, height: 740 })
  await p.goto(portable)
  await btn(p, '智能体观察室').click()
  await btn(p, 'DeepSeek 实录').click()
  await expect(p.locator('.exhibit')).toContainText('林见秋')
  for (let step = 0; step < 3; ++step) await btn(p, '下一条').click()
  await expect(p.locator('.exhibit')).toContainText('接听并回应')
  await btn(p, '回到开头').click()
  await btn(p, '返回观察室').click()
  await expect(p.locator('.metrics strong').nth(2)).toHaveText('0')
  expect(httpCalls).toEqual([])
})
