# FoodEx setup guide

Step-by-step instructions to install FoodEx, connect its database, set up the TVs and put it
online. For what FoodEx does and how it works, see the [README](README.md).

| Screen | Address | Who uses it |
|---|---|---|
| TV 1 | `/tv/1` | Live price board, first half of the menu |
| TV 2 | `/tv/2` | Live price board, second half of the menu |
| TV 3 | `/tv/3` | Lowest & highest prices right now, ticker tape, crash banner |
| Full menu | `/tv/all` | Every dish on one screen (for a single TV or monitor) |
| Counter | `/counter` | Cashier: takes orders, prints bills (staff password) |
| Kitchen | `/kitchen` | Cooks: see orders by token number (staff password) |
| Admin | `/admin` | Owner: menu, photos, TV split, market controls, sales (admin password) |

---

## 1. Try it right now (no accounts needed)

You need **Node.js** (already installed on this computer). Open a terminal in this folder and run:

```bash
npm install
```

```bash
npm run dev
```

Then open **http://localhost:3000** in your browser.

Until you connect a database (step 2), FoodEx runs in **preview mode**: every screen works with
18 sample dishes (9 per TV) and a simulated market inside your browser. A blue "PREVIEW" badge
shows in the top bar. You can already change dishes and photos in **admin → Menu**; in preview
mode those changes are kept in this browser only (and show on its TV tabs).
**Restore sample menu** undoes them.

To stop the app, press `Ctrl + C` in the terminal.

---

## 2. Create your free database (Supabase)

1. Go to **https://supabase.com**, sign up (free) and click **New project**.
   Pick a name (e.g. `foodex`), set a database password (save it somewhere), choose the region
   closest to you (e.g. *Mumbai*), and wait about a minute while it is created.
2. In the left menu open **SQL Editor** → **New query**.
3. Open the file [`supabase/setup.sql`](supabase/setup.sql) from this folder, copy **everything**,
   paste it into the editor and click **Run**. You should see "Success".

   This creates the tables, all the pricing rules, the 18 sample dishes, live updates, photo
   storage, and the scheduler that lowers prices every few seconds. It is safe to run again later.

---

## 3. Connect FoodEx to the database

1. In Supabase, open **Project Settings** (gear icon) → **API Keys**. You need three things:
   - **Project URL** (also shown on the project home page), like `https://abcd1234.supabase.co`
   - the **Publishable key** (starts with `sb_publishable_`; older projects call it the *anon public* key)
   - a **Secret key** (starts with `sb_secret_`; older projects call it *service_role*). **Keep this one private.**
2. In this folder, make a copy of `.env.example` and name the copy **`.env.local`**.
3. Open `.env.local` in Notepad and fill in:
   - the three Supabase values from above
   - `STAFF_PASSWORD`: the password your cashiers and cooks will type
   - `ADMIN_PASSWORD`: your own password for the admin portal (make it different)
   - `SESSION_SECRET`: any long random text. You can generate one with:

     ```bash
     node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
     ```
4. Stop the app (`Ctrl + C`) and start it again with `npm run dev`.

The PREVIEW badge disappears and the **LIVE** dot means you're connected.

---

## 4. Put it online for free (Vercel)

So that the TVs, counter and kitchen can all reach FoodEx from anywhere:

1. The code is already in your private GitHub repository **tejass0027/foodex**.
2. Create a free account at **https://vercel.com** using "Continue with GitHub".
3. Click **Add New… → Project**, choose the `foodex` repository, and click **Import**.
4. Open **Environment Variables** and add the same six values from your `.env.local`
   (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`,
   `STAFF_PASSWORD`, `ADMIN_PASSWORD`, `SESSION_SECRET`).
5. Click **Deploy**. After a minute or two you get an address like `https://foodex-yourname.vercel.app`.
   Use it on the TVs (`/tv/1`, `/tv/2`, `/tv/3`), the counter (`/counter`) and the kitchen (`/kitchen`).

If you ever change an environment variable in Vercel, open **Deployments → ⋯ → Redeploy** so it takes effect.

---

## 5. Setting up the TVs

Each TV just needs a web browser. Any of these work: a mini-PC or old laptop connected by HDMI
(most reliable), a Fire TV Stick (Silk browser), an Android TV box with Chrome, or the smart
TV's own browser.

1. On TV 1 open `https://YOUR-SITE/tv/1`, on TV 2 open `/tv/2`, on TV 3 open `/tv/3`.
2. **Click anywhere on the page, or press `F`**, to go full screen. Press `F` again to leave full screen.
3. In the TV's settings, turn off sleep / screen saver / eco power-off, and set the picture size to
   **"Just Scan" / "Screen Fit"** so the edges aren't cut off.

**Dishes per page.** Set it for all TVs in *admin → Market controls → Market rules*. To give one
screen its own size, add `?per=` to its address, e.g. `/tv/1?per=16` (choices: 4, 6, 9, 12, 16).

**Only one TV or monitor?** Open `/tv/all` instead of `/tv/1` and `/tv/2`.

**One computer driving all three TVs.** In Windows *Settings → Display*, choose *Extend these
displays*. Then make a file called `foodex-tvs.bat` with these three lines (use your own address):

```bat
start "" "C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk --user-data-dir=C:\foodex\tv1 --window-position=0,0 https://foodex-yourname.vercel.app/tv/1
start "" "C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk --user-data-dir=C:\foodex\tv2 --window-position=1920,0 https://foodex-yourname.vercel.app/tv/2
start "" "C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk --user-data-dir=C:\foodex\tv3 --window-position=3840,0 https://foodex-yourname.vercel.app/tv/3
```

Double-click it and each TV opens its screen full screen. To start it automatically, press
`Win + R`, type `shell:startup`, and put the file in that folder. `Alt + F4` closes a kiosk window.

**Printing bills.** In the print window choose your 80 mm receipt printer and set margins to *None*.

---

## Checking the pricing rules

```bash
npm run test:pricing
```

Runs 23 automated checks of every pricing rule against the real database code (no Supabase needed).

---

## Troubleshooting

- **The LIVE dot stays grey.** Check the three Supabase values in `.env.local` (or in Vercel),
  then restart / redeploy. Make sure you ran `supabase/setup.sql`.
- **Prices never drop.** In Supabase open **Integrations → Cron** (or *Database → Cron Jobs*) and check
  the `foodex-tick` job exists. Running `setup.sql` again creates it. While a TV screen is open, it
  also keeps the market moving.
- **"Upload failed" when adding a photo.** Run `supabase/setup.sql` again (it creates the photo storage).
- **Wrong password / "Passwords are not set up yet".** Check `STAFF_PASSWORD`, `ADMIN_PASSWORD` and `SESSION_SECRET`.
- **The app stopped working after a quiet week.** Free Supabase projects pause after 7 days without use.
  Open your project on supabase.com and click **Restore**.

---

## For developers

- Next.js 16 (App Router) · React 19 · Tailwind CSS 4 · Framer Motion · Recharts · Supabase (Postgres, Realtime, Storage, pg_cron)
- `supabase/setup.sql`: schema, row-level security and all pricing logic (`place_order`, `tick`, crash/reset/demo functions)
- `src/lib/use-market.ts`: live data hook (Realtime + reconnect + server clock sync); `src/lib/preview.ts`: preview-mode simulator and local menu edits
- `src/components/tv`, `counter`, `kitchen`, `admin`: the screens; `src/app/api`: password-checked server routes
- `scripts/test-pricing.mjs`: pricing tests on PGlite (in-memory Postgres)
