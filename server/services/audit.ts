import { pool } from "../db/connection.js";

export interface AuditLogData {
  user_id?: string;
  employee_id?: string;
  action: string;
  entity_type: string;
  entity_id?: string;
  old_values?: any;
  new_values?: any;
  ip_address?: string;
  user_agent?: string;
}

/**
 * Create an audit log entry
 */
export const auditService = {
  async log(data: AuditLogData): Promise<void> {
    try {
      await pool.query(
        `INSERT INTO audit_logs (
          user_id, employee_id, action, entity_type, entity_id,
          old_values, new_values, ip_address, user_agent
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          data.user_id || null,
          data.employee_id || null,
          data.action,
          data.entity_type,
          data.entity_id || null,
          data.old_values ? JSON.stringify(data.old_values) : null,
          data.new_values ? JSON.stringify(data.new_values) : null,
          data.ip_address || null,
          data.user_agent || null,
        ]
      );
    } catch (error: any) {
      // Don't throw - audit logging failures shouldn't break the app
      console.error("Error creating audit log:", error.message);
    }
  },

  /**
   * Get audit logs with filters
   */
  async getLogs(filters: {
    user_id?: string;
    employee_id?: string;
    entity_type?: string;
    entity_id?: string;
    action?: string;
    start_date?: string;
    end_date?: string;
    limit?: number;
    offset?: number;
  }) {
    const conditions: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;

    if (filters.user_id) {
      conditions.push(`user_id = $${paramIndex++}`);
      params.push(filters.user_id);
    }

    if (filters.employee_id) {
      conditions.push(`employee_id = $${paramIndex++}`);
      params.push(filters.employee_id);
    }

    if (filters.entity_type) {
      conditions.push(`entity_type = $${paramIndex++}`);
      params.push(filters.entity_type);
    }

    if (filters.entity_id) {
      conditions.push(`entity_id = $${paramIndex++}`);
      params.push(filters.entity_id);
    }

    if (filters.action) {
      conditions.push(`action = $${paramIndex++}`);
      params.push(filters.action);
    }

    if (filters.start_date) {
      conditions.push(`created_at >= $${paramIndex++}`);
      params.push(filters.start_date);
    }

    if (filters.end_date) {
      conditions.push(`created_at <= $${paramIndex++}`);
      params.push(filters.end_date);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const limit = filters.limit || 100;
    const offset = filters.offset || 0;

    const result = await pool.query(
      `SELECT * FROM audit_logs ${whereClause} ORDER BY created_at DESC LIMIT $${paramIndex++} OFFSET $${paramIndex++}`,
      [...params, limit, offset]
    );

    return result.rows;
  },
};

/**
 * Middleware to extract request metadata for audit logging
 */
export const getRequestMetadata = (req: any) => {
  return {
    ip_address: req.ip || req.headers["x-forwarded-for"] || req.connection.remoteAddress,
    user_agent: req.headers["user-agent"],
  };
};
