# HaatSetu Bazaar

The buyers' side of HaatSetu: https://haatsetu-bazaar.vercel.app

```
npm install
npm run dev      # http://localhost:3001
npm test         # demo pieces, delivery prices and dates
```

Copy `.env.example` to `.env.local` to point it at another API. It defaults to the live one.

- **Listings** come from `GET /catalog/products` through `src/app/api/live`. A piece appears once its maker approves it for their page in the studio.
- **Demo pieces** are in `src/content/catalogue.ts`, so the shop is never empty, even while the API wakes up. The shop does not label them (the owner's choice, for the demo); the launch screen after Pay says it all is a demo.
- **Checkout** (`src/app/checkout`) is address, delivery, payment. Pay always ends at a "launching very soon" screen: nothing is charged, no order is kept and no maker is messaged. Keep it free of card and UPI fields until there is a real payment provider.
- **Delivery** (`src/lib/delivery.ts`) has the rates, PIN codes, dates, free-delivery limit and cash-on-delivery rules. One parcel per maker. The rates and the 7-day return are placeholders to confirm before launch.
- **Orders at launch**: `src/app/api/order` sends an order to the maker's inbox, with the price read from the API. Checkout does not call it yet; call it once a payment succeeds.
- **Bag, saved pieces, addresses, orders and reviews** are kept on the buyer's device. There are no accounts.
- **Explore** (`src/app/explore`) deals the pieces in random order: left passes, right opens the buy sheet.
- **Look**: `katha.css` and `film.css` are copies from `web/`. Change them there first.
- **Photos** are from Wikimedia Commons; credits are in `src/content/credits.json` and the footer.

Deploy: `npx vercel deploy --prod` from this folder.
