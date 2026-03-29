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

// Get all settings (Admin only)
router.get("/", authenticate, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT key, value, category, description FROM settings ORDER BY category, key"
    );
    
    // Transform to object format for easier frontend consumption
    const settings: Record<string, any> = {};
    result.rows.forEach((row) => {
      settings[row.key] = {
        ...row.value,
        category: row.category,
        description: row.description,
      };
    });
    
    res.json(settings);
  } catch (error: any) {
    console.error("Get settings error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get setting by key (Admin only)
router.get("/:key", authenticate, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT key, value, category, description FROM settings WHERE key = $1",
      [req.params.key]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Setting not found" });
    }
    
    res.json({
      key: result.rows[0].key,
      ...result.rows[0].value,
      category: result.rows[0].category,
      description: result.rows[0].description,
    });
  } catch (error: any) {
    console.error("Get setting error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Update setting (Admin only)
router.put("/:key", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { key } = req.params;
    const { value, description } = req.body;
    
    if (!value) {
      return res.status(400).json({ error: "Value is required" });
    }
    
    // Validate key exists
    const existingResult = await pool.query(
      "SELECT key, category FROM settings WHERE key = $1",
      [key]
    );
    
    if (existingResult.rows.length === 0) {
      return res.status(404).json({ error: "Setting not found" });
    }
    
    const category = existingResult.rows[0].category;
    
    // Get existing value for audit
    const existingValue = existingResult.rows[0];
    
    // Update setting
    const result = await pool.query(
      `UPDATE settings 
       SET value = $1, description = COALESCE($2, description), updated_at = NOW()
       WHERE key = $3
       RETURNING key, value, category, description`,
      [JSON.stringify(value), description || null, key]
    );
    
    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      action: "SETTING_UPDATED",
      entity_type: "setting",
      entity_id: getParamAsString(key),
      old_values: existingValue.value,
      new_values: value,
      ...metadata,
    });
    
    res.json({
      key: result.rows[0].key,
      ...result.rows[0].value,
      category: result.rows[0].category,
      description: result.rows[0].description,
    });
  } catch (error: any) {
    console.error("Update setting error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Update multiple settings (Admin only)
router.put("/", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const updates = req.body; // { organization: {...}, work_hours: {...}, leave: {...} }
    
    if (!updates || typeof updates !== "object") {
      return res.status(400).json({ error: "Invalid request body" });
    }
    
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      
      const updatedSettings: Record<string, any> = {};
      
      for (const [key, value] of Object.entries(updates)) {
        // Validate key exists
        const existingResult = await client.query(
          "SELECT key, category FROM settings WHERE key = $1",
          [key]
        );
        
        if (existingResult.rows.length === 0) {
          await client.query("ROLLBACK");
          return res.status(404).json({ error: `Setting '${key}' not found` });
        }
        
        // Update setting
        const result = await client.query(
          `UPDATE settings 
           SET value = $1, updated_at = NOW()
           WHERE key = $2
           RETURNING key, value, category, description`,
          [JSON.stringify(value), key]
        );
        
        updatedSettings[key] = {
          ...result.rows[0].value,
          category: result.rows[0].category,
          description: result.rows[0].description,
        };
      }
      
      await client.query("COMMIT");
      
      // Audit log
      const metadata = getRequestMetadata(req);
      await auditService.log({
        user_id: req.userId,
        action: "SETTINGS_BULK_UPDATED",
        entity_type: "setting",
        new_values: { updated_keys: Object.keys(updates) },
        ...metadata,
      });
      
      res.json(updatedSettings);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } catch (error: any) {
    console.error("Update settings error:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
