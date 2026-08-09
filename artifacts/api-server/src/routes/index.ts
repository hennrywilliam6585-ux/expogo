import { Router, type IRouter } from "express";
import healthRouter from "./health";
import linksRouter from "./links";
import trackingRouter from "./tracking";
import locationRouter from "./location";

const router: IRouter = Router();

router.use(healthRouter);
router.use(linksRouter);
router.use(trackingRouter);
router.use(locationRouter);

export default router;
