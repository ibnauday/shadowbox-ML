// Ready-written customer messages. At launch the admin sends them by hand
// (one tap opens WhatsApp or SMS with the text filled in). When the WhatsApp
// or SMS API is switched on, the server sends the same text automatically.
import type { Order, OrderStatus } from './types'
import { tk } from './util'

export function messageFor(o: Order, status: OrderStatus = o.status, siteUrl = ''): string {
  const first = o.customer.name.trim().split(/\s+/)[0] || 'there'
  const link = siteUrl ? ` Track it here: ${siteUrl}/#/order/${o.id}` : ''
  switch (status) {
    case 'new':
      return `Hi ${first}, we got your Shadowbox order ${o.id}. We are checking your ${o.payment.method === 'nagad' ? 'Nagad' : 'bKash'} payment (TrxID ${o.payment.trxid}) and will confirm soon.${link}`
    case 'paid':
      return `Hi ${first}! Your payment of ${tk(o.payment.paid)} is confirmed and order ${o.id} is now in our workshop.${o.payment.due ? ` Please keep ${tk(o.payment.due)} ready for delivery.` : ''}${link}`
    case 'printing':
      return `Hi ${first}, we are printing the photos for your Shadowbox (${o.id}).${link}`
    case 'crafting':
      return `Hi ${first}, our artists are now building your Shadowbox (${o.id}) by hand.${link}`
    case 'photo-sent':
      return `Hi ${first}! Your Shadowbox (${o.id}) is ready. Here is a photo of your finished box. Reply "OK" to ship it, or tell us any small change.${link}`
    case 'shipped':
      return `Hi ${first}, your Shadowbox (${o.id}) is on the way with ${o.courier ?? 'our courier'}${o.tracking ? `, tracking ${o.tracking}` : ''}.${o.payment.due ? ` Please pay ${tk(o.payment.due)} on delivery.` : ''}`
    case 'delivered':
      return `Hi ${first}, your Shadowbox (${o.id}) was delivered. We hope they love it! For your privacy we delete your photos from our system in 3 days.`
    case 'cancelled':
      return `Hi ${first}, your Shadowbox order ${o.id} was cancelled. Message us if this is a mistake.`
  }
}

export function paymentRejectedMessage(o: Order) {
  const first = o.customer.name.trim().split(/\s+/)[0] || 'there'
  return `Hi ${first}, we could not find your payment for order ${o.id} (TrxID ${o.payment.trxid}).${o.payment.note ? ` ${o.payment.note}.` : ''} Please check the TrxID and enter it again on your order page.`
}
