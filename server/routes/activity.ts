import express from "express";
import { pool } from "../db/connection.js";
import { authenticate, AuthRequest } from "../middleware/auth.js";

const router = express.Router();

// Get recent activity feed (role-based)
router.get("/", authenticate, async (req: AuthRequest, res) => {
  try {
    const userRole = (req.user?.role || "employee") as string;
    const limit = parseInt(req.query.limit as string) || 10;
    
    const activities: any[] = [];
    
    if (userRole === "admin" || userRole === "manager") {
      // Admin/Manager: Get organization-wide activities
      
      // Recent leave requests
      const leaveRequests = await pool.query(`
        SELECT 
          lr.id,
          lr.created_at,
          e.full_name as employee_name,
          lt.name as leave_type,
          lr.days,
          'leave_request' as type
        FROM leave_requests lr
        JOIN employees e ON lr.employee_id = e.id
        JOIN leave_types lt ON lr.leave_type_id = lt.id
        ORDER BY lr.created_at DESC
        LIMIT $1
      `, [Math.floor(limit / 2)]);
      
      // Recent expense claims
      const expenses = await pool.query(`
        SELECT 
          exp.id,
          exp.created_at,
          e.full_name as employee_name,
          ec.name as category,
          exp.amount,
          exp.status,
          'expense_claim' as type
        FROM expenses exp
        JOIN employees e ON exp.employee_id = e.id
        JOIN expense_categories ec ON exp.category_id = ec.id
        ORDER BY exp.created_at DESC
        LIMIT $1
      `, [Math.floor(limit / 2)]);
      
      // Recent attendance clock-ins
      const clockIns = await pool.query(`
        SELECT 
          pr.id,
          pr.punch_time as created_at,
          e.full_name as employee_name,
          'clock_in' as type
        FROM punch_records pr
        JOIN employees e ON pr.employee_id = e.id
        WHERE pr.punch_type = 'in'
        ORDER BY pr.punch_time DESC
        LIMIT $1
      `, [Math.floor(limit / 3)]);
      
      // Combine and sort by date
      activities.push(
        ...leaveRequests.rows.map(r => ({
          id: r.id,
          type: r.type,
          title: `${r.employee_name} requested ${r.days} days of ${r.leave_type}`,
          time: r.created_at,
          icon: "Plane",
          color: "bg-info/10 text-info",
        })),
        ...expenses.rows.map(r => ({
          id: r.id,
          type: r.type,
          title: `${r.employee_name} submitted ${r.category} expense (৳${r.amount})`,
          time: r.created_at,
          icon: "Receipt",
          color: r.status === "pending" ? "bg-warning/10 text-warning" : "bg-success/10 text-success",
        })),
        ...clockIns.rows.map(r => ({
          id: r.id,
          type: r.type,
          title: `${r.employee_name} clocked in`,
          time: r.created_at,
          icon: "Clock",
          color: "bg-success/10 text-success",
        }))
      );
    } else {
      // Employee: Get own activities only
      const employeeResult = await pool.query(
        "SELECT id FROM employees WHERE user_id = $1",
        [req.userId]
      );
      
      if (employeeResult.rows.length > 0) {
        const employeeId = employeeResult.rows[0].id;
        
        // Recent leave requests
        const leaveRequests = await pool.query(`
          SELECT 
            lr.id,
            lr.created_at,
            lt.name as leave_type,
            lr.days,
            lr.status,
            'leave_request' as type
          FROM leave_requests lr
          JOIN leave_types lt ON lr.leave_type_id = lt.id
          WHERE lr.employee_id = $1
          ORDER BY lr.created_at DESC
          LIMIT $2
        `, [employeeId, Math.floor(limit / 2)]);
        
        // Recent expense claims
        const expenses = await pool.query(`
          SELECT 
            exp.id,
            exp.created_at,
            ec.name as category,
            exp.amount,
            exp.status,
            'expense_claim' as type
          FROM expenses exp
          JOIN expense_categories ec ON exp.category_id = ec.id
          WHERE exp.employee_id = $1
          ORDER BY exp.created_at DESC
          LIMIT $2
        `, [employeeId, Math.floor(limit / 2)]);
        
        activities.push(
          ...leaveRequests.rows.map(r => ({
            id: r.id,
            type: r.type,
            title: `Your ${r.leave_type} request (${r.days} days) is ${r.status}`,
            time: r.created_at,
            icon: "Plane",
            color: r.status === "pending" ? "bg-warning/10 text-warning" : r.status === "approved" ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive",
          })),
          ...expenses.rows.map(r => ({
            id: r.id,
            type: r.type,
            title: `Your ${r.category} expense (৳${r.amount}) is ${r.status}`,
            time: r.created_at,
            icon: "Receipt",
            color: r.status === "pending" ? "bg-warning/10 text-warning" : r.status === "approved" || r.status === "paid" ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive",
          }))
        );
      }
    }
    
    // Sort by time and limit
    activities.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());
    
    res.json(activities.slice(0, limit));
  } catch (error: any) {
    console.error("Get activity feed error:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
