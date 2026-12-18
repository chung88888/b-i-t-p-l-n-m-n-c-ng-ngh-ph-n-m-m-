import 'dotenv/config'
import EmbeddedPostgres from 'embedded-postgres'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

const url = new URL(process.env.DATABASE_URL)
if (url.hostname !== '127.0.0.1' || url.pathname !== '/forge') {
  throw new Error('Chỉ dùng npm run db với cơ sở dữ liệu forge cục bộ')
}
const databaseDir = resolve('.pgdata')
const server = new EmbeddedPostgres({
  databaseDir, user: url.username, password: decodeURIComponent(url.password),
  port: Number(url.port), persistent: true, authMethod: 'scram-sha-256',
  postgresFlags: ['-h', '127.0.0.1', '-k', '/tmp']
})
if (!existsSync(resolve(databaseDir, 'PG_VERSION'))) await server.initialise()
await server.start()
const client = server.getPgClient('postgres')
await client.connect()
const result = await client.query("SELECT 1 FROM pg_database WHERE datname = 'forge'")
if (!result.rowCount) await client.query('CREATE DATABASE forge')
await client.end()
console.log('PostgreSQL forge sẵn sàng')
for (const signal of ['SIGINT','SIGTERM']) process.once(signal, async () => {
  await server.stop()
  process.exit()
})

