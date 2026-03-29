import express from "express";
import { pool } from "../db/connection.js";
import { authenticate, AuthRequest } from "../middleware/auth.js";

const router = express.Router();

// Get dashboard statistics (role-based)
router.get("/stats", authenticate, async (req: AuthRequest, res) => {
  try {
    const userRole = (req.user?.role || "employee") as string;
    const today = new Date().toISOString().split("T")[0];
    
    if (userRole === "admin" || userRole === "manager") {
      // Admin/Manager: Get organization-wide stats
      const [
        employeeStats,
        attendanceStats,
        leaveStats,
        expenseStats,
      ] = await Promise.all([
        // Total employees
        pool.query(`
          SELECT 
            COUNT(*) as total,
            COUNT(*) FILTER (WHERE status = 'active') as active,
            COUNT(*) FILTER (WHERE status = 'inactive') as inactive,
            COUNT(*) FILTER (WHERE status = 'on-leave') as on_leave
          FROM employees
        `),
        
        // Today's attendance
        pool.query(`
          SELECT 
            COUNT(*) FILTER (WHERE status = 'present') as present,
            COUNT(*) FILTER (WHERE status = 'absent') as absent,
            COUNT(*) FILTER (WHERE status = 'late') as late,
            COUNT(*) FILTER (WHERE status = 'leave') as leave,
            COUNT(*) as total
          FROM attendance
          WHERE date = $1
        `, [today]),
        
        // Leave requests
        pool.query(`
          SELECT 
            COUNT(*) FILTER (WHERE status = 'pending') as pending,
            COUNT(*) FILTER (WHERE status = 'approved' AND start_date <= $1 AND end_date >= $1) as on_leave_today
          FROM leave_requests
        `, [today]),
        
        // Pending expenses
        pool.query(`
          SELECT 
            COUNT(*) as pending_count,
            COALESCE(SUM(amount), 0) as pending_amount
          FROM expenses
          WHERE status = 'pending'
        `),
      ]);
      
      const totalEmployees = parseInt(employeeStats.rows[0].total) || 0;
      const activeEmployees = parseInt(employeeStats.rows[0].active) || 0;
      const presentToday = parseInt(attendanceStats.rows[0].present) || 0;
      const totalToday = parseInt(attendanceStats.rows[0].total) || 0;
      const attendanceRate = totalToday > 0 ? (presentToday / totalToday) * 100 : 0;
      const onLeaveToday = parseInt(leaveStats.rows[0].on_leave_today) || 0;
      const pendingLeaveCount = parseInt(leaveStats.rows[0].pending) || 0;
      const pendingExpenseCount = parseInt(expenseStats.rows[0].pending_count) || 0;
      const pendingExpenseAmount = parseFloat(expenseStats.rows[0].pending_amount) || 0;
      
      res.json({
        totalEmployees,
        activeEmployees,
        presentToday,
        attendanceRate: Math.round(attendanceRate * 10) / 10,
        onLeaveToday,
        pendingLeaveCount,
        pendingExpenseCount,
        pendingExpenseAmount,
      });
    } else {
      // Employee: Get own stats only
      const employeeResult = await pool.query(
        "SELECT id FROM employees WHERE user_id = $1",
        [req.userId]
      );
      
      if (employeeResult.rows.length === 0) {
        return res.json({
          totalEmployees: 0,
          activeEmployees: 0,
          presentToday: 0,
          attendanceRate: 0,
          onLeaveToday: 0,
          pendingLeaveCount: 0,
          pendingExpenseCount: 0,
          pendingExpenseAmount: 0,
        });
      }
      
      const employeeId = employeeResult.rows[0].id;
      
      const [
        attendanceStats,
        leaveStats,
        expenseStats,
      ] = await Promise.all([
        // Today's attendance
        pool.query(`
          SELECT status
          FROM attendance
          WHERE employee_id = $1 AND date = $2
        `, [employeeId, today]),
        
        // Leave requests
        pool.query(`
          SELECT 
            COUNT(*) FILTER (WHERE status = 'pending') as pending,
            COUNT(*) FILTER (WHERE status = 'approved' AND start_date <= $1 AND end_date >= $1) as on_leave_today
          FROM leave_requests
          WHERE employee_id = $2
        `, [today, employeeId]),
        
        // Pending expenses
        pool.query(`
          SELECT 
            COUNT(*) as pending_count,
            COALESCE(SUM(amount), 0) as pending_amount
          FROM expenses
          WHERE employee_id = $1 AND status = 'pending'
        `, [employeeId]),
      ]);
      
      const isPresent = attendanceStats.rows.length > 0 && attendanceStats.rows[0].status === "present";
      const onLeaveToday = parseInt(leaveStats.rows[0].on_leave_today) || 0;
      const pendingLeaveCount = parseInt(leaveStats.rows[0].pending) || 0;
      const pendingExpenseCount = parseInt(expenseStats.rows[0].pending_count) || 0;
      const pendingExpenseAmount = parseFloat(expenseStats.rows[0].pending_amount) || 0;
      
      res.json({
        totalEmployees: 1,
        activeEmployees: 1,
        presentToday: isPresent ? 1 : 0,
        attendanceRate: isPresent ? 100 : 0,
        onLeaveToday,
        pendingLeaveCount,
        pendingExpenseCount,
        pendingExpenseAmount,
      });
    }
  } catch (error: any) {
    console.error("Get dashboard stats error:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
