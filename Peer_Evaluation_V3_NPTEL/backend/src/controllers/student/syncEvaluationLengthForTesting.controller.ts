import { Response, NextFunction } from "express";
import AuthenticatedRequest from "../../middlewares/authMiddleware.ts";
import { Evaluation } from "../../models/Evaluation.ts";
import { Exam } from "../../models/Exam.ts";

export const syncEvaluationLengthForTesting = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (process.env.NODE_ENV === "production") {
      res.status(403).json({ error: "This endpoint is disabled in production" });
      return;
    }

    const { evaluationId, length } = req.body;
    const parsedLength = Number(length);

    if (!evaluationId) {
      res.status(400).json({ error: "evaluationId is required" });
      return;
    }

    if (!Number.isInteger(parsedLength) || parsedLength < 1) {
      res.status(400).json({ error: "length must be a positive integer" });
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
      res.status(403).json({ error: "Not authorized to sync this evaluation" });
      return;
    }

    const exam = await Exam.findById(evaluation.exam);
    if (!exam) {
      res.status(404).json({ error: "Exam not found" });
      return;
    }

    await Exam.updateOne(
      { _id: exam._id },
      {
        $set: {
          numQuestions: parsedLength,
          maxMarks: Array.from({ length: parsedLength }, () => 10),
        },
      }
    );

    const updatedExam = await Exam.findById(exam._id).select("numQuestions maxMarks");

    res.status(200).json({
      message: "Evaluation length synced for testing",
      evaluationId: evaluation._id,
      examId: exam._id,
      numQuestions: updatedExam?.numQuestions ?? parsedLength,
      maxMarks: updatedExam?.maxMarks ?? Array.from({ length: parsedLength }, () => 10),
    });
  } catch (err) {
    next(err);
  }
};