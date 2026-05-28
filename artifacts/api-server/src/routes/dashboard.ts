import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, reservationsTable, tablesTable } from "@workspace/db";
import { GetDashboardSummaryResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/dashboard/summary", async (req, res): Promise<void> => {
  const today = (typeof req.query.date === "string" && req.query.date) ? req.query.date : new Date().toISOString().split("T")[0];

  // Determine service window: pranzo 12:00–15:59, cena 19:00–23:59
  const timeParam = typeof req.query.time === "string" ? req.query.time : null;
  let serviceStart: string | null = null;
  let serviceEnd: string | null = null;
  if (timeParam) {
    const [h] = timeParam.split(":").map(Number);
    if (h !== undefined && h >= 12 && h < 16) {
      serviceStart = "12:00"; serviceEnd = "15:59";
    } else {
      serviceStart = "19:00"; serviceEnd = "23:59";
    }
  }

  const [totalTablesCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(tablesTable);

  const allDayReservations = await db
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
      createdAt: reservationsTable.createdAt,
    })
    .from(reservationsTable)
    .innerJoin(tablesTable, eq(reservationsTable.tableId, tablesTable.id))
    .where(eq(reservationsTable.date, today))
    .orderBy(reservationsTable.time);

  // Filter to selected service window (or all if no time param)
  const todayReservations = serviceStart && serviceEnd
    ? allDayReservations.filter(r => r.time >= serviceStart! && r.time <= serviceEnd!)
    : allDayReservations;

  const activeToday = todayReservations.filter(r => r.status !== "cancelled");
  const reservedTableIds = new Set(activeToday.map(r => r.tableId));

  const coversTodayCount = activeToday.reduce((sum, r) => sum + r.guestsCount, 0);
  const availableTablesCount = (totalTablesCount?.count ?? 0) - reservedTableIds.size;

  const statusBreakdown = todayReservations.reduce(
    (acc, r) => {
      if (r.status === "confirmed") acc.confirmed++;
      else if (r.status === "pending") acc.pending++;
      else if (r.status === "cancelled") acc.cancelled++;
      return acc;
    },
    { confirmed: 0, pending: 0, cancelled: 0 }
  );

  // For "upcoming" show all service reservations ordered by time
  const upcomingReservations = activeToday.slice(0, 5);

  const summary = {
    totalTablesCount: totalTablesCount?.count ?? 0,
    availableTablesCount,
    reservationsTodayCount: activeToday.length,
    coversTodayCount,
    upcomingReservations: upcomingReservations.map(r => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    })),
    statusBreakdown,
  };

  res.json(GetDashboardSummaryResponse.parse(summary));
});

export default router;
