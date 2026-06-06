import { Router, type IRouter } from "express";
import { eq, and, gte, lte, sql } from "drizzle-orm";
import { db, consumptionItemsTable } from "@workspace/db";
import {
  GetConsumptionsParams,
  GetConsumptionsQueryParams,
  GetConsumptionsResponse,
  GetConsumptionStatsQueryParams,
  GetConsumptionStatsResponse,
  AddConsumptionItemParams,
  AddConsumptionItemBody,
  UpdateConsumptionItemResponse,
  UpdateConsumptionItemParams,
  UpdateConsumptionItemBody,
  DeleteConsumptionItemParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

function serializeItem(item: Record<string, unknown>) {
  return {
    ...item,
    createdAt: item.createdAt instanceof Date ? item.createdAt.toISOString() : item.createdAt,
  };
}

router.get("/consumptions/stats", async (req, res): Promise<void> => {
  const query = GetConsumptionStatsQueryParams.safeParse(req.query);
  if (!query.success) { res.status(400).json({ error: query.error.message }); return; }

  const { dateFrom, dateTo, service } = query.data;

  const conditions = [];
  if (dateFrom) conditions.push(gte(consumptionItemsTable.date, dateFrom));
  if (dateTo) conditions.push(lte(consumptionItemsTable.date, dateTo));
  if (service) conditions.push(eq(consumptionItemsTable.service, service));

  const rows = await db
    .select({
      name: consumptionItemsTable.name,
      totalQuantity: sql<number>`sum(${consumptionItemsTable.quantity})::int`,
      totalRevenue: sql<number>`coalesce(sum(case when ${consumptionItemsTable.unitPrice} is not null then ${consumptionItemsTable.quantity} * ${consumptionItemsTable.unitPrice} else 0 end), 0)`,
      hasPrice: sql<boolean>`bool_or(${consumptionItemsTable.unitPrice} is not null)`,
    })
    .from(consumptionItemsTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .groupBy(consumptionItemsTable.name)
    .orderBy(sql`sum(${consumptionItemsTable.quantity}) desc`);

  res.json(GetConsumptionStatsResponse.parse(rows));
});

router.get("/tables/:tableId/consumptions", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.tableId) ? req.params.tableId[0] : req.params.tableId;
  const params = GetConsumptionsParams.safeParse({ tableId: raw });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const query = GetConsumptionsQueryParams.safeParse(req.query);
  if (!query.success) { res.status(400).json({ error: query.error.message }); return; }

  const items = await db
    .select()
    .from(consumptionItemsTable)
    .where(
      and(
        eq(consumptionItemsTable.tableId, params.data.tableId),
        eq(consumptionItemsTable.date, query.data.date),
        eq(consumptionItemsTable.service, query.data.service),
      )
    )
    .orderBy(consumptionItemsTable.createdAt);

  res.json(GetConsumptionsResponse.parse(items.map(serializeItem)));
});

router.post("/tables/:tableId/consumptions", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.tableId) ? req.params.tableId[0] : req.params.tableId;
  const params = AddConsumptionItemParams.safeParse({ tableId: raw });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const parsed = AddConsumptionItemBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [item] = await db
    .insert(consumptionItemsTable)
    .values({ ...parsed.data, tableId: params.data.tableId })
    .returning();

  res.status(201).json(UpdateConsumptionItemResponse.parse(serializeItem(item)));
});

router.patch("/consumptions/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = UpdateConsumptionItemParams.safeParse({ id: raw });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const parsed = UpdateConsumptionItemBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [item] = await db
    .update(consumptionItemsTable)
    .set(parsed.data)
    .where(eq(consumptionItemsTable.id, params.data.id))
    .returning();

  if (!item) { res.status(404).json({ error: "Item not found" }); return; }
  res.json(UpdateConsumptionItemResponse.parse(serializeItem(item)));
});

router.delete("/consumptions/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = DeleteConsumptionItemParams.safeParse({ id: raw });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const [item] = await db
    .delete(consumptionItemsTable)
    .where(eq(consumptionItemsTable.id, params.data.id))
    .returning();

  if (!item) { res.status(404).json({ error: "Item not found" }); return; }
  res.sendStatus(204);
});

export default router;
