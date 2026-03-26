import jwt from "jsonwebtoken";
import { User } from "../models/User.js";

// 🔐 Protect routes (check token)
export const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    // Debug logs
    console.log("Auth Header:", authHeader);

    // Check if token exists
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      console.log("No token provided");
      return res.status(401).json({ message: "Not authorized, no token" });
    }

    // Extract token
    const token = authHeader.split(" ")[1];
    console.log("Token:", token);

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    console.log("Decoded:", decoded);

    // Find user
    const user = await User.findById(decoded.id).select("-password");
    console.log("User from DB:", user);

    if (!user) {
      console.log("User not found in DB");
      return res.status(401).json({ message: "User not found" });
    }

    // Attach user to request
    req.user = user;

    next();
  } catch (err) {
    console.log("JWT ERROR:", err.message);
    return res.status(401).json({ message: "Not authorized, token failed" });
  }
};

// 🔒 Admin or Teacher only access
export const adminOrTeacherOnly = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: "Not authorized" });
  }

  if (req.user.role === "admin" || req.user.role === "teacher") {
    return next();
  }

  return res
    .status(403)
    .json({ message: "Access denied. Admins or Teachers only." });
};