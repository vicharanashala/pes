import { Request, Response, NextFunction } from "express";
import { User } from "../../models/User.ts";
import { Course } from "../../models/Course.ts";
import { Batch } from "../../models/Batch.ts";

interface AuthRequest extends Request {
  user?: any;
}

export const getStudentCourses = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const studentId = req.user?.id || req.user?._id;

    if (!studentId) {
      res.status(401).json({ message: "Unauthorized" });
      return;
    }

    const student = await User.findById(studentId).populate("enrolledCourses");

    if (!student) {
      res.status(404).json({ message: "Student not found" });
      return;
    }

    // Primary source: explicit enrollment on user profile.
    const enrolledCourses = Array.isArray(student.enrolledCourses)
      ? student.enrolledCourses
      : [];

    if (enrolledCourses.length > 0) {
      res.status(200).json({ courses: enrolledCourses });
      return;
    }

    // Fallback for seeded or batch-assigned students where enrolledCourses isn't maintained.
    const batches = await Batch.find({ students: studentId })
      .populate("course", "name code startDate endDate")
      .lean();

    const uniqueCourses = new Map<string, any>();

    for (const batch of batches) {
      const course = batch.course as any;
      if (course && course._id) {
        const key = String(course._id);
        if (!uniqueCourses.has(key)) {
          uniqueCourses.set(key, course);
        }
      }
    }

    res.status(200).json({ courses: Array.from(uniqueCourses.values()) });
  } catch (error) {
    console.error("Error fetching student courses:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const getStudentCoursesWithBatches = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const studentId = req.user?._id;

    if (!studentId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const student = await User.findById(studentId)
      .populate("enrolledCourses")
      .lean();

    if (!student) {
      res.status(404).json({ error: "Student not found" });
      return;
    }

    const batchesForStudent = await Batch.find({ students: studentId })
      .populate("course", "name code startDate endDate")
      .select("name _id course")
      .lean();

    const courseMap = new Map<
      string,
      { _id: any; name: string; batches: Array<{ _id: any; name: string }> }
    >();

    for (const batch of batchesForStudent) {
      const course = batch.course as any;
      if (!course || !course._id || !course.name) {
        continue;
      }

      const courseKey = String(course._id);
      if (!courseMap.has(courseKey)) {
        courseMap.set(courseKey, {
          _id: course._id,
          name: course.name,
          batches: [],
        });
      }

      courseMap.get(courseKey)?.batches.push({
        _id: batch._id,
        name: batch.name,
      });
    }

    // Keep compatibility: if no batch mapping exists, fall back to enrolledCourses shape.
    if (courseMap.size === 0 && Array.isArray(student.enrolledCourses)) {
      const fallbackCourses = student.enrolledCourses
        .map((course: any) => {
          if (!course || !course._id || !course.name) {
            return null;
          }
          return {
            _id: course._id,
            name: course.name,
            batches: [],
          };
        })
        .filter(Boolean);

      res.json({ courses: fallbackCourses });
      return;
    }

    res.json({ courses: Array.from(courseMap.values()) });
  } catch (err) {
    next(err);
  }
};

export const getAllCourses = async (_req: Request, res: Response) => {
  try {
    const today = new Date();
    const courses = await Course.find({
      endDate: { $gt: today },
    }).select("_id name code startDate endDate");

    if (!courses || courses.length === 0) {
      res.status(404).json({ message: "No courses found" });
    }

    const filtered = courses.map((course) => ({
      _id: course._id,
      name: course.name,
      code: course.code,
    }));

    res.json({ courses: filtered });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const getBatchesByCourse = async (req: Request, res: Response) => {
  try {
    const { courseId } = req.query;
    if (!courseId) {
      res.status(400).json({ message: "courseId is required" });
    }
    const batches = await Batch.find({ course: courseId }).select("_id name");
    res.json({ batches });
  } catch (err) {
    res.status(500).json({ message: "Failed to retrieve batches", error: err });
  }
};
