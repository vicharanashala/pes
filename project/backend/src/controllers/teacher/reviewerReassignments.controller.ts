import { Response } from "express";
import AuthenticatedRequest from "../../middlewares/authMiddleware.ts";
import { ReviewerFlag } from "../../models/ReviewerFlag.ts";

export const getReviewerReassignmentsByExam = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { examId } = req.params;

    const flags = await ReviewerFlag.find({
      status: "reassigned",
    })
      .populate({
        path: "evaluation",
        match: { exam: examId },
        select: "evaluatee",
        populate: { path: "evaluatee", select: "name email" },
      })
      .populate({ path: "flaggedBy", select: "name email" })
      .populate({ path: "reassignedTo", select: "name email" })
      .sort({ createdAt: -1 })
      .lean();

    const filtered = flags
      .filter((f: any) => f.evaluation)
      .map((f: any) => ({
        _id: String(f._id),
        reason: f.reason,
        status: f.status,
        createdAt: f.createdAt,
        flaggedBy: f.flaggedBy
          ? { name: f.flaggedBy.name, email: f.flaggedBy.email }
          : null,
        reassignedTo: f.reassignedTo
          ? { name: f.reassignedTo.name, email: f.reassignedTo.email }
          : null,
        evaluatee: f.evaluation?.evaluatee
          ? { name: f.evaluation.evaluatee.name, email: f.evaluation.evaluatee.email }
          : null,
      }));

    res.json({ flags: filtered });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch reassigned reviewer flags." });
  }
};
