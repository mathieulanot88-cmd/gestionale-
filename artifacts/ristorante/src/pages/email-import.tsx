import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Mail, RefreshCw, CheckCircle, XCircle, Clock, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface SyncResult {
  checked: number;
  imported: number;
  skipped: number;
  errors: string[];
}

interface EmailImport {
  id: number;
  messageId: string;
  subject: string | null;
  fromAddress: string | null;
  parsedOk: boolean;
  errorMessage: string | null;
  reservationId: string | null;
  receivedAt: string;
  processedAt: string | null;
}

function useEmailHistory() {
  return useQuery<EmailImport[]>({
    queryKey: ["email-import-history"],
    queryFn: async () => {
      const res = await fetch("/api/email-import/history?limit=50");
      if (!res.ok) throw new Error("Errore caricamento storico");
      return res.json() as Promise<EmailImport[]>;
    },
    refetchInterval: 30_000,
  });
}

function useSyncEmails() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation<SyncResult>({
    mutationFn: async () => {
      const res = await fetch("/api/email-import/sync", { method: "POST" });
      if (!res.ok) {
        const err = (await res.json()) as { error: string };
        throw new Error(err.error ?? "Errore durante la sincronizzazione");
      }
      return res.json() as Promise<SyncResult>;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["email-import-history"] });
      queryClient.invalidateQueries({ queryKey: ["reservations"] });
      if (data.imported > 0) {
        toast({
          title: `✅ ${data.imported} prenotazion${data.imported === 1 ? "e importata" : "i importate"}`,
          description: `Controllate ${data.checked} email, saltate ${data.skipped} già importate.`,
        });
      } else if (data.errors.length > 0) {
        toast({
          variant: "destructive",
          title: "Errori durante la sincronizzazione",
          description: data.errors[0],
        });
      } else {
        toast({
          title: "Nessuna novità",
          description: `Controllate ${data.checked} email TheFork, nulla di nuovo.`,
        });
      }
    },
    onError: (err) => {
      toast({
        variant: "destructive",
        title: "Errore sincronizzazione",
        description: err.message,
      });
    },
  });
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleString("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function EmailImportPage() {
  const { data: history, isLoading } = useEmailHistory();
  const syncMutation = useSyncEmails();
  const [expanded, setExpanded] = useState<number | null>(null);

  const totalImported = history?.filter((e) => e.parsedOk).length ?? 0;
  const totalErrors = history?.filter((e) => !e.parsedOk && e.processedAt).length ?? 0;

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl md:text-3xl font-serif font-bold text-foreground flex items-center gap-3">
            <Mail className="w-7 h-7 text-primary" />
            Import da TheFork
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Le email di prenotazione TheFork vengono controllate automaticamente ogni 2 minuti.
          </p>
        </div>
        <Button
          onClick={() => syncMutation.mutate()}
          disabled={syncMutation.isPending}
          className="shrink-0"
        >
          <RefreshCw className={cn("w-4 h-4 mr-2", syncMutation.isPending && "animate-spin")} />
          {syncMutation.isPending ? "Sincronizzazione…" : "Sincronizza ora"}
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-5">
            <div className="text-3xl font-bold text-primary">{history?.length ?? 0}</div>
            <div className="text-sm text-muted-foreground mt-1">Email elaborate</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="text-3xl font-bold text-green-600">{totalImported}</div>
            <div className="text-sm text-muted-foreground mt-1">Prenotazioni importate</div>
          </CardContent>
        </Card>
        <Card className="col-span-2 md:col-span-1">
          <CardContent className="pt-5">
            <div className="text-3xl font-bold text-amber-500">{totalErrors}</div>
            <div className="text-sm text-muted-foreground mt-1">Non elaborabili</div>
          </CardContent>
        </Card>
      </div>

      {/* Sync result feedback */}
      {syncMutation.isSuccess && (
        <Card className="border-green-200 bg-green-50">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-2 text-green-700 font-medium">
              <CheckCircle className="w-5 h-5 shrink-0" />
              Ultima sincronizzazione: {syncMutation.data.imported} importate,{" "}
              {syncMutation.data.skipped} saltate, {syncMutation.data.checked} controllate
            </div>
            {syncMutation.data.errors.length > 0 && (
              <ul className="mt-2 text-sm text-red-600 space-y-1">
                {syncMutation.data.errors.map((e, i) => (
                  <li key={i} className="flex items-start gap-1">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    {e}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {/* History list */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Storico email elaborate</CardTitle>
          <CardDescription>Le ultime 50 email TheFork ricevute</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 text-center text-muted-foreground text-sm">Caricamento…</div>
          ) : !history || history.length === 0 ? (
            <div className="p-8 text-center">
              <Mail className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
              <p className="text-muted-foreground text-sm">
                Nessuna email elaborata ancora.
                <br />
                Premi "Sincronizza ora" per controllare la casella.
              </p>
            </div>
          ) : (
            <ul className="divide-y">
              {history.map((item) => (
                <li key={item.id}>
                  <button
                    className="w-full text-left px-4 py-3 hover:bg-muted/50 transition-colors"
                    onClick={() => setExpanded(expanded === item.id ? null : item.id)}
                  >
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 shrink-0">
                        {!item.processedAt ? (
                          <Clock className="w-4 h-4 text-muted-foreground" />
                        ) : item.parsedOk ? (
                          <CheckCircle className="w-4 h-4 text-green-500" />
                        ) : (
                          <XCircle className="w-4 h-4 text-amber-500" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium truncate">
                            {item.subject ?? "(nessun oggetto)"}
                          </span>
                          {item.parsedOk && item.reservationId && (
                            <Badge variant="outline" className="text-xs text-green-600 border-green-300 shrink-0">
                              Prenotazione #{item.reservationId}
                            </Badge>
                          )}
                          {!item.parsedOk && item.processedAt && (
                            <Badge variant="outline" className="text-xs text-amber-600 border-amber-300 shrink-0">
                              Non elaborata
                            </Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {item.fromAddress} · {formatDate(item.receivedAt)}
                        </div>
                      </div>
                    </div>
                    {expanded === item.id && (
                      <div className="mt-3 ml-7 text-xs text-muted-foreground space-y-1 border-l-2 pl-3 border-muted">
                        {item.errorMessage && (
                          <p className="text-amber-600">
                            <span className="font-medium">Motivo:</span> {item.errorMessage}
                          </p>
                        )}
                        <p>
                          <span className="font-medium">Message-ID:</span>{" "}
                          <span className="font-mono">{item.messageId}</span>
                        </p>
                        {item.processedAt && (
                          <p>
                            <span className="font-medium">Elaborata:</span>{" "}
                            {formatDate(item.processedAt)}
                          </p>
                        )}
                      </div>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
