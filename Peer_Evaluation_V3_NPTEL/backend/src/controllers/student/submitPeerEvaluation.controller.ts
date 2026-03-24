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

    if (!studentId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    if (!evaluationId) {
      res.status(400).json({ error: "evaluationId is required" });
      return;
    }

    const evaluation = await Evaluation.findOne({
      _id: evaluationId,
      evaluator: studentId,
      status: "pending",
    });
    if (!evaluation) {
      res.status(404).json({ error: "Evaluation not found" });
      return;
    }

    const exam = await Exam.findById(evaluation.exam);
    if (!exam) {
      res.status(404).json({ error: "Exam not found" });
      return;
    }

    const course = await Course.findById(exam.course);
    if (!course) {
      res.status(404).json({ error: "Course not found" });
      return;
    }

    if (course.evaluationDeadline) {
      const currentDate = new Date();

      if (currentDate > course.evaluationDeadline) {
        res.status(400).json({ error: "Evaluation deadline has passed" });
        return;
      }
    }

    if (!Array.isArray(marks) || marks.length !== exam.numQuestions) {
      res.status(400).json({ error: "Marks array length must match numQuestions" });
      return;
    }

    // Validate each mark does not exceed maxMarks
    if (exam.maxMarks && Array.isArray(exam.maxMarks)) {
      for (let i = 0; i < marks.length; i++) {
        if (typeof marks[i] !== "number" || marks[i] < 0 || marks[i] > exam.maxMarks[i]) {
          res.status(400).json({ error: `Mark for Q${i + 1} must be between 0 and ${exam.maxMarks[i]}` });
          return;
        }
      }
    }

    evaluation.marks = marks;
    evaluation.feedback = feedback;
    evaluation.status = "completed";
    await evaluation.save();

    res.json({ message: "Evaluation submitted" });
  } catch (err) {
    if (err instanceof MongooseError.CastError) {
      res.status(400).json({ error: "Invalid evaluationId" });
      return;
    }

    next(err);
  }
};
