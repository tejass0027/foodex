// Automated checks for the FoodEx pricing rules.
//
// Runs supabase/setup.sql inside an in-memory Postgres (PGlite), so no
// Supabase account is needed.  Run with:  npm run test:pricing

import { test, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const sqlPath = new URL("../supabase/setup.sql", import.meta.url);
const fullSql = await readFile(sqlPath, "utf8");
// Realtime, storage and the scheduler only exist on Supabase.
const coreSql = fullSql.split("-- @supabase-only begin")[0];

let db;

const q = async (sql, params) => (await db.query(sql, params)).rows;
const one = async (sql, params) => (await q(sql, params))[0];
const num = (v) => Number(v);

async function item(name) {
  const row = await one("select * from menu_items where name = $1", [name]);
  assert.ok(row, `item ${name} exists`);
  return row;
}

async function order(lines, isDemo = false) {
  const row = await one("select place_order($1::jsonb, $2) as o", [JSON.stringify(lines), isDemo]);
  return row.o;
}

async function expectError(promise, message) {
  await assert.rejects(promise, (err) => {
    assert.match(err.message, new RegExp(message));
    return true;
  });
}

before(async () => {
  db = new PGlite();
  await db.exec("create role anon; create role authenticated;");
  await db.exec(coreSql);
  // Snapshot the freshly seeded database so every test starts clean.
  await db.exec(`
    create table seed_items as select * from menu_items;
    create table seed_settings as select * from settings;
  `);
});

beforeEach(async () => {
  await db.exec(`
    truncate order_items, orders, daily_tokens, price_history restart identity cascade;
    update market_state set demo_next_at = null;
    delete from settings;
    insert into settings select * from seed_settings;
    alter table menu_items disable trigger menu_items_log_price;
    delete from menu_items;
    insert into menu_items select * from seed_items;
    update menu_items set timer_started_at = now(), last_sold_at = null;
    alter table menu_items enable trigger menu_items_log_price;
  `);
});

test("sample menu has 18 dishes, each starting at its base price", async () => {
  const rows = await q("select * from menu_items");
  assert.equal(rows.length, 18);
  for (const r of rows) {
    assert.equal(num(r.current_price), num(r.base_price), r.name);
    assert.ok(num(r.min_price) <= num(r.base_price) && num(r.base_price) <= num(r.max_price), r.name);
  }
  const perTv = await q("select tv_screen, count(*)::int as n from menu_items group by 1 order by 1");
  assert.deepEqual(perTv.map((r) => r.n), [9, 9], "9 dishes on each of TV 1 and TV 2");
});

test("an order locks the current price, then the price rises ₹5", async () => {
  const roll = await item("Chicken Kathi Roll");
  const o = await order([{ item_id: roll.id, quantity: 1, expected_price: 120 }]);

  assert.equal(num(o.items[0].unit_price), 120, "customer pays the price shown");
  assert.equal(num(o.subtotal), 120);
  assert.equal(num(o.gst), 6, "5% GST");
  assert.equal(num(o.total), 126);
  assert.equal(o.token, 1);
  assert.equal(o.status, "new");

  const after = await item("Chicken Kathi Roll");
  assert.equal(num(after.current_price), 125, "price went up ₹5");
  assert.ok(after.last_sold_at, "last_sold_at is set");
});

test("3 of the same item: all 3 at the current price, then price rises ₹15", async () => {
  const roll = await item("Chicken Kathi Roll");
  const o = await order([{ item_id: roll.id, quantity: 3 }]);
  assert.equal(num(o.items[0].unit_price), 120);
  assert.equal(num(o.items[0].line_total), 360);
  assert.equal(num((await item("Chicken Kathi Roll")).current_price), 135);
});

test("the same item on two lines is billed as one line", async () => {
  const roll = await item("Chicken Kathi Roll");
  const o = await order([
    { item_id: roll.id, quantity: 1 },
    { item_id: roll.id, quantity: 2 },
  ]);
  assert.equal(o.items.length, 1);
  assert.equal(o.items[0].quantity, 3);
  assert.equal(num((await item("Chicken Kathi Roll")).current_price), 135);
});

test("a mixed order bills every item at its own price and raises each", async () => {
  const roll = await item("Chicken Kathi Roll");
  const lassi = await item("Mango Lassi");
  const o = await order([
    { item_id: roll.id, quantity: 2 },
    { item_id: lassi.id, quantity: 1 },
  ]);
  assert.equal(num(o.subtotal), 2 * 120 + 80);
  assert.equal(num(o.gst), 16);
  assert.equal(num(o.total), 336);
  assert.equal(num((await item("Chicken Kathi Roll")).current_price), 130);
  assert.equal(num((await item("Mango Lassi")).current_price), 85);
});

test("GST is rounded to paise", async () => {
  const roll = await item("Chicken Kathi Roll");
  await q("update menu_items set current_price = 125 where id = $1", [roll.id]);
  const o = await order([{ item_id: roll.id, quantity: 1 }]);
  assert.equal(num(o.gst), 6.25);
  assert.equal(num(o.total), 131.25);
});

test("price never goes above max_price", async () => {
  const roll = await item("Chicken Kathi Roll"); // max 180
  await q("update menu_items set current_price = 175 where id = $1", [roll.id]);
  const o = await order([{ item_id: roll.id, quantity: 3 }]);
  assert.equal(num(o.items[0].unit_price), 175, "all 3 charged at 175");
  assert.equal(num((await item("Chicken Kathi Roll")).current_price), 180, "capped at max");

  await order([{ item_id: roll.id, quantity: 1 }]);
  assert.equal(num((await item("Chicken Kathi Roll")).current_price), 180, "stays at max");
});

test("if the price moved since it was shown, nothing is charged", async () => {
  const roll = await item("Chicken Kathi Roll");
  await expectError(order([{ item_id: roll.id, quantity: 1, expected_price: 115 }]), "PRICE_CHANGED");
  assert.equal((await one("select count(*)::int as n from orders")).n, 0, "no order saved");
  assert.equal(num((await item("Chicken Kathi Roll")).current_price), 120, "price untouched");

  const o = await order([{ item_id: roll.id, quantity: 1, expected_price: 120 }]);
  assert.equal(o.token, 1, "the failed attempt did not use up a token");
});

test("bad orders are rejected", async () => {
  const roll = await item("Chicken Kathi Roll");
  await expectError(order([]), "EMPTY_ORDER");
  await expectError(order([{ item_id: roll.id, quantity: 0 }]), "INVALID_QUANTITY");
  await expectError(order([{ item_id: roll.id, quantity: 100 }]), "INVALID_QUANTITY");
  await q("update menu_items set is_active = false where id = $1", [roll.id]);
  await expectError(order([{ item_id: roll.id, quantity: 1 }]), "ITEM_UNAVAILABLE");
});

test("token numbers count up through the day", async () => {
  const roll = await item("Chicken Kathi Roll");
  const tokens = [];
  for (let i = 0; i < 4; i++) tokens.push((await order([{ item_id: roll.id, quantity: 1 }])).token);
  assert.deepEqual(tokens, [1, 2, 3, 4]);
});

test("5 minutes without an order: price drops ₹5 and the timer restarts", async () => {
  const dosa = await item("Masala Dosa");
  await q("update menu_items set timer_started_at = now() - interval '5 minutes 10 seconds' where id = $1", [dosa.id]);
  await q("select tick()");

  const after = await item("Masala Dosa");
  assert.equal(num(after.current_price), 85);
  const leftover = await one("select extract(epoch from now() - $1::timestamptz)::numeric as s", [after.timer_started_at]);
  assert.ok(num(leftover.s) >= 9 && num(leftover.s) <= 12, "new 5-minute window started where the old one ended");

  await q("select tick()");
  assert.equal(num((await item("Masala Dosa")).current_price), 85, "ticking again does not drop it twice");
});

test("an item ordered recently does not drop", async () => {
  const lassi = await item("Mango Lassi");
  await q("update menu_items set timer_started_at = now() - interval '4 minutes 59 seconds' where id = $1", [lassi.id]);
  await q("select tick()");
  assert.equal(num((await item("Mango Lassi")).current_price), 80);
});

test("selling an item restarts its 5-minute timer", async () => {
  const lassi = await item("Mango Lassi");
  await q("update menu_items set timer_started_at = now() - interval '4 minutes' where id = $1", [lassi.id]);
  await order([{ item_id: lassi.id, quantity: 1 }]);
  await q("update menu_items set timer_started_at = timer_started_at - interval '2 minutes' where id = $1", [lassi.id]);
  await q("select tick()");
  assert.equal(num((await item("Mango Lassi")).current_price), 85, "only 2 minutes since the sale, no drop");
});

test("long idle time drops once per 5 minutes, never below min_price", async () => {
  const dosa = await item("Masala Dosa"); // 90, min 65
  await q("update menu_items set timer_started_at = now() - interval '16 minutes' where id = $1", [dosa.id]);
  await q("select tick()");
  assert.equal(num((await item("Masala Dosa")).current_price), 75, "3 periods → ₹15 less");

  await q("update menu_items set timer_started_at = now() - interval '2 hours' where id = $1", [dosa.id]);
  await q("select tick()");
  assert.equal(num((await item("Masala Dosa")).current_price), 65, "stops at min");
});

test("every price change is written to price history", async () => {
  const roll = await item("Chicken Kathi Roll");
  await order([{ item_id: roll.id, quantity: 1 }]);
  await order([{ item_id: roll.id, quantity: 2 }]);
  await q("update menu_items set timer_started_at = now() - interval '6 minutes' where id = $1", [roll.id]);
  await q("select tick()");
  const prices = (await q("select price from price_history where item_id = $1 order by id", [roll.id])).map((r) => num(r.price));
  assert.deepEqual(prices, [125, 135, 130]);

  const recent = await q("select * from recent_history(2) where item_id = $1", [roll.id]);
  assert.deepEqual(recent.map((r) => num(r.price)), [135, 130], "recent_history returns the latest points, oldest first");
});

test("paused pricing: no rises, no drops; resuming restarts timers", async () => {
  const roll = await item("Chicken Kathi Roll");
  await q("select set_pricing_paused(true)");
  const o = await order([{ item_id: roll.id, quantity: 2 }]);
  assert.equal(num(o.items[0].unit_price), 120);
  assert.equal(num((await item("Chicken Kathi Roll")).current_price), 120, "no rise while paused");

  await q("update menu_items set timer_started_at = now() - interval '20 minutes'");
  await q("select tick()");
  assert.equal(num((await item("Masala Dosa")).current_price), 90, "no drop while paused");

  await q("select set_pricing_paused(false)");
  await q("select tick()");
  assert.equal(num((await item("Masala Dosa")).current_price), 90, "fresh timer after resume, no instant drop");
});

test("Market Crash: every price drops to its minimum, with no time limit", async () => {
  const roll = await item("Chicken Kathi Roll");
  await order([{ item_id: roll.id, quantity: 2 }]); // 120 → 130
  await q("select start_crash()");

  assert.equal((await one("select crash_active from settings")).crash_active, true);
  for (const r of await q("select current_price, min_price from menu_items")) {
    assert.equal(num(r.current_price), num(r.min_price));
  }

  // Hours later, without orders, the crash is still on and prices stay at the bottom.
  await q("update menu_items set timer_started_at = now() - interval '3 hours'");
  await q("select tick()");
  assert.equal((await one("select crash_active from settings")).crash_active, true, "no time limit");
  assert.equal(num((await item("Masala Dosa")).current_price), 65);
});

test("during a crash, orders push prices back up as usual", async () => {
  await q("select start_crash()");
  const roll = await item("Chicken Kathi Roll"); // min 90
  const o = await order([{ item_id: roll.id, quantity: 3 }]);
  assert.equal(num(o.items[0].unit_price), 90, "customers pay the crash price");
  assert.equal(num((await item("Chicken Kathi Roll")).current_price), 105, "3 orders → +₹15");
});

test("the crash ends by itself once every dish is back to its usual price", async () => {
  await q("select start_crash()");
  // Customers buy everything back up except one dish...
  await q("update menu_items set current_price = base_price where name <> 'Masala Dosa'");
  await q("select tick()");
  assert.equal((await one("select crash_active from settings")).crash_active, true, "one dish is still cheap");

  // ...then that one too.
  const dosa = await item("Masala Dosa"); // min 65, usual 90 → 5 orders
  await order([{ item_id: dosa.id, quantity: 5 }]);
  await q("select tick()");
  assert.equal((await one("select crash_active from settings")).crash_active, false, "market recovered");
});

test("ending a crash in admin keeps the prices where customers took them", async () => {
  await q("select start_crash()");
  const roll = await item("Chicken Kathi Roll");
  await order([{ item_id: roll.id, quantity: 2 }]); // 90 → 100
  await q("select end_crash()");
  assert.equal((await one("select crash_active from settings")).crash_active, false);
  assert.equal(num((await item("Chicken Kathi Roll")).current_price), 100);
  assert.equal(num((await item("Masala Dosa")).current_price), 65);
});

test("reset puts every price back to base and ends a crash", async () => {
  const roll = await item("Chicken Kathi Roll");
  await order([{ item_id: roll.id, quantity: 4 }]);
  await q("select start_crash()");
  await q("select reset_prices()");
  for (const r of await q("select current_price, base_price from menu_items")) {
    assert.equal(num(r.current_price), num(r.base_price));
  }
  assert.equal((await one("select crash_active from settings")).crash_active, false);
});

test("editing min/max keeps the current price inside the new range", async () => {
  const roll = await item("Chicken Kathi Roll");
  await q("update menu_items set max_price = 200, min_price = 150, base_price = 160 where id = $1", [roll.id]);
  assert.equal(num((await item("Chicken Kathi Roll")).current_price), 150);
});

test("demo mode places simulated orders that don't use real tokens", async () => {
  await q("select set_demo_mode(true)");
  await q("select tick()");
  const demo = await q("select * from orders");
  assert.equal(demo.length, 1);
  assert.equal(demo[0].is_demo, true);
  assert.equal(demo[0].token, null);
  assert.equal(demo[0].status, "completed", "demo orders never reach the kitchen");

  await q("select tick()");
  assert.equal((await q("select * from orders")).length, 1, "waits a few seconds before the next one");

  const roll = await item("Chicken Kathi Roll");
  const real = await order([{ item_id: roll.id, quantity: 1 }]);
  assert.equal(real.token, 1, "real orders still start at token 1");
});

test("demo mode uses a 1-minute price drop so the boards stay lively", async () => {
  await q("select set_demo_mode(true)");
  await q("update market_state set demo_next_at = now() + interval '1 hour'"); // no demo orders for this test
  const dosa = await item("Masala Dosa");
  await q("update menu_items set timer_started_at = now() - interval '61 seconds' where id = $1", [dosa.id]);
  await q("select tick()");
  assert.equal(num((await item("Masala Dosa")).current_price), 85);
});

test("TV page size defaults to 9 and only allows 4, 6, 9, 12 or 16", async () => {
  assert.equal((await one("select tv_page_size from settings")).tv_page_size, 9);
  await q("update settings set tv_page_size = 16");
  assert.equal((await one("select tv_page_size from settings")).tv_page_size, 16);
  await expectError(q("update settings set tv_page_size = 10"), "check constraint");
});
