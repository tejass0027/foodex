# FoodEx: the restaurant where prices move like a stock market

FoodEx turns a restaurant menu into a live market. Every dish has a price that **goes up when
people order it** and **comes down when nobody does**. Big TV screens show the prices changing
in real time, like a stock exchange board, so customers can watch for a deal and grab it.

It's fun for customers, it makes popular dishes earn more, and it moves slow-selling dishes
before they go to waste.

---

## How the prices work

Every dish has three prices that you set:

- a **usual price**: where the dish starts each day
- a **lowest price**: it never goes below this
- a **highest price**: it never goes above this

Then the market takes over:

- **Someone orders a dish → its price goes up ₹5.** Order 3 of the same dish and it goes up ₹15.
  The customer still pays the price that was on screen when they ordered.
- **Nobody orders a dish for 5 minutes → its price comes down ₹5.** Then the 5-minute timer
  starts again. The TV shows a countdown to the next drop for every dish.
- Prices always stay between the dish's lowest and highest price.

**An example.** Chicken Kathi Roll usually costs ₹120.
- A customer buys 2 rolls: they pay ₹120 each, and the price becomes ₹130.
- The next customer buys one at ₹130, and the price becomes ₹135.
- Then nobody orders a roll for 10 minutes, so it drops twice, back to ₹125.

**Colours on every screen:** **green** means cheaper than usual (a deal), **red** means more
expensive than usual (it's in demand), and **gold** marks highlights.

---

## What customers see: the TV screens

FoodEx is built for three TVs on the restaurant wall. They all update together within a second.

**TV 1 and TV 2: the price boards.** The menu is split across the two TVs and laid out
**category by category**: each row starts with a gold label (Rolls, Biryani, Drinks…) followed by
that category's dishes, always in the same order. A new dish joins its own category. For each dish:
- a photo, the name and the **current price** in large numbers
- how far it is from the usual price (for example ▲ ₹15 · 12.5%), in red or green
- a countdown to its next ₹5 drop
- a small chart of its recent price moves

When a price changes, the numbers roll to the new value and the dish flashes red (up) or
green (down).

**TV 3: market movers.** The screen is split in two:
- **Left, green: "Lowest prices now 💸"**: the 5 dishes with the biggest discount right now.
  The top one gets a **BEST DEAL** badge.
- **Right, red: "Highest prices now 🔥"**: the 5 dishes that have risen the most. The top one
  gets a **MOST WANTED** badge.
- When a dish moves up or down the list, it slides into its new place.
- A ticker tape along the bottom scrolls every dish's price, like a stock exchange.

**Only one TV or monitor?** Use the **Full menu** screen. It shows every dish on one display.

The screens have a large, dark trading-terminal look that's easy to read across a room. They
work on normal and 4K TVs, hide the mouse pointer, and stay awake. A small **LIVE** dot in the
corner turns grey if the internet drops; the screen reconnects and catches up by itself.

### How many dishes on one TV page

You choose how many dishes fit on one TV page: **4, 6, 9, 12 or 16**. Fewer dishes means
bigger text that's readable from further away; more dishes suits a smaller screen viewed up
close. If a TV has more dishes than fit on one page, it switches pages every 15 seconds.

With 16, the screen becomes a 4 × 4 grid: dishes stay in category order and each photo carries
a small gold tag with its category.

On a 45-inch TV, prices are readable from about this far away:

| Dishes per page | Prices readable up to |
|---|---|
| 4 | about 6 m |
| 6 | about 4 m |
| 9 (normal) | about 3.4 m |
| 12 | about 3 m |
| 16 (4 × 4 grid) | about 2.5 m |

---

## How an order works

1. **The customer comes to the counter.** Customers only order at the counter; there's no QR
   code or self-ordering.
2. **The cashier taps the dishes** on the counter screen. Each dish shows its live price, and
   the order total (with 5% GST) updates as prices move.
3. **The cashier taps "Review & place order".** FoodEx shows the exact prices the customer will
   pay. If a price moves at that very moment (because another counter sold the same dish, or a
   timer ran out), FoodEx says so and asks the cashier to confirm the new price with the
   customer. **Customers are never charged a price they didn't see.**
4. **The order is placed.** The prices are locked in, and the dish prices go up for the next
   customer.
5. **The customer gets a token number** and a printed bill (made for 80 mm receipt printers).
   The bill lists each dish with the exact price paid, the subtotal, GST and the total.
6. **The kitchen sees the order straight away** on the kitchen screen, under the token number.

Even if two counters bill at exactly the same second, every price, bill and token number comes
out right.

---

## The kitchen screen

New orders appear within a few seconds, in three columns:
**New → Preparing → Ready for pickup**.

Each order shows its **token number**, the dishes and quantities, and how long ago it was
placed (it turns red after 10 minutes). Cooks tap one button to move an order along, and
**Collected** when the customer has picked it up. An optional chime sounds for every new order.

---

## The admin portal (for the owner)

Protected by its own password, separate from the staff password.

**Menu and photos**
- Add new dishes, edit them, or delete them.
- Change any dish's **photo**: click the photo, then upload a picture from your phone or
  computer (or paste a link to one online).
- Set each dish's usual, lowest and highest price.
- Hide a dish for a while (for example when it runs out) and bring it back later.

**TV screens**
- Choose which dishes appear on TV 1 and which on TV 2, or split them evenly with one click.

**Market controls**
- **Pause live pricing**: freezes all prices; orders still work.
- **Market Crash ⚡**: every dish drops to its lowest price at once. **There is no time limit**:
  customers bring prices back up themselves, because every order pushes that dish up ₹5 as usual.
  The moment it starts, every TV flashes a full-screen **"MARKET CRASH 📉"** alert with falling
  arrows while all the prices roll down to their minimum. While the crash is on, **everything on
  the TVs turns red**: prices, badges, timers, cards, category labels, both sides of TV 3 and the
  ticker tape. A red banner shows how many dishes are still at their lowest price. The crash ends by
  itself once every dish is back to at least its usual price, or when you press **End crash**
  (prices then stay where customers left them). Great for a happy hour or a slow afternoon.
- **Demo mode**: pretend customers order every few seconds and prices drop every minute. Use it
  to show FoodEx to other restaurant owners. Demo orders never reach the kitchen and don't count
  in your sales.
- **Reset prices**: puts every dish back to its usual price.
- **Market rules**: change the ₹5 step, the 5-minute timer, the GST rate, how many dishes fit on
  one TV page, and how often TV pages switch.

**Sales**
- Today's revenue, number of orders, average order and dishes sold.
- Revenue for every hour of the day and your best-selling dishes.
- A price chart for any dish, showing every rise and drop today.
- Every order of the day, with its bill ready to reprint.

---

## Questions owners usually ask

**Can a price get too high or too low?**
No. Each dish stays between the lowest and highest price you set.

**What happens overnight?**
While nobody orders, prices keep drifting down towards their lowest. Use **Reset prices** in the
morning to start the day at the usual prices.

**What if the internet goes down?**
The TVs keep showing the last prices with a grey LIVE dot, and update by themselves as soon as
the connection is back.

**Does the customer ever pay more than they saw?**
Never. The price is locked when the cashier places the order, and the cashier must confirm with
the customer if a price changed in the meantime.

**Can I try it before going live?**
Yes. Without any setup, FoodEx runs in **preview mode** with 18 sample dishes and a simulated
market, so every screen works right away. You can even edit dishes and photos, and try a Market
Crash, pause or reset from admin. In preview mode, changes are kept only on that one computer.

---

## Getting started

Installation, connecting the database, setting up the TVs and putting FoodEx online are
explained step by step in **[SETUP.md](SETUP.md)**.
