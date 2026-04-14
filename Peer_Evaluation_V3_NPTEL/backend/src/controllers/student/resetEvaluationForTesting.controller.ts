import { Response, NextFunction } from "express";
import AuthenticatedRequest from "../../middlewares/authMiddleware.ts";
import { Evaluation } from "../../models/Evaluation.ts";
import { Flag } from "../../models/Flag.ts";

export const resetEvaluationForTesting = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (process.env.NODE_ENV === "production") {
      res.status(403).json({ error: "This endpoint is disabled in production" });
      return;
    }

    const { evaluationId } = req.body;
    if (!evaluationId) {
      res.status(400).json({ error: "evaluationId is required" });
      return;
    }

    const evaluation = await Evaluation.findById(evaluationId);
    if (!evaluation) {
      res.status(404).json({ error: "Evaluation not found" });
      return;
    }

    const userId = req.user?._id?.toString();
    const role = req.user?.role;
    const isOwner = evaluation.evaluator.toString() === userId;
    const isAdmin = role === "admin";

    if (!isOwner && !isAdmin) {
      res.status(403).json({ error: "Not authorized to reset this evaluation" });
      return;
    }

    evaluation.status = "pending";
    evaluation.marks = [];
    evaluation.feedback = "";
    evaluation.flagged = false;
    await evaluation.save();

    await Flag.deleteMany({ evaluation: evaluation._id });

    res.status(200).json({
      message: "Evaluation reset to pending for testing",
      evaluationId: evaluation._id,
    });
  } catch (err) {
    next(err);
  }
};
