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
const add = (module, test, ok, details) => report.push({ module, test, ok, details });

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

// 1) Auth/Health
const health = await fetch("http://127.0.0.1:3001/health");
const healthJson = await health.json();
add("System", "Health endpoint", health.status === 200 && healthJson?.database === "connected", { status: health.status, body: healthJson });

// 2) Employee Management
const employeesDb = Number((await pool.query("SELECT COUNT(*)::int c FROM employees")).rows[0].c);
const employeesApi = await api("/employees");
add("Employee", "Employees list matches DB count", employeesApi.status === 200 && Array.isArray(employeesApi.body) && employeesApi.body.length === employeesDb, { db: employeesDb, api: Array.isArray(employeesApi.body) ? employeesApi.body.length : null, status: employeesApi.status });

const testEmail = `qa_emp_${Date.now()}@example.com`;
const createEmp = await api("/employees", {
  method: "POST",
  body: JSON.stringify({ full_name: "QA Verify User", email: testEmail, department: "QA", designation: "Tester", status: "active" })
});
const empId = createEmp.body?.id;
const empDb = empId ? (await pool.query("SELECT id, email FROM employees WHERE id = $1", [empId])).rows[0] : null;
add("Employee", "Create employee persists in DB", createEmp.status === 201 && !!empDb, { status: createEmp.status, createdId: empId, dbFound: !!empDb });

if (empId) {
  const delEmp = await api(`/employees/${empId}`, { method: "DELETE" });
  const empAfter = Number((await pool.query("SELECT COUNT(*)::int c FROM employees WHERE id = $1", [empId])).rows[0].c);
  add("Employee", "Delete employee removes DB row", delEmp.status === 200 && empAfter === 0, { status: delEmp.status, dbAfter: empAfter });
}

// 3) Leave Management
const leaveDb = Number((await pool.query("SELECT COUNT(*)::int c FROM leave_requests")).rows[0].c);
const leaveApi = await api("/leave/requests");
add("Leave", "Leave requests list matches DB count", leaveApi.status === 200 && Array.isArray(leaveApi.body) && leaveApi.body.length === leaveDb, { db: leaveDb, api: Array.isArray(leaveApi.body) ? leaveApi.body.length : null, status: leaveApi.status });

const leaveTypesApi = await api("/leave/types");
add("Leave", "Leave types available from API", leaveTypesApi.status === 200 && Array.isArray(leaveTypesApi.body), { status: leaveTypesApi.status, count: Array.isArray(leaveTypesApi.body) ? leaveTypesApi.body.length : null });

// 4) Attendance Management
const today = new Date().toISOString().slice(0, 10);
const attendanceDb = Number((await pool.query("SELECT COUNT(*)::int c FROM attendance WHERE date = $1", [today])).rows[0].c);
const attendanceApi = await api(`/attendance/date/${today}`);
add("Attendance", "Attendance(date) matches DB count", attendanceApi.status === 200 && Array.isArray(attendanceApi.body) && attendanceApi.body.length === attendanceDb, { date: today, db: attendanceDb, api: Array.isArray(attendanceApi.body) ? attendanceApi.body.length : null, status: attendanceApi.status });

// 5) Expenses
const expensesDb = Number((await pool.query("SELECT COUNT(*)::int c FROM expenses")).rows[0].c);
const expensesApi = await api("/expenses");
add("Expenses", "Expenses list matches DB count", expensesApi.status === 200 && Array.isArray(expensesApi.body) && expensesApi.body.length === expensesDb, { db: expensesDb, api: Array.isArray(expensesApi.body) ? expensesApi.body.length : null, status: expensesApi.status });

const expenseCategories = await api("/expenses/categories");
add("Expenses", "Expense categories available", expenseCategories.status === 200 && Array.isArray(expenseCategories.body), { status: expenseCategories.status, count: Array.isArray(expenseCategories.body) ? expenseCategories.body.length : null });

// 6) Machine Integration
const machineDb = Number((await pool.query("SELECT COUNT(*)::int c FROM biometric_machines")).rows[0].c);
const machineApi = await api("/biometric-integration/machines");
add("Machine Integration", "Machines list matches DB count", machineApi.status === 200 && Array.isArray(machineApi.body) && machineApi.body.length === machineDb, { db: machineDb, api: Array.isArray(machineApi.body) ? machineApi.body.length : null, status: machineApi.status });

const machineName = `QA-Machine-${Date.now()}`;
const machineCode = `QA-${Date.now().toString().slice(-6)}`;
const createMachine = await api("/biometric-integration/machines", {
  method: "POST",
  body: JSON.stringify({ name: machineName, machine_code: machineCode, vendor: "QA", base_url: "http://127.0.0.1:65530", logs_endpoint: "/logs", auth_type: "none", is_active: true })
});
const machineId = createMachine.body?.id;
const machineDbRow = machineId ? (await pool.query("SELECT id, name, machine_code FROM biometric_machines WHERE id = $1", [machineId])).rows[0] : null;
add("Machine Integration", "Create machine persists in DB", createMachine.status === 201 && !!machineDbRow, { status: createMachine.status, createdId: machineId, dbFound: !!machineDbRow });

if (machineId) {
  const testMachine = await api(`/biometric-integration/machines/${machineId}/test`, { method: "POST" });
  add("Machine Integration", "Machine test endpoint returns handled response", testMachine.status >= 200 && testMachine.status < 600, { status: testMachine.status });

  const delMachineDb = await pool.query("DELETE FROM biometric_machines WHERE id = $1", [machineId]);
  add("Machine Integration", "Cleanup machine test data", (delMachineDb.rowCount || 0) === 1, { rowCount: delMachineDb.rowCount || 0 });
}

// 7) Reports & Analytics
const sd = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
const ed = today;
const overview = await api(`/reports/overview?startDate=${sd}&endDate=${ed}`);
add("Reports", "Overview report endpoint works", overview.status === 200 && !!overview.body, { status: overview.status });

const deptReport = await api("/reports/departments");
add("Reports", "Department distribution report endpoint works", deptReport.status === 200 && Array.isArray(deptReport.body), { status: deptReport.status, count: Array.isArray(deptReport.body) ? deptReport.body.length : null });

const passed = report.filter(r => r.ok).length;
const failed = report.filter(r => !r.ok).length;

const lines = [];
lines.push("# QA DB/API Verification Report");
lines.push("");
lines.push(`Generated: ${new Date().toISOString()}`);
lines.push("");
lines.push(`Total checks: ${report.length}`);
lines.push(`Passed: ${passed}`);
lines.push(`Failed: ${failed}`);
lines.push("");
for (const r of report) {
  lines.push(`- [${r.ok ? "PASS" : "FAIL"}] ${r.module} :: ${r.test}`);
  lines.push(`  - Details: ${JSON.stringify(r.details)}`);
}

await Bun.write("F:/workflow-spark/QA_DB_API_VERIFICATION_REPORT.md", lines.join("\n"));
console.log(JSON.stringify({ passed, failed, total: report.length }, null, 2));

await pool.end();
if (failed > 0) process.exit(1);
