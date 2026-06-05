import { pgTable, text, integer, real, primaryKey } from "drizzle-orm/pg-core";
import { tablesTable } from "./tables";

export const tableServiceLayoutsTable = pgTable(
  "table_service_layouts",
  {
    tableId: integer("table_id").notNull().references(() => tablesTable.id, { onDelete: "cascade" }),
    service: text("service").notNull(), // 'pranzo' | 'cena'
    x: real("x").notNull(),
    y: real("y").notNull(),
  },
  (t) => [primaryKey({ columns: [t.tableId, t.service] })]
);

export type TableServiceLayout = typeof tableServiceLayoutsTable.$inferSelect;
