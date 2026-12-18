# Shadowbox by Memory Lane: customiser website (prototype)

Mobile-first shop where customers pick a design by occasion, customise it (photos, text, elements,
background, size), approve a watermarked PDF proof, pay, and follow the order. Includes the team admin:
orders board, design builder, element/background upload, print-ready PDF pack, crafting-photo upload
with WhatsApp message.

## Test with Docker (easiest)
1. Install Docker Desktop and GitHub Desktop.
2. In GitHub Desktop: File > Clone repository > `ibnauday/shadowbox-ML`.
3. Open a terminal in that folder (GitHub Desktop: Repository > Open in Terminal) and run:

       docker compose up dev

4. Open http://localhost:5173. Changes to the code reload the page automatically. Stop with Ctrl+C.

To test the production build the real server will use: `docker compose --profile prod up --build web`,
then open http://localhost:8080.

## Test without Docker (localhost)
1. Install Node.js 20 or newer from https://nodejs.org
2. In this folder run:

       npm install
       npm run dev

3. Open http://localhost:5173 in your browser. To test on your phone, run `npm run dev -- --host`
   and open the "Network" address it prints, with the phone on the same Wi-Fi.

## Other commands
    npm run build          # static site in dist/
    npm run build:preview  # single-page build in dist-preview/ (used for the Claude preview link)

Admin: open `#/admin`, preview PIN 2580.

## Structure
- `src/data/catalog.ts` – categories, starter designs, backgrounds, sizes, prices (sample values)
- `src/data/elements.tsx` – built-in element artwork (stand-ins until real element photos are uploaded)
- `src/components/ShadowboxSVG.tsx` – the renderer used for preview, proof and print (layouts in mm-scaled units)
- `src/lib/export.ts` – watermarked proof PDF and workshop print pack (300 dpi artwork, crop marks, cut sheet, pick list)
- `src/lib/store.ts` – data layer; today it saves in the browser (IndexedDB). Swap for Supabase next.
- `src/pages/` – customer screens; `src/pages/admin/` – team screens

## Not yet real (next phase)
- Shared database and staff logins (Supabase), so orders from customers' phones reach the admin
- Payment gateway (SSLCommerz or bKash/Nagad direct)
- WhatsApp Business API auto-send, SMS fallback
- Automatic background removal for the main cut-out
- Print pack in the exact Canva format
