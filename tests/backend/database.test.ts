import 'dotenv/config'
import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import { POST as postReview } from '../../src/app/api/reviews/route'
import { GET as getReviewPhoto } from '../../src/app/api/reviews/[id]/photo/route'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db'
import { rateLimit } from '../../src/lib/rate-limit'
import { runAction } from '../../src/services/actions'
import { saveCart } from '../../src/services/account'
import { checkout, quote, requestReturn, resolveReturn, transitionOrder } from '../../src/services/checkout'
import { recordSearch, search } from '../../src/services/search'
import { getSnapshot } from '../../src/services/snapshot'
import { type Profile } from '../../src/types/forge'
import { forgeAction, type ActionInput } from '../../src/validators/forge'

const requested = process.env.FORGE_DB_TEST === '1'
if (requested) {
  const url = new URL(process.env.DATABASE_URL ?? '')
  if (url.hostname !== '127.0.0.1' || !(url.port === '55438' && url.pathname === '/forge_qa' || ['55439', '55449'].includes(url.port) && url.pathname === '/forge')) {
    throw new Error('Kiểm thử tích hợp yêu cầu PostgreSQL riêng ở cổng 55439, 55449 hoặc forge_qa ở 55438.')
  }
}

// Auth.js is verified at the HTTP boundary. Here the snapshot uses the same DB lookup.
const fakeSession = vi.hoisted(() => ({ userId: '' }))
vi.mock('../../src/auth', () => ({
  auth: async () => fakeSession.userId ? { user: { id: fakeSession.userId } } : null,
}))

describe.skipIf(!requested)('Forge PostgreSQL QA riêng', () => {
  const id = `test-${randomUUID()}`
  const names = { brand: id, category: id }
  const product = `${id}-kit`
  const sku = `GF-TEST-${randomUUID().slice(0, 8).toUpperCase()}`
  const hidden = `${id}-hidden`
  const user = `${id}-customer`
  const admin = `${id}-admin`
  const code = `TEST-${randomUUID().slice(0, 8).toUpperCase()}`
  const profile = (id: string, role: Profile['role'] = 'CUSTOMER', disabled = false): Profile =>
    ({ id, role, name: id, phone: '', email: `${id}@forge.test`, disabled })
  const price = 750_009

  const input = (changes: Partial<ActionInput<'checkout'>> = {}): ActionInput<'checkout'> => ({
    action: 'checkout', requestId: randomUUID(), method: 'COD', code,
    items: [{ productId: product, quantity: 1 }],
    shipping: { name: 'Khách mua thử', email: 'buyer@forge.test', phone: '0901234567',
      address: '123 Đường Thử', city: 'Hà Nội', note: '' },
    ...changes,
  })

  beforeAll(async () => {
    await db.$transaction(async (tx) => {
      await tx.brand.create({ data: { name: names.brand } })
      await tx.category.create({ data: { name: names.category } })
      await tx.coupon.create({ data: { code, percent: 10 } })
      await tx.user.createMany({
        data: [profile(user), profile(admin, 'ADMIN')].map(({ id, role, email, name }) =>
          ({ id, role, email, name, passwordHash: 'disabled-test-login' })),
      })
      for (const productId of [product, hidden]) {
        await tx.product.create({
          data: {
            id: productId, name: 'Mẫu kiểm thử', price, description: '', accessories: '',
            ...(productId === product && { sku, costPrice: 450_000 }),
            category: { connect: { name: names.category } }, brand: { connect: { name: names.brand } },
            active: productId === product, inventory: { create: { stock: 3 } },
          },
        })
      }
    })
  })

  afterAll(async () => {
    try {
      await db.$transaction([
        db.searchQuery.deleteMany({ where: { query: 'Mẫu kiểm thử' } }),
        db.order.deleteMany({ where: { items: { some: { productId: { in: [product, hidden] } } } } }),
        db.product.deleteMany({ where: { id: { in: [product, hidden] } } }),
        db.user.deleteMany({ where: { id: { in: [user, admin] } } }),
        db.coupon.deleteMany({ where: { code } }),
        db.brand.deleteMany({ where: { name: names.brand } }),
        db.category.deleteMany({ where: { name: names.category } }),
      ])
    } finally {
      await db.$disconnect()
    }
  })

  it('has the complete seeded catalog, categories, guides and demo accounts', async () => {
    const [counts, accounts] = await Promise.all([
      db.$transaction([
        db.product.count({ where: { id: { startsWith: 'forge-' } } }),
        db.grade.count(),
        db.series.count(),
        db.category.count({ where: { name: { not: names.category } } }),
        db.article.count({ where: { type: 'guide', id: { startsWith: 'guide-' } } }),
      ]),
      db.user.findMany({ where: { email: { in: ['admin@forge.test', 'customer@forge.test'] } }, orderBy: { role: 'asc' } }),
    ])
    expect(counts).toEqual([37, 8, 9, 8, 7])
    expect(accounts.map((account) => account.role)).toEqual(['ADMIN', 'CUSTOMER'])
    expect(await db.coupon.findUnique({ where: { code: 'FORGE10' } })).toMatchObject({ active: true, percent: 10 })
  })

  it('merges carts by active stock and clears them exactly once with authoritative checkout', async () => {
    await saveCart(user, [{ productId: product, quantity: 2 }], false)
    await saveCart(user, [{ productId: product, quantity: 2 }, { productId: hidden, quantity: 2 }], true)
    expect(await db.cartItem.findMany({ where: { cart: { userId: user } } })).toEqual([
      expect.objectContaining({ productId: product, quantity: 3 }),
    ])
    const items = [{ productId: product, quantity: 2 }]
    expect(await quote(items, code)).toEqual({ subtotal: 1_500_018, shipping: 0, discount: 150_001, total: 1_350_017 })
    const request = input({ items })
    const [order, replay] = await Promise.all([checkout(request, user), checkout(request, user)])
    expect(replay.id).toBe(order.id)
    expect(order.items).toEqual([{ productId: product, quantity: 2, price, name: 'Mẫu kiểm thử' }])
    expect(await db.cartItem.count({ where: { cart: { userId: user } } })).toBe(0)
    expect(await db.inventory.findUnique({ where: { productId: product } })).toMatchObject({ stock: 1, sold: 2 })
    await expect(checkout(request, null)).rejects.toMatchObject({ status: 409 })
    await expect(checkout({ ...request, method: 'BANK' }, user)).rejects.toMatchObject({ status: 409 })
    await Promise.all([transitionOrder(order.id, 'CANCELLED'), transitionOrder(order.id, 'CANCELLED')])
    expect(await db.inventory.findUnique({ where: { productId: product } })).toMatchObject({ stock: 3, sold: 0 })
  })

  it('rejects overselling and persists a pending guest BANK payment', async () => {
    const orders = await Promise.allSettled([
      checkout(input({ method: 'BANK', items: [{ productId: product, quantity: 3 }] }), null),
      checkout(input({ method: 'BANK', items: [{ productId: product, quantity: 3 }] }), null),
    ])
    expect(orders.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected'])
    const accepted = orders.find((result) => result.status === 'fulfilled')!
    const refused = orders.find((result) => result.status === 'rejected')!
    expect(refused.reason).toMatchObject({ status: 409 })
    expect(await db.payment.findUnique({ where: { orderId: accepted.value.id } }))
      .toMatchObject({ method: 'BANK', status: 'PENDING', amount: accepted.value.total })
    await expect(transitionOrder(accepted.value.id, 'SHIPPING')).rejects.toMatchObject({ status: 409 })
    await transitionOrder(accepted.value.id, 'CANCELLED')
  })

  it('moves COD through delivery and records payment on completion', async () => {
    const order = await checkout(input(), user)
    for (const status of ['CONFIRMED', 'PACKING', 'SHIPPING'] as const) await transitionOrder(order.id, status)
    await expect(transitionOrder(order.id, 'CANCELLED')).rejects.toMatchObject({ status: 409 })
    await transitionOrder(order.id, 'COMPLETED')
    expect(await db.payment.findUnique({ where: { orderId: order.id } })).toMatchObject({ status: 'PAID' })
  })

  it('uses indexed DB search for SKU, typos and accentless Vietnamese without hidden products', async () => {
    const exact = await search(sku)
    expect(exact.products[0]).toMatchObject({ id: product, sku })
    const accentless = await search('mau kiem thu')
    expect(accentless.products.some(result => result.id === hidden)).toBe(false)
    expect(accentless.categories).toContain(names.category)
    expect((await search('mau keim thu')).products[0].id).toBe(product)
    await recordSearch('mau kiem thu')
    expect((await search('')).popular).toContain('Mẫu kiểm thử')
  })

  it('does not reapply a guest merge after a retry', async () => {
    const requestId = randomUUID()
    const items = [{ productId: product, quantity: 1 }]
    await saveCart(user, [], false)
    await saveCart(user, items, true, requestId)
    await saveCart(user, items, true, requestId)
    expect(await db.cartItem.findFirst({ where: { cart: { userId: user } } })).toMatchObject({ quantity: 1 })
  })

  it('enforces ownership, server totals, purchase review eligibility and atomic returns', async () => {
    const before = await db.inventory.findUniqueOrThrow({ where: { productId: product } })
    const points = await db.user.findUniqueOrThrow({ where: { id: user }, select: { loyaltyPoints: true } })
    const request = input({ deliveryMethod: 'EXPRESS', expectedTotal: 1 })
    await expect(checkout(request, user)).rejects.toMatchObject({ status: 409 })
    const priced = await quote(request.items, request.code, 'EXPRESS')
    const order = await checkout({ ...request, expectedTotal: priced.total }, user)
    expect(order).toMatchObject({ shipping: 60_000, deliveryMethod: 'EXPRESS', total: priced.total })
    expect(await db.orderItem.findFirst({ where: { orderId: order.id } })).toMatchObject({ costPrice: 450_000, category: names.category })
    await expect(runAction({ action: 'review', productId: product, rating: 5, body: 'Chưa mua.' }, profile(admin, 'ADMIN')))
      .rejects.toMatchObject({ status: 403 })
    await expect(runAction({ action: 'cancelOrder', id: order.id }, profile(admin, 'ADMIN'))).rejects.toMatchObject({ status: 404 })
    for (const status of ['CONFIRMED', 'PACKING', 'SHIPPING', 'COMPLETED'] as const) await transitionOrder(order.id, status, admin)
    await expect(requestReturn(order.id, admin, 'Không thuộc tài khoản.')).rejects.toMatchObject({ status: 404 })
    await requestReturn(order.id, user, 'Hộp bị hỏng.')
    await Promise.all([resolveReturn(order.id, 'APPROVED', admin), resolveReturn(order.id, 'APPROVED', admin)])
    expect(await db.order.findUnique({ where: { id: order.id } })).toMatchObject({ returnStatus: 'APPROVED', refundedAmount: priced.total })
    expect(await db.inventory.findUnique({ where: { productId: product } })).toMatchObject({ stock: before.stock, sold: before.sold })
    expect(await db.user.findUnique({ where: { id: user } })).toMatchObject(points)
    const events = await db.orderEvent.findMany({ where: { orderId: order.id }, orderBy: { createdAt: 'asc' } })
    expect(events.map(event => event.returnStatus ?? event.status)).toEqual([
      'PENDING', 'CONFIRMED', 'PACKING', 'SHIPPING', 'COMPLETED', 'REQUESTED', 'APPROVED',
    ])
    expect(await db.inventoryMovement.findMany({ where: { orderId: order.id }, orderBy: { createdAt: 'asc' } })).toMatchObject([
      { reason: 'ORDER', delta: -1, balance: before.stock - 1 },
      { reason: 'RETURN', delta: 1, balance: before.stock },
    ])
  })

  it('uses one scheduled price for the catalog, search and checkout while preserving the base price', async () => {
    const salePrice = 399_000
    const startsAt = new Date(Date.now() + 30_000).toISOString()
    const endsAt = new Date(Date.now() + 120_000).toISOString()
    const action = forgeAction.parse({
      action: 'flashSale', productId: product, sale: { price: salePrice, startsAt, endsAt },
    })
    const lines = [{ productId: product, quantity: 1 }]
    await expect(runAction(action, profile(user))).rejects.toMatchObject({ status: 403 })
    await runAction(action, profile(admin, 'ADMIN'))
    expect(await quote(lines, '')).toMatchObject({ subtotal: price })
    expect((await search(sku)).products[0]).toMatchObject({
      price, flashSale: { price: salePrice, startsAt, endsAt },
    })

    await db.flashSale.update({
      where: { productId: product }, data: { startsAt: new Date(Date.now() - 60_000) },
    })
    const snapshotPrice = (await getSnapshot()).products.find(row => row.id === product)
    expect(snapshotPrice).toMatchObject({ price: salePrice, oldPrice: price })
    expect((await search(sku)).products[0]).toMatchObject({ price: salePrice, oldPrice: price })
    const saleQuote = await quote(lines, '')
    expect(saleQuote.subtotal).toBe(salePrice)
    const request = input({ items: lines, code: '', expectedTotal: saleQuote.total })
    const order = await checkout(request, user)

    await db.flashSale.update({ where: { productId: product }, data: { endsAt: new Date(Date.now() - 1_000) } })
    expect(await quote(lines, '')).toMatchObject({ subtotal: price })
    expect((await search(sku)).products[0]).toMatchObject({ price, flashSale: null })
    await runAction({
      action: 'product', data: { ...snapshotPrice!, name: 'Mẫu kiểm thử', images: ['/images/forge-01.webp'] },
    }, profile(admin, 'ADMIN'))
    expect(await quote(lines, '')).toMatchObject({ subtotal: price })
    expect((await checkout(request, user)).items[0].price).toBe(salePrice)
    await expect(checkout({ ...request, requestId: randomUUID() }, user)).rejects.toMatchObject({ status: 409 })
    await transitionOrder(order.id, 'CANCELLED')
    await runAction({ action: 'flashSale', productId: product, sale: null }, profile(admin, 'ADMIN'))
    expect(await db.flashSale.count({ where: { productId: product } })).toBe(0)
    expect(await db.product.findUnique({ where: { id: product } })).toMatchObject({ price })
  })

  it('validates review uploads, hides raw bytes and enforces moderation on the image route', async () => {
    const png = await sharp({
      create: { width: 4, height: 3, channels: 3, background: '#0b4565' },
    }).png().toBuffer()
    function upload(bytes: Uint8Array<ArrayBuffer>) {
      const form = new FormData()
      form.set('productId', product)
      form.set('rating', '5')
      form.set('body', 'Mẫu ảnh đánh giá.')
      form.set('photo', new File([bytes], 'fixture.png', { type: 'image/png' }))
      return postReview(new Request('http://localhost/api/reviews', { method: 'POST', body: form }))
    }
    fakeSession.userId = admin
    expect((await upload(new Uint8Array(png))).status).toBe(403)
    fakeSession.userId = user
    expect((await upload(new TextEncoder().encode('not a raster image'))).status).toBe(400)
    expect((await upload(new Uint8Array(png))).status).toBe(200)
    const review = await db.review.findUniqueOrThrow({ where: { userId_productId: { userId: user, productId: product } } })
    const photoPath = `/api/reviews/${review.id}/photo`
    const read = () => getReviewPhoto(new Request(`http://localhost${photoPath}`), { params: Promise.resolve({ id: review.id }) })
    expect((await read()).status).toBe(404)
    fakeSession.userId = admin
    expect((await read()).status).toBe(200)
    await runAction({ action: 'moderate', id: review.id, visible: true }, profile(admin, 'ADMIN'))
    fakeSession.userId = ''
    const photo = await read()
    expect(photo.status).toBe(200)
    expect(photo.headers.get('Content-Type')).toBe('image/webp')
    expect(photo.headers.get('Cache-Control')).toContain('no-store')
    expect(await sharp(Buffer.from(await photo.arrayBuffer())).metadata()).toMatchObject({ format: 'webp', width: 4, height: 3 })
    expect((await getSnapshot()).reviews.find(row => row.id === review.id)).toEqual({
      id: review.id, productId: product, body: review.body, rating: 5, visible: true, name: user, photoUrl: photoPath,
    })

    await runAction({ action: 'review', productId: product, rating: 5, body: 'Đã sửa.' }, profile(user))
    expect((await read()).status).toBe(404)
    expect(await db.reviewPhoto.count({ where: { reviewId: review.id } })).toBe(1)
    await runAction({ action: 'review', productId: product, rating: 5, body: 'Đã bỏ ảnh.', removePhoto: true }, profile(user))
    expect(await db.reviewPhoto.count({ where: { reviewId: review.id } })).toBe(0)
  })

  it('scopes addresses, orders, moderation, and admin data to the current session', async () => {
    const customer = profile(user)
    await runAction({ action: 'address', data: { name: 'Tên', phone: '0901234567', city: 'Hà Nội', address: '123' } }, customer)
    await runAction({ action: 'review', productId: product, rating: 5, body: 'Đánh giá thử.' }, customer)
    const review = await db.review.findUniqueOrThrow({ where: { userId_productId: { userId: user, productId: product } } })
    const savedAddress = await db.address.findFirstOrThrow({ where: { userId: user } })
    await expect(runAction({ action: 'deleteAddress', id: savedAddress.id }, profile(admin, 'ADMIN')))
      .rejects.toMatchObject({ code: 'P2025' })
    await expect(runAction({ action: 'moderate', id: review.id, visible: true }, customer))
      .rejects.toMatchObject({ status: 403 })
    await expect(runAction({ action: 'profile', name: 'Blocked', phone: '' }, profile(user, 'CUSTOMER', true)))
      .rejects.toMatchObject({ status: 403 })

    fakeSession.userId = ''
    const guest = await getSnapshot()
    expect(guest).toMatchObject({ user: null, orders: [], addresses: [], coupons: [], customers: [] })
    expect(guest.products.some((row) => row.id === hidden)).toBe(false)
    expect(guest.reviews.some((row) => row.id === review.id)).toBe(false)
    fakeSession.userId = admin
    expect((await getSnapshot()).products.some((row) => row.id === hidden)).toBe(true)
    await runAction({ action: 'moderate', id: review.id, visible: true }, profile(admin, 'ADMIN'))
    const guestOrder = await checkout(input(), null)
    expect((await getSnapshot()).orders).toContainEqual(expect.objectContaining({ id: guestOrder.id }))
    fakeSession.userId = user
    const snapshot = await getSnapshot()
    expect(snapshot.reviews.some((row) => row.id === review.id)).toBe(true)
    expect(snapshot.orders).not.toContainEqual(expect.objectContaining({ id: guestOrder.id }))
    expect(snapshot.addresses).toEqual([expect.objectContaining({ id: savedAddress.id })])
    expect(snapshot.coupons).toEqual([])
    await runAction({ action: 'customer', id: user, disabled: true }, profile(admin, 'ADMIN'))
    expect((await getSnapshot()).user).toBeNull()
  })

  it('enforces persistent rate counters and the stock check', async () => {
    expect(await Promise.all(Array.from({ length: 3 }, () => rateLimit(id, 2, 5000))))
      .toEqual(expect.arrayContaining([true, true, false]))
    await expect(db.inventory.update({ where: { productId: product }, data: { stock: -1 } })).rejects.toThrow()
  })
})

it('normalizes coupon codes and refuses duplicate lines at the boundary', () => {
  expect(forgeAction.parse({ action: 'quote', items: [], code: ' forge10 ' }))
    .toEqual({ action: 'quote', items: [], code: 'FORGE10' })
  const line = { productId: 'forge-01', quantity: 1 }
  expect(forgeAction.safeParse({ action: 'quote', items: [line, line], code: '' }).success).toBe(false)
})
