import { Request, Response } from "express";
import mongoose from "mongoose";
import { User } from "../../models/User.ts";
import { Course } from "../../models/Course.ts";

export const assignStudentToCourse = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { email, courseCode } = req.body;
    const student = await User.findOne({ email, role: "student" });

    if (!student) {
      res.status(404).json({ message: "Student not found" });
      return;
    }

    const course = await Course.findOne({ code: courseCode });
    if (!course) {
      res.status(404).json({ message: "Course not found" });
      return;
    }

    const courseId = new mongoose.Types.ObjectId(course._id as string);
    const alreadyEnrolled = student.enrolledCourses.some((id) =>
      new mongoose.Types.ObjectId(id).equals(courseId)
    );

    if (!alreadyEnrolled) {
      student.enrolledCourses.push(courseId);
      await student.save();
    }

    res.status(200).json({ message: "Student assigned to course successfully" });
  } catch (err: any) {
    console.error(err);
    res
      .status(500)
      .json({ error: "Failed to assign student to course", details: err.message });
  }
};

export const unassignStudentFromCourse = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { email, courseCode } = req.body;
    const student = await User.findOne({ email, role: "student" });

    if (!student) {
      res.status(404).json({ message: "Student not found" });
      return;
    }

    const course = await Course.findOne({ code: courseCode });
    if (!course) {
      res.status(404).json({ message: "Course not found" });
      return;
    }

    const courseId = new mongoose.Types.ObjectId(course._id as string);
    student.enrolledCourses = student.enrolledCourses.filter(
      (id) => !new mongoose.Types.ObjectId(id).equals(courseId)
    );

    await student.save();
    res.status(200).json({ message: "Student unassigned from course successfully" });
  } catch (err: any) {
    console.error(err);
    res
      .status(500)
      .json({ error: "Failed to unassign student from course", details: err.message });
  }
};

export const getAllStudents = async (_req: Request, res: Response): Promise<void> => {
  try {
    const students = await User.find({ role: "student" }).populate(
      "enrolledCourses",
      "name code"
    );
    res.status(200).json(students);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch students" });
  }
};

export const deleteStudent = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email } = req.params;
    const deleted = await User.findOneAndDelete({ email, role: "student" });

    if (!deleted) {
      res.status(404).json({ error: "Student not found" });
      return;
    }

    res.status(200).json({ message: "Student deleted successfully" });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete student" });
  }
};
