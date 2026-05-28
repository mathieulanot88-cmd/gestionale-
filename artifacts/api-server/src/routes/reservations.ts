import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, reservationsTable, tablesTable } from "@workspace/db";
import {
  ListReservationsQueryParams,
  ListReservationsResponse,
  CreateReservationBody,
  GetReservationParams,
  GetReservationResponse,
  UpdateReservationParams,
  UpdateReservationBody,
  UpdateReservationResponse,
  DeleteReservationParams,
  GetTodayReservationsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/reservations/today", async (req, res): Promise<void> => {
  const today = (typeof req.query.date === "string" && req.query.date) ? req.query.date : new Date().toISOString().split("T")[0];

  const rows = await db
    .select({
      id: reservationsTable.id,
      tableId: reservationsTable.tableId,
      tableNumber: tablesTable.number,
      room: tablesTable.room,
      capacity: tablesTable.capacity,
      customerName: reservationsTable.customerName,
      customerPhone: reservationsTable.customerPhone,
      customerEmail: reservationsTable.customerEmail,
      date: reservationsTable.date,
      time: reservationsTable.time,
      guestsCount: reservationsTable.guestsCount,
      status: reservationsTable.status,
      notes: reservationsTable.notes,
      intolerances: reservationsTable.intolerances,
      dietType: reservationsTable.dietType,
      vegetarianCount: reservationsTable.vegetarianCount,
      veganCount: reservationsTable.veganCount,
      intoleranceCount: reservationsTable.intoleranceCount,
      createdAt: reservationsTable.createdAt,
    })
    .from(reservationsTable)
    .innerJoin(tablesTable, eq(reservationsTable.tableId, tablesTable.id))
    .where(eq(reservationsTable.date, today))
    .orderBy(reservationsTable.time);

  res.json(GetTodayReservationsResponse.parse(rows.map(r => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
  }))));
});

router.get("/reservations", async (req, res): Promise<void> => {
  const parsed = ListReservationsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { date, status } = parsed.data;

  const conditions = [];
  if (date) conditions.push(eq(reservationsTable.date, date));
  if (status) conditions.push(eq(reservationsTable.status, status));

  const rows = await db
    .select()
    .from(reservationsTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(reservationsTable.date, reservationsTable.time);

  res.json(ListReservationsResponse.parse(rows.map(r => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
  }))));
});

router.post("/reservations", async (req, res): Promise<void> => {
  const parsed = CreateReservationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const data = {
    ...parsed.data,
    status: parsed.data.status ?? "confirmed",
  };

  const [reservation] = await db.insert(reservationsTable).values(data).returning();
  res.status(201).json(GetReservationResponse.parse({
    ...reservation,
    createdAt: reservation.createdAt.toISOString(),
  }));
});

router.get("/reservations/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = GetReservationParams.safeParse({ id: raw });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [reservation] = await db
    .select()
    .from(reservationsTable)
    .where(eq(reservationsTable.id, params.data.id));

  if (!reservation) {
    res.status(404).json({ error: "Reservation not found" });
    return;
  }

  res.json(GetReservationResponse.parse({
    ...reservation,
    createdAt: reservation.createdAt.toISOString(),
  }));
});

router.patch("/reservations/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = UpdateReservationParams.safeParse({ id: raw });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateReservationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [reservation] = await db
    .update(reservationsTable)
    .set(parsed.data)
    .where(eq(reservationsTable.id, params.data.id))
    .returning();

  if (!reservation) {
    res.status(404).json({ error: "Reservation not found" });
    return;
  }

  res.json(UpdateReservationResponse.parse({
    ...reservation,
    createdAt: reservation.createdAt.toISOString(),
  }));
});

router.delete("/reservations/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = DeleteReservationParams.safeParse({ id: raw });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [reservation] = await db
    .delete(reservationsTable)
    .where(eq(reservationsTable.id, params.data.id))
    .returning();

  if (!reservation) {
    res.status(404).json({ error: "Reservation not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
