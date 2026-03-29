import express from "express";
import { pool } from "../db/connection.js";
import { authenticate, AuthRequest } from "../middleware/auth.js";
import { requireExpenseApprovalPermission, requireAdmin } from "../middleware/authorize.js";
import { auditService, getRequestMetadata } from "../services/audit.js";
import { notificationService } from "./notifications.js";

const router = express.Router();

const devLog = (...args: any[]) => {
  if (process.env.NODE_ENV !== "production") console.log(...args);
};
const getParamAsString = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0] || "";
  return value || "";
};

// Get expense categories
router.get("/categories", authenticate, async (req, res) => {
  try {
    const { active_only } = req.query;
    let query = "SELECT * FROM expense_categories";
    const params: any[] = [];

    if (active_only === "true") {
      query += " WHERE is_active = true";
    }

    query += " ORDER BY name ASC";

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create expense category (Admin only)
router.post("/categories", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { name, budget_limit, requires_attachment, is_active } = req.body;

    if (!name) {
      return res.status(400).json({ error: "Name is required" });
    }

    // Check for duplicate
    const duplicateCheck = await pool.query("SELECT id FROM expense_categories WHERE name = $1", [name]);
    if (duplicateCheck.rows.length > 0) {
      return res.status(400).json({ error: "Expense category with this name already exists" });
    }

    const result = await pool.query(
      `INSERT INTO expense_categories (name, budget_limit, requires_attachment, is_active)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [
        name,
        budget_limit || null,
        requires_attachment || false,
        is_active !== undefined ? is_active : true,
      ]
    );

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      action: "EXPENSE_CATEGORY_CREATED",
      entity_type: "expense_category",
      entity_id: result.rows[0].id,
      new_values: { name, budget_limit, requires_attachment, is_active },
      ...metadata,
    });

    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    console.error("Create expense category error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Update expense category (Admin only)
router.put("/categories/:id", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { name, budget_limit, requires_attachment, is_active } = req.body;

    // Get existing category
    const existingResult = await pool.query("SELECT * FROM expense_categories WHERE id = $1", [req.params.id]);
    if (existingResult.rows.length === 0) {
      return res.status(404).json({ error: "Expense category not found" });
    }

    const existing = existingResult.rows[0];

    // Check for duplicate name if name is being changed
    if (name && name !== existing.name) {
      const duplicateCheck = await pool.query("SELECT id FROM expense_categories WHERE name = $1 AND id != $2", [name, req.params.id]);
      if (duplicateCheck.rows.length > 0) {
        return res.status(400).json({ error: "Expense category with this name already exists" });
      }
    }

    const result = await pool.query(
      `UPDATE expense_categories 
       SET name = COALESCE($1, name),
           budget_limit = COALESCE($2, budget_limit),
           requires_attachment = COALESCE($3, requires_attachment),
           is_active = COALESCE($4, is_active)
       WHERE id = $5
       RETURNING *`,
      [
        name || null,
        budget_limit !== undefined ? budget_limit : null,
        requires_attachment !== undefined ? requires_attachment : null,
        is_active !== undefined ? is_active : null,
        req.params.id,
      ]
    );

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      action: "EXPENSE_CATEGORY_UPDATED",
      entity_type: "expense_category",
      entity_id: getParamAsString(req.params.id),
      old_values: existing,
      new_values: result.rows[0],
      ...metadata,
    });

    res.json(result.rows[0]);
  } catch (error: any) {
    console.error("Update expense category error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Delete expense category (Admin only)
router.delete("/categories/:id", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  try {
    // Check if category is used
    const usageCheck = await pool.query(
      "SELECT COUNT(*) as count FROM expenses WHERE category_id = $1",
      [req.params.id]
    );

    if (parseInt(usageCheck.rows[0].count) > 0) {
      return res.status(400).json({ 
        error: "Cannot delete expense category. It is used in expense claims." 
      });
    }

    // Get existing category for audit
    const existingResult = await pool.query("SELECT * FROM expense_categories WHERE id = $1", [req.params.id]);
    if (existingResult.rows.length === 0) {
      return res.status(404).json({ error: "Expense category not found" });
    }

    const result = await pool.query("DELETE FROM expense_categories WHERE id = $1 RETURNING *", [req.params.id]);

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      action: "EXPENSE_CATEGORY_DELETED",
      entity_type: "expense_category",
      entity_id: getParamAsString(req.params.id),
      old_values: existingResult.rows[0],
      ...metadata,
    });

    res.json({ message: "Expense category deleted successfully" });
  } catch (error: any) {
    console.error("Delete expense category error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get expenses (Admin/Manager see all, Employees see only their own, Approvers see assigned employees)
router.get("/", authenticate, async (req: AuthRequest, res) => {
  try {
    const userRole = (req.user?.role || "employee") as string;
    const { employeeId, status } = req.query;
    devLog("[GET /expenses] Request params:", { userRole, employeeId, status, userId: req.userId });
    
    // CRITICAL: For employees with employeeId, try direct query FIRST to bypass any JOIN issues
    if (userRole === "employee" && employeeId) {
      const employeeResult = await pool.query(
        "SELECT id FROM employees WHERE user_id = $1",
        [req.userId]
      );
      if (employeeResult.rows.length > 0) {
        const dbEmployeeId = employeeResult.rows[0].id;
        const requestedEmployeeId = String(employeeId).trim();
        const currentEmployeeIdStr = String(dbEmployeeId).trim();
        
        // Verify they're requesting their own expenses
        if (currentEmployeeIdStr === requestedEmployeeId) {
          devLog("[GET /expenses] 🚀 Using DIRECT query for employee (bypassing main query)");
          let directQuery = `SELECT ex.*, 
                                    COALESCE((SELECT full_name FROM employees WHERE id = ex.employee_id), 'Unknown Employee') as employee_name,
                                    (SELECT email FROM employees WHERE id = ex.employee_id) as employee_email,
                                    (SELECT name FROM expense_categories WHERE id = ex.category_id) as category_name
                             FROM expenses ex 
                             WHERE ex.employee_id = $1`;
          const directParams: any[] = [dbEmployeeId];
          
          if (status) {
            directParams.push(status);
            directQuery += ` AND ex.status = $${directParams.length}`;
          }
          
          directQuery += " ORDER BY ex.created_at DESC";
          
          const directResult = await pool.query(directQuery, directParams);
          devLog("[GET /expenses] ✅ Direct query result:", {
            employeeId: String(dbEmployeeId),
            status: status || 'all',
            count: directResult.rows.length,
            expenses: directResult.rows.map(r => ({ id: r.id, title: r.title, status: r.status })),
          });
          
          // Always return direct query results for employees (even if empty, to be consistent)
          return res.json(directResult.rows);
        }
      }
    }
    
    // Include employee data and category name in the query - use COALESCE to ensure we always have a name
    let query = `SELECT ex.*, 
                        COALESCE(e.full_name, 'Unknown Employee') as employee_name, 
                        e.email as employee_email,
                        ec.name as category_name
                 FROM expenses ex 
                 LEFT JOIN employees e ON ex.employee_id = e.id 
                 LEFT JOIN expense_categories ec ON ex.category_id = ec.id
                 WHERE 1=1`;
    const params: any[] = [];

    // If employee role and no employeeId specified, only show their own expenses
    if (userRole === "employee" && !employeeId) {
      // Get current user's employee ID
      const employeeResult = await pool.query(
        "SELECT id FROM employees WHERE user_id = $1",
        [req.userId]
      );
      if (employeeResult.rows.length > 0) {
        params.push(employeeResult.rows[0].id);
        // Direct UUID comparison (both are UUIDs from database)
        query += ` AND ex.employee_id = $${params.length}`;
      } else {
        // No employee record, return empty
        return res.json([]);
      }
    } else if (userRole === "manager" && !employeeId) {
      // Manager: Show expenses for their subordinates OR expenses assigned to them as approver
      const employeeResult = await pool.query(
        "SELECT id FROM employees WHERE user_id = $1",
        [req.userId]
      );
      if (employeeResult.rows.length > 0) {
        const managerEmployeeId = employeeResult.rows[0].id;
        
        devLog("[GET /expenses] Manager filtering:", {
          managerEmployeeId: String(managerEmployeeId),
          userId: req.userId,
        });
        
        // Get direct subordinates (employees where manager_id = managerEmployeeId)
        const subordinatesResult = await pool.query(
          "SELECT id FROM employees WHERE manager_id = $1",
          [managerEmployeeId]
        );
        const subordinateIds = subordinatesResult.rows.map(r => r.id);
        
        devLog("[GET /expenses] Subordinates found:", subordinateIds.length, subordinateIds.map(id => String(id)));
        
        // Get employees assigned via employee_approvers
        const assignedResult = await pool.query(
          "SELECT employee_id FROM employee_approvers WHERE approver_id = $1 AND can_approve_expense = true",
          [managerEmployeeId]
        );
        const assignedIds = assignedResult.rows.map(r => r.employee_id);
        
        devLog("[GET /expenses] Assigned employees found:", assignedIds.length, assignedIds.map(id => String(id)));
        
        // Combine subordinate IDs and assigned IDs
        const allEmployeeIds = [...new Set([...subordinateIds, ...assignedIds])];
        
        if (allEmployeeIds.length > 0) {
          // Show expenses for subordinates/assigned employees OR expenses where approver_id = managerEmployeeId
          // Also include expenses with no approver IF they are from subordinates
          const employeeIdsParamIndex = params.length + 1;
          const approverIdParamIndex = params.length + 2;
          params.push(allEmployeeIds);
          params.push(managerEmployeeId);
          query += ` AND (ex.employee_id = ANY($${employeeIdsParamIndex}) OR ex.approver_id = $${approverIdParamIndex} OR (ex.approver_id IS NULL AND ex.employee_id = ANY($${employeeIdsParamIndex})))`;
          devLog("[GET /expenses] Manager query filter: subordinates/assigned employees OR approver_id = manager OR (no approver AND from subordinates)");
        } else {
          // No subordinates or assigned employees, only show expenses assigned to them as approver
          const approverIdParamIndex = params.length + 1;
          params.push(managerEmployeeId);
          query += ` AND ex.approver_id = $${approverIdParamIndex}`;
          devLog("[GET /expenses] Manager query filter: approver_id = manager only (no subordinates)");
        }
      } else {
        devLog("[GET /expenses] Manager has no employee record");
        return res.json([]);
      }
    } else if (userRole !== "admin" && userRole !== "manager") {
      // Approver (reporting manager): Only show expenses for assigned employees
      const employeeResult = await pool.query(
        "SELECT id FROM employees WHERE user_id = $1",
        [req.userId]
      );
      if (employeeResult.rows.length > 0) {
        const approverEmployeeId = employeeResult.rows[0].id;
        // Get assigned employees
        const assignedResult = await pool.query(
          "SELECT employee_id FROM employee_approvers WHERE approver_id = $1 AND can_approve_expense = true",
          [approverEmployeeId]
        );
        if (assignedResult.rows.length > 0) {
          const assignedIds = assignedResult.rows.map(r => r.employee_id);
          params.push(assignedIds);
          // Also include expenses where approver_id = approverEmployeeId
          params.push(approverEmployeeId);
          query += ` AND (ex.employee_id = ANY($${params.length - 1}) OR ex.approver_id = $${params.length})`;
        } else {
          // No assigned employees, but still show expenses assigned to them
          params.push(approverEmployeeId);
          query += ` AND ex.approver_id = $${params.length}`;
        }
      } else {
        return res.json([]);
      }
    } else if (employeeId) {
      // Admin/Manager can filter by employeeId, but employees can only see their own
      let employeeIdToUse = employeeId;
      let dbEmployeeIdForDebug: any = null; // Store for debugging
      if (((req.user?.role || "employee") as string) === "employee") {
        const employeeResult = await pool.query(
          "SELECT id FROM employees WHERE user_id = $1",
          [req.userId]
        );
        if (employeeResult.rows.length === 0) {
          devLog("[GET /expenses] ❌ No employee record found for user_id:", req.userId);
          return res.json([]);
        }
        const currentEmployeeId = employeeResult.rows[0].id; // Keep as UUID from DB
        dbEmployeeIdForDebug = currentEmployeeId; // Store for debugging
        const requestedEmployeeId = String(employeeId).trim(); // Convert query param to string and trim
        const currentEmployeeIdStr = String(currentEmployeeId).trim(); // Convert DB UUID to string and trim
        devLog("[GET /expenses] Employee ID check:", {
          requestedEmployeeId: requestedEmployeeId,
          currentEmployeeId: currentEmployeeIdStr,
          currentEmployeeIdRaw: currentEmployeeId,
          match: currentEmployeeIdStr === requestedEmployeeId,
          currentEmployeeIdType: typeof currentEmployeeId,
          requestedEmployeeIdType: typeof requestedEmployeeId,
          requestedLength: requestedEmployeeId.length,
          currentLength: currentEmployeeIdStr.length,
        });
        if (currentEmployeeIdStr !== requestedEmployeeId) {
          devLog("[GET /expenses] ❌ Employee ID mismatch - user can only view their own expenses");
          return res.status(403).json({ error: "You can only view your own expenses" });
        }
        // Use the UUID from database, not the string from query param
        employeeIdToUse = currentEmployeeId;
        // Store for debugging section
        (req as any).employeeIdToUse = employeeIdToUse;
        (req as any).dbEmployeeIdForDebug = dbEmployeeIdForDebug;
      }
      // For employees, use the UUID from DB to ensure exact match with what's stored
      // PostgreSQL handles UUID comparisons automatically
      // Since employeeIdToUse is from DB (for employees) or query param (for admins), 
      // and the column is UUID type, PostgreSQL will handle the comparison correctly
      params.push(employeeIdToUse);
      query += ` AND ex.employee_id = $${params.length}`;
      devLog("[GET /expenses] Added employeeId filter:", {
        originalEmployeeId: employeeId,
        employeeIdToUse: employeeIdToUse,
        employeeIdToUseType: typeof employeeIdToUse,
        employeeIdToUseString: String(employeeIdToUse),
        userRole,
        "with UUID casting using CAST()": true
      });
      
      // Store for debugging section
      (req as any).employeeIdToUse = employeeIdToUse;
      (req as any).dbEmployeeIdForDebug = dbEmployeeIdForDebug;
    }
    // Note: If admin/manager and no employeeId, they see ALL expenses (for "All Expenses" tab)

    if (status) {
      params.push(status);
      query += ` AND ex.status = $${params.length}`;
    }

    query += " ORDER BY ex.created_at DESC";

    devLog("[GET /expenses] Final query:", query);
    devLog("[GET /expenses] Query params:", params.map((p, i) => ({ index: i + 1, value: String(p), type: typeof p })));
    devLog("[GET /expenses] User role:", userRole, "| employeeId:", employeeId, "| status:", status);
    
    // For employees with employeeId, also try a direct simple query first to verify the expense exists
    if (userRole === "employee" && employeeId) {
      const directTestQuery = "SELECT id, employee_id, status, title, created_at FROM expenses WHERE employee_id = $1 ORDER BY created_at DESC LIMIT 5";
      const directTestResult = await pool.query(directTestQuery, [(req as any).employeeIdToUse || employeeId]);
      devLog("[GET /expenses] 🔍 DIRECT TEST QUERY (before main query):", {
        employeeIdUsed: (req as any).employeeIdToUse || employeeId,
        employeeIdUsedType: typeof ((req as any).employeeIdToUse || employeeId),
        employeeIdUsedString: String((req as any).employeeIdToUse || employeeId),
        expensesFound: directTestResult.rows.length,
        expenses: directTestResult.rows.map(r => ({
          id: r.id,
          employee_id: String(r.employee_id),
          status: r.status,
          title: r.title,
        })),
      });
    }
    
    const result = await pool.query(query, params);
    devLog("[GET /expenses] Result count:", result.rows.length);
    devLog("[GET /expenses] Query executed with params:", params.map((p, i) => ({ index: i + 1, value: String(p), type: typeof p })));
    devLog("[GET /expenses] Final query:", query);
    
    // Log sample results for managers
    if (userRole === "manager" && !employeeId && result.rows.length > 0) {
      devLog("[GET /expenses] Sample expenses for manager:", result.rows.slice(0, 3).map(r => ({
        id: r.id,
        employee_id: String(r.employee_id),
        approver_id: r.approver_id ? String(r.approver_id) : null,
        status: r.status,
        title: r.title,
      })));
    }
    
    // CRITICAL FIX: If main query returns empty for employee with employeeId, try direct query immediately
    if (result.rows.length === 0 && userRole === "employee" && employeeId) {
      const directEmployeeId = (req as any).employeeIdToUse || employeeId;
      devLog("[GET /expenses] ⚠️ Main query returned empty, trying direct query with:", String(directEmployeeId));
      const directQuery = `SELECT ex.*, 
                                  COALESCE((SELECT full_name FROM employees WHERE id = ex.employee_id), 'Unknown Employee') as employee_name,
                                  (SELECT email FROM employees WHERE id = ex.employee_id) as employee_email
                           FROM expenses ex 
                           WHERE ex.employee_id = $1 
                           ORDER BY ex.created_at DESC`;
      const directResult = await pool.query(directQuery, [directEmployeeId]);
      devLog("[GET /expenses] Direct query result:", {
        employeeIdUsed: String(directEmployeeId),
        expensesFound: directResult.rows.length,
        expenses: directResult.rows.map(r => ({ id: r.id, employee_id: String(r.employee_id), status: r.status, title: r.title })),
      });
      if (directResult.rows.length > 0) {
        devLog("[GET /expenses] ✅ Returning direct query results instead of empty main query");
        return res.json(directResult.rows);
      }
    }
    
    // Log expenses for debugging when employeeId is provided
    if (employeeId) {
      devLog("[GET /expenses] Expenses for employeeId:", employeeId, {
        total: result.rows.length,
        byStatus: {
          pending: result.rows.filter(r => r.status === "pending").length,
          approved: result.rows.filter(r => r.status === "approved").length,
          rejected: result.rows.filter(r => r.status === "rejected").length,
          paid: result.rows.filter(r => r.status === "paid").length,
        },
        expenseIds: result.rows.map(r => r.id),
        firstExpense: result.rows.length > 0 ? result.rows[0] : null,
      });
      
      // If no results, check if expenses exist for this employee
      if (result.rows.length === 0) {
        // Use the same employeeIdToUse that was used in the main query
        const employeeIdForCheck = (req as any).employeeIdToUse || employeeId;
        const checkQuery = "SELECT id, employee_id, status, title, created_at FROM expenses WHERE employee_id = $1 ORDER BY created_at DESC LIMIT 10";
        const checkResult = await pool.query(checkQuery, [employeeIdForCheck]);
        devLog("[GET /expenses] ⚠️ No expenses found in main query, checking database directly:", {
          employeeId,
          employeeIdForCheck,
          employeeIdType: typeof employeeId,
          employeeIdForCheckType: typeof employeeIdForCheck,
          expensesInDB: checkResult.rows.length,
          sampleExpenses: checkResult.rows.map(r => ({
            id: r.id,
            employee_id: String(r.employee_id),
            employee_idRaw: r.employee_id,
            employee_idType: typeof r.employee_id,
            status: r.status,
            title: r.title,
            created_at: r.created_at,
          })),
        });
        
        // Also try with the UUID from database if we have it
        if (userRole === "employee") {
          const employeeResult = await pool.query(
            "SELECT id FROM employees WHERE user_id = $1",
            [req.userId]
          );
          if (employeeResult.rows.length > 0) {
            const dbEmployeeId = employeeResult.rows[0].id;
            const checkQuery2 = "SELECT id, employee_id, status, title, created_at FROM expenses WHERE employee_id = $1 ORDER BY created_at DESC LIMIT 10";
            const checkResult2 = await pool.query(checkQuery2, [dbEmployeeId]);
            devLog("[GET /expenses] Direct check with DB UUID:", {
              dbEmployeeId: String(dbEmployeeId),
              dbEmployeeIdType: typeof dbEmployeeId,
              expensesFound: checkResult2.rows.length,
              expenses: checkResult2.rows.map(r => ({
                id: r.id,
                employee_id: String(r.employee_id),
                status: r.status,
                title: r.title,
              })),
            });
          }
        }
        
        // If expenses exist in DB but not in main query, there might be a JOIN issue
        if (checkResult.rows.length > 0) {
          devLog("[GET /expenses] 🔍 Expenses exist in DB but not in main query - possible JOIN issue");
          // Try the main query without the JOIN to see if that's the issue
          const simpleQuery = `SELECT ex.*, 
                                    (SELECT full_name FROM employees WHERE id = ex.employee_id) as employee_name,
                                    (SELECT email FROM employees WHERE id = ex.employee_id) as employee_email
                              FROM expenses ex 
                              WHERE ex.employee_id = $1 
                              ORDER BY ex.created_at DESC`;
          const simpleResult = await pool.query(simpleQuery, [employeeIdForCheck]);
          devLog("[GET /expenses] Simple query (no JOIN) result:", {
            count: simpleResult.rows.length,
            expenses: simpleResult.rows.map(r => ({ id: r.id, employee_id: String(r.employee_id), status: r.status, title: r.title })),
          });
          
          // If simple query works, return those results instead
          if (simpleResult.rows.length > 0) {
            devLog("[GET /expenses] ✅ Using simple query results (JOIN was causing issues)");
            // Add employee_name and employee_email using subqueries for consistency
            const enrichedResults = await Promise.all(
              simpleResult.rows.map(async (expense) => {
                const empResult = await pool.query(
                  "SELECT full_name, email FROM employees WHERE id = $1",
                  [expense.employee_id]
                );
                return {
                  ...expense,
                  employee_name: empResult.rows[0]?.full_name || 'Unknown Employee',
                  employee_email: empResult.rows[0]?.email || null,
                };
              })
            );
            devLog("[GET /expenses] ✅ Returning enriched simple query results:", enrichedResults.length);
            return res.json(enrichedResults);
          }
          
          // If direct DB check found expenses but simple query didn't, use the direct check results
          if (checkResult.rows.length > 0) {
            devLog("[GET /expenses] ⚠️ Main query failed but expenses exist - using direct check results");
            // Enrich with employee data
            const enrichedResults = await Promise.all(
              checkResult.rows.map(async (expense) => {
                const fullExpense = await pool.query("SELECT * FROM expenses WHERE id = $1", [expense.id]);
                const empResult = await pool.query(
                  "SELECT full_name, email FROM employees WHERE id = $1",
                  [expense.employee_id]
                );
                return {
                  ...fullExpense.rows[0],
                  employee_name: empResult.rows[0]?.full_name || 'Unknown Employee',
                  employee_email: empResult.rows[0]?.email || null,
                };
              })
            );
            devLog("[GET /expenses] ✅ Returning enriched direct check results:", enrichedResults.length);
            return res.json(enrichedResults);
          }
        }
      }
    }
    
    // Log pending expenses for admins/managers
    if ((userRole === "admin" || userRole === "manager") && !employeeId) {
      const pendingCount = result.rows.filter(r => r.status === "pending").length;
      const withApprover = result.rows.filter(r => r.status === "pending" && r.approver_id !== null).length;
      const withoutApprover = result.rows.filter(r => r.status === "pending" && r.approver_id === null).length;
      devLog("[GET /expenses] Pending expenses breakdown:", {
        total: pendingCount,
        withApprover,
        withoutApprover
      });
    }
    
    // Log the response being sent
    devLog("[GET /expenses] Sending response:", {
      rowCount: result.rows.length,
      firstRow: result.rows.length > 0 ? {
        id: result.rows[0].id,
        employee_id: result.rows[0].employee_id,
        employee_idType: typeof result.rows[0].employee_id,
        employee_idString: String(result.rows[0].employee_id),
        status: result.rows[0].status,
        title: result.rows[0].title,
      } : null,
      allEmployeeIds: result.rows.map(r => ({ id: r.id, employee_id: String(r.employee_id) })),
    });
    
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create expense claim with multiple items (Employees can only create for themselves)
router.post("/claims", authenticate, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const userRole = (req.user?.role || "employee") as string;
    const {
      employee_id,
      claim_title,
      trip_start_date,
      trip_end_date,
      status,
      items, // Array of expense items
    } = req.body;

    if (!claim_title) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "claim_title is required" });
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "At least one expense item is required" });
    }

    // Employees can only create expense claims for themselves
    let finalEmployeeId = employee_id;
    if (userRole === "employee") {
      const employeeResult = await client.query(
        "SELECT id FROM employees WHERE user_id = $1",
        [req.userId]
      );
      if (employeeResult.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(403).json({ error: "Employee record not found" });
      }
      finalEmployeeId = employeeResult.rows[0].id;
      
      if (employee_id && employee_id !== finalEmployeeId) {
        await client.query("ROLLBACK");
        return res.status(403).json({ error: "You can only create expense claims for yourself" });
      }
    } else if (!employee_id) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "employee_id is required" });
    }

    // Calculate total amount
    let totalAmount = 0;
    for (const item of items) {
      const itemAmount = parseFloat(item.amount || 0);
      if (isNaN(itemAmount) || itemAmount <= 0) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: `Invalid amount for item: ${item.title || 'unnamed'}` });
      }
      totalAmount += itemAmount;
    }

    // Validate claim status
    const claimStatus = status || 'draft';
    if (!['draft', 'submitted', 'pending'].includes(claimStatus)) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Status must be draft, submitted, or pending" });
    }

    // Get employee's manager for auto-routing (only for submitted/pending claims)
    let approverId: string | null = null;
    if (claimStatus === 'submitted' || claimStatus === 'pending') {
      const employeeResult = await client.query(
        "SELECT manager_id FROM employees WHERE id = $1",
        [finalEmployeeId]
      );
      const managerId = employeeResult.rows[0]?.manager_id;
      if (managerId) {
        // Verify manager exists and is active
        const managerCheck = await client.query(
          "SELECT id, status FROM employees WHERE id = $1",
          [managerId]
        );
        if (managerCheck.rows.length > 0 && managerCheck.rows[0].status === "active") {
          approverId = managerId;
        }
      }
      
      // Fallback to employee_approvers table if no manager is assigned
      if (!approverId) {
        const approverResult = await client.query(
          "SELECT approver_id FROM employee_approvers WHERE employee_id = $1 AND can_approve_expense = true LIMIT 1",
          [finalEmployeeId]
        );
        if (approverResult.rows.length > 0) {
          const fallbackApproverId = approverResult.rows[0].approver_id;
          // Verify approver exists and is active
          const approverCheck = await client.query(
            "SELECT id, status FROM employees WHERE id = $1",
            [fallbackApproverId]
          );
          if (approverCheck.rows.length > 0 && approverCheck.rows[0].status === "active") {
            approverId = fallbackApproverId;
          }
        }
      }
    }

    // Create expense claim with approver_id
    const claimResult = await client.query(
      `INSERT INTO expense_claims (employee_id, claim_title, trip_start_date, trip_end_date, status, total_amount, approver_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [finalEmployeeId, claim_title, trip_start_date || null, trip_end_date || null, claimStatus, totalAmount, approverId]
    );

    const claimId = claimResult.rows[0].id;

    // Create expense items
    const createdItems = [];
    for (const item of items) {
      const { category_id, title, amount, expense_date, description, receipt_urls } = item;

      if (!category_id || !title || amount === undefined || !expense_date) {
        await client.query("ROLLBACK");
        return res.status(400).json({ 
          error: "Each item must have category_id, title, amount, and expense_date" 
        });
      }

      // Validate category exists
      const categoryResult = await client.query(
        "SELECT id, name, requires_attachment FROM expense_categories WHERE id = $1",
        [category_id]
      );
      if (categoryResult.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: `Expense category not found for item: ${title}` });
      }

      // Check attachment requirement
      if (categoryResult.rows[0].requires_attachment && (!receipt_urls || receipt_urls.length === 0)) {
        await client.query("ROLLBACK");
        return res.status(400).json({ 
          error: `Receipt/attachment is required for category: ${categoryResult.rows[0].name}` 
        });
      }

      const itemResult = await client.query(
        `INSERT INTO expenses (employee_id, claim_id, category_id, title, amount, expense_date, description, receipt_urls, status, item_status, approver_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
        [
          finalEmployeeId,
          claimId,
          category_id,
          title,
          parseFloat(amount),
          expense_date,
          description || null,
          receipt_urls || [],
          claimStatus === 'draft' ? 'draft' : (claimStatus === 'submitted' ? 'submitted' : 'pending'),
          claimStatus === 'draft' ? 'pending' : 'pending',
          approverId, // Set approver_id to manager
        ]
      );
      createdItems.push(itemResult.rows[0]);
    }

    await client.query("COMMIT");

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      employee_id: finalEmployeeId,
      action: "EXPENSE_CLAIM_CREATED",
      entity_type: "expense_claim",
      entity_id: claimId,
      new_values: {
        claim_title,
        trip_start_date,
        trip_end_date,
        status: claimStatus,
        total_amount: totalAmount,
        item_count: items.length,
      },
      ...metadata,
    });

    // Notify approvers if submitted
    if (claimStatus === 'submitted' || claimStatus === 'pending') {
      // Get employee's manager first
      const employeeResult = await client.query(
        "SELECT manager_id FROM employees WHERE id = $1",
        [finalEmployeeId]
      );
      const managerId = employeeResult.rows[0]?.manager_id;
      
      let approversResult;
      if (managerId) {
        // Use manager as approver
        approversResult = await client.query(
          `SELECT $1::uuid as approver_id, e.user_id as approver_user_id, e.full_name as approver_name
           FROM employees e
           WHERE e.id = $1 AND e.status = 'active'`,
          [managerId]
        );
      } else {
        // Fallback to employee_approvers
        approversResult = await client.query(
          `SELECT ea.approver_id, e.user_id as approver_user_id, e.full_name as approver_name
           FROM employee_approvers ea
           JOIN employees e ON ea.approver_id = e.id
           WHERE ea.employee_id = $1 AND ea.can_approve_expense = true`,
          [finalEmployeeId]
        );
      }

      const employeeNameResult = await client.query(
        "SELECT full_name FROM employees WHERE id = $1",
        [finalEmployeeId]
      );

      for (const approver of approversResult.rows) {
        notificationService.create({
          user_id: approver.approver_user_id,
          employee_id: finalEmployeeId,
          type: "expense_claim_pending",
          title: "New Expense Claim",
          message: `${employeeNameResult.rows[0].full_name} has submitted an expense claim: ${claim_title}`,
          link: `/expenses?claimId=${claimId}`,
          sendEmail: true,
        }).catch(console.error);
      }
    }

    res.status(201).json({
      ...claimResult.rows[0],
      items: createdItems,
    });
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Create expense claim error:", error);
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

// Create expense (Employees can only create for themselves) - Legacy endpoint for single expenses
router.post("/", authenticate, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const userRole = (req.user?.role || "employee") as string;
    const {
      employee_id,
      category_id,
      title,
      amount,
      expense_date,
      description,
      receipt_urls,
      status,
    } = req.body;

    // Debug logging
    devLog("[POST /expenses] Request body:", JSON.stringify(req.body, null, 2));
    devLog("[POST /expenses] Validation check:", {
      category_id: !!category_id,
      title: !!title,
      amount: amount !== undefined,
      expense_date: !!expense_date,
      amountValue: amount,
      amountType: typeof amount,
    });

    // Validate required fields
    if (!category_id || !title || amount === undefined || !expense_date) {
      await client.query("ROLLBACK");
      const missingFields = [];
      if (!category_id) missingFields.push("category_id");
      if (!title) missingFields.push("title");
      if (amount === undefined) missingFields.push("amount");
      if (!expense_date) missingFields.push("expense_date");
      devLog("[POST /expenses] ❌ Missing fields:", missingFields);
      return res.status(400).json({ 
        error: `Missing required fields: ${missingFields.join(", ")}` 
      });
    }

    // Validate amount - handle both string and number inputs
    const amountNum = typeof amount === 'number' ? amount : parseFloat(String(amount));
    if (isNaN(amountNum) || amountNum <= 0 || !isFinite(amountNum)) {
      await client.query("ROLLBACK");
      devLog("[POST /expenses] ❌ Invalid amount:", amount, "parsed as:", amountNum);
      return res.status(400).json({ 
        error: `Amount must be a positive number. Received: ${amount} (type: ${typeof amount})` 
      });
    }

    // Validate date
    const expenseDate = new Date(expense_date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (isNaN(expenseDate.getTime())) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Invalid date format" });
    }

    if (expenseDate > today) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Cannot create expense for future date" });
    }

    // Validate category exists
    const categoryResult = await client.query(
      "SELECT id, name, budget_limit FROM expense_categories WHERE id = $1",
      [category_id]
    );
    if (categoryResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Expense category not found" });
    }

    // Employees can only create expenses for themselves
    let finalEmployeeId = employee_id;
    if (userRole === "employee") {
      const employeeResult = await client.query(
        "SELECT id FROM employees WHERE user_id = $1",
        [req.userId]
      );
      if (employeeResult.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(403).json({ error: "Employee record not found" });
      }
      finalEmployeeId = employeeResult.rows[0].id;
      
      // Verify they're not trying to create for someone else
      // Convert both to strings for reliable comparison
      if (employee_id && String(employee_id) !== String(finalEmployeeId)) {
        await client.query("ROLLBACK");
        return res.status(403).json({ error: "You can only create expenses for yourself" });
      }
      
      // Log the employee ID being used for creation
      devLog("[POST /expenses] Employee creating expense:", {
        userId: req.userId,
        finalEmployeeId: String(finalEmployeeId),
        finalEmployeeIdType: typeof finalEmployeeId,
        providedEmployeeId: employee_id ? String(employee_id) : null,
      });
    } else if (!employee_id) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "employee_id is required" });
    }

    // Validate status - allow 'pending' as sent from frontend
    const expenseStatus = status || 'pending';
    const validStatuses = ['draft', 'submitted', 'pending'];
    if (!validStatuses.includes(expenseStatus)) {
      await client.query("ROLLBACK");
      devLog("[POST /expenses] ❌ Invalid status:", expenseStatus, "Valid statuses:", validStatuses);
      return res.status(400).json({ 
        error: `Status must be one of: ${validStatuses.join(", ")}. Received: ${expenseStatus}` 
      });
    }

    // Check attachment requirement
    if (categoryResult.rows[0].requires_attachment && (!receipt_urls || receipt_urls.length === 0)) {
      await client.query("ROLLBACK");
      return res.status(400).json({ 
        error: `Receipt/attachment is required for category: ${categoryResult.rows[0].name}` 
      });
    }

    // Get employee's manager for auto-routing (only for submitted/pending expenses)
    let approverId: string | null = null;
    if (expenseStatus === 'submitted' || expenseStatus === 'pending') {
      const employeeResult = await client.query(
        "SELECT manager_id FROM employees WHERE id = $1",
        [finalEmployeeId]
      );
      const managerId = employeeResult.rows[0]?.manager_id;
      devLog("[POST /expenses] Employee manager lookup:", {
        employeeId: String(finalEmployeeId),
        managerId: managerId ? String(managerId) : null,
      });
      
      if (managerId) {
        // Verify manager exists and is active
        const managerCheck = await client.query(
          "SELECT id, status FROM employees WHERE id = $1",
          [managerId]
        );
        if (managerCheck.rows.length > 0 && managerCheck.rows[0].status === "active") {
          approverId = managerId;
          devLog("[POST /expenses] ✅ Set approver_id to manager:", String(approverId));
        } else {
          devLog("[POST /expenses] ⚠️ Manager not found or inactive");
        }
      }
      
      // Fallback to employee_approvers table if no manager is assigned
      if (!approverId) {
        const approverResult = await client.query(
          "SELECT approver_id FROM employee_approvers WHERE employee_id = $1 AND can_approve_expense = true LIMIT 1",
          [finalEmployeeId]
        );
        if (approverResult.rows.length > 0) {
          const fallbackApproverId = approverResult.rows[0].approver_id;
          // Verify approver exists and is active
          const approverCheck = await client.query(
            "SELECT id, status FROM employees WHERE id = $1",
            [fallbackApproverId]
          );
          if (approverCheck.rows.length > 0 && approverCheck.rows[0].status === "active") {
            approverId = fallbackApproverId;
            devLog("[POST /expenses] ✅ Set approver_id from employee_approvers:", String(approverId));
          }
        } else {
          devLog("[POST /expenses] ⚠️ No approver found in employee_approvers table");
        }
      }
      
      if (!approverId) {
        devLog("[POST /expenses] ⚠️ No approver assigned - expense will have approver_id = NULL");
      }
    }

    // Create expense (standalone, no claim)
    const result = await client.query(
      `INSERT INTO expenses (employee_id, category_id, title, amount, expense_date, description, receipt_urls, status, item_status, approver_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
      [
        finalEmployeeId, 
        category_id, 
        title, 
        amountNum, 
        expense_date, 
        description || null, 
        receipt_urls || [],
        expenseStatus,
        expenseStatus === 'draft' ? 'pending' : 'pending',
        approverId, // Set approver_id to manager
      ]
    );

    devLog("[POST /expenses] ✅ Expense created:", {
      id: result.rows[0].id,
      employee_id: result.rows[0].employee_id,
      employee_idType: typeof result.rows[0].employee_id,
      finalEmployeeId,
      finalEmployeeIdType: typeof finalEmployeeId,
      status: result.rows[0].status,
      title: result.rows[0].title,
    });

    await client.query("COMMIT");
    devLog("[POST /expenses] ✅ Transaction committed");
    
    // Verify the expense was actually saved by querying it directly
    const verifyQuery = "SELECT id, employee_id, status, title, created_at FROM expenses WHERE id = $1";
    const verifyResult = await pool.query(verifyQuery, [result.rows[0].id]);
    devLog("[POST /expenses] ✅ Verification query result:", {
      expenseId: result.rows[0].id,
      found: verifyResult.rows.length > 0,
      employee_id: verifyResult.rows.length > 0 ? String(verifyResult.rows[0].employee_id) : null,
      employee_idType: verifyResult.rows.length > 0 ? typeof verifyResult.rows[0].employee_id : null,
      status: verifyResult.rows.length > 0 ? verifyResult.rows[0].status : null,
    });

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      employee_id: finalEmployeeId,
      action: "EXPENSE_CREATED",
      entity_type: "expense",
      entity_id: result.rows[0].id,
      new_values: {
        category: categoryResult.rows[0].name,
        title,
        amount: amountNum,
        expense_date,
      },
      ...metadata,
    });

    // Notify approvers if submitted
    if (expenseStatus === 'submitted' || expenseStatus === 'pending') {
      // Get employee's manager first
      const employeeResult = await client.query(
        "SELECT manager_id FROM employees WHERE id = $1",
        [finalEmployeeId]
      );
      const managerId = employeeResult.rows[0]?.manager_id;
      
      let approversResult;
      if (managerId) {
        // Use manager as approver
        approversResult = await client.query(
          `SELECT $1::uuid as approver_id, e.user_id as approver_user_id, e.full_name as approver_name
           FROM employees e
           WHERE e.id = $1 AND e.status = 'active'`,
          [managerId]
        );
      } else {
        // Fallback to employee_approvers
        approversResult = await client.query(
          `SELECT ea.approver_id, e.user_id as approver_user_id, e.full_name as approver_name
           FROM employee_approvers ea
           JOIN employees e ON ea.approver_id = e.id
           WHERE ea.employee_id = $1 AND ea.can_approve_expense = true`,
          [finalEmployeeId]
        );
      }

      const employeeNameResult = await client.query(
        "SELECT full_name FROM employees WHERE id = $1",
        [finalEmployeeId]
      );

      for (const approver of approversResult.rows) {
        notificationService.create({
          user_id: approver.approver_user_id,
          employee_id: finalEmployeeId,
          type: "expense_pending",
          title: "New Expense Claim",
          message: `${employeeNameResult.rows[0].full_name} has submitted an expense claim of ${amountNum}`,
          link: `/expenses?expenseId=${result.rows[0].id}`,
          sendEmail: true,
        }).catch(console.error);
      }
    }

    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Create expense error:", error);
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

// Update expense status (Admin, Manager, or users with can_approve_expense permission)
// Special case: Employees can claim (mark as paid) their own approved expenses
router.put("/:id/status", authenticate, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    devLog(`[PUT /expenses/:id/status] ===== REQUEST START =====`);
    devLog(`[PUT /expenses/:id/status] Request ID: ${req.params.id}`);
    devLog(`[PUT /expenses/:id/status] Request body:`, JSON.stringify(req.body, null, 2));
    await client.query("BEGIN");

    const userRole = (req.user?.role || "employee") as string;
    const { status, approver_id, approval_comments, rejection_reason, is_admin_override, amount: newAmount } = req.body;

    // CRITICAL DEBUG: Log the exact status being received
    devLog(`[PUT /expenses/:id/status] ===== STATUS DEBUG =====`);
    devLog(`[PUT /expenses/:id/status] Raw status from req.body:`, status);
    devLog(`[PUT /expenses/:id/status] Status type:`, typeof status);
    devLog(`[PUT /expenses/:id/status] Status === "paid":`, status === "paid");
    devLog(`[PUT /expenses/:id/status] Status === "Paid":`, status === "Paid");
    devLog(`[PUT /expenses/:id/status] String(status).toLowerCase() === "paid":`, String(status || '').toLowerCase() === "paid");

    // Get current user's employee ID
    const currentEmployeeResult = await client.query(
      "SELECT id FROM employees WHERE user_id = $1",
      [req.userId]
    );

    if (currentEmployeeResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(403).json({ error: "Employee record not found for approver" });
    }

    const approverEmployeeId = currentEmployeeResult.rows[0].id;

    if (!status || !["approved", "rejected", "paid"].includes(status)) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Invalid status. Must be: approved, rejected, or paid" });
    }

    // Get expense details (must be pending for approval/rejection)
    // IMPORTANT: Get expense FIRST to check if employee can claim it
    const expenseResult = await client.query(
      `SELECT ex.*, 
              e.user_id as employee_user_id, 
              COALESCE(e.full_name, 'Unknown Employee') as employee_name,
              e.email as employee_email,
              ec.name as category_name,
              ec_claim.id as claim_id, 
              ec_claim.status as claim_status
       FROM expenses ex
       LEFT JOIN employees e ON ex.employee_id = e.id
       JOIN expense_categories ec ON ex.category_id = ec.id
       LEFT JOIN expense_claims ec_claim ON ex.claim_id = ec_claim.id
       WHERE ex.id = $1`,
      [req.params.id]
    );

    if (expenseResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Expense not found" });
    }

    const expense = expenseResult.rows[0];

    // Normalize status to lowercase for comparison
    const normalizedStatus = String(status || '').toLowerCase().trim();
    const expenseStatusNormalized = String(expense.status || '').toLowerCase().trim();
    
    // Convert employee IDs to strings for reliable comparison
    const expenseEmployeeIdStr = String(expense.employee_id || '').trim();
    const approverEmployeeIdStr = String(approverEmployeeId || '').trim();
    
    // Get the expense employee's user_id to compare with current user
    const expenseEmployeeUserId = expense.employee_user_id;
    const currentUserId = req.userId;
    
    // Debug logging for permission check
    devLog(`[PUT /expenses/:id/status] ===== PERMISSION CHECK START =====`);
    devLog(`[PUT /expenses/:id/status] Raw status from body:`, status, `(type: ${typeof status})`);
    devLog(`[PUT /expenses/:id/status] Normalized status: "${normalizedStatus}"`);
    devLog(`[PUT /expenses/:id/status] Expense status: "${expense.status}" -> normalized: "${expenseStatusNormalized}"`);
    devLog(`[PUT /expenses/:id/status] Expense employee_id: "${expense.employee_id}"`);
    devLog(`[PUT /expenses/:id/status] Approver employee_id: "${approverEmployeeId}"`);
    devLog(`[PUT /expenses/:id/status] Expense employee_user_id: "${expenseEmployeeUserId}"`);
    devLog(`[PUT /expenses/:id/status] Current user_id: "${currentUserId}"`);
    devLog(`[PUT /expenses/:id/status] User role: "${userRole}"`);
    devLog(`[PUT /expenses/:id/status] User ID: "${req.userId}"`);
    
    // CRITICAL: Check if status is "paid" - do this BEFORE any other checks
    // Check multiple ways to ensure we catch "paid" status regardless of case/whitespace
    const statusStr = String(status || '').trim();
    const statusLower = statusStr.toLowerCase();
    const isPaidStatus = status === "paid" || 
                        statusStr === "paid" ||
                        statusLower === "paid" ||
                        normalizedStatus === "paid";
    
    devLog(`[PUT /expenses/:id/status] ===== STATUS IDENTIFICATION =====`);
    devLog(`[PUT /expenses/:id/status] Raw status: "${status}" (type: ${typeof status})`);
    devLog(`[PUT /expenses/:id/status] Status string: "${statusStr}"`);
    devLog(`[PUT /expenses/:id/status] Status lower: "${statusLower}"`);
    devLog(`[PUT /expenses/:id/status] Normalized status: "${normalizedStatus}"`);
    devLog(`[PUT /expenses/:id/status] isPaidStatus: ${isPaidStatus}`);
    devLog(`[PUT /expenses/:id/status] Checks: status==="paid"=${status === "paid"}, statusStr==="paid"=${statusStr === "paid"}, statusLower==="paid"=${statusLower === "paid"}, normalizedStatus==="paid"=${normalizedStatus === "paid"}`);
    
    // Flag to track if we should skip approve/reject permission checks
    let skipApproveRejectCheck = false;
    
    // CRITICAL: Handle "paid" status FIRST - before any other checks
    // This is the most common case: employee claiming their own approved expense
    if (isPaidStatus) {
      devLog(`[PUT /expenses/:id/status] ✅ STATUS IS "paid" - Processing claim request`);
      devLog(`[PUT /expenses/:id/status] ✅ Entering "paid" status handler`);
      
      const isOwnExpense = expenseEmployeeIdStr === approverEmployeeIdStr && 
                          expenseEmployeeIdStr !== '' && 
                          approverEmployeeIdStr !== '';
      const isApproved = expenseStatusNormalized === "approved";
      
      // Also check by user_id as backup
      const isOwnExpenseByUserId = expenseEmployeeUserId === currentUserId;
      
      devLog(`[PUT /expenses/:id/status] ===== CLAIM CHECK =====`);
      devLog(`[PUT /expenses/:id/status] Expense employee_id: "${expense.employee_id}"`);
      devLog(`[PUT /expenses/:id/status] Current user employee_id: "${approverEmployeeId}"`);
      devLog(`[PUT /expenses/:id/status] Expense employee_user_id: "${expenseEmployeeUserId}"`);
      devLog(`[PUT /expenses/:id/status] Current user_id: "${currentUserId}"`);
      devLog(`[PUT /expenses/:id/status] Expense status: "${expense.status}" -> normalized: "${expenseStatusNormalized}"`);
      devLog(`[PUT /expenses/:id/status] isOwnExpense (by employee_id): ${isOwnExpense}`);
      devLog(`[PUT /expenses/:id/status] isOwnExpenseByUserId: ${isOwnExpenseByUserId}`);
      devLog(`[PUT /expenses/:id/status] isApproved: ${isApproved}`);
      devLog(`[PUT /expenses/:id/status] userRole: ${userRole}`);
      
      // SIMPLE RULE: If employee is claiming their own approved expense, ALLOW IT
      // Check by both employee_id and user_id to be safe
      if ((isOwnExpense || isOwnExpenseByUserId) && isApproved) {
        devLog(`[PUT /expenses/:id/status] ✅ ALLOWED: Employee claiming own approved expense - SKIPPING ALL OTHER CHECKS`);
        skipApproveRejectCheck = true; // CRITICAL: Skip approve/reject permission check
        // Continue to update logic below - no return, proceed to update
      } 
      // Admin/Manager can mark any expense as paid
      else if (userRole === "admin" || userRole === "manager") {
        devLog(`[PUT /expenses/:id/status] ✅ ALLOWED: Admin/Manager marking expense as paid - SKIPPING ALL OTHER CHECKS`);
        skipApproveRejectCheck = true; // CRITICAL: Skip approve/reject permission check
        // Continue to update logic below
      }
      // For other cases, deny
      else {
        await client.query("ROLLBACK");
        devLog(`[PUT /expenses/:id/status] ❌ DENIED: Employee cannot claim this expense`);
        devLog(`[PUT /expenses/:id/status] Reason: isOwnExpense=${isOwnExpense}, isOwnExpenseByUserId=${isOwnExpenseByUserId}, isApproved=${isApproved}`);
        devLog(`[PUT /expenses/:id/status] Detailed comparison:`);
        devLog(`  - expense.employee_id: "${expense.employee_id}" (type: ${typeof expense.employee_id})`);
        devLog(`  - approverEmployeeId: "${approverEmployeeId}" (type: ${typeof approverEmployeeId})`);
        devLog(`  - expenseEmployeeIdStr: "${expenseEmployeeIdStr}"`);
        devLog(`  - approverEmployeeIdStr: "${approverEmployeeIdStr}"`);
        devLog(`  - expenseEmployeeUserId: "${expenseEmployeeUserId}"`);
        devLog(`  - currentUserId: "${currentUserId}"`);
        devLog(`  - expense.status: "${expense.status}"`);
        devLog(`  - expenseStatusNormalized: "${expenseStatusNormalized}"`);
        if (!isOwnExpense && !isOwnExpenseByUserId) {
          devLog(`[PUT /expenses/:id/status] ❌ Returning 403: Not own expense`);
          return res.status(403).json({ 
            error: "You can only claim your own expenses." 
          });
        }
        if (!isApproved) {
          devLog(`[PUT /expenses/:id/status] ❌ Returning 403: Expense not approved`);
          return res.status(403).json({ 
            error: "You can only claim approved expenses. This expense is not approved yet." 
          });
        }
        devLog(`[PUT /expenses/:id/status] ❌ Returning 403: General denial`);
        return res.status(403).json({ 
          error: "You can only claim your own approved expenses." 
        });
      }
      // For "paid" status, skip the approve/reject check below - continue to update logic
      devLog(`[PUT /expenses/:id/status] Exiting "paid" status handler, continuing to update logic`);
      devLog(`[PUT /expenses/:id/status] skipApproveRejectCheck=${skipApproveRejectCheck}, will skip approve/reject check`);
    }
    
    // CRITICAL SAFEGUARD: If status is "paid", NEVER enter approve/reject check
    // This prevents any possibility of the code falling through to approve/reject logic
    if (isPaidStatus || skipApproveRejectCheck) {
      devLog(`[PUT /expenses/:id/status] ✅ SKIPPING approve/reject check (isPaidStatus=${isPaidStatus}, skipApproveRejectCheck=${skipApproveRejectCheck})`);
      // Continue to update logic - do NOT check approve/reject permissions
    } else {
      // Only check approve/reject permissions if status is NOT "paid" and flag is not set
      if (normalizedStatus === "approved" || normalizedStatus === "rejected") {
        // For approve/reject actions, require approval permission
        devLog(`[PUT /expenses/:id/status] ⚠️ Entering approve/reject handler (status="${normalizedStatus}")`);
        devLog(`[PUT /expenses/:id/status] Approve/reject action - checking permissions...`);
        if (userRole !== "admin" && userRole !== "manager") {
          const permissionResult = await client.query(
            "SELECT can_approve_expense FROM users WHERE id = $1",
            [req.userId]
          );
          const hasPermission = permissionResult.rows.length > 0 && permissionResult.rows[0].can_approve_expense === true;
          devLog(`[PUT /expenses/:id/status] Permission check: hasPermission=${hasPermission}`);
          
          if (!hasPermission) {
            await client.query("ROLLBACK");
            devLog(`[PUT /expenses/:id/status] ❌ DENIED: User lacks can_approve_expense permission for approve/reject`);
            return res.status(403).json({ 
              error: "You do not have permission to approve/reject expense requests. Contact your administrator." 
            });
          }
        } else {
          devLog(`[PUT /expenses/:id/status] ✅ ALLOWED: User is admin or manager for approve/reject`);
        }
      } else if (normalizedStatus !== "paid") {
        // Invalid status (not paid, not approved, not rejected)
        await client.query("ROLLBACK");
        devLog(`[PUT /expenses/:id/status] ❌ INVALID STATUS: ${status} (normalized: ${normalizedStatus})`);
        return res.status(400).json({ error: `Invalid status: ${status}` });
      }
    }
    // If isPaidStatus is true or skipApproveRejectCheck is true, we've already handled it above and should continue to update logic

    // Only allow status change from submitted/pending (unless marking as paid or from draft)
    if (!['draft', 'submitted', 'pending', 'approved'].includes(expense.status) && status !== "paid") {
      await client.query("ROLLBACK");
      return res.status(400).json({ 
        error: `Cannot change status from ${expense.status} to ${status}. Only draft, submitted, pending, or approved expenses can be updated.` 
      });
    }

    // Validate: Can only claim (mark as paid) approved expenses
    if (status === "paid" && expense.status !== "approved") {
      await client.query("ROLLBACK");
      return res.status(400).json({ 
        error: `Cannot mark expense as paid. Only approved expenses can be claimed. Current status: ${expense.status}` 
      });
    }

    // Validate and process amount edit if provided
    let finalAmount = parseFloat(expense.amount);
    let amountChanged = false;
    if (newAmount !== undefined && newAmount !== null) {
      const amountNum = parseFloat(newAmount);
      if (isNaN(amountNum) || amountNum <= 0) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: "Amount must be a positive number" });
      }
      finalAmount = amountNum;
      amountChanged = finalAmount !== parseFloat(expense.amount);
    }

    // Budget check removed - no longer checking budget limits

    // Update expense status and amount (if changed)
    // Ensure approver_id is always a valid UUID
    const finalApproverId = String(approver_id || approverEmployeeId);
    if (!finalApproverId || finalApproverId === "undefined" || finalApproverId === "null") {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Approver ID is required" });
    }
    
    // Ensure all parameters are properly typed
    // statusStr is already defined above (line 823)
    const amountNum = parseFloat(String(finalAmount));
    const expenseId = String(req.params.id);
    const approverIdStr = String(finalApproverId);
    // For TEXT columns, ensure we pass null as actual null, not string "null"
    const approvalComments = status === "approved" ? (approval_comments || null) : null;
    const rejectionReason = status === "rejected" ? (rejection_reason || null) : null;
    
    // Log parameter types for debugging
    devLog(`[PUT /expenses/:id/status] Parameter types:`, {
      status: typeof statusStr,
      amount: typeof amountNum,
      approver_id: typeof approverIdStr,
      approval_comments: typeof approvalComments,
      rejection_reason: typeof rejectionReason,
      id: typeof expenseId
    });
    
    // Update query - Use explicit type casting for TEXT columns to avoid type inference issues
    devLog(`[PUT /expenses/:id/status] Updating expense with params:`, {
      status: statusStr,
      amount: amountNum,
      approver_id: approverIdStr,
      approval_comments: approvalComments,
      rejection_reason: rejectionReason,
      id: expenseId
    });
    
    // Simple UPDATE - no approval_comments or rejection_reason needed
    const updateResult = await client.query(
      `UPDATE expenses 
       SET status = $1::varchar(20),
           amount = $2::numeric(10,2),
           approver_id = $3::uuid,
           updated_at = NOW()
       WHERE id = $4::uuid RETURNING *`,
      [statusStr, amountNum, approverIdStr, expenseId]
    );
    devLog(`[PUT /expenses/:id/status] Update query executed successfully`);
    
    // Update item_status in a separate query to avoid type issues
    if (status === "approved" || status === "rejected") {
      await client.query(
        `UPDATE expenses SET item_status = $1::varchar WHERE id = $2::uuid`,
        [statusStr, expenseId]
      );
    }

    // If expense is part of a claim, update claim status and total amount
    if (expense.claim_id) {
      // Update claim total amount if amount was changed
      if (amountChanged) {
        const claimTotalResult = await client.query(
          `SELECT COALESCE(SUM(amount), 0) as total_amount
           FROM expenses
           WHERE claim_id = $1`,
          [expense.claim_id]
        );
        const newClaimTotal = parseFloat(claimTotalResult.rows[0].total_amount || 0);
        
        await client.query(
          `UPDATE expense_claims 
           SET total_amount = $1, updated_at = NOW()
           WHERE id = $2`,
          [newClaimTotal, expense.claim_id]
        );
      }

      const claimItemsResult = await client.query(
        `SELECT COUNT(*) as total, 
                COUNT(*) FILTER (WHERE item_status = 'approved') as approved_count,
                COUNT(*) FILTER (WHERE item_status = 'rejected') as rejected_count
         FROM expenses
         WHERE claim_id = $1`,
        [expense.claim_id]
      );

      const total = parseInt(claimItemsResult.rows[0].total);
      const approvedCount = parseInt(claimItemsResult.rows[0].approved_count);
      const rejectedCount = parseInt(claimItemsResult.rows[0].rejected_count);

      let newClaimStatus = expense.claim_status;
      if (status === "approved" && approvedCount === total) {
        newClaimStatus = 'approved';
      } else if (status === "rejected" && rejectedCount === total) {
        newClaimStatus = 'rejected';
      } else if (approvedCount > 0 || rejectedCount > 0) {
        newClaimStatus = 'pending'; // Partially approved/rejected
      }

      if (newClaimStatus !== expense.claim_status) {
        await client.query(
          `UPDATE expense_claims 
           SET status = $1, approver_id = $2, approval_comments = $3, updated_at = NOW()
           WHERE id = $4`,
          [
            newClaimStatus, 
            approverEmployeeId,
            status === "approved" ? (approval_comments || null) : null,
            expense.claim_id
          ]
        );
      }
    }

    await client.query("COMMIT");

    // Audit log
    const metadata = getRequestMetadata(req);
    const auditOldValues: any = { status: expense.status };
    const auditNewValues: any = { 
      status, 
      approval_comments: status === "approved" ? approval_comments : null,
      rejection_reason: status === "rejected" ? rejection_reason : null,
    };
    
    if (amountChanged) {
      auditOldValues.amount = expense.amount;
      auditNewValues.amount = finalAmount;
    }
    
    await auditService.log({
      user_id: req.userId,
      employee_id: expense.employee_id,
      action: amountChanged ? `EXPENSE_${status.toUpperCase()}_WITH_AMOUNT_EDIT` : `EXPENSE_${status.toUpperCase()}`,
      entity_type: "expense",
      entity_id: expense.id,
      old_values: auditOldValues,
      new_values: auditNewValues,
      ...metadata,
    });

    // Notify employee
    if (expense.employee_user_id) {
      const amountMessage = amountChanged 
        ? ` (amount adjusted from ${expense.amount} to ${finalAmount})`
        : ` of ${finalAmount}`;
      
      const statusMessage = status === "approved" 
        ? `Your expense claim${amountMessage} has been approved${approval_comments ? `: ${approval_comments}` : ""}`
        : status === "paid"
        ? `Your expense claim${amountMessage} has been marked as paid`
        : `Your expense claim has been ${status}${rejection_reason ? `: ${rejection_reason}` : ""}`;

      notificationService.create({
        user_id: expense.employee_user_id,
        employee_id: expense.employee_id,
        type: `expense_${status}`,
        title: `Expense Claim ${status === "approved" ? "Approved" : status === "paid" ? "Paid" : "Rejected"}${amountChanged ? " (Amount Adjusted)" : ""}`,
        message: statusMessage,
        link: `/expenses`,
        sendEmail: true,
      }).catch(console.error);
    }

    res.json(updateResult.rows[0]);
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Update expense status error:", error);
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

// Admin override - approve/reject expense directly
router.put("/:id/override", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { status, approval_comments, rejection_reason, amount: newAmount } = req.body;

    if (!status || !["approved", "rejected", "paid"].includes(status)) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Invalid status. Must be: approved, rejected, or paid" });
    }

    // Get expense details
    const expenseResult = await client.query(
      `SELECT ex.*, e.user_id as employee_user_id, e.full_name as employee_name, 
              ec.name as category_name, ec.budget_limit
       FROM expenses ex
       JOIN employees e ON ex.employee_id = e.id
       JOIN expense_categories ec ON ex.category_id = ec.id
       WHERE ex.id = $1`,
      [req.params.id]
    );

    if (expenseResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Expense not found" });
    }

    const expense = expenseResult.rows[0];

    // Get current user's employee ID
    const currentEmployeeResult = await client.query(
      "SELECT id FROM employees WHERE user_id = $1",
      [req.userId]
    );
    const approverEmployeeId = currentEmployeeResult.rows.length > 0 
      ? currentEmployeeResult.rows[0].id 
      : null;

    // Validate and process amount edit if provided
    let finalAmount = parseFloat(expense.amount);
    let amountChanged = false;
    if (newAmount !== undefined && newAmount !== null) {
      const amountNum = parseFloat(newAmount);
      if (isNaN(amountNum) || amountNum <= 0) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: "Amount must be a positive number" });
      }
      finalAmount = amountNum;
      amountChanged = finalAmount !== parseFloat(expense.amount);
    }

    // Budget check removed - no longer checking budget limits

    // Update expense status and amount (if changed)
    const updateResult = await client.query(
      `UPDATE expenses 
       SET status = $1, 
           item_status = CASE WHEN $1 IN ('approved', 'rejected') THEN $1 ELSE item_status END,
           amount = $2,
           approver_id = $3, 
           approval_comments = $4,
           rejection_reason = $5, 
           updated_at = NOW()
       WHERE id = $6 RETURNING *`,
      [
        status,
        finalAmount,
        approverEmployeeId, 
        status === "approved" ? (approval_comments || null) : null,
        status === "rejected" ? (rejection_reason || null) : null, 
        req.params.id
      ]
    );

    // If expense is part of a claim, update claim status and total amount
    const expenseClaimCheck = await client.query(
      "SELECT claim_id FROM expenses WHERE id = $1",
      [req.params.id]
    );
    if (expenseClaimCheck.rows.length > 0 && expenseClaimCheck.rows[0].claim_id) {
      const claimId = expenseClaimCheck.rows[0].claim_id;
      
      // Update claim total amount if amount was changed
      if (amountChanged) {
        const claimTotalResult = await client.query(
          `SELECT COALESCE(SUM(amount), 0) as total_amount
           FROM expenses
           WHERE claim_id = $1`,
          [claimId]
        );
        const newClaimTotal = parseFloat(claimTotalResult.rows[0].total_amount || 0);
        
        await client.query(
          `UPDATE expense_claims 
           SET total_amount = $1, updated_at = NOW()
           WHERE id = $2`,
          [newClaimTotal, claimId]
        );
      }
      
      const claimItemsResult = await client.query(
        `SELECT COUNT(*) as total, 
                COUNT(*) FILTER (WHERE item_status = 'approved') as approved_count,
                COUNT(*) FILTER (WHERE item_status = 'rejected') as rejected_count,
                status as current_status
         FROM expenses
         JOIN expense_claims ON expenses.claim_id = expense_claims.id
         WHERE expenses.claim_id = $1
         GROUP BY expense_claims.status`,
        [claimId]
      );

      if (claimItemsResult.rows.length > 0) {
        const total = parseInt(claimItemsResult.rows[0].total);
        const approvedCount = parseInt(claimItemsResult.rows[0].approved_count);
        const rejectedCount = parseInt(claimItemsResult.rows[0].rejected_count);
        const currentClaimStatus = claimItemsResult.rows[0].current_status;

        let newClaimStatus = currentClaimStatus;
        if (status === "approved" && approvedCount === total) {
          newClaimStatus = 'approved';
        } else if (status === "rejected" && rejectedCount === total) {
          newClaimStatus = 'rejected';
        } else if (approvedCount > 0 || rejectedCount > 0) {
          newClaimStatus = 'pending';
        }

        if (newClaimStatus !== currentClaimStatus) {
          await client.query(
            `UPDATE expense_claims 
             SET status = $1, approver_id = $2, updated_at = NOW()
             WHERE id = $3`,
            [newClaimStatus, approverEmployeeId, claimId]
          );
        }
      }
    }

    await client.query("COMMIT");

    // Audit log
    const metadata = getRequestMetadata(req);
    const auditOldValues: any = { status: expense.status };
    const auditNewValues: any = { 
      status,
      approval_comments: status === "approved" ? approval_comments : null,
      rejection_reason: status === "rejected" ? rejection_reason : null,
    };
    
    if (amountChanged) {
      auditOldValues.amount = expense.amount;
      auditNewValues.amount = finalAmount;
    }
    
    await auditService.log({
      user_id: req.userId,
      employee_id: expense.employee_id,
      action: amountChanged ? `EXPENSE_${status.toUpperCase()}_OVERRIDE_WITH_AMOUNT_EDIT` : `EXPENSE_${status.toUpperCase()}_OVERRIDE`,
      entity_type: "expense",
      entity_id: expense.id,
      old_values: auditOldValues,
      new_values: { ...auditNewValues, is_admin_override: true },
      ...metadata,
    });

    // Notify employee
    if (expense.employee_user_id) {
      const amountMessage = amountChanged 
        ? ` (amount adjusted from ${expense.amount} to ${finalAmount})`
        : ` of ${finalAmount}`;
      
      const statusMessage = status === "approved" 
        ? `Your expense claim${amountMessage} has been approved by admin (override)`
        : status === "paid"
        ? `Your expense claim${amountMessage} has been marked as paid by admin (override)`
        : `Your expense claim has been rejected by admin (override)${rejection_reason ? `: ${rejection_reason}` : ""}`;

      notificationService.create({
        user_id: expense.employee_user_id,
        employee_id: expense.employee_id,
        type: `expense_${status}`,
        title: `Expense Claim ${status === "approved" ? "Approved" : status === "paid" ? "Paid" : "Rejected"} (Admin Override)${amountChanged ? " (Amount Adjusted)" : ""}`,
        message: statusMessage,
        link: `/expenses`,
        sendEmail: true,
      }).catch(console.error);
    }

    res.json({ 
      ...updateResult.rows[0],
      is_admin_override: true,
    });
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Admin override expense error:", error);
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

export default router;
