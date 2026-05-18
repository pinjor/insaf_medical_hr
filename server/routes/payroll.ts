import express from "express";
import { pool } from "../db/connection.js";
import { authenticate, AuthRequest } from "../middleware/auth.js";
import { requireManagerOrAdmin } from "../middleware/authorize.js";
import PDFDocument from "pdfkit";
import {
  buildPermanentComponentTotals,
  calcComponentAmount,
  parsePeriodMonthYear,
  type PercentageBase,
} from "../lib/payroll-calculations.js";

const router = express.Router();

const toNum = (value: any) => {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
};

const looksLikeUuid = (v: string) =>
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/.test(
    String(v || "")
  );

async function resolveEmployeeUuid(client: any, identifier: string): Promise<string> {
  const idStr = String(identifier || "");
  if (looksLikeUuid(idStr)) return idStr;
  const emp = await client.query("SELECT id FROM employees WHERE employee_id = $1 LIMIT 1", [idStr]);
  if (emp.rows.length === 0) {
    throw new Error(`Employee not found for identifier: ${idStr}`);
  }
  return String(emp.rows[0].id);
}

// Salary Components
router.get("/components", authenticate, requireManagerOrAdmin, async (req, res) => {
  try {
    const { search, type, calculationType, status } = req.query;
    let query = "SELECT * FROM payroll_components WHERE 1=1";
    const params: any[] = [];

    if (search) {
      params.push(`%${String(search)}%`);
      query += ` AND (name ILIKE $${params.length} OR COALESCE(description, '') ILIKE $${params.length})`;
    }
    if (type && type !== "all") {
      params.push(type);
      query += ` AND type = $${params.length}`;
    }
    if (calculationType && calculationType !== "all") {
      params.push(calculationType);
      query += ` AND calculation_type = $${params.length}`;
    }
    if (status && status !== "all") {
      params.push(status === "active");
      query += ` AND is_active = $${params.length}`;
    }

    // Show newest/most recently edited at the top
    query += " ORDER BY updated_at DESC NULLS LAST, created_at DESC";
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/components", authenticate, requireManagerOrAdmin, async (req, res) => {
  try {
    const { name, description, type, calculation_type, value, is_active, is_statutory, scope, percentage_base } =
      req.body;
    if (!name || !type || !calculation_type) {
      return res.status(400).json({ error: "name, type and calculation_type are required" });
    }
    const componentScope = scope === "monthly" ? "monthly" : "recurring";
    const pctBase = percentage_base === "gross" ? "gross" : "basic";
    const result = await pool.query(
      `INSERT INTO payroll_components (name, description, type, calculation_type, value, is_active, is_statutory, scope, percentage_base)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [
        name,
        description || null,
        type,
        calculation_type,
        toNum(value),
        is_active ?? true,
        is_statutory ?? false,
        componentScope,
        pctBase,
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.put("/components/:id", authenticate, requireManagerOrAdmin, async (req, res) => {
  try {
    const { name, description, type, calculation_type, value, is_active, is_statutory, scope, percentage_base } =
      req.body;
    const scopeVal = scope === "monthly" || scope === "recurring" ? scope : null;
    const pctBase = percentage_base === "gross" || percentage_base === "basic" ? percentage_base : null;
    const result = await pool.query(
      `UPDATE payroll_components
       SET name = COALESCE($1, name),
           description = COALESCE($2, description),
           type = COALESCE($3, type),
           calculation_type = COALESCE($4, calculation_type),
           value = COALESCE($5, value),
           is_active = COALESCE($6, is_active),
           is_statutory = COALESCE($7, is_statutory),
           scope = COALESCE($8, scope),
           percentage_base = COALESCE($9, percentage_base),
           updated_at = NOW()
       WHERE id = $10
       RETURNING *`,
      [
        name || null,
        description || null,
        type || null,
        calculation_type || null,
        value ?? null,
        is_active ?? null,
        is_statutory ?? null,
        scopeVal,
        pctBase,
        req.params.id,
      ]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: "Component not found" });
    res.json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.delete("/components/:id", authenticate, requireManagerOrAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      "UPDATE payroll_components SET is_active = false WHERE id = $1 RETURNING *",
      [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: "Component not found" });
    res.json({ message: "Component deactivated" });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

async function resolveBulkEmployeeIds(
  client: any,
  opts: { employee_ids?: string[]; department?: string; select_all_active?: boolean }
): Promise<string[]> {
  if (opts.select_all_active) {
    const r = await client.query(
      `SELECT es.employee_id FROM employee_salaries es WHERE es.status = 'active'`
    );
    return r.rows.map((x: any) => String(x.employee_id));
  }
  if (opts.department && String(opts.department).trim()) {
    const r = await client.query(
      `SELECT es.employee_id
       FROM employee_salaries es
       JOIN employees e ON e.id = es.employee_id
       WHERE es.status = 'active' AND e.department = $1`,
      [String(opts.department).trim()]
    );
    return r.rows.map((x: any) => String(x.employee_id));
  }
  const ids: string[] = [];
  for (const raw of opts.employee_ids || []) {
    try {
      ids.push(await resolveEmployeeUuid(client, String(raw)));
    } catch {
      /* skip invalid */
    }
  }
  return [...new Set(ids)];
}

async function computeMonthlyBonusRows(
  client: any,
  params: {
    year: number;
    month: number;
    component_id: string;
    calculation_type: string;
    value: number;
    percentage_base: PercentageBase;
    employee_ids?: string[];
    department?: string;
    select_all_active?: boolean;
  }
) {
  const compRes = await client.query("SELECT * FROM payroll_components WHERE id = $1 LIMIT 1", [
    params.component_id,
  ]);
  if (compRes.rows.length === 0) throw new Error("Payroll component not found");
  const component = compRes.rows[0];

  const employeeIds = await resolveBulkEmployeeIds(client, {
    employee_ids: params.employee_ids,
    department: params.department,
    select_all_active: params.select_all_active,
  });

  const rows: any[] = [];
  const skipped: Array<{ employee_id: string; full_name?: string; reason: string }> = [];

  for (const employeeId of employeeIds) {
    const empRes = await client.query(
      `SELECT e.id, e.full_name, e.employee_id AS employee_code, e.department
       FROM employees e WHERE e.id = $1 LIMIT 1`,
      [employeeId]
    );
    if (empRes.rows.length === 0) {
      skipped.push({ employee_id: employeeId, reason: "employee_not_found" });
      continue;
    }
    const emp = empRes.rows[0];

    const dup = await client.query(
      `SELECT 1
       FROM payroll_monthly_assignments pma
       JOIN payroll_monthly_batches pmb ON pmb.id = pma.batch_id
       WHERE pma.employee_id = $1 AND pmb.year = $2 AND pmb.month = $3 AND pmb.component_id = $4
       LIMIT 1`,
      [employeeId, params.year, params.month, params.component_id]
    );
    if (dup.rows.length > 0) {
      skipped.push({
        employee_id: employeeId,
        full_name: emp.full_name,
        reason: "already_assigned",
      });
      continue;
    }

    const salRes = await client.query(
      `SELECT * FROM employee_salaries WHERE employee_id = $1 AND status = 'active' LIMIT 1`,
      [employeeId]
    );
    if (salRes.rows.length === 0) {
      skipped.push({
        employee_id: employeeId,
        full_name: emp.full_name,
        reason: "no_salary_profile",
      });
      continue;
    }
    const salary = salRes.rows[0];
    const basic = toNum(salary.basic_salary);

    const permRes = await client.query(
      `SELECT esc.value AS assigned_value, pc.*
       FROM employee_salary_components esc
       JOIN payroll_components pc ON pc.id = esc.component_id
       WHERE esc.employee_salary_id = $1 AND pc.is_active = true AND pc.scope = 'recurring'`,
      [salary.id]
    );
    const { recurringGross } = buildPermanentComponentTotals(permRes.rows, basic);
    const pctBase = params.percentage_base === "gross" ? "gross" : "basic";
    const amount = calcComponentAmount(params.calculation_type, params.value, basic, {
      percentageBase: pctBase,
      grossForPercentage: recurringGross,
    });

    rows.push({
      employee_id: employeeId,
      full_name: emp.full_name,
      employee_code: emp.employee_code,
      department: emp.department,
      basic_salary: basic,
      recurring_gross: recurringGross,
      amount,
      component_name: component.name,
      component_type: component.type,
    });
  }

  return { rows, skipped, component };
}

router.get("/monthly-batches", authenticate, requireManagerOrAdmin, async (req, res) => {
  try {
    const year = Number(req.query.year);
    const month = Number(req.query.month);
    let query = `
      SELECT pmb.*, pc.name AS component_name, pc.type AS component_type,
        COUNT(pma.id)::int AS employee_count,
        COALESCE(SUM(pma.amount), 0) AS total_amount
      FROM payroll_monthly_batches pmb
      JOIN payroll_components pc ON pc.id = pmb.component_id
      LEFT JOIN payroll_monthly_assignments pma ON pma.batch_id = pmb.id
      WHERE 1=1`;
    const params: any[] = [];
    if (Number.isFinite(year) && year > 0) {
      params.push(year);
      query += ` AND pmb.year = $${params.length}`;
    }
    if (Number.isFinite(month) && month >= 1 && month <= 12) {
      params.push(month);
      query += ` AND pmb.month = $${params.length}`;
    }
    query += ` GROUP BY pmb.id, pc.name, pc.type ORDER BY pmb.year DESC, pmb.month DESC, pmb.created_at DESC`;
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get("/monthly-batches/:id", authenticate, requireManagerOrAdmin, async (req, res) => {
  try {
    const batchRes = await pool.query(
      `SELECT pmb.*, pc.name AS component_name, pc.type AS component_type
       FROM payroll_monthly_batches pmb
       JOIN payroll_components pc ON pc.id = pmb.component_id
       WHERE pmb.id = $1`,
      [req.params.id]
    );
    if (batchRes.rows.length === 0) return res.status(404).json({ error: "Batch not found" });
    const assignments = await pool.query(
      `SELECT pma.*, e.full_name, e.employee_id AS employee_code, e.department
       FROM payroll_monthly_assignments pma
       JOIN employees e ON e.id = pma.employee_id
       WHERE pma.batch_id = $1
       ORDER BY e.full_name`,
      [req.params.id]
    );
    res.json({ batch: batchRes.rows[0], assignments: assignments.rows });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/monthly-assignments/preview", authenticate, requireManagerOrAdmin, async (req, res) => {
  const client = await pool.connect();
  try {
    const {
      year,
      month,
      component_id,
      calculation_type,
      value,
      percentage_base,
      employee_ids,
      department,
      select_all_active,
    } = req.body;
    if (!year || !month || !component_id || !calculation_type) {
      return res.status(400).json({ error: "year, month, component_id and calculation_type are required" });
    }
    const { rows, skipped } = await computeMonthlyBonusRows(client, {
      year: Number(year),
      month: Number(month),
      component_id: String(component_id),
      calculation_type: String(calculation_type),
      value: toNum(value),
      percentage_base: percentage_base === "gross" ? "gross" : "basic",
      employee_ids,
      department,
      select_all_active: Boolean(select_all_active),
    });
    const total_amount = rows.reduce((s, r) => s + toNum(r.amount), 0);
    res.json({ rows, skipped, total_amount, employee_count: rows.length });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

router.post("/monthly-assignments/bulk", authenticate, requireManagerOrAdmin, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    const {
      batch_name,
      year,
      month,
      component_id,
      calculation_type,
      value,
      percentage_base,
      notes,
      employee_ids,
      department,
      select_all_active,
    } = req.body;
    if (!batch_name || !year || !month || !component_id || !calculation_type) {
      return res.status(400).json({
        error: "batch_name, year, month, component_id and calculation_type are required",
      });
    }

    await client.query("BEGIN");
    const { rows, skipped } = await computeMonthlyBonusRows(client, {
      year: Number(year),
      month: Number(month),
      component_id: String(component_id),
      calculation_type: String(calculation_type),
      value: toNum(value),
      percentage_base: percentage_base === "gross" ? "gross" : "basic",
      employee_ids,
      department,
      select_all_active: Boolean(select_all_active),
    });

    if (rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        error: "No employees could be assigned",
        skipped,
      });
    }

    const batchInsert = await client.query(
      `INSERT INTO payroll_monthly_batches
       (batch_name, year, month, component_id, calculation_type, value, percentage_base, notes, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING *`,
      [
        batch_name,
        Number(year),
        Number(month),
        component_id,
        calculation_type,
        toNum(value),
        percentage_base === "gross" ? "gross" : "basic",
        notes || null,
        req.userId || null,
      ]
    );
    const batch = batchInsert.rows[0];

    for (const row of rows) {
      await client.query(
        `INSERT INTO payroll_monthly_assignments (batch_id, employee_id, amount)
         VALUES ($1,$2,$3)`,
        [batch.id, row.employee_id, row.amount]
      );
    }

    await client.query("COMMIT");
    res.status(201).json({
      batch,
      applied: rows.length,
      skipped,
      total_amount: rows.reduce((s, r) => s + toNum(r.amount), 0),
    });
  } catch (error: any) {
    try {
      await client.query("ROLLBACK");
    } catch {
      /* ignore */
    }
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

router.delete("/monthly-batches/:id", authenticate, requireManagerOrAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      "DELETE FROM payroll_monthly_batches WHERE id = $1 RETURNING id",
      [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: "Batch not found" });
    res.json({ message: "Monthly bonus batch deleted", deleted: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Employee Salaries
router.get("/employee-salaries", authenticate, requireManagerOrAdmin, async (req, res) => {
  try {
    const query = `
      SELECT es.*, e.full_name, e.employee_id AS employee_id_code, e.department, e.designation,
        COALESCE(
          json_agg(
            json_build_object(
              'id', esc.id,
              'component_id', pc.id,
              'component_name', pc.name,
              'type', pc.type,
              'calculation_type', pc.calculation_type,
              'default_value', pc.value,
              'value', esc.value
            )
          ) FILTER (WHERE esc.id IS NOT NULL), '[]'::json
        ) AS components
      FROM employee_salaries es
      JOIN employees e ON e.id = es.employee_id
      LEFT JOIN employee_salary_components esc ON esc.employee_salary_id = es.id
      LEFT JOIN payroll_components pc ON pc.id = esc.component_id
      GROUP BY es.id, e.full_name, e.employee_id, e.department, e.designation
      ORDER BY es.created_at DESC`;
    const result = await pool.query(query);
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/employee-salaries", authenticate, requireManagerOrAdmin, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { employee_id, basic_salary, status, effective_from, components, notes } = req.body;
    if (!employee_id) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "employee_id is required" });
    }

    // Accept either employees.id (UUID) or employees.employee_id (code like EMP-123456)
    let resolvedEmployeeId: string;
    try {
      resolvedEmployeeId = await resolveEmployeeUuid(client, String(employee_id));
    } catch (e: any) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: e?.message || "Employee not found" });
    }

    const salaryResult = await client.query(
      `INSERT INTO employee_salaries (employee_id, basic_salary, status, effective_from, notes)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (employee_id) DO UPDATE
         SET basic_salary = EXCLUDED.basic_salary,
             status = EXCLUDED.status,
             effective_from = EXCLUDED.effective_from,
             notes = EXCLUDED.notes
       RETURNING *`,
      [resolvedEmployeeId, toNum(basic_salary), status || "active", effective_from || new Date().toISOString().slice(0, 10), notes || null]
    );
    const salary = salaryResult.rows[0];

    await client.query("DELETE FROM employee_salary_components WHERE employee_salary_id = $1", [salary.id]);
    if (Array.isArray(components)) {
      for (const c of components) {
        if (!c?.component_id) continue;
        await client.query(
          `INSERT INTO employee_salary_components (employee_salary_id, component_id, value)
           VALUES ($1,$2,$3)`,
          [salary.id, c.component_id, c.value ?? null]
        );
      }
    }

    await client.query("COMMIT");
    res.status(201).json(salary);
  } catch (error: any) {
    await client.query("ROLLBACK");
    // Surface more context during development
    // eslint-disable-next-line no-console
    console.error("Error creating payroll run:", error);
    res.status(500).json({ error: error.message, code: error.code, detail: error.detail });
  } finally {
    client.release();
  }
});

router.put("/employee-salaries/:id", authenticate, requireManagerOrAdmin, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { basic_salary, status, effective_from, components, notes } = req.body;
    const result = await client.query(
      `UPDATE employee_salaries
       SET basic_salary = COALESCE($1, basic_salary),
           status = COALESCE($2, status),
           effective_from = COALESCE($3, effective_from),
           notes = COALESCE($4, notes)
       WHERE id = $5 RETURNING *`,
      [basic_salary ?? null, status ?? null, effective_from ?? null, notes ?? null, req.params.id]
    );
    if (result.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Employee salary not found" });
    }

    if (Array.isArray(components)) {
      await client.query("DELETE FROM employee_salary_components WHERE employee_salary_id = $1", [req.params.id]);
      for (const c of components) {
        if (!c?.component_id) continue;
        await client.query(
          "INSERT INTO employee_salary_components (employee_salary_id, component_id, value) VALUES ($1,$2,$3)",
          [req.params.id, c.component_id, c.value ?? null]
        );
      }
    }
    await client.query("COMMIT");
    res.json(result.rows[0]);
  } catch (error: any) {
    await client.query("ROLLBACK");
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

router.delete("/employee-salaries/:id", authenticate, requireManagerOrAdmin, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM employee_salary_components WHERE employee_salary_id = $1", [req.params.id]);
    const result = await client.query("DELETE FROM employee_salaries WHERE id = $1 RETURNING id", [req.params.id]);
    if (result.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Employee salary not found" });
    }
    await client.query("COMMIT");
    res.json({ message: "Employee salary deleted" });
  } catch (error: any) {
    await client.query("ROLLBACK");
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

// Payroll Runs
router.get("/runs", authenticate, requireManagerOrAdmin, async (req, res) => {
  try {
    const { search, frequency, status, from, to } = req.query;
    let query = "SELECT * FROM payroll_runs WHERE 1=1";
    const params: any[] = [];
    if (search) {
      params.push(`%${String(search)}%`);
      query += ` AND title ILIKE $${params.length}`;
    }
    if (frequency && frequency !== "all") {
      params.push(frequency);
      query += ` AND frequency = $${params.length}`;
    }
    if (status && status !== "all") {
      params.push(status);
      query += ` AND status = $${params.length}`;
    }
    if (from) {
      params.push(from);
      query += ` AND pay_period_start >= $${params.length}`;
    }
    if (to) {
      params.push(to);
      query += ` AND pay_period_end <= $${params.length}`;
    }
    query += " ORDER BY created_at DESC";
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get("/runs/export.csv", authenticate, requireManagerOrAdmin, async (req, res) => {
  try {
    const { search, frequency, status } = req.query;
    let query = "SELECT * FROM payroll_runs WHERE 1=1";
    const params: any[] = [];
    if (search) {
      params.push(`%${String(search)}%`);
      query += ` AND title ILIKE $${params.length}`;
    }
    if (frequency && frequency !== "all") {
      params.push(frequency);
      query += ` AND frequency = $${params.length}`;
    }
    if (status && status !== "all") {
      params.push(status);
      query += ` AND status = $${params.length}`;
    }
    query += " ORDER BY created_at DESC";
    const result = await pool.query(query, params);
    const rows = result.rows;
    const header = "id,title,frequency,pay_period_start,pay_period_end,pay_date,status,total_employees,gross_pay,net_pay\n";
    const csv = rows
      .map((r) =>
        [
          r.id,
          `"${String(r.title || "").replaceAll('"', '""')}"`,
          r.frequency,
          r.pay_period_start,
          r.pay_period_end,
          r.pay_date,
          r.status,
          r.total_employees,
          r.gross_pay,
          r.net_pay,
        ].join(",")
      )
      .join("\n");
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="payroll-runs-${Date.now()}.csv"`);
    res.send(header + csv);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Toggle attendance inclusion for a payroll run (display/flag only; does not recompute amounts)
router.put("/runs/:id/attendance", authenticate, requireManagerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const includeAttendance: boolean = Boolean(
      (req.body?.includeAttendance ?? req.body?.include_attendance) === true ||
      String(req.body?.includeAttendance ?? req.body?.include_attendance ?? "").toLowerCase() === "true"
    );
    const result = await pool.query(
      `UPDATE payroll_runs
       SET include_attendance = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [includeAttendance, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: "Payroll run not found" });
    res.json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/runs/import", authenticate, requireManagerOrAdmin, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    const { rows } = req.body as { rows: Array<any> };
    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ error: "rows array is required" });
    }
    await client.query("BEGIN");
    let inserted = 0;
    for (const row of rows) {
      const title = String(row.title || "").trim();
      const frequency = String(row.frequency || "monthly");
      const pay_period_start = row.pay_period_start;
      const pay_period_end = row.pay_period_end;
      const pay_date = row.pay_date;
      if (!title || !pay_period_start || !pay_period_end || !pay_date) continue;
      await client.query(
        `INSERT INTO payroll_runs (title, frequency, pay_period_start, pay_period_end, pay_date, notes, status, total_employees, gross_pay, net_pay, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [
          title,
          frequency,
          pay_period_start,
          pay_period_end,
          pay_date,
          row.notes || "Imported",
          row.status || "completed",
          Number(row.total_employees || 0),
          Number(row.gross_pay || 0),
          Number(row.net_pay || 0),
          req.userId || null,
        ]
      );
      inserted += 1;
    }
    await client.query("COMMIT");
    res.json({ inserted });
  } catch (error: any) {
    await client.query("ROLLBACK");
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

router.get("/runs/:id/items", authenticate, requireManagerOrAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT 
         pri.*,
         pr.pay_period_start,
         pr.pay_period_end,
         e.full_name,
         e.employee_id AS employee_code,
         (COUNT(p.id) > 0) AS has_payslip
       FROM payroll_run_items pri
       JOIN payroll_runs pr ON pr.id = pri.payroll_run_id
       JOIN employees e ON e.id = pri.employee_id
       LEFT JOIN payslips p ON p.payroll_run_item_id = pri.id
       WHERE pri.payroll_run_id = $1
       GROUP BY pri.id, pr.pay_period_start, pr.pay_period_end, e.full_name, e.employee_id
       ORDER BY e.full_name ASC`,
      [req.params.id]
    );
    const businessDaysBetween = (startDate: any, endDate: any): number => {
      try {
        const s = new Date(String(startDate).slice(0, 10));
        const e = new Date(String(endDate).slice(0, 10));
        if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0;
        let days = 0;
        for (let d = new Date(s); d <= e; d.setDate(d.getDate() + 1)) {
          const dow = d.getDay(); // 0 Sun .. 6 Sat
          if (dow !== 0 && dow !== 6) days += 1; // Mon-Fri
        }
        return days;
      } catch {
        return 0;
      }
    };

    // Load weekend policy (settings) to compute working days consistently with run creation
    let saturdayWork = false;
    let sundayWork = false;
    try {
      const workHoursRes = await pool.query("SELECT value FROM settings WHERE key = 'work_hours' LIMIT 1");
      if (workHoursRes.rows.length > 0) {
        const v = workHoursRes.rows[0].value || {};
        saturdayWork = Boolean(v?.saturdayWork);
        sundayWork = Boolean(v?.sundayWork);
      }
    } catch {}

    const businessDaysBetweenWithPolicy = (start: any, end: any): number => {
      try {
        const s = new Date(String(start).slice(0, 10));
        const e = new Date(String(end).slice(0, 10));
        if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0;
        let days = 0;
        for (let d = new Date(s); d <= e; d.setDate(d.getDate() + 1)) {
          const dow = d.getDay(); // 0 Sun .. 6 Sat
          if (
            (dow >= 1 && dow <= 5) ||
            (dow === 6 && saturdayWork) ||
            (dow === 0 && sundayWork)
          ) {
            days += 1;
          }
        }
        return days;
      } catch {
        return 0;
      }
    };

    const rows = await Promise.all(
      result.rows.map(async (r: any) => {
        // Always compute dynamically for accurate, setting-aware display
        const workingDays = businessDaysBetweenWithPolicy(r.pay_period_start, r.pay_period_end);

        const presentRes = await pool.query(
          `SELECT 
             COUNT(DISTINCT CASE WHEN status IN ('present','late','half-day') THEN date END)::int AS present_days
           FROM attendance
           WHERE employee_id = $1
             AND date BETWEEN $2 AND $3`,
          [r.employee_id, r.pay_period_start, r.pay_period_end]
        );
        const presentDays = Number(presentRes.rows[0]?.present_days || 0);

        return {
          ...r,
          working_days: workingDays,
          present_days: presentDays,
        };
      })
    );
    res.json(rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Recalculate attendance-derived fields for a run (working_days, present_days, leave_deductions, gross/net)
router.put("/runs/:id/recalculate-attendance", authenticate, requireManagerOrAdmin, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const runRes = await client.query("SELECT * FROM payroll_runs WHERE id = $1 LIMIT 1", [req.params.id]);
    if (runRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Payroll run not found" });
    }
    const run = runRes.rows[0];

    // Load weekend policy (settings) for working day calc
    let saturdayWork = false;
    let sundayWork = false;
    try {
      const workHoursRes = await client.query("SELECT value FROM settings WHERE key = 'work_hours' LIMIT 1");
      if (workHoursRes.rows.length > 0) {
        const v = workHoursRes.rows[0].value || {};
        saturdayWork = Boolean(v?.saturdayWork);
        sundayWork = Boolean(v?.sundayWork);
      }
    } catch {}
    const businessDaysBetweenWithPolicy = (start: string, end: string): number => {
      try {
        const s = new Date(String(start).slice(0, 10));
        const e = new Date(String(end).slice(0, 10));
        if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0;
        let days = 0;
        for (let d = new Date(s); d <= e; d.setDate(d.getDate() + 1)) {
          const dow = d.getDay(); // 0 Sun .. 6 Sat
          if ((dow >= 1 && dow <= 5) || (dow === 6 && saturdayWork) || (dow === 0 && sundayWork)) days += 1;
        }
        return days;
      } catch {
        return 0;
      }
    };

    const itemsRes = await client.query(
      `SELECT id, employee_id, basic_salary, earnings_total, deductions_total
       FROM payroll_run_items WHERE payroll_run_id = $1`,
      [req.params.id]
    );

    let totalGross = 0;
    let totalNet = 0;
    const periodStart = String(run.pay_period_start).slice(0, 10);
    const periodEnd = String(run.pay_period_end).slice(0, 10);
    const defaultWorkingDays = businessDaysBetweenWithPolicy(periodStart, periodEnd);

    for (const it of itemsRes.rows) {
      const attAgg = await client.query(
        `SELECT 
           COUNT(DISTINCT CASE WHEN status IN ('present','late','half-day') THEN date END)::int AS present_days,
           COUNT(DISTINCT CASE WHEN status IN ('absent','leave') THEN date END)::int           AS unpaid_days
         FROM attendance
         WHERE employee_id = $1 AND date BETWEEN $2 AND $3`,
        [it.employee_id, periodStart, periodEnd]
      );
      const presentDays = Number(attAgg.rows[0]?.present_days || 0);
      const unpaidDays = Number(attAgg.rows[0]?.unpaid_days || 0);
      const workingDays = defaultWorkingDays;
      const perDay = workingDays > 0 ? (toNum(it.basic_salary) / workingDays) : 0;
      const leaveDeductions = Number((unpaidDays * perDay).toFixed(2));
      const gross = toNum(it.basic_salary) + toNum(it.earnings_total) - leaveDeductions;
      const net = gross - toNum(it.deductions_total);
      totalGross += gross;
      totalNet += net;

      await client.query(
        `UPDATE payroll_run_items
         SET working_days = $1, present_days = $2, leave_deductions = $3, gross_pay = $4, net_pay = $5
         WHERE id = $6`,
        [workingDays, presentDays, leaveDeductions, gross, net, it.id]
      );
    }

    await client.query(
      `UPDATE payroll_runs SET gross_pay = $1, net_pay = $2, updated_at = NOW() WHERE id = $3`,
      [totalGross, totalNet, req.params.id]
    );

    await client.query("COMMIT");
    res.json({ updated: itemsRes.rows.length, gross_pay: totalGross, net_pay: totalNet });
  } catch (error: any) {
    try { await client.query("ROLLBACK"); } catch {}
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

// Export full payroll run details as a single PDF (all employees in one file)
router.get("/runs/:id/pdf", authenticate, requireManagerOrAdmin, async (req, res) => {
  try {
    const includeAttendance =
      String(req.query.includeAttendance || "").toLowerCase() === "true";
    const runRes = await pool.query("SELECT * FROM payroll_runs WHERE id = $1 LIMIT 1", [req.params.id]);
    if (runRes.rows.length === 0) return res.status(404).json({ error: "Payroll run not found" });
    const run = runRes.rows[0];

    const itemsRes = await pool.query(
      `SELECT pri.*, e.full_name, e.employee_id
       FROM payroll_run_items pri
       JOIN employees e ON e.id = pri.employee_id
       WHERE pri.payroll_run_id = $1
       ORDER BY e.full_name ASC`,
      [req.params.id]
    );
    const items = itemsRes.rows || [];

    const fmtDate = (v: any) => (v ? String(v).slice(0, 10) : "-");
    const money = (n: any) =>
      new Intl.NumberFormat("en-BD", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number(n || 0));

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.setHeader("Content-Disposition", `attachment; filename="payroll-run-${String(run.id).slice(0, 8)}.pdf"`);

    const doc = new PDFDocument({ margin: 30, size: "A4" });
    doc.pipe(res);

    const startX = doc.page.margins.left;
    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

    // Header (styled)
    const headerY = doc.y;
    doc.save().fillColor("#0b5ed7").roundedRect(startX, headerY, pageWidth, 34, 6).fill().restore();
    doc.fontSize(17).fillColor("#fff").text("Payroll Run Report", startX, headerY + 10, {
      width: pageWidth,
      align: "center",
    });
    const subY = headerY + 40;
    doc.fontSize(11).fillColor("#1f2937").text(String(run.title || "-"), startX, subY, {
      width: pageWidth,
      align: "center",
    });
    const metaY = subY + 16;
    doc.save().fillColor("#f3f7ff").roundedRect(startX, metaY, pageWidth, 24, 4).fill().restore();
    doc.strokeColor("#c7d7ff").lineWidth(1).roundedRect(startX, metaY, pageWidth, 24, 4).stroke();
    doc.fontSize(9).fillColor("#334155").text(
      `Pay Period: ${fmtDate(run.pay_period_start)} - ${fmtDate(run.pay_period_end)}   |   Pay Date: ${fmtDate(run.pay_date)}   |   Status: ${String(run.status || "-")}`,
      startX + 8,
      metaY + 8,
      { width: pageWidth - 16, align: "center" }
    );

    // Table setup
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
    // Fit columns to available page width (prevents right-side cut on attendance view)
    const totalW = cols.reduce((s, c) => s + c.w, 0);
    if (totalW > pageWidth) {
      const scale = pageWidth / totalW;
      cols = cols.map((c) => ({ ...c, w: Math.max(20, Math.floor(c.w * scale)) }));
      // Fix rounding drift by adjusting the last column to exactly match page width
      const drift = pageWidth - cols.reduce((s, c) => s + c.w, 0);
      cols[cols.length - 1].w += drift;
    }
    const rowH = 20;

    const drawHeader = (y: number) => {
      let x = startX;
      doc.fontSize(includeAttendance ? 8 : 9).fillColor("#000");
      for (const c of cols) {
        doc.save().fillColor("#f1f1f1").rect(x, y, c.w, rowH).fill().restore();
        doc.strokeColor("#000").lineWidth(1).rect(x, y, c.w, rowH).stroke();
        doc.text(c.label, x + 4, y + 6, {
          width: c.w - 8,
          align: c.key === "emp" ? "left" : "right",
          lineBreak: false,
        });
        x += c.w;
      }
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
      doc.fontSize(9).fillColor("#111");
      for (const c of cols) {
        doc.strokeColor("#000").lineWidth(1).rect(x, y, c.w, rowH).stroke();
        doc.text(values[c.key], x + 4, y + 6, { width: c.w - 8, align: c.key === "emp" ? "left" : "right" });
        x += c.w;
      }
    };

    let y = metaY + 34;
    drawHeader(y);
    y += rowH;

    let totalGross = 0;
    let totalNet = 0;
    let totalDed = 0;

    items.forEach((it: any, i: number) => {
      if (y + rowH > doc.page.height - 70) {
        doc.addPage();
        y = doc.page.margins.top;
        drawHeader(y);
        y += rowH;
      }
      drawRow(y, i, it);
      y += rowH;
      totalGross += Number(it.gross_pay || 0);
      totalNet += Number(it.net_pay || 0);
      totalDed += Number(it.deductions_total || 0);
    });

    // Totals footer row
    if (y + rowH > doc.page.height - 50) {
      doc.addPage();
      y = doc.page.margins.top;
      drawHeader(y);
      y += rowH;
    }
    const totalRow = {
      full_name: "Total",
      basic_salary: "",
      earnings_total: "",
      deductions_total: totalDed,
      gross_pay: totalGross,
      net_pay: totalNet,
    };
    drawRow(y, 0, { ...totalRow, employee_id: "Total" });
    const footerY = doc.page.height - doc.page.margins.bottom - 10;
    doc.fontSize(8).fillColor("#6b7280").text("Powered by Inovasi Tech Pvt. Ltd.", startX, footerY, {
      width: pageWidth,
      align: "right",
    });

    doc.end();
  } catch (error: any) {
    if (!res.headersSent) res.status(500).json({ error: error.message });
  }
});

router.post("/runs", authenticate, requireManagerOrAdmin, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { title, frequency, pay_period_start, pay_period_end, pay_date, notes } = req.body;
    // Always compute attendance; UI can choose to show/hide later
    const includeAttendance: boolean = true;

    const normalizeDate = (v: any) => {
      if (!v) return v;
      // Accept "YYYY-MM-DD", "MM/DD/YYYY", Date, etc.
      const d = new Date(v);
      if (Number.isNaN(d.getTime())) return v; // fallback, let PG handle/report
      return d.toISOString().slice(0, 10);
    };

    const periodStart = normalizeDate(pay_period_start);
    const periodEnd = normalizeDate(pay_period_end);
    const payDate = normalizeDate(pay_date);
    if (!title || !frequency || !periodStart || !periodEnd || !payDate) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "title, frequency, pay_period_start, pay_period_end and pay_date are required" });
    }

    const runInsert = await client.query(
      `INSERT INTO payroll_runs (title, frequency, pay_period_start, pay_period_end, pay_date, notes, status, include_attendance, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,'processing', true, $7) RETURNING *`,
      [title, frequency, periodStart, periodEnd, payDate, notes || null, req.userId || null]
    );
    const payrollRun = runInsert.rows[0];

    // Fetch salaries only; resolve employee linkage per-row to avoid UUID cast issues when employee_id stores codes
    const salariesResult = await client.query(
      `SELECT 
         es.id         AS employee_salary_id,
         es.employee_id AS employee_identifier,
         es.basic_salary AS basic_salary,
         es.status       AS salary_status
       FROM employee_salaries es
       WHERE es.status = 'active'`
    );

    // Preload attendance aggregates (always computed; UI can hide/show)
    type EmpAgg = {
      working_days?: number;
      present_days?: number;
      unpaid_days?: number;
    };
    const empAggMap: Record<string, EmpAgg> = {};
    // Load work hours & weekend policy to calculate working days (calendar-based)
    let saturdayWork = false;
    let sundayWork = false;
    const workHoursRes = await client.query("SELECT value FROM settings WHERE key = 'work_hours' LIMIT 1");
    if (workHoursRes.rows.length > 0) {
      const v = workHoursRes.rows[0].value || {};
      saturdayWork = Boolean(v?.saturdayWork);
      sundayWork = Boolean(v?.sundayWork);
    }
    const businessDaysBetween = (start: string, end: string) => {
      const s = new Date(start);
      const e = new Date(end);
      if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0;
      let days = 0;
      for (let d = new Date(s); d <= e; d.setDate(d.getDate() + 1)) {
        const dow = d.getDay(); // 0 Sun .. 6 Sat
        if (
          (dow >= 1 && dow <= 5) || // Mon-Fri always working
          (dow === 6 && saturdayWork) ||
          (dow === 0 && sundayWork)
        ) {
          days += 1;
        }
      }
      return days;
    };

    const defaultWorkingDays = businessDaysBetween(periodStart, periodEnd);
    const { month: runMonth, year: runYear } = parsePeriodMonthYear(String(periodEnd));
    const monthlyByEmployee = new Map<string, any[]>();
    const monthlyAllRes = await client.query(
      `SELECT pma.employee_id, pma.amount AS stored_amount, pmb.batch_name, pmb.calculation_type, pmb.value,
              pmb.percentage_base, pc.id AS component_id, pc.name AS component_name, pc.type
       FROM payroll_monthly_assignments pma
       JOIN payroll_monthly_batches pmb ON pmb.id = pma.batch_id
       JOIN payroll_components pc ON pc.id = pmb.component_id
       WHERE pmb.year = $1 AND pmb.month = $2 AND pc.is_active = true`,
      [runYear, runMonth]
    );
    for (const row of monthlyAllRes.rows) {
      const key = String(row.employee_id);
      if (!monthlyByEmployee.has(key)) monthlyByEmployee.set(key, []);
      monthlyByEmployee.get(key)!.push(row);
    }

    // Attendance aggregates: present/unpaid computation (no OT)
    const attAggRes = await client.query(
      `SELECT 
         a.employee_id,
         COUNT(DISTINCT CASE WHEN a.status IN ('present','late','half-day') THEN a.date END)::int AS present_days,
         COUNT(DISTINCT CASE WHEN a.status IN ('absent','leave') THEN a.date END)::int           AS unpaid_days
       FROM attendance a
       WHERE a.date BETWEEN $1 AND $2
       GROUP BY a.employee_id`,
      [periodStart, periodEnd]
    );
    for (const r of attAggRes.rows) {
      const key = String(r.employee_id);
      empAggMap[key] = {
        working_days: defaultWorkingDays,
        present_days: Number(r.present_days || 0),
        unpaid_days: Number(r.unpaid_days || 0),
      };
    }

    let totalGross = 0;
    let totalNet = 0;
    const itemErrors: Array<{ employee_id: string; message: string; code?: any; detail?: any }> = [];

    for (let i = 0; i < salariesResult.rows.length; i++) {
      const salary = salariesResult.rows[i];
      try {
      // Resolve employee UUID robustly from either UUID or employee code
      // Resolve employee either from UUID or from human-readable employee code
      let employeeUuid: string = "";
      const identifier = String(salary.employee_identifier || "");
      const looksLikeUuid = /^[0-9a-fA-F-]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/.test(identifier);
      if (looksLikeUuid) {
        employeeUuid = identifier;
      } else {
        const empIdLookup = await client.query(
          "SELECT id FROM employees WHERE employee_id = $1 LIMIT 1",
          [identifier]
        );
        if (empIdLookup.rows.length === 0) {
          throw new Error(`Employee not found (code: ${identifier || "-"})`);
        }
        employeeUuid = String(empIdLookup.rows[0].id);
      }
      const compResult = await client.query(
        `SELECT esc.value as assigned_value, pc.*
         FROM employee_salary_components esc
         JOIN payroll_components pc ON pc.id = esc.component_id
         WHERE esc.employee_salary_id = $1 AND pc.is_active = true
           AND COALESCE(pc.scope, 'recurring') = 'recurring'`,
        [salary.employee_salary_id]
      );

      const basicSalary = toNum(salary.basic_salary);
      const { detail, earnings: recurringEarnings, deductions: recurringDeductions, recurringGross } =
        buildPermanentComponentTotals(compResult.rows, basicSalary);

      let monthlyEarnings = 0;
      let monthlyDeductions = 0;
      const monthlyRows = monthlyByEmployee.get(employeeUuid) || [];
      for (const m of monthlyRows) {
        const pctBase = m.percentage_base === "gross" ? "gross" : "basic";
        const amount = calcComponentAmount(m.calculation_type, m.value, basicSalary, {
          percentageBase: pctBase,
          grossForPercentage: recurringGross,
        });
        if (m.type === "earning") monthlyEarnings += amount;
        if (m.type === "deduction") monthlyDeductions += amount;
        detail.push({
          component_id: m.component_id,
          component_name: m.component_name,
          type: m.type,
          calculation_type: m.calculation_type,
          value: m.value,
          amount,
          source: "monthly",
          batch_name: m.batch_name,
          percentage_base: m.percentage_base,
        });
      }

      const earnings = recurringEarnings + monthlyEarnings;
      const deductions = recurringDeductions + monthlyDeductions;

      // Attendance-aware aggregates
      let workingDays: number | null = null;
      let presentDays: number | null = null;
      let leaveDeductions = 0;

      // Attendance-based aggregates (no OT)
      let agg = empAggMap[employeeUuid] || { working_days: defaultWorkingDays, present_days: 0, unpaid_days: 0 };
      workingDays = Number(agg.working_days ?? defaultWorkingDays);
      presentDays = Number(agg.present_days ?? 0);
      let unpaidDays = Number(agg.unpaid_days ?? 0);

      // Fallback safety: if both present/unpaid look zero but employee likely has rows,
      // do a per-employee direct aggregate to avoid edge mismatches
      if ((presentDays === 0 && unpaidDays === 0)) {
        const direct = await client.query(
          `SELECT 
             COUNT(DISTINCT CASE WHEN status IN ('present','late','half-day') THEN date END)::int AS present_days,
             COUNT(DISTINCT CASE WHEN status IN ('absent','leave') THEN date END)::int           AS unpaid_days
           FROM attendance
           WHERE employee_id = $1 AND date BETWEEN $2 AND $3`,
          [employeeUuid, periodStart, periodEnd]
        );
        const row = direct.rows[0] || {};
        presentDays = Number(row.present_days || 0);
        unpaidDays = Number(row.unpaid_days || 0);
      }

      const wd = Math.max(0, Number.isFinite(workingDays) ? Number(workingDays) : 0);
      const perDaySalary = wd > 0 ? (toNum(salary.basic_salary) / wd) : 0;
      leaveDeductions = Number((unpaidDays * perDaySalary).toFixed(2));

      const gross = toNum(salary.basic_salary) + earnings - leaveDeductions;
      const net = gross - deductions;
      totalGross += gross;
      totalNet += net;

      const runItemInsert = await client.query(
        `INSERT INTO payroll_run_items
         (payroll_run_id, employee_id, employee_salary_id, basic_salary, earnings_total, deductions_total, gross_pay, net_pay, components,
          working_days, present_days, overtime_hours, overtime_earnings, leave_deductions)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,NULL,NULL,$12)
         RETURNING *`,
        [
          payrollRun.id,
          employeeUuid,
          salary.employee_salary_id,
          salary.basic_salary,
          earnings,
          deductions,
          gross,
          net,
          JSON.stringify(detail),
          workingDays,
          presentDays,
          leaveDeductions,
        ]
      );
      const runItem = runItemInsert.rows[0];

      // Note: Payslips are now generated explicitly on user action (POST /payroll/run-items/:id/payslip)
      } catch (err: any) {
        // Log and continue with other employees
        // eslint-disable-next-line no-console
        console.error("Error creating payroll run item/payslip for employee:", salary?.employee_id, err);
        itemErrors.push({ employee_id: String(salary?.employee_id || ""), message: err?.message, code: err?.code, detail: err?.detail });
        continue;
      }
    }

    const finalRunResult = await client.query(
      `UPDATE payroll_runs
       SET status = 'completed',
           total_employees = $1,
           gross_pay = $2,
           net_pay = $3
       WHERE id = $4 RETURNING *`,
      [Array.isArray(salariesResult.rows) ? salariesResult.rows.length : 0, totalGross, totalNet, payrollRun.id]
    );

    await client.query("COMMIT");
    res.status(201).json({ ...finalRunResult.rows[0], item_errors: itemErrors });
  } catch (error: any) {
    try { await client.query("ROLLBACK"); } catch {}
    console.error("[POST /payroll/runs] Error:", error?.message, error?.code, error?.detail);
    res.status(500).json({ error: error?.message || "Failed to create payroll run", code: error?.code, detail: error?.detail });
  } finally {
    client.release();
  }
});

router.get("/payslips", authenticate, requireManagerOrAdmin, async (req, res) => {
  try {
    const { employee_id, status, search, from, to } = req.query;
    let query = `
      SELECT p.*, e.full_name, e.employee_id as employee_code, pr.title as payroll_title
      FROM payslips p
      JOIN employees e ON e.id = p.employee_id
      JOIN payroll_runs pr ON pr.id = p.payroll_run_id
      WHERE 1=1`;
    const params: any[] = [];
    if (employee_id) {
      // Resolve identifier first to avoid uuid cast errors
      const client = await pool.connect();
      try {
        const resolved = await resolveEmployeeUuid(client, String(employee_id));
        params.push(resolved);
        query += ` AND p.employee_id = $${params.length}`;
      } finally {
        client.release();
      }
    }
    if (status && status !== "all") {
      params.push(status);
      query += ` AND p.status = $${params.length}`;
    }
    if (search) {
      params.push(`%${String(search)}%`);
      query += ` AND (p.payslip_number ILIKE $${params.length} OR e.full_name ILIKE $${params.length} OR pr.title ILIKE $${params.length})`;
    }
    if (from) {
      params.push(from);
      query += ` AND p.pay_date >= $${params.length}`;
    }
    if (to) {
      params.push(to);
      query += ` AND p.pay_date <= $${params.length}`;
    }
    query += " ORDER BY p.created_at DESC";
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Generate payslips for all items in a run (idempotent per item)
router.post("/runs/:id/generate-payslips", authenticate, requireManagerOrAdmin, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const runId = req.params.id;
    const force = String(req.query.force || req.body?.force || "").toLowerCase() === "true" || req.body?.force === true;

    const itemsRes = await client.query(
      `SELECT pri.*, pr.pay_period_start, pr.pay_period_end, pr.pay_date
       FROM payroll_run_items pri
       JOIN payroll_runs pr ON pr.id = pri.payroll_run_id
       WHERE pri.payroll_run_id = $1`,
      [runId]
    );

    const generated: string[] = [];

    // If force, clear existing payslips for this run first
    if (force) {
      await client.query("DELETE FROM payslips WHERE payroll_run_id = $1", [runId]);
    }
    for (const it of itemsRes.rows) {
      const exists = await client.query("SELECT id FROM payslips WHERE payroll_run_item_id = $1 LIMIT 1", [it.id]);
      if (exists.rows.length > 0) continue;

      const ym = String(it.pay_date).slice(0, 7).replace("-", "");
      // Deterministic, race-safe payslip number to avoid duplicate-number 500 errors
      const payslipNumber = `PS-${ym}-${String(it.payroll_run_id).slice(0, 8)}-${String(it.id).slice(-4).padStart(4, "0")}`;

      const insert = await client.query(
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
      generated.push(insert.rows[0].id);
    }
    await client.query("COMMIT");
    res.json({ generated: generated.length, payslip_ids: generated });
  } catch (error: any) {
    try { await client.query("ROLLBACK"); } catch {}
    res.status(500).json({ error: error?.message || "Failed to generate payslips" });
  } finally {
    client.release();
  }
});

// Delete a payroll run (removes payslips and items, then run)
router.delete("/runs/:id", authenticate, requireManagerOrAdmin, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const runId = req.params.id;
    await client.query("DELETE FROM payslips WHERE payroll_run_id = $1", [runId]);
    await client.query("DELETE FROM payroll_run_items WHERE payroll_run_id = $1", [runId]);
    const del = await client.query("DELETE FROM payroll_runs WHERE id = $1 RETURNING id", [runId]);
    await client.query("COMMIT");
    if (del.rows.length === 0) return res.status(404).json({ error: "Run not found" });
    res.json({ deleted: true });
  } catch (error: any) {
    try { await client.query("ROLLBACK"); } catch {}
    res.status(500).json({ error: error?.message || "Failed to delete payroll run" });
  } finally {
    client.release();
  }
});

// Alternate delete path (POST) for environments where DELETE may be blocked or route not reloaded
router.post("/runs/:id/delete", authenticate, requireManagerOrAdmin, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const runId = req.params.id;
    await client.query("DELETE FROM payslips WHERE payroll_run_id = $1", [runId]);
    await client.query("DELETE FROM payroll_run_items WHERE payroll_run_id = $1", [runId]);
    const del = await client.query("DELETE FROM payroll_runs WHERE id = $1 RETURNING id", [runId]);
    await client.query("COMMIT");
    if (del.rows.length === 0) return res.status(404).json({ error: "Run not found" });
    res.json({ deleted: true });
  } catch (error: any) {
    try { await client.query("ROLLBACK"); } catch {}
    res.status(500).json({ error: error?.message || "Failed to delete payroll run" });
  } finally {
    client.release();
  }
});
router.get("/payslips/:id/pdf", authenticate, requireManagerOrAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT 
         p.*,
         e.full_name, 
         e.employee_id as employee_code, 
         e.email as employee_email,
         pri.components,
         pri.basic_salary,
         pri.working_days,
         pri.present_days,
         pri.overtime_hours,
         pri.overtime_earnings,
         pri.leave_deductions,
         pr.include_attendance
       FROM payslips p
       JOIN employees e ON e.id = p.employee_id
       LEFT JOIN payroll_run_items pri ON pri.id = p.payroll_run_item_id
       LEFT JOIN payroll_runs pr ON pr.id = p.payroll_run_id
       WHERE p.id = $1`,
      [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: "Payslip not found" });
    const p = result.rows[0];

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.setHeader("Content-Disposition", `attachment; filename="${p.payslip_number}.pdf"`);

    const doc = new PDFDocument({ margin: 40 });
    doc.pipe(res);

    // Helpers
    const startX = doc.page.margins.left;
    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const fmtDate = (v: any) => (v ? String(v).slice(0, 10) : "");
    const currency = (n: any) => new Intl.NumberFormat("en-BD", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number(n || 0));

    // Title
    doc.fontSize(16).fillColor("#111").text("Salary Slip", { align: "center" });
    doc.fontSize(9).fillColor("#666").text(
      new Date(String(p.pay_date || p.created_at || new Date())).toLocaleString("en-US", { month: "long", year: "numeric" }),
      { align: "center" }
    );
    doc.moveDown(0.5);

    // Box rendering helpers (thicker line + crisp joins)
    doc.lineJoin("miter").lineCap("butt");
    const drawBox = (x: number, y: number, w: number, h: number) => {
      doc.strokeColor("#000").lineWidth(1.5).rect(x, y, w, h).stroke();
    };
    const drawGrid = (x: number, y: number, colWidths: number[], rowHeights: number[]) => {
      const totalW = colWidths.reduce((s, n) => s + n, 0);
      const totalH = rowHeights.reduce((s, n) => s + n, 0);
      // outer border
      doc.strokeColor("#000").lineWidth(1.5).rect(x, y, totalW, totalH).stroke();
      // verticals
      let vx = x;
      for (let i = 0; i < colWidths.length - 1; i++) {
        vx += colWidths[i];
        doc.strokeColor("#000").lineWidth(1.5).moveTo(vx, y).lineTo(vx, y + totalH).stroke();
      }
      // horizontals
      let hy = y;
      for (let i = 0; i < rowHeights.length - 1; i++) {
        hy += rowHeights[i];
        doc.strokeColor("#000").lineWidth(1.5).moveTo(x, hy).lineTo(x + totalW, hy).stroke();
      }
    };
    const fillHeader = (x: number, y: number, w: number, h: number) => {
      doc.save().fillColor("#f0f0f0").rect(x, y, w, h).fill().restore();
      doc.strokeColor("#000").lineWidth(1.2).rect(x, y, w, h).stroke();
    };
    const cell = (x: number, y: number, w: number, h: number, label: string, val: string) => {
      drawBox(x, y, w, h);
      doc.fontSize(8).fillColor("#444").text(label, x + 6, y + 4);
      doc.fontSize(10).fillColor("#000").text(val || "-", x + 6, y + 16, { width: w - 12 });
    };

    // Employee Information table (2 columns x 4 rows)
    let y = doc.y + 8;
    const colW = pageWidth / 3;
    // Section header band
    fillHeader(startX, y, pageWidth, 16);
    doc.fontSize(10).fillColor("#000").text("Employee Information", startX + 6, y + 3);
    y = doc.y + 6;
    const rowH = 34;
    // 3x3 grid drawn explicitly
    drawGrid(startX, y, [colW, colW, colW], [rowH, rowH, rowH]);
    // row 1
    cell(startX, y, colW, rowH, "Employee Name", String(p.full_name || "-"));
    cell(startX + colW, y, colW, rowH, "Employee ID", String(p.employee_code || "-"));
    cell(startX + colW * 2, y, colW, rowH, "Email", String(p.employee_email || "-"));
    // row 2
    cell(startX, y + rowH, colW, rowH, "Basic Salary", currency(p.basic_salary || 0));
    cell(startX + colW, y + rowH, colW, rowH, "Pay Period", `${fmtDate(p.pay_period_start)} - ${fmtDate(p.pay_period_end)}`);
    cell(startX + colW * 2, y + rowH, colW, rowH, "Pay Date", fmtDate(p.pay_date));
    // row 3
    cell(startX, y + rowH * 2, colW, rowH, "Bank Name", "-");
    cell(startX + colW, y + rowH * 2, colW, rowH, "Account Number", "-");
    cell(startX + colW * 2, y + rowH * 2, colW, rowH, "Generated On", fmtDate(p.created_at));

    // Salary Details section (Attendance Summary removed by request)
    // Move below full 3-row Employee Information grid
    y += rowH * 3 + 14;
    fillHeader(startX, y, pageWidth, 16);
    doc.fontSize(10).fillColor("#000").text("Salary Details", startX + 6, y + 3);
    y = doc.y + 8;

    // Build earnings/deductions arrays
    const items = Array.isArray(p.components) ? p.components : [];
    const earnings = items.filter((it: any) => it?.type === "earning");
    const deductions = items.filter((it: any) => it?.type === "deduction");

    // Prepend Basic Salary to earnings
    earnings.unshift({ component_name: "Basic Salary", amount: Number(p.basic_salary || 0) });
    // Append Unpaid Leave deduction row if applicable
    if (Number(p.leave_deductions || 0) > 0) {
      deductions.push({ component_name: "Unpaid Leave", amount: Number(p.leave_deductions || 0) });
    }

    const leftX = startX;
    const rightX = startX + pageWidth / 2;
    const tableW = pageWidth / 2;
    const headH = 22;
    const lineH = 24;
    const nameColW = tableW * 0.7;
    const amtColW = tableW * 0.3;

    // headers with two columns each (Name | Amount)
    const drawHeader = (x: number, title: string) => {
      fillHeader(x, y, tableW, headH);
      // column separators
      doc.strokeColor("#000").lineWidth(1.2).moveTo(x + nameColW, y).lineTo(x + nameColW, y + headH).stroke();
      doc.strokeColor("#000").lineWidth(1.2).rect(x, y, tableW, headH).stroke();
      doc.fontSize(10).fillColor("#000").text(title, x + 6, y + 6);
      doc.fontSize(10).fillColor("#000").text("Amount", x + nameColW + 6, y + 6);
    };
    drawHeader(leftX, "Earnings");
    drawHeader(rightX, "Deductions");

    let ly = y + headH;
    let ry = y + headH;
    let totalE = 0;
    let totalD = 0;

    const renderRow = (x: number, yy: number, name: string, amt?: number) => {
      // horizontal line for row
      doc.strokeColor("#000").lineWidth(1.2).moveTo(x, yy).lineTo(x + tableW, yy).stroke();
      // vertical separator
      doc.strokeColor("#000").lineWidth(1.2).moveTo(x + nameColW, yy).lineTo(x + nameColW, yy + lineH).stroke();
      // outer right edge
      doc.strokeColor("#000").lineWidth(1.2).moveTo(x + tableW, yy).lineTo(x + tableW, yy + lineH).stroke();
      // left edge
      doc.strokeColor("#000").lineWidth(1.2).moveTo(x, yy).lineTo(x, yy + lineH).stroke();
      // bottom edge
      doc.strokeColor("#000").lineWidth(1.2).moveTo(x, yy + lineH).lineTo(x + tableW, yy + lineH).stroke();
      doc.fontSize(9).fillColor("#222").text(String(name || ""), x + 6, yy + 7, { width: nameColW - 12 });
      doc.fontSize(10).fillColor("#000").text(amt == null ? "" : currency(amt), x + nameColW + 6, yy + 6, { width: amtColW - 12, align: "right" });
    };
    // Render only required rows (no extra empty placeholders)
    const rows = Math.max(earnings.length, deductions.length, 1);
    for (let i = 0; i < rows; i++) {
      const e = earnings[i];
      const d = deductions[i];
      if (e) {
        const v = Number(e?.amount || 0);
        totalE += v;
        renderRow(leftX, ly, String(e?.component_name || ""), v);
      } else {
        renderRow(leftX, ly, "", undefined);
      }
      if (d) {
        const v = Number(d?.amount || 0);
        totalD += v;
        renderRow(rightX, ry, String(d?.component_name || ""), v);
      } else {
        renderRow(rightX, ry, "", undefined);
      }
      ly += lineH;
      ry += lineH;
    }

    // Ensure both panels align and draw totals row as header-style
    const tY = Math.max(ly, ry);
    // totals boxes
    fillHeader(leftX, tY, tableW, headH);
    fillHeader(rightX, tY, tableW, headH);
    // column separators on totals
    drawBox(leftX, tY, nameColW, headH);
    drawBox(leftX + nameColW, tY, amtColW, headH);
    drawBox(rightX, tY, nameColW, headH);
    drawBox(rightX + nameColW, tY, amtColW, headH);
    // labels & values
    doc.fontSize(10).fillColor("#000").text("Total Earnings", leftX + 6, tY + 6);
    doc.fontSize(10).fillColor("#000").text(currency(totalE), leftX + nameColW + 6, tY + 5, { width: amtColW - 12, align: "right" });
    doc.fontSize(10).fillColor("#000").text("Total Deductions", rightX + 6, tY + 6);
    doc.fontSize(10).fillColor("#000").text(currency(totalD), rightX + nameColW + 6, tY + 5, { width: amtColW - 12, align: "right" });

    // Net Salary bar
    const netY = tY + headH + 14;
    doc.strokeColor("#cfcfcf").lineWidth(1).moveTo(startX, netY).lineTo(startX + pageWidth, netY).stroke();
    const net = Number(p.net_pay || (totalE - totalD));
    // Emphasized net row with colored background, stronger spacing, and bold value
    const netRowY = netY + 8;
    const netRowH = 30;
    doc.save().fillColor("#e8f2ff").rect(startX, netRowY, pageWidth, netRowH).fill().restore();
    drawBox(startX, netRowY, pageWidth, netRowH);
    doc.fontSize(12).fillColor("#003a8c").text("Net Salary (Take Home)", startX + 8, netRowY + 9, { width: pageWidth * 0.6 });
    doc.fontSize(16).fillColor("#0b5ed7").text(currency(net), startX + pageWidth * 0.6, netRowY + 6, { width: pageWidth * 0.4 - 8, align: "right" });

    // Footer area with extra spacing for a professional layout
    const footerY = doc.page.height - doc.page.margins.bottom - 22;
    doc.fontSize(8).fillColor("#666").text(
      "This is a computer-generated payslip and does not require a signature.",
      startX,
      footerY,
      { width: pageWidth, align: "center" }
    );
    doc.fontSize(8).fillColor("#666").text(
      "Powered by Innovasi Tech Pvt. Ltd.",
      startX,
      footerY + 10,
      { width: pageWidth, align: "right" }
    );
    doc.end();
  } catch (error: any) {
    if (!res.headersSent) res.status(500).json({ error: error.message });
  }
});

// Generate payslip for a single payroll run item (idempotent)
router.post("/run-items/:id/payslip", authenticate, requireManagerOrAdmin, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const itemResult = await client.query(
      `SELECT pri.*, pr.pay_period_start, pr.pay_period_end, pr.pay_date
       FROM payroll_run_items pri
       JOIN payroll_runs pr ON pr.id = pri.payroll_run_id
       WHERE pri.id = $1`,
      [req.params.id]
    );
    if (itemResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Payroll run item not found" });
    }
    const it = itemResult.rows[0];

    // If payslip already exists for this run item, return it
    const existing = await client.query(
      "SELECT * FROM payslips WHERE payroll_run_item_id = $1 LIMIT 1",
      [it.id]
    );
    if (existing.rows.length > 0) {
      await client.query("COMMIT");
      return res.json(existing.rows[0]);
    }

    const ym = String(it.pay_date).slice(0, 7).replace("-", "");
    const payslipNumber = `PS-${ym}-${String(it.payroll_run_id).slice(0, 8)}-${String(it.id).slice(-4).padStart(4, "0")}`;

    const insert = await client.query(
      `INSERT INTO payslips
       (payslip_number, payroll_run_id, payroll_run_item_id, employee_id, pay_period_start, pay_period_end, pay_date, gross_pay, deductions_total, net_pay)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING *`,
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
    await client.query("COMMIT");
    res.status(201).json(insert.rows[0]);
  } catch (error: any) {
    try { await client.query("ROLLBACK"); } catch {}
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});
router.put("/payslips/:id/download", authenticate, requireManagerOrAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE payslips SET status = 'downloaded', downloaded_at = NOW() WHERE id = $1 RETURNING *`,
      [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: "Payslip not found" });
    res.json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get("/salary-process/employee/:employeeId", authenticate, requireManagerOrAdmin, async (req, res) => {
  try {
    // Support either UUID or EMP code in :employeeId
    const client = await pool.connect();
    let resolvedId: string;
    try {
      resolvedId = await resolveEmployeeUuid(client, String(req.params.employeeId));
    } finally {
      client.release();
    }

    const salaryResult = await pool.query(
      `SELECT es.*, e.full_name, e.department, e.designation
       FROM employee_salaries es
       JOIN employees e ON e.id = es.employee_id
       WHERE es.employee_id = $1`,
      [resolvedId]
    );
    if (salaryResult.rows.length === 0) return res.status(404).json({ error: "Salary profile not found" });
    const salary = salaryResult.rows[0];
    const compResult = await pool.query(
      `SELECT esc.value as assigned_value, pc.*
       FROM employee_salary_components esc
       JOIN payroll_components pc ON pc.id = esc.component_id
       WHERE esc.employee_salary_id = $1 AND pc.is_active = true`,
      [salary.id]
    );

    let earning = 0;
    let deduction = 0;
    const components = compResult.rows.map((c) => {
      const raw = c.assigned_value == null ? c.value : c.assigned_value;
      const amount = c.calculation_type === "percentage"
        ? (toNum(salary.basic_salary) * toNum(raw)) / 100
        : toNum(raw);
      if (c.type === "earning") earning += amount;
      if (c.type === "deduction") deduction += amount;
      return { ...c, amount, value: raw };
    });

    const gross_salary = toNum(salary.basic_salary) + earning;
    const net_salary = gross_salary - deduction;

    res.json({
      employee: {
        employee_id: salary.employee_id,
        full_name: salary.full_name,
        department: salary.department,
        designation: salary.designation,
      },
      basic_salary: toNum(salary.basic_salary),
      earnings_total: earning,
      deductions_total: deduction,
      gross_salary,
      net_salary,
      components,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get("/salary-process", authenticate, requireManagerOrAdmin, async (req, res) => {
  try {
    const { employee_id, month, year, payroll_type } = req.query;
    if (!employee_id || !month || !year) {
      return res.status(400).json({ error: "employee_id, month and year are required" });
    }
    // Resolve identifier to UUID
    const client = await pool.connect();
    let resolvedEmployeeId: string;
    try {
      resolvedEmployeeId = await resolveEmployeeUuid(client, String(employee_id));
    } finally {
      client.release();
    }
    const result = await pool.query(
      `SELECT * FROM payroll_salary_processes
       WHERE employee_id = $1 AND month = $2 AND year = $3 AND payroll_type = $4
       LIMIT 1`,
      [resolvedEmployeeId, Number(month), Number(year), String(payroll_type || "provisional")]
    );
    if (result.rows.length === 0) return res.json(null);
    res.json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/salary-process", authenticate, requireManagerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const {
      employee_id,
      month,
      year,
      payroll_type,
      process_type,
      basic,
      allowance,
      increment_amount,
      overtime,
      bonus,
      incentive,
      provident_fund,
      tax,
    } = req.body;
    if (!employee_id || !month || !year) {
      return res.status(400).json({ error: "employee_id, month and year are required" });
    }

    // Resolve identifier to UUID
    const client = await pool.connect();
    let resolvedEmployeeId: string;
    try {
      resolvedEmployeeId = await resolveEmployeeUuid(client, String(employee_id));
    } finally {
      client.release();
    }

    const b = toNum(basic);
    const al = toNum(allowance);
    const inc = toNum(increment_amount);
    const ot = toNum(overtime);
    const bo = toNum(bonus);
    const i = toNum(incentive);
    const pf = toNum(provident_fund);
    const tx = toNum(tax);
    const gross = b + al + inc + ot + bo + i;
    const net = gross - (pf + tx);

    const result = await pool.query(
      `INSERT INTO payroll_salary_processes
       (employee_id, month, year, payroll_type, process_type, basic, allowance, increment_amount, overtime, bonus, incentive, provident_fund, tax, gross_salary, net_salary, status, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'saved',$16)
       ON CONFLICT (employee_id, month, year, payroll_type)
       DO UPDATE SET
         process_type = EXCLUDED.process_type,
         basic = EXCLUDED.basic,
         allowance = EXCLUDED.allowance,
         increment_amount = EXCLUDED.increment_amount,
         overtime = EXCLUDED.overtime,
         bonus = EXCLUDED.bonus,
         incentive = EXCLUDED.incentive,
         provident_fund = EXCLUDED.provident_fund,
         tax = EXCLUDED.tax,
         gross_salary = EXCLUDED.gross_salary,
         net_salary = EXCLUDED.net_salary,
         status = 'saved'
       RETURNING *`,
      [
        resolvedEmployeeId,
        Number(month),
        Number(year),
        String(payroll_type || "provisional"),
        String(process_type || "salary"),
        b,
        al,
        inc,
        ot,
        bo,
        i,
        pf,
        tx,
        gross,
        net,
        req.userId || null,
      ]
    );
    res.json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.put("/salary-process/:id/approve", authenticate, requireManagerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const result = await pool.query(
      `UPDATE payroll_salary_processes
       SET status = 'approved', approved_by = $1, approved_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [req.userId || null, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: "Salary process not found" });
    res.json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/salary-process/:id/payslip", authenticate, requireManagerOrAdmin, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const processResult = await client.query(
      `SELECT psp.*, e.full_name
       FROM payroll_salary_processes psp
       JOIN employees e ON e.id = psp.employee_id
       WHERE psp.id = $1`,
      [req.params.id]
    );
    if (processResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Salary process not found" });
    }
    const p = processResult.rows[0];

    const periodStart = new Date(Date.UTC(Number(p.year), Number(p.month) - 1, 1)).toISOString().slice(0, 10);
    const periodEnd = new Date(Date.UTC(Number(p.year), Number(p.month), 0)).toISOString().slice(0, 10);
    const payDate = periodEnd;

    const runResult = await client.query(
      `INSERT INTO payroll_runs
       (title, frequency, pay_period_start, pay_period_end, pay_date, notes, status, total_employees, gross_pay, net_pay, created_by)
       VALUES ($1,'monthly',$2,$3,$4,$5,'completed',1,$6,$7,$8)
       RETURNING *`,
      [
        `${p.full_name} Salary ${String(p.month).padStart(2, "0")}/${p.year}`,
        periodStart,
        periodEnd,
        payDate,
        `Generated from salary process ${p.id}`,
        p.gross_salary,
        p.net_salary,
        req.userId || null,
      ]
    );
    const run = runResult.rows[0];

    const runItemResult = await client.query(
      `INSERT INTO payroll_run_items
       (payroll_run_id, employee_id, basic_salary, earnings_total, deductions_total, gross_pay, net_pay, components, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,'generated')
       RETURNING *`,
      [
        run.id,
        p.employee_id,
        p.basic,
        p.allowance + p.increment_amount + p.overtime + p.bonus + p.incentive,
        p.provident_fund + p.tax,
        p.gross_salary,
        p.net_salary,
        JSON.stringify([
          { component_name: "Basic", type: "earning", amount: toNum(p.basic) },
          { component_name: "Allowance", type: "earning", amount: toNum(p.allowance) },
          { component_name: "Increment", type: "earning", amount: toNum(p.increment_amount) },
          { component_name: "Overtime", type: "earning", amount: toNum(p.overtime) },
          { component_name: "Bonus", type: "earning", amount: toNum(p.bonus) },
          { component_name: "Incentive", type: "earning", amount: toNum(p.incentive) },
          { component_name: "Provident Fund", type: "deduction", amount: toNum(p.provident_fund) },
          { component_name: "Tax", type: "deduction", amount: toNum(p.tax) },
        ]),
      ]
    );
    const runItem = runItemResult.rows[0];

    const ym = `${p.year}${String(p.month).padStart(2, "0")}`;
    const countRes = await client.query(
      "SELECT COUNT(*)::int AS n FROM payslips WHERE to_char(created_at, 'YYYYMM') = $1",
      [ym]
    );
    const nextNo = Number(countRes.rows[0]?.n || 0) + 1;
    const payslipNumber = `PS-${ym}-${String(nextNo).padStart(4, "0")}`;

    const payslipResult = await client.query(
      `INSERT INTO payslips
       (payslip_number, payroll_run_id, payroll_run_item_id, employee_id, pay_period_start, pay_period_end, pay_date, gross_pay, deductions_total, net_pay, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'generated')
       RETURNING *`,
      [
        payslipNumber,
        run.id,
        runItem.id,
        p.employee_id,
        periodStart,
        periodEnd,
        payDate,
        p.gross_salary,
        p.provident_fund + p.tax,
        p.net_salary,
      ]
    );

    await client.query("COMMIT");
    res.status(201).json(payslipResult.rows[0]);
  } catch (error: any) {
    await client.query("ROLLBACK");
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

export default router;
