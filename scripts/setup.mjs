import { randomBytes } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
const source = readFileSync('.env.example', 'utf8')
const secret = () => randomBytes(32).toString('hex')
const config = source.replace('CHANGE_ME', secret()).replace(
  /^(AUTH_SECRET|DEMO_ADMIN_PASSWORD|DEMO_CUSTOMER_PASSWORD)=$/gm,
  field => field + secret(),
)
writeFileSync('.env', config, { flag: 'wx', mode: 0o600 })

