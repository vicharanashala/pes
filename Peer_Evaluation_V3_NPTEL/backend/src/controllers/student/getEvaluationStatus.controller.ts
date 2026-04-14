import { Response, NextFunction } from "express";
import AuthenticatedRequest from "../../middlewares/authMiddleware.ts";
import { Evaluation } from "../../models/Evaluation.ts";
import { Flag } from "../../models/Flag.ts";

export const getEvaluationStatus = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const toIdString = (value: unknown): string | undefined => {
      if (!value) return undefined;
      if (typeof value === "string") return value;
      if (typeof value === "object" && value !== null && "_id" in value) {
        const obj = value as { _id?: unknown };
        if (obj._id) return String(obj._id);
      }
      return String(value);
    };

    const { evaluationId } = req.params;
    if (!evaluationId) {
      res.status(400).json({ error: "evaluationId is required" });
      return;
    }

    const evaluation = await Evaluation.findById(evaluationId)
      .populate("exam", "title numQuestions maxMarks")
      .populate("evaluator", "name email role")
      .populate("evaluatee", "name email role");

    if (!evaluation) {
      res.status(404).json({ error: "Evaluation not found" });
      return;
    }

    const requesterId = req.user?._id?.toString();
    const requesterRole = req.user?.role;
    const evaluatorId = toIdString(evaluation.evaluator);
    const evaluateeId = toIdString(evaluation.evaluatee);
    const canView =
      requesterRole === "admin" ||
      evaluatorId === requesterId ||
      evaluateeId === requesterId;

    if (!canView) {
      res.status(403).json({ error: "Not authorized to view this evaluation" });
      return;
    }

    const flags = await Flag.find({ evaluation: evaluation._id })
      .populate("flaggedBy", "name email role")
      .sort({ createdAt: -1 });

    res.status(200).json({
      evaluation: {
        _id: evaluation._id,
        status: evaluation.status,
        flagged: evaluation.flagged,
        marks: evaluation.marks,
        feedback: evaluation.feedback,
        exam: evaluation.exam,
        evaluator: evaluation.evaluator,
        evaluatee: evaluation.evaluatee,
      },
      flags: flags.map((flag) => ({
        _id: flag._id,
        resolutionStatus: flag.resolutionStatus,
        reason: flag.reason,
        flaggedBy: flag.flaggedBy,
        createdAt: flag.createdAt,
      })),
      summary: {
        totalFlags: flags.length,
        hasOpenFlag: flags.some((f) => f.resolutionStatus === "pending"),
      },
    });
  } catch (err) {
    next(err);
  }
};
