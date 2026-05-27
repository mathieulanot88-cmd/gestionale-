import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, reservationsTable, tablesTable } from "@workspace/db";
import { GetDashboardSummaryResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/dashboard/summary", async (req, res): Promise<void> => {
  const today = (typeof req.query.date === "string" && req.query.date) ? req.query.date : new Date().toISOString().split("T")[0];

  const [totalTablesCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(tablesTable);

  const todayReservations = await db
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

  const now = new Date();
  const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  const upcomingReservations = todayReservations
    .filter(r => r.status !== "cancelled" && r.time >= currentTime)
    .slice(0, 5);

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
