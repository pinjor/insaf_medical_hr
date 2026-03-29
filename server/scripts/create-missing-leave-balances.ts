import { pool } from "../db/connection.js";

async function createMissingLeaveBalances() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    
    console.log("Creating missing leave balances for all employees...");
    
    // Get all active employees
    const employeesResult = await client.query(
      "SELECT id, full_name, email FROM employees WHERE status = 'active'"
    );
    console.log(`Found ${employeesResult.rows.length} active employees`);
    
    // Get all leave types
    const leaveTypesResult = await client.query(
      "SELECT id, name, max_days FROM leave_types ORDER BY name ASC"
    );
    console.log(`Found ${leaveTypesResult.rows.length} leave types`);
    
    const currentYear = new Date().getFullYear();
    let createdCount = 0;
    let skippedCount = 0;
    
    for (const employee of employeesResult.rows) {
      for (const leaveType of leaveTypesResult.rows) {
        const maxDays = leaveType.max_days || 0;
        if (maxDays > 0) {
          // Check if balance already exists
          const existingBalance = await client.query(
            `SELECT id FROM leave_balances 
             WHERE employee_id = $1 AND leave_type_id = $2 AND year = $3`,
            [employee.id, leaveType.id, currentYear]
          );
          
          if (existingBalance.rows.length === 0) {
            // Create balance
            await client.query(
              `INSERT INTO leave_balances (employee_id, leave_type_id, opening_balance, total_days, used_days, remaining_days, year)
               VALUES ($1, $2, $3, $3, 0, $3, $4)`,
              [employee.id, leaveType.id, maxDays, currentYear]
            );
            createdCount++;
            console.log(`✓ Created balance for ${employee.full_name} - ${leaveType.name} (${maxDays} days)`);
          } else {
            skippedCount++;
          }
        }
      }
    }
    
    await client.query("COMMIT");
    console.log(`\n✅ Completed! Created ${createdCount} leave balances, skipped ${skippedCount} existing balances`);
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Error creating leave balances:", error);
    throw error;
  } finally {
    client.release();
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  createMissingLeaveBalances()
    .then(() => {
      console.log("Done!");
      process.exit(0);
    })
    .catch((error) => {
      console.error("Failed:", error);
      process.exit(1);
    });
}

export { createMissingLeaveBalances };
