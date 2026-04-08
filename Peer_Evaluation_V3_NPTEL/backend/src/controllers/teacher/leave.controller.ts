import { Response } from "express";
import { LeaveRequest } from "../../models/LeaveRequest.ts";
import { Exam } from "../../models/Exam.ts";
import { Evaluation } from "../../models/Evaluation.ts";
import AuthenticatedRequest from "../../middlewares/authMiddleware.ts";

export const getLeaveRequests = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const teacherId = req.user?._id;
    const { examId } = req.query;

    if (!teacherId || req.user.role !== "teacher") {
      res.status(403).json({ message: "Forbidden" });
      return;
    }

    const exam = await Exam.findById(examId);
    if (!exam) {
      res.status(404).json({ message: "Exam not found" });
      return;
    }

    const leaves = await LeaveRequest.find({ exam: examId })
      .populate("student", "name email")
      .sort({ requestedAt: -1 });

    res.status(200).json({ leaves });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const reviewLeaveRequest = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const teacherId = req.user?._id;
    const { leaveRequestId, status } = req.body;

    if (!teacherId || req.user.role !== "teacher") {
      res.status(403).json({ message: "Forbidden" });
      return;
    }

    if (!["approved", "rejected"].includes(status)) {
      res.status(400).json({ message: "Invalid status." });
      return;
    }

    const leave = await LeaveRequest.findById(leaveRequestId);
    if (!leave) {
      res.status(404).json({ message: "Leave request not found." });
      return;
    }

    leave.status = status;
    leave.reviewedBy = teacherId as any;
    await leave.save();

    // ✅ If approved, create an extra evaluation for this exam from the student's submission
    if (status === "approved") {
      try {
        await Evaluation.create({
          exam: leave.exam,
          evaluatee: leave.student,
          marks: [],
          isExtra: true,
          status: "pending",
          // No evaluator field → available for claiming
        });
        console.log(
          `✅ Extra evaluation created for exam ${leave.exam} (student ${leave.student})`,
        );
      } catch (evalErr) {
        console.warn(
          `⚠️ Could not create extra evaluation for student ${leave.student} on exam ${leave.exam}:`,
          evalErr,
        );
      }
    }

    res.status(200).json({ message: `Leave request ${status}.`, leave });
  } catch (err) {
    console.error("Error reviewing leave request:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};
