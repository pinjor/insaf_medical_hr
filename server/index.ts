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
import iclockRoutes from "./routes/iclock.js";
import PDFDocument from "pdfkit";
import { authenticate } from "./middleware/auth.js";
import { requireManagerOrAdmin } from "./middleware/authorize.js";
import { corsOptions, securityHeaders, errorHandler } from "./middleware/security.js";
import { apiRateLimit } from "./middleware/rateLimit.js";
import { startDailyAttendanceJobs, startZKImportBridge } from "./services/cron.js";

dotenv.config();

// Bangladesh business time for cron, logging, and Date interpretation (override with TZ= in production if needed).
if (!process.env.TZ) {
  process.env.TZ = "Asia/Dhaka";
}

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

// Rate limiting for API routes (exclude auth routes which have their own specific limiters)
app.use("/api", (req, res, next) => {
  if (req.path.startsWith("/auth")) return next();
  return apiRateLimit(req, res, next);
});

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
// ZKTeco device push endpoints (outside /api, plaintext)
app.use("/iclock", iclockRoutes);
console.log("✅ [SERVER] Attendance corrections routes registered at /api/attendance-corrections");

// Dev-only hotfix fallback routes. Production must use canonical router handlers.
if (process.env.NODE_ENV !== "production") {
  app.post("/api/payroll/runs/:id/delete", authenticate, requireManagerOrAdmin, async (req, res) => {
    try {
      const runId = req.params.id;
      await pool.query("BEGIN");
      await pool.query("DELETE FROM payslips WHERE payroll_run_id = $1", [runId]);
      await pool.query("DELETE FROM payroll_run_items WHERE payroll_run_id = $1", [runId]);
      const del = await pool.query("DELETE FROM payroll_runs WHERE id = $1 RETURNING id", [runId]);
      await pool.query("COMMIT");
      if (del.rows.length === 0) return res.status(404).json({ error: "Run not found" });
      res.json({ deleted: true });
    } catch (error: any) {
      try { await pool.query("ROLLBACK"); } catch {}
      res.status(500).json({ error: error?.message || "Failed to delete payroll run" });
    }
  });
  app.delete("/api/payroll/runs/:id", authenticate, requireManagerOrAdmin, async (req, res) => {
    try {
      const runId = req.params.id;
      await pool.query("BEGIN");
      await pool.query("DELETE FROM payslips WHERE payroll_run_id = $1", [runId]);
      await pool.query("DELETE FROM payroll_run_items WHERE payroll_run_id = $1", [runId]);
      const del = await pool.query("DELETE FROM payroll_runs WHERE id = $1 RETURNING id", [runId]);
      await pool.query("COMMIT");
      if (del.rows.length === 0) return res.status(404).json({ error: "Run not found" });
      res.json({ deleted: true });
    } catch (error: any) {
      try { await pool.query("ROLLBACK"); } catch {}
      res.status(500).json({ error: error?.message || "Failed to delete payroll run" });
    }
  });
  app.post("/api/payroll/runs/:id/generate-payslips", authenticate, requireManagerOrAdmin, async (req, res) => {
    try {
      const runId = req.params.id;
      const force =
        String(req.query.force || (req as any).body?.force || "").toLowerCase() === "true" ||
        (req as any).body?.force === true;

      await pool.query("BEGIN");

      if (force) {
        await pool.query("DELETE FROM payslips WHERE payroll_run_id = $1", [runId]);
      }

      const itemsRes = await pool.query(
        `SELECT pri.*, pr.pay_period_start, pr.pay_period_end, pr.pay_date
         FROM payroll_run_items pri
         JOIN payroll_runs pr ON pr.id = pri.payroll_run_id
         WHERE pri.payroll_run_id = $1`,
        [runId]
      );

      const generated: string[] = [];
      for (const it of itemsRes.rows) {
        const exists = await pool.query("SELECT id FROM payslips WHERE payroll_run_item_id = $1 LIMIT 1", [it.id]);
        if (exists.rows.length > 0) continue;

        const ym = String(it.pay_date).slice(0, 7).replace("-", "");
        const payslipNumber = `PS-${ym}-${String(it.payroll_run_id).slice(0, 8)}-${String(it.id).slice(-4).padStart(4, "0")}`;

        const ins = await pool.query(
          `INSERT INTO payslips
           (payslip_number, payroll_run_id, payroll_run_item_id, employee_id, pay_period_start, pay_period_end, pay_date, gross_pay, deductions_total, net_pay, status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'generated')
           RETURNING id`,
          [
            payslipNumber,
            it.payroll_run_id,
            it.id,
            it.employee_id,
            it.pay_period_start,
            it.pay_period_end,
            it.pay_date,
            it.gross_pay,
            it.deductions_total,
            it.net_pay,
          ]
        );
        generated.push(ins.rows[0].id);
      }

      await pool.query("COMMIT");
      res.json({ generated: generated.length, payslip_ids: generated });
    } catch (error: any) {
      try { await pool.query("ROLLBACK"); } catch {}
      res.status(500).json({ error: error?.message || "Failed to generate payslips" });
    }
  });
  app.get("/api/payroll/runs/:id/pdf", authenticate, requireManagerOrAdmin, async (req, res) => {
    try {
      const includeAttendance =
        String(req.query.includeAttendance || "").toLowerCase() === "true";
      const runId = req.params.id;
      const runRes = await pool.query("SELECT * FROM payroll_runs WHERE id = $1 LIMIT 1", [runId]);
      if (runRes.rows.length === 0) return res.status(404).json({ error: "Payroll run not found" });
      const run = runRes.rows[0];
      const itemsRes = await pool.query(
        `SELECT pri.*, e.full_name, e.employee_id
         FROM payroll_run_items pri
         JOIN employees e ON e.id = pri.employee_id
         WHERE pri.payroll_run_id = $1
         ORDER BY e.full_name ASC`,
        [runId]
      );

      const money = (n: any) =>
        new Intl.NumberFormat("en-BD", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number(n || 0));
      const fmtDate = (v: any) => (v ? String(v).slice(0, 10) : "-");

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Cache-Control", "no-store, max-age=0");
      res.setHeader("Content-Disposition", `attachment; filename="payroll-run-${String(run.id).slice(0, 8)}.pdf"`);

      const doc = new PDFDocument({ margin: 30, size: "A4" });
      doc.pipe(res);
      const startX = doc.page.margins.left;
      const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
      const headerY = doc.y;
      doc.save().fillColor("#0b5ed7").roundedRect(startX, headerY, pageWidth, 34, 6).fill().restore();
      doc.fontSize(17).fillColor("#fff").text("Payroll Run Report", startX, headerY + 10, { width: pageWidth, align: "center" });
      const subY = headerY + 40;
      doc.fontSize(11).fillColor("#1f2937").text(String(run.title || "-"), startX, subY, { width: pageWidth, align: "center" });
      const metaY = subY + 16;
      doc.save().fillColor("#f3f7ff").roundedRect(startX, metaY, pageWidth, 24, 4).fill().restore();
      doc.strokeColor("#c7d7ff").lineWidth(1).roundedRect(startX, metaY, pageWidth, 24, 4).stroke();
      doc.fontSize(9).fillColor("#334155").text(
        `Pay Period: ${fmtDate(run.pay_period_start)} - ${fmtDate(run.pay_period_end)}   |   Pay Date: ${fmtDate(run.pay_date)}   |   Status: ${String(run.status || "-")}`,
        startX + 8,
        metaY + 8,
        { width: pageWidth - 16, align: "center" }
      );

      let cols = includeAttendance
        ? [
            { key: "idx", label: "Sl", w: 24 },
            { key: "emp", label: "Employee", w: 98 },
            { key: "basic", label: "Basic", w: 58 },
            { key: "earn", label: "Earnings", w: 58 },
            { key: "ded", label: "Ded.", w: 58 },
            { key: "wd", label: "W.Days", w: 56 },
            { key: "pd", label: "Present", w: 52 },
            { key: "leave", label: "Leave Ded.", w: 62 },
            { key: "gross", label: "Gross", w: 56 },
            { key: "net", label: "Net", w: 56 },
          ]
        : [
            { key: "idx", label: "Sl", w: 28 },
            { key: "emp", label: "Employee", w: 132 },
            { key: "basic", label: "Basic", w: 72 },
            { key: "earn", label: "Earnings", w: 72 },
            { key: "ded", label: "Deductions", w: 78 },
            { key: "gross", label: "Gross", w: 72 },
            { key: "net", label: "Net", w: 72 },
          ];
      const totalW = cols.reduce((s, c) => s + c.w, 0);
      if (totalW > pageWidth) {
        const scale = pageWidth / totalW;
        cols = cols.map((c) => ({ ...c, w: Math.max(20, Math.floor(c.w * scale)) }));
        const drift = pageWidth - cols.reduce((s, c) => s + c.w, 0);
        cols[cols.length - 1].w += drift;
      }
      const rowH = 20;
      const drawHeader = (y: number) => {
        let x = startX;
        cols.forEach((c) => {
          doc.save().fillColor("#f1f1f1").rect(x, y, c.w, rowH).fill().restore();
          doc.strokeColor("#000").lineWidth(1).rect(x, y, c.w, rowH).stroke();
          doc.fontSize(includeAttendance ? 8 : 9).fillColor("#000").text(c.label, x + 4, y + 6, {
            width: c.w - 8,
            align: c.key === "emp" ? "left" : "right",
            lineBreak: false,
          });
          x += c.w;
        });
      };
      const drawRow = (y: number, i: number, it: any) => {
        const values: Record<string, string> = {
          idx: String(i + 1),
          emp: String(it.full_name || it.employee_id || "-"),
          basic: money(it.basic_salary),
          earn: money(it.earnings_total),
          ded: money(it.deductions_total),
          wd: String(it.working_days ?? "-"),
          pd: String(it.present_days ?? "-"),
          leave: money(it.leave_deductions || 0),
          gross: money(it.gross_pay),
          net: money(it.net_pay),
        };
        let x = startX;
        cols.forEach((c) => {
          doc.strokeColor("#000").lineWidth(1).rect(x, y, c.w, rowH).stroke();
          doc.fontSize(9).fillColor("#111").text(values[c.key], x + 4, y + 6, { width: c.w - 8, align: c.key === "emp" ? "left" : "right" });
          x += c.w;
        });
      };

      let y = metaY + 34;
      drawHeader(y);
      y += rowH;
      let totalGross = 0, totalNet = 0, totalDed = 0;
      (itemsRes.rows || []).forEach((it: any, i: number) => {
        if (y + rowH > doc.page.height - 60) {
          doc.addPage(); y = doc.page.margins.top; drawHeader(y); y += rowH;
        }
        drawRow(y, i, it);
        y += rowH;
        totalGross += Number(it.gross_pay || 0);
        totalNet += Number(it.net_pay || 0);
        totalDed += Number(it.deductions_total || 0);
      });

      if (y + rowH > doc.page.height - 40) { doc.addPage(); y = doc.page.margins.top; drawHeader(y); y += rowH; }
      drawRow(y, 0, { full_name: "Total", basic_salary: "", earnings_total: "", deductions_total: totalDed, gross_pay: totalGross, net_pay: totalNet });
      const footerY = doc.page.height - doc.page.margins.bottom - 10;
      doc.fontSize(8).fillColor("#6b7280").text("Powered by Inovasi Tech Pvt. Ltd.", startX, footerY, {
        width: pageWidth,
        align: "right",
      });
      doc.end();
    } catch (error: any) {
      if (!res.headersSent) res.status(500).json({ error: error?.message || "Failed to export run PDF" });
    }
  });
}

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
      // Optional minute-based bridge from ZKTeco Time.NET -> app pipeline
      startZKImportBridge();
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
