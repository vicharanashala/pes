import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { User } from './src/models/User.js';
import { Course } from './src/models/Course.js';
import { Batch } from './src/models/Batch.js';

dotenv.config();

const MONGO_URI = process.env.MONGO_URI;

if (!MONGO_URI) {
  console.error("MONGO_URI is missing from .env");
  process.exit(1);
}

const runSeed = async () => {
  try {
    await mongoose.connect(MONGO_URI);
    console.log("Connected to MongoDB for seeding...");

    const passwordHash = await bcrypt.hash('password', 10);

    // Seed Users
    const admin = await User.findOneAndUpdate(
      { email: 'admin@pes.com' },
      { name: 'Admin User', email: 'admin@pes.com', password: passwordHash, role: 'admin' },
      { upsert: true, new: true }
    );

    const teacher = await User.findOneAndUpdate(
      { email: 'teacher@pes.com' },
      { name: 'Professor Smith', email: 'teacher@pes.com', password: passwordHash, role: 'teacher' },
      { upsert: true, new: true }
    );

    const student1 = await User.findOneAndUpdate(
      { email: 'student1@pes.com' },
      { name: 'Alice Student', email: 'student1@pes.com', password: passwordHash, role: 'student' },
      { upsert: true, new: true }
    );

    const student2 = await User.findOneAndUpdate(
      { email: 'student2@pes.com' },
      { name: 'Bob Student', email: 'student2@pes.com', password: passwordHash, role: 'student' },
      { upsert: true, new: true }
    );

    console.log("Users seeded successfully.");

    // Seed Course
    const course = await Course.findOneAndUpdate(
      { code: 'CS101' },
      { name: 'Intro to Peer Evaluation', code: 'CS101', startDate: new Date(), endDate: new Date(Date.now() + 10000000000) },
      { upsert: true, new: true }
    );

    console.log("Course seeded successfully.");

    // Seed Batch
    await Batch.findOneAndUpdate(
      { name: 'Fall 2026 CS101' },
      { name: 'Fall 2026 CS101', course: course._id, instructor: teacher._id, students: [student1._id, student2._id] },
      { upsert: true, new: true }
    );

    console.log("Batch seeded successfully.");
    console.log("-----------------------------------------");
    console.log("Data generated:");
    console.log("Emails: admin@pes.com, teacher@pes.com, student1@pes.com, student2@pes.com");
    console.log("Password for all users: 'password'");
    console.log("-----------------------------------------");

    await mongoose.disconnect();
    console.log("Disconnected. Seeding complete.");
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
};

runSeed();
