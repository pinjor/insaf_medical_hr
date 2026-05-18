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
  /** i18n key under `nav.*` (see locales/en.json) */
  labelKey: string;
  icon: any;
  roles: UserRole[]; // Roles that can access this menu
  children?: Array<{
    path: string;
    labelKey: string;
    icon?: any;
    roles?: UserRole[];
  }>;
}

export const menuItemsWithRoles: MenuItem[] = [
  { path: "/", labelKey: "nav.dashboard", icon: "LayoutDashboard", roles: ["admin", "manager", "employee"] },
  { path: "/employees", labelKey: "nav.employees", icon: "Users", roles: ["admin", "manager"] },
  {
    path: "/shifts",
    labelKey: "nav.shifts",
    icon: "CalendarDays",
    roles: ["admin", "manager", "employee"],
    children: [
      { path: "/shifts/my", labelKey: "nav.shiftsMy", icon: "User", roles: ["admin", "manager", "employee"] },
      { path: "/shifts/team", labelKey: "nav.shiftsTeam", icon: "Users", roles: ["admin", "manager"] },
    ],
  },
  {
    path: "/attendance",
    labelKey: "nav.attendance",
    icon: "Clock",
    roles: ["admin", "manager", "employee"],
    children: [
      { path: "/attendance/my-attendance", labelKey: "nav.attendanceMy", icon: "User" },
      { path: "/attendance/punch-clock", labelKey: "nav.attendancePunch", icon: "Clock" },
      { path: "/attendance/request-correction", labelKey: "nav.attendanceRequestCorrection", icon: "AlertCircle" },
      { path: "/attendance/pending-corrections", labelKey: "nav.attendancePending", icon: "Clock" },
      { path: "/attendance/team-attendance", labelKey: "nav.attendanceTeam", icon: "Users" },
    ],
  },
  {
    path: "/leave",
    labelKey: "nav.leave",
    icon: "Plane",
    roles: ["admin", "manager", "employee"],
    children: [
      { path: "/leave/overview", labelKey: "nav.leaveOverview", icon: "BarChart3" },
      { path: "/leave/balance", labelKey: "nav.leaveBalance", icon: "CalendarDays" },
      { path: "/leave/requests", labelKey: "nav.leaveRequests", icon: "FileText" },
      { path: "/leave/history", labelKey: "nav.leaveHistory", icon: "CheckCircle" },
    ],
  },
  // Expenses hidden by request
  {
    path: "/reports",
    labelKey: "nav.reports",
    icon: "BarChart3",
    roles: ["admin", "manager"],
    children: [
      { path: "/reports/overview", labelKey: "nav.reportsOverview", icon: "BarChart3" },
      // Attendance submenu hidden by request
      // Expenses submenu hidden by request
      { path: "/reports/departments", labelKey: "nav.reportsDepartments", icon: "PieChart" },
    ],
  },
  {
    path: "/payroll",
    labelKey: "nav.payroll",
    icon: "Banknote",
    roles: ["admin", "manager"],
    children: [
      { path: "/payroll/components", labelKey: "nav.payrollComponents", icon: "FlaskConical" },
      { path: "/payroll/employee-salaries", labelKey: "nav.payrollEmployeeSalaries", icon: "ClipboardList" },
      { path: "/payroll/monthly-bonuses", labelKey: "nav.payrollMonthlyBonuses", icon: "Gift" },
      { path: "/payroll/runs", labelKey: "nav.payrollRuns", icon: "ListChecks" },
      { path: "/payroll/payslips", labelKey: "nav.payrollPayslips", icon: "FileText" },
    ],
  },
  { path: "/machine-integration", labelKey: "nav.machineIntegration", icon: "Fingerprint", roles: ["admin"] },
  {
    path: "/settings",
    labelKey: "nav.settings",
    icon: "Settings",
    roles: ["admin"],
    children: [
      { path: "/settings/work-hours", labelKey: "nav.settingsWorkHours", icon: "Clock" },
      { path: "/settings/leave", labelKey: "nav.settingsLeave", icon: "CalendarDays" },
      { path: "/settings/weekend", labelKey: "nav.settingsWeekend", icon: "CalendarDays" },
      { path: "/settings/notifications", labelKey: "nav.settingsNotifications", icon: "Bell" },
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

  return menuItemsWithRoles
    .filter((item) => item.roles.includes(userRole))
    .map((item) => {
      if (!item.children?.length) return item;
      return {
        ...item,
        children: item.children.filter((child) =>
          !child.roles || child.roles.includes(userRole)
        ),
      };
    });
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
