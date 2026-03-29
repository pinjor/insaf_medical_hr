import express from "express";
import { pool } from "../db/connection.js";
import { authenticate, AuthRequest } from "../middleware/auth.js";
import { requireAdmin } from "../middleware/authorize.js";
import { auditService, getRequestMetadata } from "../services/audit.js";

const router = express.Router();
const getParamAsString = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0] || "";
  return value || "";
};

// Get user permissions (Admin only)
router.get("/user/:userId", authenticate, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, email, full_name, role, 
              can_approve_leave, can_approve_expense, can_reconcile_attendance
       FROM users WHERE id = $1`,
      [req.params.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json(result.rows[0]);
  } catch (error: any) {
    console.error("Get user permissions error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Update user permissions (Admin only)
router.put("/user/:userId", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { can_approve_leave, can_approve_expense, can_reconcile_attendance } = req.body;

    // Get existing permissions for audit
    const existingResult = await client.query(
      `SELECT can_approve_leave, can_approve_expense, can_reconcile_attendance 
       FROM users WHERE id = $1`,
      [req.params.userId]
    );

    if (existingResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "User not found" });
    }

    const existing = existingResult.rows[0];

    // Update permissions
    const updateResult = await client.query(
      `UPDATE users 
       SET can_approve_leave = COALESCE($1, can_approve_leave),
           can_approve_expense = COALESCE($2, can_approve_expense),
           can_reconcile_attendance = COALESCE($3, can_reconcile_attendance),
           updated_at = NOW()
       WHERE id = $4
       RETURNING id, email, full_name, role, can_approve_leave, can_approve_expense, can_reconcile_attendance`,
      [
        can_approve_leave !== undefined ? can_approve_leave : null,
        can_approve_expense !== undefined ? can_approve_expense : null,
        can_reconcile_attendance !== undefined ? can_reconcile_attendance : null,
        req.params.userId,
      ]
    );

    await client.query("COMMIT");

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      action: "USER_PERMISSIONS_UPDATED",
      entity_type: "user",
      entity_id: getParamAsString(req.params.userId),
      old_values: existing,
      new_values: {
        can_approve_leave: updateResult.rows[0].can_approve_leave,
        can_approve_expense: updateResult.rows[0].can_approve_expense,
        can_reconcile_attendance: updateResult.rows[0].can_reconcile_attendance,
      },
      ...metadata,
    });

    res.json(updateResult.rows[0]);
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Update user permissions error:", error);
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

// Get all approvers (users with approval permissions)
router.get("/approvers", authenticate, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.email, u.full_name, u.role,
              u.can_approve_leave, u.can_approve_expense, u.can_reconcile_attendance,
              e.id as employee_id, e.employee_id as employee_code, e.department
       FROM users u
       LEFT JOIN employees e ON u.id = e.user_id
       WHERE u.can_approve_leave = true 
          OR u.can_approve_expense = true 
          OR u.can_reconcile_attendance = true
          OR u.role IN ('admin', 'manager')
       ORDER BY u.full_name ASC`
    );

    res.json(result.rows);
  } catch (error: any) {
    console.error("Get approvers error:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
