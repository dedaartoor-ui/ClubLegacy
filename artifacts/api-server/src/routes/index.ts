import { Router, type IRouter } from "express";
import healthRouter from "./health";
import clubsRouter from "./clubs";
import actionsRouter from "./actions";

const router: IRouter = Router();

router.use(healthRouter);
router.use(actionsRouter);
router.use(clubsRouter);

export default router;
