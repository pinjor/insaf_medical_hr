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

// Get all holidays
router.get("/", authenticate, async (req, res) => {
  try {
    const { year, active_only, recurring_only } = req.query;
    let query = "SELECT * FROM holidays WHERE 1=1";
    const params: any[] = [];
    let paramIndex = 1;

    if (year) {
      query += ` AND (year = $${paramIndex} OR is_recurring = true)`;
      params.push(year);
      paramIndex++;
    }

    if (active_only === "true") {
      query += ` AND is_active = $${paramIndex}`;
      params.push(true);
      paramIndex++;
    }

    if (recurring_only === "true") {
      query += ` AND is_recurring = $${paramIndex}`;
      params.push(true);
      paramIndex++;
    }

    query += " ORDER BY start_date ASC";

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error: any) {
    console.error("Get holidays error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get holiday by ID
router.get("/:id", authenticate, async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM holidays WHERE id = $1", [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Holiday not found" });
    }
    res.json(result.rows[0]);
  } catch (error: any) {
    console.error("Get holiday error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Check if date is a holiday
router.get("/check/:date", authenticate, async (req, res) => {
  try {
    const date = getParamAsString(req.params.date);
    const dateObj = new Date(date);
    const year = dateObj.getFullYear();
    const month = dateObj.getMonth() + 1;
    const day = dateObj.getDate();

    // Check for specific year holiday or recurring holiday with date ranges
    const result = await pool.query(
      `SELECT * FROM holidays 
       WHERE is_active = true 
       AND $1::date BETWEEN start_date AND end_date
       AND (
         (year = $2 AND is_recurring = false)
         OR (is_recurring = true AND year IS NULL)
         OR (is_recurring = true AND EXTRACT(MONTH FROM start_date) = $3 AND EXTRACT(DAY FROM start_date) <= $4 AND EXTRACT(DAY FROM end_date) >= $4)
       )`,
      [date, year, month, day]
    );

    res.json({
      is_holiday: result.rows.length > 0,
      holidays: result.rows,
    });
  } catch (error: any) {
    console.error("Check holiday error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Create holiday (Admin only)
router.post("/", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { name, date, start_date, end_date, is_recurring, year, is_active, notes } = req.body;

    if (!name) {
      return res.status(400).json({ error: "Name is required" });
    }

    // Determine start_date and end_date
    let finalStartDate: string;
    let finalEndDate: string;

    if (start_date && end_date) {
      // Use provided start_date and end_date
      finalStartDate = start_date;
      finalEndDate = end_date;
    } else if (date) {
      // Use single date for both start and end (backward compatibility)
      finalStartDate = date;
      finalEndDate = date;
    } else {
      return res.status(400).json({ error: "Either date or start_date and end_date are required" });
    }

    // Validate date formats
    const startDateObj = new Date(finalStartDate);
    const endDateObj = new Date(finalEndDate);
    if (isNaN(startDateObj.getTime()) || isNaN(endDateObj.getTime())) {
      return res.status(400).json({ error: "Invalid date format" });
    }

    // Validate end_date >= start_date
    if (endDateObj < startDateObj) {
      return res.status(400).json({ error: "End date must be greater than or equal to start date" });
    }

    // If recurring, year should be null or the year of the start date
    const finalYear = is_recurring ? null : (year || startDateObj.getFullYear());

    // Check for overlapping holidays (simplified check - exact match on start/end/year)
    const duplicateCheck = await pool.query(
      `SELECT id FROM holidays 
       WHERE start_date = $1 AND end_date = $2 
       AND (year = $3 OR (year IS NULL AND $3 IS NULL))`,
      [finalStartDate, finalEndDate, finalYear]
    );
    if (duplicateCheck.rows.length > 0) {
      return res.status(400).json({ error: "Holiday for this date range already exists" });
    }

    const result = await pool.query(
      `INSERT INTO holidays (name, date, start_date, end_date, is_recurring, year, is_active, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        name,
        finalStartDate, // Keep date field for backward compatibility
        finalStartDate,
        finalEndDate,
        is_recurring || false,
        finalYear,
        is_active !== undefined ? is_active : true,
        notes || null,
      ]
    );

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      action: "HOLIDAY_CREATED",
      entity_type: "holiday",
      entity_id: result.rows[0].id,
      new_values: { name, start_date: finalStartDate, end_date: finalEndDate, is_recurring, year: finalYear, is_active, notes },
      ...metadata,
    });

    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    console.error("Create holiday error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Update holiday (Admin only)
router.put("/:id", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { name, date, start_date, end_date, is_recurring, year, is_active, notes } = req.body;

    // Get existing holiday
    const existingResult = await pool.query("SELECT * FROM holidays WHERE id = $1", [req.params.id]);
    if (existingResult.rows.length === 0) {
      return res.status(404).json({ error: "Holiday not found" });
    }

    const existing = existingResult.rows[0];

    // Determine start_date and end_date
    let finalStartDate = start_date || (date ? date : existing.start_date);
    let finalEndDate = end_date || (date ? date : existing.end_date);

    // Validate date formats if provided
    if (start_date || end_date || date) {
      const startDateObj = new Date(finalStartDate);
      const endDateObj = new Date(finalEndDate);
      if (isNaN(startDateObj.getTime()) || isNaN(endDateObj.getTime())) {
        return res.status(400).json({ error: "Invalid date format" });
      }

      // Validate end_date >= start_date
      if (endDateObj < startDateObj) {
        return res.status(400).json({ error: "End date must be greater than or equal to start date" });
      }
    }

    let finalYear = year !== undefined ? year : existing.year;
    
    if (start_date || end_date || date) {
      const dateObj = new Date(finalStartDate);
      if (is_recurring !== undefined && is_recurring) {
        finalYear = null;
      } else if (!finalYear) {
        finalYear = dateObj.getFullYear();
      }
    }

    // Check for duplicate if date range/year changed
    if (start_date || end_date || date || year !== undefined || is_recurring !== undefined) {
      const duplicateCheck = await pool.query(
        `SELECT id FROM holidays 
         WHERE start_date = $1 AND end_date = $2 
         AND (year = $3 OR (year IS NULL AND $3 IS NULL)) 
         AND id != $4`,
        [finalStartDate, finalEndDate, finalYear, req.params.id]
      );
      if (duplicateCheck.rows.length > 0) {
        return res.status(400).json({ error: "Holiday for this date range already exists" });
      }
    }

    const result = await pool.query(
      `UPDATE holidays 
       SET name = COALESCE($1, name),
           date = COALESCE($2, date),
           start_date = COALESCE($3, start_date),
           end_date = COALESCE($4, end_date),
           is_recurring = COALESCE($5, is_recurring),
           year = COALESCE($6, year),
           is_active = COALESCE($7, is_active),
           notes = COALESCE($8, notes),
           updated_at = NOW()
       WHERE id = $9
       RETURNING *`,
      [
        name || null,
        finalStartDate || null, // Keep date field for backward compatibility
        finalStartDate || null,
        finalEndDate || null,
        is_recurring !== undefined ? is_recurring : null,
        finalYear !== undefined ? finalYear : null,
        is_active !== undefined ? is_active : null,
        notes !== undefined ? notes : null,
        req.params.id,
      ]
    );

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      action: "HOLIDAY_UPDATED",
      entity_type: "holiday",
      entity_id: getParamAsString(req.params.id),
      old_values: existing,
      new_values: result.rows[0],
      ...metadata,
    });

    res.json(result.rows[0]);
  } catch (error: any) {
    console.error("Update holiday error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Delete holiday (Admin only)
router.delete("/:id", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  try {
    // Get existing holiday for audit
    const existingResult = await pool.query("SELECT * FROM holidays WHERE id = $1", [req.params.id]);
    if (existingResult.rows.length === 0) {
      return res.status(404).json({ error: "Holiday not found" });
    }

    const result = await pool.query("DELETE FROM holidays WHERE id = $1 RETURNING *", [req.params.id]);

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      action: "HOLIDAY_DELETED",
      entity_type: "holiday",
      entity_id: getParamAsString(req.params.id),
      old_values: existingResult.rows[0],
      ...metadata,
    });

    res.json({ message: "Holiday deleted successfully" });
  } catch (error: any) {
    console.error("Delete holiday error:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
