import 'dotenv/config'
import { spawn } from 'node:child_process'

const url = new URL(process.env.DATABASE_URL)
if (url.hostname !== '127.0.0.1' || url.pathname !== '/forge') {
  throw new Error('Chỉ dùng công cụ QA với PostgreSQL forge cục bộ')
}
url.pathname = '/forge_qa'
const [command, ...args] = process.argv.slice(2)
if (!command) throw new Error('Cần chỉ định lệnh kiểm thử')
const child = spawn(command, args, {
  stdio: 'inherit',
  env: { ...process.env, DATABASE_URL: url.href, AUTH_URL: 'http://localhost:3100', PORT: '3100' },
})
child.on('exit', code => { process.exitCode = code ?? 1 })
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => child.kill(signal))
}
