// Payment connectors. At launch only "manual" is used: the customer sends money
// by bKash or Nagad and types the TrxID, and the team checks it in the admin.
// To add a gateway later (bKash PGW, Nagad, SSLCOMMERZ, PortPos), write a class
// with this interface, add it to `providers`, and set PAYMENT_PROVIDER.
import type { Order } from '../../../shared/types.ts'

export interface PaymentProvider {
  name: string
  /** manual: the customer pays outside the site and submits a TrxID. redirect: the site sends them to the gateway. */
  kind: 'manual' | 'redirect'
  /** For gateways: create a payment and return the page to send the customer to. */
  start?(order: Order, returnUrl: string): Promise<{ redirectUrl: string }>
  /** For gateways: confirm a payment from the gateway's callback. */
  verify?(params: Record<string, string>): Promise<{ orderId: string; paid: number; trxid: string }>
}

const manual: PaymentProvider = { name: 'manual', kind: 'manual' }

const providers: Record<string, PaymentProvider> = { manual }

export function paymentProvider(name: string): PaymentProvider {
  const p = providers[name]
  if (!p) throw new Error(`Payment provider "${name}" is not set up yet. Use PAYMENT_PROVIDER=manual.`)
  return p
}
