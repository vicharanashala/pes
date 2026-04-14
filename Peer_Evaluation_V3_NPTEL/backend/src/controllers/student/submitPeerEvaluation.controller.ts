import { Response, NextFunction } from "express";
import AuthenticatedRequest from "../../middlewares/authMiddleware.ts";
import { Evaluation } from "../../models/Evaluation.ts";
import { Exam } from "../../models/Exam.ts";
import { detectAnomalies } from "../../utils/anomalyDetection.ts";
import { Flag } from "../../models/Flag.ts";

export const submitPeerEvaluation = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    
    const { evaluationId, marks, feedback } = req.body;
    const studentId = req.user?._id.toString();

    console.log("BODY:", req.body);
    console.log("USER:", req.user);

    // 🔍 Find evaluation assigned to this student
    

    const evaluation = await Evaluation.findById(evaluationId);

    if (!evaluation) {
      res.status(404).json({ error: "Evaluation not found" });
      return;
    }
    
    // 🔥 Manual checks (safe + clear)
    if (evaluation.evaluator.toString() !== req.user?._id.toString()) {
      res.status(403).json({ error: "Not authorized for this evaluation" });
      return;
    }
    
    if (evaluation.status !== "pending") {
      res.status(400).json({ error: "Evaluation already completed" });
      return;
    }

    console.log("Evaluation found:", evaluation);

    if (!evaluation) {
      res.status(404).json({ error: "Evaluation not found" });
      return;
    }

    const exam = await Exam.findById(evaluation.exam);
    if (!exam) {
      res.status(404).json({ error: "Exam not found" });
      return;
    }

    if (!Array.isArray(marks) || marks.length !== exam.numQuestions) {
      res.status(400).json({
        error: "Marks array length must match numQuestions",
      });
      return;
    }

    if (exam.maxMarks && Array.isArray(exam.maxMarks)) {
      for (let i = 0; i < marks.length; i++) {
        if (
          typeof marks[i] !== "number" ||
          marks[i] < 0 ||
          marks[i] > exam.maxMarks[i]
        ) {
          res.status(400).json({
            error: `Mark for Q${i + 1} must be between 0 and ${exam.maxMarks[i]}`,
          });
          return;
        }
      }
    }

    evaluation.marks = marks;
    evaluation.feedback = feedback;
    evaluation.status = "completed";

    if (!evaluation.evaluatee) {
      evaluation.evaluatee = studentId;
    }

    await evaluation.save();

    const result = detectAnomalies(marks);
    let createdFlagId: string | null = null;

    if (result.isAnomaly) {
      const existingFlag = await Flag.findOne({
        evaluation: evaluation._id,
      });

      if (!existingFlag) {
        const createdFlag = await Flag.create({
          evaluation: evaluation._id,
          reason: "Anomalous marking pattern detected",
          flaggedBy: studentId,
        });
        createdFlagId = String(createdFlag._id);
      } else {
        createdFlagId = String(existingFlag._id);
      }

      evaluation.flagged = true;
      await evaluation.save();
      console.log("🚩 Evaluation flagged due to anomaly");
    }

    res.json({
      message: "Evaluation submitted",
      anomaly: result.isAnomaly,
      anomalyDetails: {
        thresholdRule: `outside mean ± ${result.thresholdMultiplier}*stdDev`,
        thresholdMultiplier: result.thresholdMultiplier,
        lowerBound: result.lowerBound,
        upperBound: result.upperBound,
        flagCreated: result.isAnomaly,
        flagId: createdFlagId,
      },
      stats: {
        mean: result.mean,
        stdDev: result.stdDev,
      },
    });
  } catch (err) {
    next(err);
  }
};