import { Router } from "express";
import {
  getNotifications,
  markAsRead,
  markAllAsRead,
} from "../../controllers/notifications/notification.controller.ts";
import { authMiddleware } from "../../middlewares/authMiddleware.ts";

const router = Router();

// Wrap async middleware to handle errors properly
const asyncHandler = (fn: any) => (req: any, res: any, next: any) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

router.use(asyncHandler(authMiddleware));

router.get("/", asyncHandler(getNotifications));
router.put("/:id/read", asyncHandler(markAsRead));
router.put("/read-all", asyncHandler(markAllAsRead));

export default router;
