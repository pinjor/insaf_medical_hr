/**
 * QA: monthly payroll bonus flow (DB + calculation helpers).
 * Usage: npx tsx server/scripts/qa_monthly_bonus.ts
 */
import { pool } from "../db/connection.js";
import {
  buildPermanentComponentTotals,
  calcComponentAmount,
  parsePeriodMonthYear,
} from "../lib/payroll-calculations.js";

const log = (ok: boolean, msg: string) => console.log(`${ok ? "✓" : "✗"} ${msg}`);

async function main() {
  console.log("== Monthly bonus QA ==\n");
  let failed = 0;
  const fail = (msg: string) => {
    failed++;
    log(false, msg);
  };
  const pass = (msg: string) => log(true, msg);

  // Unit checks
  const { month, year } = parsePeriodMonthYear("2026-05-31");
  if (month !== 5 || year !== 2026) fail(`parsePeriodMonthYear got ${month}/${year}`);
  else pass("parsePeriodMonthYear");

  const basicAmt = calcComponentAmount("percentage", 10, 50000, { percentageBase: "basic" });
  if (basicAmt !== 5000) fail(`basic 10% expected 5000 got ${basicAmt}`);
  else pass("calcComponentAmount basic %");

  const grossAmt = calcComponentAmount("percentage", 100, 50000, {
    percentageBase: "gross",
    grossForPercentage: 70000,
  });
  if (grossAmt !== 70000) fail(`gross 100% expected 70000 got ${grossAmt}`);
  else pass("calcComponentAmount gross %");

  const perm = buildPermanentComponentTotals(
    [
      {
        id: "1",
        name: "HRA",
        type: "earning",
        calculation_type: "percentage",
        value: 20,
        assigned_value: null,
      },
    ],
    50000
  );
  if (perm.recurringGross !== 60000) fail(`recurringGross expected 60000 got ${perm.recurringGross}`);
  else pass("buildPermanentComponentTotals");

  // Schema
  const tables = await pool.query(`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name IN ('payroll_monthly_batches', 'payroll_monthly_assignments')
    ORDER BY table_name`);
  if (tables.rows.length !== 2) {
    fail(`monthly tables missing (run migration 030). Found: ${tables.rows.map((r) => r.table_name).join(", ")}`);
  } else pass("migration tables exist");

  const cols = await pool.query(`
    SELECT column_name FROM information_schema.columns
    WHERE table_name = 'payroll_components' AND column_name IN ('scope', 'percentage_base')`);
  if (cols.rows.length < 2) fail("payroll_components.scope / percentage_base columns missing");
  else pass("payroll_components extended columns");

  // Create monthly component + salary + batch via SQL (rollback)
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const comp = await client.query(
      `INSERT INTO payroll_components (name, description, type, calculation_type, value, scope, percentage_base)
       VALUES ('QA Eid Bonus', 'test', 'earning', 'percentage', 50, 'monthly', 'basic')
       ON CONFLICT (name) DO UPDATE SET scope = 'monthly', is_active = true
       RETURNING id`
    );
    const componentId = comp.rows[0].id;

    const emp = await client.query(
      `SELECT e.id FROM employees e
       INNER JOIN employee_salaries es ON es.employee_id = e.id AND es.status = 'active'
       LIMIT 1`
    );
    if (emp.rows.length === 0) {
      console.log("⚠ no employee with active salary — skip integration batch test");
      await client.query("ROLLBACK");
    } else {
      const employeeId = emp.rows[0].id;
      const sal = await client.query(
        `SELECT basic_salary FROM employee_salaries WHERE employee_id = $1 AND status = 'active' LIMIT 1`,
        [employeeId]
      );
      const basic = Number(sal.rows[0].basic_salary);

      const batch = await client.query(
        `INSERT INTO payroll_monthly_batches
         (batch_name, year, month, component_id, calculation_type, value, percentage_base)
         VALUES ('QA Batch', 2099, 1, $1, 'percentage', 10, 'basic')
         RETURNING id`,
        [componentId]
      );
      const batchId = batch.rows[0].id;
      const expected = Number(((basic * 10) / 100).toFixed(2));

      await client.query(
        `INSERT INTO payroll_monthly_assignments (batch_id, employee_id, amount) VALUES ($1,$2,$3)`,
        [batchId, employeeId, expected]
      );

      const loaded = await client.query(
        `SELECT pma.amount, pmb.value, pmb.percentage_base
         FROM payroll_monthly_assignments pma
         JOIN payroll_monthly_batches pmb ON pmb.id = pma.batch_id
         WHERE pma.batch_id = $1 AND pma.employee_id = $2`,
        [batchId, employeeId]
      );
      if (Number(loaded.rows[0].amount) !== expected) {
        fail(`stored amount ${loaded.rows[0].amount} !== expected ${expected}`);
      } else pass(`DB assignment amount (${expected})`);

      // Simulate run merge query
      const monthlyRows = await client.query(
        `SELECT pma.employee_id, pmb.calculation_type, pmb.value, pmb.percentage_base,
                pc.type, pc.name AS component_name
         FROM payroll_monthly_assignments pma
         JOIN payroll_monthly_batches pmb ON pmb.id = pma.batch_id
         JOIN payroll_components pc ON pc.id = pmb.component_id
         WHERE pmb.year = 2099 AND pmb.month = 1 AND pma.employee_id = $1`,
        [employeeId]
      );
      if (monthlyRows.rows.length !== 1) fail("monthly rows for test period not found");
      else pass("run-period monthly lookup");

      await client.query("ROLLBACK");
      pass("transaction rolled back (no test data left)");
    }
  } catch (e: any) {
    try {
      await client.query("ROLLBACK");
    } catch {
      /* ignore */
    }
    fail(`integration error: ${e.message}`);
  } finally {
    client.release();
  }

  console.log(`\n== Done: ${failed === 0 ? "ALL PASSED" : `${failed} FAILED`} ==`);
  await pool.end();
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
