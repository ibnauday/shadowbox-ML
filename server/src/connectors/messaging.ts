// Message connectors for WhatsApp and SMS. At launch both are "manual": the
// admin gets a ready-written message and a one-tap link, and the send is logged.
// To switch on an API later (WhatsApp Cloud API, an SMS gateway), write a class
// with `send`, add it to `channels`, and set WHATSAPP_PROVIDER or SMS_PROVIDER.
export type Channel = 'whatsapp' | 'sms'

export interface OutgoingMessage {
  to: string // 8801XXXXXXXXX
  body: string
  imageUrl?: string
}

export type SendResult =
  | { mode: 'manual'; link: string } // the admin opens this link to send it
  | { mode: 'api'; providerId: string }

export interface MessageChannel {
  name: string
  send(msg: OutgoingMessage): Promise<SendResult>
}

const manualWhatsApp: MessageChannel = {
  name: 'manual',
  async send({ to, body }) {
    return { mode: 'manual', link: `https://wa.me/${to.replace(/\D/g, '')}?text=${encodeURIComponent(body)}` }
  },
}

const manualSms: MessageChannel = {
  name: 'manual',
  async send({ to, body }) {
    return { mode: 'manual', link: `sms:+${to.replace(/\D/g, '')}?body=${encodeURIComponent(body)}` }
  },
}

const channels: Record<Channel, Record<string, MessageChannel>> = {
  whatsapp: { manual: manualWhatsApp },
  sms: { manual: manualSms },
}

export function messageChannel(channel: Channel, provider: string): MessageChannel {
  const c = channels[channel][provider]
  if (!c) throw new Error(`${channel} provider "${provider}" is not set up yet. Use manual.`)
  return c
}
