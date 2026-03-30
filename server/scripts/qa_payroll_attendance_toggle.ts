// @ts-nocheck
import dotenv from "dotenv";
import pg from "pg";
import jwt from "jsonwebtoken";

dotenv.config();

const base = "http://127.0.0.1:3001/api";
const { Pool } = pg;
const pool = new Pool({
  host: process.env.DB_HOST || "localhost",
  port: parseInt(process.env.DB_PORT || "5432"),
  database: process.env.DB_NAME || "workforce",
  user: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD || "",
});

const report = [];
const add = (test, ok, details) => report.push({ test, ok, details });

// Admin auth
const adminUserResult = await pool.query(
  "SELECT id, email FROM users WHERE role = 'admin' ORDER BY created_at ASC LIMIT 1"
);
if (adminUserResult.rows.length === 0) {
  throw new Error("No admin user found in DB");
}
const admin = adminUserResult.rows[0];
const token = jwt.sign(
  { userId: admin.id, email: admin.email, emailVerified: true },
  process.env.JWT_SECRET,
  { expiresIn: "1h" }
);
const api = async (path, options = {}) => {
  const res = await fetch(base + path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let body;
  try { body = JSON.parse(text); } catch { body = text; }
  return { status: res.status, body };
};

// Create a run with includeAttendance=false
const title = `QA Run ${Date.now()}`;
const today = new Date();
const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1)).toISOString().slice(0,10);
const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth()+1, 0)).toISOString().slice(0,10);
const payload = {
  title,
  frequency: "monthly",
  pay_period_start: start,
  pay_period_end: end,
  pay_date: end,
  notes: "QA attendance toggle (disabled)",
  includeAttendance: false,
};
const created = await api("/payroll/runs", { method: "POST", body: JSON.stringify(payload) });
add("Create run (attendance disabled)", created.status === 201 && created.body?.include_attendance === false, { status: created.status, include_attendance: created.body?.include_attendance });

// Fetch items and validate no attendance fields populated
if (created.status === 201 && created.body?.id) {
  const runId = created.body.id;
  const items = await api(`/payroll/runs/${runId}/items`);
  const ok = items.status === 200 && Array.isArray(items.body) && items.body.every((it: any) =>
    it.working_days == null &&
    it.present_days == null &&
    (it.overtime_hours == null || Number(it.overtime_hours) === 0) &&
    (it.overtime_earnings == null || Number(it.overtime_earnings) === 0) &&
    (it.leave_deductions == null || Number(it.leave_deductions) === 0)
  );
  add("Run items (attendance disabled path has no attendance fields)", ok, { status: items.status, count: Array.isArray(items.body) ? items.body.length : null });
}

const passed = report.filter(r => r.ok).length;
const failed = report.filter(r => !r.ok).length;
console.log(JSON.stringify({ passed, failed, total: report.length, report }, null, 2));

await pool.end();
if (failed > 0) process.exit(1);

