import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import dotenv from "dotenv";

// Load env variables FIRST
dotenv.config();

// Routes
import studentRoutes from "./routes/student/student.routes.ts";
import taRoutes from "./routes/ta/ta.routes.ts";
import teacherRoutes from "./routes/teacher/teacher.routes.ts";
import authRoutes from "./routes/authorization/auth.routes.ts";
import adminRoutes from "./routes/admin/admin.routes.ts";
import dashboardRoutes from "./routes/admin/dashboard.ts";

// DB + Scheduler + Seed
import connectDB from "./config/db.ts";
import { initScheduler } from "./jobs/scheduler.ts";
import { seedDatabase } from "./seed/seedData.ts";

// Models (important for Mongoose)
import "./models/Course.ts";
import "./models/Batch.ts";
import "./models/Exam.ts";
import "./models/User.ts";
import "./models/Flag.ts";
import "./models/UIDMap.ts";

const app = express();
const PORT = process.env.PORT || 5000;

// CORS config
const corsOptions = {
  origin: "http://localhost:5173",
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

app.use(cors(corsOptions));

// Handle preflight requests
app.use((req: Request, res: Response, next: NextFunction): void => {
  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }
  next();
});

// Middleware
app.use(express.json());

// Routes
app.use("/api/admin", adminRoutes);
app.use("/api/student", studentRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/ta", taRoutes);
app.use("/api/teacher", teacherRoutes);
app.use("/api/dashboard", dashboardRoutes);

// Global error handler
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.error("❌ Unhandled error:", err);
  res.status(500).json({ error: "Something went wrong on the server." });
});

// 🚀 Start server properly
const startServer = async () => {
  try {
    await connectDB();       // connect DB first
    await seedDatabase();    // seed initial testing data
    initScheduler();         // then start scheduler

    app.listen(PORT, () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
    });

  } catch (error) {
    console.error("❌ Failed to start server:", error);
    process.exit(1);
  }
};

startServer();