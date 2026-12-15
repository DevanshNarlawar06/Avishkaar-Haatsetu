# HaatSetu Bazaar

The buyers' side of HaatSetu: https://haatsetu-bazaar.vercel.app

```
npm install
npm run dev      # http://localhost:3001
npm test         # demo pieces have photos and are priced above the wage floor
```

Copy `.env.example` to `.env.local` to point it at another API. It defaults to the live one.

- **Listings** come from `GET /catalog/products` through `src/app/api/live`. A piece appears once its maker approves it for their page in the studio.
- **Demo pieces** are in `src/content/catalogue.ts`, so the shop is never empty, even while the API wakes up. They are labelled Demo and their orders are sent nowhere.
- **Orders** for real pieces go through `src/app/api/order` to the maker's inbox in the studio. The price is read from the API, not the browser. No money is taken here.
- **Bag, saved pieces, orders and reviews** are kept on the buyer's device. There are no accounts.
- **Explore** (`src/app/explore`) deals the pieces in random order: left passes, right opens the buy sheet.
- **Look**: `katha.css` and `film.css` are copies from `web/`. Change them there first.
- **Photos** are from Wikimedia Commons; credits are in `src/content/credits.json` and the footer.

Deploy: `npx vercel deploy --prod` from this folder.
