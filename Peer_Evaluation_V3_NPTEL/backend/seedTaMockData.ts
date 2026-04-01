import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";

import { User } from "./src/models/User.ts";
import { Course } from "./src/models/Course.ts";
import { Batch } from "./src/models/Batch.ts";
import { Exam } from "./src/models/Exam.ts";
import { Submission } from "./src/models/Submission.ts";
import { Evaluation } from "./src/models/Evaluation.ts";

dotenv.config();

const MONGO_URI = process.env.MONGO_URI || "";

const run = async () => {
  try {
    await mongoose.connect(MONGO_URI);
    console.log("Connected to MongoDB");

    // Clear old data for this mock script if wanted, but better to just add new
    console.log("Creating Teacher...");
    const teacherPass = await bcrypt.hash("password123", 10);
    const mockTeacher = await User.create({
      name: "Mock TA Teacher",
      email: `mock.teacher.${Date.now()}@example.com`,
      password: teacherPass,
      role: "teacher"
    });

    console.log("Creating Course...");
    const mockCourse = await Course.create({
      name: "Mock TA Recommendations 101",
      description: "Testing TA Rec Module",
      instructor: mockTeacher._id
    });

    console.log("Creating Students...");
    const studentPass = await bcrypt.hash("pass123", 10);
    const students = await User.insertMany([
      { name: "Alice (Accurate Grader, High Marks)", email: `alice.${Date.now()}@test.com`, password: studentPass, role: "student", enrolledCourses: [mockCourse._id] },
      { name: "Bob (Harsh Grader, High Marks)", email: `bob.${Date.now()}@test.com`, password: studentPass, role: "student", enrolledCourses: [mockCourse._id] },
      { name: "Charlie (Lenient Grader, Low Marks)", email: `charlie.${Date.now()}@test.com`, password: studentPass, role: "student", enrolledCourses: [mockCourse._id] },
      { name: "Dave (Accurate Grader, Low Marks)", email: `dave.${Date.now()}@test.com`, password: studentPass, role: "student", enrolledCourses: [mockCourse._id] }
    ]);

    console.log("Creating Batch...");
    const mockBatch = await Batch.create({
      name: "TA Testing Batch A",
      course: mockCourse._id,
      instructor: mockTeacher._id,
      students: students.map(s => s._id)
    });

    console.log("Creating Exam...");
    const mockExam = await Exam.create({
      title: "TA Midterm Exam",
      course: mockCourse._id,
      batch: mockBatch._id,
      startTime: new Date(Date.now() - 100000),
      endTime: new Date(Date.now() - 50000),
      numQuestions: 5,
      maxMarks: [20, 20, 20, 20, 20], // Total 100
      createdBy: mockTeacher._id,
      k: 3, // Each student evaluated by 3 others,
      vScoresCalculated: false
    });

    console.log("Creating Submissions...");
    const mockPdfBuffer = Buffer.from("mock pdf content");
    const submissions = [];
    for (const student of students) {
      const sub = await Submission.create({
        student: student._id,
        exam: mockExam._id,
        course: mockCourse._id,
        batch: mockBatch._id,
        answerPdf: mockPdfBuffer,
        answerPdfMimeType: "application/pdf"
      });
      submissions.push(sub);
    }

    console.log("Creating Completed Evaluations...");
    // True/Expected Marks:
    // Alice's submission: 90
    // Bob's submission: 85
    // Charlie's submission: 40
    // Dave's submission: 50
    // Total 5 questions. So marks arrays:
    const expectedMarks = {
      [students[0]._id.toString()]: [18, 18, 18, 18, 18], // 90
      [students[1]._id.toString()]: [17, 17, 17, 17, 17], // 85
      [students[2]._id.toString()]: [8, 8, 8, 8, 8],      // 40
      [students[3]._id.toString()]: [10, 10, 10, 10, 10]  // 50
    };

    // Alice grades accurately
    // Bob grades everyone -5 points per question (harsh)
    // Charlie grades everyone +2 points per question (lenient)
    // Dave grades accurately
    
    const evaluationPromises = [];

    for (let i = 0; i < 4; i++) {
      const evaluator = students[i];
      for (let j = 0; j < 4; j++) {
        if (i === j) continue; // Don't evaluate self
        const evaluatee = students[j];
        
        // Base marks
        let marks = [...expectedMarks[evaluatee._id.toString()]];
        
        if (i === 1) { // Bob
           marks = marks.map(m => Math.max(0, m - 5));
        } else if (i === 2) { // Charlie
           marks = marks.map(m => Math.min(20, m + 2));
        }
        
        evaluationPromises.push(
          Evaluation.create({
            exam: mockExam._id,
            evaluator: evaluator._id,
            evaluatee: evaluatee._id,
            marks: marks,
            feedback: "Mock feedback from " + evaluator.name,
            status: "completed"
          })
        );
      }
    }
    await Promise.all(evaluationPromises);

    console.log("-----------------------------------------");
    console.log("Mock Data Inserted Successfully!");
    console.log(`Teacher Login: ${mockTeacher.email} | password123`);
    console.log(`Batch ID for testing recommendations API: ${mockBatch._id}`);
    console.log(`Exam ID for testing vScore API: ${mockExam._id}`);
    console.log("-----------------------------------------");

    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
};

run();
