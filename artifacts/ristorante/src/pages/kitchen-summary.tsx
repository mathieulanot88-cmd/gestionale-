import { useGetTodayReservations } from "@workspace/api-client-react";
import { Printer, RefreshCw, Leaf, Sprout, AlertTriangle, Clock, Users, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const INTOLERANCE_LABELS: Record<string, string> = {
  glutine: "Glutine",
  lattosio: "Lattosio",
  uova: "Uova",
  frutta_secca: "Frutta secca",
  crostacei: "Crostacei",
  pesce: "Pesce",
  soia: "Soia",
  molluschi: "Molluschi",
  sesamo: "Sesamo",
  sedano: "Sedano",
};

function formatIntolerances(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .split(",")
    .map(s => s.trim())
    .filter(Boolean)
    .map(s => INTOLERANCE_LABELS[s] ?? s)
    .join(", ");
}

function StatusBadge({ status }: { status: string }) {
  if (status === "confirmed") return <Badge className="bg-green-100 text-green-800 border-green-200 print:border print:border-green-300">Confermata</Badge>;
  if (status === "pending") return <Badge className="bg-amber-100 text-amber-800 border-amber-200 print:border print:border-amber-300">In attesa</Badge>;
  return <Badge variant="outline" className="text-muted-foreground">Cancellata</Badge>;
}

export function KitchenSummary() {
  const { data: reservations, isLoading, refetch } = useGetTodayReservations();

  const today = new Date().toLocaleDateString("it-IT", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });

  const active = (reservations ?? []).filter(r => r.status !== "cancelled");
  const withDiet = active.filter(r => (r.vegetarianCount ?? 0) > 0 || (r.veganCount ?? 0) > 0);
  const withIntolerances = active.filter(r => (r.intoleranceCount ?? 0) > 0);

  const totalCovers = active.reduce((sum, r) => sum + r.guestsCount, 0);
  const totalVegetarians = active.reduce((sum, r) => sum + (r.vegetarianCount ?? 0), 0);
  const totalVegans = active.reduce((sum, r) => sum + (r.veganCount ?? 0), 0);
  const totalIntolerances = active.reduce((sum, r) => sum + (r.intoleranceCount ?? 0), 0);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex items-start justify-between print:hidden">
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground tracking-tight">Riepilogo Cucina</h1>
          <p className="text-muted-foreground capitalize">{today}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()} className="gap-2">
            <RefreshCw className="w-4 h-4" />
            Aggiorna
          </Button>
          <Button size="sm" onClick={() => window.print()} className="gap-2">
            <Printer className="w-4 h-4" />
            Stampa
          </Button>
        </div>
      </div>

      {/* Print header — only visible when printing */}
      <div className="hidden print:block mb-4">
        <h1 className="text-2xl font-bold">Riepilogo Cucina — {today}</h1>
        <p className="text-sm text-gray-600 mt-1">Generato il {new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })}</p>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 print:grid-cols-4">
        {[
          { label: "Coperti totali", value: totalCovers, icon: Users, color: "text-foreground" },
          { label: "Prenotazioni", value: active.length, icon: Clock, color: "text-foreground" },
          { label: "Vegetariani / Vegani", value: `${totalVegetarians} / ${totalVegans}`, icon: Leaf, color: "text-green-700" },
          { label: "Con intolleranze", value: totalIntolerances, icon: AlertTriangle, color: "text-amber-700" },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-card rounded-lg border p-4 print:border print:rounded-none">
            <div className={cn("flex items-center gap-2 text-sm font-medium mb-1", color)}>
              <Icon className="w-4 h-4" />
              {label}
            </div>
            <div className="text-2xl font-serif font-bold">{value}</div>
          </div>
        ))}
      </div>

      {/* Priority section: diets + intolerances */}
      {(withDiet.length > 0 || withIntolerances.length > 0) && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 border-b pb-2">
            <UtensilsCrossed className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-serif font-bold">Esigenze Alimentari</h2>
            <span className="ml-auto text-sm text-muted-foreground print:hidden">{withDiet.length + withIntolerances.length} tavoli</span>
          </div>

          <div className="space-y-2">
            {[...withDiet, ...withIntolerances]
              // deduplicate by id (a reservation could appear in both arrays)
              .filter((r, i, arr) => arr.findIndex(x => x.id === r.id) === i)
              .sort((a, b) => a.time.localeCompare(b.time))
              .map(r => (
                <div
                  key={r.id}
                  className="flex items-start gap-4 bg-card rounded-lg border p-4 print:border print:rounded-none"
                  data-testid={`kitchen-row-${r.id}`}
                >
                  {/* Time */}
                  <div className="text-base font-bold text-primary shrink-0 w-12 text-center tabular-nums">{r.time}</div>

                  {/* Info */}
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-foreground">{r.customerName}</span>
                      <span className="text-sm text-muted-foreground flex items-center gap-1">
                        <Users className="w-3 h-3" />{r.guestsCount} ospiti
                      </span>
                      <span className="text-sm text-muted-foreground">Tavolo {r.tableNumber} · {r.room}</span>
                      <StatusBadge status={r.status} />
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {(r.vegetarianCount ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-1 bg-green-100 text-green-800 text-xs font-semibold px-2 py-0.5 rounded-full print:border print:border-green-300">
                          <Leaf className="w-3 h-3" />
                          {r.vegetarianCount} vegetarian{r.vegetarianCount === 1 ? "o" : "i"}
                        </span>
                      )}
                      {(r.veganCount ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-1 bg-blue-100 text-blue-800 text-xs font-semibold px-2 py-0.5 rounded-full print:border print:border-blue-300">
                          <Sprout className="w-3 h-3" />
                          {r.veganCount} vegan{r.veganCount === 1 ? "o" : "i"}
                        </span>
                      )}
                      {(r.intoleranceCount ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-800 text-xs font-semibold px-2 py-0.5 rounded-full print:border print:border-amber-300">
                          <AlertTriangle className="w-3 h-3" />
                          {r.intoleranceCount} con intolleranz{r.intoleranceCount === 1 ? "a" : "e"}
                          {r.intolerances ? `: ${formatIntolerances(r.intolerances)}` : ""}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* Full service timeline */}
      <section className="space-y-3">
        <div className="flex items-center gap-2 border-b pb-2">
          <Clock className="w-5 h-5 text-primary" />
          <h2 className="text-lg font-serif font-bold">Servizio Completo</h2>
          <span className="ml-auto text-sm text-muted-foreground print:hidden">{active.length} prenotazioni</span>
        </div>

        {active.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            Nessuna prenotazione per oggi.
          </div>
        ) : (
          <div className="space-y-1.5">
            {active
              .slice()
              .sort((a, b) => a.time.localeCompare(b.time))
              .map(r => {
                const hasDiet = (r.vegetarianCount ?? 0) > 0 || (r.veganCount ?? 0) > 0;
                const hasIntol = (r.intoleranceCount ?? 0) > 0;
                return (
                  <div
                    key={r.id}
                    className={cn(
                      "flex items-center gap-4 rounded-md border px-4 py-2.5 print:border print:rounded-none",
                      (hasDiet || hasIntol) ? "bg-green-50/50 border-green-200/70 print:bg-white" : "bg-card"
                    )}
                    data-testid={`full-row-${r.id}`}
                  >
                    <span className="text-sm font-bold tabular-nums text-primary w-10 shrink-0">{r.time}</span>
                    <span className="font-medium text-foreground min-w-[140px]">{r.customerName}</span>
                    <span className="text-sm text-muted-foreground flex items-center gap-1 shrink-0">
                      <Users className="w-3 h-3" />{r.guestsCount}
                    </span>
                    <span className="text-sm text-muted-foreground hidden md:block">T.{r.tableNumber} · {r.room}</span>
                    <div className="ml-auto flex items-center gap-2 shrink-0 text-xs font-semibold tabular-nums">
                      {(r.vegetarianCount ?? 0) > 0 && (
                        <span className="flex items-center gap-0.5 text-green-700">
                          <Leaf className="w-3.5 h-3.5" />{r.vegetarianCount}
                        </span>
                      )}
                      {(r.veganCount ?? 0) > 0 && (
                        <span className="flex items-center gap-0.5 text-blue-600">
                          <Sprout className="w-3.5 h-3.5" />{r.veganCount}
                        </span>
                      )}
                      {hasIntol && (
                        <span className="flex items-center gap-0.5 text-amber-500">
                          <AlertTriangle className="w-3.5 h-3.5" />{r.intoleranceCount}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </section>

      {/* Print footer */}
      <div className="hidden print:block mt-8 pt-4 border-t text-xs text-gray-500">
        Tavola — Riepilogo Cucina · {today}
      </div>

      {/* Bottom padding for screen */}
      <div className="h-8 print:hidden" />
    </div>
  );
}
