// Optional release step. Keep full-resolution PNG masters outside the application.
// The WebP encodings are versioned, so regular installations never need a browser to build.
import { chromium } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'

const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL || (process.platform === 'win32' ? 'chrome' : 'chromium'),
})
try {
  const page = await browser.newPage()
  for (const name of ['town', 'mobile', 'cast', 'clues']) {
    const src = await readFile('assets/original/' + name + '.png')
    const result = await page.evaluate(async (bytes) => {
      const image = new Image()
      image.src = 'data:image/png;base64,' + bytes
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight
      canvas.getContext('2d').drawImage(image, 0, 0)
      const data = canvas.toDataURL('image/webp', 0.92)
      if (!data.startsWith('data:image/webp;')) throw Error('WebP encoding unavailable.')
      return data.split(',')[1]
    }, src.toString('base64'))
    const file = Buffer.from(result, 'base64')
    await writeFile('public/art/' + name + '.webp', file)
    console.log(name, src.length, '→', file.length)
  }
} finally {
  await browser.close()
}
