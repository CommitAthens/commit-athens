# animal-shopping

Hackathon project. Keep things simple and easy.

Short link to this repo: https://pav.gg/animal

## The idea

An eshop whose customers are not people. The customer is an animal, or a thing like a car. It can also be a character, like Hercules.

- On first visit the customer picks what they are (monkey, cat, dog, car, more to come). The choice is kept in localStorage.
- What they are decides everything they see:
  - the products on sale
  - the currency, which is fictional and different per kind (monkeys pay in bananas, cars in mileage, so a car pays "20km")
  - the shop theme: colors, borders, corners, font. All themes are light, no dark mode.
  - delivery: a normal option and a "fast" one that costs extra, each with a fee in the kind's currency, and the message at the end, like "a monkey will bring you the items"
- All pictures are silly, funny photos of the real things. No emoji anywhere, in the UI or in the data, and no memes.
- The full flow is: pick what you are → store → cart → checkout (address, delivery option, pay) → delivery screen, which animates the courier on its way (quicker for fast delivery).

## Where things are

- `frontend/` is the React app (Vite + TypeScript). Use bun: `bun install`, `bun dev`, `bun run build`.
- `backend/` will be the API. It is not built yet.
- Until the backend exists, the frontend uses a mock. The app only talks to the backend through `frontend/src/api`, and the mock in `frontend/src/api/mock.ts` holds all kinds, themes, products and delivery options. To add a new kind of customer, add it there.
- Photos are local files in `frontend/public/photos`, taken from Wikimedia Commons. `CREDITS.md` in that folder lists each photo's source and licence; add a line there when adding a photo.
- Shared state (chosen kind, cart, last order) lives in `frontend/src/shop.tsx` and is saved to localStorage.
