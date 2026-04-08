import { Response } from "express";
import { Exam } from "../../models/Exam.ts";
import { LeaveRequest } from "../../models/LeaveRequest.ts";
import AuthenticatedRequest from "../../middlewares/authMiddleware.ts";

export const requestLeave = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  try {
    const studentId = req.user?._id;
    const { examId, reason } = req.body;

    if (!studentId || req.user.role !== "student") {
      res.status(403).json({ message: "Only students can request leave." });
      return;
    }

    const exam = await Exam.findById(examId);
    if (!exam) {
      res.status(404).json({ message: "Exam not found." });
      return;
    }

    const existingRequest = await LeaveRequest.findOne({
      exam: examId,
      student: studentId,
    });
    if (existingRequest) {
      res
        .status(400)
        .json({ message: "You have already requested leave for this exam." });
      return;
    }

    const newRequest = new LeaveRequest({
      exam: examId,
      student: studentId,
      reason,
      status: "pending",
    });

    await newRequest.save();

    res
      .status(201)
      .json({
        message: "Leave request submitted successfully.",
        leaveRequest: newRequest,
      });
  } catch (err) {
    console.error("Error requesting leave:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};
