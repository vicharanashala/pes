import { Response } from "express";
import { Exam } from "../../models/Exam.ts";
import { Evaluation } from "../../models/Evaluation.ts";
import { User } from "../../models/User.ts";
import AuthenticatedRequest from "../../middlewares/authMiddleware.ts";

export const calculateVScores = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { examId } = req.params;

    if (req.user?.role !== "teacher" && req.user?.role !== "admin") {
      res.status(403).json({ message: "Forbidden" });
      return;
    }

    const exam = await Exam.findById(examId);
    if (!exam) {
      res.status(404).json({ message: "Exam not found" });
      return;
    }

    if (exam.vScoresCalculated) {
      res.status(400).json({ message: "V-Scores for this exam have already been calculated" });
      return;
    }

    const maxMark = exam.maxMarks.reduce((a, b) => a + b, 0);
    if (maxMark === 0) {
      res.status(400).json({ message: "Exam max marks are zero" });
      return;
    }

    const evaluations = await Evaluation.find({ exam: examId, status: "completed" });
    if (evaluations.length === 0) {
      res.status(400).json({ message: "No completed evaluations found for this exam" });
      return;
    }

    const groupedEvals = new Map<string, typeof evaluations>();
    for (const ev of evaluations) {
      const evaluateeId = ev.evaluatee.toString();
      if (!groupedEvals.has(evaluateeId)) {
        groupedEvals.set(evaluateeId, []);
      }
      groupedEvals.get(evaluateeId)!.push(ev);
    }

    const evaluatorUpdates = new Map<string, { points: number; count: number }>();

    for (const [evaluateeId, evals] of groupedEvals.entries()) {
      const n = evals.length;
      let totalSum = 0;
      
      const evalTotals = evals.map((ev) => {
        const total = ev.marks.reduce((a, b) => a + b, 0);
        totalSum += total;
        return { ev, total };
      });

      const meanMarks = totalSum / n;

      for (const { ev, total } of evalTotals) {
        let accuracy = 100 - ((Math.abs(total - meanMarks) / maxMark) * 100);
        accuracy = Math.max(0, Math.min(100, accuracy));

        const evaluatorId = ev.evaluator.toString();
        if (!evaluatorUpdates.has(evaluatorId)) {
          evaluatorUpdates.set(evaluatorId, { points: 0, count: 0 });
        }
        const current = evaluatorUpdates.get(evaluatorId)!;
        current.points += accuracy;
        current.count += 1;
      }
    }

    const userPromises = [];
    for (const [evaluatorId, update] of evaluatorUpdates.entries()) {
      userPromises.push(
        (async () => {
          const user = await User.findById(evaluatorId);
          if (user) {
            user.totalAccuracyPoints = (user.totalAccuracyPoints || 0) + update.points;
            user.evaluationsGraded = (user.evaluationsGraded || 0) + update.count;
            user.vScore = parseFloat((user.totalAccuracyPoints / user.evaluationsGraded).toFixed(2));
            await user.save();
          }
        })()
      );
    }

    await Promise.all(userPromises);

    exam.vScoresCalculated = true;
    await exam.save();

    res.status(200).json({ 
      message: "V-Scores successfully calculated",
      updatedEvaluatorsCount: evaluatorUpdates.size 
    });
  } catch (error) {
    console.error("Error calculating V-Scores:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
