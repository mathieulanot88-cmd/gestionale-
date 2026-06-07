import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, menuCategoriesTable, menuItemsTable } from "@workspace/db";
import {
  ListMenuCategoriesResponse,
  CreateMenuCategoryBody,
  UpdateMenuCategoryParams,
  UpdateMenuCategoryBody,
  UpdateMenuCategoryResponse,
  DeleteMenuCategoryParams,
} from "@workspace/api-zod";

const PROTECTED_CATEGORY = "Altro";

const DEFAULT_CATEGORIES = [
  "Acqua & Bibite",
  "Vini",
  "Birre",
  "Caffè & Digestivi",
  "Antipasti",
  "Primi",
  "Secondi",
  "Dolci",
  "Cibo",
  "Altro",
];

export async function seedDefaultCategories(): Promise<void> {
  for (const name of DEFAULT_CATEGORIES) {
    await db
      .insert(menuCategoriesTable)
      .values({ name })
      .onConflictDoNothing();
  }
}

const router: IRouter = Router();

function serializeCategory(cat: Record<string, unknown>) {
  return {
    ...cat,
    createdAt: cat.createdAt instanceof Date ? cat.createdAt.toISOString() : cat.createdAt,
  };
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code: string }).code === "23505"
  );
}

router.get("/menu-categories", async (req, res): Promise<void> => {
  const rows = await db.select().from(menuCategoriesTable).orderBy(menuCategoriesTable.name);
  res.json(ListMenuCategoriesResponse.parse(rows.map(serializeCategory)));
});

router.post("/menu-categories", async (req, res): Promise<void> => {
  const parsed = CreateMenuCategoryBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  try {
    const [cat] = await db.insert(menuCategoriesTable).values(parsed.data).returning();
    res.status(201).json(UpdateMenuCategoryResponse.parse(serializeCategory(cat)));
  } catch (err) {
    if (isUniqueViolation(err)) {
      res.status(409).json({ error: "Categoria già esistente" });
    } else {
      throw err;
    }
  }
});

router.patch("/menu-categories/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = UpdateMenuCategoryParams.safeParse({ id: raw });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const parsed = UpdateMenuCategoryBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [existing] = await db.select().from(menuCategoriesTable).where(eq(menuCategoriesTable.id, params.data.id));
  if (!existing) { res.status(404).json({ error: "Categoria non trovata" }); return; }

  if (existing.name === PROTECTED_CATEGORY) {
    res.status(400).json({ error: `La categoria "${PROTECTED_CATEGORY}" non può essere rinominata` });
    return;
  }

  try {
    const [cat] = await db
      .update(menuCategoriesTable)
      .set({ name: parsed.data.name })
      .where(eq(menuCategoriesTable.id, params.data.id))
      .returning();

    await db
      .update(menuItemsTable)
      .set({ category: parsed.data.name })
      .where(eq(menuItemsTable.category, existing.name));

    res.json(UpdateMenuCategoryResponse.parse(serializeCategory(cat)));
  } catch (err) {
    if (isUniqueViolation(err)) {
      res.status(409).json({ error: "Esiste già una categoria con questo nome" });
    } else {
      throw err;
    }
  }
});

router.delete("/menu-categories/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = DeleteMenuCategoryParams.safeParse({ id: raw });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const [cat] = await db.select().from(menuCategoriesTable).where(eq(menuCategoriesTable.id, params.data.id));
  if (!cat) { res.status(404).json({ error: "Categoria non trovata" }); return; }

  if (cat.name === PROTECTED_CATEGORY) {
    res.status(400).json({ error: `La categoria "${PROTECTED_CATEGORY}" non può essere eliminata` });
    return;
  }

  await db
    .update(menuItemsTable)
    .set({ category: PROTECTED_CATEGORY })
    .where(eq(menuItemsTable.category, cat.name));

  await db.delete(menuCategoriesTable).where(eq(menuCategoriesTable.id, params.data.id));

  res.sendStatus(204);
});

export default router;
