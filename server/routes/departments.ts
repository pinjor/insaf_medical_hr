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

// Get all departments
router.get("/", authenticate, async (req, res) => {
  try {
    const { active_only } = req.query;
    let query = "SELECT * FROM departments";
    const params: any[] = [];

    if (active_only === "true") {
      query += " WHERE is_active = true";
    }

    query += " ORDER BY name ASC";

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error: any) {
    console.error("Get departments error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get department by ID
router.get("/:id", authenticate, async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM departments WHERE id = $1", [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Department not found" });
    }
    res.json(result.rows[0]);
  } catch (error: any) {
    console.error("Get department error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Create department (Admin only)
router.post("/", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { name, description, is_active } = req.body;

    if (!name) {
      return res.status(400).json({ error: "Name is required" });
    }

    // Check for duplicate
    const duplicateCheck = await pool.query("SELECT id FROM departments WHERE name = $1", [name]);
    if (duplicateCheck.rows.length > 0) {
      return res.status(400).json({ error: "Department with this name already exists" });
    }

    const result = await pool.query(
      `INSERT INTO departments (name, description, is_active)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [name, description || null, is_active !== undefined ? is_active : true]
    );

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      action: "DEPARTMENT_CREATED",
      entity_type: "department",
      entity_id: result.rows[0].id,
      new_values: { name, description, is_active },
      ...metadata,
    });

    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    console.error("Create department error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Update department (Admin only)
router.put("/:id", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { name, description, is_active } = req.body;

    // Get existing department
    const existingResult = await pool.query("SELECT * FROM departments WHERE id = $1", [req.params.id]);
    if (existingResult.rows.length === 0) {
      return res.status(404).json({ error: "Department not found" });
    }

    const existing = existingResult.rows[0];

    // Check for duplicate name if name is being changed
    if (name && name !== existing.name) {
      const duplicateCheck = await pool.query("SELECT id FROM departments WHERE name = $1 AND id != $2", [name, req.params.id]);
      if (duplicateCheck.rows.length > 0) {
        return res.status(400).json({ error: "Department with this name already exists" });
      }
    }

    const result = await pool.query(
      `UPDATE departments 
       SET name = COALESCE($1, name),
           description = COALESCE($2, description),
           is_active = COALESCE($3, is_active),
           updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [
        name || null,
        description !== undefined ? description : null,
        is_active !== undefined ? is_active : null,
        req.params.id,
      ]
    );

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      action: "DEPARTMENT_UPDATED",
      entity_type: "department",
      entity_id: getParamAsString(req.params.id),
      old_values: existing,
      new_values: result.rows[0],
      ...metadata,
    });

    res.json(result.rows[0]);
  } catch (error: any) {
    console.error("Update department error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Delete department (Admin only)
router.delete("/:id", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  try {
    // Check if department is used
    const usageCheck = await pool.query(
      "SELECT COUNT(*) as count FROM employees WHERE department = (SELECT name FROM departments WHERE id = $1)",
      [req.params.id]
    );

    if (parseInt(usageCheck.rows[0].count) > 0) {
      return res.status(400).json({ 
        error: "Cannot delete department. It is assigned to employees. Deactivate it instead." 
      });
    }

    // Get existing department for audit
    const existingResult = await pool.query("SELECT * FROM departments WHERE id = $1", [req.params.id]);
    if (existingResult.rows.length === 0) {
      return res.status(404).json({ error: "Department not found" });
    }

    const result = await pool.query("DELETE FROM departments WHERE id = $1 RETURNING *", [req.params.id]);

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      action: "DEPARTMENT_DELETED",
      entity_type: "department",
      entity_id: getParamAsString(req.params.id),
      old_values: existingResult.rows[0],
      ...metadata,
    });

    res.json({ message: "Department deleted successfully" });
  } catch (error: any) {
    console.error("Delete department error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get designations for a department
router.get("/:id/designations", authenticate, async (req, res) => {
  try {
    const { active_only } = req.query;
    let query = "SELECT * FROM designations WHERE department_id = $1";
    const params: any[] = [req.params.id];

    if (active_only === "true") {
      query += " AND is_active = true";
    }

    query += " ORDER BY name ASC";

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error: any) {
    console.error("Get department designations error:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
