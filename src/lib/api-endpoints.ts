// Centralized API base URL and endpoint definitions
// Production: set VITE_API_URL to your API root including `/api`, e.g. https://hr.example.com/api
// If `/api` is omitted, it is appended automatically so requests hit `/api/...` not `/leave/...`.
const rawApiBase = import.meta.env.VITE_API_URL || "http://localhost:3001/api";
export const API_BASE_URL = (() => {
  const trimmed = String(rawApiBase).replace(/\/+$/, "");
  if (/\/api$/i.test(trimmed)) return trimmed;
  return `${trimmed}/api`;
})();

// Helper to join base and path safely
export const apiUrl = (path: string) =>
  `${API_BASE_URL.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;

// Endpoint paths (do not include the base URL). Keep flat, readable keys.
export const API = {
  // Auth
  auth: {
    login: "/auth/login",
    logout: "/auth/logout",
    me: "/auth/me",
    register: "/auth/register",
    verifyEmail: "/auth/verify-email",
    resendVerification: "/auth/resend-verification",
    forgotPassword: "/auth/forgot-password",
    resetPassword: "/auth/reset-password",
    changePassword: "/auth/change-password",
  },
  // Employees
  employees: {
    list: "/employees",
    me: "/employees/me",
    byId: (id: string) => `/employees/${id}`,
    search: (query: string) => `/employees/search/${encodeURIComponent(query)}`,
  },
  // Attendance
  attendance: {
    byDate: (date: string) => `/attendance/date/${encodeURIComponent(date)}`,
    byEmployee: (employeeId: string) => `/attendance/employee/${employeeId}`,
    clockIn: "/attendance/clock-in",
    clockOut: "/attendance/clock-out",
  },
  // Leave
  leave: {
    types: "/leave/types",
    requests: "/leave/requests",
    balance: (employeeId: string, year?: number) =>
      `/leave/balance/${employeeId}${year ? `?year=${year}` : ""}`,
    balanceMe: (year?: number) =>
      `/leave/balance/me${year != null ? `?year=${year}` : ""}`,
  },
  // Expenses
  expenses: {
    list: "/expenses",
    categories: "/expenses/categories",
  },
  // Machine Integration
  machines: {
    list: "/biometric-integration/machines",
    create: "/biometric-integration/machines",
    update: (id: string) => `/biometric-integration/machines/${id}`,
    test: (id: string) => `/biometric-integration/machines/${id}/test`,
    sync: (id: string) => `/biometric-integration/machines/${id}/sync`,
    syncRuns: (id: string) => `/biometric-integration/machines/${id}/sync-runs`,
    rawLogs: (id: string, limit?: number) =>
      `/biometric-integration/machines/${id}/raw-logs${limit ? `?limit=${limit}` : ""}`,
  },
  // Reports
  reports: {
    overview: "/reports/overview",
    departments: "/reports/departments",
  },
  // Payroll
  payroll: {
    components: "/payroll/components",
    componentById: (id: string) => `/payroll/components/${id}`,
    employeeSalaries: "/payroll/employee-salaries",
    employeeSalaryById: (id: string) => `/payroll/employee-salaries/${id}`,
    runs: "/payroll/runs",
    runsExportCsv: "/payroll/runs/export.csv",
    runsImport: "/payroll/runs/import",
    runItems: (id: string) => `/payroll/runs/${id}/items`,
    payslips: "/payroll/payslips",
    payslipDownload: (id: string) => `/payroll/payslips/${id}/download`,
    payslipPdf: (id: string) => `/payroll/payslips/${id}/pdf`,
    runItemGeneratePayslip: (id: string) => `/payroll/run-items/${id}/payslip`,
    salaryProcessByEmployee: (employeeId: string) => `/payroll/salary-process/employee/${employeeId}`,
    salaryProcess: "/payroll/salary-process",
    salaryProcessApprove: (id: string) => `/payroll/salary-process/${id}/approve`,
    salaryProcessPayslip: (id: string) => `/payroll/salary-process/${id}/payslip`,
    monthlyBatches: "/payroll/monthly-batches",
    monthlyBatchById: (id: string) => `/payroll/monthly-batches/${id}`,
    monthlyAssignmentsPreview: "/payroll/monthly-assignments/preview",
    monthlyAssignmentsBulk: "/payroll/monthly-assignments/bulk",
  },
} as const;

