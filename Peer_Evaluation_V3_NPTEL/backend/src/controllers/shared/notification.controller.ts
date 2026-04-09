import { Response, NextFunction } from "express";
import AuthenticatedRequest from "../../middlewares/authMiddleware.ts";
import { Notification } from "../../models/Notification.ts";
import { Evaluation } from "../../models/Evaluation.ts";

export const getNotifications = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const notifications = await Notification.find({
      recipient: userId,
      status: { $ne: "dismissed" },
    }).sort({ createdAt: -1 });

    const taskNotificationIds = notifications
      .filter(
        (notification) =>
          notification.relatedResource?.type === "evaluation" &&
          notification.message.startsWith("Urgent: An evaluation task has been reassigned")
      )
      .map((notification) => notification.relatedResource?.id)
      .filter(Boolean);

    const evaluations = taskNotificationIds.length
      ? await Evaluation.find({ _id: { $in: taskNotificationIds } }).select("_id evaluator status")
      : [];

    const evaluationMap = new Map(
      evaluations.map((evaluation) => [String(evaluation._id), evaluation])
    );

    const visibleNotifications = notifications.filter((notification) => {
      const relatedEvaluationId = notification.relatedResource?.id;

      if (
        notification.relatedResource?.type === "evaluation" &&
        notification.message.startsWith("Urgent: An evaluation task has been reassigned") &&
        relatedEvaluationId
      ) {
        const evaluation = evaluationMap.get(String(relatedEvaluationId));
        if (!evaluation) return false;

        const isStillAssignedToUser = String(evaluation.evaluator) === String(userId);
        return evaluation.status === "pending" && isStillAssignedToUser;
      }

      return true;
    });

    res.json({
      notifications: visibleNotifications.map((notification) => ({
        _id: notification._id,
        recipient: notification.recipient,
        message: notification.message,
        relatedResource: notification.relatedResource,
        status: notification.status ?? (notification.read ? "read" : "unread"),
        read: notification.read || notification.status === "read",
        readAt: notification.readAt ?? null,
        dismissedAt: notification.dismissedAt ?? null,
        createdAt: notification.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
};

export const markNotificationsRead = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const ids = Array.isArray(req.body?.ids)
      ? req.body.ids
      : req.body?.id
        ? [req.body.id]
        : [];

    if (!ids.length) {
      res.status(400).json({ error: "Notification id is required" });
      return;
    }

    await Notification.updateMany(
      { _id: { $in: ids }, recipient: userId },
      {
        $set: {
          read: true,
          status: "read",
          readAt: new Date(),
        },
      }
    );

    res.json({ message: "Notifications marked as read" });
  } catch (err) {
    next(err);
  }
};

export const dismissNotifications = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const ids = Array.isArray(req.body?.ids)
      ? req.body.ids
      : req.body?.id
        ? [req.body.id]
        : [];

    if (!ids.length) {
      res.status(400).json({ error: "Notification id is required" });
      return;
    }

    await Notification.updateMany(
      {
        _id: { $in: ids },
        recipient: userId,
        $or: [{ status: { $in: ["read", "dismissed"] } }, { read: true }],
      },
      {
        $set: {
          status: "dismissed",
          dismissedAt: new Date(),
        },
      }
    );

    res.json({ message: "Notifications dismissed" });
  } catch (err) {
    next(err);
  }
};
