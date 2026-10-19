# FoodEx: the live-priced restaurant

FoodEx is a restaurant system where **food prices move like a stock market**:

- Every time a dish is ordered, its price goes **up ₹5** (never above its maximum).
- If a dish isn't ordered for **5 minutes**, its price goes **down ₹5** (never below its minimum).
- The customer always pays the price that was **on screen when the cashier placed the order**.

It has three TV screens, a counter (cashier) screen, a kitchen screen and an admin panel.

| Screen | Address | Who uses it |
|---|---|---|
| TV 1 | `/tv/1` | Live price board, first half of the menu |
| TV 2 | `/tv/2` | Live price board, second half of the menu |
| TV 3 | `/tv/3` | Lowest & highest prices right now, ticker tape, crash banner |
| Full menu | `/tv/all` | Every dish on one screen (for a single TV or monitor) |
| Counter | `/counter` | Cashier: takes orders, prints bills (staff password) |
| Kitchen | `/kitchen` | Cooks: see orders by token number (staff password) |
| Admin | `/admin` | You: menu, TV split, market controls, sales (admin password) |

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

Until you connect a database (step 2), FoodEx runs in **Preview mode**: every screen works with
18 sample dishes (9 per TV) and a simulated market inside your browser. A blue "PREVIEW" badge
shows in the top bar. You can already change dishes and photos in **admin → Menu**: in preview mode
those changes are kept in this browser only (and show on its TV tabs). **Restore sample menu** undoes them.

To stop the app, press `Ctrl + C` in the terminal.

---

## 2. Create your free database (Supabase)

1. Go to **https://supabase.com**, sign up (free) and click **New project**.
   Pick a name (e.g. `foodex`), set a database password (save it somewhere), choose the region
   closest to you (e.g. *Mumbai*), and wait about a minute while it is created.
2. In the left menu open **SQL Editor** → **New query**.
3. Open the file [`supabase/setup.sql`](supabase/setup.sql) from this folder, copy **everything**,
   paste it into the editor and click **Run**. You should see "Success".

   This creates the tables, all the pricing rules, the 18 sample dishes (9 per TV), live updates,
   photo storage, and the scheduler that lowers prices every few seconds.
   It is safe to run again later.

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
   - `ADMIN_PASSWORD`: your own password for the admin panel (make it different)
   - `SESSION_SECRET`: any long random text. You can generate one with:

     ```bash
     node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
     ```
4. Stop the app (`Ctrl + C`) and start it again with `npm run dev`.

The PREVIEW badge disappears and the green **LIVE** dot means you're connected.

---

## 4. Daily use

**Counter (`/counter`)**: tap dishes to add them, use **−/+** for quantities, then
**Review & place order**. The next screen shows the exact prices the customer will pay. If a
price moves while you're showing it (another counter sold the same dish, or a timer ran out),
FoodEx stops you and asks you to tap **Use new prices**, so the customer is never charged
something they didn't see. After placing the order you get a **token number** and a **Print bill**
button (made for 80 mm receipt printers; in the print window choose your receipt printer and
set margins to *None*).

**Kitchen (`/kitchen`)**: new orders appear within a few seconds. Tap **Start preparing →
Mark ready → Collected**. Turn on **Sound** to hear a chime for each new order.

**Admin (`/admin`)**:
- **Sales**: today's revenue, orders, best sellers, revenue by hour, live price chart per dish, and every order (open its bill to reprint).
- **Menu**: add, edit, hide or delete dishes, set usual / lowest / highest price, and change photos
  (click a dish's photo, then **Change photo** to upload one from your phone or computer, or paste a web link).
- **TV screens**: choose which dishes appear on TV 1 and which on TV 2 (or click *Split evenly by category*).
- **Market controls**:
  - *Pause live pricing*: freezes all prices (orders still work).
  - *Market Crash*: every dish drops to its lowest price for X minutes, with a big banner on the TVs, then prices go back.
  - *Demo mode*: simulated customers order every few seconds and prices drop every minute. Use it to show FoodEx to restaurant owners. Demo orders are not counted in sales and never reach the kitchen.
  - *Reset prices*: everything back to its usual price.
  - *Market rules*: change the ₹5 step, the 5-minute timer, GST %, how many dishes each TV page shows, and how fast TV pages switch.

---

## 5. Setting up the three TVs

Each TV just needs a web browser. Any of these work: a smart TV's own browser, a Fire TV Stick
(Silk browser), an Android TV box with Chrome, or a mini-PC / old laptop connected by HDMI.

1. On TV 1 open `https://YOUR-SITE/tv/1`, on TV 2 open `/tv/2`, on TV 3 open `/tv/3`.
2. **Click anywhere on the page, or press `F`**, to go full screen. Press `F` again to leave full screen.
3. Turn off the TV's sleep / screen-saver setting. FoodEx also asks the browser to keep the screen awake.

The TVs are built for 1920×1080 and 4K landscape screens: everything scales automatically, and
there is no mouse cursor or scrollbar. If the internet drops, the **LIVE** dot turns grey; when
it comes back the screen reconnects and catches up by itself. Each TV page shows 9 dishes by default; when a TV has more, it switches pages every 15 seconds.

**How many dishes per page?** Choose it in *admin → Market controls → Market rules → Dishes per TV page*.
On a 45" TV, prices stay readable from about this far:

| Dishes per page | Layout | Prices readable up to |
|---|---|---|
| 4 | 2 × 2, big photos | ~6 m |
| 6 | 3 × 2, big photos | ~4 m |
| 9 (default) | 3 × 3 | ~3.4 m |
| 12 | 4 × 3 | ~3 m |
| 16 | 4 × 4 | ~2.5 m |

Pick a bigger number when customers order close to the TVs, a smaller one when they read from across the room.

**One screen with a different size?** Add `?per=` to that screen's address. For example,
`/tv/1?per=16` shows 16 dishes per page on that screen only (choices: 4, 6, 9, 12, 16), whatever
admin says. Handy for a smaller monitor that people look at from close by.

**Only one TV or monitor?** Open `/tv/all` instead of `/tv/1` and `/tv/2`. It shows the whole menu
on one screen, e.g. `/tv/all?per=16`.

**Tip for a PC / laptop driving a TV:** start Chrome in kiosk mode so it opens full screen automatically:

```bash
"C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk https://YOUR-SITE/tv/1
```

---

## 6. Put it online for free (Vercel)

So that the TVs, counter and kitchen can all reach FoodEx from anywhere:

1. Create a free account at **https://github.com** and a new **private** repository called `foodex`.
2. Upload this project to it. The easiest way is GitHub Desktop (https://desktop.github.com):
   *File → Add local repository* → pick this folder → *Publish repository* (keep "private" ticked).
   Your `.env.local` file with the passwords is **not** uploaded; that's intentional.
3. Create a free account at **https://vercel.com** using "Continue with GitHub".
4. Click **Add New… → Project**, choose your `foodex` repository, and click **Import**.
5. Open **Environment Variables** and add the same six values from your `.env.local`
   (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`,
   `STAFF_PASSWORD`, `ADMIN_PASSWORD`, `SESSION_SECRET`).
6. Click **Deploy**. After a minute or two you get an address like `https://foodex-yourname.vercel.app`.
   Use it on the TVs (`/tv/1`, `/tv/2`, `/tv/3`), the counter (`/counter`) and the kitchen (`/kitchen`).

If you ever change an environment variable in Vercel, open **Deployments → ⋯ → Redeploy** so it takes effect.

---

## How the pricing works (exactly)

- When the cashier places an order, the customer pays the **current price** for every unit.
  Then the price rises by **₹5 per unit** (3 rolls → +₹15), capped at the dish's maximum,
  and that dish's 5-minute timer restarts.
- A dish with no order for 5 minutes drops **₹5**, never below its minimum, and its timer restarts.
  (If the restaurant was closed for an hour, it drops once per 5 minutes missed, down to its minimum.)
- All of this happens inside the database in one locked step (a transaction), so two counters
  billing at the same second can't mess up a price, a bill or a token number.
- Every price change is saved in a price history (shown as charts in admin and on the TVs).
- TV 3 ranks dishes by **% change from their usual price**: biggest discounts on the left,
  biggest rises on the right. A dish never appears on both sides.
- Colors: **green = cheaper than usual (a deal)**, **red = more expensive than usual**, gold = highlights.

### Checking the rules yourself

```bash
npm run test:pricing
```

This runs 22 automated checks of every rule above against the real database code
(using a built-in test database, no Supabase needed).

---

## Troubleshooting

- **The LIVE dot stays grey.** Check the three Supabase values in `.env.local` (or in Vercel),
  then restart / redeploy. Make sure you ran `supabase/setup.sql`.
- **Prices never drop.** In Supabase open **Integrations → Cron** (or *Database → Cron Jobs*) and check the
  `foodex-tick` job exists. Running `setup.sql` again creates it. While a TV screen is open, it
  also keeps the market moving.
- **"Upload failed" when adding a photo.** Run `supabase/setup.sql` again (it creates the `food-images` storage).
- **Wrong password / "Passwords are not set up yet".** Check `STAFF_PASSWORD`, `ADMIN_PASSWORD` and `SESSION_SECRET`.
- **The app stopped working after a quiet week.** Free Supabase projects pause after 7 days without use.
  Open your project on supabase.com and click **Restore**.

---

## For developers

- Next.js 16 (App Router) · React 19 · Tailwind CSS 4 · Framer Motion · Recharts · Supabase (Postgres, Realtime, Storage, pg_cron)
- `supabase/setup.sql`: schema, row-level security and all pricing logic (`place_order`, `tick`, crash/reset/demo functions)
- `src/lib/use-market.ts`: live data hook (Realtime + reconnect + server clock sync); `src/lib/preview.ts`: preview-mode simulator
- `src/components/tv`, `counter`, `kitchen`, `admin`: the screens; `src/app/api`: password-checked server routes
- `scripts/test-pricing.mjs`: pricing tests on PGlite (in-memory Postgres)
