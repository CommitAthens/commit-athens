# Hackathon App

Next.js + Supabase + Tailwind + shadcn/ui. Deploys on Vercel.

## Before the hackathon

1. Create a Supabase project at https://supabase.com/dashboard
2. Open Project Settings > API. Copy the Project URL and the publishable (anon) key.
3. Paste them into `.env.local`. Never use the secret (service_role) key here.
4. Optional: run `supabase/schema.sql` in the Supabase SQL Editor to get an example table.
5. Run `npm run dev` and open http://localhost:3000
6. Sign up, then confirm the email. The `/protected` page shows you are logged in.

## Deploy to Vercel

1. Push this folder to a GitHub repo.
2. In Vercel, import the repo. Set Root Directory to `web` if the repo holds the parent folder.
3. Add the same 2 env vars in Vercel > Settings > Environment Variables.
4. In Supabase > Authentication > URL Configuration:
   - Site URL: the Vercel URL.
   - Redirect URLs: add `http://localhost:3000/**` and `https://<your-app>.vercel.app/**`.

## One Supabase project for local and prod

Local and prod use the same Supabase project, so they share the same keys, users and data.
Test sign-ups and test rows show up in prod too. Use clear test names, then delete them before the demo.

## Where things are

- `app/` pages. `app/protected/` needs login.
- `components/ui/` shadcn components. Add more: `npx shadcn@latest add <name>`
- `lib/supabase/client.ts` Supabase in browser components.
- `lib/supabase/server.ts` Supabase in server components and route handlers.
- `proxy.ts` keeps the login session fresh.
- Toasts: `import { toast } from "sonner"; toast("Saved")`
