import { Router, type IRouter } from "express";
import { syncEmailReservations, listEmailImports } from "../lib/email-sync";

const router: IRouter = Router();

router.post("/email-import/sync", async (req, res): Promise<void> => {
  try {
    const result = await syncEmailReservations();
    res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    req.log.error({ err }, "Errore sync email");
    res.status(500).json({ error: msg });
  }
});

router.get("/email-import/history", async (req, res): Promise<void> => {
  try {
    const limit = req.query["limit"] ? Number(req.query["limit"]) : 50;
    const history = await listEmailImports(limit);
    res.json(history);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    req.log.error({ err }, "Errore lettura history email");
    res.status(500).json({ error: msg });
  }
});

export default router;
