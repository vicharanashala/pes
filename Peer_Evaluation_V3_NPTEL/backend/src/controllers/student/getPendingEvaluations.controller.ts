import { Response, NextFunction } from "express";
import AuthenticatedRequest from "../../middlewares/authMiddleware.ts";
import { Evaluation } from "../../models/Evaluation.ts";

export const getPendingEvaluations = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?._id;

    console.log("[getPendingEvaluations] userId:", userId?.toString?.() ?? userId);

    const evaluations = await Evaluation.find({
      evaluator: userId,
      status: "pending",
    })
      .populate("exam")
      .populate({ path: "submission", strictPopulate: false })
      .lean();

    console.log(
      "[getPendingEvaluations] evaluations found before filtering:",
      evaluations.length
    );
    console.log("[getPendingEvaluations] evaluations returned:", evaluations.length);

    res.json({ evaluations });
  } catch (err) {
    next(err);
  }
};
