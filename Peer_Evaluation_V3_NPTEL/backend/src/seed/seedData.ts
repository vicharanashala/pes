import { User, Role } from "../models/User.ts";
import { Evaluation } from "../models/Evaluation.ts";
import { Course } from "../models/Course.ts";
import { Batch } from "../models/Batch.ts";
import { Exam } from "../models/Exam.ts";
import { Submission } from "../models/Submission.ts";
import { Notification } from "../models/Notification.ts";
import bcrypt from "bcryptjs";

const DASHBOARD_SEED_CODE = "ADM-MON-101";
const DASHBOARD_ADMIN_EMAIL = "admin.dashboard@example.com";
const DASHBOARD_SEED_EMAILS = [
  DASHBOARD_ADMIN_EMAIL,
  "teacher.dashboard@example.com",
  "ta.dashboard@example.com",
  "aarav.dashboard@example.com",
  "diya.dashboard@example.com",
  "kabir.dashboard@example.com",
  "isha.dashboard@example.com",
  "neel.dashboard@example.com",
];

export const clearDashboardSeedData = async () => {
  const seededCourse = await Course.findOne({ code: DASHBOARD_SEED_CODE });
  const seededUsers = await User.find({ email: { $in: DASHBOARD_SEED_EMAILS } }).select("_id");
  const seededUserIds = seededUsers.map((user) => user._id);

  if (seededCourse) {
    const seededExams = await Exam.find({ course: seededCourse._id }).select("_id");
    const seededExamIds = seededExams.map((exam) => exam._id);

    if (seededExamIds.length > 0) {
      const seededEvaluations = await Evaluation.find({ exam: { $in: seededExamIds } }).select("_id");
      const seededEvaluationIds = seededEvaluations.map((evaluation) => evaluation._id);

      if (seededEvaluationIds.length > 0) {
        await Notification.deleteMany({
          "relatedResource.type": "evaluation",
          "relatedResource.id": { $in: seededEvaluationIds },
        });
      }

      await Evaluation.deleteMany({ _id: { $in: seededEvaluationIds } });
      await Submission.deleteMany({ exam: { $in: seededExamIds } });
      await Exam.deleteMany({ _id: { $in: seededExamIds } });
    }

    await Batch.deleteMany({ course: seededCourse._id });
    await Course.deleteOne({ _id: seededCourse._id });
  }

  if (seededUserIds.length > 0) {
    await Notification.deleteMany({ recipient: { $in: seededUserIds } });
    await User.deleteMany({ _id: { $in: seededUserIds } });
  }
};

export const seedDatabase = async () => {
  try {
    const existingCourse = await Course.findOne({ code: DASHBOARD_SEED_CODE });
    if (existingCourse) {
      console.log("Admin dashboard mock data already present. Skipping seed.");
      return;
    }

    console.log("Seeding admin dashboard mock data...");

    const hashedPassword = await bcrypt.hash("password123", 10);

    await User.create({
      name: "Admin Dashboard Owner",
      email: DASHBOARD_ADMIN_EMAIL,
      password: hashedPassword,
      role: "admin" as Role,
      enrolledCourses: [],
      reputationScore: 0,
      assignedEvaluationsCount: 0,
      missedDeadlines: 0,
      warnings: 0,
      isRestricted: false,
    });

    const teacher = await User.create({
      name: "Prof. Meera Nair",
      email: "teacher.dashboard@example.com",
      password: hashedPassword,
      role: "teacher" as Role,
      enrolledCourses: [],
      reputationScore: 0,
      assignedEvaluationsCount: 0,
      missedDeadlines: 0,
      warnings: 0,
      isRestricted: false,
    });

    const ta = await User.create({
      name: "Rahul TA",
      email: "ta.dashboard@example.com",
      password: hashedPassword,
      role: "ta" as Role,
      enrolledCourses: [],
      reputationScore: 0,
      assignedEvaluationsCount: 0,
      missedDeadlines: 0,
      warnings: 0,
      isRestricted: false,
    });

    const students = await User.insertMany([
      {
        name: "Aarav Patel",
        email: "aarav.dashboard@example.com",
        password: hashedPassword,
        role: "student" as Role,
        enrolledCourses: [],
        reputationScore: 92,
        assignedEvaluationsCount: 2,
        missedDeadlines: 0,
        warnings: 0,
        isRestricted: false,
      },
      {
        name: "Diya Sharma",
        email: "diya.dashboard@example.com",
        password: hashedPassword,
        role: "student" as Role,
        enrolledCourses: [],
        reputationScore: 88,
        assignedEvaluationsCount: 1,
        missedDeadlines: 0,
        warnings: 0,
        isRestricted: false,
      },
      {
        name: "Kabir Singh",
        email: "kabir.dashboard@example.com",
        password: hashedPassword,
        role: "student" as Role,
        enrolledCourses: [],
        reputationScore: 85,
        assignedEvaluationsCount: 1,
        missedDeadlines: 1,
        warnings: 1,
        isRestricted: false,
      },
      {
        name: "Isha Verma",
        email: "isha.dashboard@example.com",
        password: hashedPassword,
        role: "student" as Role,
        enrolledCourses: [],
        reputationScore: 96,
        assignedEvaluationsCount: 1,
        missedDeadlines: 0,
        warnings: 0,
        isRestricted: false,
      },
      {
        name: "Neel Joshi",
        email: "neel.dashboard@example.com",
        password: hashedPassword,
        role: "student" as Role,
        enrolledCourses: [],
        reputationScore: 90,
        assignedEvaluationsCount: 0,
        missedDeadlines: 2,
        warnings: 2,
        isRestricted: false,
      },
    ]);

    const course = await Course.create({
      name: "Admin Monitoring Systems",
      code: DASHBOARD_SEED_CODE,
      startDate: new Date("2026-01-10T00:00:00.000Z"),
      endDate: new Date("2026-12-20T00:00:00.000Z"),
      ta: [ta._id],
    });

    const batch = await Batch.create({
      name: "Spring Dashboard Batch",
      course: course._id,
      instructor: teacher._id,
      students: students.map((student) => student._id),
      ta: [ta._id],
    });

    await User.updateMany(
      { _id: { $in: students.map((student) => student._id) } },
      { $set: { enrolledCourses: [course._id] } }
    );

    const exam = await Exam.create({
      title: "Peer Review Mock Exam",
      course: course._id,
      batch: batch._id,
      startTime: new Date("2026-03-01T09:00:00.000Z"),
      endTime: new Date("2026-03-01T11:00:00.000Z"),
      numQuestions: 3,
      maxMarks: [10, 10, 10],
      createdBy: teacher._id,
      k: 1,
    });

    await Submission.insertMany(
      students.map((student, index) => ({
        student: student._id,
        exam: exam._id,
        course: course._id,
        batch: batch._id,
        answerPdf: Buffer.from(`Mock answer pdf ${index + 1}`),
        answerPdfMimeType: "application/pdf",
        submittedAt: new Date(Date.now() - (index + 2) * 60 * 60 * 1000),
      }))
    );

    await Evaluation.insertMany([
      {
        exam: exam._id,
        evaluatee: students[1]._id,
        evaluator: students[0]._id,
        marks: [],
        feedback: "",
        status: "pending",
        flagged: false,
        deadline: new Date(Date.now() + 36 * 60 * 60 * 1000),
        evaluatorsHistory: [],
        reassignmentCount: 0,
      },
      {
        exam: exam._id,
        evaluatee: students[2]._id,
        evaluator: students[1]._id,
        marks: [],
        feedback: "",
        status: "pending",
        flagged: true,
        deadline: new Date(Date.now() - 12 * 60 * 60 * 1000),
        evaluatorsHistory: [],
        reassignmentCount: 1,
      },
      {
        exam: exam._id,
        evaluatee: students[3]._id,
        evaluator: students[2]._id,
        marks: [],
        feedback: "",
        status: "pending",
        flagged: false,
        deadline: new Date(Date.now() + 8 * 60 * 60 * 1000),
        evaluatorsHistory: [students[4]._id, students[0]._id],
        reassignmentCount: 2,
      },
      {
        exam: exam._id,
        evaluatee: students[4]._id,
        evaluator: students[3]._id,
        marks: [8, 9, 7],
        feedback: "Good structure and decent coverage.",
        status: "completed",
        flagged: false,
        deadline: new Date(Date.now() - 48 * 60 * 60 * 1000),
        evaluatorsHistory: [],
        reassignmentCount: 0,
      },
      {
        exam: exam._id,
        evaluatee: students[0]._id,
        evaluator: students[4]._id,
        marks: [],
        feedback: "",
        status: "escalated",
        flagged: true,
        deadline: new Date(Date.now() - 72 * 60 * 60 * 1000),
        evaluatorsHistory: [students[1]._id, students[2]._id, students[3]._id],
        reassignmentCount: 4,
      },
    ]);

    console.log("Seeded admin dashboard mock users, course, batch, exam, submissions, and evaluations.");
    console.log(`Admin login: ${DASHBOARD_ADMIN_EMAIL} / password123`);
  } catch (error) {
    console.error("Seeding error:", error);
  }
};
