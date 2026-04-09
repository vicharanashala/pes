import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";

dotenv.config();

import { User } from "./src/models/User.ts";
import { Course } from "./src/models/Course.ts";
import { Batch } from "./src/models/Batch.ts";
import { Exam } from "./src/models/Exam.ts";
import { Evaluation } from "./src/models/Evaluation.ts";
import { ReviewerFlag } from "./src/models/ReviewerFlag.ts";
import Enrollment from "./src/models/Enrollment.ts";

const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/peer_evaluation_demo";

async function seedHardcodedDemo() {
  await mongoose.connect(MONGO_URI);
  console.log(`Connected to MongoDB: ${MONGO_URI}`);

  // Remove old demo data so this script is idempotent.
  await User.deleteMany({ email: /@(seed|demo)\.local$/ });
  await Course.deleteMany({ code: { $in: ["CSE101", "CSE202"] } });

  const passwordHash = await bcrypt.hash("demo1234", 10);

  const [admin, teacherA, teacherB, student1, student2, student3, student4] = await User.create([
    { name: "Admin User", email: "admin@seed.local", password: passwordHash, role: "admin" },
    { name: "Teacher Alpha", email: "teacher1@seed.local", password: passwordHash, role: "teacher" },
    { name: "Teacher Beta", email: "teacher2@seed.local", password: passwordHash, role: "teacher" },
    { name: "Student One", email: "student1@seed.local", password: passwordHash, role: "student", reputationScore: 50 },
    { name: "Student Two", email: "student2@seed.local", password: passwordHash, role: "student", reputationScore: 50 },
    { name: "Student Three", email: "student3@seed.local", password: passwordHash, role: "student", reputationScore: 50 },
    { name: "Student Four", email: "student4@seed.local", password: passwordHash, role: "student", reputationScore: 50 },
  ]);

  const now = new Date();
  const ninetyDays = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);

  const [courseA, courseB] = await Course.create([
    {
      name: "Data Structures",
      code: "CSE101",
      startDate: now,
      endDate: ninetyDays,
      ta: [student4._id],
    },
    {
      name: "Database Systems",
      code: "CSE202",
      startDate: now,
      endDate: ninetyDays,
      ta: [],
    },
  ]);

  const [batchA, batchB] = await Batch.create([
    {
      name: "DS-Batch-A",
      course: courseA._id,
      instructor: teacherA._id,
      students: [student1._id, student2._id, student3._id, student4._id],
      ta: [student4._id],
    },
    {
      name: "DB-Batch-A",
      course: courseB._id,
      instructor: teacherB._id,
      students: [student1._id, student2._id],
      ta: [],
    },
  ]);

  await Enrollment.insertMany([
    { studentId: student1._id, courseId: courseA._id, batchId: batchA._id, status: "completed" },
    { studentId: student2._id, courseId: courseA._id, batchId: batchA._id, status: "completed" },
    { studentId: student3._id, courseId: courseA._id, batchId: batchA._id, status: "completed" },
    { studentId: student4._id, courseId: courseA._id, batchId: batchA._id, status: "completed" },
    { studentId: student1._id, courseId: courseB._id, batchId: batchB._id, status: "completed" },
    { studentId: student2._id, courseId: courseB._id, batchId: batchB._id, status: "completed" },
  ]);

  const examStart = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
  const examEnd = new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000);

  const [dsAssignment, dbTest] = await Exam.create([
    {
      title: "DS Assignment 1 (Peer Review Demo)",
      course: courseA._id,
      batch: batchA._id,
      startTime: examStart,
      endTime: examEnd,
      numQuestions: 3,
      maxMarks: [10, 10, 10],
      createdBy: teacherA._id,
      k: 1,
    },
    {
      title: "DB Mid Test",
      course: courseB._id,
      batch: batchB._id,
      startTime: examStart,
      endTime: examEnd,
      numQuestions: 2,
      maxMarks: [20, 30],
      createdBy: teacherB._id,
      k: 1,
    },
  ]);

  const evalDocs = await Evaluation.insertMany([
    {
      exam: dsAssignment._id,
      evaluator: student1._id,
      evaluatee: student2._id,
      marks: [],
      feedback: "",
      status: "pending",
      flagged: true,
    },
    {
      exam: dsAssignment._id,
      evaluator: student2._id,
      evaluatee: student3._id,
      marks: [],
      feedback: "",
      status: "pending",
      flagged: false,
    },
    {
      exam: dsAssignment._id,
      evaluator: student3._id,
      evaluatee: student4._id,
      marks: [],
      feedback: "",
      status: "pending",
      flagged: false,
    },
    {
      exam: dsAssignment._id,
      evaluator: student4._id,
      evaluatee: student1._id,
      marks: [],
      feedback: "",
      status: "pending",
      flagged: false,
    },
    // Reassigned evaluation after flag:
    {
      exam: dsAssignment._id,
      evaluator: student3._id,
      evaluatee: student2._id,
      marks: [],
      feedback: "",
      status: "pending",
      flagged: false,
    },
  ]);

  const originalFlaggedEval = evalDocs[0];
  const reassignedEval = evalDocs[4];

  await ReviewerFlag.create({
    evaluation: originalFlaggedEval._id,
    flaggedBy: student1._id,
    reassignedTo: student3._id,
    reason: "Unsure how to grade answer 3 using rubric.",
    status: "reassigned",
    resolvedAt: new Date(),
  });

  console.log("Hardcoded demo seed completed.");
  console.log("Users (password for all: demo1234):");
  console.log("  admin@seed.local      (admin)");
  console.log("  teacher1@seed.local   (teacher)");
  console.log("  teacher2@seed.local   (teacher)");
  console.log("  student1@seed.local   (student, raised reviewer flag)");
  console.log("  student2@seed.local   (student)");
  console.log("  student3@seed.local   (student, reassigned reviewer)");
  console.log("  student4@seed.local   (student, TA in Data Structures batch)");
  console.log(`Flag setup: ${String(originalFlaggedEval._id)} -> reassigned evaluator in eval ${String(reassignedEval._id)}`);

  await mongoose.disconnect();
}

seedHardcodedDemo().catch(async (err) => {
  console.error("Hardcoded demo seed failed:", err);
  await mongoose.disconnect();
  process.exit(1);
});
