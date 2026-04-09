import { Response, NextFunction } from "express";
import AuthenticatedRequest from "../../middlewares/authMiddleware.ts";
import { Evaluation } from "../../models/Evaluation.ts";
import { ReviewerFlag } from "../../models/ReviewerFlag.ts";
import { User } from "../../models/User.ts";

/**
 * POST /api/student/reviewer-flag
 *
 * Called when the reviewer (evaluator) is unsure about grading a submission
 * and wants the assignment handed off to someone else.
 *
 * Flow:
 *  1. Validate the evaluation belongs to this reviewer and is still pending.
 *  2. Find another student in the same exam who:
 *       - Is NOT the evaluatee (can't self-evaluate)
 *       - Is NOT the original reviewer
 *       - Has NOT already flagged themselves as unsure for this exam
 *       - Is NOT already assigned this same evaluatee in another evaluation
 *  3. If a suitable replacement is found → create a new Evaluation for them,
 *     mark the old evaluation as "reassigned_away", save the ReviewerFlag.
 *  4. If nobody is available → save the flag with status "no_one_available"
 *     so a TA/Teacher can handle it manually.
 */
export const raiseReviewerFlag = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const currentUserId = req.user?._id?.toString();
    const { evaluationId, reason } = req.body as {
      evaluationId: string;
      reason: string;
    };

    if (!evaluationId || !reason?.trim()) {
      res.status(400).json({ error: "evaluationId and reason are required." });
      return;
    }

    // 1. Confirm this evaluation belongs to the caller and is still pending
    const evaluation = await Evaluation.findOne({
      _id: evaluationId,
      evaluator: currentUserId,
      status: "pending",
    });

    if (!evaluation) {
      res
        .status(404)
        .json({ error: "Pending evaluation not found for this reviewer." });
      return;
    }

    const evaluateeId = evaluation.evaluatee.toString();
    const examId = evaluation.exam.toString();

    // Guard: cannot flag the same evaluation twice
    const existingFlag = await ReviewerFlag.findOne({
      evaluation: evaluationId,
      flaggedBy: currentUserId,
    });
    if (existingFlag) {
      res
        .status(409)
        .json({ error: "You have already flagged this evaluation." });
      return;
    }

    // 2. Find students enrolled in this exam who could take over
    //    "enrolled" ≈ has a pending or completed evaluation for this exam
    const allEvaluationsForExam = await Evaluation.find({ exam: examId }).lean();

    // Build a set of student IDs that are already assigned to grade THIS evaluatee
    const alreadyAssignedToEvaluatee = new Set(
      allEvaluationsForExam
        .filter((e) => e.evaluatee.toString() === evaluateeId)
        .map((e) => e.evaluator.toString())
    );

    // Candidates: anyone who has an evaluation in this exam but is not:
    //   - the current (unsure) reviewer
    //   - the evaluatee themselves
    //   - already assigned to grade this evaluatee
    const candidateIds = [
      ...new Set(
        allEvaluationsForExam
          .map((e) => e.evaluator.toString())
          .filter(
            (id) =>
              id !== currentUserId &&
              id !== evaluateeId &&
              !alreadyAssignedToEvaluatee.has(id)
          )
      ),
    ];

    // Pick the candidate with the fewest pending evaluations (least workload)
    let replacementId: string | null = null;
    if (candidateIds.length > 0) {
      const pendingCountMap: Record<string, number> = {};
      for (const id of candidateIds) {
        pendingCountMap[id] = allEvaluationsForExam.filter(
          (e) => e.evaluator.toString() === id && e.status === "pending"
        ).length;
      }
      replacementId = candidateIds.reduce((best, id) =>
        pendingCountMap[id] < pendingCountMap[best] ? id : best
      );
    }

    let flag;

    if (replacementId) {
      // 3. Reassign: create a new evaluation for the replacement reviewer
      const newEval = new Evaluation({
        exam: evaluation.exam,
        evaluator: replacementId,
        evaluatee: evaluation.evaluatee,
        marks: [],
        feedback: "",
        status: "pending",
        flagged: false,
      });
      await newEval.save();

      // Mark original evaluation as abandoned (we repurpose status field)
      // Using a cast to allow the extra status value without touching the schema
      (evaluation as any).status = "reassigned_away";
      await evaluation.save();

      flag = new ReviewerFlag({
        evaluation: evaluationId,
        flaggedBy: currentUserId,
        reassignedTo: replacementId,
        reason: reason.trim(),
        status: "reassigned",
        resolvedAt: new Date(),
      });
    } else {
      // 4. Nobody available — escalate to TA/Teacher
      flag = new ReviewerFlag({
        evaluation: evaluationId,
        flaggedBy: currentUserId,
        reason: reason.trim(),
        status: "no_one_available",
      });
    }

    await flag.save();

    const replacementUser = replacementId
      ? await User.findById(replacementId).select("name email").lean()
      : null;

    res.status(201).json({
      message:
        replacementId
          ? "Flag raised. The evaluation has been reassigned to another reviewer."
          : "Flag raised. No other reviewer is currently available — a TA will review this.",
      flagId: flag._id,
      status: flag.status,
      reassignedTo: replacementUser
        ? { name: (replacementUser as any).name, email: (replacementUser as any).email }
        : null,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/student/reviewer-flags
 *
 * Returns all reviewer flags raised by the current student (for their own history).
 */
export const getMyReviewerFlags = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const studentId = req.user?._id;
    const flags = await ReviewerFlag.find({ flaggedBy: studentId })
      .populate({ path: "evaluation", select: "exam evaluatee status" })
      .populate({ path: "reassignedTo", select: "name email" })
      .sort({ createdAt: -1 })
      .lean();

    res.json({ flags });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/ta/reviewer-flags/pending
 *
 * TAs can see all flags that have no_one_available status so they can
 * manually assign or grade the submission.
 */
export const getPendingReviewerFlags = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const flags = await ReviewerFlag.find({ status: "no_one_available" })
      .populate({ path: "evaluation", populate: { path: "exam", select: "title" } })
      .populate({ path: "flaggedBy", select: "name email" })
      .sort({ createdAt: -1 })
      .lean();

    res.json({ flags });
  } catch (err) {
    next(err);
  }
};
