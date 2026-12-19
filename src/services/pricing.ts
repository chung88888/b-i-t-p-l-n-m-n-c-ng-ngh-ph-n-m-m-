import type { FlashSale } from '../types/forge'

type SaleWindow = { price: number; startsAt: Date; endsAt: Date }
type ScheduledProduct = { price: number; flashSale: SaleWindow | null }

export function activeSale(product: ScheduledProduct, now: Date) {
  const { flashSale: sale, price } = product
  return sale && sale.price < price && sale.startsAt <= now && now < sale.endsAt ? sale : null
}

export function storefrontPricing(product: ScheduledProduct & { oldPrice: number | null }, now: Date) {
  const active = activeSale(product, now)
  const sale = product.flashSale
  const flashSale: FlashSale | null = sale && sale.price < product.price && sale.endsAt > now ? {
    price: sale.price, startsAt: sale.startsAt.toISOString(), endsAt: sale.endsAt.toISOString(),
  } : null
  return { price: active?.price ?? product.price, oldPrice: active ? product.price : product.oldPrice, flashSale }
}
