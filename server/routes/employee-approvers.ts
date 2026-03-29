import express from "express";
import { pool } from "../db/connection.js";
import { authenticate, AuthRequest } from "../middleware/auth.js";
import { requireAdmin, requireManagerOrAdmin } from "../middleware/authorize.js";
import { auditService, getRequestMetadata } from "../services/audit.js";

const router = express.Router();
const getParamAsString = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0] || "";
  return value || "";
};

// Get approvers for an employee (Admin/Manager only)
router.get("/employee/:employeeId", authenticate, requireManagerOrAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT ea.*, 
              e1.full_name as employee_name,
              e2.full_name as approver_name,
              e2.employee_id as approver_code,
              u.email as approver_email
       FROM employee_approvers ea
       JOIN employees e1 ON ea.employee_id = e1.id
       JOIN employees e2 ON ea.approver_id = e2.id
       LEFT JOIN users u ON e2.user_id = u.id
       WHERE ea.employee_id = $1
       ORDER BY ea.approval_level ASC, e2.full_name ASC`,
      [req.params.employeeId]
    );
    res.json(result.rows);
  } catch (error: any) {
    console.error("Get employee approvers error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get employees assigned to an approver
router.get("/approver/:approverId", authenticate, async (req: AuthRequest, res) => {
  try {
    const userRole = (req.user?.role || "employee") as string;
    const approverId = req.params.approverId;

    // Verify approver is the current user or admin/manager
    if (userRole !== "admin" && userRole !== "manager") {
      const employeeResult = await pool.query(
        "SELECT id FROM employees WHERE user_id = $1",
        [req.userId]
      );
      if (employeeResult.rows.length === 0 || employeeResult.rows[0].id !== approverId) {
        return res.status(403).json({ error: "You can only view your own assigned employees" });
      }
    }

    const result = await pool.query(
      `SELECT ea.*, 
              e1.full_name as employee_name,
              e1.employee_id as employee_code,
              e1.department,
              e1.designation
       FROM employee_approvers ea
       JOIN employees e1 ON ea.employee_id = e1.id
       WHERE ea.approver_id = $1
       ORDER BY e1.full_name ASC`,
      [approverId]
    );
    res.json(result.rows);
  } catch (error: any) {
    console.error("Get approver employees error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Assign approver to employee (Admin only)
router.post("/", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { employee_id, approver_id, can_approve_leave, can_approve_expense, can_reconcile_attendance, approval_level } = req.body;

    if (!employee_id || !approver_id) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "employee_id and approver_id are required" });
    }

    if (employee_id === approver_id) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Employee cannot be their own approver" });
    }

    // Validate employee and approver exist
    const employeeCheck = await client.query("SELECT id FROM employees WHERE id = $1", [employee_id]);
    const approverCheck = await client.query("SELECT id FROM employees WHERE id = $1", [approver_id]);

    if (employeeCheck.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Employee not found" });
    }

    if (approverCheck.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Approver not found" });
    }

    // Check if assignment already exists
    const existingCheck = await client.query(
      "SELECT id FROM employee_approvers WHERE employee_id = $1 AND approver_id = $2 AND approval_level = $3",
      [employee_id, approver_id, approval_level || 1]
    );

    if (existingCheck.rows.length > 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Approver assignment already exists for this level" });
    }

    // Create assignment
    const result = await client.query(
      `INSERT INTO employee_approvers 
       (employee_id, approver_id, can_approve_leave, can_approve_expense, can_reconcile_attendance, approval_level)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        employee_id,
        approver_id,
        can_approve_leave !== undefined ? can_approve_leave : false,
        can_approve_expense !== undefined ? can_approve_expense : false,
        can_reconcile_attendance !== undefined ? can_reconcile_attendance : false,
        approval_level || 1,
      ]
    );

    await client.query("COMMIT");

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      employee_id: employee_id,
      action: "EMPLOYEE_APPROVER_ASSIGNED",
      entity_type: "employee_approver",
      entity_id: result.rows[0].id,
      new_values: {
        approver_id,
        can_approve_leave: can_approve_leave || false,
        can_approve_expense: can_approve_expense || false,
        can_reconcile_attendance: can_reconcile_attendance || false,
        approval_level: approval_level || 1,
      },
      ...metadata,
    });

    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Assign approver error:", error);
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

// Update approver assignment (Admin only)
router.put("/:id", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { can_approve_leave, can_approve_expense, can_reconcile_attendance, approval_level } = req.body;

    // Get existing assignment
    const existingResult = await client.query(
      "SELECT * FROM employee_approvers WHERE id = $1",
      [req.params.id]
    );

    if (existingResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Approver assignment not found" });
    }

    const existing = existingResult.rows[0];

    // Update assignment
    const result = await client.query(
      `UPDATE employee_approvers 
       SET can_approve_leave = COALESCE($1, can_approve_leave),
           can_approve_expense = COALESCE($2, can_approve_expense),
           can_reconcile_attendance = COALESCE($3, can_reconcile_attendance),
           approval_level = COALESCE($4, approval_level),
           updated_at = NOW()
       WHERE id = $5
       RETURNING *`,
      [
        can_approve_leave !== undefined ? can_approve_leave : null,
        can_approve_expense !== undefined ? can_approve_expense : null,
        can_reconcile_attendance !== undefined ? can_reconcile_attendance : null,
        approval_level !== undefined ? approval_level : null,
        req.params.id,
      ]
    );

    await client.query("COMMIT");

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      employee_id: existing.employee_id,
      action: "EMPLOYEE_APPROVER_UPDATED",
      entity_type: "employee_approver",
      entity_id: getParamAsString(req.params.id),
      old_values: existing,
      new_values: result.rows[0],
      ...metadata,
    });

    res.json(result.rows[0]);
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Update approver assignment error:", error);
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

// Remove approver assignment (Admin only)
router.delete("/:id", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  try {
    // Get existing assignment for audit
    const existingResult = await pool.query(
      "SELECT * FROM employee_approvers WHERE id = $1",
      [req.params.id]
    );

    if (existingResult.rows.length === 0) {
      return res.status(404).json({ error: "Approver assignment not found" });
    }

    const result = await pool.query(
      "DELETE FROM employee_approvers WHERE id = $1 RETURNING *",
      [req.params.id]
    );

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      employee_id: result.rows[0].employee_id,
      action: "EMPLOYEE_APPROVER_REMOVED",
      entity_type: "employee_approver",
      entity_id: getParamAsString(req.params.id),
      old_values: existingResult.rows[0],
      ...metadata,
    });

    res.json({ message: "Approver assignment removed successfully" });
  } catch (error: any) {
    console.error("Remove approver assignment error:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
