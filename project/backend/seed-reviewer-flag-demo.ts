/**
 * seed-reviewer-flag-demo.ts
 *
 * Run with:  npx ts-node --esm seed-reviewer-flag-demo.ts
 *
 * Creates a fully self-contained demo so you can immediately test the
 * "reviewer unsure → flag → reassign" feature without any live data.
 *
 * All data is generated dynamically — no hardcoded names, IDs, or assignments.
 * Uses the same assignEvaluationsFlow utility as the real system.
 */

import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";

dotenv.config();

import { User }         from "./src/models/User.ts";
import { Course }       from "./src/models/Course.ts";
import { Exam }         from "./src/models/Exam.ts";
import { Evaluation }   from "./src/models/Evaluation.ts";
import { ReviewerFlag } from "./src/models/ReviewerFlag.ts";
import Enrollment       from "./src/models/Enrollment.ts";
import { Batch }        from "./src/models/Batch.ts";
import { assignEvaluationsFlow } from "./src/utils/assignEvaluationsFlow.ts";

const MONGO_URI =
  process.env.MONGO_URI || "mongodb://localhost:27017/peer_evaluation_demo";

const DEMO_EMAIL_DOMAIN = "@demo.test";
const DEMO_COURSE_NAME  = "Introduction to Algorithms DEMO";
const NUM_STUDENTS      = 6;
const K                 = 2; // each student grades K others
const NUM_QUESTIONS     = 3;
const MAX_MARKS         = [10, 15, 25];
const DEMO_PASSWORD     = "demo1234";

async function seed() {
  await mongoose.connect(MONGO_URI);
  console.log("✅ Connected to MongoDB:", MONGO_URI);

  // ── 0. Clean up previous demo data ─────────────────────────────────────
  await User.deleteMany({ email: new RegExp(`${DEMO_EMAIL_DOMAIN.replace(".", "\\.")}$`) });
  await Course.deleteMany({ name: DEMO_COURSE_NAME });

  // ── 1. Students (generated dynamically) ─────────────────────────────────
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const studentDefs = Array.from({ length: NUM_STUDENTS }, (_, i) => ({
    name:  `DemoStudent${i + 1}`,
    email: `student${i + 1}${DEMO_EMAIL_DOMAIN}`,
  }));

  const students = await User.insertMany(
    studentDefs.map((s) => ({
      ...s,
      password: passwordHash,
      role: "student",
      reputationScore: 50,
    }))
  );
  console.log(`✅ Created ${NUM_STUDENTS} demo students (password: ${DEMO_PASSWORD})`);

  // ── 2. Course & Batch ────────────────────────────────────────────────────
  const course = await Course.create({
    name: DEMO_COURSE_NAME,
    description: "Demo course for reviewer-flag feature testing",
  });

  const batch = await Batch.create({
    course: course._id,
    name: "Batch A",
    students: students.map((s) => s._id),
  });

  await Enrollment.insertMany(
    students.map((s) => ({
      studentId: s._id,
      courseId:  course._id,
      batchId:   batch._id,
      status:    "pending",
    }))
  );
  console.log("✅ Created course, batch, and enrolled all students");

  // ── 3. Exam ──────────────────────────────────────────────────────────────
  const exam = await Exam.create({
    title:                "Mid-term Exam DEMO",
    course:               course._id,
    batch:                batch._id,
    numQuestions:         NUM_QUESTIONS,
    maxMarks:             MAX_MARKS,
    questions:            MAX_MARKS.map((m, i) => ({
      questionText: `Demo Question ${i + 1}`,
      maxMarks:     m,
    })),
    status:               "peer_evaluation",
    peerEvaluationEnabled: true,
  });
  console.log("✅ Created exam: Mid-term Exam DEMO");

  // ── 4. Evaluations via assignEvaluationsFlow ─────────────────────────────
  const studentIds = students.map((s) => (s as any)._id.toString());
  const [success, pairs] = assignEvaluationsFlow(studentIds, K);

  if (!success) {
    console.error("❌ Could not generate a valid evaluation assignment. Aborting.");
    await mongoose.disconnect();
    process.exit(1);
  }

  const evalDocs = await Evaluation.insertMany(
    pairs.map(([evaluatorId, evaluateeId]) => ({
      exam:      exam._id,
      evaluator: evaluatorId,
      evaluatee: evaluateeId,
      marks:     [],
      feedback:  "",
      status:    "pending",
      flagged:   false,
    }))
  );
  console.log(`✅ Created ${evalDocs.length} peer-evaluation assignments`);

  // ── 5. Seed one "reassigned" flag and one "no_one_available" flag ─────────
  // Pick the first two evaluations as demo flag targets
  const [evalToReassign, evalNoOne] = evalDocs;

  // Flag 1: reassigned — find a valid replacement automatically
  const allEvals = evalDocs.map((e) => ({
    evaluator: e.evaluator.toString(),
    evaluatee: e.evaluatee.toString(),
    status:    e.status,
  }));

  const evaluateeId1   = evalToReassign.evaluatee.toString();
  const flaggedById1   = evalToReassign.evaluator.toString();

  const alreadyAssigned1 = new Set(
    allEvals.filter((e) => e.evaluatee === evaluateeId1).map((e) => e.evaluator)
  );

  const candidates1 = [
    ...new Set(
      allEvals
        .map((e) => e.evaluator)
        .filter((id) => id !== flaggedById1 && id !== evaluateeId1 && !alreadyAssigned1.has(id))
    ),
  ];

  if (candidates1.length > 0) {
    // Pick least-loaded candidate
    const pendingCount = (id: string) =>
      allEvals.filter((e) => e.evaluator === id && e.status === "pending").length;
    const replacementId = candidates1.reduce((best, id) =>
      pendingCount(id) < pendingCount(best) ? id : best
    );

    await ReviewerFlag.create({
      evaluation:   evalToReassign._id,
      flaggedBy:    flaggedById1,
      reassignedTo: replacementId,
      reason:       "I cannot read the handwriting on Q3 and I'm unsure how to apply the rubric.",
      status:       "reassigned",
      resolvedAt:   new Date(),
    });
    await Evaluation.findByIdAndUpdate(evalToReassign._id, { flagged: true });
    await Evaluation.create({
      exam:      exam._id,
      evaluator: replacementId,
      evaluatee: evaluateeId1,
      marks:     [],
      feedback:  "",
      status:    "pending",
      flagged:   false,
    });
    console.log(`✅ Flag 1: ${flaggedById1} flagged → reassigned to ${replacementId}`);
  }

  // Flag 2: no_one_available
  await ReviewerFlag.create({
    evaluation: evalNoOne._id,
    flaggedBy:  evalNoOne.evaluator.toString(),
    reason:     "The answer uses a technique not covered in class. I'm not qualified to grade it.",
    status:     "no_one_available",
  });
  console.log(`✅ Flag 2: ${evalNoOne.evaluator} flagged → no_one_available (TA needed)`);

  // ── 6. Print summary ────────────────────────────────────────────────────
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log(`DEMO SEED COMPLETE — Login credentials (password: ${DEMO_PASSWORD})`);
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  students.forEach((s) => console.log(`  ${(s as any).name.padEnd(14)} → ${(s as any).email}`));
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  await mongoose.disconnect();
}

seed().catch((e) => {
  console.error(e);
  process.exit(1);
});
