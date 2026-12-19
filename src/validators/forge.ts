import { z } from 'zod'
import { deliveryMethods, statuses } from '../types/forge'

const text = (max: number) => z.string().trim().min(1).max(max)
const optionalText = (max: number) => z.string().trim().max(max)
const id = text(100)
const money = z.number().int().min(0).max(2_147_483_647)
export const email = z.string().trim().toLowerCase().max(254).pipe(z.email())
const password = z.string().min(8).max(128)
const phone = text(24).regex(/^\+?[\d .()-]{7,23}$/)
const addressFields = {
  name: text(120), phone, city: text(120), address: text(300),
  ward: optionalText(120).nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
}
const hasCoordinatePair = (value: { latitude?: number | null; longitude?: number | null }) =>
  (value.latitude == null) === (value.longitude == null)
const shipping = z.object({ ...addressFields, email, note: optionalText(1000) }).refine(hasCoordinatePair)
const deliveryMethod = z.enum(deliveryMethods).optional()
const requestId = z.uuid().transform((value) => value.toLowerCase())
const line = z.object({ productId: id, quantity: z.number().int().min(1).max(999) })
const items = z.array(line).max(100).refine((lines) => new Set(lines.map((row) => row.productId)).size === lines.length)
const code = z.string().trim().toUpperCase().max(40).regex(/^[A-Z0-9_-]*$/)
const image = z.string().max(512).regex(/^\/(?!\/)(?:[a-z\d_-]+\/)*[a-z\d_.-]+\.(?:webp|png|jpe?g|avif|gif|svg)$/i)
const model = z.union([z.literal('demo'), z.string().max(512).regex(/^\/models\/(?:[\w-]+\/)*[\w.-]+\.glb$/i)]).nullable()
const optionalId = { id: id.optional() }
export const product = z.object({
  ...optionalId, name: text(200), grade: optionalText(80), series: optionalText(120),
  category: text(120), brand: text(120), price: money, oldPrice: money.nullable(),
  stock: z.number().int().min(0).max(1_000_000), images: z.array(image).min(1).max(12), model,
  scale: optionalText(30), height: z.number().min(0).max(1_000),
  difficulty: z.number().int().min(1).max(5), detail: z.number().int().min(1).max(5),
  hours: optionalText(50), description: optionalText(10_000), accessories: optionalText(4_000),
  active: z.boolean(), preorder: z.boolean(),
  sku: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9_-]{0,79}$/).optional(),
  costPrice: money.nullable().optional(),
  lowStockThreshold: z.number().int().min(0).max(1_000_000).optional(),
})
const action = <T extends string, S extends z.ZodRawShape>(name: T, shape: S) =>
  z.object({ action: z.literal(name), ...shape })

const saleTimestamp = z.iso.datetime({ offset: true })
const flashSale = z.object({ price: money, startsAt: saleTimestamp, endsAt: saleTimestamp })
  .refine(sale => Date.parse(sale.startsAt) < Date.parse(sale.endsAt))
export const reviewFields = {
  productId: id, rating: z.number().int().min(1).max(5), body: text(2_000), removePhoto: z.boolean().optional(),
}

export const credentialsSchema = z.object({ email, password: z.string().min(1).max(128) })

export const forgeAction = z.discriminatedUnion('action', [
  action('trackSearch', { query: text(100) }),
  action('geocode', { input: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('search'), query: text(160).min(3) }),
    z.object({ kind: z.literal('reverse'), latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) }),
  ]) }),
  action('register', { name: text(120), email, password }),
  action('profile', { name: text(120), phone: z.union([phone, z.literal('')]) }),
  action('password', { currentPassword: z.string().min(1).max(128), password }),
  action('address', { data: z.object({ ...addressFields, ...optionalId }).refine(hasCoordinatePair) }),
  action('deleteAddress', { id }),
  action('cart', { items }),
  action('mergeCart', { items, requestId: requestId.optional() }),
  action('wishlist', { productId: id }),
  action('collection', { data: z.object({
    productId: id, status: z.enum(['Đã sở hữu', 'Đang lắp ráp', 'Đã hoàn thành']),
    progress: z.number().int().min(0).max(100), note: optionalText(2_000), price: money.optional(),
  }) }),
  action('removeCollection', { productId: id }),
  action('review', reviewFields),
  action('quote', { items, code, deliveryMethod }),
  action('checkout', { items: items.refine((list) => list.length > 0), code,
    shipping, deliveryMethod, method: z.enum(['COD', 'BANK']), requestId, expectedTotal: money.optional() }),
  action('cancelOrder', { id }),
  action('requestReturn', { id, reason: text(1000) }),
  action('resolveReturn', { id, decision: z.enum(['APPROVED', 'REJECTED']) }),
  action('reorder', { id }),
  action('restock', { productId: id, subscribed: z.boolean() }),
  action('flashSale', { productId: id, sale: flashSale.nullable() }),
  action('product', { data: product }),
  action('category', { data: z.object({ ...optionalId, name: text(120) }) }),
  action('coupon', { data: z.object({ ...optionalId, code: code.refine(Boolean),
    percent: z.number().int().min(1).max(100), active: z.boolean() }) }),
  action('article', { data: z.object({ ...optionalId, title: text(200), body: text(40_000), type: z.enum(['guide', 'news']) }) }),
  action('banner', { data: z.object({ ...optionalId, title: text(200), image,
    href: text(512).regex(/^\/(?![\/\\])[^\\\s]*$/) }) }),
  action('deleteCategory', { id }),
  action('deleteArticle', { id }),
  action('deleteBanner', { id }),
  action('moderate', { id, visible: z.boolean() }),
  action('customer', { id, disabled: z.boolean() }),
  action('order', { id, status: z.enum(statuses) }),
])

export type ForgeAction = z.infer<typeof forgeAction>
export type ActionInput<T extends ForgeAction['action']> = Extract<ForgeAction, { action: T }>
