import { Request, Response } from "express";
import { Types } from "mongoose";
import { Batch } from "../../models/Batch.ts";
import { User } from "../../models/User.ts";
import Enrollment from "../../models/Enrollment.ts";
import AuthenticatedRequest from "../../middlewares/authMiddleware.ts";

export const enrollStudents = async (req: Request, res: Response) => {
  const { courseId, batchId, students } = req.body;

  if (!courseId || !batchId || !students?.length) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }

  try {
    const batch = await Batch.findById(batchId);
    if (!batch) {
      res.status(404).json({ error: "Batch not found" });
      return;
    }

    const studentIds: Types.ObjectId[] = [];

    for (const student of students) {
      let user = await User.findOne({ email: student.email });

      if (!user) {
        user = await User.create({
          name: student.name,
          email: student.email,
          role: "student",
          password: "temp1234",
          enrolledCourses: [courseId],
        });
      } else {
        // Update existing user if not already enrolled
        if (!user.enrolledCourses.includes(courseId)) {
          user.enrolledCourses.push(courseId);
          await user.save();
        }
      }

      if (
        !(batch.students as Types.ObjectId[]).includes(
          user._id as Types.ObjectId
        )
      ) {
        studentIds.push(user._id as Types.ObjectId);
      }
    }

    // Add new students to batch
    batch.students.push(...studentIds);
    await batch.save();

    res.status(200).json({ message: "Students enrolled successfully." });
  } catch (err) {
    console.error("Enrollment error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const getBatchStudents2 = async (req: Request, res: Response) => {
  const { batchId } = req.params;

  try {
    const batch = await Batch.findById(batchId).populate(
      "students",
      "name email"
    );
    if (!batch) {
      res.status(404).json({ error: "Batch not found" });
      return;
    }

    res.status(200).json(batch.students); // Array of { name, email }
  } catch (error) {
    console.error("Error fetching students:", error);
    res.status(500).json({ error: "Server error" });
  }
};

// ─── Enrollment Approval ──────────────────────────────────────────

export const getPendingEnrollments = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const teacherId = req.user?._id;
    if (!teacherId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Find all batches this teacher instructs
    const batches = await Batch.find({ instructor: teacherId }).select("_id course");
    const courseIds = [...new Set(batches.map((b: any) => b.course.toString()))];

    if (courseIds.length === 0) {
      res.status(200).json({ enrollments: [] });
      return;
    }

    // Find all pending enrollment requests for those courses
    const enrollments = await Enrollment.find({
      courseId: { $in: courseIds },
      status: "pending",
    })
      .populate("studentId", "name email")
      .populate("courseId", "name code")
      .populate("batchId", "name")
      .sort({ createdAt: -1 });

    res.status(200).json({ enrollments });
  } catch (err) {
    console.error("Error fetching pending enrollments:", err);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const reviewEnrollment = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  try {
    const teacherId = req.user?._id;
    if (!teacherId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const { enrollmentId, status } = req.body;

    if (!enrollmentId || !["completed", "rejected"].includes(status)) {
      res.status(400).json({ error: "enrollmentId and status (completed/rejected) are required." });
      return;
    }

    const enrollment = await Enrollment.findById(enrollmentId);
    if (!enrollment) {
      res.status(404).json({ error: "Enrollment request not found." });
      return;
    }

    if (enrollment.status !== "pending") {
      res.status(400).json({ error: "This enrollment request has already been reviewed." });
      return;
    }

    enrollment.status = status;
    await enrollment.save();

    // If approved, add student to the batch and course
    if (status === "completed") {
      const batch = await Batch.findById(enrollment.batchId);
      if (batch) {
        const studentId = enrollment.studentId as Types.ObjectId;
        if (!(batch.students as Types.ObjectId[]).some((s) => s.toString() === studentId.toString())) {
          batch.students.push(studentId);
          await batch.save();
        }
      }

      const student = await User.findById(enrollment.studentId);
      if (student) {
        const courseId = enrollment.courseId as Types.ObjectId;
        if (!student.enrolledCourses.some((c) => c.toString() === courseId.toString())) {
          student.enrolledCourses.push(courseId);
          await student.save();
        }
      }
    }

    res.status(200).json({ message: `Enrollment ${status === "completed" ? "approved" : "rejected"} successfully.` });
  } catch (err) {
    console.error("Error reviewing enrollment:", err);
    res.status(500).json({ error: "Internal server error" });
  }
};
