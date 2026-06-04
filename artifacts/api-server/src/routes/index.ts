import { Router, type IRouter } from "express";
import healthRouter from "./health";
import tablesRouter from "./tables";
import reservationsRouter from "./reservations";
import dashboardRouter from "./dashboard";
import emailImportRouter from "./email-import";

const router: IRouter = Router();

router.use(healthRouter);
router.use(tablesRouter);
router.use(reservationsRouter);
router.use(dashboardRouter);
router.use(emailImportRouter);

export default router;
