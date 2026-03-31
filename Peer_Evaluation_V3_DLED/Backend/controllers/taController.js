import { User } from '../models/User.js';
import { Enrollment } from '../models/Enrollment.js';
import { Examination } from '../models/Examination.js';
import { Document } from '../models/Document.js';
import { Batch } from '../models/Batch.js';
import { Course } from '../models/Course.js';
import { UIDMap } from '../models/UIDMap.js';
import { TA } from '../models/TA.js';
import { PeerEvaluation } from '../models/PeerEvaluation.js';
import mongoose from "mongoose";


export const getMyTABatches = async (req, res) => {
  try {
    const taUserId = req.user._id;

    const taAssignments = await TA.find({ userId: taUserId })
      .populate({
        path: "batch",
        populate: [
          { path: "course" },
          { path: "instructor", model: "User" }
        ]
      });

    if (!taAssignments.length) {
      return res.status(404).json({ message: "No batch assigned to you as TA." });
    }

    const results = taAssignments.map((ta) => {
      const batch = ta.batch;
      if (!batch) return null;

      return {
        course_id: batch.course?._id || "",
        courseName: batch.course?.courseName || "",
        courseId: batch.course?.courseId || "",
        batchId: batch.batchId,
        batch_id: batch._id,
        instructorName: batch.instructor?.name || "",
        instructor_id: batch.instructor?._id || "",
      };
    }).filter(Boolean);

    res.json(results);

  } catch (error) {
  console.error(error); 
  res.status(500).json({ message: error.message });
}
};

export const getPendingEnrollments = async (req, res) => {
  try {
    const { batchId } = req.params;

     if (!mongoose.Types.ObjectId.isValid(batchId)) {
      return res.status(400).json({ message: "Invalid batch ID" });
    }

    const enrollments = await Enrollment.find({ batch: batchId, status: "pending" })
      .populate("student", "name email");

    if (!enrollments.length) {
      return res.status(404).json({ message: 'No pending enrollments found!' });
    }

    res.status(200).json(enrollments);
  } catch (error) {
  console.error(error); // optional but recommended
  res.status(500).json({ message: error.message });
}
};

export const acceptEnrollment = async (req, res) => {
  try {
    const { enrollmentId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(enrollmentId)) {
  return res.status(400).json({ message: "Invalid enrollment ID" });
}

    const enrollment = await Enrollment.findById(enrollmentId);
    if (!enrollment) {
      return res.status(404).json({ message: "Enrollment not found!" });
    }

    enrollment.status = "active";
    await enrollment.save();

    res.status(200).json({ message: "Enrollment accepted successfully!" });
  }catch (error) {
  console.error(error); 
  res.status(500).json({ message: error.message });
}
};

export const declineEnrollment = async (req, res) => {
  try {
    const { enrollmentId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(enrollmentId)) {
  return res.status(400).json({ message: "Invalid enrollment ID" });
}

    const enrollment = await Enrollment.findByIdAndDelete(enrollmentId);
    if (!enrollment) {
      return res.status(404).json({ message: "Enrollment not found!" });
    }
    res.status(200).json({ message: "Enrollment declined successfully!" });
  } catch (error) {
  console.error(error); 
  res.status(500).json({ message: error.message });
}
};

export const getFlaggedEvaluations = async (req, res) => {
  try {
    const { batchId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(batchId)) {
  return res.status(400).json({ message: "Invalid batch ID" });
}
    if (!batchId) {
      return res.status(400).json({ message: "Batch ID is required!" });
    }

    const exams = await Examination.find({
      batch: batchId,
      flags: true,
      evaluations_sent: true,
    });

    if (!exams.length) {
      return res.status(404).json({ message: "No exams found for the batch!" });
    }

    const examIds = exams.map((exam) => exam._id);

    const evaluations = await PeerEvaluation.find({
      exam: { $in: examIds },
      $or: [{ eval_status: "pending", ticket: { $in: [0, 1] } }, { eval_status: "completed", ticket: 1 }],
    }).populate("document")
    .populate("exam")
    .populate("evaluator")
    .populate("student");

    if (!evaluations.length) {
      return res.status(404).json({ message: "No flagged evaluations found!" });
    }

    const groupedEvaluations = exams.map((exam) => ({
      exam: exam,
      evaluations: evaluations.filter((evaluation) => evaluation.exam._id.toString() === exam._id.toString()),
    }));

    res.status(200).json(groupedEvaluations);
  } catch (error) {
  console.error(error); 
  res.status(500).json({ message: error.message });
}
};

export const updateFlaggedEvaluation = async (req, res) => {
  try {
    const { evaluationId } = req.params;
    const updateData = req.body;

    const updatedEvaluation = await PeerEvaluation.findByIdAndUpdate(
      evaluationId, 
      { ...updateData, ticket: 0, eval_status: "completed", evaluated_on: new Date(), evaluated_by: req.user._id }, 
      { new: true }
    );
    
    if (!updatedEvaluation) {
      return res.status(404).json({ message: "Evaluation not found!" });
    }
    
    res.status(200).json({ message: "Evaluation updated successfully!" });
  } catch (error) {
  console.error(error); 
  res.status(500).json({ message: error.message });
}
};

export const removeFlaggedEvaluation = async (req, res) => {
  try {
    const { evaluationId } = req.params;

    const updatedEvaluation = await PeerEvaluation.findByIdAndUpdate(
      evaluationId,
      { ticket: 0 },
      { new: true }
    );

    if (!updatedEvaluation) {
      return res.status(404).json({ message: "Evaluation not found!" });
    }

    res.status(200).json({ message: "Evaluation rejected and unflagged successfully!" });
  } catch (error) {
  console.error(error); 
  res.status(500).json({ message: error.message });
}
};

export const taFlagEvaluation = async (req, res) => {
  try {
    const { evaluationId } = req.params;

    const updatedEvaluation = await PeerEvaluation.findByIdAndUpdate(
      evaluationId,
      { ticket: 2, evaluated_on: new Date(), evaluated_by: req.user._id },
      { new: true }
    );

    if (!updatedEvaluation) {
      return res.status(404).json({ message: "Evaluation not found!" });
    }

    res.status(200).json({ message: "Evaluation flagged to teacher successfully!" });
  } catch (error) {
    res.status(500).json({ message: "Failed to flag evaluation!" });
  }
};

export const reviewByTA = async (req, res) => {
  try {
    const { evaluationId, action } = req.body;

    if (!mongoose.Types.ObjectId.isValid(evaluationId)) {
  return res.status(400).json({ message: "Invalid evaluation ID" });
}

    const evaluation = await PeerEvaluation.findById(evaluationId);

    if (!evaluation) {
      return res.status(404).json({ message: "Evaluation not found!" });
    }

    // ✅ Only allow if sent to TA
    if (evaluation.status !== "Sent to TA") {
      return res.status(400).json({
        message: "This evaluation is not pending TA review"
      });
    }

    // ✅ APPROVE
    if (action === "approve") {
      evaluation.status = "Final Approved";
      evaluation.escalatedTo = null;
    }

    // ⚠️ ESCALATE TO TEACHER
    else if (action === "escalate") {
      evaluation.status = "Sent to Teacher";
      evaluation.escalatedTo = "Teacher";
    }

    else {
      return res.status(400).json({ message: "Invalid action!" });
    }

    await evaluation.save();

    res.status(200).json({
      message: "TA review completed",
      workflowStatus: evaluation.status
    });

  } catch (error) {
  console.error(error); 
  res.status(500).json({ message: error.message });
}
};
export const taReviewEvaluation = async (req, res) => {
  try {
    const { evaluationId, action } = req.body;

    if (!evaluationId || !action) {
      return res.status(400).json({ message: "Missing fields!" });
    }

    const evaluation = await PeerEvaluation.findById(evaluationId);

    if (!evaluation) {
      return res.status(404).json({ message: "Evaluation not found!" });
    }

    if (evaluation.status !== "Sent to TA") {
      return res.status(400).json({
        message: "This evaluation is not pending TA review.",
      });
    }

    if (action === "approve") {
      evaluation.status = "TA Approved";
      evaluation.escalatedTo = null;
    } 
    else if (action === "escalate") {
      evaluation.status = "Sent to Teacher";
      evaluation.escalatedTo = "Teacher";
    } 
    else {
      return res.status(400).json({ message: "Invalid action!" });
    }

    await evaluation.save();

    res.status(200).json({
      message: `TA action (${action}) completed successfully`,
      status: evaluation.status,
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};