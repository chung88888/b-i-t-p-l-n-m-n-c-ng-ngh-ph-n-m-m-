import 'dotenv/config'
import { existsSync, readdirSync } from 'node:fs'
import type { Prisma } from '@prisma/client'
import { db } from '../src/lib/db'
import { hashPassword } from '../src/lib/password'
import { accessories, grades, kits, series } from './catalog'
import { articles } from './content'

const demoUsers = [
  { id: 'demo-admin', email: 'admin@forge.test', name: 'Quản trị Forge', role: 'ADMIN', variable: 'DEMO_ADMIN_PASSWORD' },
  { id: 'demo-customer', email: 'customer@forge.test', name: 'Phi công Forge', role: 'CUSTOMER', variable: 'DEMO_CUSTOMER_PASSWORD' },
] as const

async function main() {
  const users = await Promise.all(demoUsers.map(async ({ variable, ...user }) => {
    const password = process.env[variable]
    if (!password || password.length < 8 || password.length > 128) {
      throw new Error(`Cần mật khẩu 8–128 ký tự trong ${variable}.`)
    }
    return { ...user, passwordHash: await hashPassword(password) }
  }))
  const files = existsSync('public/images') ? readdirSync('public/images') : []
  const images = (number: number) => {
    const prefix = String(number).padStart(2, '0')
    const gallery = files.filter((file) => new RegExp(`^${prefix}[-_]\\w[\\w-]*\\.webp$`, 'i').test(file))
    return [`${prefix}.webp`, ...gallery.sort().slice(0, 11)].map((file, position) => ({ path: `/images/${file}`, position }))
  }

  await db.$transaction(async (tx) => {
    for (const user of users) {
      await tx.user.upsert({ where: { email: user.email }, create: user, update: {} })
    }
    for (const name of grades) await tx.grade.upsert({ where: { name }, create: { name }, update: {} })
    for (const name of series) await tx.series.upsert({ where: { name }, create: { name }, update: {} })
    for (const name of ['Mô hình', ...accessories.map((item) => item.category)]) {
      await tx.category.upsert({ where: { name }, create: { name }, update: {} })
    }
    for (const name of ['Bandai', 'Forge Select']) await tx.brand.upsert({ where: { name }, create: { name }, update: {} })

    async function saveSeedProduct(number: number, data: Omit<Prisma.ProductCreateInput, 'id' | 'images' | 'createdAt'>) {
      const id = `forge-${String(number).padStart(2, '0')}`
      const gallery = images(number)
      await tx.product.upsert({
        where: { id },
        create: { ...data, id, createdAt: new Date(Date.UTC(2026, 11, number - 19)), images: { create: gallery } },
        update: {},
      })
      // A later seed can discover gallery images added after the database was initialized.
      const current = await tx.productImage.findMany({ where: { productId: id }, select: { path: true, position: true } })
      if (!current.some((entry) => entry.path === gallery[0].path)) return
      const nextPosition = Math.max(...current.map((entry) => entry.position)) + 1
      const additions = gallery.filter((entry) => !current.some((image) => image.path === entry.path))
      if (additions.length) await tx.productImage.createMany({
        data: additions.map(({ path }, index) => ({ productId: id, path, position: nextPosition + index })),
      })
    }

    const scaleByGrade = { EG: '1/144', HG: '1/144', RG: '1/144', MG: '1/100', PG: '1/60', SD: 'SD', FM: '1/100', MGEX: '1/100' }
    const heightByGrade = { EG: 13, HG: 14, RG: 15, MG: 19, PG: 30, SD: 9, FM: 19, MGEX: 20 }
    for (const [index, [name, grade, seriesIndex, price, difficulty, detail, highlight]] of kits.entries()) {
      const number = index + 1
      await saveSeedProduct(number, {
        name, price, oldPrice: number % 5 === 1 ? price + 100000 : null,
        description: `${name} thuộc dòng ${series[seriesIndex]}. ${highlight}`,
        accessories: 'Linh kiện trên vỉ, miếng dán theo bộ và sách hướng dẫn lắp ráp.',
        grade: { connect: { name: grade } }, series: { connect: { name: series[seriesIndex] } },
        brand: { connect: { name: 'Bandai' } }, category: { connect: { name: 'Mô hình' } },
        inventory: { create: { stock: number % 11 === 0 ? 2 : 8 + number % 17 } },
        specification: { create: {
          scale: scaleByGrade[grade], height: heightByGrade[grade], difficulty, detail,
          hours: `${difficulty * 2}–${difficulty * 3} giờ`,
        } },
        ...(number <= 3 ? { model: { create: { path: 'demo' } } } : {}),
        preorder: number === 20 || number === 28,
      })
    }

    for (const [index, { name, category, price, description }] of accessories.entries()) {
      await saveSeedProduct(31 + index, {
        name, price, description, accessories: 'Một bộ như mô tả.',
        brand: { connect: { name: 'Forge Select' } }, category: { connect: { name: category } },
        inventory: { create: { stock: 15 + index * 2 } },
        specification: { create: { scale: '', height: 0, difficulty: 1, detail: 1, hours: '' } },
      })
    }

    for (const article of articles) {
      await tx.article.upsert({ where: { id: article.id }, create: article, update: {} })
    }
    await tx.banner.upsert({
      where: { id: 'launch-banner' },
      create: { id: 'launch-banner', title: 'Khám phá mô hình Gundam', image: '/images/01.webp', href: '/san-pham' },
      update: {},
    })
    await tx.coupon.upsert({
      where: { code: 'FORGE10' },
      create: { code: 'FORGE10', percent: 10 },
      update: {},
    })
  }, { timeout: 30_000 })
  console.log('Đã nạp danh mục Forge và hai tài khoản demo.')
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Nạp dữ liệu thất bại.')
  process.exitCode = 1
}).finally(() => db.$disconnect())
