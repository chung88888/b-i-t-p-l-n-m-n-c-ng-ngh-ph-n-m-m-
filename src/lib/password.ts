import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const derive = promisify(scrypt)
const hashFormat = /^([a-f0-9]{32}):([a-f0-9]{128})$/

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex')
  const hash = await derive(password, salt, 64) as Buffer
  return `${salt}:${hash.toString('hex')}`
}

export async function verifyPassword(password: string, stored: string | undefined) {
  const match = stored?.match(hashFormat)
  const salt = match?.[1] ?? '00000000000000000000000000000000'
  const expected = Buffer.from(match?.[2] ?? '0'.repeat(128), 'hex')
  const hash = await derive(password, salt, 64) as Buffer
  return timingSafeEqual(expected, hash) && Boolean(match)
}
