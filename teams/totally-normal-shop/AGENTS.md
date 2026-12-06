# animal-shopping

Hackathon project. Keep things simple and easy. The site is called "Totally Normal Shop", with the tagline "The Unnecessarily Necessary Store".

Short link to this repo: https://pav.gg/animal

## The idea

An eshop whose customers are not people. The customer is an animal, a thing like a car, or a character. Each one is a named persona with their own storefront: Gary the Gorilla, Morgana the Witch, Steve the Sedan, Duchess the Cat, Biscuit the Dog, Hercules the Hero, Anthony the Ant.

- On first visit the customer picks who they are. The choice is kept in localStorage, and the tabs in the header switch persona at any time, and the "Totally Normal Shop" logo goes back to the picker. A link like `/?as=witch` opens the shop as that persona.
- Who they are decides everything they see:
  - the products on sale, each with a tag like "Monkey Tech"
  - the currency, which is fictional and different per persona (Bananas, Bat Wings, Engine KM), and a wallet with a starting balance that orders are paid from
  - the storefront colours and all the wording: hero banner, button labels ("Throw It In The Treehouse"), basket name
  - an animated background (`scene`: scenery, drifting bits, and a character that crosses the screen now and then, like a monkey swinging past for the gorilla) and the emoji that burst from buttons when clicked (`effects`), with a matching sound (`sound`; the sounds are synthesized in `frontend/src/sounds.ts`, there are no audio files)
  - the size of the shop: a persona can set `scale` to shrink the whole UI (the ant's shop is drawn at 40%, with the background left full size)
  - delivery: a normal option and a "fast" one that costs extra, and the message at the end
- All pictures are silly, funny photos of the real things. No memes. Emoji are used in two places only: the animated background and the bursts when a button is clicked; not in text, labels or product pictures. All themes are light pages, no dark mode.
- The full flow is: pick who you are → storefront → basket → checkout (address, delivery option, pay from wallet) → delivery screen, which animates the courier on its way (quicker for fast delivery).

## Design

The look follows the Stitch "Shop" designs: rounded cards, pill buttons, soft shadows, a header card with search, wallet and persona tabs, and a hero banner per storefront. Fonts are Space Grotesk (headings), Nunito (body) and JetBrains Mono (prices). Icons are Material Symbols. The shared styles are in `frontend/src/index.css`; each persona's colours are a `theme` object in the mock, applied as CSS variables.

## Where things are

- `frontend/` is the React app (Vite + TypeScript). Use bun: `bun install`, `bun dev`, `bun run build`.
- `backend/` will be the API. It is not built yet.
- Until the backend exists, the frontend uses a mock. The app only talks to the backend through `frontend/src/api`, and the mock in `frontend/src/api/mock.ts` holds all personas (called `kinds` in code), their themes and wording, products and delivery options. To add a new customer, add it there.
- Photos are local files in `frontend/public/photos`, taken from Wikimedia Commons, 500px wide and saved as WebP to keep them small (`cwebp -q 78 -m 6 -metadata none in.jpg -o name.webp`). `CREDITS.md` in that folder lists each photo's source and licence; add a line there when adding a photo.
- Shared state (chosen persona, cart, wallets, last order) lives in `frontend/src/shop.tsx` and is saved to localStorage.
