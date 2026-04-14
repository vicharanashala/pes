import { Request, Response } from "express";
import mongoose from "mongoose";
import { User } from "../../models/User.ts";
import { Course } from "../../models/Course.ts";

export const assignTeacherToCourse = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { email, courseCode } = req.body;

    const teacher = await User.findOne({ email, role: "teacher" });
    if (!teacher) {
      res.status(404).json({ message: "Teacher not found" });
      return;
    }

    const course = await Course.findOne({ code: courseCode });
    if (!course) {
      res.status(404).json({ message: "Course not found" });
      return;
    }

    const courseId = new mongoose.Types.ObjectId(course._id as string);
    const alreadyAssigned = teacher.enrolledCourses.some((id) =>
      new mongoose.Types.ObjectId(id.toString()).equals(courseId)
    );

    if (!alreadyAssigned) {
      teacher.enrolledCourses.push(courseId);
      await teacher.save();
    }

    res.status(200).json({ message: "Teacher assigned to course successfully" });
  } catch (error: any) {
    console.error(error);
    res.status(500).json({ error: "Failed to update teacher", details: error.message });
  }
};

export const getAllTeachers = async (_req: Request, res: Response): Promise<void> => {
  try {
    const teachers = await User.find({ role: "teacher" }).populate(
      "enrolledCourses",
      "name code"
    );
    res.status(200).json(teachers);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch teachers" });
  }
};

export const deleteTeacher = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email } = req.params;
    const deleted = await User.findOneAndDelete({ email, role: "teacher" });

    if (!deleted) {
      res.status(404).json({ error: "Teacher not found" });
      return;
    }

    res.status(200).json({ message: "Teacher deleted successfully" });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete teacher" });
  }
};

export const unassignTeacherFromCourse = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { email, courseCode } = req.body;

    const teacher = await User.findOne({ email, role: "teacher" });
    if (!teacher) {
      res.status(404).json({ message: "Teacher not found" });
      return;
    }

    const course = await Course.findOne({ code: courseCode });
    if (!course) {
      res.status(404).json({ message: "Course not found" });
      return;
    }

    const courseId = new mongoose.Types.ObjectId((course._id as string).toString());

    teacher.enrolledCourses = teacher.enrolledCourses.filter(
      (id) => !new mongoose.Types.ObjectId(id).equals(courseId)
    );

    await teacher.save();
    res.status(200).json({ message: "Course unassigned from teacher successfully" });
  } catch (error: any) {
    console.error(error);
    res
      .status(500)
      .json({ error: "Failed to unassign course from teacher", details: error.message });
  }
};
