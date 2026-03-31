import express from "express";
import dotenv from "dotenv";
import path from "path";
import cors from "cors";
import { connectDB } from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import teachRoutes from "./routes/teachRoutes.js";
import taRoutes from "./routes/taRoutes.js";
import studentRoutes from "./routes/studentRoutes.js";
import { fileURLToPath } from "url";
import sendEmail from "./utils/sendEmail.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// ✅ DEBUG (to confirm correct file runs)
console.log("🔥 SERVER FILE LOADED 🔥");

// ✅ TEST ROUTE (KEEP THIS AT TOP)
app.get("/test-email", async (req, res) => {
  try {
    await sendEmail(
      process.env.EMAIL_USER,
      "Test Email",
      "<h1>Hello from Backend</h1>"
    );

    res.send("Email sent ✅");
  } catch (err) {
    console.error("Test email error:", err);
    res.send("Email failed ❌");
  }
});

// CORS setup
app.use(
  cors({
    origin: "http://localhost:5173",
    credentials: true,
  })
);

// Middleware
app.use(express.json());

// Fix for __dirname in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Static folder
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Default route
app.get("/", (req, res) => {
  res.send("API is running...");
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/teacher", teachRoutes);
app.use("/api/ta", taRoutes);
app.use("/api/student", studentRoutes);

// Start server
const startServer = async () => {
  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`Server is running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Database connection failed:", error.message);
    process.exit(1);
  }
};

startServer();