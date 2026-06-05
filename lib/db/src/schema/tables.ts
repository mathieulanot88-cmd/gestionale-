import { pgTable, text, serial, integer, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const tablesTable = pgTable("tables", {
  id: serial("id").primaryKey(),
  number: text("number").notNull(),
  capacity: integer("capacity").notNull(),
  x: real("x").notNull(),
  y: real("y").notNull(),
  pranzoX: real("pranzo_x"),
  pranzoY: real("pranzo_y"),
  cenaX: real("cena_x"),
  cenaY: real("cena_y"),
  shape: text("shape").notNull().default("round"),
  room: text("room").notNull().default("Sala principale"),
  services: text("services").notNull().default("both"),
  notes: text("notes"),
});

export const insertTableSchema = createInsertSchema(tablesTable).omit({ id: true });
export type InsertTable = z.infer<typeof insertTableSchema>;
export type RestaurantTable = typeof tablesTable.$inferSelect;
