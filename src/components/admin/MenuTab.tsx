"use client";

import { useState } from "react";
import { FoodImage } from "@/components/FoodImage";
import { ItemForm } from "./ItemForm";
import { Button, Card, ConfirmModal, Toggle } from "./ui";
import { formatPrice, priceChange, sortForMenu } from "@/lib/market";
import type { MenuItem } from "@/lib/types";
import type { Notify, Run } from "./AdminApp";

/** Add, edit, hide and delete dishes. */
export function MenuTab({ items, run, notify }: { items: MenuItem[]; run: Run; notify: Notify }) {
  const [editing, setEditing] = useState<MenuItem | "new" | null>(null);
  const [deleting, setDeleting] = useState<MenuItem | null>(null);
  const menu = sortForMenu(items);

  return (
    <>
      <Card
        title="Menu"
        subtitle={`${menu.length} dishes · ${menu.filter((i) => i.is_active).length} on sale`}
        action={
          <Button variant="primary" onClick={() => setEditing("new")}>
            + Add dish
          </Button>
        }
      >
        <div className="no-scrollbar -mx-2 overflow-x-auto">
          <table className="w-full min-w-[52rem] text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wider text-muted">
                <th className="px-2 py-2 font-semibold">Dish</th>
                <th className="px-2 py-2 text-right font-semibold">Live price</th>
                <th className="px-2 py-2 text-right font-semibold">Usual</th>
                <th className="px-2 py-2 text-right font-semibold">Min – Max</th>
                <th className="px-2 py-2 text-center font-semibold">TV</th>
                <th className="px-2 py-2 text-center font-semibold">On sale</th>
                <th className="px-2 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {menu.map((item) => {
                const change = priceChange(item);
                return (
                  <tr key={item.id} className={item.is_active ? "" : "opacity-50"}>
                    <td className="px-2 py-2.5">
                      <div className="flex items-center gap-3">
                        <FoodImage src={item.image_url} name={item.name} className="h-12 w-12 shrink-0 rounded-xl text-[0.6rem]" />
                        <div className="min-w-0">
                          <div className="truncate font-semibold">{item.name}</div>
                          <div className="text-xs text-muted">{item.category}</div>
                        </div>
                      </div>
                    </td>
                    <td
                      className={`tabular px-2 py-2.5 text-right font-display text-base font-bold ${
                        change.direction === "up" ? "text-up" : change.direction === "down" ? "text-down" : ""
                      }`}
                    >
                      {formatPrice(item.current_price)}
                    </td>
                    <td className="tabular px-2 py-2.5 text-right text-muted">{formatPrice(item.base_price)}</td>
                    <td className="tabular px-2 py-2.5 text-right text-muted">
                      {formatPrice(item.min_price)} – {formatPrice(item.max_price)}
                    </td>
                    <td className="px-2 py-2.5 text-center">
                      <span className="rounded-md bg-line px-2 py-1 text-xs font-bold">TV {item.tv_screen}</span>
                    </td>
                    <td className="px-2 py-2.5">
                      <div className="flex justify-center">
                        <Toggle
                          on={item.is_active}
                          onChange={(on) =>
                            run(`/api/admin/items/${item.id}`, { method: "PATCH", body: { is_active: on } }, on ? `${item.name} is back on sale` : `${item.name} hidden`)
                          }
                        />
                      </div>
                    </td>
                    <td className="px-2 py-2.5">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" className="h-9" onClick={() => setEditing(item)}>
                          Edit
                        </Button>
                        <Button variant="ghost" className="h-9 text-up hover:text-up" onClick={() => setDeleting(item)}>
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <ItemForm
        item={editing}
        items={menu}
        onClose={() => setEditing(null)}
        run={run}
        notify={notify}
      />
      <ConfirmModal
        open={deleting !== null}
        title={`Delete ${deleting?.name}?`}
        message="It disappears from the counter and TVs. Past bills keep it. To take it off sale for a while, use the On sale switch instead."
        confirmLabel="Delete dish"
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          const item = deleting!;
          setDeleting(null);
          await run(`/api/admin/items/${item.id}`, { method: "DELETE" }, `${item.name} deleted`);
        }}
      />
    </>
  );
}
