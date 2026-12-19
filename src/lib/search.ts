import type { Product } from '../types/forge'

export type SearchProduct = Pick<Product, 'name' | 'sku' | 'grade' | 'series' | 'category' | 'brand'>
export type SearchHit = SearchProduct & Pick<Product, 'id' | 'price' | 'stock' | 'flashSale'> & { image?: string; oldPrice?: number | null }
export type SearchResponse = {
  products: SearchHit[]
  categories: string[]
  popular: string[]
}

export function normalizeSearch(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim()
}

export function searchTokens(query: string) {
  return normalizeSearch(query.slice(0, 100)).split(' ').filter(Boolean).slice(0, 8)
}

function oneEdit(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false
  let first = 0
  while (first < a.length && a[first] === b[first]) first++
  if (a.length === b.length) {
    return a.slice(first + 1) === b.slice(first + 1) ||
      (a[first] === b[first + 1] && a[first + 1] === b[first] && a.slice(first + 2) === b.slice(first + 2))
  }
  return a.length > b.length ? a.slice(first + 1) === b.slice(first) : a.slice(first) === b.slice(first + 1)
}

export function productSearchScore(product: SearchProduct, query: string) {
  const tokens = searchTokens(query)
  const phrase = tokens.join(' ')
  const fields = [product.sku, product.name, product.grade, product.series, product.category, product.brand]
    .map(value => normalizeSearch(value ?? ''))
  if (!tokens.length) return 0
  if (fields[0] === phrase) return 100
  if (fields[1] === phrase) return 90
  const words = fields.join(' ').split(' ')
  let score = 0
  for (const token of tokens) {
    if (words.includes(token)) score += 8
    else if (words.some(word => word.startsWith(token))) score += 4
    else if (token.length >= 4 && words.some(word => oneEdit(word, token))) score += 1
    else return -1
  }
  return score
}

export function matchesProduct(product: SearchProduct, query: string) {
  return productSearchScore(product, query) >= 0
}
