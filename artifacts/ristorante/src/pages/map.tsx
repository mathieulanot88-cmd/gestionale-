import { useState, useRef, useCallback, useMemo, useEffect } from "react";
import {
  useGetTablesAvailability,
  useListTables,
  useCreateTable,
  useUpdateTable,
  useDeleteTable,
  getListTablesQueryKey,
  getGetTablesAvailabilityQueryKey,
} from "@workspace/api-client-react";
import { format } from "date-fns";
import {
  Calendar as CalendarIcon, Clock, Users, RefreshCw, Pencil, Plus,
  Trash2, Check, X, AlertTriangle, Leaf, Sprout, GripVertical, Coffee, Moon, UtensilsCrossed,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ConsumptionDialog } from "@/components/consumption-dialog";

type TableShape = "round" | "square" | "rectangular";
type TableServices = "both" | "pranzo" | "cena";

interface TableFormData {
  number: string;
  capacity: number;
  shape: TableShape;
  room: string;
  services: TableServices;
  x: number;
  y: number;
  notes: string;
}

function getLastName(fullName: string | null | undefined): string {
  if (!fullName) return "";
  const parts = fullName.trim().split(" ");
  return parts.length > 1 ? parts[parts.length - 1] : parts[0];
}

function TableShape({
  shape,
  size,
}: {
  shape: TableShape;
  size: "sm" | "md";
}) {
  const base = size === "md" ? "" : "";
  if (shape === "round") return `rounded-full ${base}`;
  if (shape === "square") return `rounded-md ${base}`;
  return `rounded-md ${base}`;
}

function tableSize(shape: TableShape): { w: number; h: number } {
  if (shape === "rectangular") return { w: 88, h: 56 };
  return { w: 64, h: 64 };
}

function TableBadges({
  vegetarianCount, veganCount, intoleranceCount, intolerances,
}: {
  vegetarianCount?: number | null;
  veganCount?: number | null;
  intoleranceCount?: number | null;
  intolerances?: string | null;
}) {
  const hasVeg  = (vegetarianCount ?? 0) > 0;
  const hasVegan = (veganCount ?? 0) > 0;
  const hasIntol = (intoleranceCount ?? 0) > 0;
  if (!hasVeg && !hasVegan && !hasIntol) return null;

  const badges: React.ReactNode[] = [];
  if (hasVeg)
    badges.push(
      <span key="veg" title={`${vegetarianCount} vegetarian${vegetarianCount === 1 ? "o" : "i"}`}
        className="bg-green-500 rounded-full w-4 h-4 flex items-center justify-center shadow-sm ring-1 ring-white">
        <Leaf className="w-2.5 h-2.5 text-white" />
      </span>
    );
  if (hasVegan)
    badges.push(
      <span key="vegan" title={`${veganCount} vegan${veganCount === 1 ? "o" : "i"}`}
        className="bg-blue-600 rounded-full w-4 h-4 flex items-center justify-center shadow-sm ring-1 ring-white">
        <Sprout className="w-2.5 h-2.5 text-white" />
      </span>
    );
  if (hasIntol) {
    const label = intolerances
      ? `${intoleranceCount} con intolleranze: ${intolerances.split(",").map(s => s.trim()).join(", ")}`
      : `${intoleranceCount} con intolleranze`;
    badges.push(
      <span key="intol" title={label}
        className="bg-amber-500 rounded-full w-4 h-4 flex items-center justify-center shadow-sm ring-1 ring-white">
        <AlertTriangle className="w-2.5 h-2.5 text-white" />
      </span>
    );
  }

  return (
    <div className="absolute -top-2 -right-2 flex gap-0.5">
      {badges}
    </div>
  );
}

export function MapView() {
  const [date, setDate] = useState<Date>(new Date());
  const [service, setService] = useState<"pranzo" | "cena">("cena");
  const time = service === "pranzo" ? "13:00" : "20:00";
  const [activeRoom, setActiveRoom] = useState<string | null>(null);
  // Reset local drag overrides when switching service so service-specific coords load fresh
  useEffect(() => { setTablePositions({}); }, [service]);
  const [editorMode, setEditorMode] = useState(false);

  // Editor state
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [tablePositions, setTablePositions] = useState<Record<number, { x: number; y: number }>>({});
  const mapRef = useRef<HTMLDivElement>(null);

  // Dialog state
  const [editingTable, setEditingTable] = useState<(TableFormData & { id?: number }) | null>(null);
  const [deletingTableId, setDeletingTableId] = useState<number | null>(null);
  const [consumptionTable, setConsumptionTable] = useState<{ id: number; number: string } | null>(null);

  const formattedDate = format(date, "yyyy-MM-dd");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: tables, isLoading: tablesLoading } = useListTables();
  const { data: availability, isLoading: availLoading, isError, refetch } = useGetTablesAvailability({
    date: formattedDate,
    time,
  });

  const createTable = useCreateTable();
  const updateTable = useUpdateTable();
  const deleteTable = useDeleteTable();

  const isLoading = tablesLoading || availLoading;

  // Compute rooms from tables list, with preferred display order
  const ROOM_ORDER = ["Sala principale", "Sala 2", "Terrazza"];
  const rooms = useMemo(() => {
    if (!tables) return [];
    const unique = [...new Set(tables.map(t => t.room))];
    return unique.sort((a, b) => {
      const ia = ROOM_ORDER.indexOf(a);
      const ib = ROOM_ORDER.indexOf(b);
      if (ia === -1 && ib === -1) return a.localeCompare(b);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }, [tables]);

  const currentRoom = activeRoom ?? rooms[0] ?? "";

  // Merge availability data with positions (for dragging)
  const roomTables = useMemo(() => {
    if (!availability) return [];
    return availability.filter(t => t.room === currentRoom).map(t => ({
      ...t,
      x: tablePositions[t.tableId]?.x ?? t.x,
      y: tablePositions[t.tableId]?.y ?? t.y,
    }));
  }, [availability, currentRoom, tablePositions]);


  // Drag handlers
  const handleMouseDown = useCallback((e: React.MouseEvent, tableId: number, tableX: number, tableY: number) => {
    if (!editorMode) return;
    e.preventDefault();
    const rect = mapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    setDraggingId(tableId);
    setDragOffset({ x: xPct - tableX, y: yPct - tableY });
  }, [editorMode]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!editorMode || draggingId === null) return;
    const rect = mapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const xPct = Math.min(95, Math.max(5, ((e.clientX - rect.left) / rect.width) * 100 - dragOffset.x));
    const yPct = Math.min(95, Math.max(5, ((e.clientY - rect.top) / rect.height) * 100 - dragOffset.y));
    setTablePositions(prev => ({ ...prev, [draggingId]: { x: xPct, y: yPct } }));
  }, [editorMode, draggingId, dragOffset]);

  const handleMouseUp = useCallback(() => {
    if (draggingId === null) return;
    const pos = tablePositions[draggingId];
    if (pos) {
      // Save position to service-specific fields so layouts don't overwrite each other
      const serviceData = service === "pranzo"
        ? { pranzoX: pos.x, pranzoY: pos.y }
        : { cenaX: pos.x, cenaY: pos.y };
      updateTable.mutate({ id: draggingId, data: serviceData }, {
        onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetTablesAvailabilityQueryKey() }),
      });
    }
    setDraggingId(null);
  }, [draggingId, tablePositions, service, updateTable, queryClient]);

  const handleSaveTable = (data: TableFormData & { id?: number }) => {
    if (data.id) {
      updateTable.mutate({ id: data.id, data }, {
        onSuccess: () => {
          toast({ title: "Tavolo aggiornato" });
          queryClient.invalidateQueries({ queryKey: getListTablesQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetTablesAvailabilityQueryKey() });
          setEditingTable(null);
        },
        onError: () => toast({ variant: "destructive", title: "Errore aggiornamento tavolo" }),
      });
    } else {
      createTable.mutate({ data }, {
        onSuccess: () => {
          toast({ title: "Tavolo aggiunto" });
          queryClient.invalidateQueries({ queryKey: getListTablesQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetTablesAvailabilityQueryKey() });
          setEditingTable(null);
        },
        onError: () => toast({ variant: "destructive", title: "Errore creazione tavolo" }),
      });
    }
  };

  const handleDeleteTable = (id: number) => {
    deleteTable.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Tavolo eliminato" });
        queryClient.invalidateQueries({ queryKey: getListTablesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetTablesAvailabilityQueryKey() });
        setDeletingTableId(null);
      },
      onError: () => toast({ variant: "destructive", title: "Impossibile eliminare il tavolo" }),
    });
  };

  return (
    <div className="h-full flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4 shrink-0">
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground tracking-tight">Mappa Sala</h1>
          <p className="text-muted-foreground">Situazione tavoli per servizio</p>
        </div>
        <div className="flex items-center gap-2">
          {!editorMode && (
            <div className="flex items-center gap-2 bg-card p-2 rounded-lg border shadow-sm">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-[140px] justify-start text-left font-normal" data-testid="btn-date-picker">
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {format(date, "dd/MM/yyyy")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar mode="single" selected={date} onSelect={(d) => d && setDate(d)} initialFocus />
                </PopoverContent>
              </Popover>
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
              <Button variant="ghost" size="icon" onClick={() => refetch()} data-testid="btn-refresh-map">
                <RefreshCw className="h-4 w-4 text-muted-foreground" />
              </Button>
            </div>
          )}
          <Button
            variant={editorMode ? "default" : "outline"}
            size="sm"
            onClick={() => setEditorMode(e => !e)}
            data-testid="btn-editor-mode"
            className="gap-2"
          >
            {editorMode ? <><Check className="w-4 h-4" /> Fine modifica</> : <><Pencil className="w-4 h-4" /> Modifica sala</>}
          </Button>
        </div>
      </div>

      {/* Room tabs */}
      {rooms.length > 1 && (
        <div className="flex gap-1 mb-3 shrink-0 border-b">
          {rooms.map(room => (
            <button
              key={room}
              onClick={() => setActiveRoom(room)}
              data-testid={`tab-room-${room}`}
              className={cn(
                "px-4 py-2 text-sm font-medium transition-colors rounded-t-md -mb-px",
                currentRoom === room
                  ? "bg-card border border-b-card text-foreground border-border"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              )}
            >
              {room}
            </button>
          ))}
          {editorMode && (
            <button
              onClick={() => setEditingTable({
                number: String((tables?.length ?? 0) + 1),
                capacity: 4,
                shape: "round",
                room: currentRoom,
                services: "both",
                x: 50,
                y: 50,
                notes: "",
              })}
              data-testid="btn-add-table"
              className="ml-auto flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-primary hover:bg-primary/10 rounded-t-md transition-colors"
            >
              <Plus className="w-4 h-4" />
              Aggiungi tavolo
            </button>
          )}
        </div>
      )}

      {rooms.length <= 1 && editorMode && (
        <div className="flex justify-end mb-2 shrink-0">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setEditingTable({
              number: String((tables?.length ?? 0) + 1),
              capacity: 4,
              shape: "round",
              room: currentRoom,
              services: "both",
              x: 50,
              y: 50,
              notes: "",
            })}
            data-testid="btn-add-table"
            className="gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Aggiungi tavolo
          </Button>
        </div>
      )}

      {/* Floor map */}
      <div className="flex-1 bg-card rounded-xl border shadow-inner overflow-hidden relative min-h-[420px]">
        {isLoading ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <RefreshCw className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : isError ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <p className="text-destructive">Errore nel caricamento della mappa.</p>
          </div>
        ) : (
          <div
            ref={mapRef}
            className={cn(
              "absolute inset-0 p-6",
              editorMode && "bg-amber-50/30"
            )}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
          >
            {editorMode && (
              <div className="absolute top-3 left-3 text-xs text-amber-700 bg-amber-100 px-2 py-1 rounded-full flex items-center gap-1">
                <GripVertical className="w-3 h-3" />
                Trascina i tavoli per riposizionarli
              </div>
            )}
            <div className="relative w-full h-full bg-sidebar/30 rounded-lg border-2 border-dashed border-border/50">
              {roomTables.map((table) => {
                const { w, h } = tableSize(table.shape as TableShape);
                const isAvailable = table.available;
                const lastName = getLastName(table.customerName);
                const isDragging = draggingId === table.tableId;

                const tableEl = (
                  <div
                    key={table.tableId}
                    className="absolute"
                    style={{
                      left: `${table.x}%`,
                      top: `${table.y}%`,
                      transform: "translate(-50%, -50%)",
                      width: w,
                      height: h,
                      zIndex: isDragging ? 50 : 1,
                      cursor: editorMode ? "grab" : "pointer",
                    }}
                    data-testid={`table-${table.tableId}`}
                  >
                    {editorMode ? (
                      <div className="relative w-full h-full">
                        <div
                          onMouseDown={(e) => handleMouseDown(e, table.tableId, table.x, table.y)}
                          className={cn(
                            "w-full h-full flex flex-col items-center justify-center transition-all select-none",
                            table.shape === "round" ? "rounded-full" : "rounded-md",
                            isDragging
                              ? "bg-primary/80 text-primary-foreground shadow-2xl scale-110"
                              : isAvailable
                              ? "bg-secondary text-secondary-foreground border-2 border-border shadow-sm"
                              : "bg-primary/70 text-primary-foreground border-2 border-primary shadow-md",
                          )}
                        >
                          <span className="font-serif font-bold text-base leading-none">{table.tableNumber}</span>
                          <span className="text-[10px] opacity-70 flex items-center gap-0.5 mt-0.5">
                            <Users className="w-2.5 h-2.5" />{table.capacity}
                          </span>
                        </div>
                        {/* Edit / Delete buttons in editor mode */}
                        <button
                          className="absolute -top-2 -left-2 w-5 h-5 bg-background border border-border rounded-full flex items-center justify-center shadow hover:bg-primary hover:text-primary-foreground transition-colors"
                          onClick={() => {
                            const t = tables?.find(tbl => tbl.id === table.tableId);
                            if (t) setEditingTable({ id: t.id, number: t.number, capacity: t.capacity, shape: t.shape as TableShape, room: t.room, services: (t.services ?? "both") as TableServices, x: t.x, y: t.y, notes: t.notes ?? "" });
                          }}
                          data-testid={`btn-edit-table-${table.tableId}`}
                        >
                          <Pencil className="w-2.5 h-2.5" />
                        </button>
                        <button
                          className="absolute -bottom-2 -left-2 w-5 h-5 bg-background border border-border rounded-full flex items-center justify-center shadow hover:bg-destructive hover:text-destructive-foreground transition-colors"
                          onClick={() => setDeletingTableId(table.tableId)}
                          data-testid={`btn-delete-table-${table.tableId}`}
                        >
                          <Trash2 className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    ) : (
                      <Popover>
                        <PopoverTrigger asChild>
                          <button className="relative w-full h-full focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 rounded-inherit group">
                            <div
                              className={cn(
                                "w-full h-full flex flex-col items-center justify-center transition-all hover:scale-105 hover:shadow-lg",
                                table.shape === "round" ? "rounded-full" : "rounded-md",
                                isAvailable
                                  ? "bg-secondary text-secondary-foreground border-2 border-border shadow-sm hover:bg-secondary/80"
                                  : "bg-primary text-primary-foreground border-2 border-primary shadow-md",
                              )}
                            >
                              <span className="font-serif font-bold text-base leading-none">{table.tableNumber}</span>
                              {!isAvailable && (
                                <>
                                  <span className="text-[10px] opacity-80 flex items-center gap-0.5 mt-0.5">
                                    <Users className="w-2.5 h-2.5" />{table.guestsCount}
                                  </span>
                                  {lastName && (
                                    <span className="text-[9px] opacity-90 font-medium truncate max-w-[80%] mt-0.5">
                                      {lastName}
                                    </span>
                                  )}
                                </>
                              )}
                              {isAvailable && (
                                <span className="text-[10px] opacity-60 flex items-center gap-0.5 mt-0.5">
                                  <Users className="w-2.5 h-2.5" />{table.capacity}
                                </span>
                              )}
                            </div>
                            {/* Dietary badges */}
                            <TableBadges
                              vegetarianCount={table.vegetarianCount}
                              veganCount={table.veganCount}
                              intoleranceCount={table.intoleranceCount}
                              intolerances={table.intolerances}
                            />
                          </button>
                        </PopoverTrigger>
                        <PopoverContent className="w-64 p-4 shadow-xl" sideOffset={8}>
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
                              <div className="bg-muted p-3 rounded-md text-sm space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="font-semibold text-foreground">{table.customerName}</span>
                                  {table.guestsCount && (
                                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                                      <Users className="w-3 h-3" />{table.guestsCount} ospiti
                                    </span>
                                  )}
                                </div>
                                {((table.vegetarianCount ?? 0) > 0 || (table.veganCount ?? 0) > 0 || (table.intoleranceCount ?? 0) > 0) && (
                                  <div className="flex flex-wrap gap-1.5 pt-1 border-t border-border/50">
                                    {(table.vegetarianCount ?? 0) > 0 && (
                                      <span className="inline-flex items-center gap-1 bg-green-100 text-green-800 text-xs font-medium px-2 py-0.5 rounded-full">
                                        <Leaf className="w-3 h-3" />{table.vegetarianCount} veg.
                                      </span>
                                    )}
                                    {(table.veganCount ?? 0) > 0 && (
                                      <span className="inline-flex items-center gap-1 bg-blue-100 text-blue-800 text-xs font-medium px-2 py-0.5 rounded-full">
                                        <Sprout className="w-3 h-3" />{table.veganCount} vegan{(table.veganCount ?? 0) === 1 ? "o" : "i"}
                                      </span>
                                    )}
                                    {(table.intoleranceCount ?? 0) > 0 && (
                                      <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-800 text-xs font-medium px-2 py-0.5 rounded-full">
                                        <AlertTriangle className="w-3 h-3" />{table.intoleranceCount} intoll.
                                      </span>
                                    )}
                                    {table.intolerances && (
                                      <p className="w-full text-xs text-amber-700 mt-0.5">
                                        {table.intolerances.split(",").map(s => s.trim()).join(", ")}
                                      </p>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                            <div className="pt-1 space-y-1.5">
                              {isAvailable ? (
                                <Link href={`/prenotazioni/nuova?tableId=${table.tableId}&date=${formattedDate}&time=${time}`}>
                                  <Button size="sm" className="w-full" data-testid={`btn-new-reservation-${table.tableId}`}>Nuova Prenotazione</Button>
                                </Link>
                              ) : (
                                <Link href={table.reservationId ? `/prenotazioni/${table.reservationId}` : `/prenotazioni`}>
                                  <Button size="sm" variant="outline" className="w-full" data-testid={`btn-view-reservation-${table.tableId}`}>Dettagli Prenotazione</Button>
                                </Link>
                              )}
                              <Button
                                size="sm"
                                variant="outline"
                                className="w-full gap-1.5"
                                onClick={() => setConsumptionTable({ id: table.tableId, number: table.tableNumber })}
                                data-testid={`btn-consumptions-${table.tableId}`}
                              >
                                <UtensilsCrossed className="w-3.5 h-3.5" />
                                Consumazioni
                              </Button>
                            </div>
                          </div>
                        </PopoverContent>
                      </Popover>
                    )}
                  </div>
                );

                return tableEl;
              })}

              {roomTables.length === 0 && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground gap-2">
                  <p>Nessun tavolo in questa sala.</p>
                  {editorMode && (
                    <Button size="sm" variant="outline" onClick={() => setEditingTable({ number: "1", capacity: 4, shape: "round", room: currentRoom, services: "both", x: 50, y: 50, notes: "" })}>
                      <Plus className="w-4 h-4 mr-1" /> Aggiungi primo tavolo
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Legend */}
      {!editorMode && (
        <div className="mt-3 flex flex-wrap gap-4 text-sm text-muted-foreground justify-center shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-secondary rounded border border-border" />
            <span>Disponibile</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-primary rounded border" />
            <span>Occupato / Riservato</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 bg-green-500 rounded-full flex items-center justify-center">
              <Leaf className="w-2.5 h-2.5 text-white" />
            </span>
            <span>Vegetariano</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 bg-blue-600 rounded-full flex items-center justify-center">
              <Sprout className="w-2.5 h-2.5 text-white" />
            </span>
            <span>Vegano</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 bg-amber-500 rounded-full flex items-center justify-center">
              <AlertTriangle className="w-2.5 h-2.5 text-white" />
            </span>
            <span>Intolleranze</span>
          </div>
        </div>
      )}

      {/* Edit/Create Table Dialog */}
      {editingTable && (
        <TableEditDialog
          data={editingTable}
          rooms={rooms}
          onSave={handleSaveTable}
          onClose={() => setEditingTable(null)}
          isSaving={createTable.isPending || updateTable.isPending}
        />
      )}

      {/* Consumptions Dialog */}
      {consumptionTable && (
        <ConsumptionDialog
          open={!!consumptionTable}
          onOpenChange={(open) => { if (!open) setConsumptionTable(null); }}
          tableId={consumptionTable.id}
          tableNumber={consumptionTable.number}
          date={date}
          service={service}
        />
      )}

      {/* Delete confirmation */}
      <AlertDialog open={deletingTableId !== null} onOpenChange={() => setDeletingTableId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Elimina tavolo</AlertDialogTitle>
            <AlertDialogDescription>
              Sei sicuro? Eliminare questo tavolo rimuoverà anche tutte le prenotazioni associate.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingTableId && handleDeleteTable(deletingTableId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function TableEditDialog({
  data,
  rooms,
  onSave,
  onClose,
  isSaving,
}: {
  data: TableFormData & { id?: number };
  rooms: string[];
  onSave: (d: TableFormData & { id?: number }) => void;
  onClose: () => void;
  isSaving: boolean;
}) {
  const [form, setForm] = useState<TableFormData & { id?: number }>(data);
  const [newRoom, setNewRoom] = useState("");
  const [addingRoom, setAddingRoom] = useState(false);

  const allRooms = useMemo(() => {
    const set = new Set([...rooms, form.room]);
    return [...set];
  }, [rooms, form.room]);

  const handleRoomChange = (val: string) => {
    if (val === "__new__") {
      setAddingRoom(true);
    } else {
      setForm(f => ({ ...f, room: val }));
    }
  };

  const handleConfirmNewRoom = () => {
    if (newRoom.trim()) {
      setForm(f => ({ ...f, room: newRoom.trim() }));
      setAddingRoom(false);
      setNewRoom("");
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{form.id ? "Modifica Tavolo" : "Aggiungi Tavolo"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Nome / Numero tavolo</Label>
              <Input
                type="text"
                placeholder="Es. 1, VIP, Terrazza A…"
                value={form.number}
                onChange={e => setForm(f => ({ ...f, number: e.target.value }))}
                data-testid="input-table-number"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Capienza massima</Label>
              <Input
                type="number"
                min={1}
                max={20}
                value={form.capacity}
                onChange={e => setForm(f => ({ ...f, capacity: parseInt(e.target.value) || 1 }))}
                data-testid="input-table-capacity"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Disponibile per</Label>
            <Select value={form.services} onValueChange={v => setForm(f => ({ ...f, services: v as TableServices }))}>
              <SelectTrigger data-testid="select-table-services">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="both">Pranzo e Cena</SelectItem>
                <SelectItem value="pranzo">Solo Pranzo</SelectItem>
                <SelectItem value="cena">Solo Cena</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Forma</Label>
            <Select value={form.shape} onValueChange={v => setForm(f => ({ ...f, shape: v as TableShape }))}>
              <SelectTrigger data-testid="select-table-shape">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="round">Rotondo</SelectItem>
                <SelectItem value="square">Quadrato</SelectItem>
                <SelectItem value="rectangular">Rettangolare</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Sala</Label>
            {addingRoom ? (
              <div className="flex gap-2">
                <Input
                  placeholder="Nome nuova sala"
                  value={newRoom}
                  onChange={e => setNewRoom(e.target.value)}
                  data-testid="input-new-room"
                  onKeyDown={e => { if (e.key === "Enter") handleConfirmNewRoom(); }}
                />
                <Button size="icon" variant="outline" onClick={handleConfirmNewRoom}><Check className="w-4 h-4" /></Button>
                <Button size="icon" variant="ghost" onClick={() => setAddingRoom(false)}><X className="w-4 h-4" /></Button>
              </div>
            ) : (
              <Select value={form.room} onValueChange={handleRoomChange}>
                <SelectTrigger data-testid="select-table-room">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {allRooms.map(r => (
                    <SelectItem key={r} value={r}>{r}</SelectItem>
                  ))}
                  <SelectItem value="__new__" className="text-primary font-medium">
                    <Plus className="w-3 h-3 inline mr-1" />
                    Aggiungi nuova sala…
                  </SelectItem>
                </SelectContent>
              </Select>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Note</Label>
            <Input
              placeholder="Es. Tavolo privato, vicino finestra…"
              value={form.notes}
              onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              data-testid="input-table-notes"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Annulla</Button>
          <Button onClick={() => onSave(form)} disabled={isSaving} data-testid="btn-save-table">
            {isSaving && <RefreshCw className="w-4 h-4 mr-2 animate-spin" />}
            Salva
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
