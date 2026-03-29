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

// Get all designations
router.get("/", authenticate, async (req, res) => {
  try {
    const { department_id, active_only } = req.query;
    let query = "SELECT d.*, dept.name as department_name FROM designations d LEFT JOIN departments dept ON d.department_id = dept.id WHERE 1=1";
    const params: any[] = [];
    let paramIndex = 1;

    if (department_id) {
      query += ` AND d.department_id = $${paramIndex}`;
      params.push(department_id);
      paramIndex++;
    }

    if (active_only === "true") {
      query += ` AND d.is_active = $${paramIndex}`;
      params.push(true);
      paramIndex++;
    }

    query += " ORDER BY dept.name ASC, d.name ASC";

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error: any) {
    console.error("Get designations error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get designation by ID
router.get("/:id", authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT d.*, dept.name as department_name FROM designations d LEFT JOIN departments dept ON d.department_id = dept.id WHERE d.id = $1",
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Designation not found" });
    }
    res.json(result.rows[0]);
  } catch (error: any) {
    console.error("Get designation error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Create designation (Admin only)
router.post("/", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { name, department_id, description, is_active } = req.body;

    if (!name) {
      return res.status(400).json({ error: "Name is required" });
    }

    // Check for duplicate
    const duplicateCheck = await pool.query(
      "SELECT id FROM designations WHERE name = $1 AND (department_id = $2 OR (department_id IS NULL AND $2 IS NULL))",
      [name, department_id || null]
    );
    if (duplicateCheck.rows.length > 0) {
      return res.status(400).json({ error: "Designation with this name already exists in this department" });
    }

    const result = await pool.query(
      `INSERT INTO designations (name, department_id, description, is_active)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [name, department_id || null, description || null, is_active !== undefined ? is_active : true]
    );

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      action: "DESIGNATION_CREATED",
      entity_type: "designation",
      entity_id: result.rows[0].id,
      new_values: { name, department_id, description, is_active },
      ...metadata,
    });

    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    console.error("Create designation error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Update designation (Admin only)
router.put("/:id", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { name, department_id, description, is_active } = req.body;

    // Get existing designation
    const existingResult = await pool.query("SELECT * FROM designations WHERE id = $1", [req.params.id]);
    if (existingResult.rows.length === 0) {
      return res.status(404).json({ error: "Designation not found" });
    }

    const existing = existingResult.rows[0];

    // Check for duplicate name if name or department is being changed
    if (name && (name !== existing.name || department_id !== existing.department_id)) {
      const duplicateCheck = await pool.query(
        "SELECT id FROM designations WHERE name = $1 AND (department_id = $2 OR (department_id IS NULL AND $2 IS NULL)) AND id != $3",
        [name, department_id || null, req.params.id]
      );
      if (duplicateCheck.rows.length > 0) {
        return res.status(400).json({ error: "Designation with this name already exists in this department" });
      }
    }

    const result = await pool.query(
      `UPDATE designations 
       SET name = COALESCE($1, name),
           department_id = COALESCE($2, department_id),
           description = COALESCE($3, description),
           is_active = COALESCE($4, is_active),
           updated_at = NOW()
       WHERE id = $5
       RETURNING *`,
      [
        name || null,
        department_id !== undefined ? department_id : null,
        description !== undefined ? description : null,
        is_active !== undefined ? is_active : null,
        req.params.id,
      ]
    );

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      action: "DESIGNATION_UPDATED",
      entity_type: "designation",
      entity_id: getParamAsString(req.params.id),
      old_values: existing,
      new_values: result.rows[0],
      ...metadata,
    });

    res.json(result.rows[0]);
  } catch (error: any) {
    console.error("Update designation error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Delete designation (Admin only)
router.delete("/:id", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  try {
    // Check if designation is used
    const usageCheck = await pool.query(
      "SELECT COUNT(*) as count FROM employees WHERE designation = (SELECT name FROM designations WHERE id = $1)",
      [req.params.id]
    );

    if (parseInt(usageCheck.rows[0].count) > 0) {
      return res.status(400).json({ 
        error: "Cannot delete designation. It is assigned to employees. Deactivate it instead." 
      });
    }

    // Get existing designation for audit
    const existingResult = await pool.query("SELECT * FROM designations WHERE id = $1", [req.params.id]);
    if (existingResult.rows.length === 0) {
      return res.status(404).json({ error: "Designation not found" });
    }

    const result = await pool.query("DELETE FROM designations WHERE id = $1 RETURNING *", [req.params.id]);

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      action: "DESIGNATION_DELETED",
      entity_type: "designation",
      entity_id: getParamAsString(req.params.id),
      old_values: existingResult.rows[0],
      ...metadata,
    });

    res.json({ message: "Designation deleted successfully" });
  } catch (error: any) {
    console.error("Delete designation error:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
