import express from "express";
import { pool } from "../db/connection.js";
import { authenticate, AuthRequest } from "../middleware/auth.js";
import { requireManagerOrAdmin } from "../middleware/authorize.js";
import PDFDocument from "pdfkit";

const router = express.Router();

const toNum = (value: any) => {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
};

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

    query += " ORDER BY created_at DESC";
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/components", authenticate, requireManagerOrAdmin, async (req, res) => {
  try {
    const { name, description, type, calculation_type, value, is_active, is_statutory } = req.body;
    if (!name || !type || !calculation_type) {
      return res.status(400).json({ error: "name, type and calculation_type are required" });
    }
    const result = await pool.query(
      `INSERT INTO payroll_components (name, description, type, calculation_type, value, is_active, is_statutory)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [name, description || null, type, calculation_type, toNum(value), is_active ?? true, is_statutory ?? false]
    );
    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.put("/components/:id", authenticate, requireManagerOrAdmin, async (req, res) => {
  try {
    const { name, description, type, calculation_type, value, is_active, is_statutory } = req.body;
    const result = await pool.query(
      `UPDATE payroll_components
       SET name = COALESCE($1, name),
           description = COALESCE($2, description),
           type = COALESCE($3, type),
           calculation_type = COALESCE($4, calculation_type),
           value = COALESCE($5, value),
           is_active = COALESCE($6, is_active),
           is_statutory = COALESCE($7, is_statutory)
       WHERE id = $8
       RETURNING *`,
      [name || null, description || null, type || null, calculation_type || null, value ?? null, is_active ?? null, is_statutory ?? null, req.params.id]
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

// Employee Salaries
router.get("/employee-salaries", authenticate, requireManagerOrAdmin, async (req, res) => {
  try {
    const query = `
      SELECT es.*, e.full_name, e.employee_id, e.department, e.designation,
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

    const employeeCheck = await client.query("SELECT id FROM employees WHERE id = $1", [employee_id]);
    if (employeeCheck.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Employee not found" });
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
      [employee_id, toNum(basic_salary), status || "active", effective_from || new Date().toISOString().slice(0, 10), notes || null]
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
    res.status(500).json({ error: error.message });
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
      `SELECT pri.*, e.full_name, e.employee_id
       FROM payroll_run_items pri
       JOIN employees e ON e.id = pri.employee_id
       WHERE pri.payroll_run_id = $1
       ORDER BY e.full_name ASC`,
      [req.params.id]
    );
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/runs", authenticate, requireManagerOrAdmin, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { title, frequency, pay_period_start, pay_period_end, pay_date, notes } = req.body;
    if (!title || !frequency || !pay_period_start || !pay_period_end || !pay_date) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "title, frequency, pay_period_start, pay_period_end and pay_date are required" });
    }

    const runInsert = await client.query(
      `INSERT INTO payroll_runs (title, frequency, pay_period_start, pay_period_end, pay_date, notes, status, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,'processing',$7) RETURNING *`,
      [title, frequency, pay_period_start, pay_period_end, pay_date, notes || null, req.userId || null]
    );
    const payrollRun = runInsert.rows[0];

    const salariesResult = await client.query(
      `SELECT es.*, e.full_name, e.employee_id
       FROM employee_salaries es
       JOIN employees e ON e.id = es.employee_id
       WHERE es.status = 'active' AND e.status = 'active'`
    );

    let totalGross = 0;
    let totalNet = 0;

    for (const salary of salariesResult.rows) {
      const compResult = await client.query(
        `SELECT esc.value as assigned_value, pc.*
         FROM employee_salary_components esc
         JOIN payroll_components pc ON pc.id = esc.component_id
         WHERE esc.employee_salary_id = $1 AND pc.is_active = true`,
        [salary.id]
      );

      let earnings = 0;
      let deductions = 0;
      const detail = compResult.rows.map((c) => {
        const raw = c.assigned_value == null ? c.value : c.assigned_value;
        const amount = c.calculation_type === "percentage"
          ? (toNum(salary.basic_salary) * toNum(raw)) / 100
          : toNum(raw);

        if (c.type === "earning") earnings += amount;
        if (c.type === "deduction") deductions += amount;

        return {
          component_id: c.id,
          component_name: c.name,
          type: c.type,
          calculation_type: c.calculation_type,
          value: raw,
          amount,
        };
      });

      const gross = toNum(salary.basic_salary) + earnings;
      const net = gross - deductions;
      totalGross += gross;
      totalNet += net;

      const runItemInsert = await client.query(
        `INSERT INTO payroll_run_items
         (payroll_run_id, employee_id, employee_salary_id, basic_salary, earnings_total, deductions_total, gross_pay, net_pay, components)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb)
         RETURNING *`,
        [payrollRun.id, salary.employee_id, salary.id, salary.basic_salary, earnings, deductions, gross, net, JSON.stringify(detail)]
      );
      const runItem = runItemInsert.rows[0];

      const ym = String(pay_date).slice(0, 7).replace("-", "");
      const countRes = await client.query(
        "SELECT COUNT(*)::int AS n FROM payslips WHERE to_char(created_at, 'YYYYMM') = $1",
        [ym]
      );
      const nextNo = Number(countRes.rows[0]?.n || 0) + 1;
      const payslipNumber = `PS-${ym}-${String(nextNo).padStart(4, "0")}`;

      await client.query(
        `INSERT INTO payslips
         (payslip_number, payroll_run_id, payroll_run_item_id, employee_id, pay_period_start, pay_period_end, pay_date, gross_pay, deductions_total, net_pay)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [payslipNumber, payrollRun.id, runItem.id, salary.employee_id, pay_period_start, pay_period_end, pay_date, gross, deductions, net]
      );
    }

    const finalRunResult = await client.query(
      `UPDATE payroll_runs
       SET status = 'completed',
           total_employees = $1,
           gross_pay = $2,
           net_pay = $3
       WHERE id = $4 RETURNING *`,
      [salariesResult.rows.length, totalGross, totalNet, payrollRun.id]
    );

    await client.query("COMMIT");
    res.status(201).json(finalRunResult.rows[0]);
  } catch (error: any) {
    await client.query("ROLLBACK");
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

router.get("/payslips", authenticate, requireManagerOrAdmin, async (req, res) => {
  try {
    const { employee_id, status, search, from, to } = req.query;
    let query = `
      SELECT p.*, e.full_name, e.employee_id as employee_code
      FROM payslips p
      JOIN employees e ON e.id = p.employee_id
      WHERE 1=1`;
    const params: any[] = [];
    if (employee_id) {
      params.push(employee_id);
      query += ` AND p.employee_id = $${params.length}`;
    }
    if (status && status !== "all") {
      params.push(status);
      query += ` AND p.status = $${params.length}`;
    }
    if (search) {
      params.push(`%${String(search)}%`);
      query += ` AND (p.payslip_number ILIKE $${params.length} OR e.full_name ILIKE $${params.length})`;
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

router.get("/payslips/:id/pdf", authenticate, requireManagerOrAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT p.*, e.full_name, e.employee_id as employee_code, pri.components
       FROM payslips p
       JOIN employees e ON e.id = p.employee_id
       LEFT JOIN payroll_run_items pri ON pri.id = p.payroll_run_item_id
       WHERE p.id = $1`,
      [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: "Payslip not found" });
    const p = result.rows[0];

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${p.payslip_number}.pdf"`);

    const doc = new PDFDocument({ margin: 40 });
    doc.pipe(res);

    doc.fontSize(18).text("Innovasi Hrm - Payslip", { align: "center" });
    doc.moveDown();
    doc.fontSize(12).text(`Payslip No: ${p.payslip_number}`);
    doc.text(`Employee: ${p.full_name} (${p.employee_code})`);
    doc.text(`Pay Period: ${p.pay_period_start} to ${p.pay_period_end}`);
    doc.text(`Pay Date: ${p.pay_date}`);
    doc.moveDown();

    doc.fontSize(13).text("Salary Summary");
    doc.moveDown(0.5);
    doc.fontSize(11).text(`Gross Pay: ${Number(p.gross_pay).toFixed(2)}`);
    doc.text(`Deductions: ${Number(p.deductions_total).toFixed(2)}`);
    doc.text(`Net Pay: ${Number(p.net_pay).toFixed(2)}`);
    doc.moveDown();

    const items = Array.isArray(p.components) ? p.components : [];
    if (items.length > 0) {
      doc.fontSize(13).text("Components");
      doc.moveDown(0.5);
      items.forEach((it: any) => {
        doc.fontSize(10).text(`${it.component_name || "Component"} (${it.type || "-"}) : ${Number(it.amount || 0).toFixed(2)}`);
      });
    }
    doc.end();
  } catch (error: any) {
    if (!res.headersSent) res.status(500).json({ error: error.message });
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
    const salaryResult = await pool.query(
      `SELECT es.*, e.full_name, e.department, e.designation
       FROM employee_salaries es
       JOIN employees e ON e.id = es.employee_id
       WHERE es.employee_id = $1`,
      [req.params.employeeId]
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
    const result = await pool.query(
      `SELECT * FROM payroll_salary_processes
       WHERE employee_id = $1 AND month = $2 AND year = $3 AND payroll_type = $4
       LIMIT 1`,
      [employee_id, Number(month), Number(year), String(payroll_type || "provisional")]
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
        employee_id,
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
