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
import { Minus, Plus, Trash2, Loader2, UtensilsCrossed, Euro, Users } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tableId: number;
  tableNumber: string;
  customerName?: string | null;
  guestsCount?: number | null;
  date: Date;
  service: "pranzo" | "cena";
}

export function ConsumptionDialog({ open, onOpenChange, tableId, tableNumber, customerName, guestsCount, date, service }: Props) {
  const dateStr = format(date, "yyyy-MM-dd");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [customName, setCustomName] = useState("");
  // Track which menu item button was just clicked for the blue flash feedback
  const [flashedId, setFlashedId] = useState<number | null>(null);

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

  const handleAdd = (name: string, unitPrice?: number, menuItemId?: number) => {
    if (!name.trim()) return;

    // Trigger blue flash feedback
    if (menuItemId !== undefined) {
      setFlashedId(menuItemId);
      setTimeout(() => setFlashedId(null), 600);
    }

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
      <DialogContent
        className="w-screen h-screen max-w-none max-h-none rounded-none flex flex-col p-0 overflow-hidden"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        {/* Sticky header */}
        <div className="shrink-0 px-5 pt-5 pb-3 border-b bg-background">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <UtensilsCrossed className="w-5 h-5 text-primary" />
              Consumazioni — Tavolo {tableNumber}
            </DialogTitle>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
              <span className="text-sm text-muted-foreground">
                {format(date, "dd/MM/yyyy")} · {service === "pranzo" ? "Pranzo" : "Cena"}
              </span>
              {customerName && (
                <span className="text-sm font-semibold text-foreground">{customerName}</span>
              )}
              {guestsCount != null && guestsCount > 0 && (
                <span className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Users className="w-3.5 h-3.5" />
                  {guestsCount} {guestsCount === 1 ? "ospite" : "ospiti"}
                </span>
              )}
            </div>
          </DialogHeader>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto overscroll-contain -webkit-overflow-scrolling-touch">
        <div className="space-y-5 px-5 py-4">
          {/* Quick-add from listino */}
          {menuItems.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-muted-foreground mb-3 uppercase tracking-wide">Dal listino</p>
              <div className="space-y-3">
                {Object.entries(groupedMenu).map(([cat, catItems]) => (
                  <div key={cat}>
                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">{cat}</p>
                    <div className="flex flex-wrap gap-2">
                      {catItems.map(mi => {
                        const isFlashed = flashedId === mi.id;
                        return (
                          <button
                            key={mi.id}
                            type="button"
                            onClick={() => handleAdd(mi.name, mi.price > 0 ? mi.price : undefined, mi.id)}
                            className={cn(
                              "flex flex-col items-center justify-center gap-0.5 px-4 py-3 rounded-xl border-2 transition-all duration-200 min-w-[80px] select-none active:scale-95",
                              isFlashed
                                ? "bg-blue-500 border-blue-500 text-white scale-95"
                                : "bg-card border-border hover:border-primary hover:bg-primary/5 hover:text-primary"
                            )}
                          >
                            <span className="text-sm font-semibold leading-tight text-center">{mi.name}</span>
                            {mi.price > 0 && (
                              <span className={cn(
                                "text-xs font-mono",
                                isFlashed ? "text-blue-100" : "text-muted-foreground"
                              )}>
                                €{mi.price.toFixed(2)}
                              </span>
                            )}
                          </button>
                        );
                      })}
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
              className="text-base h-11"
            />
            <Button
              size="default"
              variant="outline"
              onClick={() => handleAdd(customName)}
              disabled={!customName.trim() || addItem.isPending}
              className="shrink-0 h-11 px-4"
            >
              <Plus className="w-5 h-5" />
            </Button>
          </div>

          {/* Items list */}
          <div>
            <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">
              Riepilogo{totalItems > 0 ? ` · ${totalItems} pezzi` : ""}
            </p>
            {isLoading ? (
              <div className="flex justify-center py-6">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : items.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6 bg-muted/30 rounded-xl">
                Nessuna consumazione registrata.
              </p>
            ) : (
              <div className="space-y-1.5">
                {items.map(item => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 px-4 py-3 rounded-xl bg-muted/40 hover:bg-muted/60 transition-colors group"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-base font-medium truncate">{item.name}</p>
                      {item.unitPrice != null && (
                        <p className="text-xs text-muted-foreground font-mono">
                          €{item.unitPrice.toFixed(2)} × {item.quantity} = €{(item.unitPrice * item.quantity).toFixed(2)}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleQty(item.id, item.quantity, -1)}
                        className="w-8 h-8 rounded-full border-2 border-border flex items-center justify-center transition-colors hover:bg-destructive/10 hover:border-destructive hover:text-destructive"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="w-7 text-center text-base font-bold tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => handleQty(item.id, item.quantity, +1)}
                        className="w-8 h-8 rounded-full border-2 border-border flex items-center justify-center hover:bg-primary/10 hover:border-primary hover:text-primary transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="opacity-100 md:opacity-0 md:group-hover:opacity-100 w-8 h-8 rounded-full flex items-center justify-center hover:bg-destructive/10 hover:text-destructive transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Total + confirm — scroll with content */}
          <div className="border-t pt-4 mt-2 space-y-3" style={{ paddingBottom: "max(24px, env(safe-area-inset-bottom, 24px))" }}>
            {hasPrices && items.length > 0 && (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Euro className="w-4 h-4" />
                  <span>Totale</span>
                  {items.some(i => i.unitPrice == null) && (
                    <span className="text-xs text-amber-600">(voci senza prezzo escluse)</span>
                  )}
                </div>
                <span className="text-2xl font-bold font-mono text-primary">
                  € {totalEuro.toFixed(2)}
                </span>
              </div>
            )}
            <Button
              className="w-full h-14 text-lg font-semibold"
              onClick={() => onOpenChange(false)}
            >
              Conferma e torna alla mappa
            </Button>
          </div>
        </div>
        </div>{/* end scrollable content */}
      </DialogContent>
    </Dialog>
  );
}
