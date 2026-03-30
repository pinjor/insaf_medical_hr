import express from "express";
import { pool } from "../db/connection.js";
import { authenticate, AuthRequest } from "../middleware/auth.js";
import { requireManagerOrAdmin } from "../middleware/authorize.js";
import { auditService, getRequestMetadata } from "../services/audit.js";

const router = express.Router();

const devLog = (...args: any[]) => {
  if (process.env.NODE_ENV !== "production") console.log(...args);
};
const getParamAsString = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0] || "";
  return value || "";
};

// Get all employees (Admin and Manager only)
router.get("/", authenticate, requireManagerOrAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM employees ORDER BY full_name ASC"
    );
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get current user's employee record (must be before /:id route)
router.get("/me", authenticate, async (req: AuthRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: "User ID not found in authentication token" });
    }

    const result = await pool.query("SELECT * FROM employees WHERE user_id = $1", [
      req.userId,
    ]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Employee record not found for current user" });
    }
    
    res.json(result.rows[0]);
  } catch (error: any) {
    console.error("Get employee me error:", error);
    res.status(500).json({ 
      error: process.env.NODE_ENV === "development" ? error.message : "Internal server error"
    });
  }
});

// Get employee by user ID (must be before /:id route)
router.get("/user/:userId", authenticate, async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM employees WHERE user_id = $1", [
      req.params.userId,
    ]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Employee not found" });
    }
    res.json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Search employees (must be before /:id route)
router.get("/search/:query", authenticate, async (req, res) => {
  try {
    const query = `%${req.params.query}%`;
    const result = await pool.query(
      `SELECT * FROM employees 
       WHERE full_name ILIKE $1 OR email ILIKE $1 OR department ILIKE $1
       ORDER BY full_name ASC`,
      [query]
    );
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get direct reports of an employee (Manager/Admin only) - must be before /:id route
router.get("/:id/reports", authenticate, async (req: AuthRequest, res) => {
  try {
    const userRole = (req.user?.role || "employee") as string;
    if (userRole !== "admin" && userRole !== "manager") {
      return res.status(403).json({ error: "Only admins and managers can view reports" });
    }

    const result = await pool.query(
      `SELECT id, employee_id, full_name, email, department, designation, status, created_at
       FROM employees 
       WHERE manager_id = $1 
       ORDER BY full_name ASC`,
      [req.params.id]
    );
    res.json(result.rows);
  } catch (error: any) {
    console.error("Get reports error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get manager information for an employee - must be before /:id route
router.get("/:id/manager", authenticate, async (req: AuthRequest, res) => {
  try {
    devLog(`[GET /employees/:id/manager] Request for employee ID: ${req.params.id}`);
    
    // First check if employee exists and has a manager_id
    const employeeCheck = await pool.query(
      `SELECT id, manager_id FROM employees WHERE id = $1`,
      [req.params.id]
    );
    
    if (employeeCheck.rows.length === 0) {
      devLog(`[GET /employees/:id/manager] Employee not found: ${req.params.id}`);
      return res.status(404).json({ error: "Employee not found" });
    }
    
    const employee = employeeCheck.rows[0];
    if (!employee.manager_id) {
      devLog(`[GET /employees/:id/manager] Employee has no manager_id: ${req.params.id}`);
      return res.status(404).json({ error: "Manager not found for this employee" });
    }
    
    // Get manager details
    const result = await pool.query(
      `SELECT m.id, m.employee_id, m.full_name, m.email, m.department, m.designation, m.status
       FROM employees m
       WHERE m.id = $1`,
      [employee.manager_id]
    );
    
    if (result.rows.length === 0) {
      devLog(`[GET /employees/:id/manager] Manager not found: ${employee.manager_id}`);
      return res.status(404).json({ error: "Manager not found for this employee" });
    }
    
    devLog(`[GET /employees/:id/manager] Success: Found manager ${result.rows[0].full_name}`);
    res.json(result.rows[0]);
  } catch (error: any) {
    console.error("Get manager error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get employee by ID (must be last to avoid conflicts)
router.get("/:id", authenticate, async (req: AuthRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: "User not authenticated" });
    }

    const actor = await pool.query("SELECT role FROM users WHERE id = $1", [req.userId]);
    if (actor.rows.length === 0) {
      return res.status(401).json({ error: "User not found" });
    }
    const role = String(actor.rows[0].role || "employee");

    const result = await pool.query("SELECT * FROM employees WHERE id = $1", [
      req.params.id,
    ]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Employee not found" });
    }
    const employee = result.rows[0];

    // RBAC: employee can only view own profile; admin/manager can view any profile
    if (role === "employee" && String(employee.user_id) !== String(req.userId)) {
      return res.status(403).json({ error: "You can only view your own employee record" });
    }

    res.json(employee);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create employee (Admin and Manager only)
router.post("/", authenticate, requireManagerOrAdmin, async (req: AuthRequest, res) => {
  devLog("[POST /employees] Employee creation request received");
  devLog("[POST /employees] User ID:", req.userId);
  devLog("[POST /employees] User role:", req.user?.role);
  devLog("[POST /employees] Request body:", JSON.stringify(req.body, null, 2));
  
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    devLog("[POST /employees] Transaction started");

    const {
      user_id,
      employee_id,
      full_name,
      email,
      phone,
      department,
      designation,
      location,
      address,
      manager_id,
      emergency_contact,
      join_date,
      status,
      avatar,
      default_shift_template_id,
    } = req.body;

    // Validate required fields
    if (!full_name || !email) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "full_name and email are required" });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Invalid email format" });
    }

    // Validate manager_id if provided (validation happens after employee is created to check for cycles)

    let finalUserId = user_id;

    // If no user_id provided, check if user exists by email, or create new user
    if (!finalUserId && email) {
      const existingUser = await client.query("SELECT id FROM users WHERE email = $1", [email]);
      
      if (existingUser.rows.length > 0) {
        finalUserId = existingUser.rows[0].id;
      } else {
        // Create a new user with default password "password123" (employee should change it)
        const bcrypt = (await import("bcryptjs")).default;
        const defaultPassword = "password123";
        const passwordHash = await bcrypt.hash(defaultPassword, 10);
        
        devLog("[POST /employees] Creating new user with default password for email:", email);
        const newUser = await client.query(
          "INSERT INTO users (email, password_hash, full_name, role, must_change_password) VALUES ($1, $2, $3, $4, true) RETURNING id",
          [email, passwordHash, full_name || email.split("@")[0], "employee"]
        );
        finalUserId = newUser.rows[0].id;
        devLog("[POST /employees] Created new user with ID:", finalUserId);
      }
    }

    if (!finalUserId) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "User ID or email is required" });
    }

    // Validate provided employee_id if present (must be numeric-only)
    if (employee_id && !/^[0-9]+$/.test(String(employee_id))) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "employee_id must be numeric only" });
    }

    // Check for duplicate employee_id and generate unique numeric one
    let generatedEmployeeId = employee_id || String(Date.now()).slice(-9);
    let attempts = 0;
    while (attempts < 5) {
      const duplicateCheck = await client.query(
        "SELECT id FROM employees WHERE employee_id = $1",
        [generatedEmployeeId]
      );

      if (duplicateCheck.rows.length === 0) {
        break; // Unique ID found
      }

      // Generate new numeric ID
      generatedEmployeeId = String(Date.now() + Math.floor(Math.random() * 1000)).slice(-9);
      attempts++;
    }

    if (attempts >= 5) {
      await client.query("ROLLBACK");
      return res.status(500).json({ error: "Failed to generate unique employee ID" });
    }

    // Generate avatar from name if not provided
    const generatedAvatar = avatar || (full_name 
      ? full_name.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2)
      : "U");
    
    devLog("[POST /employees] Avatar provided:", avatar ? "Yes (base64 image)" : "No (will use initials)");
    if (avatar && avatar.startsWith("data:image")) {
      devLog("[POST /employees] Avatar is base64 image, length:", avatar.length);
    }

    // Create employee
    devLog("Creating employee with data:", {
      finalUserId,
      generatedEmployeeId,
      full_name,
      email,
      department,
      designation,
      status: status || "active",
    });

    const result = await client.query(
      `INSERT INTO employees (
        user_id, employee_id, full_name, email, phone, department, designation,
        location, address, manager_id, emergency_contact, join_date, status, avatar, default_shift_template_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      RETURNING *`,
      [
        finalUserId,
        generatedEmployeeId,
        full_name,
        email,
        phone || null,
        department || null,
        designation || null,
        location || null,
        address || null,
        manager_id || null,
        emergency_contact || null,
        join_date || new Date().toISOString().split("T")[0],
        status || "active",
        generatedAvatar,
        default_shift_template_id || null,
      ]
    );

    devLog("Employee inserted successfully, ID:", result.rows[0].id);
    
    const newEmployeeId = result.rows[0].id;
    const currentYear = new Date().getFullYear();
    
    // Create leave balances for all leave types
    devLog("[POST /employees] Creating leave balances for new employee");
    try {
      const leaveTypesResult = await client.query(
        "SELECT id, name, max_days FROM leave_types ORDER BY name ASC"
      );
      
      devLog(`[POST /employees] Found ${leaveTypesResult.rows.length} leave types to create balances for`);
      
      for (const leaveType of leaveTypesResult.rows) {
        const maxDays = leaveType.max_days || 0;
        if (maxDays > 0) {
          try {
            await client.query(
              `INSERT INTO leave_balances (employee_id, leave_type_id, opening_balance, total_days, used_days, remaining_days, year)
               VALUES ($1, $2, $3, $3, 0, $3, $4)
               ON CONFLICT (employee_id, leave_type_id, year) DO NOTHING`,
              [newEmployeeId, leaveType.id, maxDays, currentYear]
            );
            devLog(`[POST /employees] ✓ Created leave balance for ${leaveType.name} (${maxDays} days)`);
          } catch (balanceError: any) {
            console.error(`[POST /employees] ✗ Error creating balance for ${leaveType.name}:`, balanceError.message);
            // Continue with other leave types even if one fails
          }
        } else {
          devLog(`[POST /employees] ⚠ Skipping ${leaveType.name} (max_days is 0 or invalid)`);
        }
      }
      devLog("[POST /employees] Leave balances creation completed");
    } catch (leaveBalanceError: any) {
      console.error("[POST /employees] Error creating leave balances:", leaveBalanceError);
      // Don't fail employee creation if leave balance creation fails, but log it
    }

    // Validate manager_id after employee creation (to check for circular references)
    if (manager_id) {
      // Prevent circular reference: check if the manager is a report of this employee
      const circularCheck = await client.query(
        `WITH RECURSIVE reports AS (
          SELECT id, manager_id FROM employees WHERE id = $1
          UNION ALL
          SELECT e.id, e.manager_id FROM employees e
          INNER JOIN reports r ON e.manager_id = r.id
        )
        SELECT id FROM reports WHERE id = $2`,
        [result.rows[0].id, manager_id]
      );
      if (circularCheck.rows.length > 0) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: "Cannot create circular reporting relationship" });
      }

      // Verify manager exists and is active
      const managerResult = await client.query(
        "SELECT id, status FROM employees WHERE id = $1",
        [manager_id]
      );
      if (managerResult.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "Manager not found" });
      }
      if (managerResult.rows[0].status !== "active") {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: "Manager must be active" });
      }
    }

    await client.query("COMMIT");
    devLog("Transaction committed successfully");

    // Verify employee was saved by querying it back
    const verifyResult = await client.query(
      "SELECT * FROM employees WHERE id = $1",
      [result.rows[0].id]
    );
    
    if (verifyResult.rows.length === 0) {
      console.error("ERROR: Employee not found after commit!");
      return res.status(500).json({ error: "Employee was not saved to database" });
    }
    
    devLog("✓ Verified employee exists in database:", verifyResult.rows[0].id);

    // Audit log (non-blocking - if it fails, employee is still saved)
    try {
      const metadata = getRequestMetadata(req);
      await auditService.log({
        user_id: req.userId,
        employee_id: result.rows[0].id,
        action: "EMPLOYEE_CREATED",
        entity_type: "employee",
        entity_id: result.rows[0].id,
        new_values: {
          employee_id: generatedEmployeeId,
          full_name,
          email,
          department,
          designation,
          status: status || "active",
        },
        ...metadata,
      });
      devLog("✓ Audit log created");
    } catch (auditError: any) {
      console.error("Warning: Audit log failed (employee still saved):", auditError.message);
    }

    devLog("[POST /employees] Sending response with employee data");
    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("[POST /employees] Create employee error:", error);
    console.error("[POST /employees] Error stack:", error.stack);
    res.status(500).json({ 
      error: process.env.NODE_ENV === "development" ? error.message : "Internal server error",
      details: process.env.NODE_ENV === "development" ? error.stack : undefined
    });
  } finally {
    client.release();
    devLog("[POST /employees] Database client released");
  }
});

// Update employee (Admin and Manager only, or own profile)
router.put("/:id", authenticate, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Check if user is admin/manager or updating their own profile
    const userRole = (req.user?.role || "employee") as string;
    if (userRole !== "admin" && userRole !== "manager") {
      // Check if updating own profile
      const employeeResult = await client.query(
        "SELECT user_id FROM employees WHERE id = $1",
        [req.params.id]
      );
      if (employeeResult.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "Employee not found" });
      }
      if (employeeResult.rows[0].user_id !== req.userId) {
        await client.query("ROLLBACK");
        return res.status(403).json({ error: "You can only update your own profile" });
      }
    }

    // Get existing employee for audit
    const existingResult = await client.query(
      "SELECT * FROM employees WHERE id = $1",
      [req.params.id]
    );

    if (existingResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Employee not found" });
    }

    const existing = existingResult.rows[0];

    try {
      const { validateEmployeeUpdate, ALLOWED_EMPLOYEE_FIELDS } = await import("../middleware/validation.js");
      
      // Validate allowed fields to prevent SQL injection
      const updates = req.body;
      const invalidFields = Object.keys(updates).filter(
        (key) => !ALLOWED_EMPLOYEE_FIELDS.includes(key)
      );

      if (invalidFields.length > 0) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          error: `Invalid fields: ${invalidFields.join(", ")}`,
        });
      }

      // Validate email format if provided
      if (updates.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(updates.email)) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: "Invalid email format" });
      }

      // Validate manager_id if provided
      if (updates.manager_id !== undefined) {
        // Prevent self-reporting
        if (updates.manager_id === req.params.id) {
          await client.query("ROLLBACK");
          return res.status(400).json({ error: "Employee cannot be their own manager" });
        }

        // If setting a manager, validate it exists and is active
        if (updates.manager_id) {
          const managerResult = await client.query(
            "SELECT id, status FROM employees WHERE id = $1",
            [updates.manager_id]
          );
          if (managerResult.rows.length === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({ error: "Manager not found" });
          }
          if (managerResult.rows[0].status !== "active") {
            await client.query("ROLLBACK");
            return res.status(400).json({ error: "Manager must be active" });
          }

          // Prevent circular reference: check if the new manager is a report of this employee
          const circularCheck = await client.query(
            `WITH RECURSIVE reports AS (
              SELECT id, manager_id FROM employees WHERE id = $1
              UNION ALL
              SELECT e.id, e.manager_id FROM employees e
              INNER JOIN reports r ON e.manager_id = r.id
            )
            SELECT id FROM reports WHERE id = $2`,
            [req.params.id, updates.manager_id]
          );
          if (circularCheck.rows.length > 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({ error: "Cannot create circular reporting relationship" });
          }
        }
      }

      // Build safe update query with parameterized values
      const fields: string[] = [];
      const values: any[] = [];
      let paramIndex = 1;

      for (const [key, value] of Object.entries(updates)) {
        if (ALLOWED_EMPLOYEE_FIELDS.includes(key)) {
          fields.push(`${key} = $${paramIndex}`);
          values.push(value);
          paramIndex++;
          
          // Log avatar updates
          if (key === "avatar") {
            const avatarValue = typeof value === "string" ? value : "";
            devLog(
              "[PUT /employees/:id] Avatar update:",
              avatarValue
                ? (avatarValue.startsWith("data:image")
                    ? `Base64 image (${avatarValue.length} chars)`
                    : `Other (${avatarValue.length} chars)`)
                : "null"
            );
          }
        }
      }

      if (fields.length === 0) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: "No valid fields to update" });
      }

      // Add id as last parameter
      const employeeIdParam = getParamAsString(req.params.id);
      values.push(employeeIdParam);
      const idParam = `$${paramIndex}`;

      const result = await client.query(
        `UPDATE employees SET ${fields.join(", ")}, updated_at = NOW() WHERE id = ${idParam} RETURNING *`,
        values
      );

      await client.query("COMMIT");

      // Audit log
      const metadata = getRequestMetadata(req);
      await auditService.log({
        user_id: req.userId,
        employee_id: getParamAsString(req.params.id),
        action: "EMPLOYEE_UPDATED",
        entity_type: "employee",
        entity_id: getParamAsString(req.params.id),
        old_values: existing,
        new_values: result.rows[0],
        ...metadata,
      });

      res.json(result.rows[0]);
    } catch (error: any) {
      await client.query("ROLLBACK");
      throw error;
    }
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Update employee error:", error);
    res.status(500).json({ 
      error: process.env.NODE_ENV === "development" ? error.message : "Internal server error" 
    });
  } finally {
    client.release();
  }
});

// Delete employee (Admin only)
router.delete("/:id", authenticate, async (req: AuthRequest, res) => {
  const userRole = (req.user?.role || "employee") as string;
  if (userRole !== "admin") {
    return res.status(403).json({ error: "Only admins can delete employees" });
  }
  
  try {
    // Get employee before deletion for audit
    const employeeIdParam = getParamAsString(req.params.id);
    const existingResult = await pool.query("SELECT * FROM employees WHERE id = $1", [employeeIdParam]);
    
    const result = await pool.query("DELETE FROM employees WHERE id = $1 RETURNING *", [
      employeeIdParam,
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Employee not found" });
    }

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      employee_id: employeeIdParam,
      action: "EMPLOYEE_DELETED",
      entity_type: "employee",
      entity_id: employeeIdParam,
      old_values: existingResult.rows[0],
      ...metadata,
    });

    res.json({ message: "Employee deleted successfully" });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});


export default router;
