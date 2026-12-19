import { Prisma } from '@prisma/client'
import { db } from '../lib/db'
import { storefrontPricing } from './pricing'
import { normalizeSearch, productSearchScore, searchTokens, type SearchHit, type SearchResponse } from '../lib/search'

const limit = 10
const select = {
  id: true, sku: true, name: true, price: true, oldPrice: true, flashSale: true,
  inventory: { select: { stock: true } },
  images: { select: { path: true }, orderBy: { position: 'asc' }, take: 1 },
  grade: { select: { name: true } },
  category: { select: { name: true } },
  series: { select: { name: true } },
  brand: { select: { name: true } },
} satisfies Prisma.ProductSelect

async function catalogCandidates(query: string) {
  const tokens = searchTokens(query)
  if (!tokens.length) return []
  // KNN GiST limits each token and field before loading product payloads.
  const parts = tokens.flatMap(token => [
    ...['name', 'sku'].map(field => {
      const column = Prisma.raw(`"${field}"`)
      return Prisma.sql`(SELECT "id" FROM "Product" WHERE "active"
        ORDER BY forge_search_text(${column}) <->> ${token} LIMIT 40)`
    }),
    ...['Grade', 'Category', 'Series', 'Brand'].map(table => {
      const relation = Prisma.raw(`"${table}"`)
      const field = Prisma.raw(`"${table.toLowerCase()}Id"`)
      return Prisma.sql`
        (SELECT items."id" FROM (
          SELECT "id", forge_search_text("name") AS term FROM ${relation}
          ORDER BY forge_search_text("name") <->> ${token} LIMIT 6
        ) AS facet CROSS JOIN LATERAL (
          SELECT "id" FROM "Product" WHERE "active" AND ${field} = facet."id"
          ORDER BY "createdAt" DESC LIMIT 40
        ) AS items WHERE ${token} <% facet.term OR facet.term LIKE ${token + '%'})
      `
    }),
  ])
  const fullQuery = normalizeSearch(query)
  const exactAndPhrase = Prisma.sql`
    (SELECT "id" FROM "Product" WHERE "active" AND "sku" = ${query.trim().toUpperCase()})
    UNION
    (SELECT "id" FROM "Product" WHERE "active"
      ORDER BY forge_search_text("name") <->> ${fullQuery} LIMIT 40)
  `
  const ids = await db.$queryRaw<{ id: string }[]>(Prisma.join([exactAndPhrase, ...parts], ' UNION '))
  const products = await db.product.findMany({ where: { id: { in: ids.map(({ id }) => id) }, active: true }, select })
  const now = new Date()
  return products.map((product): SearchHit => ({
    id: product.id, sku: product.sku, name: product.name, ...storefrontPricing(product, now), stock: product.inventory?.stock ?? 0,
    image: product.images[0]?.path, brand: product.brand.name, category: product.category.name,
    grade: product.grade?.name ?? '', series: product.series?.name ?? '',
  })).map(product => ({ product, score: productSearchScore(product, query) }))
    .filter(row => row.score >= 0)
    .sort((a, b) => b.score - a.score || b.product.stock - a.product.stock || a.product.name.localeCompare(b.product.name, 'vi'))
    .map(row => row.product)
}

export async function search(query: string): Promise<SearchResponse> {
  const [products, queries] = await Promise.all([
    catalogCandidates(query),
    db.searchQuery.findMany({ orderBy: [{ count: 'desc' }, { updatedAt: 'desc' }], take: 6 }),
  ])
  return {
    products: products.slice(0, limit),
    categories: [...new Set(products.map(product => product.category))].slice(0, 6),
    popular: queries.map(row => row.query),
  }
}

export async function recordSearch(query: string) {
  const products = await catalogCandidates(query)
  const [top] = products
  if (!top) return
  const term = normalizeSearch(query)
  const facets = [top.name, top.grade, top.series, top.category, top.brand]
  const label = facets.find(value => normalizeSearch(value) === term) || top.name
  if (label.length > 100) return
  await db.searchQuery.upsert({
    where: { query: label }, create: { query: label }, update: { count: { increment: 1 } },
  })
}
