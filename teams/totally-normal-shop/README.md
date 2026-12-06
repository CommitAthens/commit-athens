# animal-shopping

Repo: [pav.gg/animal](https://pav.gg/animal)

An eshop for customers that are not people: animals, cars and so on. The idea and layout are in [AGENTS.md](AGENTS.md).

- `frontend/` — React app
- `backend/` — API
- `admin/` — admin page

## Run it locally

Shop (needs bun, `mise install` gets the versions in `frontend/mise.toml`):

```sh
cd frontend
bun install
bun dev        # http://localhost:5173
```

The shop still uses the mock in `frontend/src/api/mock.ts`, so it works without the backend.

API (needs Ruby 3.4):

```sh
cd backend
bin/setup --skip-server   # gems and database
bin/rails db:seed         # sample data
bin/rails server          # http://localhost:3000, admin login admin/admin
```

Admin page: open `admin/index.html` in a browser.

## Deploy

The shop deploys to Vercel through `vercel.json`, which builds `frontend/` as a Vite app and serves `index.html` for every page so the router can handle paths like `/cart`. The backend isn't deployed there.
