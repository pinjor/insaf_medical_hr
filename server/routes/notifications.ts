import express from "express";
import { pool } from "../db/connection.js";
import { authenticate, AuthRequest } from "../middleware/auth.js";
import { emailService } from "../services/email.js";

const router = express.Router();

// Get user's notifications
router.get("/", authenticate, async (req: AuthRequest, res) => {
  try {
    const { read, limit = 50, types } = req.query;

    let query = `
      SELECT n.*
      FROM notifications n
      WHERE n.user_id = $1
    `;
    const params: any[] = [req.userId];

    if (read !== undefined) {
      params.push(read === "true");
      query += ` AND n.read = $${params.length}`;
    }

    // By default, exclude expense and shift/roster notifications from the feed
    // unless an explicit list of types is provided
    if (types === undefined) {
      query += ` AND n.type NOT LIKE 'expense%' AND n.type NOT LIKE 'shift%' AND n.type NOT LIKE 'roster%'`;
    }

    // Optional filter by notification types (exact matches)
    // Usage: /notifications?types=leave_request_pending,leave_request_approved
    if (typeof types === "string" && types.trim().length > 0) {
      const typeList = types
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t.length > 0);
      if (typeList.length > 0) {
        params.push(typeList);
        query += ` AND n.type = ANY($${params.length})`;
      }
    }

    query += ` ORDER BY n.created_at DESC LIMIT $${params.length + 1}`;
    params.push(parseInt(limit as string));

    const result = await pool.query(query, params);

    res.json(result.rows);
  } catch (error: any) {
    console.error("Get notifications error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get unread notification count
router.get("/unread-count", authenticate, async (req: AuthRequest, res) => {
  try {
    const { types } = req.query;
    let query = `
      SELECT COUNT(*) as count
      FROM notifications n
      WHERE n.user_id = $1
        AND n.read = false
    `;
    const params: any[] = [req.userId];

    // Keep unread count consistent with the default feed filter
    if (types === undefined) {
      query += ` AND n.type NOT LIKE 'expense%' AND n.type NOT LIKE 'shift%' AND n.type NOT LIKE 'roster%'`;
    }
    if (typeof types === "string" && types.trim().length > 0) {
      const typeList = types
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t.length > 0);
      if (typeList.length > 0) {
        params.push(typeList);
        query += ` AND n.type = ANY($${params.length})`;
      }
    }

    const result = await pool.query(query, params);

    res.json({ count: parseInt(result.rows[0].count) || 0 });
  } catch (error: any) {
    console.error("Get unread count error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Mark notification as read
router.put("/:id/read", authenticate, async (req: AuthRequest, res) => {
  try {
    const result = await pool.query(
      `UPDATE notifications 
       SET read = true 
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [req.params.id, req.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Notification not found" });
    }

    res.json(result.rows[0]);
  } catch (error: any) {
    console.error("Mark notification read error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Mark all notifications as read
router.put("/read-all", authenticate, async (req: AuthRequest, res) => {
  try {
    await pool.query(
      "UPDATE notifications SET read = true WHERE user_id = $1 AND read = false",
      [req.userId]
    );

    res.json({ message: "All notifications marked as read" });
  } catch (error: any) {
    console.error("Mark all notifications read error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Delete notification
router.delete("/:id", authenticate, async (req: AuthRequest, res) => {
  try {
    const result = await pool.query(
      "DELETE FROM notifications WHERE id = $1 AND user_id = $2 RETURNING *",
      [req.params.id, req.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Notification not found" });
    }

    res.json({ message: "Notification deleted" });
  } catch (error: any) {
    console.error("Delete notification error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Delete old notifications for the current user (older than N days)
router.delete("/old", authenticate, async (req: AuthRequest, res) => {
  try {
    const days = Math.max(1, parseInt((req.query.days as string) || "30", 10));
    const result = await pool.query(
      `DELETE FROM notifications 
       WHERE user_id = $1 
       AND created_at < NOW() - ($2 || ' days')::interval`,
      [req.userId, String(days)]
    );
    res.json({ message: `Deleted ${result.rowCount || 0} old notifications`, deleted: result.rowCount || 0 });
  } catch (error: any) {
    console.error("Delete old notifications error:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Helper function to create notification (used by other services)
 */
export const notificationService = {
  async create(data: {
    user_id: string;
    employee_id?: string;
    type: string;
    title: string;
    message: string;
    link?: string;
    sendEmail?: boolean;
  }): Promise<void> {
    try {
      // Create notification in database
      const result = await pool.query(
        `INSERT INTO notifications (user_id, employee_id, type, title, message, link)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [data.user_id, data.employee_id || null, data.type, data.title, data.message, data.link || null]
      );

      // Send email if requested
      if (data.sendEmail) {
        const userResult = await pool.query("SELECT email FROM users WHERE id = $1", [data.user_id]);
        if (userResult.rows.length > 0) {
          emailService.sendNotificationEmail(
            userResult.rows[0].email,
            data.title,
            data.message,
            data.link
          ).catch(console.error);
        }
      }
    } catch (error: any) {
      console.error("Error creating notification:", error.message);
    }
  },
};

export default router;
