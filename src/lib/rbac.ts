/**
 * Role-Based Access Control (RBAC) Utilities
 * 
 * Defines permissions and access control based on user roles
 */

export type UserRole = "admin" | "manager" | "employee";

export interface Permission {
  resource: string;
  action: string;
}

// Define role permissions
export const rolePermissions: Record<UserRole, Permission[]> = {
  admin: [
    // Full access to everything
    { resource: "*", action: "*" },
  ],
  manager: [
    // Employee management
    { resource: "employees", action: "view" },
    { resource: "employees", action: "view_team" },
    // Attendance
    { resource: "attendance", action: "view" },
    { resource: "attendance", action: "view_team" },
    { resource: "attendance", action: "update" },
    // Leave
    { resource: "leave", action: "view" },
    { resource: "leave", action: "view_team" },
    { resource: "leave", action: "approve" },
    { resource: "leave", action: "reject" },
    // Expenses
    { resource: "expenses", action: "view" },
    { resource: "expenses", action: "view_team" },
    { resource: "expenses", action: "approve" },
    { resource: "expenses", action: "reject" },
    // Shifts
    { resource: "shifts", action: "view" },
    { resource: "shifts", action: "view_team" },
    { resource: "shifts", action: "assign" },
    { resource: "shifts", action: "create_template" },
    // Reports
    { resource: "reports", action: "view" },
    { resource: "reports", action: "view_team" },
    { resource: "reports", action: "export" },
  ],
  employee: [
    // Own data only
    { resource: "attendance", action: "view_own" },
    { resource: "attendance", action: "clock_in" },
    { resource: "attendance", action: "clock_out" },
    // Leave
    { resource: "leave", action: "view_own" },
    { resource: "leave", action: "request" },
    // Expenses
    { resource: "expenses", action: "view_own" },
    { resource: "expenses", action: "submit" },
    // Shifts
    { resource: "shifts", action: "view_own" },
    // Profile
    { resource: "profile", action: "view_own" },
    { resource: "profile", action: "edit_own" },
  ],
};

// Menu items with required roles
export interface MenuItem {
  path: string;
  label: string;
  icon: any;
  roles: UserRole[]; // Roles that can access this menu
  children?: Array<{
    path: string;
    label: string;
    icon?: any;
    roles?: UserRole[];
  }>;
}

export const menuItemsWithRoles: MenuItem[] = [
  { path: "/", label: "Dashboard", icon: "LayoutDashboard", roles: ["admin", "manager", "employee"] },
  { path: "/employees", label: "Employees", icon: "Users", roles: ["admin", "manager"] },
  { path: "/shifts", label: "Shifts & Roster", icon: "Calendar", roles: ["admin", "manager", "employee"] },
  {
    path: "/attendance",
    label: "Attendance",
    icon: "Clock",
    roles: ["admin", "manager", "employee"],
    children: [
      { path: "/attendance/my-attendance", label: "My Attendance", icon: "User" },
      { path: "/attendance/request-correction", label: "Request Correction", icon: "AlertCircle" },
      { path: "/attendance/pending-corrections", label: "Pending Requests", icon: "Clock" },
      { path: "/attendance/team-attendance", label: "All Attendance", icon: "Users" },
    ],
  },
  {
    path: "/leave",
    label: "Leave",
    icon: "Plane",
    roles: ["admin", "manager", "employee"],
    children: [
      { path: "/leave/overview", label: "Overview", icon: "BarChart3" },
      { path: "/leave/balance", label: "Balance", icon: "CalendarDays" },
      { path: "/leave/requests", label: "Requests", icon: "FileText" },
      { path: "/leave/history", label: "History", icon: "CheckCircle" },
    ],
  },
  { path: "/expenses", label: "Expenses", icon: "Receipt", roles: ["admin", "manager", "employee"] },
  {
    path: "/reports",
    label: "Reports",
    icon: "BarChart3",
    roles: ["admin", "manager"],
    children: [
      { path: "/reports/overview", label: "Overview", icon: "BarChart3" },
      { path: "/reports/attendance", label: "Attendance", icon: "BarChart3" },
      { path: "/reports/expenses", label: "Expenses", icon: "TrendingUp" },
      { path: "/reports/departments", label: "Departments", icon: "PieChart" },
    ],
  },
  {
    path: "/payroll",
    label: "Payroll Management",
    icon: "Wallet",
    roles: ["admin", "manager"],
    children: [
      { path: "/payroll/components", label: "Salary Components", icon: "FlaskConical" },
      { path: "/payroll/employee-salaries", label: "Employee Salaries", icon: "ClipboardList" },
      { path: "/payroll/runs", label: "Payroll Runs", icon: "ListChecks" },
      { path: "/payroll/payslips", label: "Payslips", icon: "FileText" },
    ],
  },
  { path: "/machine-integration", label: "Machine Integration", icon: "Fingerprint", roles: ["admin"] },
  {
    path: "/settings",
    label: "Settings",
    icon: "Settings",
    roles: ["admin"],
    children: [
      { path: "/settings/organization", label: "Organization", icon: "Building2" },
      { path: "/settings/work-hours", label: "Work Hours", icon: "Clock" },
      { path: "/settings/leave", label: "Leave", icon: "CalendarDays" },
      { path: "/settings/weekend", label: "Weekend", icon: "CalendarDays" },
      { path: "/settings/roles", label: "Roles & Permissions", icon: "Users" },
      { path: "/settings/notifications", label: "Notifications", icon: "Bell" },
      { path: "/settings/security", label: "Security", icon: "Shield" },
    ],
  },
];

/**
 * Check if a user has permission to perform an action on a resource
 */
export function hasPermission(
  userRole: UserRole | undefined,
  resource: string,
  action: string
): boolean {
  if (!userRole) return false;
  
  // Admin has all permissions
  if (userRole === "admin") return true;
  
  const permissions = rolePermissions[userRole] || [];
  
  // Check for wildcard permissions
  const hasWildcard = permissions.some(
    (p) => p.resource === "*" && p.action === "*"
  );
  if (hasWildcard) return true;
  
  // Check for specific permission
  return permissions.some(
    (p) =>
      (p.resource === resource || p.resource === "*") &&
      (p.action === action || p.action === "*")
  );
}

/**
 * Check if a user can access a menu item
 */
export function canAccessMenu(
  userRole: UserRole | undefined,
  menuPath: string
): boolean {
  if (!userRole) return false;
  
  const menuItem = menuItemsWithRoles.find((item) => item.path === menuPath);
  if (!menuItem) return false;
  
  return menuItem.roles.includes(userRole);
}

/**
 * Get all accessible menu items for a user role
 */
export function getAccessibleMenus(userRole: UserRole | undefined): MenuItem[] {
  if (!userRole) return [];
  
  return menuItemsWithRoles.filter((item) => item.roles.includes(userRole));
}

/**
 * Check if user is admin
 */
export function isAdmin(userRole: UserRole | undefined): boolean {
  return userRole === "admin";
}

/**
 * Check if user is manager or admin
 */
export function isManagerOrAdmin(userRole: UserRole | undefined): boolean {
  return userRole === "admin" || userRole === "manager";
}
