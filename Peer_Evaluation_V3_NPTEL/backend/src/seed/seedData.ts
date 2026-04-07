import { Types } from "mongoose";
import { User, Role } from "../models/User.ts";
import { Evaluation } from "../models/Evaluation.ts";
import { Course } from "../models/Course.ts";
import { Batch } from "../models/Batch.ts";
import { Exam } from "../models/Exam.ts";
import { Submission } from "../models/Submission.ts";
import bcrypt from "bcryptjs";

/**
 * Seeds the database with dummy students and evaluation tasks to test 
 * the Auto-Reassignment and Accountability features.
 * 
 * Simulated Scenario:
 * - 3 active students
 * - Task 1: Overdue task assigned to Student 1 (to trigger the cron job immediately)
 * - Task 2: Pending task assigned to Student 2 (future deadline)
 */
export const seedDatabase = async () => {
  try {
    const studentCount = await User.countDocuments({ role: "student" });
    
    // Only run if the database has no student users yet to prevent duplicating data
    if (studentCount === 0) {
      console.log("🌱 Database is empty. Seeding dummy initial data...");

      const hashedPassword = await bcrypt.hash("password123", 10);

      // 1. Insert Sample Students
      const students = [
        {
          name: "Alice Johnson",
          email: "alice@example.com",
          password: hashedPassword,
          role: "student" as Role,
          enrolledCourses: [],
          reputationScore: 100,
          assignedEvaluationsCount: 1, // Will be adjusted by seeding
          missedDeadlines: 0,
          warnings: 0,
          isRestricted: false,
        },
        {
          name: "Bob Smith",
          email: "bob@example.com",
          password: hashedPassword,
          role: "student" as Role,
          enrolledCourses: [],
          reputationScore: 100,
          assignedEvaluationsCount: 1,
          missedDeadlines: 0,
          warnings: 0,
          isRestricted: false,
        },
        {
          name: "Charlie Brown",
          email: "charlie@example.com",
          password: hashedPassword,
          role: "student" as Role,
          enrolledCourses: [],
          reputationScore: 100,
          assignedEvaluationsCount: 0, // Currently untasked
          missedDeadlines: 0,
          warnings: 0,
          isRestricted: false,
        }
      ];

      const createdUsers = await User.insertMany(students);
      console.log(`✅ Seeded ${createdUsers.length} dummy students.`);

      // Create dummy course and batch to satisfy backend logic requirement
      const admin = await User.create({
        name: "Admin",
        email: "admin@example.com",
        password: hashedPassword,
        role: "admin" as Role,
      });

      const course = await Course.create({
        courseCode: "CS101",
        courseName: "Intro to Computer Science",
        description: "A test course",
        startDate: new Date(),
        endDate: new Date(Date.now() + 8640000000),
        status: "active",
        createdBy: admin._id,
      });

      const batch = await Batch.create({
        course: course._id,
        batchName: "Batch A",
        startDate: new Date(),
        endDate: new Date(Date.now() + 8640000000),
        status: "active",
        createdBy: admin._id,
      });

      const exam = await Exam.create({
        title: "Midterm Evaluation",
        course: course._id,
        batch: batch._id,
        startTime: new Date(Date.now() - 8640000000),
        endTime: new Date(Date.now() + 8640000000),
        numQuestions: 2,
        maxMarks: [10, 10],
        createdBy: admin._id,
        k: 1
      });

      // Dummy submissions so the dashboard can generate paths
      const submission1 = await Submission.create({
        exam: exam._id,
        student: createdUsers[2]._id, // Charlie's paper
        answers: [{ questionIndex: 0, textAnswer: "A" }],
        marksObtained: [0],
        totalMarks: 0,
        pdfBuffer: Buffer.from("test"),
        mimeType: "application/pdf",
        evaluations: []
      });

      const submission2 = await Submission.create({
        exam: exam._id,
        student: createdUsers[0]._id, // Alice's paper
        answers: [{ questionIndex: 0, textAnswer: "B" }],
        marksObtained: [0],
        totalMarks: 0,
        pdfBuffer: Buffer.from("test"),
        mimeType: "application/pdf",
        evaluations: []
      });

      // 2. Insert Sample Evaluation Tasks
      const tasks = [
        {
          exam: exam._id,
          evaluatee: createdUsers[2]._id, // Charlie is being reviewed
          evaluator: createdUsers[0]._id, // Alice is assigned to review
          marks: [],
          status: "pending",
          deadline: new Date(Date.now() - 48 * 60 * 60 * 1000), 
          evaluatorsHistory: [],
          reassignmentCount: 0,
        },
        {
          exam: exam._id,
          evaluatee: createdUsers[0]._id, // Alice is being reviewed
          evaluator: createdUsers[1]._id, // Bob is assigned to review
          marks: [],
          status: "pending",
          // Set deadline to 2 days in the FUTURE
          deadline: new Date(Date.now() + 48 * 60 * 60 * 1000), 
          evaluatorsHistory: [],
          reassignmentCount: 0,
        }
      ];

      const createdTasks = await Evaluation.insertMany(tasks);
      console.log(`✅ Seeded ${createdTasks.length} dummy evaluation tasks.`);
      console.log("🌱 Seeding complete! The cron job should detect Task 1 as overdue shortly.");
    }
  } catch (error) {
    console.error("❌ Seeding error:", error);
  }
};
