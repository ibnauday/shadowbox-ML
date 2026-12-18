// All settings come from environment variables, so the same code runs on localhost and the live server.
const env = process.env

export const config = {
  port: Number(env.PORT ?? 8787),
  databaseUrl: env.DATABASE_URL ?? 'postgres://shadowbox:shadowbox@localhost:5432/shadowbox',
  uploadDir: env.UPLOAD_DIR ?? './uploads',
  // The website address, used inside customer messages. Empty = no link.
  siteUrl: (env.SITE_URL ?? '').replace(/\/$/, ''),
  // First owner account, created when the staff table is empty.
  ownerUsername: env.OWNER_USERNAME ?? 'owner',
  ownerPassword: env.OWNER_PASSWORD ?? 'change-me-now',
  // Retention rules.
  photoDaysAfterDelivery: Number(env.PHOTO_DAYS_AFTER_DELIVERY ?? 3),
  draftDays: Number(env.DRAFT_DAYS ?? 7),
  cleanupEveryMinutes: Number(env.CLEANUP_EVERY_MINUTES ?? 60),
  // Connectors. "manual" = the team does it by hand from the admin.
  paymentProvider: env.PAYMENT_PROVIDER ?? 'manual',
  whatsappProvider: env.WHATSAPP_PROVIDER ?? 'manual',
  smsProvider: env.SMS_PROVIDER ?? 'manual',
  maxUploadBytes: 8 * 1024 * 1024,
  // Limits on logins, orders and uploads per visitor. Turned off only in tests.
  rateLimit: env.RATE_LIMIT !== 'off',
}
export type Config = typeof config
