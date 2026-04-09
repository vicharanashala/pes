import dotenv from "dotenv";
import mongoose from "mongoose";
import connectDB from "../config/db.ts";
import { clearDashboardSeedData, seedDatabase } from "../seed/seedData.ts";

dotenv.config();

const resetDashboardSeed = async () => {
  try {
    await connectDB();
    await clearDashboardSeedData();
    await seedDatabase();
    console.log("Admin dashboard demo data reset and reseeded successfully.");
  } catch (error) {
    console.error("Failed to reset admin dashboard demo data:", error);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

resetDashboardSeed();
