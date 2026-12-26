import { existsSync, mkdirSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFile } from 'node:child_process'
import { api } from './http'
import { GameStore } from './store'
import { deepseek } from './deepseek'

const built = dirname(fileURLToPath(import.meta.url))
const root = resolve(built, '..')
if (existsSync(join(root, '.env'))) process.loadEnvFile(join(root, '.env'))
const key = process.argv.includes('--offline') ? '' : process.env.DEEPSEEK_API_KEY?.trim()
const model = process.env.DEEPSEEK_MODEL === 'deepseek-v4-pro' ? 'deepseek-v4-pro' : 'deepseek-flash'
const port = Number(process.env.PORT || 4317)
const data = process.env.ECHO_DATA_DIR || join(root, '.data')
mkdirSync(data, { recursive: true })
const store = new GameStore(join(data, 'town.sqlite'))
const server = api({
  store,
  publicDir: join(built, 'www'),
  model,
  director: key ? deepseek(key, model) : undefined,
})
server.on('error', (err: NodeJS.ErrnoException) => {
  console.error(
    err.code === 'EADDRINUSE'
      ? 'Port already in use. Set PORT or open the running game.'
      : 'Cannot start Echo Town.',
  )
  store.close()
  process.exitCode = 1
})
server.listen(port, '127.0.0.1', () => {
  const url = 'http://127.0.0.1:' + port + '/'
  console.log('Echo Town | 回声镇   ' + url + '   [' + (key ? model : 'offline') + ']')
  if (process.argv.includes('--open') && process.platform === 'win32')
    execFile('rundll32.exe', ['url.dll,FileProtocolHandler', url], { windowsHide: true })
})
for (const event of ['SIGINT', 'SIGTERM'] as const)
  process.once(event, () => server.close(() => store.close()))
