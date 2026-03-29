import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { pool } from "../db/connection.js";

export interface AuthRequest extends Request {
  userId?: string;
  user?: {
    id: string;
    email: string;
    full_name?: string;
    role: string;
  };
}

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const cookieHeader = req.headers.cookie || "";
    const cookieToken = cookieHeader
      .split(";")
      .map((v) => v.trim())
      .find((v) => v.startsWith("auth_token="))
      ?.split("=")[1];
    const token = req.headers.authorization?.replace("Bearer ", "") || cookieToken;

    if (!token) {
      return res.status(401).json({ error: "No token provided" });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret || secret === "your-secret-key-change-in-production") {
      console.error("JWT_SECRET is not set or using default value. This is insecure!");
      return res.status(500).json({ error: "Server configuration error" });
    }
    const decoded = jwt.verify(token, secret) as { userId: string; email: string };

    // Verify user still exists in database (important after database reseed)
    const userResult = await pool.query(
      "SELECT id, email, full_name, role FROM users WHERE id = $1",
      [decoded.userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({ error: "User not found - please login again" });
    }

    const user = userResult.rows[0];
    req.userId = user.id;
    req.user = {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role || "employee",
    };

    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({ error: "Invalid token" });
    }
    console.error("Authentication error:", error);
    return res.status(401).json({ error: "Authentication failed" });
  }
};
