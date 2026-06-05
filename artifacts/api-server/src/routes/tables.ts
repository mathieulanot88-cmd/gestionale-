import { Router, type IRouter } from "express";
import { eq, and, inArray } from "drizzle-orm";
import { db, tablesTable, reservationsTable, tableServiceLayoutsTable } from "@workspace/db";
import {
  ListTablesResponse,
  CreateTableBody,
  GetTableParams,
  GetTableResponse,
  UpdateTableParams,
  UpdateTableBody,
  UpdateTableResponse,
  DeleteTableParams,
  GetTablesAvailabilityQueryParams,
  GetTablesAvailabilityResponse,
  UpsertTableLayoutParams,
  UpsertTableLayoutBody,
  RemoveTableFromServiceParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/tables", async (_req, res): Promise<void> => {
  const tables = await db.select().from(tablesTable).orderBy(tablesTable.number);
  res.json(ListTablesResponse.parse(tables));
});

router.get("/tables/availability", async (req, res): Promise<void> => {
  const parsed = GetTablesAvailabilityQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { date, time } = parsed.data;

  // Determine service window from the requested time
  const [reqHour] = (time ?? "19:00").split(":").map(Number);
  const isPranzo = reqHour !== undefined && reqHour >= 12 && reqHour < 16;
  const currentService = isPranzo ? "pranzo" : "cena";
  const serviceStart = isPranzo ? "12:00" : "19:00";
  const serviceEnd   = isPranzo ? "15:59" : "23:59";

  // Only fetch tables that have a layout for the current service
  const tablesWithLayout = await db
    .select({
      id: tablesTable.id,
      number: tablesTable.number,
      capacity: tablesTable.capacity,
      shape: tablesTable.shape,
      room: tablesTable.room,
      notes: tablesTable.notes,
      x: tableServiceLayoutsTable.x,
      y: tableServiceLayoutsTable.y,
    })
    .from(tablesTable)
    .innerJoin(
      tableServiceLayoutsTable,
      and(
        eq(tableServiceLayoutsTable.tableId, tablesTable.id),
        eq(tableServiceLayoutsTable.service, currentService)
      )
    )
    .orderBy(tablesTable.number);

  const reservations = await db
    .select()
    .from(reservationsTable)
    .where(eq(reservationsTable.date, date));

  const serviceReservations = reservations.filter(
    (r) => r.time >= serviceStart && r.time <= serviceEnd
  );

  const availability = tablesWithLayout.map((table) => {
    const reservation = serviceReservations.find(
      (r) => r.tableId === table.id && r.status !== "cancelled"
    );
    return {
      tableId: table.id,
      tableNumber: table.number,
      capacity: table.capacity,
      room: table.room,
      shape: table.shape,
      x: table.x,
      y: table.y,
      available: !reservation,
      reservationId: reservation?.id ?? null,
      customerName: reservation?.customerName ?? null,
      guestsCount: reservation?.guestsCount ?? null,
      intolerances: reservation?.intolerances ?? null,
      dietType: reservation?.dietType ?? null,
      vegetarianCount: reservation?.vegetarianCount ?? null,
      veganCount: reservation?.veganCount ?? null,
      intoleranceCount: reservation?.intoleranceCount ?? null,
    };
  });

  res.json(GetTablesAvailabilityResponse.parse(availability));
});

// PUT /tables/:id/layout/:service — upsert layout position for a service
router.put("/tables/:id/layout/:service", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const rawService = Array.isArray(req.params.service) ? req.params.service[0] : req.params.service;
  const params = UpsertTableLayoutParams.safeParse({ id: rawId, service: rawService });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const parsed = UpsertTableLayoutBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [table] = await db.select().from(tablesTable).where(eq(tablesTable.id, params.data.id));
  if (!table) { res.status(404).json({ error: "Table not found" }); return; }

  await db
    .insert(tableServiceLayoutsTable)
    .values({ tableId: params.data.id, service: params.data.service, x: parsed.data.x, y: parsed.data.y })
    .onConflictDoUpdate({
      target: [tableServiceLayoutsTable.tableId, tableServiceLayoutsTable.service],
      set: { x: parsed.data.x, y: parsed.data.y },
    });

  res.json({ tableId: params.data.id, service: params.data.service, x: parsed.data.x, y: parsed.data.y });
});

// DELETE /tables/:id/layout/:service — remove table from a service layout
router.delete("/tables/:id/layout/:service", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const rawService = Array.isArray(req.params.service) ? req.params.service[0] : req.params.service;
  const params = RemoveTableFromServiceParams.safeParse({ id: rawId, service: rawService });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const [deleted] = await db
    .delete(tableServiceLayoutsTable)
    .where(
      and(
        eq(tableServiceLayoutsTable.tableId, params.data.id),
        eq(tableServiceLayoutsTable.service, params.data.service)
      )
    )
    .returning();

  if (!deleted) { res.status(404).json({ error: "Layout not found" }); return; }
  res.sendStatus(204);
});

router.post("/tables", async (req, res): Promise<void> => {
  const parsed = CreateTableBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { service, ...tableData } = parsed.data;
  const [table] = await db.insert(tablesTable).values(tableData).returning();

  // Create service layouts
  const servicesToCreate = service ? [service] : ["pranzo", "cena"];
  await db.insert(tableServiceLayoutsTable).values(
    servicesToCreate.map(s => ({ tableId: table.id, service: s, x: tableData.x, y: tableData.y }))
  );

  res.status(201).json(GetTableResponse.parse(table));
});

router.get("/tables/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = GetTableParams.safeParse({ id: raw });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [table] = await db.select().from(tablesTable).where(eq(tablesTable.id, params.data.id));
  if (!table) {
    res.status(404).json({ error: "Table not found" });
    return;
  }

  res.json(GetTableResponse.parse(table));
});

router.patch("/tables/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = UpdateTableParams.safeParse({ id: raw });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateTableBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [table] = await db
    .update(tablesTable)
    .set(parsed.data)
    .where(eq(tablesTable.id, params.data.id))
    .returning();

  if (!table) {
    res.status(404).json({ error: "Table not found" });
    return;
  }

  res.json(UpdateTableResponse.parse(table));
});

router.delete("/tables/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = DeleteTableParams.safeParse({ id: raw });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [table] = await db
    .delete(tablesTable)
    .where(eq(tablesTable.id, params.data.id))
    .returning();

  if (!table) {
    res.status(404).json({ error: "Table not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
