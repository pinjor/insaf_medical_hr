/**
 * Test script to verify employee save functionality
 * Run with: npx tsx server/scripts/test-employee-save.ts
 */

import { pool } from "../db/connection.js";

async function testEmployeeSave() {
  const client = await pool.connect();
  try {
    console.log("Testing employee save...");
    
    // Start transaction
    await client.query("BEGIN");
    console.log("✓ Transaction started");

    // Test data
    const testEmployee = {
      user_id: null as string | null,
      employee_id: `TEST-${Date.now()}`,
      full_name: "Test Employee",
      email: `test-${Date.now()}@test.com`,
      phone: "+880-1712-345678",
      department: "Testing",
      designation: "Test Role",
      location: "Dhaka",
      address: "Test Address",
      emergency_contact: "+880-1712-345679",
      join_date: new Date().toISOString().split("T")[0],
      status: "active",
      avatar: "TE",
    };

    // First, create a test user
    const bcrypt = (await import("bcryptjs")).default;
    const crypto = await import("crypto");
    const defaultPassword = crypto.randomBytes(16).toString("hex");
    const passwordHash = await bcrypt.hash(defaultPassword, 10);
    
    const newUser = await client.query(
      "INSERT INTO users (email, password_hash, full_name, role) VALUES ($1, $2, $3, $4) RETURNING id",
      [testEmployee.email, passwordHash, testEmployee.full_name, "employee"]
    );
    testEmployee.user_id = newUser.rows[0].id;
    console.log("✓ Test user created:", testEmployee.user_id);

    // Insert employee
    const result = await client.query(
      `INSERT INTO employees (
        user_id, employee_id, full_name, email, phone, department, designation,
        location, address, emergency_contact, join_date, status, avatar
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *`,
      [
        testEmployee.user_id,
        testEmployee.employee_id,
        testEmployee.full_name,
        testEmployee.email,
        testEmployee.phone,
        testEmployee.department,
        testEmployee.designation,
        testEmployee.location,
        testEmployee.address,
        testEmployee.emergency_contact,
        testEmployee.join_date,
        testEmployee.status,
        testEmployee.avatar,
      ]
    );

    console.log("✓ Employee inserted:", result.rows[0].id);

    // Commit transaction
    await client.query("COMMIT");
    console.log("✓ Transaction committed");

    // Verify the employee was saved
    const verifyResult = await client.query(
      "SELECT * FROM employees WHERE id = $1",
      [result.rows[0].id]
    );

    if (verifyResult.rows.length > 0) {
      console.log("✅ SUCCESS: Employee saved to database!");
      console.log("Employee details:", JSON.stringify(verifyResult.rows[0], null, 2));
      
      // Clean up test data
      await client.query("DELETE FROM employees WHERE id = $1", [result.rows[0].id]);
      await client.query("DELETE FROM users WHERE id = $1", [testEmployee.user_id]);
      console.log("✓ Test data cleaned up");
    } else {
      console.error("❌ FAILED: Employee not found in database after commit!");
    }
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("❌ ERROR:", error.message);
    console.error("Stack:", error.stack);
  } finally {
    client.release();
    await pool.end();
  }
}

testEmployeeSave();
