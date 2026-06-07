import { Router, type IRouter } from "express";
import healthRouter from "./health";
import tablesRouter from "./tables";
import reservationsRouter from "./reservations";
import dashboardRouter from "./dashboard";
import consumptionsRouter from "./consumptions";
import menuItemsRouter from "./menu-items";
import menuCategoriesRouter from "./menu-categories";

const router: IRouter = Router();

router.use(healthRouter);
router.use(tablesRouter);
router.use(reservationsRouter);
router.use(dashboardRouter);
router.use(consumptionsRouter);
router.use(menuItemsRouter);
router.use(menuCategoriesRouter);

export default router;
