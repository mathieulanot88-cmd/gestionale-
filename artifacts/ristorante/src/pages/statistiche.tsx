import { useState } from "react";
import { format, subDays, startOfMonth, endOfMonth } from "date-fns";
import { useGetConsumptionStats, getGetConsumptionStatsQueryKey } from "@workspace/api-client-react";
import { BarChart3, TrendingUp, Package, Euro, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Periodo = "oggi" | "settimana" | "mese" | "tutto";
type Servizio = "tutti" | "pranzo" | "cena";

const today = () => format(new Date(), "yyyy-MM-dd");

function periodoRange(p: Periodo): { dateFrom?: string; dateTo?: string } {
  const t = new Date();
  if (p === "oggi") return { dateFrom: today(), dateTo: today() };
  if (p === "settimana") return { dateFrom: format(subDays(t, 6), "yyyy-MM-dd"), dateTo: today() };
  if (p === "mese") return { dateFrom: format(startOfMonth(t), "yyyy-MM-dd"), dateTo: format(endOfMonth(t), "yyyy-MM-dd") };
  return {};
}

export function Statistiche() {
  const [periodo, setPeriodo] = useState<Periodo>("tutto");
  const [servizio, setServizio] = useState<Servizio>("tutti");

  const range = periodoRange(periodo);
  const params = {
    ...range,
    ...(servizio !== "tutti" ? { service: servizio as "pranzo" | "cena" } : {}),
  };

  const { data: rows = [], isLoading } = useGetConsumptionStats(params, {
    query: { queryKey: getGetConsumptionStatsQueryKey(params) },
  });

  const totalQty = rows.reduce((s, r) => s + r.totalQuantity, 0);
  const totalRev = rows.reduce((s, r) => s + r.totalRevenue, 0);
  const hasPriceRows = rows.filter(r => r.hasPrice);
  const maxQty = rows.length > 0 ? Math.max(...rows.map(r => r.totalQuantity)) : 1;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold font-serif text-foreground flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-primary" />
            Statistiche vendite
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Quantità vendute per prodotto
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="flex gap-1 p-1 bg-muted/50 rounded-lg">
          {(["oggi", "settimana", "mese", "tutto"] as Periodo[]).map(p => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriodo(p)}
              className={cn(
                "px-3 py-1.5 text-xs font-medium rounded-md transition-colors capitalize",
                periodo === p
                  ? "bg-background shadow text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {p === "tutto" ? "Tutto" : p === "oggi" ? "Oggi" : p === "settimana" ? "7 giorni" : "Questo mese"}
            </button>
          ))}
        </div>
        <div className="flex gap-1 p-1 bg-muted/50 rounded-lg">
          {(["tutti", "pranzo", "cena"] as Servizio[]).map(s => (
            <button
              key={s}
              type="button"
              onClick={() => setServizio(s)}
              className={cn(
                "px-3 py-1.5 text-xs font-medium rounded-md transition-colors capitalize",
                servizio === s
                  ? "bg-background shadow text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {s === "tutti" ? "Tutti i servizi" : s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border bg-card p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Package className="w-3.5 h-3.5" />
            Prodotti distinti
          </div>
          <p className="text-2xl font-bold tabular-nums">{rows.length}</p>
        </div>
        <div className="rounded-xl border bg-card p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <TrendingUp className="w-3.5 h-3.5" />
            Pezzi totali
          </div>
          <p className="text-2xl font-bold tabular-nums">{totalQty}</p>
        </div>
        {totalRev > 0 && (
          <div className="rounded-xl border bg-card p-4 space-y-1 col-span-2 sm:col-span-1">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Euro className="w-3.5 h-3.5" />
              Fatturato stimato
            </div>
            <p className="text-2xl font-bold tabular-nums text-primary">€ {totalRev.toFixed(2)}</p>
          </div>
        )}
      </div>

      {/* Chart / table */}
      {isLoading ? (
        <div className="h-40 flex items-center justify-center text-muted-foreground text-sm">
          Caricamento…
        </div>
      ) : rows.length === 0 ? (
        <div className="text-center py-20 bg-muted/20 rounded-xl border border-dashed">
          <BarChart3 className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground text-sm">Nessuna consumazione nel periodo selezionato.</p>
        </div>
      ) : (
        <div className="rounded-xl border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/40 border-b">
                <th className="text-left px-4 py-2.5 font-medium text-muted-foreground w-8">#</th>
                <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Prodotto</th>
                <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">Qtà</th>
                <th className="text-right px-4 py-2.5 font-medium text-muted-foreground hidden sm:table-cell">Totale €</th>
                <th className="px-4 py-2.5 w-48 hidden md:table-cell"></th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((row, i) => (
                <tr key={row.name} className="hover:bg-muted/20 transition-colors">
                  <td className="px-4 py-3 text-muted-foreground text-xs tabular-nums">{i + 1}</td>
                  <td className="px-4 py-3 font-medium">{row.name}</td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums">{row.totalQuantity}</td>
                  <td className="px-4 py-3 text-right font-mono text-primary hidden sm:table-cell">
                    {row.hasPrice ? `€ ${row.totalRevenue.toFixed(2)}` : <span className="text-muted-foreground text-xs">—</span>}
                  </td>
                  <td className="px-4 py-3 hidden md:table-cell">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary/70 rounded-full transition-all duration-300"
                          style={{ width: `${(row.totalQuantity / maxQty) * 100}%` }}
                        />
                      </div>
                      <span className="text-xs text-muted-foreground tabular-nums w-8 text-right">
                        {Math.round((row.totalQuantity / totalQty) * 100)}%
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalRev > 0 && rows.length > 0 && (
        <p className="text-xs text-muted-foreground text-right">
          * Il fatturato stimato esclude le voci senza prezzo nel listino.
        </p>
      )}
    </div>
  );
}
