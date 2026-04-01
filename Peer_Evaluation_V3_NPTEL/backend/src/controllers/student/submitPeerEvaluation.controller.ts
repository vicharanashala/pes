import { Course } from "../../models/Course.ts";
import { Response, NextFunction } from "express";
import { Error as MongooseError } from "mongoose";
import AuthenticatedRequest from "../../middlewares/authMiddleware.ts";
import { Evaluation } from "../../models/Evaluation.ts";
import { Exam } from "../../models/Exam.ts";

export const submitPeerEvaluation = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { evaluationId, marks, feedback } = req.body;
    const studentId = req.user?._id;

    console.log("[submitPeerEvaluation] Request body:", { evaluationId, marks, feedback });
    console.log("[submitPeerEvaluation] Student ID:", studentId?.toString?.() ?? studentId);

    if (!studentId) {
      console.log("[submitPeerEvaluation] Unauthorized - no student ID");
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    if (!evaluationId) {
      console.log("[submitPeerEvaluation] Bad request - no evaluationId");
      res.status(400).json({ error: "evaluationId is required" });
      return;
    }

    const evaluation = await Evaluation.findOne({
      _id: evaluationId,
      evaluator: studentId,
      status: "pending",
    });
    if (!evaluation) {
      console.log("[submitPeerEvaluation] Evaluation not found for ID:", evaluationId);
      res.status(404).json({ error: "Evaluation not found" });
      return;
    }

    const exam = await Exam.findById(evaluation.exam);
    if (!exam) {
      console.log("[submitPeerEvaluation] Exam not found for evaluation:", evaluationId);
      res.status(404).json({ error: "Exam not found" });
      return;
    }

    console.log("[submitPeerEvaluation] Exam found:", { examId: exam._id, numQuestions: exam.numQuestions, maxMarks: exam.maxMarks });

    const course = await Course.findById(exam.course);
    if (!course) {
      console.log("[submitPeerEvaluation] Course not found for exam:", exam._id);
      res.status(404).json({ error: "Course not found" });
      return;
    }

    if (course.evaluationDeadline) {
      const currentDate = new Date();

      if (currentDate > course.evaluationDeadline) {
        console.log("[submitPeerEvaluation] Deadline passed. Current:", currentDate, "Deadline:", course.evaluationDeadline);
        res.status(400).json({ error: "Evaluation deadline has passed" });
        return;
      }
    }

    if (!Array.isArray(marks) || marks.length !== exam.numQuestions) {
      console.log("[submitPeerEvaluation] Invalid marks array. Expected", exam.numQuestions, "Got:", marks);
      res.status(400).json({ error: "Marks array length must match numQuestions" });
      return;
    }

    // Validate each mark does not exceed maxMarks
    if (exam.maxMarks && Array.isArray(exam.maxMarks)) {
      for (let i = 0; i < marks.length; i++) {
        if (typeof marks[i] !== "number" || marks[i] < 0 || marks[i] > exam.maxMarks[i]) {
          console.log(`[submitPeerEvaluation] Invalid mark at Q${i + 1}. Mark: ${marks[i]}, Max: ${exam.maxMarks[i]}`);
          res.status(400).json({ error: `Mark for Q${i + 1} must be between 0 and ${exam.maxMarks[i]}` });
          return;
        }
      }
    }

    console.log("[submitPeerEvaluation] Validation passed. Updating evaluation...");
    evaluation.marks = marks;
    evaluation.feedback = feedback;
    evaluation.status = "completed";
    await evaluation.save();

    console.log("[submitPeerEvaluation] Evaluation submitted successfully");
    res.json({ message: "Evaluation submitted" });
  } catch (err) {
    if (err instanceof MongooseError.CastError) {
      res.status(400).json({ error: "Invalid evaluationId" });
      return;
    }

    next(err);
  }
};
