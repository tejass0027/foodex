import { formatMoney } from "@/lib/market";
import type { Order } from "@/lib/types";

/** Customer bill, laid out for 80mm thermal receipt printers (72mm printable width). */
export function Receipt({ order }: { order: Order }) {
  const placed = new Date(order.created_at);
  const date = placed.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  const time = placed.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true });
  const gstLabel = `GST ${Number(order.gst_percent).toString()}%`;

  return (
    <div className="w-[72mm] bg-white px-[3mm] py-[4mm] font-mono text-[12px] leading-[1.45] text-black">
      <div className="text-center">
        <div className="font-display text-[22px] font-bold tracking-tight">FoodEx</div>
        <div className="text-[11px]">Live-priced kitchen · Prices move with demand</div>
      </div>

      <Rule />
      <div className="text-center">
        <div className="text-[11px] uppercase tracking-[0.2em]">Token</div>
        <div className="font-display text-[40px] font-bold leading-none">{order.token ?? "—"}</div>
        <div className="mt-[2mm] text-[11px]">
          {date} · {time}
        </div>
      </div>
      <Rule />

      <div className="flex justify-between text-[11px] font-bold uppercase">
        <span>Item</span>
        <span>Amount</span>
      </div>
      {order.items.map((line, i) => (
        <div key={i} className="mt-[1.5mm]">
          <div className="font-bold">{line.item_name}</div>
          <div className="flex justify-between">
            <span>
              {line.quantity} × {formatMoney(line.unit_price)}
            </span>
            <span>{formatMoney(line.line_total)}</span>
          </div>
        </div>
      ))}

      <Rule />
      <Row label="Subtotal" value={formatMoney(order.subtotal)} />
      <Row label={gstLabel} value={formatMoney(order.gst)} />
      <div className="mt-[1mm] flex justify-between border-t border-black pt-[1mm] text-[15px] font-bold">
        <span>TOTAL</span>
        <span>{formatMoney(order.total)}</span>
      </div>
      <Rule />

      <p className="text-center text-[11px]">
        You paid the live market price
        <br />
        locked at {time}.
        <br />
        Thank you, enjoy your meal!
      </p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

function Rule() {
  return <div className="my-[2.5mm] border-t border-dashed border-black" />;
}
