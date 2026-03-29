import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { runMigrations } from "./db/migrate.js";
import { seed } from "./db/seed.js";
import { waitForPostgres } from "./db/wait-for-postgres.js";
import { pool } from "./db/connection.js";
import authRoutes from "./routes/auth.js";
import employeesRoutes from "./routes/employees.js";
import attendanceRoutes from "./routes/attendance.js";
import shiftsRoutes from "./routes/shifts.js";
import leaveRoutes from "./routes/leave.js";
import expensesRoutes from "./routes/expenses.js";
import settingsRoutes from "./routes/settings.js";
import reportsRoutes from "./routes/reports.js";
import dashboardRoutes from "./routes/dashboard.js";
import activityRoutes from "./routes/activity.js";
import filesRoutes from "./routes/files.js";
import notificationsRoutes from "./routes/notifications.js";
import permissionsRoutes from "./routes/permissions.js";
import employeeApproversRoutes from "./routes/employee-approvers.js";
import departmentsRoutes from "./routes/departments.js";
import designationsRoutes from "./routes/designations.js";
import holidaysRoutes from "./routes/holidays.js";
import attendanceReconciliationRoutes from "./routes/attendance-reconciliation.js";
import attendanceCorrectionsRoutes from "./routes/attendanceCorrections.js";
import biometricIntegrationRoutes from "./routes/biometric-integration.js";
import payrollRoutes from "./routes/payroll.js";
import { corsOptions, securityHeaders, errorHandler } from "./middleware/security.js";
import { apiRateLimit } from "./middleware/rateLimit.js";
import { startDailyAttendanceJobs } from "./services/cron.js";

dotenv.config();

// Validate required environment variables
const requiredEnvVars = ["JWT_SECRET", "DB_PASSWORD"];
const missingEnvVars = requiredEnvVars.filter((varName) => !process.env[varName]);

if (missingEnvVars.length > 0 && process.env.NODE_ENV === "production") {
  console.error("❌ Missing required environment variables:", missingEnvVars.join(", "));
  console.error("Please set these variables before starting the server in production.");
  process.exit(1);
}

// Warn about default JWT_SECRET
if (process.env.JWT_SECRET === "your-secret-key-change-in-production" || !process.env.JWT_SECRET) {
  console.warn("⚠️  WARNING: Using default or missing JWT_SECRET. This is insecure for production!");
  console.warn("⚠️  Please set JWT_SECRET environment variable with a strong random string (min 32 characters)");
}

const app = express();
const PORT = Number(process.env.PORT ?? 3001);

// CORS middleware - must be before other middleware
app.use((req, res, next) => {
  // Log all OPTIONS requests (CORS preflight)
  if (req.method === "OPTIONS") {
    console.log(`[CORS] OPTIONS preflight request for: ${req.path}`);
    console.log(`[CORS] Origin: ${req.headers.origin}`);
    console.log(`[CORS] Access-Control-Request-Method: ${req.headers["access-control-request-method"]}`);
    console.log(`[CORS] Access-Control-Request-Headers: ${req.headers["access-control-request-headers"]}`);
  }
  // Log all PUT requests
  if (req.method === "PUT") {
    console.log(`[CORS] PUT request received for: ${req.path}`);
    console.log(`[CORS] Origin: ${req.headers.origin}`);
    console.log(`[CORS] Authorization: ${req.headers.authorization ? "Bearer ***" : "none"}`);
  }
  next();
});

// Middleware
app.use(cors(corsOptions));
app.use(securityHeaders);
app.use(express.json({ limit: "10mb" })); // Limit request body size

// Request logging middleware (for debugging) - Log ALL incoming requests
app.use((req, res, next) => {
  // Log ALL requests to help debug
  console.log(`[${new Date().toISOString()}] [${req.method}] ${req.path} - IP: ${req.ip || req.socket.remoteAddress || "unknown"}`);
  if (req.method === "PUT" || req.method === "OPTIONS" || req.method === "POST") {
    console.log(`[${req.method}] ${req.path} - Headers:`, {
      authorization: req.headers.authorization ? "Bearer ***" : "none",
      "content-type": req.headers["content-type"],
      origin: req.headers.origin,
      "access-control-request-method": req.headers["access-control-request-method"],
      "access-control-request-headers": req.headers["access-control-request-headers"],
    });
    if ((req.method === "PUT" || req.method === "POST") && req.body) {
      console.log(`[${req.method}] ${req.path} - Body:`, req.body);
    }
  }
  next();
});

// Rate limiting for API routes (applied after auth routes which have specific limiters)
app.use("/api", apiRateLimit);

// Health check
app.get("/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "connected" });
  } catch (error) {
    res.status(500).json({ status: "error", database: "disconnected" });
  }
});

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/employees", employeesRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/shifts", shiftsRoutes);
app.use("/api/leave", leaveRoutes);
app.use("/api/expenses", expensesRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/reports", reportsRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/activity", activityRoutes);
app.use("/api/files", filesRoutes);
app.use("/api/notifications", notificationsRoutes);
app.use("/api/permissions", permissionsRoutes);
app.use("/api/employee-approvers", employeeApproversRoutes);
app.use("/api/departments", departmentsRoutes);
app.use("/api/designations", designationsRoutes);
app.use("/api/holidays", holidaysRoutes);
app.use("/api/attendance-reconciliation", attendanceReconciliationRoutes);
app.use("/api/attendance-corrections", attendanceCorrectionsRoutes);
app.use("/api/biometric-integration", biometricIntegrationRoutes);
app.use("/api/payroll", payrollRoutes);
console.log("✅ [SERVER] Attendance corrections routes registered at /api/attendance-corrections");

// Debug: Log all unmatched routes
app.use((req, res, next) => {
  if (req.method === "PUT" && req.path.includes("/leave")) {
    console.log(`[UNMATCHED ROUTE] ${req.method} ${req.path} - This route was not matched by any handler`);
  }
  next();
});

// Error handling middleware (must be last)
app.use(errorHandler);

// Start server
async function startServer() {
  try {
    if (Number.isNaN(PORT) || PORT <= 0) {
      throw new Error(`Invalid PORT value: ${process.env.PORT}`);
    }
    // Wait for PostgreSQL to be ready (useful in Docker)
    if (process.env.WAIT_FOR_DB !== "false") {
      await waitForPostgres();
    }

    // Run migrations on startup
    console.log("Running database migrations...");
    await runMigrations();
    console.log("Migrations completed successfully!");

    // Optionally seed database (set SEED_DB=true in .env to enable)
    if (process.env.SEED_DB === "true") {
      console.log("\n🌱 Seeding database...");
      await seed();
      console.log("Seeding completed!\n");
    }

    // Start daily cron jobs for attendance automation
    if (process.env.DISABLE_CRON !== "true") {
      startDailyAttendanceJobs();
    } else {
      console.log("⚠️  Cron jobs disabled (DISABLE_CRON=true)");
    }

    // Start server
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`🚀 Server running on http://0.0.0.0:${PORT}`);
      console.log(`📊 Health check: http://localhost:${PORT}/health`);
      if (process.env.SEED_DB !== "true") {
        console.log(`\n💡 Tip: Set SEED_DB=true in .env to auto-seed on startup`);
      }
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
}

startServer();
