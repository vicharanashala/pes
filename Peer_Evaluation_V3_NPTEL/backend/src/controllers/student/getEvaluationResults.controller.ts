import { Request, Response, NextFunction } from "express";
import { Evaluation } from "../../models/Evaluation.ts";
import { IUser } from "../../models/User.ts";
import { RecheckRequest } from "../../models/RecheckRequest.ts";

const DEFAULT_RECHECK_MAX_CHANCES = 2;

const getMaxRecheckChances = (): number => {
  const parsed = Number(process.env.RECHECK_MAX_CHANCES);
  if (Number.isInteger(parsed) && parsed > 0) {
    return parsed;
  }
  return DEFAULT_RECHECK_MAX_CHANCES;
};

// Extend Express Request interface to include 'user'
declare global {
  namespace Express {
    interface User {
      _id: string;
      role: string;
    }
    interface Request {
      user?: User;
    }
  }
}

export const getEvaluationResults = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const studentId = req.user?._id?.toString();
    if (!studentId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const evaluations = await Evaluation.find({
      evaluatee: studentId,
      status: "completed",
    })
      .populate({
        path: "exam",
        select: "title startTime course batch",
        populate: [
          { path: "course", select: "name" },
          { path: "batch", select: "name" },
        ],
      })
      .populate({
        path: "evaluator",
        model: "User",
        select: "name",
      });

    if (!evaluations || evaluations.length === 0) {
      res.status(200).json({ message: "No evaluations found" });
      return;
    }

    const maxRecheckAttempts = getMaxRecheckChances();

    const examIds = Array.from(
      new Set(
        evaluations
          .map((ev) => ev.exam?._id?.toString())
          .filter((examId): examId is string => Boolean(examId))
      )
    );

    const recheckRequests = await RecheckRequest.find({
      student: studentId,
      exam: { $in: examIds },
    })
      .select("exam evaluator status attemptNumber")
      .sort({ attemptNumber: 1, createdAt: 1 })
      .lean();

    const recheckMap = new Map<
      string,
      Array<{ status: "open" | "escalated" | "closed"; attemptNumber: number }>
    >();

    for (const request of recheckRequests) {
      const key = `${request.exam.toString()}::${request.evaluator.toString()}`;
      const existing = recheckMap.get(key) || [];
      existing.push({
        status: request.status,
        attemptNumber: request.attemptNumber,
      });
      recheckMap.set(key, existing);
    }

    const resultsMap: Record<string, any> = {};

    evaluations.forEach((ev) => {
      const examKey = ev.exam?._id?.toString() || "unknown";

      if (!resultsMap[examKey]) {
        resultsMap[examKey] = {
          exam: ev.exam,
          marksList: [],
          feedbackList: [],
          evaluators: [],
          recheckMeta: [],
        };
      }

      const evaluatorRaw = ev.evaluator as any;
      const evaluatorId =
        evaluatorRaw && typeof evaluatorRaw === "object" && "_id" in evaluatorRaw
          ? String(evaluatorRaw._id)
          : String(evaluatorRaw || "unknown");

      const recheckKey = `${examKey}::${evaluatorId}`;
      const requestsForEvaluation = recheckMap.get(recheckKey) || [];
      const attemptsUsed = requestsForEvaluation.length;
      const hasActiveRequest = requestsForEvaluation.some(
        (request) => request.status === "open" || request.status === "escalated"
      );
      const latestRequest =
        requestsForEvaluation.length > 0
          ? requestsForEvaluation[requestsForEvaluation.length - 1]
          : null;

      const evaluator =
        evaluatorRaw && typeof evaluatorRaw === "object" && "name" in evaluatorRaw
          ? {
              _id: String(evaluatorRaw._id),
              name: (evaluatorRaw as IUser).name,
            }
          : {
              _id: String(evaluatorRaw || "unknown"),
              name: "Unknown",
            };

      resultsMap[examKey].marksList.push(ev.marks);
      resultsMap[examKey].feedbackList.push(ev.feedback);
      resultsMap[examKey].evaluators.push(evaluator);
      resultsMap[examKey].recheckMeta.push({
        attemptsUsed,
        attemptsLeft: Math.max(0, maxRecheckAttempts - attemptsUsed),
        maxAttempts: maxRecheckAttempts,
        hasActiveRequest,
        canRaiseRecheck: !hasActiveRequest && attemptsUsed < maxRecheckAttempts,
        nextAttemptNumber: attemptsUsed + 1,
        latestStatus: latestRequest?.status || null,
      });
    });

    const results = Object.values(resultsMap).map((group: any) => {
      // Compute total per evaluator
      const totalPerEvaluator = group.marksList.map(
        (marks: number[]) => marks.reduce((sum, mark) => sum + mark, 0)
      );

      const avg =
        totalPerEvaluator.length > 0
          ? (
              totalPerEvaluator.reduce((sum: number, total: number) => sum + total, 0) /
              totalPerEvaluator.length
            ).toFixed(2)
          : null;

      return {
        exam: {
          _id: group.exam._id,
          title: group.exam.title,
          startTime: group.exam.startTime,
          courseName: group.exam.course?.name || "Unknown Course",
          batchId: group.exam.batch?._id || null,
          batchName: group.exam.batch?.name || "Unknown Batch",
        },
        averageMarks: avg,
        marks: group.marksList,
        feedback: group.feedbackList,
        evaluators: group.evaluators,
        recheckMeta: group.recheckMeta,
      };
    });

    res.json({ results });
  } catch (err) {
    console.error(err);
    next(err);
  }
};
