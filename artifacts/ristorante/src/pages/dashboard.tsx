import { useState } from "react";
import { useGetDashboardSummary, getGetDashboardSummaryQueryKey } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Link } from "wouter";
import { Users, LayoutGrid, CheckCircle2, Clock, XCircle, ArrowRight, CalendarIcon, ChevronLeft, ChevronRight, Coffee, Moon } from "lucide-react";
import { format, addDays, isToday } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";

export function Dashboard() {
  const [date, setDate] = useState<Date>(new Date());
  const [service, setService] = useState<"pranzo" | "cena">("cena");
  const time = service === "pranzo" ? "13:00" : "20:00";
  const formattedDate = format(date, "yyyy-MM-dd");
  const isTodaySelected = isToday(date);

  const { data: summary, isLoading, isError } = useGetDashboardSummary(
    { date: formattedDate, time },
    { query: { queryKey: getGetDashboardSummaryQueryKey({ date: formattedDate, time }) } }
  );

  const handlePrevDay = () => setDate(d => addDays(d, -1));
  const handleNextDay = () => setDate(d => addDays(d, 1));

  const headingLabel = isTodaySelected
    ? "Oggi"
    : format(date, "EEEE d MMMM", { locale: it });

  const serviceLabel = service === "pranzo" ? "Pranzo" : "Cena";
  const reservationLabel = `Prenotazioni ${serviceLabel}`;
  const coversLabel = `Coperti ${serviceLabel}`;
  const upcomingLabel = `Prenotazioni ${serviceLabel}`;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-32 w-full rounded-xl" />)}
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
      {/* Header with date navigation */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-serif font-bold text-foreground tracking-tight capitalize">{headingLabel}</h1>
          <p className="text-sm md:text-base text-muted-foreground">{format(date, "EEEE, d MMMM yyyy", { locale: it })}</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap justify-end">
          {/* Service toggle */}
          <div className="flex items-center gap-1 bg-muted rounded-md p-0.5">
            <Button
              size="sm"
              variant={service === "pranzo" ? "default" : "ghost"}
              className="h-8 gap-1.5 px-3"
              onClick={() => setService("pranzo")}
              data-testid="btn-service-pranzo"
            >
              <Coffee className="w-3.5 h-3.5" /> Pranzo
            </Button>
            <Button
              size="sm"
              variant={service === "cena" ? "default" : "ghost"}
              className="h-8 gap-1.5 px-3"
              onClick={() => setService("cena")}
              data-testid="btn-service-cena"
            >
              <Moon className="w-3.5 h-3.5" /> Cena
            </Button>
          </div>

          {/* Date navigation */}
          <div className="flex items-center gap-1 bg-card border rounded-lg p-1 shadow-sm">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handlePrevDay} data-testid="btn-prev-day">
              <ChevronLeft className="h-4 w-4" />
            </Button>

            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className={cn("gap-2 font-medium px-3 h-8", isTodaySelected && "text-primary")}
                  data-testid="btn-date-picker"
                >
                  <CalendarIcon className="h-4 w-4" />
                  {isTodaySelected ? "Oggi" : format(date, "dd/MM/yyyy")}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="end">
                <Calendar
                  mode="single"
                  selected={date}
                  onSelect={(d) => d && setDate(d)}
                  initialFocus
                  locale={it}
                />
                {!isTodaySelected && (
                  <div className="p-2 border-t">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full text-primary"
                      onClick={() => setDate(new Date())}
                      data-testid="btn-go-to-today"
                    >
                      Torna a oggi
                    </Button>
                  </div>
                )}
              </PopoverContent>
            </Popover>

            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleNextDay} data-testid="btn-next-day">
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <Card>
          <CardContent className="p-4 md:p-6 flex flex-col gap-2">
            <div className="flex justify-between items-center text-muted-foreground">
              <span className="text-xs md:text-sm font-medium">Tavoli Disponibili</span>
              <LayoutGrid className="w-4 h-4" />
            </div>
            <div className="text-2xl md:text-3xl font-bold text-foreground">
              {summary.availableTablesCount}
              <span className="text-muted-foreground text-lg md:text-xl font-normal"> / {summary.totalTablesCount}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 md:p-6 flex flex-col gap-2">
            <div className="flex justify-between items-center text-muted-foreground">
              <span className="text-xs md:text-sm font-medium">{reservationLabel}</span>
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="text-2xl md:text-3xl font-bold text-foreground">{summary.reservationsTodayCount}</div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 md:p-6 flex flex-col gap-2">
            <div className="flex justify-between items-center text-muted-foreground">
              <span className="text-xs md:text-sm font-medium">{coversLabel}</span>
              <Users className="w-4 h-4" />
            </div>
            <div className="text-2xl md:text-3xl font-bold text-foreground">{summary.coversTodayCount}</div>
          </CardContent>
        </Card>

        <Card className="col-span-2 lg:col-span-1 bg-primary/5 border-primary/20">
          <CardContent className="p-4 md:p-6 flex flex-col justify-center h-full">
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

      {/* Upcoming reservations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-serif font-semibold text-foreground">{upcomingLabel}</h2>
            <Link href={`/prenotazioni?date=${formattedDate}`} className="text-sm text-primary hover:underline flex items-center gap-1">
              Vedi tutte <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <Card>
            {summary.upcomingReservations.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground flex flex-col items-center gap-2">
                <Clock className="w-8 h-8 opacity-20" />
                <p>Nessuna prenotazione per questo giorno.</p>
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
                          <span className="flex items-center gap-1"><Users className="w-3 h-3" /> {res.guestsCount}</span>
                          <span className="flex items-center gap-1"><LayoutGrid className="w-3 h-3" /> Tavolo {res.tableNumber}</span>
                        </div>
                      </div>
                    </div>
                    <div>
                      {res.status === "confirmed" && <Badge variant="secondary" className="bg-green-100 text-green-800 hover:bg-green-100 border-green-200">Confermata</Badge>}
                      {res.status === "pending" && <Badge variant="secondary" className="bg-yellow-100 text-yellow-800 hover:bg-yellow-100 border-yellow-200">In Attesa</Badge>}
                      {res.status === "cancelled" && <Badge variant="destructive">Cancellata</Badge>}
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
