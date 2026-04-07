import { Router } from "express";
import { authMiddleware } from "../middlewares/authMiddleware.ts";
import { getNotifications, markNotificationsRead } from "../controllers/shared/notification.controller.ts";

const router = Router();

router.get("/", authMiddleware, getNotifications as any);
router.put("/read", authMiddleware, markNotificationsRead as any);

export default router;
