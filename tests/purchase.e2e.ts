import { test, expect, type APIRequestContext } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import type { Snapshot } from '../src/types/forge'

async function snapshot(client: APIRequestContext): Promise<Snapshot> {
  const response = await client.get('/api/forge')
  expect(response.ok()).toBeTruthy()
  return response.json()
}

function send(client: APIRequestContext, action: string, fields: object) {
  return client.post(action==='product'?'/api/admin/mutations':'/api/forge', { data: { action, ...fields } })
}

async function login(client: APIRequestContext, email: string, password: string) {
  const { csrfToken } = await (await client.get('/api/auth/csrf')).json()
  await client.post('/api/auth/callback/credentials', {
    form: { csrfToken, email, password },
    headers: { 'X-Auth-Return-Redirect': '1' }
  })
  expect((await snapshot(client)).user?.email).toBe(email)
}

test('Phân quyền, mua đồng thời, gửi lại đơn và hoàn kho', async ({ request, playwright, baseURL }) => {
  const guest = await snapshot(request)
  expect(guest.products.length).toBeGreaterThanOrEqual(30)
  expect(guest.customers).toHaveLength(0)
  const name = 'QA ' + randomUUID()
  const email = randomUUID() + '@forge.test'
  const password = randomUUID()
  expect((await send(request, 'register', { name, email, password })).ok()).toBeTruthy()
  await login(request, email, password)
  const kit = guest.products.find(product => product.grade && product.stock > 1)!
  const productId = kit.id
  const entry = { productId, status: 'Đang lắp ráp', progress: 45, note: 'QA', price: 1 }
  expect((await send(request, 'collection', { data: entry })).ok()).toBeTruthy()
  expect((await send(request, 'wishlist', { productId })).ok()).toBeTruthy()
  const saved = await snapshot(request)
  expect(saved.collection).toEqual([{ ...entry, price: kit.price }])
  expect(saved.wishlist).toContain(productId)
  expect((await send(request, 'removeCollection', { productId })).ok()).toBeTruthy()
  expect((await send(request, 'wishlist', { productId })).ok()).toBeTruthy()
  const cleared = await snapshot(request)
  expect(cleared.collection).toHaveLength(0)
  expect(cleared.wishlist).toHaveLength(0)
  const data = { ...guest.products[0], name, sku: 'QA-' + randomUUID().toUpperCase(),
    costPrice: 65000, lowStockThreshold: 2, stock: 1, price: 100000, oldPrice: null,
    preorder: false, id: undefined, createdAt: undefined, rating: undefined, sold: undefined }
  expect((await send(request, 'product', { data })).status()).toBe(403)
  const admin = await playwright.request.newContext({
    baseURL, extraHTTPHeaders: { Origin: baseURL! }
  })
  await login(admin, 'admin@forge.test', process.env.DEMO_ADMIN_PASSWORD!)
  expect((await send(admin, 'product', { data })).ok()).toBeTruthy()
  const product = async () => (await snapshot(admin)).products.find(p => p.name === name)!
  const id = (await product()).id
  try {
    const listing = (await snapshot(request)).products.find(item => item.id === id)
    expect(listing?.sku).toBe(data.sku)
    expect(listing).not.toHaveProperty('costPrice')
    const items = [{ productId: id, quantity: 1, price: 1 }]
    const shipping = { name, email, phone: '0900000000', city: 'Hà Nội', address: 'Địa chỉ QA', note: '' }
    const checkout = (requestId: string) => send(request, 'checkout', {
      requestId, items, shipping, method: 'COD', code: 'FORGE10', total: 1
    })
    const ids = [randomUUID(), randomUUID()]
    const responses = await Promise.all(ids.map(checkout))
    expect(responses.filter(r => r.ok())).toHaveLength(1)
    const winner = responses.findIndex(r => r.ok())
    expect([400,409,422]).toContain(responses[1 - winner].status())
    const { order } = await responses[winner].json()
    expect(order.total).toBe(120000)
    expect((await (await checkout(ids[winner])).json()).order.id).toBe(order.id)
    expect((await snapshot(request)).orders).toHaveLength(1)
    expect((await product()).stock).toBe(0)
    const transition = (status: string) => send(admin, 'order', { id: order.id, status })
    expect((await transition('Hoàn thành')).ok()).toBeFalsy()
    expect((await transition('Đã hủy')).ok()).toBeTruthy()
    expect((await product()).stock).toBe(1)
  } finally {
    await send(admin, 'product', { data: { ...data, id, active: false, stock: (await product()).stock } })
    await admin.dispose()
  }
})

