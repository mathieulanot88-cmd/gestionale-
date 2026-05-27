import { useState, useMemo } from "react";
import { useGetTablesAvailability } from "@workspace/api-client-react";
import { format } from "date-fns";
import { Calendar as CalendarIcon, Clock, Users, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";

export function MapView() {
  const [date, setDate] = useState<Date>(new Date());
  const [time, setTime] = useState("19:30");
  
  const formattedDate = format(date, "yyyy-MM-dd");
  
  const { data: tables, isLoading, isError, refetch } = useGetTablesAvailability({
    date: formattedDate,
    time: time
  });

  const timeOptions = useMemo(() => {
    const opts = [];
    for (let h = 12; h <= 23; h++) {
      opts.push(`${h.toString().padStart(2, '0')}:00`);
      opts.push(`${h.toString().padStart(2, '0')}:30`);
    }
    return opts;
  }, []);

  const getTableShape = (shape: string, capacity: number) => {
    switch (shape) {
      case 'round':
        return 'rounded-full';
      case 'square':
        return 'rounded-md aspect-square';
      case 'rectangular':
      default:
        return 'rounded-md aspect-video';
    }
  };

  return (
    <div className="h-full flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 shrink-0">
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground tracking-tight">Mappa Sala</h1>
          <p className="text-muted-foreground">Situazione tavoli per servizio</p>
        </div>
        
        <div className="flex items-center gap-3 bg-card p-2 rounded-lg border shadow-sm">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="w-[140px] justify-start text-left font-normal" data-testid="btn-date-picker">
                <CalendarIcon className="mr-2 h-4 w-4" />
                {format(date, "dd/MM/yyyy")}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0">
              <Calendar
                mode="single"
                selected={date}
                onSelect={(d) => d && setDate(d)}
                initialFocus
              />
            </PopoverContent>
          </Popover>

          <Select value={time} onValueChange={setTime}>
            <SelectTrigger className="w-[100px]" data-testid="select-time">
              <Clock className="mr-2 h-4 w-4" />
              <SelectValue placeholder="Orario" />
            </SelectTrigger>
            <SelectContent>
              {timeOptions.map((t) => (
                <SelectItem key={t} value={t}>{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button variant="ghost" size="icon" onClick={() => refetch()} data-testid="btn-refresh-map">
            <RefreshCw className="h-4 w-4 text-muted-foreground" />
          </Button>
        </div>
      </div>

      <div className="flex-1 bg-card rounded-xl border shadow-inner overflow-hidden relative min-h-[500px]">
        {isLoading ? (
          <div className="absolute inset-0 flex items-center justify-center bg-background/50 backdrop-blur-sm z-10">
            <RefreshCw className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : isError ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <p className="text-destructive">Errore nel caricamento della mappa.</p>
          </div>
        ) : (
          <div className="absolute inset-0 p-8">
            {/* Floor Map Container */}
            <div className="relative w-full h-full bg-sidebar/30 rounded-lg border-2 border-dashed border-border/50">
              {tables?.map((table) => {
                const isAvailable = table.available;
                return (
                  <Popover key={table.tableId}>
                    <PopoverTrigger asChild>
                      <button
                        className={cn(
                          "absolute transform -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center transition-all hover:scale-105 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2",
                          getTableShape(table.shape, table.capacity),
                          isAvailable 
                            ? "bg-secondary text-secondary-foreground border-2 border-secondary-border shadow-sm hover:bg-secondary/80" 
                            : "bg-primary text-primary-foreground border-2 border-primary-border shadow-md",
                          table.shape === 'rectangular' ? "w-24 h-16" : table.shape === 'square' ? "w-16 h-16" : "w-16 h-16"
                        )}
                        style={{ left: `${table.x}%`, top: `${table.y}%` }}
                        data-testid={`table-${table.tableId}`}
                      >
                        <span className="font-serif font-bold text-lg leading-none">{table.tableNumber}</span>
                        <span className="text-[10px] opacity-70 flex items-center gap-0.5 mt-0.5">
                          <Users className="w-2.5 h-2.5" /> {table.capacity}
                        </span>
                      </button>
                    </PopoverTrigger>
                    <PopoverContent className="w-64 p-4 shadow-xl" sideOffset={5}>
                      <div className="space-y-3">
                        <div className="flex justify-between items-start">
                          <div>
                            <h4 className="font-serif font-bold text-lg">Tavolo {table.tableNumber}</h4>
                            <p className="text-xs text-muted-foreground">{table.room}</p>
                          </div>
                          <Badge variant={isAvailable ? "secondary" : "default"}>
                            {isAvailable ? "Libero" : "Occupato"}
                          </Badge>
                        </div>
                        
                        {!isAvailable && table.customerName && (
                          <div className="bg-muted p-2 rounded-md text-sm">
                            <span className="font-medium text-foreground block">{table.customerName}</span>
                          </div>
                        )}
                        
                        <div className="pt-2">
                          {isAvailable ? (
                            <Link href={`/prenotazioni/nuova?tableId=${table.tableId}&date=${formattedDate}&time=${time}`}>
                              <Button size="sm" className="w-full">Nuova Prenotazione</Button>
                            </Link>
                          ) : (
                            <Link href={table.reservationId ? `/prenotazioni/${table.reservationId}` : `/prenotazioni`}>
                              <Button size="sm" variant="outline" className="w-full">Dettagli Prenotazione</Button>
                            </Link>
                          )}
                        </div>
                      </div>
                    </PopoverContent>
                  </Popover>
                );
              })}
              
              {tables?.length === 0 && (
                <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
                  Nessun tavolo configurato nella sala.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      
      {/* Legend */}
      <div className="mt-4 flex gap-4 text-sm text-muted-foreground justify-center shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-secondary rounded border border-secondary-border"></div>
          <span>Disponibile</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-primary rounded border border-primary-border"></div>
          <span>Occupato / Riservato</span>
        </div>
      </div>
    </div>
  );
}
