// controllers/teacher/getAllStudents.controller.ts
import { Response } from "express";
import { Types } from "mongoose";
import { Batch } from "../../models/Batch.ts";
import { User } from "../../models/User.ts";
import AuthenticatedRequest from "../../middlewares/authMiddleware.ts";

export const getAllStudents = async (
  _req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const students = await User.find({ role: "student" }, "name email");
    res.status(200).json({ students });
  } catch (err) {
    console.error("Failed to fetch students:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getTaCandidates = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const { batchId } = req.params;
    if (!batchId || !Types.ObjectId.isValid(batchId)) {
      res.status(400).json({ message: "Valid batch ID is required" });
      return;
    }

    const batch = await Batch.findById(batchId);
    if (!batch) {
      res.status(404).json({ message: "Batch not found" });
      return;
    }

    if (batch.instructor.toString() !== req.user._id.toString()) {
      res.status(403).json({ message: "Not authorized for this batch" });
      return;
    }

    const studentIdsInBatch = new Set(
      (batch.students || []).map((id) => id.toString())
    );
    const taIdsThisBatch = new Set((batch.ta || []).map((id) => id.toString()));

    const otherBatches = await Batch.find({
      _id: { $ne: batch._id },
    }).select("ta");

    const taBusyElsewhere = new Set<string>();
    for (const b of otherBatches) {
      for (const id of b.ta || []) {
        taBusyElsewhere.add(id.toString());
      }
    }

    const allStudents = await User.find({ role: "student" }, "name email").lean();

    const candidates = allStudents.filter((student) => {
      const sid = student._id.toString();
      if (studentIdsInBatch.has(sid)) return false;
      if (taIdsThisBatch.has(sid)) return false;
      if (taBusyElsewhere.has(sid)) return false;
      return true;
    });

    res.status(200).json({ students: candidates });
  } catch (error) {
    console.error("Failed to fetch students that can be made TA.", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
