import { syncEmailReservations } from "./email-sync";
import { logger } from "./logger";

const INTERVAL_MS = 2 * 60 * 1000; // ogni 2 minuti

let timer: ReturnType<typeof setInterval> | null = null;

export function startEmailScheduler() {
  if (timer) return;

  const gmailUser = process.env["GMAIL_USER"];
  const gmailPass = process.env["GMAIL_APP_PASSWORD"];
  const openaiKey = process.env["OPENAI_API_KEY"];

  if (!gmailUser || !gmailPass || !openaiKey) {
    logger.warn("Email scheduler disabilitato: GMAIL_USER, GMAIL_APP_PASSWORD o OPENAI_API_KEY mancanti");
    return;
  }

  logger.info({ intervalMs: INTERVAL_MS }, "Email scheduler avviato — controllo TheFork ogni 2 minuti");

  const run = async () => {
    try {
      const result = await syncEmailReservations();
      if (result.imported > 0 || result.errors.length > 0) {
        logger.info(result, "Sync email TheFork completato");
      }
    } catch (err) {
      logger.error({ err }, "Errore nel sync automatico email");
    }
  };

  // Prima esecuzione dopo 10 secondi dall'avvio
  setTimeout(run, 10_000);

  timer = setInterval(run, INTERVAL_MS);
}

export function stopEmailScheduler() {
  if (timer) {
    clearInterval(timer);
    timer = null;
    logger.info("Email scheduler fermato");
  }
}
