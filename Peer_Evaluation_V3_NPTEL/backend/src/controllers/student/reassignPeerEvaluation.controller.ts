import { Response, NextFunction } from "express";
import { Types } from "mongoose";
import AuthenticatedRequest from "../../middlewares/authMiddleware.ts";
import { Evaluation } from "../../models/Evaluation.ts";
import { Submission } from "../../models/Submission.ts";

export const reassignPeerEvaluation = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { evaluationId, reason } = req.body;
    const studentId = req.user?._id;

    if (!evaluationId || !Types.ObjectId.isValid(evaluationId)) {
      res.status(400).json({ error: "A valid evaluationId is required." });
      return;
    }

    const evaluation = await Evaluation.findOne({
      _id: evaluationId,
      evaluator: studentId,
      status: "pending",
    });

    if (!evaluation) {
      res.status(404).json({ error: "Pending evaluation not found" });
      return;
    }

    const submissions = await Submission.find({ exam: evaluation.exam }).select("student");
    const submittedStudentIds = submissions.map((submission: { student: Types.ObjectId }) =>
      submission.student.toString()
    );

    const existingEvaluations = await Evaluation.find({ exam: evaluation.exam })
      .select("evaluator evaluatee status")
      .lean();

    type ExistingEvaluation = {
      _id: Types.ObjectId;
      evaluator: Types.ObjectId;
      evaluatee: Types.ObjectId;
      status: "pending" | "completed";
    };

    const candidates = submittedStudentIds.filter((candidateId) => {
      if (candidateId === evaluation.evaluatee.toString()) return false;
      if (candidateId === evaluation.evaluator.toString()) return false;

      const alreadyAssignedSameSubmission = (existingEvaluations as ExistingEvaluation[]).some((existingEvaluation: ExistingEvaluation) =>
        existingEvaluation._id?.toString() !== evaluation._id.toString() &&
        existingEvaluation.evaluator.toString() === candidateId &&
        existingEvaluation.evaluatee.toString() === evaluation.evaluatee.toString()
      );

      return !alreadyAssignedSameSubmission;
    });

    if (!candidates.length) {
      res.status(400).json({
        error: "No other eligible student is available for reassignment right now.",
      });
      return;
    }

    const loadByStudent = candidates.map((candidateId: string) => {
      const candidateLoad = (existingEvaluations as ExistingEvaluation[]).filter(
        (existingEvaluation: ExistingEvaluation) => existingEvaluation.evaluator.toString() === candidateId
      ).length;

      return { candidateId, candidateLoad };
    });

    loadByStudent.sort((a: { candidateId: string; candidateLoad: number }, b: { candidateId: string; candidateLoad: number }) => a.candidateLoad - b.candidateLoad);
    const nextEvaluatorId = loadByStudent[0].candidateId;

    evaluation.evaluator = new Types.ObjectId(nextEvaluatorId);
    evaluation.reassignedBy = studentId;
    evaluation.reassignedAt = new Date();
    evaluation.reassignmentReason =
      typeof reason === "string" && reason.trim()
        ? reason.trim()
        : "Reviewer requested reassignment because they were unsure of the answer.";
    evaluation.reassignmentCount = (evaluation.reassignmentCount || 0) + 1;

    await evaluation.save();

    res.json({
      message: "Evaluation reassigned successfully.",
      reassignedTo: nextEvaluatorId,
      reassignmentCount: evaluation.reassignmentCount,
    });
  } catch (err) {
    next(err);
  }
};
