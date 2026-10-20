import { getPreviewMarket, type MenuDef } from "./preview";
import { isPageSize } from "./market";

type Options = { method?: string; body?: unknown };
type Body = Record<string, unknown>;

/**
 * Preview mode stand-in for the admin API routes: menu, photos, TV screens and
 * market rules are saved in this browser. Returns an error message, or null when done.
 */
export function runPreviewAdmin(path: string, options: Options): string | null {
  const market = getPreviewMarket();
  const body = (options.body ?? {}) as Body;
  const method = options.method ?? "POST";
  const itemId = path.match(/^\/api\/admin\/items\/(.+)$/)?.[1];

  if (path === "/api/admin/items" && method === "POST") {
    market.saveItem(body as Partial<MenuDef>);
  } else if (itemId && method === "PATCH") {
    market.saveItem({ ...(body as Partial<MenuDef>), id: itemId });
  } else if (itemId && method === "DELETE") {
    market.deleteItem(itemId);
  } else if (path === "/api/admin/screens") {
    market.setScreens(body.assignments as { id: string; tv_screen: 1 | 2 }[]);
  } else if (path === "/api/admin/market" && body.action === "settings") {
    const s = body.settings as Record<string, number>;
    if (!isPageSize(s.tv_page_size)) return "Choose 4, 6, 9, 12 or 16 dishes per page.";
    market.updateSettings({
      price_step: s.price_step,
      decay_seconds: Math.round(s.decay_minutes * 60),
      gst_percent: s.gst_percent,
      tv_rotate_seconds: Math.round(s.tv_rotate_seconds),
      tv_page_size: s.tv_page_size,
    });
  } else if (path === "/api/admin/market") {
    switch (body.action) {
      case "crash": {
        const minutes = Number(body.minutes);
        if (!Number.isInteger(minutes) || minutes < 1 || minutes > 240) return "Crash length must be 1–240 minutes.";
        market.startCrash(minutes);
        break;
      }
      case "end-crash":
        market.endCrash();
        break;
      case "pause":
      case "resume":
        market.setPaused(body.action === "pause");
        break;
      case "demo-on":
      case "demo-off":
        market.setDemo(body.action === "demo-on");
        break;
      case "reset":
        market.resetPrices();
        break;
      default:
        return "Unknown action.";
    }
  } else {
    return "That needs Supabase to be connected (see SETUP.md).";
  }
  return null;
}
