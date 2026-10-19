import { requireApiRole } from "@/lib/auth";
import { jsonError, readJson } from "@/lib/api";
import { getServerSupabase } from "@/lib/supabase/server";
import { PAGE_SIZES } from "@/lib/market";

type Body = {
  action: "pause" | "resume" | "reset" | "crash" | "end-crash" | "demo-on" | "demo-off" | "settings";
  minutes?: number;
  settings?: { price_step?: number; decay_minutes?: number; gst_percent?: number; tv_rotate_seconds?: number; tv_page_size?: number };
};

const inRange = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;

/** Market controls from the admin panel. The rules themselves live in the database. */
export async function POST(request: Request) {
  const denied = await requireApiRole("admin");
  if (denied) return denied;
  const body = await readJson<Body>(request);
  const supabase = getServerSupabase();

  let result;
  switch (body.action) {
    case "pause":
    case "resume":
      result = await supabase.rpc("set_pricing_paused", { p_paused: body.action === "pause" });
      break;
    case "reset":
      result = await supabase.rpc("reset_prices");
      break;
    case "crash":
      if (!Number.isInteger(body.minutes) || !inRange(body.minutes, 1, 240)) {
        return jsonError("Crash length must be 1–240 minutes.");
      }
      result = await supabase.rpc("start_crash", { p_minutes: body.minutes });
      break;
    case "end-crash":
      result = await supabase.rpc("end_crash");
      break;
    case "demo-on":
    case "demo-off":
      result = await supabase.rpc("set_demo_mode", { p_on: body.action === "demo-on" });
      break;
    case "settings": {
      const s = body.settings ?? {};
      if (
        !inRange(s.price_step, 1, 1000) ||
        !inRange(s.decay_minutes, 1, 120) ||
        !inRange(s.gst_percent, 0, 28) ||
        !inRange(s.tv_rotate_seconds, 5, 120) ||
        !(PAGE_SIZES as readonly unknown[]).includes(s.tv_page_size)
      ) {
        return jsonError("Check the numbers: step ₹1–1000, drop every 1–120 min, GST 0–28%, TV pages 5–120 s, 4–16 dishes per page.");
      }
      result = await supabase
        .from("settings")
        .update({
          price_step: s.price_step,
          decay_seconds: Math.round(s.decay_minutes * 60),
          gst_percent: s.gst_percent,
          tv_rotate_seconds: Math.round(s.tv_rotate_seconds),
          tv_page_size: s.tv_page_size,
          updated_at: new Date().toISOString(),
        })
        .eq("id", 1);
      break;
    }
    default:
      return jsonError("Unknown action.");
  }
  if (result.error) {
    console.error("market action failed", body.action, result.error);
    return jsonError("That did not work. Please try again.", 500);
  }
  return Response.json({ ok: true });
}
