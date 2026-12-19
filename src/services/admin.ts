import { ApiError } from '../lib/api-error'
import { db, serializable } from '../lib/db'
import { product as productInput, type ActionInput } from '../validators/forge'

export async function saveProduct(input: ActionInput<'product'>['data'], actorId?: string, legacySnapshot = false) {
  const {
    id, grade, series, brand, category, stock, images, model,
    scale, height, difficulty, detail, hours, ...fields
  } = productInput.parse(input)
  await serializable(async (tx) => {
    const [gradeRow, seriesRow, brandRow, categoryRow] = await Promise.all([
      grade ? tx.grade.upsert({ where: { name: grade }, create: { name: grade }, update: {} }) : null,
      series ? tx.series.upsert({ where: { name: series }, create: { name: series }, update: {} }) : null,
      tx.brand.upsert({ where: { name: brand }, create: { name: brand }, update: {} }),
      tx.category.findUniqueOrThrow({ where: { name: category } }),
    ])
    const specification = { scale, height, difficulty, detail, hours }
    const data = {
      ...fields, gradeId: gradeRow?.id ?? null, seriesId: seriesRow?.id ?? null,
      brandId: brandRow.id, categoryId: categoryRow.id,
    }
    const imageRows = images.map((path, position) => ({ path, position }))
    const recordAdjustment = async (productId: string, previousStock: number) => {
      if (previousStock !== stock) await tx.inventoryMovement.create({
        data: { productId, actorId, reason: 'ADJUSTMENT', balance: stock, delta: stock - previousStock },
      })
      if (actorId) await tx.auditLog.create({
        data: { actorId, action: id ? 'PRODUCT_UPDATE' : 'PRODUCT_CREATE', targetType: 'Product', targetId: productId },
      })
    }
    if (!id) {
      const product = await tx.product.create({
        data: {
          ...data, inventory: { create: { stock } }, images: { create: imageRows },
          specification: { create: specification }, ...(model ? { model: { create: { path: model } } } : {}),
        },
      })
      await recordAdjustment(product.id, 0)
      return
    }

    const previous = await tx.product.findUniqueOrThrow({
      where: { id }, select: { price: true, oldPrice: true, flashSale: true, inventory: { select: { stock: true } } },
    })
    if (!legacySnapshot && stock !== (previous.inventory?.stock ?? 0)) {
      throw new ApiError(409, 'Tồn kho đã thay đổi. Tải lại trang và dùng mục Tồn kho để điều chỉnh.')
    }
    const sale = legacySnapshot ? previous.flashSale : null
    // A legacy editor can submit the public price pair after the sale ends.
    if (sale && sale.startsAt <= new Date() && data.price === sale.price && data.oldPrice === previous.price) {
      data.price = previous.price
      data.oldPrice = previous.oldPrice
    }
    await tx.product.update({
      where: { id },
      data: {
        ...data, inventory: { upsert: { create: { stock }, update: { stock } } },
        specification: { upsert: { create: specification, update: specification } },
      },
    })
    await recordAdjustment(id, previous.inventory?.stock ?? 0)
    if (previous.price !== data.price) await tx.priceHistory.create({
      data: { productId: id, actorId, oldPrice: previous.price, newPrice: data.price },
    })
    await tx.productImage.deleteMany({ where: { productId: id } })
    await tx.productImage.createMany({ data: imageRows.map((row) => ({ ...row, productId: id })) })
    if (model) {
      await tx.productModel3D.upsert({
        where: { productId: id }, create: { productId: id, path: model }, update: { path: model },
      })
    } else {
      await tx.productModel3D.deleteMany({ where: { productId: id } })
    }
  })
}

export async function saveCategory({ id, ...data }: ActionInput<'category'>['data']) {
  if (id) await db.category.update({ where: { id }, data })
  else await db.category.create({ data })
}

export async function saveCoupon({ id, ...data }: ActionInput<'coupon'>['data']) {
  if (id) await db.coupon.update({ where: { id }, data })
  else await db.coupon.create({ data })
}

export async function saveArticle({ id, ...data }: ActionInput<'article'>['data']) {
  if (id) await db.article.update({ where: { id }, data })
  else await db.article.create({ data })
}

export async function saveBanner({ id, ...data }: ActionInput<'banner'>['data']) {
  if (id) await db.banner.update({ where: { id }, data })
  else await db.banner.create({ data })
}
