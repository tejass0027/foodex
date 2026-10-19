import Link from "next/link";
import { Logo } from "@/components/Logo";
import { isSupabaseConfigured } from "@/lib/supabase/config";

const SCREENS = [
  { href: "/tv/1", title: "TV 1", text: "Live price board, first half of the menu", tag: "TV" },
  { href: "/tv/2", title: "TV 2", text: "Live price board, second half of the menu", tag: "TV" },
  { href: "/tv/3", title: "TV 3", text: "Lowest & highest prices, ticker tape", tag: "TV" },
  { href: "/tv/all", title: "Full menu", text: "Every dish on one screen, for a single TV or monitor", tag: "TV" },
  { href: "/counter", title: "Counter", text: "Take orders, lock prices, print bills", tag: "Staff" },
  { href: "/kitchen", title: "Kitchen", text: "Incoming orders by token number", tag: "Staff" },
  { href: "/admin", title: "Admin", text: "Menu, TV screens, market controls, sales", tag: "Admin" },
];

export default function Home() {
  return (
    <main className="terminal-bg min-h-screen px-5 py-12 sm:py-20">
      <div className="mx-auto max-w-5xl">
        <Logo className="text-4xl sm:text-5xl" />
        <h1 className="mt-8 max-w-2xl font-display text-3xl font-bold leading-tight sm:text-5xl">
          The restaurant where prices move like a <span className="text-gold">stock market</span>.
        </h1>
        <p className="mt-4 max-w-xl text-lg text-muted">
          Every order pushes a dish&apos;s price <b className="text-up">up ₹5</b>. Five quiet minutes bring it <b className="text-down">down ₹5</b>.
          Customers pay the price on screen.
        </p>

        {!isSupabaseConfigured && (
          <p className="mt-8 rounded-2xl border border-info/30 bg-info/10 px-5 py-4 text-info">
            <b>Preview mode:</b> the screens run on sample data in your browser. Follow the README to connect Supabase and go live.
          </p>
        )}

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SCREENS.map((s) => (
            <Link
              key={s.href}
              href={s.href}
              className="group rounded-3xl border border-line bg-panel/80 p-6 transition hover:-translate-y-0.5 hover:border-gold/50"
            >
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-faint">{s.tag}</span>
              <span className="mt-2 flex items-center justify-between font-display text-2xl font-bold">
                {s.title}
                <span className="text-gold transition group-hover:translate-x-1">→</span>
              </span>
              <span className="mt-1 block text-muted">{s.text}</span>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
