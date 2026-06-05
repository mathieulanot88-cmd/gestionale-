import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, tablesTable, reservationsTable } from "@workspace/db";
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
  // Pranzo: 12:00–15:59  |  Cena: 19:00–23:59
  const [reqHour] = (time ?? "19:00").split(":").map(Number);
  const isPranzo = reqHour !== undefined && reqHour >= 12 && reqHour < 16;
  const serviceStart = isPranzo ? "12:00" : "19:00";
  const serviceEnd   = isPranzo ? "15:59" : "23:59";

  const tables = await db.select().from(tablesTable).orderBy(tablesTable.number);
  const reservations = await db
    .select()
    .from(reservationsTable)
    .where(eq(reservationsTable.date, date));

  // Keep only reservations that fall within the selected service window
  const serviceReservations = reservations.filter(
    (r) => r.time >= serviceStart && r.time <= serviceEnd
  );

  const currentService = isPranzo ? "pranzo" : "cena";

  const availability = tables
    // Filter out tables not available for this service
    .filter((table) => table.services === "both" || table.services === currentService)
    .map((table) => {
    const reservation = serviceReservations.find(
      (r) => r.tableId === table.id && r.status !== "cancelled"
    );
    // Use service-specific position if available, fallback to default
    const x = (isPranzo ? table.pranzoX : table.cenaX) ?? table.x;
    const y = (isPranzo ? table.pranzoY : table.cenaY) ?? table.y;
    return {
      tableId: table.id,
      tableNumber: table.number,
      capacity: table.capacity,
      room: table.room,
      shape: table.shape,
      services: table.services,
      x,
      y,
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

router.post("/tables", async (req, res): Promise<void> => {
  const parsed = CreateTableBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [table] = await db.insert(tablesTable).values(parsed.data).returning();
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
