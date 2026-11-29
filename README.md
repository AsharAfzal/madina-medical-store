# Madina Medical Store (Next.js, dynamic)

Customers: browse medicines, place cash-on-delivery orders. Admin at /admin: see orders, upload a new rate list.

## Setup on Vercel
1. Vercel project > Storage > add **Upstash Redis** (Marketplace) and connect it to this project.
2. Project > Settings > Environment Variables, add:
   - `ADMIN_PASSWORD`  a long password only you know
   - `RESEND_API_KEY`  from resend.com (sign up with the same email as ORDER_EMAIL)
   - `ORDER_EMAIL`     Asharafzal54@gmail.com
3. Redeploy. Open `/admin`, log in, upload your rate list.

Prices: TP + 15%, or TP + 10% for tax items (`lib/price.js`). `data/medicines.json` is only the starting list used before the first upload.
Local run: copy `.env.example` to `.env.local`, fill it in, `npm install`, `npm run dev`.
