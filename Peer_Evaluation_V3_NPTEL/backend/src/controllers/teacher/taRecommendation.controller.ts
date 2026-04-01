import { Response } from "express";
import { Batch } from "../../models/Batch.ts";
import { User, IUser } from "../../models/User.ts";
import { Evaluation } from "../../models/Evaluation.ts";
import { Exam } from "../../models/Exam.ts";
import AuthenticatedRequest from "../../middlewares/authMiddleware.ts";

export const getTaRecommendations = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { batchId } = req.params;

    if (req.user?.role !== "teacher" && req.user?.role !== "admin") {
      res.status(403).json({ message: "Forbidden" });
      return;
    }

    const batch = await Batch.findById(batchId).populate("students");
    if (!batch) {
      res.status(404).json({ message: "Batch not found" });
      return;
    }

    const students = batch.students as unknown as IUser[];

    // Fetch all exams in this batch to know max marks
    const exams = await Exam.find({ batch: batchId });
    const examMap = new Map<string, number>();
    for (const exam of exams) {
      const maxMark = exam.maxMarks.reduce((a, b) => a + b, 0);
      examMap.set(String(exam._id), maxMark);
    }

    // Now fetch all completed evaluations for these students in this batch's exams
    const studentIds = students.map((s) => s._id);
    const evaluations = await Evaluation.find({
      evaluatee: { $in: studentIds },
      exam: { $in: exams.map((e) => e._id) },
      status: "completed"
    });

    // Group by student
    const studentDataMap = new Map<string, { totalPercentageSum: number; numExams: number }>();

    // First group evaluations by exam and by evaluatee to find average for each exam
    const examEvaluateeMap = new Map<string, { totalMarks: number; count: number }>();
    for (const ev of evaluations) {
      const key = `${ev.exam.toString()}_${ev.evaluatee.toString()}`;
      if (!examEvaluateeMap.has(key)) {
         examEvaluateeMap.set(key, { totalMarks: 0, count: 0 });
      }
      const val = examEvaluateeMap.get(key)!;
      val.totalMarks += ev.marks.reduce((a, b) => a + b, 0);
      val.count += 1;
    }

    for (const [key, val] of examEvaluateeMap.entries()) {
      const [examId, evaluateeId] = key.split("_");
      const meanScore = val.totalMarks / val.count;
      const maxMark = examMap.get(examId) || 100;
      
      // Prevent division by zero if maxMark is somehow zero
      let percentage = 0;
      if (maxMark > 0) {
          percentage = (meanScore / maxMark) * 100;
      }

      if (!studentDataMap.has(evaluateeId)) {
        studentDataMap.set(evaluateeId, { totalPercentageSum: 0, numExams: 0 });
      }
      const data = studentDataMap.get(evaluateeId)!;
      data.totalPercentageSum += percentage;
      data.numExams += 1;
    }

    const recommendations = students.map((s) => {
      const sId = String(s._id);
      const sData = studentDataMap.get(sId);
      const averageMarksPercentage = sData && sData.numExams > 0 ? parseFloat((sData.totalPercentageSum / sData.numExams).toFixed(2)) : 0;
      const vScore = s.vScore !== undefined ? s.vScore : 100;
      
      const recommendationScore = parseFloat(((0.50 * averageMarksPercentage) + (0.50 * vScore)).toFixed(2));

      return {
        studentId: s._id,
        name: s.name,
        email: s.email,
        vScore,
        evaluationsGraded: s.evaluationsGraded || 0,
        averageMarksPercentage,
        recommendationScore,
      };
    });

    // Sort Descending by recommendation score
    recommendations.sort((a, b) => b.recommendationScore - a.recommendationScore);

    res.status(200).json({ recommendations });
  } catch (error) {
    console.error("Error getting TA recommendations:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
