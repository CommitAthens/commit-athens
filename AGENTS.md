# animal-shopping

Hackathon project. Keep things simple and easy.

## The idea

An eshop whose customers are not people. The customer is an animal, or a thing like a car.

- On first visit the customer picks what they are (monkey, cat, dog, car, more to come). The choice is kept in localStorage.
- What they are decides everything they see:
  - the products on sale
  - the currency, which is fictional and different per kind (monkeys pay in bananas, cars in octane)
  - the shop theme: colors, borders, corners, font. All themes are light, no dark mode.
  - the delivery message at the end, like "a monkey will bring you the items"
- All pictures are meme GIFs and images, with meme-style captions. No emoji anywhere, in the UI or in the data.
- The full flow is: pick what you are → store → cart → checkout → delivery screen.

## Where things are

- `frontend/` is the React app (Vite + TypeScript). Use bun: `bun install`, `bun dev`, `bun run build`.
- `backend/` will be the API. It is not built yet.
- Until the backend exists, the frontend uses a mock. The app only talks to the backend through `frontend/src/api`, and the mock in `frontend/src/api/mock.ts` holds all kinds, themes, products and delivery messages. To add a new kind of customer, add it there.
- Pictures come from Giphy. Each kind, product and delivery has a `meme` search phrase, and `frontend/src/Meme.tsx` shows the first GIF Giphy returns for it (`frontend/src/giphy.ts`). It needs `VITE_GIPHY_API_KEY` in `frontend/.env.local` (see `frontend/.env.example`); without it a placeholder shows.
- Shared state (chosen kind, cart, last order) lives in `frontend/src/shop.tsx` and is saved to localStorage.
