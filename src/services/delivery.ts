import { ApiError } from '../lib/api-error'
import type { DeliveryMethod } from '../types/forge'

export function pickupAddress() {
  return process.env.FORGE_PICKUP_ADDRESS?.trim().slice(0, 300) || null
}

export function requireDeliveryMethod(method: DeliveryMethod) {
  if (method === 'PICKUP' && !pickupAddress()) {
    throw new ApiError(400, 'Cửa hàng chưa hỗ trợ nhận hàng trực tiếp.')
  }
}
