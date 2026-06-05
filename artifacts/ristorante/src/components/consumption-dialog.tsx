import { useState } from "react";
import { format } from "date-fns";
import {
  useGetConsumptions,
  useAddConsumptionItem,
  useUpdateConsumptionItem,
  useDeleteConsumptionItem,
  useGetMenuItems,
  getGetConsumptionsQueryKey,
  getGetMenuItemsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Minus, Plus, Trash2, Loader2, UtensilsCrossed, Euro } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tableId: number;
  tableNumber: string;
  date: Date;
  service: "pranzo" | "cena";
}

export function ConsumptionDialog({ open, onOpenChange, tableId, tableNumber, date, service }: Props) {
  const dateStr = format(date, "yyyy-MM-dd");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [customName, setCustomName] = useState("");

  const params = { date: dateStr, service };
  const queryKey = getGetConsumptionsQueryKey(tableId, params);

  const { data: items = [], isLoading } = useGetConsumptions(
    tableId,
    params,
    { query: { enabled: open, queryKey } }
  );

  const menuQueryKey = getGetMenuItemsQueryKey({ activeOnly: true });
  const { data: menuItems = [] } = useGetMenuItems(
    { activeOnly: true },
    { query: { enabled: open, queryKey: menuQueryKey } }
  );

  const addItem = useAddConsumptionItem();
  const updateItem = useUpdateConsumptionItem();
  const deleteItem = useDeleteConsumptionItem();

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getGetConsumptionsQueryKey(tableId, params) });

  const handleAdd = (name: string, unitPrice?: number) => {
    if (!name.trim()) return;
    const existing = items.find(i => i.name.toLowerCase() === name.trim().toLowerCase());
    if (existing) {
      updateItem.mutate(
        { id: existing.id, data: { quantity: existing.quantity + 1 } },
        { onSuccess: invalidate, onError: () => toast({ variant: "destructive", title: "Errore aggiornamento" }) }
      );
    } else {
      addItem.mutate(
        {
          tableId,
          data: {
            date: dateStr,
            service,
            name: name.trim(),
            quantity: 1,
            ...(unitPrice !== undefined ? { unitPrice } : {}),
          },
        },
        {
          onSuccess: () => { invalidate(); setCustomName(""); },
          onError: () => toast({ variant: "destructive", title: "Errore aggiunta voce" }),
        }
      );
    }
  };

  const handleQty = (id: number, current: number, delta: number) => {
    const next = current + delta;
    if (next <= 0) {
      deleteItem.mutate({ id }, { onSuccess: invalidate });
    } else {
      updateItem.mutate({ id, data: { quantity: next } }, { onSuccess: invalidate });
    }
  };

  const handleDelete = (id: number) => {
    deleteItem.mutate({ id }, { onSuccess: invalidate });
  };

  const totalItems = items.reduce((s, i) => s + i.quantity, 0);
  const totalEuro = items.reduce((s, i) => s + (i.unitPrice != null ? i.unitPrice * i.quantity : 0), 0);
  const hasPrices = items.some(i => i.unitPrice != null);

  const groupedMenu = menuItems.reduce<Record<string, typeof menuItems>>((acc, mi) => {
    if (!acc[mi.category]) acc[mi.category] = [];
    acc[mi.category].push(mi);
    return acc;
  }, {});

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UtensilsCrossed className="w-4 h-4 text-primary" />
            Consumazioni — Tavolo {tableNumber}
          </DialogTitle>
          <p className="text-xs text-muted-foreground">
            {format(date, "dd/MM/yyyy")} · {service === "pranzo" ? "Pranzo" : "Cena"}
          </p>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 py-2 min-h-0">
          {/* Quick-add from listino */}
          {menuItems.length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">Dal listino</p>
              <div className="space-y-2">
                {Object.entries(groupedMenu).map(([cat, catItems]) => (
                  <div key={cat}>
                    <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{cat}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {catItems.map(mi => (
                        <button
                          key={mi.id}
                          type="button"
                          onClick={() => handleAdd(mi.name, mi.price > 0 ? mi.price : undefined)}
                          className="group flex items-center gap-1 px-2.5 py-1 text-xs rounded-full border border-border hover:bg-primary/10 hover:border-primary hover:text-primary transition-colors"
                        >
                          <span>{mi.name}</span>
                          {mi.price > 0 && (
                            <span className="text-[10px] text-muted-foreground group-hover:text-primary/70 font-mono">
                              €{mi.price.toFixed(2)}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Custom item input */}
          <div className="flex gap-2">
            <Input
              placeholder="Voce personalizzata…"
              value={customName}
              onChange={e => setCustomName(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") handleAdd(customName); }}
              className="text-sm"
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleAdd(customName)}
              disabled={!customName.trim() || addItem.isPending}
              className="shrink-0"
            >
              <Plus className="w-4 h-4" />
            </Button>
          </div>

          {/* Items list */}
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">
              Riepilogo{totalItems > 0 ? ` · ${totalItems} pezzi` : ""}
            </p>
            {isLoading ? (
              <div className="flex justify-center py-6">
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
              </div>
            ) : items.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4 bg-muted/30 rounded-lg">
                Nessuna consumazione registrata.
              </p>
            ) : (
              <div className="space-y-1">
                {items.map(item => (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/40 hover:bg-muted/60 transition-colors group"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{item.name}</p>
                      {item.unitPrice != null && (
                        <p className="text-[11px] text-muted-foreground font-mono">
                          €{item.unitPrice.toFixed(2)} × {item.quantity} = €{(item.unitPrice * item.quantity).toFixed(2)}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleQty(item.id, item.quantity, -1)}
                        className={cn(
                          "w-6 h-6 rounded-full border border-border flex items-center justify-center transition-colors",
                          "hover:bg-destructive/10 hover:border-destructive hover:text-destructive"
                        )}
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-6 text-center text-sm font-bold tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => handleQty(item.id, item.quantity, +1)}
                        className="w-6 h-6 rounded-full border border-border flex items-center justify-center hover:bg-primary/10 hover:border-primary hover:text-primary transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="opacity-0 group-hover:opacity-100 w-6 h-6 rounded-full flex items-center justify-center hover:bg-destructive/10 hover:text-destructive transition-all"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Total footer */}
        {hasPrices && items.length > 0 && (
          <div className="border-t pt-3 mt-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Euro className="w-4 h-4" />
                <span>Totale</span>
                {items.some(i => i.unitPrice == null) && (
                  <span className="text-[10px] text-amber-600">(voci senza prezzo escluse)</span>
                )}
              </div>
              <span className="text-xl font-bold font-mono text-primary">
                € {totalEuro.toFixed(2)}
              </span>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
