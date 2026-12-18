import { expect, it } from 'vitest'
import { allowedTransition, mergeLines, totals } from '../../src/services/commerce-rules'
import { hashPassword, verifyPassword } from '../../src/lib/password'

it('calculates shipping before applying the rounded coupon discount', () => {
  expect(totals(1_500_009, 10)).toEqual({
    subtotal: 1_500_009, shipping: 0, discount: 150_000, total: 1_350_009,
  })
  expect(totals(150_009, 10).total).toBe(165_009)
})

it('combines quantities against active stock', () => {
  expect(mergeLines(
    [{ productId: 'kit', quantity: 2 }],
    [{ productId: 'kit', quantity: 4 }, { productId: 'hidden', quantity: 1 }],
    new Map([['kit', 5]]),
  )).toEqual([{ productId: 'kit', quantity: 5 }])
})

it('restricts progression and cancellation', () => {
  expect(allowedTransition('PENDING', 'CONFIRMED')).toBe(true)
  expect(allowedTransition('PACKING', 'CANCELLED')).toBe(true)
  expect(allowedTransition('PENDING', 'COMPLETED')).toBe(false)
  expect(allowedTransition('SHIPPING', 'CANCELLED')).toBe(false)
  expect(allowedTransition('CANCELLED', 'PENDING')).toBe(false)
})

it('salts passwords and checks them against scrypt hashes', async () => {
  const hash = await hashPassword('example-long-password')
  expect(await hashPassword('example-long-password')).not.toBe(hash)
  expect(await verifyPassword('example-long-password', hash)).toBe(true)
  expect(await verifyPassword('wrong-password', hash)).toBe(false)
})
