import type { PaymentMethod } from '../types/forge'

// A future gateway uses createIntent and verifies callbacks before any payment status update.
// Its network calls should run after checkout commits, under the order request ID.
export const checkoutPayments = {
  COD: { status: 'PENDING' },
  BANK: { status: 'PENDING' },
} as const satisfies Record<PaymentMethod, { status: 'PENDING' }>
