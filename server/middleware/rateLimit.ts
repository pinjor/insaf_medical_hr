import { Request, Response, NextFunction } from "express";
import { pool } from "../db/connection.js";

/**
 * Simple in-memory rate limiting middleware
 * For production, consider using redis-based rate limiting
 */

export interface RateLimitOptions {
  windowMs: number; // Time window in milliseconds
  max: number; // Maximum number of requests
  message?: string;
  keyGenerator?: (req: Request) => string;
}

export const rateLimit = (options: RateLimitOptions) => {
  const { windowMs, max, message = "Too many requests, please try again later", keyGenerator } = options;

  return async (req: Request, res: Response, next: NextFunction) => {
    const key = keyGenerator 
      ? keyGenerator(req)
      : req.ip || req.socket.remoteAddress || "unknown";

    try {
      const result = await pool.query(
        `INSERT INTO rate_limit_counters (key, count, reset_time)
         VALUES ($1, 1, NOW() + ($2 || ' milliseconds')::interval)
         ON CONFLICT (key) DO UPDATE
         SET count = CASE
               WHEN rate_limit_counters.reset_time < NOW() THEN 1
               ELSE rate_limit_counters.count + 1
             END,
             reset_time = CASE
               WHEN rate_limit_counters.reset_time < NOW() THEN NOW() + ($2 || ' milliseconds')::interval
               ELSE rate_limit_counters.reset_time
             END
         RETURNING count, GREATEST(0, EXTRACT(EPOCH FROM (reset_time - NOW()))::int) AS retry_after`,
        [key, windowMs.toString()]
      );

      const record = result.rows[0];
      if (record.count > max) {
        res.setHeader("Retry-After", String(record.retry_after));
        return res.status(429).json({
          error: message,
          retryAfter: record.retry_after,
        });
      }
      next();
    } catch (error) {
      console.error("Rate limiter error:", error);
      // Fail-open to avoid taking down APIs because of rate limit storage issues.
      next();
    }
  };
};

// Pre-configured rate limiters
export const loginRateLimit = rateLimit({
  // In development, allow more retries to avoid local lockout during testing.
  windowMs: process.env.NODE_ENV === "production" ? 15 * 60 * 1000 : 5 * 60 * 1000,
  max: process.env.NODE_ENV === "production" ? 5 : 20,
  message: "Too many login attempts. Please try again later.",
  keyGenerator: (req) => {
    // Track by both IP and email for better security
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const email = req.body?.email || "unknown";
    return `login:ip:${ip}:email:${email}`;
  },
});

export const registerRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3, // 3 registrations per hour
  message: "Too many registration attempts. Please try again later.",
  keyGenerator: (req) => {
    // Track by IP address
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    return `register:ip:${ip}`;
  },
});

export const passwordResetRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3, // 3 requests per hour
  message: "Too many password reset requests. Please try again later.",
  keyGenerator: (req) => {
    // Track by both IP and email
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const email = req.body?.email || "unknown";
    return `password-reset:ip:${ip}:email:${email}`;
  },
});

export const apiRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200, // 200 requests per 15 minutes (increased to handle React Query refetching)
  message: "Too many API requests. Please slow down.",
  keyGenerator: (req) => {
    // Track by both user ID and IP address
    const userId = (req as any).userId || "anonymous";
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    return `api:user:${userId}:ip:${ip}:path:${req.path}`;
  },
});
