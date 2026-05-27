import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { tablesTable } from "./tables";

export const reservationsTable = pgTable("reservations", {
  id: serial("id").primaryKey(),
  tableId: integer("table_id").notNull().references(() => tablesTable.id, { onDelete: "cascade" }),
  customerName: text("customer_name").notNull(),
  customerPhone: text("customer_phone"),
  customerEmail: text("customer_email"),
  date: text("date").notNull(),
  time: text("time").notNull(),
  guestsCount: integer("guests_count").notNull(),
  status: text("status").notNull().default("confirmed"),
  notes: text("notes"),
  intolerances: text("intolerances"),
  dietType: text("diet_type"),
  vegetarianCount: integer("vegetarian_count").notNull().default(0),
  veganCount: integer("vegan_count").notNull().default(0),
  intoleranceCount: integer("intolerance_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertReservationSchema = createInsertSchema(reservationsTable).omit({ id: true, createdAt: true });
export type InsertReservation = z.infer<typeof insertReservationSchema>;
export type Reservation = typeof reservationsTable.$inferSelect;
