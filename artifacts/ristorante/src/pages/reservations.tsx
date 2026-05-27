import { useState } from "react";
import { useListReservations } from "@workspace/api-client-react";
import { Link } from "wouter";
import { format, parseISO } from "date-fns";
import { it } from "date-fns/locale";
import { 
  Plus, 
  Search, 
  Calendar as CalendarIcon, 
  Users, 
  Clock, 
  Phone,
  LayoutGrid
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type ReservationStatus = 'confirmed' | 'pending' | 'cancelled';

export function Reservations() {
  const [date, setDate] = useState<Date | undefined>(new Date());
  const [status, setStatus] = useState<ReservationStatus | "all">("all");
  const [search, setSearch] = useState("");

  const formattedDate = date ? format(date, "yyyy-MM-dd") : undefined;

  const { data: reservations, isLoading } = useListReservations({
    date: formattedDate,
    status: status === "all" ? undefined : status
  });

  const filteredReservations = reservations?.filter(r => 
    r.customerName.toLowerCase().includes(search.toLowerCase()) ||
    r.customerPhone?.includes(search)
  );

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 h-full flex flex-col">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shrink-0">
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground tracking-tight">Prenotazioni</h1>
          <p className="text-muted-foreground">Gestione clienti e tavoli</p>
        </div>
        <Link href="/prenotazioni/nuova">
          <Button data-testid="btn-new-reservation">
            <Plus className="mr-2 h-4 w-4" /> Nuova
          </Button>
        </Link>
      </div>

      <Card className="p-4 flex flex-col sm:flex-row gap-4 items-center shrink-0">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Cerca per nome o telefono..." 
            className="pl-9 w-full"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className={cn("w-full sm:w-[200px] justify-start text-left font-normal", !date && "text-muted-foreground")}>
              <CalendarIcon className="mr-2 h-4 w-4" />
              {date ? format(date, "dd MMM yyyy", { locale: it }) : "Tutte le date"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0">
            <Calendar
              mode="single"
              selected={date}
              onSelect={setDate}
              initialFocus
            />
            <div className="p-2 border-t border-border">
              <Button variant="ghost" size="sm" className="w-full text-xs" onClick={() => setDate(undefined)}>
                Rimuovi filtro data
              </Button>
            </div>
          </PopoverContent>
        </Popover>

        <Select value={status} onValueChange={(v) => setStatus(v as ReservationStatus | "all")}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Stato" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutti gli stati</SelectItem>
            <SelectItem value="confirmed">Confermate</SelectItem>
            <SelectItem value="pending">In attesa</SelectItem>
            <SelectItem value="cancelled">Cancellate</SelectItem>
          </SelectContent>
        </Select>
      </Card>

      <div className="flex-1 overflow-auto bg-card border rounded-xl shadow-sm">
        {isLoading ? (
          <div className="divide-y">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="p-4 flex gap-4">
                <Skeleton className="h-12 w-12 rounded" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-5 w-48" />
                  <Skeleton className="h-4 w-32" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredReservations?.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground flex flex-col items-center justify-center h-full">
            <CalendarIcon className="w-12 h-12 mb-4 opacity-20" />
            <h3 className="text-lg font-medium text-foreground mb-1">Nessuna prenotazione</h3>
            <p>Non ci sono prenotazioni per i filtri selezionati.</p>
            {(date || status !== "all" || search) && (
              <Button 
                variant="link" 
                onClick={() => { setDate(undefined); setStatus("all"); setSearch(""); }}
                className="mt-2 text-primary"
              >
                Resetta filtri
              </Button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filteredReservations?.map((res) => (
              <Link key={res.id} href={`/prenotazioni/${res.id}`}>
                <div className="p-4 hover:bg-muted/50 transition-colors flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 cursor-pointer group">
                  <div className="flex items-start gap-4">
                    <div className="bg-primary/10 text-primary px-3 py-2 rounded flex flex-col items-center justify-center shrink-0 min-w-[70px] text-center">
                      <span className="text-xs opacity-70 mb-0.5">{format(parseISO(res.date), "dd/MM")}</span>
                      <span className="font-bold">{res.time}</span>
                    </div>
                    
                    <div>
                      <h4 className="font-semibold text-lg text-foreground group-hover:text-primary transition-colors">
                        {res.customerName}
                      </h4>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground mt-1">
                        <span className="flex items-center gap-1.5" title="Ospiti">
                          <Users className="w-3.5 h-3.5" /> {res.guestsCount}
                        </span>
                        {res.customerPhone && (
                          <span className="flex items-center gap-1.5" title="Telefono">
                            <Phone className="w-3.5 h-3.5" /> {res.customerPhone}
                          </span>
                        )}
                        <span className="flex items-center gap-1.5 font-medium text-foreground" title="Tavolo">
                          <LayoutGrid className="w-3.5 h-3.5 text-muted-foreground" /> Tavolo id:{res.tableId}
                        </span>
                      </div>
                      {res.notes && (
                        <p className="text-sm mt-2 text-muted-foreground italic border-l-2 border-primary/30 pl-2">
                          "{res.notes}"
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
                    {res.status === 'confirmed' && <Badge variant="secondary" className="bg-green-100 text-green-800 border-green-200">Confermata</Badge>}
                    {res.status === 'pending' && <Badge variant="secondary" className="bg-yellow-100 text-yellow-800 border-yellow-200">In Attesa</Badge>}
                    {res.status === 'cancelled' && <Badge variant="destructive">Cancellata</Badge>}
                    <span className="text-xs text-muted-foreground">ID: {res.id}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
