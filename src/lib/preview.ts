// Preview mode: used only while Supabase is not connected yet.
// Runs a small simulated market inside the browser with the same rules as
// the database, so every screen can be tried right after `npm run dev`.
// Menu edits made in admin are kept in this browser (localStorage) and show
// up in its other tabs; prices and orders are simulated separately per tab.

import type { MarketSettings, MenuItem, Order, PricePoint } from "./types";

const W = "https://thumb.wikimedia.org/wikipedia/commons/thumb/";

// Same dishes as the sample menu in supabase/setup.sql.
const SAMPLE: [string, string, string, number, number, number, 1 | 2][] = [
  ["Chicken Kathi Roll", "Rolls", "2/25/Chicken_Kathi_Roll_%285646735923%29.jpg/960px-Chicken_Kathi_Roll_%285646735923%29.jpg", 120, 90, 180, 1],
  ["Paneer Tikka Roll", "Rolls", "7/75/Paneer_kathi_roll_homemade.jpg/960px-Paneer_kathi_roll_homemade.jpg", 110, 80, 165, 1],
  ["Egg Roll", "Rolls", "b/bc/EGG_ROLL.JPG/960px-EGG_ROLL.JPG", 90, 65, 135, 1],
  ["Hyderabadi Biryani", "Biryani", "c/c0/Chicken_Hyderabadi_Biryani.JPG/960px-Chicken_Hyderabadi_Biryani.JPG", 220, 170, 300, 1],
  ["Veg Dum Biryani", "Biryani", "0/09/Vegetable_Biryani_IMG_001.jpg/960px-Vegetable_Biryani_IMG_001.jpg", 180, 135, 250, 1],
  ["Egg Biryani", "Biryani", "4/4b/Egg_Biryani_and_Chicken_Chap.jpg/960px-Egg_Biryani_and_Chicken_Chap.jpg", 170, 130, 240, 1],
  ["Masala Dosa", "South Indian", "2/2e/Masala_Dosa_in_Banana_Leaf_with_Chutney.jpg/960px-Masala_Dosa_in_Banana_Leaf_with_Chutney.jpg", 90, 65, 130, 1],
  ["Idli Vada Sambar", "South Indian", "9/91/Sambar_idli-vada.jpg/960px-Sambar_idli-vada.jpg", 70, 50, 100, 1],
  ["Onion Uttapam", "South Indian", "c/c6/Mini_Uttappam.jpg/960px-Mini_Uttappam.jpg", 80, 60, 120, 1],
  ["Classic Veg Burger", "Burgers", "4/41/The_ultimate_veggie_burger.jpg/960px-The_ultimate_veggie_burger.jpg", 110, 80, 160, 2],
  ["Crispy Chicken Burger", "Burgers", "c/c8/Fried_chicken_burger_.jpg/960px-Fried_chicken_burger_.jpg", 150, 110, 210, 2],
  ["Aloo Tikki Burger", "Burgers", "8/8f/Aloo_Tikki_Burger.jpg/960px-Aloo_Tikki_Burger.jpg", 80, 60, 120, 2],
  ["Pav Bhaji", "Street Food", "1/1a/Pav_bhaji.jpg/960px-Pav_bhaji.jpg", 100, 75, 145, 2],
  ["Chole Bhature", "Street Food", "a/aa/Chole_Bhature_1.jpg/960px-Chole_Bhature_1.jpg", 130, 95, 185, 2],
  ["Vada Pav", "Street Food", "4/4d/Crunchy_Crispy_Vada_pav.jpg/960px-Crunchy_Crispy_Vada_pav.jpg", 40, 25, 65, 2],
  ["Mango Lassi", "Drinks", "7/7b/Tasty_Mango_lassi_picture.JPG/960px-Tasty_Mango_lassi_picture.JPG", 80, 55, 120, 2],
  ["Watermelon Juice", "Drinks", "9/9c/Watermelon_Juice_1.jpg/960px-Watermelon_Juice_1.jpg", 60, 40, 90, 2],
  ["Masala Chai", "Drinks", "0/04/Masala_Chai.JPG/960px-Masala_Chai.JPG", 30, 20, 50, 2],
];

const DECAY_SECONDS = 60; // preview runs the fast "demo" market
const HISTORY_POINTS = 40;
const STORAGE_KEY = "foodex-preview-menu-v1";

/** The parts of a dish that admin can edit (prices move by themselves). */
export type MenuDef = Pick<
  MenuItem,
  "id" | "name" | "category" | "image_url" | "base_price" | "min_price" | "max_price" | "tv_screen" | "sort_order" | "is_active"
>;
/** resetAt changes whenever admin presses "Reset prices", so every tab resets its prices. */
type Saved = { items: MenuDef[]; settings?: Partial<MarketSettings>; resetAt?: number };

const DEFAULT_SETTINGS: MarketSettings = {
  pricing_paused: false,
  demo_mode: true,
  crash_until: null,
  price_step: 5,
  decay_seconds: 300,
  demo_decay_seconds: DECAY_SECONDS,
  gst_percent: 5,
  tv_rotate_seconds: 15,
  tv_page_size: 9,
  timezone: "Asia/Kolkata",
};

function sampleDefs(): MenuDef[] {
  return SAMPLE.map(([name, category, path, base_price, min_price, max_price, tv_screen], i) => ({
    id: `preview-${i + 1}`,
    name,
    category,
    image_url: W + path,
    base_price,
    min_price,
    max_price,
    tv_screen,
    sort_order: i + 1,
    is_active: true,
  }));
}

function readSaved(): Saved | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

const isCrashOn = (settings: MarketSettings, now: number) => Boolean(settings.crash_until && Date.parse(settings.crash_until) > now);

type Listener = () => void;

export type PreviewSnapshot = {
  items: MenuItem[];
  settings: MarketSettings;
  history: Map<string, PricePoint[]>;
};

export class PriceChangedError extends Error {
  constructor(public changes: { item_id: string; name: string; current_price: number }[]) {
    super("PRICE_CHANGED");
  }
}

class PreviewMarket {
  private snapshot: PreviewSnapshot;
  private listeners = new Set<Listener>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextDemoAt = 0;
  private token = 0;
  private resetAt = 0;

  constructor() {
    const now = Date.now();
    const saved = readSaved();
    const settings = { ...DEFAULT_SETTINGS, ...saved?.settings };
    const items: MenuItem[] = (saved?.items ?? sampleDefs()).map((def, i) => {
      // Start with some movement so the boards look alive straight away.
      const offset = [3, -2, 2, 4, -3, 1, -1, 2, -2, 1, -4, 3, 0, 3, -3, -2, 1, 2][i % 18] * settings.price_step;
      return {
        ...def,
        current_price: clamp(def.base_price + offset, def.min_price, def.max_price),
        last_sold_at: null,
        timer_started_at: new Date(now - ((i * 7) % DECAY_SECONDS) * 1000).toISOString(),
        pre_crash_price: null,
      };
    });
    const history = new Map<string, PricePoint[]>();
    for (const item of items) {
      // A plausible recent random walk ending at today's price.
      const points: PricePoint[] = [];
      let price = item.current_price;
      for (let k = 0; k < HISTORY_POINTS; k++) {
        points.unshift({ price, at: now - k * 45_000 });
        price = clamp(price + (Math.random() < 0.5 ? 1 : -1) * settings.price_step, item.min_price, item.max_price);
      }
      history.set(item.id, points);
    }
    this.snapshot = { items, history, settings };
    this.resetAt = saved?.resetAt ?? 0;

    // Edits saved in another tab (e.g. admin) appear here too.
    if (typeof window !== "undefined") {
      window.addEventListener("storage", (e) => {
        if (e.key !== STORAGE_KEY) return;
        const next = readSaved();
        const reset = (next?.resetAt ?? 0) !== this.resetAt;
        this.resetAt = next?.resetAt ?? 0;
        this.applyMenu(next?.items ?? sampleDefs(), { ...DEFAULT_SETTINGS, ...next?.settings }, reset);
      });
    }
  }

  // Admin edits (preview mode only)

  private definitions(): MenuDef[] {
    return this.snapshot.items.map(
      ({ id, name, category, image_url, base_price, min_price, max_price, tv_screen, sort_order, is_active }) => ({
        id, name, category, image_url, base_price, min_price, max_price, tv_screen, sort_order, is_active,
      }),
    );
  }

  private save(defs: MenuDef[], settings: MarketSettings, reset = false) {
    if (reset) this.resetAt = Date.now();
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ items: defs, settings, resetAt: this.resetAt } satisfies Saved));
    } catch {
      throw new Error("This browser has no room left for more photos. Try a smaller photo, or connect Supabase.");
    }
    this.applyMenu(defs, settings, reset);
  }

  /**
   * Puts edited dishes and rules into the live market, keeping each current price (moved inside
   * its new range), and applies market events the same way the database does: crash start/end,
   * resume after a pause, and reset.
   */
  private applyMenu(defs: MenuDef[], settings: MarketSettings, reset = false) {
    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const before = this.snapshot.settings;
    // A crash stays "open" (crash_until set) until it is ended, even after its time is up.
    const crashStarts = isCrashOn(settings, nowMs) && !isCrashOn(before, nowMs);
    const crashEnds = Boolean(before.crash_until) && !isCrashOn(settings, nowMs);
    const restartTimers =
      reset || crashStarts || crashEnds || (before.pricing_paused && !settings.pricing_paused) || before.demo_mode !== settings.demo_mode;

    const items = defs.map((def): MenuItem => {
      const old = this.snapshot.items.find((i) => i.id === def.id);
      let item: MenuItem = old
        ? { ...old, ...def, current_price: clamp(old.current_price, def.min_price, def.max_price) }
        : { ...def, current_price: def.base_price, last_sold_at: null, timer_started_at: now, pre_crash_price: null };
      if (reset) {
        item = { ...item, current_price: item.base_price, pre_crash_price: null };
      } else if (crashStarts) {
        // Market Crash: everything falls to its lowest price; remember where it was.
        item = { ...item, pre_crash_price: item.pre_crash_price ?? item.current_price, current_price: item.min_price };
      } else if (crashEnds) {
        item = { ...item, current_price: clamp(item.pre_crash_price ?? item.current_price, item.min_price, item.max_price), pre_crash_price: null };
      }
      return restartTimers ? { ...item, timer_started_at: now } : item;
    });
    this.snapshot = { ...this.snapshot, settings };
    this.commit(items);
  }

  // Market controls (preview mode only; the database does the same on Supabase)

  startCrash(minutes: number) {
    // Starting again while a crash is on just moves its end time (prices stay at their minimum).
    this.save(this.definitions(), { ...this.snapshot.settings, crash_until: new Date(Date.now() + minutes * 60_000).toISOString() });
  }

  endCrash() {
    this.save(this.definitions(), { ...this.snapshot.settings, crash_until: null });
  }

  setPaused(paused: boolean) {
    this.save(this.definitions(), { ...this.snapshot.settings, pricing_paused: paused });
  }

  setDemo(on: boolean) {
    this.save(this.definitions(), { ...this.snapshot.settings, demo_mode: on });
  }

  resetPrices() {
    this.save(this.definitions(), { ...this.snapshot.settings, crash_until: null }, true);
  }

  /** Adds a dish (no id) or changes some fields of an existing one. */
  saveItem(changes: Partial<MenuDef>) {
    const defs = this.definitions();
    if (changes.id) {
      this.save(defs.map((d) => (d.id === changes.id ? { ...d, ...changes } : d)), this.snapshot.settings);
      return;
    }
    const lastSort = Math.max(0, ...defs.map((d) => d.sort_order));
    const added = { image_url: null, tv_screen: 1, is_active: true, ...changes, id: `preview-${Date.now()}`, sort_order: lastSort + 1 } as MenuDef;
    this.save([...defs, added], this.snapshot.settings);
  }

  deleteItem(id: string) {
    this.save(this.definitions().filter((d) => d.id !== id), this.snapshot.settings);
  }

  setScreens(assignments: { id: string; tv_screen: 1 | 2 }[]) {
    const to = new Map(assignments.map((a) => [a.id, a.tv_screen]));
    this.save(this.definitions().map((d) => ({ ...d, tv_screen: to.get(d.id) ?? d.tv_screen })), this.snapshot.settings);
  }

  updateSettings(changes: Partial<MarketSettings>) {
    this.save(this.definitions(), { ...this.snapshot.settings, ...changes });
  }

  /** Back to the 18 sample dishes and default rules. */
  resetSample() {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {}
    this.applyMenu(sampleDefs(), DEFAULT_SETTINGS);
  }

  getSnapshot = () => this.snapshot;

  subscribe = (listener: Listener) => {
    this.listeners.add(listener);
    this.timer ??= setInterval(() => this.tick(), 1000);
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0 && this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    };
  };

  private commit(items: MenuItem[]) {
    const now = Date.now();
    const history = new Map(this.snapshot.history);
    for (const item of items) {
      const old = this.snapshot.items.find((i) => i.id === item.id);
      if (old && old.current_price !== item.current_price) {
        history.set(item.id, [...(history.get(item.id) ?? []), { price: item.current_price, at: now }].slice(-HISTORY_POINTS));
      }
    }
    this.snapshot = { ...this.snapshot, items, history };
    this.listeners.forEach((l) => l());
  }

  private tick() {
    const now = Date.now();
    const settings = this.snapshot.settings;
    // A crash that has run out ends by itself and prices go back.
    if (settings.crash_until && !isCrashOn(settings, now)) {
      this.applyMenu(this.definitions(), { ...settings, crash_until: null });
      return;
    }
    const step = settings.price_step;
    const period = settings.demo_mode ? settings.demo_decay_seconds : settings.decay_seconds;
    const frozen = settings.pricing_paused || isCrashOn(settings, now);
    const onSale = this.snapshot.items.filter((i) => i.is_active);
    if (settings.demo_mode && now >= this.nextDemoAt && onSale.length > 0) {
      this.nextDemoAt = now + 3000 + Math.random() * 5000;
      // Like the database demo: bargains get picked more often.
      let pick = onSale[0];
      let best = Infinity;
      for (const item of onSale) {
        const key = Math.random() * (item.current_price / Math.max(1, item.base_price)) ** 2;
        if (key < best) [pick, best] = [item, key];
      }
      this.sell([{ item_id: pick.id, quantity: Math.random() < 0.25 ? 2 : 1 }], true);
    }
    const items = this.snapshot.items.map((item) => {
      const elapsed = (now - Date.parse(item.timer_started_at)) / 1000;
      if (frozen || !item.is_active || elapsed < period) return item;
      const periods = Math.floor(elapsed / period);
      return {
        ...item,
        current_price: Math.max(item.min_price, item.current_price - step * periods),
        timer_started_at: new Date(Date.parse(item.timer_started_at) + periods * period * 1000).toISOString(),
      };
    });
    if (items.some((item, i) => item !== this.snapshot.items[i])) this.commit(items);
  }

  sell(lines: { item_id: string; quantity: number; expected_price?: number }[], isDemo = false): Order {
    const merged = new Map<string, { quantity: number; expected?: number }>();
    for (const l of lines) {
      const prev = merged.get(l.item_id);
      merged.set(l.item_id, { quantity: (prev?.quantity ?? 0) + l.quantity, expected: l.expected_price ?? prev?.expected });
    }
    const changes: PriceChangedError["changes"] = [];
    const orderLines = [...merged].map(([id, { quantity, expected }]) => {
      const item = this.snapshot.items.find((i) => i.id === id)!;
      if (expected !== undefined && expected !== item.current_price) {
        changes.push({ item_id: id, name: item.name, current_price: item.current_price });
      }
      return { item_id: id, item_name: item.name, quantity, unit_price: item.current_price, line_total: item.current_price * quantity };
    });
    if (changes.length) throw new PriceChangedError(changes);

    const now = new Date().toISOString();
    // Prices are frozen while paused or during a crash, like in the database.
    const frozen = this.snapshot.settings.pricing_paused || isCrashOn(this.snapshot.settings, Date.now());
    this.commit(
      this.snapshot.items.map((item) => {
        const sold = merged.get(item.id);
        if (!sold) return item;
        return {
          ...item,
          current_price: frozen ? item.current_price : Math.min(item.max_price, item.current_price + this.snapshot.settings.price_step * sold.quantity),
          last_sold_at: now,
          timer_started_at: now,
        };
      }),
    );

    const subtotal = orderLines.reduce((sum, l) => sum + l.line_total, 0);
    const gst = Math.round(subtotal * 5) / 100;
    return {
      id: `preview-order-${Date.now()}`,
      token: isDemo ? null : ++this.token,
      status: "new",
      subtotal,
      gst_percent: 5,
      gst,
      total: subtotal + gst,
      is_demo: isDemo,
      created_at: now,
      items: orderLines,
    };
  }
}

let instance: PreviewMarket | null = null;

export function getPreviewMarket(): PreviewMarket {
  instance ??= new PreviewMarket();
  return instance;
}
