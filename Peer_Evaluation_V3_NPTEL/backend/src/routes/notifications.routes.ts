import { Router } from "express";
import { authMiddleware } from "../middlewares/authMiddleware.ts";
import {
  dismissNotifications,
  getNotifications,
  markNotificationsRead,
} from "../controllers/shared/notification.controller.ts";

const router = Router();

router.get("/", authMiddleware, getNotifications as any);
router.put("/read", authMiddleware, markNotificationsRead as any);
router.put("/dismiss", authMiddleware, dismissNotifications as any);

export default router;
