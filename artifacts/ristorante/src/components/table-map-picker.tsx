import { useState, useMemo, useEffect } from "react";
import { useGetTablesAvailability, getGetTablesAvailabilityQueryKey } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { Users, Loader2 } from "lucide-react";

const ROOM_ORDER = ["Sala principale", "Sala 2", "Terrazza"];

function tableDims(shape: string) {
  if (shape === "square") return { w: 56, h: 56 };
  if (shape === "rectangular") return { w: 80, h: 52 };
  return { w: 60, h: 60 };
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  date: string;
  time: string;
  selectedTableId: number;
  onSelect: (tableId: number, tableNumber: string) => void;
}

export function TableMapPicker({ open, onOpenChange, date, time, selectedTableId, onSelect }: Props) {
  const { data: availability, isLoading } = useGetTablesAvailability(
    { date, time },
    { query: { enabled: open && !!date && !!time, queryKey: getGetTablesAvailabilityQueryKey({ date, time }) } }
  );

  const rooms = useMemo(() => {
    if (!availability) return [];
    const unique = [...new Set(availability.map((t) => t.room))];
    return unique.sort((a, b) => {
      const ia = ROOM_ORDER.indexOf(a);
      const ib = ROOM_ORDER.indexOf(b);
      if (ia === -1 && ib === -1) return a.localeCompare(b);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }, [availability]);

  const [activeRoom, setActiveRoom] = useState<string | null>(null);
  useEffect(() => { if (rooms.length) setActiveRoom(r => r ?? rooms[0]); }, [rooms]);

  const currentRoom = activeRoom ?? rooms[0] ?? "";

  const roomTables = useMemo(
    () => availability?.filter((t) => t.room === currentRoom) ?? [],
    [availability, currentRoom]
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl w-[95vw]">
        <DialogHeader>
          <DialogTitle>Scegli il tavolo dalla mappa</DialogTitle>
          <p className="text-sm text-muted-foreground">
            {date} · {time} — i tavoli rossi sono già occupati per questo orario
          </p>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center h-48">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : (
          <div className="space-y-3">
            {rooms.length > 1 && (
              <div className="flex gap-1 border-b pb-2 flex-wrap">
                {rooms.map((room) => (
                  <button
                    key={room}
                    type="button"
                    onClick={() => setActiveRoom(room)}
                    className={cn(
                      "px-3 py-1.5 text-sm font-medium rounded-md transition-colors",
                      currentRoom === room
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-muted"
                    )}
                  >
                    {room}
                  </button>
                ))}
              </div>
            )}

            <div
              className="relative bg-muted/20 border border-dashed rounded-lg overflow-hidden"
              style={{ paddingBottom: "56%", minHeight: 200 }}
            >
              <div className="absolute inset-0">
                {roomTables.map((table) => {
                  const { w, h } = tableDims(table.shape);
                  const isSelected = table.tableId === selectedTableId;
                  const isOccupied = !table.available;
                  return (
                    <button
                      key={table.tableId}
                      type="button"
                      title={`Tavolo ${table.tableNumber} — max ${table.capacity} persone${isOccupied ? " (occupato)" : ""}`}
                      onClick={() => {
                        onSelect(table.tableId, table.tableNumber);
                        onOpenChange(false);
                      }}
                      style={{
                        position: "absolute",
                        left: `${table.x}%`,
                        top: `${table.y}%`,
                        width: w,
                        height: h,
                        transform: "translate(-50%, -50%)",
                      }}
                      className={cn(
                        "flex flex-col items-center justify-center border-2 text-xs font-bold transition-all hover:scale-105 shadow-sm cursor-pointer",
                        table.shape === "round" && "rounded-full",
                        table.shape === "square" && "rounded-lg",
                        table.shape === "rectangular" && "rounded-xl",
                        isSelected && "ring-2 ring-primary ring-offset-2 scale-105",
                        isOccupied && !isSelected
                          ? "bg-red-100 border-red-400 text-red-700 opacity-60 hover:opacity-80"
                          : !isSelected
                          ? "bg-white border-border text-foreground hover:bg-primary/10 hover:border-primary"
                          : "bg-primary/20 border-primary text-primary"
                      )}
                    >
                      <span className="text-sm font-bold leading-none">{table.tableNumber}</span>
                      <span className="flex items-center gap-0.5 text-[10px] opacity-70 mt-0.5">
                        <Users className="w-2.5 h-2.5" />{table.capacity}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-5 text-xs text-muted-foreground pt-1">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full border border-border bg-white inline-block" />
                Libero
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full border-2 border-red-400 bg-red-100 inline-block" />
                Occupato
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full border-2 border-primary bg-primary/20 inline-block" />
                Selezionato
              </span>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
