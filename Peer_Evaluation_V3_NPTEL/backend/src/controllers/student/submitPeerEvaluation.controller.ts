import { Response, NextFunction } from "express";
import AuthenticatedRequest from "../../middlewares/authMiddleware.ts";
import { Evaluation } from "../../models/Evaluation.ts";
import { Exam } from "../../models/Exam.ts";
import { Notification } from "../../models/Notification.ts";

export const submitPeerEvaluation = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { evaluationId, marks, feedback } = req.body;
    const studentId = req.user?._id;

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

    await Notification.updateMany(
      {
        recipient: studentId,
        "relatedResource.type": "evaluation",
        "relatedResource.id": evaluation._id,
      },
      {
        $set: {
          read: true,
          status: "read",
          readAt: new Date(),
        },
      }
    );

    res.json({ message: "Evaluation submitted" });
  } catch (err) {
    next(err);
  }
};
