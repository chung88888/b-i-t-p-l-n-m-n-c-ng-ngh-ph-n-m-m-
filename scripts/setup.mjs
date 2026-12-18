import { randomBytes } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
const source = readFileSync('.env.example', 'utf8')
const secret = () => randomBytes(32).toString('hex')
writeFileSync('.env', source.replace('CHANGE_ME', secret()).replace(/=$/gm, () => '=' + secret()), { flag:'wx', mode:0o600 })

