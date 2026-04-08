import { Response, NextFunction } from "express";
import AuthenticatedRequest from "../../middlewares/authMiddleware.ts";
import { Evaluation } from "../../models/Evaluation.ts";
import { Submission } from "../../models/Submission.ts";
import { LeaveRequest } from "../../models/LeaveRequest.ts";

const PORT = process.env.PORT || 5000;

export const getPendingEvaluations = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const studentId = req.user?._id;

    // Find exams where this student has an approved leave
    const approvedLeaves = await LeaveRequest.find({
      student: studentId,
      status: "approved",
    }).select("exam");
    const leaveExamIds = approvedLeaves.map((l) => l.exam.toString());

    const pending = await Evaluation.find({
      evaluator: studentId,
      status: "pending",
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

        // Skip evaluations for exams where the student has an approved leave
        if (leaveExamIds.includes(exam._id.toString())) {
          return null;
        }

        const submission = await Submission.findOne({
          exam: exam._id,
          student: ev.evaluatee,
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
        };
      })
    );

    res.json({ evaluations: evaluations.filter(Boolean) });
  } catch (err) {
    next(err);
  }
};
