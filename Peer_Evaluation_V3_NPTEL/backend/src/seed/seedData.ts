import { Types } from "mongoose";
import { User, Role } from "../models/User.ts";
import { Evaluation } from "../models/Evaluation.ts";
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

      const dummyExamId = new Types.ObjectId(); // Create a mock exam reference

      // 2. Insert Sample Evaluation Tasks
      const tasks = [
        {
          exam: dummyExamId,
          evaluatee: createdUsers[2]._id, // Charlie is being reviewed
          evaluator: createdUsers[0]._id, // Alice is assigned to review
          marks: [],
          status: "pending",
          // Set deadline to 2 days AGO to immediately trigger the Auto-reassignment scheduler:
          deadline: new Date(Date.now() - 48 * 60 * 60 * 1000), 
          evaluatorsHistory: [],
          reassignmentCount: 0,
        },
        {
          exam: dummyExamId,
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
