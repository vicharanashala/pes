import { Response, NextFunction } from "express";
import AuthenticatedRequest from "../../middlewares/authMiddleware.ts";
import { Evaluation } from "../../models/Evaluation.ts";
import { Submission } from "../../models/Submission.ts";

const PORT = process.env.PORT || 5000;

export const getPendingEvaluations = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const studentId = req.user?._id;

    const pending = await Evaluation.find({
      evaluator: studentId,
      status: { $in: ["pending", "overdue"] },
    })
      .populate({
        path: "exam",
        select: "title questions numQuestions maxMarks answerKeyPdf answerKeyMimeType",
      })
      .lean();

    const evaluations = await Promise.all(
      pending.map(async (ev) => {
        const exam = ev.exam as unknown as {
          _id: string;
          title: string;
          questions: { questionText: string; maxMarks: number }[];
          numQuestions?: number;
          maxMarks?: number[];
          answerKeyPdf?: Buffer;
          answerKeyMimeType?: string;
        };

        if (!exam || !ev.evaluatee) {
          return null;
        }

        // Get submission for the target evaluatee
        const evaluateeId = ev.evaluatee._id || ev.evaluatee;

        const submission = await Submission.findOne({
          exam: exam._id,
          student: evaluateeId,
        });

        return {
          _id: ev._id.toString(),
          exam: {
            _id: exam._id,
            title: exam.title,
            questions: exam.questions,
            numQuestions: exam.numQuestions ?? (exam.questions ? exam.questions.length : 0),
            maxMarks: exam.maxMarks ?? (exam.questions ? exam.questions.map(q => q.maxMarks) : []),
          },
          submissionId: submission ? submission._id : null,
          pdfUrl: submission
            ? `http://localhost:${PORT}/api/student/submission-pdf/${submission._id}`
            : null,
          answerKeyUrl:
            exam.answerKeyPdf && exam.answerKeyMimeType
              ? `http://localhost:${PORT}/api/student/answer-key/${exam._id}`
              : null,
          deadline: ev.deadline,
          status: ev.status,
          reassignmentCount: ev.reassignmentCount,
          reassigned: ev.reassignmentCount > 0,
        };
      })
    );

    res.json({ evaluations: evaluations.filter(Boolean) });
  } catch (err) {
    next(err);
  }
};
