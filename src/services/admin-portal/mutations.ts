import type { Prisma } from '@prisma/client'
import { z } from 'zod'
import { ApiError } from '../../lib/api-error'
import { serializable } from '../../lib/db'
import { saveProduct } from '../admin'
import { resolveReturn, transitionOrder } from '../checkout'
import { forgeAction } from '../../validators/forge'
import { orderStatuses } from '../mappers'

const id = z.string().trim().min(1).max(100)
const name = z.string().trim().min(1).max(120)
const modelPath = z.union([z.literal('demo'), z.string().max(512).regex(/^\/models\/(?:[\w-]+\/)*[\w.-]+\.glb$/i)]).nullable()
const stockLimit = 1_000_000
const stockDelta = z.number().int().min(-stockLimit).max(stockLimit).refine(value => value !== 0)
const inventoryAction = z.discriminatedUnion('action', [
  z.object({ action: z.literal('adjustStock'), id, delta: stockDelta }),
  z.object({ action: z.literal('brand'), data: z.object({ id: id.optional(), name }) }),
  z.object({ action: z.literal('deleteBrand'), id }),
  z.object({ action: z.literal('setProductActive'), id, active: z.boolean() }),
  z.object({ action: z.literal('model'), id, path: modelPath }),
])

export async function audit(
  tx: Prisma.TransactionClient, actorId: string, action: string, targetType: string, targetId: string,
) {
  await tx.auditLog.create({ data: { actorId, action, targetType, targetId } })
}

async function adjustStock(tx: Prisma.TransactionClient, productId: string, delta: number, actorId: string) {
  await tx.product.findUniqueOrThrow({ where: { id: productId }, select: { id: true } })
  const current = await tx.inventory.findUnique({ where: { productId } })
  const balance = (current?.stock ?? 0) + delta
  if (balance < 0 || balance > stockLimit) throw new ApiError(409, 'Tồn kho sau điều chỉnh phải từ 0 đến 1.000.000.')
  await tx.inventory.upsert({
    where: { productId }, create: { productId, stock: balance }, update: { stock: balance },
  })
  await tx.inventoryMovement.create({ data: { productId, actorId, delta, balance, reason: 'ADJUSTMENT' } })
  await audit(tx, actorId, 'INVENTORY_ADJUSTMENT', 'Product', productId)
}

export async function runAdminMutation(raw: unknown, actorId: string) {
  const special = inventoryAction.safeParse(raw)
  if (special.success) {
    const input = special.data
    await serializable(async tx => {
      switch (input.action) {
        case 'adjustStock':
          return adjustStock(tx, input.id, input.delta, actorId)
        case 'brand': {
          const { id, ...data } = input.data
          const row = id ? await tx.brand.update({ where: { id }, data }) : await tx.brand.create({ data })
          return audit(tx, actorId, id ? 'BRAND_UPDATE' : 'BRAND_CREATE', 'Brand', row.id)
        }
        case 'deleteBrand':
          return audit(tx, actorId, 'BRAND_DELETE', 'Brand', (await tx.brand.delete({ where: { id: input.id } })).id)
        case 'setProductActive':
          await tx.product.update({ where: { id: input.id }, data: { active: input.active } })
          return audit(tx, actorId, input.active ? 'PRODUCT_ACTIVATE' : 'PRODUCT_DEACTIVATE', 'Product', input.id)
        case 'model':
          await tx.product.findUniqueOrThrow({ where: { id: input.id }, select: { id: true } })
          if (input.path) await tx.productModel3D.upsert({
            where: { productId: input.id }, create: { productId: input.id, path: input.path }, update: { path: input.path },
          })
          else await tx.productModel3D.deleteMany({ where: { productId: input.id } })
          return audit(tx, actorId, 'PRODUCT_MODEL_UPDATE', 'Product', input.id)
      }
    })
    return
  }

  const parsed = forgeAction.safeParse(raw)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    const field = issue?.path.join('.').replace(/^data\./, '')
    throw new ApiError(400, `Dữ liệu không hợp lệ${field ? ` (${field})` : ''}.`)
  }
  const input = parsed.data
  switch (input.action) {
    case 'product':
      return saveProduct(input.data, actorId)
    case 'order': {
      const status = (Object.keys(orderStatuses) as (keyof typeof orderStatuses)[])
        .find(key => orderStatuses[key] === input.status)
      if (!status) throw new ApiError(400, 'Trạng thái không hợp lệ.')
      return transitionOrder(input.id, status, actorId)
    }
    case 'resolveReturn':
      return resolveReturn(input.id, input.decision, actorId)
  }

  await serializable(async tx => {
    switch (input.action) {
      case 'category': {
        const { id, ...data } = input.data
        const row = id ? await tx.category.update({ where: { id }, data }) : await tx.category.create({ data })
        return audit(tx, actorId, id ? 'CATEGORY_UPDATE' : 'CATEGORY_CREATE', 'Category', row.id)
      }
      case 'coupon': {
        const { id, ...data } = input.data
        const row = id ? await tx.coupon.update({ where: { id }, data }) : await tx.coupon.create({ data })
        return audit(tx, actorId, id ? 'COUPON_UPDATE' : 'COUPON_CREATE', 'Coupon', row.id)
      }
      case 'article': {
        const { id, ...data } = input.data
        const row = id ? await tx.article.update({ where: { id }, data }) : await tx.article.create({ data })
        return audit(tx, actorId, id ? 'ARTICLE_UPDATE' : 'ARTICLE_CREATE', 'Article', row.id)
      }
      case 'banner': {
        const { id, ...data } = input.data
        const row = id ? await tx.banner.update({ where: { id }, data }) : await tx.banner.create({ data })
        return audit(tx, actorId, id ? 'BANNER_UPDATE' : 'BANNER_CREATE', 'Banner', row.id)
      }
      case 'deleteCategory':
        return audit(tx, actorId, 'CATEGORY_DELETE', 'Category', (await tx.category.delete({ where: { id: input.id } })).id)
      case 'deleteArticle':
        return audit(tx, actorId, 'ARTICLE_DELETE', 'Article', (await tx.article.delete({ where: { id: input.id } })).id)
      case 'deleteBanner':
        return audit(tx, actorId, 'BANNER_DELETE', 'Banner', (await tx.banner.delete({ where: { id: input.id } })).id)
      case 'moderate':
        await tx.review.update({ where: { id: input.id }, data: { visible: input.visible } })
        return audit(tx, actorId, input.visible ? 'REVIEW_SHOW' : 'REVIEW_HIDE', 'Review', input.id)
      case 'customer':
        await tx.user.update({ where: { id: input.id, role: 'CUSTOMER' }, data: { disabled: input.disabled } })
        return audit(tx, actorId, input.disabled ? 'CUSTOMER_DISABLE' : 'CUSTOMER_ENABLE', 'User', input.id)
      default:
        throw new ApiError(400, 'Thao tác không được hỗ trợ ở trang quản trị.')
    }
  })
}
