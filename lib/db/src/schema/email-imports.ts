import { pgTable, text, serial, timestamp, boolean } from "drizzle-orm/pg-core";

export const emailImportsTable = pgTable("email_imports", {
  id: serial("id").primaryKey(),
  messageId: text("message_id").notNull().unique(),
  subject: text("subject"),
  fromAddress: text("from_address"),
  rawBody: text("raw_body"),
  parsedOk: boolean("parsed_ok").notNull().default(false),
  errorMessage: text("error_message"),
  reservationId: text("reservation_id"),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  processedAt: timestamp("processed_at", { withTimezone: true }),
});

export type EmailImport = typeof emailImportsTable.$inferSelect;
