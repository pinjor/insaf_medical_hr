import { Request, Response, NextFunction } from "express";
import { AuthRequest } from "./auth.js";
import { pool } from "../db/connection.js";

/**
 * Authorization middleware to check user roles and permissions
 */

export type UserRole = "admin" | "manager" | "employee";

/**
 * Check if user has required role(s)
 */
export const requireRole = (...allowedRoles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: "Authentication required" });
    }

    const userRole = (req.user.role || "employee") as UserRole;

    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({ 
        error: "Insufficient permissions. Required role: " + allowedRoles.join(" or ") 
      });
    }

    next();
  };
};

/**
 * Check if user is admin
 */
export const requireAdmin = requireRole("admin");

/**
 * Check if user is admin or manager
 */
export const requireManagerOrAdmin = requireRole("admin", "manager");

/**
 * Check if user can approve leave requests
 * Either admin, manager, or has can_approve_leave permission
 */
export const requireLeaveApprovalPermission = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    console.log(`[requireLeaveApprovalPermission] Checking permission for user: ${req.userId}, role: ${req.user?.role}`);
    
    if (!req.user) {
      console.error(`[requireLeaveApprovalPermission] No user found in request`);
      return res.status(401).json({ error: "Authentication required" });
    }

    const userRole = (req.user.role || "employee") as UserRole;
    console.log(`[requireLeaveApprovalPermission] User role: ${userRole}`);

    // Admin and manager always have permission
    if (userRole === "admin" || userRole === "manager") {
      console.log(`[requireLeaveApprovalPermission] Permission granted for ${userRole}`);
      return next();
    }

    // Check if user has approval permission
    const result = await pool.query(
      "SELECT can_approve_leave FROM users WHERE id = $1",
      [req.userId]
    );

    if (result.rows.length === 0) {
      console.error(`[requireLeaveApprovalPermission] User not found: ${req.userId}`);
      return res.status(404).json({ error: "User not found" });
    }

    if (result.rows[0].can_approve_leave === true) {
      console.log(`[requireLeaveApprovalPermission] Permission granted - user has can_approve_leave`);
      return next();
    }

    console.log(`[requireLeaveApprovalPermission] Permission denied - user does not have can_approve_leave`);
    return res.status(403).json({ 
      error: "You do not have permission to approve leave requests. Contact your administrator." 
    });
  } catch (error: any) {
    console.error("[requireLeaveApprovalPermission] Permission check error:", error);
    console.error("[requireLeaveApprovalPermission] Error stack:", error?.stack);
    return res.status(500).json({ error: "Permission check failed" });
  }
};

/**
 * Check if user can approve expense requests
 * Either admin, manager, or has can_approve_expense permission
 */
export const requireExpenseApprovalPermission = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.user) {
    return res.status(401).json({ error: "Authentication required" });
  }

  const userRole = (req.user.role || "employee") as UserRole;

  // Admin and manager always have permission
  if (userRole === "admin" || userRole === "manager") {
    return next();
  }

  // Check if user has approval permission
  try {
    const result = await pool.query(
      "SELECT can_approve_expense FROM users WHERE id = $1",
      [req.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    if (result.rows[0].can_approve_expense === true) {
      return next();
    }

    return res.status(403).json({ 
      error: "You do not have permission to approve expense requests. Contact your administrator." 
    });
  } catch (error: any) {
    console.error("Permission check error:", error);
    return res.status(500).json({ error: "Permission check failed" });
  }
};

/**
 * Check if user can reconcile attendance
 * Either admin, manager, or has can_reconcile_attendance permission
 */
export const requireAttendanceReconciliationPermission = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.user) {
    return res.status(401).json({ error: "Authentication required" });
  }

  const userRole = (req.user.role || "employee") as UserRole;

  // Admin and manager always have permission
  if (userRole === "admin" || userRole === "manager") {
    return next();
  }

  // Check if user has reconciliation permission
  try {
    const result = await pool.query(
      "SELECT can_reconcile_attendance FROM users WHERE id = $1",
      [req.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    if (result.rows[0].can_reconcile_attendance === true) {
      return next();
    }

    return res.status(403).json({ 
      error: "You do not have permission to reconcile attendance. Contact your administrator." 
    });
  } catch (error: any) {
    console.error("Permission check error:", error);
    return res.status(500).json({ error: "Permission check failed" });
  }
};

/**
 * Check if user can access their own resource or is admin/manager
 */
export const requireOwnershipOrRole = (
  resourceIdParam: string = "id",
  resourceUserIdField: string = "user_id",
  allowedRoles: UserRole[] = ["admin", "manager"]
) => {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: "Authentication required" });
    }

    const userRole = (req.user.role || "employee") as UserRole;

    // Admin and managers can access any resource
    if (allowedRoles.includes(userRole)) {
      return next();
    }

    // For employees, check if they own the resource
    const resourceId = req.params[resourceIdParam];
    if (!resourceId) {
      return res.status(400).json({ error: "Resource ID required" });
    }

    try {
      // Get employee record for current user
      const employeeResult = await pool.query(
        "SELECT id FROM employees WHERE user_id = $1",
        [req.userId]
      );

      if (employeeResult.rows.length === 0) {
        return res.status(403).json({ error: "Employee record not found" });
      }

      const employeeId = employeeResult.rows[0].id;

      // Check if the resource belongs to this employee
      // This is a generic check - specific routes may need custom logic
      const resourceResult = await pool.query(
        `SELECT ${resourceUserIdField} FROM employees WHERE id = $1`,
        [resourceId]
      );

      if (resourceResult.rows.length === 0) {
        return res.status(404).json({ error: "Resource not found" });
      }

      const resourceOwnerId = resourceResult.rows[0][resourceUserIdField];

      // Check if resource belongs to current employee
      if (resourceOwnerId === employeeId || resourceOwnerId === req.userId) {
        return next();
      }

      return res.status(403).json({ error: "Access denied. You can only access your own resources." });
    } catch (error: any) {
      console.error("Authorization check error:", error);
      return res.status(500).json({ error: "Authorization check failed" });
    }
  };
};

/**
 * Check if user can access employee data (own data or admin/manager)
 */
export const requireEmployeeAccess = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.user) {
    return res.status(401).json({ error: "Authentication required" });
  }

  const userRole = (req.user.role || "employee") as UserRole;

  // Admin and managers can access any employee
  if (userRole === "admin" || userRole === "manager") {
    return next();
  }

  // Employees can only access their own data
  const employeeId = req.params.id || req.params.employeeId;
  if (!employeeId) {
    return next(); // No specific employee ID, let route handle it
  }

  try {
    // Get current user's employee ID
    const employeeResult = await pool.query(
      "SELECT id FROM employees WHERE user_id = $1",
      [req.userId]
    );

    if (employeeResult.rows.length === 0) {
      return res.status(403).json({ error: "Employee record not found" });
    }

    const currentEmployeeId = employeeResult.rows[0].id;

    // Check if requested employee ID matches current user's employee ID
    if (employeeId === currentEmployeeId || employeeId === "me") {
      return next();
    }

    return res.status(403).json({ error: "Access denied. You can only access your own employee data." });
  } catch (error: any) {
    console.error("Employee access check error:", error);
    return res.status(500).json({ error: "Access check failed" });
  }
};
