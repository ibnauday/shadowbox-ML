# Shadowbox by Memory Lane

A mobile website where customers design a Shadowbox gift from a ready design, approve a proof, pay by bKash or Nagad, and follow their order. The team runs everything from the admin pages on the same website. There is no app to install: customers open a link.

## What's in here

| Folder | What it is |
| --- | --- |
| `src/` | The website: customer shop, and admin pages at `/#/admin` (loaded only for staff) |
| `server/` | The API: Node.js + TypeScript + PostgreSQL. Orders, payments, photos, staff logins, cleanup |
| `shared/` | Code both use: designs, prices, message texts, types |
| `deploy/` | nginx settings for the live server |

## Test on your Mac with Docker

1. In GitHub Desktop, pull the latest changes.
2. Open Terminal in the project folder and run:

   ```
   docker compose up
   ```

   The first start takes a few minutes while it downloads and installs.
3. Open:
   - Shop: http://localhost:5173
   - Admin: http://localhost:5173/#/admin (username `owner`, password `change-me-now`)
   - API check: http://localhost:8787/api/health

Stop with `Ctrl + C`. Your test orders stay in the database. To wipe everything and start fresh: `docker compose down -v`.

To change the first owner password, copy `.env.example` to `.env` and edit it **before** the first start. After that, change it in Admin > Team.

### Try the production build

```
docker compose -f docker-compose.prod.yml up --build
```

Then open http://localhost:8080. This is exactly what runs on the real server.

## How orders work now (manual mode)

1. The customer picks a design, adds photos, approves the watermarked proof.
2. At checkout they choose bKash or Nagad, full payment or a ৳300 advance, send the money in their app, and type the **TrxID**.
3. The order appears in Admin under **Payment to check**. The owner checks the TrxID in the bKash or Nagad app and taps **Payment received** or **Not found**. If not found, the customer sees why and can enter the TrxID again.
4. The team moves the order through Printing, Crafting, crafting photo, Shipped, Delivered.
5. At every step, **Message the customer** has a ready-written message. Tapping WhatsApp or SMS opens it with the text filled in, and the send is logged.

The same TrxID can't be used for two orders. Prices are always calculated on the server.

## Privacy cleanup (runs every hour)

- Customer photos and crafting photos: deleted **3 days after delivery**.
- Unfinished designs: deleted **7 days** after the last change.
- Orders whose payment was never confirmed: cancelled after 7 days, photos deleted.
- The order record (name, address, prices, history) is kept for your accounts.

Change the numbers with `PHOTO_DAYS_AFTER_DELIVERY` and `DRAFT_DAYS`.

## Staff roles

| Role | Can do |
| --- | --- |
| Owner | Everything: payments, settings, team, cancel orders |
| Designer | Designs, elements, backgrounds, print files, move to Printing |
| Crafter | Printing, Crafting, upload crafting photos |
| Delivery | Shipped, Delivered |

## Adding the APIs later

Everything is ready for automatic payments and messages, switched off for now:

- `server/src/connectors/payments.ts`: add a bKash, Nagad, SSLCOMMERZ or PortPos class, then set `PAYMENT_PROVIDER`.
- `server/src/connectors/messaging.ts`: add the WhatsApp Cloud API or an SMS gateway, then set `WHATSAPP_PROVIDER` or `SMS_PROVIDER`.
- `server/src/storage.ts`: swap the server-disk store for Cloudflare R2 when photos outgrow the disk.

The order flow and the screens don't change.

## Tests

```
cd server && npm install && npm test
```

The API tests need PostgreSQL. With Docker running: `docker compose exec api npm test` uses the Docker database (set `TEST_DATABASE_URL=postgres://shadowbox:shadowbox@db:5432/shadowbox_test`).

## Without Docker

Needs Node.js 22 and PostgreSQL 16.

```
npm install && npm --prefix server install
npm --prefix server run dev      # API on :8787, needs DATABASE_URL
npm run dev                      # website on :5173
```
