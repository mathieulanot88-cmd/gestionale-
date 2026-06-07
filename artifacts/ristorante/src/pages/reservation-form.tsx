import { useState, useEffect } from "react";
import { useLocation, useParams } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format } from "date-fns";
import {
  useCreateReservation,
  useUpdateReservation,
  useGetReservation,
  useListTables,
  getListReservationsQueryKey,
  getGetTodayReservationsQueryKey,
  getGetTablesAvailabilityQueryKey,
  getGetDashboardSummaryQueryKey,
  useDeleteReservation,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Loader2, Save, Trash2, AlertTriangle, Leaf, Sprout, Map } from "lucide-react";
import { TableMapPicker } from "@/components/table-map-picker";
import { Link } from "wouter";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const COMMON_INTOLERANCES = [
  { id: "glutine", label: "Glutine (celiaco)" },
  { id: "lattosio", label: "Lattosio" },
  { id: "uova", label: "Uova" },
  { id: "frutta_secca", label: "Frutta secca" },
  { id: "crostacei", label: "Crostacei" },
  { id: "pesce", label: "Pesce" },
  { id: "soia", label: "Soia" },
  { id: "molluschi", label: "Molluschi" },
  { id: "sesamo", label: "Sesamo" },
  { id: "sedano", label: "Sedano" },
];

const formSchema = z.object({
  customerName: z.string().min(2, "Il nome deve avere almeno 2 caratteri"),
  customerPhone: z.string().optional(),
  customerEmail: z.string().email("Email non valida").optional().or(z.literal("")),
  date: z.string().min(1, "La data è obbligatoria"),
  time: z.string().min(1, "L'ora è obbligatoria"),
  guestsCount: z.coerce.number().min(1, "Almeno 1 ospite"),
  tableId: z.coerce.number().min(1, "Seleziona un tavolo"),
  status: z.enum(["confirmed", "pending", "cancelled"]),
  notes: z.string().optional(),
  intolerancesList: z.array(z.string()).optional(),
  intolerancesOther: z.string().optional(),
  dietType: z.enum(["none", "vegetarian", "vegan"]).optional(),
  vegetarianCount: z.coerce.number().min(0).default(0),
  veganCount: z.coerce.number().min(0).default(0),
  intoleranceCount: z.coerce.number().min(0).default(0),
}).refine(
  (d) => d.vegetarianCount + d.veganCount <= d.guestsCount,
  { message: "Vegetariani + vegani non possono superare il totale ospiti", path: ["vegetarianCount"] }
).refine(
  (d) => d.intoleranceCount <= d.guestsCount,
  { message: "Non può superare il totale ospiti", path: ["intoleranceCount"] }
);

type FormValues = z.infer<typeof formSchema>;

function parseIntolerances(raw: string | null | undefined): { list: string[]; other: string } {
  if (!raw) return { list: [], other: "" };
  const parts = raw.split(",").map(s => s.trim()).filter(Boolean);
  const known = COMMON_INTOLERANCES.map(i => i.id);
  const list = parts.filter(p => known.includes(p));
  const other = parts.filter(p => !known.includes(p)).join(", ");
  return { list, other };
}

function serializeIntolerances(list: string[], other: string): string {
  const otherParts = other.split(",").map(s => s.trim()).filter(Boolean);
  return [...list, ...otherParts].join(",");
}

export function ReservationForm() {
  const [, setLocation] = useLocation();
  const { id } = useParams();
  const isEditing = !!id && id !== "nuova";
  const reservationId = isEditing ? parseInt(id) : undefined;

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: tables } = useListTables();
  const { data: existingReservation, isLoading: isLoadingReservation } = useGetReservation(
    reservationId as number,
    { query: { enabled: isEditing, queryKey: ["reservation", reservationId] } }
  );

  const createMutation = useCreateReservation();
  const updateMutation = useUpdateReservation();
  const deleteMutation = useDeleteReservation();

  const urlParams = new URLSearchParams(window.location.search);
  const prefillTableId = urlParams.get("tableId");
  const prefillDate = urlParams.get("date") || format(new Date(), "yyyy-MM-dd");
  const prefillTime = urlParams.get("time") || "20:00";

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      customerName: "",
      customerPhone: "",
      customerEmail: "",
      date: prefillDate,
      time: prefillTime,
      guestsCount: 2,
      tableId: prefillTableId ? parseInt(prefillTableId) : 0,
      status: "confirmed",
      notes: "",
      intolerancesList: [],
      intolerancesOther: "",
      dietType: "none",
      vegetarianCount: 0,
      veganCount: 0,
      intoleranceCount: 0,
    },
  });

  useEffect(() => {
    if (existingReservation && isEditing) {
      const { list, other } = parseIntolerances(existingReservation.intolerances);
      form.reset({
        customerName: existingReservation.customerName,
        customerPhone: existingReservation.customerPhone || "",
        customerEmail: existingReservation.customerEmail || "",
        date: existingReservation.date,
        time: existingReservation.time,
        guestsCount: existingReservation.guestsCount,
        tableId: existingReservation.tableId,
        status: existingReservation.status as "confirmed" | "pending" | "cancelled",
        notes: existingReservation.notes || "",
        intolerancesList: list,
        intolerancesOther: other,
        dietType: (existingReservation.dietType as "none" | "vegetarian" | "vegan") || "none",
        vegetarianCount: existingReservation.vegetarianCount ?? 0,
        veganCount: existingReservation.veganCount ?? 0,
        intoleranceCount: existingReservation.intoleranceCount ?? 0,
      });
    }
  }, [existingReservation, isEditing, form]);

  const invalidateCache = () => {
    queryClient.invalidateQueries({ queryKey: getListReservationsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetTodayReservationsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetTablesAvailabilityQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
  };

  const onSubmit = (values: FormValues) => {
    const intolerances = serializeIntolerances(
      values.intolerancesList || [],
      values.intolerancesOther || ""
    );

    const payload = {
      customerName: values.customerName,
      customerPhone: values.customerPhone,
      customerEmail: values.customerEmail,
      date: values.date,
      time: values.time,
      guestsCount: values.guestsCount,
      tableId: values.tableId,
      status: values.status,
      notes: values.notes,
      intolerances: intolerances || undefined,
      dietType: values.dietType === "none" ? undefined : values.dietType,
      vegetarianCount: values.vegetarianCount,
      veganCount: values.veganCount,
      intoleranceCount: values.intoleranceCount,
    };

    if (isEditing) {
      updateMutation.mutate({ id: reservationId as number, data: payload }, {
        onSuccess: () => {
          toast({ title: "Prenotazione aggiornata", description: "Le modifiche sono state salvate." });
          invalidateCache();
          setLocation("/prenotazioni");
        },
        onError: () => toast({ variant: "destructive", title: "Errore", description: "Impossibile aggiornare la prenotazione." }),
      });
    } else {
      createMutation.mutate({ data: payload }, {
        onSuccess: () => {
          toast({ title: "Prenotazione creata", description: "La prenotazione è stata inserita." });
          invalidateCache();
          setLocation("/prenotazioni");
        },
        onError: () => toast({ variant: "destructive", title: "Errore", description: "Impossibile creare la prenotazione." }),
      });
    }
  };

  const handleDelete = () => {
    deleteMutation.mutate({ id: reservationId as number }, {
      onSuccess: () => {
        toast({ title: "Prenotazione eliminata" });
        invalidateCache();
        setLocation("/prenotazioni");
      },
      onError: () => toast({ variant: "destructive", title: "Errore", description: "Impossibile eliminare la prenotazione." }),
    });
  };

  const isPending = createMutation.isPending || updateMutation.isPending;
  const [tablePickerOpen, setTablePickerOpen] = useState(false);

  // Watch date/time to pass to the map picker for availability check
  const watchedDate = form.watch("date");
  const watchedTime = form.watch("time");

  if (isEditing && isLoadingReservation) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  // Group tables by room for the selector
  const tablesByRoom = tables?.reduce<Record<string, typeof tables>>((acc, t) => {
    if (!acc[t.room]) acc[t.room] = [];
    acc[t.room].push(t);
    return acc;
  }, {}) ?? {};

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setLocation("/prenotazioni")} data-testid="btn-back">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-2xl md:text-3xl font-serif font-bold text-foreground">
              {isEditing ? "Modifica Prenotazione" : "Nuova Prenotazione"}
            </h1>
            <p className="text-sm md:text-base text-muted-foreground">Compila i dettagli della prenotazione.</p>
          </div>
        </div>
        {isEditing && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10" data-testid="btn-delete-reservation">
                <Trash2 className="w-5 h-5" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Elimina prenotazione</AlertDialogTitle>
                <AlertDialogDescription>
                  Sei sicuro di voler eliminare questa prenotazione? L'operazione non può essere annullata.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Annulla</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                  Elimina
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {/* Cliente */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Dettagli Cliente</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="customerName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome e Cognome *</FormLabel>
                    <FormControl>
                      <Input placeholder="Mario Rossi" data-testid="input-customer-name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="customerPhone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Telefono</FormLabel>
                      <FormControl>
                        <Input placeholder="+39 333 1234567" type="tel" data-testid="input-phone" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="customerEmail"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input placeholder="mario@example.com" type="email" data-testid="input-email" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </CardContent>
          </Card>

          {/* Tavolo e Orario */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Tavolo e Orario</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Data *</FormLabel>
                      <FormControl>
                        <Input type="date" data-testid="input-date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="guestsCount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Ospiti *</FormLabel>
                      <FormControl>
                        <Input type="number" min={1} data-testid="input-guests" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Time slot scrollable banner */}
              <FormField
                control={form.control}
                name="time"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Ora *</FormLabel>
                    <div
                      className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-hide"
                      data-testid="time-banner"
                      style={{ scrollbarWidth: "none" }}
                    >
                      {/* Pranzo label */}
                      <span className="shrink-0 text-xs font-semibold text-muted-foreground uppercase tracking-wide pr-1 border-r mr-1">
                        Pranzo
                      </span>
                      {["12:00","12:30","13:00","13:30","14:00","14:30","15:00"].map(t => (
                        <button
                          key={t}
                          type="button"
                          data-testid={`time-chip-${t}`}
                          onClick={() => field.onChange(t)}
                          className={cn(
                            "shrink-0 rounded-full px-3 py-1.5 text-sm font-medium border transition-colors",
                            field.value === t
                              ? "bg-primary text-primary-foreground border-primary shadow-sm"
                              : "bg-background text-foreground border-border hover:bg-muted"
                          )}
                        >
                          {t}
                        </button>
                      ))}
                      {/* Divider */}
                      <div className="shrink-0 w-px h-6 bg-border mx-2" />
                      {/* Cena label */}
                      <span className="shrink-0 text-xs font-semibold text-muted-foreground uppercase tracking-wide pr-1 border-r mr-1">
                        Cena
                      </span>
                      {["19:00","19:30","20:00","20:30","21:00"].map(t => (
                        <button
                          key={t}
                          type="button"
                          data-testid={`time-chip-${t}`}
                          onClick={() => field.onChange(t)}
                          className={cn(
                            "shrink-0 rounded-full px-3 py-1.5 text-sm font-medium border transition-colors",
                            field.value === t
                              ? "bg-primary text-primary-foreground border-primary shadow-sm"
                              : "bg-background text-foreground border-border hover:bg-muted"
                          )}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="tableId"
                  render={({ field }) => {
                    const selectedTable = tables?.find(t => t.id === field.value);
                    return (
                      <FormItem>
                        <FormLabel>Tavolo *</FormLabel>
                        <FormControl>
                          <button
                            type="button"
                            data-testid="select-table"
                            onClick={() => setTablePickerOpen(true)}
                            className={cn(
                              "w-full flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm transition-colors",
                              "bg-background hover:bg-muted focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
                              !selectedTable && "text-muted-foreground"
                            )}
                          >
                            <span className="flex items-center gap-2">
                              <Map className="w-4 h-4 shrink-0 text-muted-foreground" />
                              {selectedTable
                                ? `Tavolo ${selectedTable.number} — ${selectedTable.room} (max ${selectedTable.capacity} p.)`
                                : "Scegli dalla mappa…"}
                            </span>
                            <span className="text-xs text-primary font-medium shrink-0">Apri mappa →</span>
                          </button>
                        </FormControl>
                        <FormMessage />
                        <TableMapPicker
                          open={tablePickerOpen}
                          onOpenChange={setTablePickerOpen}
                          date={watchedDate}
                          time={watchedTime || "20:00"}
                          selectedTableId={field.value}
                          onSelect={(tableId) => field.onChange(tableId)}
                        />
                      </FormItem>
                    );
                  }}
                />
                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Stato *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-status">
                            <SelectValue placeholder="Stato" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="confirmed">Confermata</SelectItem>
                          <SelectItem value="pending">In attesa</SelectItem>
                          <SelectItem value="cancelled">Cancellata</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Note generali</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Es. compleanno, seggiolone, richieste speciali…" className="resize-none" data-testid="input-notes" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Dieta e Intolleranze */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Leaf className="w-5 h-5 text-green-600" />
                Dieta e Intolleranze
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">

              {/* Per-person counts */}
              <div className="space-y-3">
                <Label className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                  Quante persone a questo tavolo…
                </Label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="vegetarianCount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex items-center gap-1.5 text-green-700">
                          <Leaf className="w-4 h-4" />
                          Sono vegetariane
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min={0}
                            max={form.watch("guestsCount")}
                            data-testid="input-vegetarian-count"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="veganCount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex items-center gap-1.5 text-blue-700">
                          <Sprout className="w-4 h-4" />
                          Sono vegane
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min={0}
                            max={form.watch("guestsCount")}
                            data-testid="input-vegan-count"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="intoleranceCount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex items-center gap-1.5 text-amber-700">
                          <AlertTriangle className="w-4 h-4" />
                          Hanno intolleranze
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min={0}
                            max={form.watch("guestsCount")}
                            data-testid="input-intolerance-count"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              {/* Intolerance types (only when intoleranceCount > 0) */}
              {form.watch("intoleranceCount") > 0 && (
                <div className="space-y-3 border-t pt-4">
                  <Label className="flex items-center gap-2 text-sm font-medium">
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                    Quali intolleranze
                  </Label>
                  <FormField
                    control={form.control}
                    name="intolerancesList"
                    render={() => (
                      <FormItem>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                          {COMMON_INTOLERANCES.map((item) => (
                            <FormField
                              key={item.id}
                              control={form.control}
                              name="intolerancesList"
                              render={({ field }) => (
                                <FormItem className="flex flex-row items-center space-x-2 space-y-0">
                                  <FormControl>
                                    <Checkbox
                                      checked={(field.value ?? []).includes(item.id)}
                                      onCheckedChange={(checked) => {
                                        const current = field.value ?? [];
                                        field.onChange(
                                          checked
                                            ? [...current, item.id]
                                            : current.filter((v) => v !== item.id)
                                        );
                                      }}
                                      data-testid={`checkbox-intolerance-${item.id}`}
                                    />
                                  </FormControl>
                                  <FormLabel className="font-normal cursor-pointer text-sm">
                                    {item.label}
                                  </FormLabel>
                                </FormItem>
                              )}
                            />
                          ))}
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="intolerancesOther"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm text-muted-foreground">Altre intolleranze (specifica)</FormLabel>
                        <FormControl>
                          <Input placeholder="Es. kiwi, senape…" data-testid="input-intolerances-other" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              )}
            </CardContent>
          </Card>

          <div className="flex justify-end gap-4 pb-8">
            <Button variant="outline" type="button" onClick={() => setLocation("/prenotazioni")} data-testid="btn-cancel">
              Annulla
            </Button>
            <Button type="submit" disabled={isPending} data-testid="btn-save">
              {isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              <Save className="w-4 h-4 mr-2" />
              Salva Prenotazione
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
