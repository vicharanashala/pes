import dotenv from "dotenv";
import mongoose from "mongoose";

dotenv.config();

const { Schema, Types } = mongoose;

const userSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: {
      type: String,
      enum: ["admin", "teacher", "ta", "student"],
      required: true,
    },
    enrolledCourses: [{ type: Schema.Types.ObjectId, ref: "Course" }],
    reputationScore: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const courseSchema = new Schema(
  {
    name: { type: String, required: true },
    code: { type: String, required: true, unique: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    evaluationDeadline: { type: Date },
    ta: [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true }
);

const batchSchema = new Schema(
  {
    name: { type: String, required: true },
    course: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    instructor: { type: Schema.Types.ObjectId, ref: "User", required: true },
    students: [{ type: Schema.Types.ObjectId, ref: "User" }],
    ta: [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true }
);

const examSchema = new Schema(
  {
    title: { type: String, required: true },
    course: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    batch: { type: Schema.Types.ObjectId, ref: "Batch", required: true },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    numQuestions: { type: Number, required: true },
    maxMarks: { type: [Number], required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    k: { type: Number, required: true },
  },
  { timestamps: true }
);

const submissionSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: "User", required: true },
    exam: { type: Schema.Types.ObjectId, ref: "Exam", required: true },
    course: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    batch: { type: Schema.Types.ObjectId, ref: "Batch", required: true },
    answerPdf: { type: Buffer, required: true },
    answerPdfMimeType: { type: String, required: true },
    submittedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

submissionSchema.index({ student: 1, exam: 1 }, { unique: true });

const evaluationSchema = new Schema(
  {
    exam: { type: Schema.Types.ObjectId, ref: "Exam", required: true },
    evaluator: { type: Schema.Types.ObjectId, ref: "User", required: true },
    evaluatee: { type: Schema.Types.ObjectId, ref: "User", required: true },
    marks: [{ type: Number, required: true }],
    feedback: { type: String },
    status: {
      type: String,
      enum: ["pending", "completed"],
      default: "pending",
    },
    flagged: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const User = mongoose.models.User || mongoose.model("User", userSchema);
const Course = mongoose.models.Course || mongoose.model("Course", courseSchema);
const Batch = mongoose.models.Batch || mongoose.model("Batch", batchSchema);
const Exam = mongoose.models.Exam || mongoose.model("Exam", examSchema);
const Submission =
  mongoose.models.Submission || mongoose.model("Submission", submissionSchema);
const Evaluation =
  mongoose.models.Evaluation || mongoose.model("Evaluation", evaluationSchema);

async function seedPeerEvaluationData() {
  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri) {
    throw new Error("MONGO_URI is not defined in environment variables");
  }

  await mongoose.connect(mongoUri);
  console.log("Connected to MongoDB");

  const now = new Date();
  const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const thirtyDaysLater = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const studentAEmail = "student.a.peertest@example.com";
  const studentBEmail = "student.b.peertest@example.com";
  const courseCode = "PEER-EVAL-TEST-COURSE";

  const existingUsers = await User.find({
    email: { $in: [studentAEmail, studentBEmail] },
  }).select("_id");

  const existingUserIds = existingUsers.map((u) => u._id);

  if (existingUserIds.length > 0) {
    await Evaluation.deleteMany({
      $or: [
        { evaluator: { $in: existingUserIds } },
        { evaluatee: { $in: existingUserIds } },
      ],
    });
    await Submission.deleteMany({ student: { $in: existingUserIds } });
  }

  await Exam.deleteMany({ title: "Peer Eval Test Exam" });
  await Batch.deleteMany({ name: "Peer Eval Test Batch" });
  await Course.deleteMany({ code: courseCode });
  await User.deleteMany({ email: { $in: [studentAEmail, studentBEmail] } });

  const course = await Course.create({
    name: "Peer Evaluation Test Course",
    code: courseCode,
    startDate: thirtyDaysAgo,
    endDate: thirtyDaysLater,
    evaluationDeadline: thirtyDaysFromNow,
    ta: [],
  });

  const studentA = await User.create({
    name: "Student A",
    email: studentAEmail,
    password: "test1234",
    role: "student",
    enrolledCourses: [course._id],
    reputationScore: 0,
  });

  const studentB = await User.create({
    name: "Student B",
    email: studentBEmail,
    password: "test1234",
    role: "student",
    enrolledCourses: [course._id],
    reputationScore: 0,
  });

  const batch = await Batch.create({
    name: "Peer Eval Test Batch",
    course: course._id,
    instructor: studentA._id,
    students: [studentA._id, studentB._id],
    ta: [],
  });

  const exam = await Exam.create({
    title: "Peer Eval Test Exam",
    course: course._id,
    batch: batch._id,
    startTime: thirtyDaysAgo,
    endTime: now,
    numQuestions: 3,
    maxMarks: [10, 10, 10],
    createdBy: studentA._id,
    k: 1,
  });

  const submission = await Submission.create({
    student: studentB._id,
    exam: exam._id,
    course: course._id,
    batch: batch._id,
    answerPdf: Buffer.from("Peer evaluation test submission"),
    answerPdfMimeType: "application/pdf",
    submittedAt: now,
  });

  const evaluation = await Evaluation.create({
    exam: exam._id,
    evaluator: studentA._id,
    evaluatee: studentB._id,
    marks: [0, 0, 0],
    feedback: "",
    status: "pending",
    flagged: false,
  });

  const insertedIds = {
    userStudentAId: studentA._id.toString(),
    userStudentBId: studentB._id.toString(),
    courseId: course._id.toString(),
    batchId: batch._id.toString(),
    examId: exam._id.toString(),
    submissionId: submission._id.toString(),
    evaluationId: evaluation._id.toString(),
  };

  console.log("Inserted IDs:");
  console.log(JSON.stringify(insertedIds, null, 2));
}

seedPeerEvaluationData()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
    console.log("Disconnected from MongoDB");
  });
