import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import OpenAI from "openai";

export interface ParsedReservation {
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  date: string;
  time: string;
  guestsCount: number;
  notes?: string;
}

export interface FetchedEmail {
  messageId: string;
  subject: string;
  from: string;
  bodyText: string;
  bodyHtml: string;
  date: Date;
}

const THEFORK_SENDERS = [
  "noreply@thefork.com",
  "noreply@lafourchette.com",
  "noreply@eltenedor.com",
  "booking@thefork.com",
  "prenotazioni@thefork.it",
];

export async function fetchNewTheForkEmails(sinceDate: Date): Promise<FetchedEmail[]> {
  const user = process.env["GMAIL_USER"];
  const password = process.env["GMAIL_APP_PASSWORD"];

  if (!user || !password) {
    throw new Error("GMAIL_USER e GMAIL_APP_PASSWORD devono essere configurati");
  }

  const client = new ImapFlow({
    host: "imap.gmail.com",
    port: 993,
    secure: true,
    auth: { user, pass: password },
    logger: false,
    connectionTimeout: 15000,
    socketTimeout: 20000,
  });

  // Cattura gli errori dell'evento per evitare crash Node.js non gestiti
  client.on("error", () => {
    // gestito sotto nel try/catch
  });

  const emails: FetchedEmail[] = [];

  await client.connect();

  try {
    await client.mailboxOpen("INBOX");

    const messages = await client.search({ since: sinceDate });
    const uids = Array.isArray(messages) ? messages : [];

    if (uids.length === 0) {
      return emails;
    }

    for await (const msg of client.fetch(uids, {
      uid: true,
      envelope: true,
      source: true,
    })) {
      try {
        if (!msg.source) continue;
        const parsed = await simpleParser(msg.source);

        const fromAddr = parsed.from?.value?.[0]?.address?.toLowerCase() ?? "";
        const isTheFork =
          THEFORK_SENDERS.some((s) => fromAddr.includes(s)) ||
          (parsed.subject ?? "").toLowerCase().includes("thefork") ||
          (parsed.subject ?? "").toLowerCase().includes("prenotazione") ||
          (parsed.subject ?? "").toLowerCase().includes("reservation") ||
          (parsed.subject ?? "").toLowerCase().includes("booking");

        if (!isTheFork) continue;

        const messageId = (parsed.messageId ?? `${msg.uid}-${Date.now()}`).replace(/[<>]/g, "");

        emails.push({
          messageId,
          subject: parsed.subject ?? "(nessun oggetto)",
          from: fromAddr,
          bodyText: parsed.text ?? "",
          bodyHtml: parsed.html
            ? parsed.html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()
            : "",
          date: parsed.date ?? new Date(),
        });
      } catch {
        // ignora messaggi non parsabili
      }
    }
  } finally {
    try {
      await client.logout();
    } catch {
      client.close();
    }
  }

  return emails;
}

export async function parseReservationFromEmail(
  email: FetchedEmail
): Promise<ParsedReservation | null> {
  const apiKey = process.env["OPENAI_API_KEY"];
  if (!apiKey) throw new Error("OPENAI_API_KEY non configurata");

  const openai = new OpenAI({ apiKey });

  const body = email.bodyText.length > 100 ? email.bodyText : email.bodyHtml;
  const truncated = body.slice(0, 3000);

  const prompt = `Sei un assistente che estrae dati di prenotazioni ristorante dalle email di TheFork.

Analizza questa email e restituisci un JSON con i seguenti campi:
- customerName (string): nome e cognome del cliente
- customerPhone (string | null): numero di telefono
- customerEmail (string | null): email del cliente
- date (string): data della prenotazione nel formato YYYY-MM-DD
- time (string): ora della prenotazione nel formato HH:MM
- guestsCount (number): numero di ospiti/coperti
- notes (string | null): eventuali note speciali, richieste particolari, occasioni speciali

Se non riesci ad estrarre data, ora o numero ospiti, restituisci null.

Email:
Oggetto: ${email.subject}
Da: ${email.from}
Corpo:
${truncated}

Rispondi SOLO con il JSON, senza spiegazioni.`;

  const response = await openai.chat.completions.create({
    model: "gpt-4.1-mini",
    messages: [{ role: "user", content: prompt }],
    temperature: 0,
    response_format: { type: "json_object" },
  });

  const content = response.choices[0]?.message?.content;
  if (!content) return null;

  try {
    const parsed = JSON.parse(content) as Record<string, unknown>;

    if (
      !parsed["date"] ||
      !parsed["time"] ||
      !parsed["guestsCount"] ||
      !parsed["customerName"]
    ) {
      return null;
    }

    return {
      customerName: String(parsed["customerName"]),
      customerPhone: parsed["customerPhone"] ? String(parsed["customerPhone"]) : undefined,
      customerEmail: parsed["customerEmail"] ? String(parsed["customerEmail"]) : undefined,
      date: String(parsed["date"]),
      time: String(parsed["time"]),
      guestsCount: Number(parsed["guestsCount"]),
      notes: parsed["notes"] ? String(parsed["notes"]) : undefined,
    };
  } catch {
    return null;
  }
}
