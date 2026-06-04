import { db, emailImportsTable, reservationsTable, tablesTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { fetchNewTheForkEmails, parseReservationFromEmail } from "./gmail-parser";
import { logger } from "./logger";

export interface SyncResult {
  checked: number;
  imported: number;
  skipped: number;
  errors: string[];
}

export async function syncEmailReservations(): Promise<SyncResult> {
  const result: SyncResult = { checked: 0, imported: 0, skipped: 0, errors: [] };

  // Cerca dall'ultima settimana (o dall'ultima importazione)
  const since = new Date();
  since.setDate(since.getDate() - 7);

  let emails;
  try {
    emails = await fetchNewTheForkEmails(since);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    result.errors.push(`Errore connessione Gmail: ${msg}`);
    return result;
  }

  result.checked = emails.length;

  for (const email of emails) {
    // Controlla se già importata
    const existing = await db
      .select({ id: emailImportsTable.id })
      .from(emailImportsTable)
      .where(eq(emailImportsTable.messageId, email.messageId))
      .limit(1);

    if (existing.length > 0) {
      result.skipped++;
      continue;
    }

    let parsedOk = false;
    let errorMessage: string | undefined;
    let reservationId: string | undefined;

    try {
      const reservation = await parseReservationFromEmail(email);

      if (!reservation) {
        errorMessage = "Impossibile estrarre i dati della prenotazione dall'email";
      } else {
        // Trova il primo tavolo disponibile per quella data/ora
        // Usa il tavolo con il numero più basso come default
        const availableTables = await db
          .select({ id: tablesTable.id })
          .from(tablesTable)
          .orderBy(tablesTable.number)
          .limit(1);

        if (availableTables.length === 0) {
          errorMessage = "Nessun tavolo disponibile nel sistema";
        } else {
          const tableId = availableTables[0]!.id;

          const [inserted] = await db
            .insert(reservationsTable)
            .values({
              tableId,
              customerName: reservation.customerName,
              customerPhone: reservation.customerPhone ?? null,
              customerEmail: reservation.customerEmail ?? null,
              date: reservation.date,
              time: reservation.time,
              guestsCount: reservation.guestsCount,
              status: "confirmed",
              notes: reservation.notes
                ? `[TheFork] ${reservation.notes}`
                : "[TheFork] Importata via email",
              vegetarianCount: 0,
              veganCount: 0,
              intoleranceCount: 0,
            })
            .returning({ id: reservationsTable.id });

          reservationId = String(inserted!.id);
          parsedOk = true;
          result.imported++;

          logger.info(
            { messageId: email.messageId, reservationId },
            "Prenotazione importata da email TheFork"
          );
        }
      }
    } catch (err) {
      errorMessage = err instanceof Error ? err.message : String(err);
      result.errors.push(`Email ${email.messageId}: ${errorMessage}`);
    }

    // Registra l'importazione
    await db.insert(emailImportsTable).values({
      messageId: email.messageId,
      subject: email.subject,
      fromAddress: email.from,
      rawBody: email.bodyText.slice(0, 2000),
      parsedOk,
      errorMessage: errorMessage ?? null,
      reservationId: reservationId ?? null,
      processedAt: new Date(),
    });
  }

  return result;
}

// Lista delle ultime importazioni email
export async function listEmailImports(limit = 50) {
  return db
    .select()
    .from(emailImportsTable)
    .orderBy(desc(emailImportsTable.receivedAt))
    .limit(limit);
}
