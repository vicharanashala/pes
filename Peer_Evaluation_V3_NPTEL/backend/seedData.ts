/*
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import connectDB from "./src/config/db.ts";
import { User } from "./src/models/User.ts";
import { Course } from "./src/models/Course.ts";
import { Batch } from "./src/models/Batch.ts";
import Enrollment from "./src/models/Enrollment.ts";
import { Exam } from "./src/models/Exam.ts";
import { Submission } from "./src/models/Submission.ts";
import { UIDMap } from "./src/models/UIDMap.ts";
import { Evaluation } from "./src/models/Evaluation.ts";
import { Flag } from "./src/models/Flag.ts";
import { Ticket } from "./src/models/Ticket.ts";
import { TeacherTicket } from "./src/models/TeacherTicket.ts";
import { Statistics } from "./src/models/Statistics.ts";
import { Notification } from "./src/models/Notification.ts";

dotenv.config();

const TEACHER_EMAIL = "maithilimaithili72@gmail.com";
const PRIMARY_STUDENT_EMAIL = "amjamaithili@gmail.com";
const DEFAULT_PASSWORD = "Demo@123";

const TAS = [
  { name: "TA Demo 1", email: "ta.demo.nptel@gmail.com" },
  { name: "TA Demo 2", email: "ta.demo2.nptel@gmail.com" },
];

const EXTRA_STUDENTS = Array.from({ length: 15 }).map((_, i) => ({
  name: `Demo Student ${i + 2}`,
  email: `student${i + 2}.nptel.demo@gmail.com`,
}));

const COURSE_DEFS = [
  {
    code: "NPTEL-PE-TEST-2026",
    name: "Peer Evaluation Demo Course",
    batchNames: ["Batch A - Seed Demo", "Batch B - Seed Demo"],
  },
  {
    code: "NPTEL-ADV-TEST-2026",
    name: "Advanced Peer Review Lab",
    batchNames: ["Batch C - Seed Demo"],
  },
];

type SeedUser = any;

async function ensureUser(input: {
  name: string;
  email: string;
  role: "teacher" | "student" | "ta";
}) {
  const existing = await User.findOne({ email: input.email });
  if (existing) return existing;

  const hashed = await bcrypt.hash(DEFAULT_PASSWORD, 10);
  return User.create({
    name: input.name,
    email: input.email,
    password: hashed,
    role: input.role,
    reputationScore: 0,
  });
}

function avg(values: number[]) {
  if (!values.length) return 0;
  return values.reduce((acc, value) => acc + value, 0) / values.length;
}

function std(values: number[]) {
  if (!values.length) return 0;
  const mean = avg(values);
  const variance =
    values.reduce((acc, value) => acc + (value - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

function scoreFrom(index: number, hardCase = false) {
  if (hardCase) return [2, 1, 2];
  const patterns = [
    [8, 8, 7],
    [9, 8, 9],
    [7, 7, 8],
    [6, 7, 6],
    [8, 9, 8],
  ];
  return patterns[index % patterns.length];
}

async function attachUsersToCourse(courseId: mongoose.Types.ObjectId, users: SeedUser[]) {
  await Promise.all(
    users.map((user) =>
      User.updateOne({ _id: user._id }, { $addToSet: { enrolledCourses: courseId } })
    )
  );
}

async function createExamData(params: {
  title: string;
  courseId: mongoose.Types.ObjectId;
  batchId: mongoose.Types.ObjectId;
  teacherId: mongoose.Types.ObjectId;
  students: SeedUser[];
  ta: SeedUser;
  daysOffsetStart: number;
  daysOffsetEnd: number;
  makeAnomaly: boolean;
  includePendingEvaluations: boolean;
  skipEveryNthSubmission?: number;
}) {
  const exam = await Exam.findOneAndUpdate(
    { title: params.title, course: params.courseId, batch: params.batchId },
    {
      $set: {
        title: params.title,
        course: params.courseId,
        batch: params.batchId,
        createdBy: params.teacherId,
        startTime: new Date(Date.now() + params.daysOffsetStart * 86400000),
        endTime: new Date(Date.now() + params.daysOffsetEnd * 86400000),
        numQuestions: 3,
        maxMarks: [10, 10, 10],
        k: 2,
      },
    },
    { new: true, upsert: true }
  );

  for (let i = 0; i < params.students.length; i += 1) {
    const student = params.students[i]!;
    await UIDMap.findOneAndUpdate(
      { examId: exam._id, studentId: student._id },
      { $set: { uid: `UID-${exam._id}-${i + 1}` } },
      { upsert: true, new: true }
    );

    const shouldSkip =
      params.skipEveryNthSubmission &&
      params.skipEveryNthSubmission > 0 &&
      (i + 1) % params.skipEveryNthSubmission === 0;
    if (shouldSkip) continue;

    await Submission.findOneAndUpdate(
      { exam: exam._id, student: student._id },
      {
        $set: {
          exam: exam._id,
          student: student._id,
          course: params.courseId,
          batch: params.batchId,
          answerPdf: Buffer.from(
            `%PDF-1.4\n% Seed PDF placeholder for ${student.email}\n`
          ),
          answerPdfMimeType: "application/pdf",
          submittedAt: new Date(),
        },
      },
      { upsert: true, new: true }
    );
  }

  const evaluations = [];
  const count = params.students.length;
  for (let i = 0; i < count; i += 1) {
    const evaluator = params.students[i]!;
    const evaluatee = params.students[(i + 1) % count]!;
    const secondEvaluatee = params.students[(i + 2) % count]!;

    const firstIsAnomaly = params.makeAnomaly && i === count - 1;
    const firstStatus =
      params.includePendingEvaluations && i % 4 === 0 ? "pending" : "completed";
    const secondStatus =
      params.includePendingEvaluations && i % 5 === 0 ? "pending" : "completed";

    const firstEval = await Evaluation.findOneAndUpdate(
      { exam: exam._id, evaluator: evaluator._id, evaluatee: evaluatee._id },
      {
        $set: {
          marks: scoreFrom(i, firstIsAnomaly),
          feedback: firstIsAnomaly
            ? "Outlier marks for stress-testing anomaly flow."
            : "Seeded review: generally fair scoring.",
          status: firstStatus,
          flagged: firstIsAnomaly,
        },
      },
      { upsert: true, new: true }
    );
    evaluations.push(firstEval);

    const secondEval = await Evaluation.findOneAndUpdate(
      {
        exam: exam._id,
        evaluator: evaluator._id,
        evaluatee: secondEvaluatee._id,
      },
      {
        $set: {
          marks: scoreFrom(i + 2, false),
          feedback: "Seeded second-peer review.",
          status: secondStatus,
          flagged: false,
        },
      },
      { upsert: true, new: true }
    );
    evaluations.push(secondEval);
  }

  const flaggedEval = evaluations.find((entry) => entry.flagged);
  if (flaggedEval) {
    const targetStudent = params.students[0]!;

    const flagRecord = await Flag.findOneAndUpdate(
      { evaluation: flaggedEval._id },
      {
        $set: {
          flaggedBy: params.ta._id,
          resolutionStatus: "escalated",
          reason: "Large deviation from class trend",
          escalationReason: "Potential bias requires teacher review",
          createdAt: new Date(),
        },
      },
      { upsert: true, new: true }
    );

    await Ticket.findOneAndUpdate(
      {
        exam: exam._id,
        student: targetStudent._id,
        evaluator: flaggedEval.evaluator,
      },
      {
        $set: {
          ta: params.ta._id,
          message: "Escalated after anomaly detection in seeded dataset.",
          status: "open",
          escalatedToTeacher: true,
          createdAt: new Date(),
        },
      },
      { upsert: true, new: true }
    );

    await TeacherTicket.findOneAndUpdate(
      {
        subject: `Seeded escalation for ${params.title}`,
        student: targetStudent._id,
      },
      {
        $set: {
          description:
            "Teacher review required for flagged evaluation in seed run.",
          ta: params.ta._id,
          evaluationId: flaggedEval._id,
          resolved: false,
        },
      },
      { upsert: true, new: true }
    );

    await Notification.findOneAndUpdate(
      {
        recipient: params.teacherId,
        message: `Seeded: escalated case in ${params.title}`,
      },
      {
        $set: {
          relatedResource: { type: "flag", id: flagRecord._id },
          read: false,
          createdAt: new Date(),
        },
      },
      { upsert: true, new: true }
    );
  }

  const completed = evaluations.filter((entry) => entry.status === "completed");
  const classAverage = Number(avg(completed.map((ev) => avg(ev.marks))).toFixed(2));
  for (const student of params.students) {
    const received = completed
      .filter((ev) => String(ev.evaluatee) === String(student!._id))
      .map((ev) => avg(ev.marks));

    await Statistics.findOneAndUpdate(
      { exam: exam._id, student: student!._id },
      {
        $set: {
          average: Number(avg(received).toFixed(2)),
          standardDeviation: Number(std(received).toFixed(2)),
          classAverage,
          k: received.length,
          wasFlagged: evaluations.some(
            (ev) => String(ev.evaluatee) === String(student!._id) && ev.flagged
          ),
          individualMarks: received.map((v) => Number(v.toFixed(2))),
        },
      },
      { upsert: true, new: true }
    );
  }

  return { exam, evaluationsCount: evaluations.length };
}

async function runSeed() {
  await connectDB();

  const teacher = await User.findOne({ email: TEACHER_EMAIL });
  if (!teacher) {
    throw new Error(`Teacher not found: ${TEACHER_EMAIL}`);
  }

  const primaryStudent = await User.findOne({ email: PRIMARY_STUDENT_EMAIL });
  if (!primaryStudent) {
    throw new Error(`Student not found: ${PRIMARY_STUDENT_EMAIL}`);
  }

  const tas = await Promise.all(
    TAS.map((ta) => ensureUser({ name: ta.name, email: ta.email, role: "ta" }))
  );
  const extraStudents = await Promise.all(
    EXTRA_STUDENTS.map((student) =>
      ensureUser({ ...student, role: "student" as const })
    )
  );
  const allStudents = [primaryStudent, ...extraStudents];

  let examsSeeded = 0;
  let evalsSeeded = 0;
  let enrollmentsSeeded = 0;

  for (let c = 0; c < COURSE_DEFS.length; c += 1) {
    const courseDef = COURSE_DEFS[c]!;
    const taForCourse = tas[c % tas.length]!;

    const course = await Course.findOneAndUpdate(
      { code: courseDef.code },
      {
        $set: {
          name: courseDef.name,
          code: courseDef.code,
          startDate: new Date("2026-01-01T00:00:00.000Z"),
          endDate: new Date("2026-12-31T23:59:59.000Z"),
        },
        $addToSet: { ta: { $each: tas.map((ta) => ta._id) } },
      },
      { new: true, upsert: true }
    );

    await attachUsersToCourse(course._id, [teacher, ...tas, ...allStudents]);

    for (let b = 0; b < courseDef.batchNames.length; b += 1) {
      const batchName = courseDef.batchNames[b]!;
      const studentsForBatch = allStudents.filter(
        (_, index) => index % courseDef.batchNames.length === b % courseDef.batchNames.length
      );

      const batch = await Batch.findOneAndUpdate(
        { name: batchName, course: course._id, instructor: teacher._id },
        {
          $set: {
            name: batchName,
            course: course._id,
            instructor: teacher._id,
          },
          $addToSet: {
            students: { $each: studentsForBatch.map((s) => s._id) },
            ta: { $each: tas.map((ta) => ta._id) },
          },
        },
        { new: true, upsert: true }
      );

      for (let s = 0; s < studentsForBatch.length; s += 1) {
        const student = studentsForBatch[s]!;
        const status =
          s % 7 === 0 ? "pending" : s % 11 === 0 ? "rejected" : "completed";
        await Enrollment.findOneAndUpdate(
          { studentId: student._id, courseId: course._id, batchId: batch._id },
          {
            $set: {
              enrollmentDate: new Date(Date.now() - s * 86400000),
              status,
              notes: `Seeded ${status} enrollment for test coverage`,
            },
          },
          { upsert: true, new: true }
        );
        enrollmentsSeeded += 1;
      }

      const examConfigs = [
        {
          title: `${courseDef.name} - ${batchName} - Quiz Active`,
          daysOffsetStart: -4,
          daysOffsetEnd: 5,
          makeAnomaly: true,
          includePendingEvaluations: true,
          skipEveryNthSubmission: 6,
        },
        {
          title: `${courseDef.name} - ${batchName} - Quiz Closed`,
          daysOffsetStart: -20,
          daysOffsetEnd: -10,
          makeAnomaly: false,
          includePendingEvaluations: false,
          skipEveryNthSubmission: 0,
        },
      ];

      for (const examCfg of examConfigs) {
        const seeded = await createExamData({
          title: examCfg.title,
          courseId: course._id,
          batchId: batch._id,
          teacherId: teacher._id,
          students: studentsForBatch,
          ta: taForCourse,
          daysOffsetStart: examCfg.daysOffsetStart,
          daysOffsetEnd: examCfg.daysOffsetEnd,
          makeAnomaly: examCfg.makeAnomaly,
          includePendingEvaluations: examCfg.includePendingEvaluations,
          skipEveryNthSubmission: examCfg.skipEveryNthSubmission,
        });
        examsSeeded += 1;
        evalsSeeded += seeded.evaluationsCount;
      }
    }
  }

  await Notification.findOneAndUpdate(
    { recipient: teacher._id, message: "Seeded: multi-course dataset prepared" },
    {
      $set: {
        relatedResource: { type: "exam", id: teacher._id },
        read: false,
        createdAt: new Date(),
      },
    },
    { upsert: true, new: true }
  );

  const resolvedTicketTarget = allStudents[1]!;
  const resolvedEval = await Evaluation.findOne({
    evaluatee: resolvedTicketTarget._id,
    flagged: false,
  });
  if (resolvedEval) {
    await TeacherTicket.findOneAndUpdate(
      { subject: "Seeded resolved case", student: resolvedTicketTarget._id },
      {
        $set: {
          description: "A closed seed case for testing resolved ticket list.",
          ta: tas[0]!._id,
          evaluationId: resolvedEval._id,
          resolved: true,
          remark: "Resolved in seed run",
          resolvedAt: new Date(),
          marksUpdated: 2,
        },
      },
      { upsert: true, new: true }
    );
  }

  console.log("Seed completed with expanded test data.");
  console.log("Teacher:", TEACHER_EMAIL);
  console.log("Primary student:", PRIMARY_STUDENT_EMAIL);
  console.log("TAs:", TAS.map((ta) => ta.email).join(", "));
  console.log("Extra students:", EXTRA_STUDENTS.length);
  console.log("Courses:", COURSE_DEFS.map((course) => course.code).join(", "));
  console.log("Approx enrollments processed:", enrollmentsSeeded);
  console.log("Exams seeded:", examsSeeded);
  console.log("Evaluations seeded:", evalsSeeded);
  console.log("Default password for created users:", DEFAULT_PASSWORD);
}

runSeed()
  .catch((error) => {
    console.error("Seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
*/