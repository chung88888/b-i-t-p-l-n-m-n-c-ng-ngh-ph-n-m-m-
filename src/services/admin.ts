import { db, serializable } from '../lib/db'
import type { ActionInput } from '../validators/forge'

export async function saveProduct(input: ActionInput<'product'>['data']) {
  const {
    id, grade, series, brand, category, stock, images, model,
    scale, height, difficulty, detail, hours, ...fields
  } = input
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
    if (!id) {
      await tx.product.create({
        data: {
          ...data, inventory: { create: { stock } }, images: { create: imageRows },
          specification: { create: specification }, ...(model ? { model: { create: { path: model } } } : {}),
        },
      })
      return
    }

    await tx.product.update({
      where: { id },
      data: {
        ...data, inventory: { upsert: { create: { stock }, update: { stock } } },
        specification: { upsert: { create: specification, update: specification } },
      },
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
