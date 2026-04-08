import { Response } from "express";
import { Evaluation } from "../../models/Evaluation.ts";
import AuthenticatedRequest from "../../middlewares/authMiddleware.ts";

export const getExtraEvaluations = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const { examId } = req.query;
    if (!examId) {
      res.status(400).json({ message: "examId is required" });
      return;
    }
    const count = await Evaluation.countDocuments({
      exam: examId,
      isExtra: true,
      $or: [{ evaluator: { $exists: false } }, { evaluator: null }],
    });
    res.status(200).json({ availableExtraPapers: count });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const claimExtraEvaluation = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const studentId = req.user?._id;
    const { examId } = req.body;

    if (!studentId || req.user.role !== "student") {
      res
        .status(403)
        .json({ message: "Only students can claim extra evaluations." });
      return;
    }

    const extraEval = await Evaluation.findOneAndUpdate(
      {
        exam: examId,
        isExtra: true,
        $or: [{ evaluator: { $exists: false } }, { evaluator: null }],
      },
      { $set: { evaluator: studentId } },
      { new: true },
    );

    if (!extraEval) {
      res
        .status(404)
        .json({ message: "No extra papers available to claim right now." });
      return;
    }

    res
      .status(200)
      .json({
        message: "Successfully claimed an extra paper.",
        evaluation: extraEval,
      });
  } catch (err) {
    console.error("Error claiming extra evaluation:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};
