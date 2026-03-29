// @ts-nocheck
import dotenv from "dotenv";
import pg from "pg";

dotenv.config();

const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiJiMDQ3Y2VmNi01MjFkLTQzZmEtOGRiOS0xZWJkMGI4Yzk2NzEiLCJlbWFpbCI6ImFkbWluQHdvcmtmb3JjZS5jb20iLCJlbWFpbFZlcmlmaWVkIjp0cnVlLCJpYXQiOjE3NzQ2Mjg3NzAsImV4cCI6MTc3NDYzMjM3MH0.7dHRTJI8sGHnKi9ZWqJow4J1sjggnku6lmfkp7Y0tIA";
const base = "http://127.0.0.1:3001/api";
const { Pool } = pg;
const pool = new Pool({
  host: process.env.DB_HOST || "localhost",
  port: parseInt(process.env.DB_PORT || "5432"),
  database: process.env.DB_NAME || "workforce",
  user: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD || "",
});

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
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  return { status: res.status, body };
};

const results = [];
const add = (name, ok, details) => results.push({ name, ok, details });

const dbCount = async (table) => {
  const r = await pool.query(`SELECT COUNT(*)::int AS c FROM ${table}`);
  return Number(r.rows[0].c);
};

const employeesDb = await dbCount("employees");
const employeesApi = await api("/employees");
add("Employees API DB match", employeesApi.status === 200 && Array.isArray(employeesApi.body) && employeesApi.body.length === employeesDb, {
  db: employeesDb,
  api: Array.isArray(employeesApi.body) ? employeesApi.body.length : null,
  status: employeesApi.status,
});

const leaveDb = await dbCount("leave_requests");
const leaveApi = await api("/leave/requests");
add("Leave API DB match", leaveApi.status === 200 && Array.isArray(leaveApi.body) && leaveApi.body.length === leaveDb, {
  db: leaveDb,
  api: Array.isArray(leaveApi.body) ? leaveApi.body.length : null,
  status: leaveApi.status,
});

const expenseDb = await dbCount("expenses");
const expenseApi = await api("/expenses");
add("Expenses API DB match", expenseApi.status === 200 && Array.isArray(expenseApi.body) && expenseApi.body.length === expenseDb, {
  db: expenseDb,
  api: Array.isArray(expenseApi.body) ? expenseApi.body.length : null,
  status: expenseApi.status,
});

const machineDb = await dbCount("biometric_machines");
const machineApi = await api("/biometric-integration/machines");
add("Machines API DB match", machineApi.status === 200 && Array.isArray(machineApi.body) && machineApi.body.length === machineDb, {
  db: machineDb,
  api: Array.isArray(machineApi.body) ? machineApi.body.length : null,
  status: machineApi.status,
});

const today = new Date().toISOString().slice(0, 10);
const attDbRow = await pool.query("SELECT COUNT(*)::int AS c FROM attendance WHERE date = $1", [today]);
const attDb = Number(attDbRow.rows[0].c);
const attApi = await api(`/attendance/date/${today}`);
add("Attendance(date) API DB match", attApi.status === 200 && Array.isArray(attApi.body) && attApi.body.length === attDb, {
  date: today,
  db: attDb,
  api: Array.isArray(attApi.body) ? attApi.body.length : null,
  status: attApi.status,
});

const deptName = `QA_VERIFY_${Date.now()}`;
const createDept = await api("/departments", {
  method: "POST",
  body: JSON.stringify({ name: deptName, description: "qa verify", is_active: true }),
});
const deptId = createDept.body?.id;
const deptDb = deptId ? (await pool.query("SELECT id,name,is_active FROM departments WHERE id = $1", [deptId])).rows[0] : null;
const getDept = deptId ? await api(`/departments/${deptId}`) : { status: 0, body: null };
const delDept = deptId ? await api(`/departments/${deptId}`, { method: "DELETE" }) : { status: 0, body: null };
const deptAfter = deptId ? Number((await pool.query("SELECT COUNT(*)::int AS c FROM departments WHERE id = $1", [deptId])).rows[0].c) : 1;

add(
  "Department write/read/delete persistence",
  createDept.status === 201 && !!deptDb && getDept.status === 200 && getDept.body?.name === deptName && delDept.status === 200 && deptAfter === 0,
  {
    createStatus: createDept.status,
    getStatus: getDept.status,
    deleteStatus: delDept.status,
    dbCreated: !!deptDb,
    dbAfter: deptAfter,
  }
);

console.log(JSON.stringify(results, null, 2));

await pool.end();

if (results.some((r) => !r.ok)) {
  process.exit(1);
}
