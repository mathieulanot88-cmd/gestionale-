import { useGetDashboardSummary } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import { Users, LayoutGrid, CheckCircle2, Clock, XCircle, ArrowRight } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";

export function Dashboard() {
  const { data: summary, isLoading, isError } = useGetDashboardSummary();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-serif font-bold text-foreground">Oggi</h1>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-32 w-full rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  if (isError || !summary) {
    return (
      <div className="text-center py-12">
        <p className="text-destructive font-medium">Errore nel caricamento della dashboard.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground tracking-tight">Oggi</h1>
          <p className="text-muted-foreground">{format(new Date(), "EEEE, d MMMM yyyy", { locale: it })}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6 flex flex-col gap-2">
            <div className="flex justify-between items-center text-muted-foreground">
              <span className="text-sm font-medium">Tavoli Disponibili</span>
              <LayoutGrid className="w-4 h-4" />
            </div>
            <div className="text-3xl font-bold text-foreground">
              {summary.availableTablesCount} <span className="text-muted-foreground text-xl font-normal">/ {summary.totalTablesCount}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 flex flex-col gap-2">
            <div className="flex justify-between items-center text-muted-foreground">
              <span className="text-sm font-medium">Prenotazioni Oggi</span>
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="text-3xl font-bold text-foreground">{summary.reservationsTodayCount}</div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 flex flex-col gap-2">
            <div className="flex justify-between items-center text-muted-foreground">
              <span className="text-sm font-medium">Coperti Oggi</span>
              <Users className="w-4 h-4" />
            </div>
            <div className="text-3xl font-bold text-foreground">{summary.coversTodayCount}</div>
          </CardContent>
        </Card>

        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="p-6 flex flex-col justify-center h-full">
            <div className="flex gap-4 items-center justify-between">
              <div className="flex flex-col">
                <span className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">In Attesa</span>
                <span className="text-xl font-bold text-primary">{summary.statusBreakdown.pending}</span>
              </div>
              <div className="w-px h-8 bg-border" />
              <div className="flex flex-col">
                <span className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">Confermate</span>
                <span className="text-xl font-bold text-foreground">{summary.statusBreakdown.confirmed}</span>
              </div>
              <div className="w-px h-8 bg-border" />
              <div className="flex flex-col">
                <span className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">Cancellate</span>
                <span className="text-xl font-bold text-destructive">{summary.statusBreakdown.cancelled}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-serif font-semibold text-foreground">Prossime Prenotazioni</h2>
            <Link href="/prenotazioni" className="text-sm text-primary hover:underline flex items-center gap-1">
              Vedi tutte <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          
          <Card>
            {summary.upcomingReservations.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground flex flex-col items-center gap-2">
                <Clock className="w-8 h-8 opacity-20" />
                <p>Nessuna prenotazione imminente.</p>
              </div>
            ) : (
              <ul className="divide-y border-t-0">
                {summary.upcomingReservations.map((res) => (
                  <li key={res.id} className="p-4 flex items-center justify-between hover:bg-muted/50 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className="bg-primary/10 text-primary w-14 h-14 rounded flex flex-col items-center justify-center shrink-0">
                        <span className="text-sm font-bold">{res.time}</span>
                      </div>
                      <div>
                        <p className="font-semibold text-foreground">{res.customerName}</p>
                        <div className="flex items-center gap-3 text-sm text-muted-foreground mt-1">
                          <span className="flex items-center gap-1">
                            <Users className="w-3 h-3" /> {res.guestsCount}
                          </span>
                          <span className="flex items-center gap-1">
                            <LayoutGrid className="w-3 h-3" /> Tavolo {res.tableNumber}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div>
                      {res.status === 'confirmed' && <Badge variant="secondary" className="bg-green-100 text-green-800 hover:bg-green-100 dark:bg-green-900/30 dark:text-green-400 border-green-200 dark:border-green-800">Confermata</Badge>}
                      {res.status === 'pending' && <Badge variant="secondary" className="bg-yellow-100 text-yellow-800 hover:bg-yellow-100 dark:bg-yellow-900/30 dark:text-yellow-400 border-yellow-200 dark:border-yellow-800">In Attesa</Badge>}
                      {res.status === 'cancelled' && <Badge variant="destructive">Cancellata</Badge>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
