import { apiClient } from "@/lib/api-client";

export interface AttendanceReportData {
  month: string;
  present: number;
  absent: number;
  late: number;
  leave: number;
  total: number;
  avgHoursWorked: number;
}

export interface ExpenseReportData {
  month: string;
  totalApproved: number;
  totalPending: number;
  totalRejected: number;
  approvedCount: number;
  pendingCount: number;
}

export interface LeaveReportData {
  month: string;
  approvedCount: number;
  pendingCount: number;
  rejectedCount: number;
  approvedDays: number;
  pendingDays: number;
}

export interface OverviewReport {
  employees: {
    total: number;
    active: number;
    inactive: number;
    onLeave: number;
  };
  attendance: {
    employeesWithAttendance: number;
    presentDays: number;
    absentDays: number;
    avgHoursWorked: number;
  };
  expenses: {
    total: number;
    totalApprovedAmount: number;
    totalPendingAmount: number;
    pendingCount: number;
  };
  leave: {
    totalRequests: number;
    approvedRequests: number;
    pendingRequests: number;
    approvedDays: number;
  };
}

export interface DepartmentDistribution {
  name: string;
  count: number;
  value: number;
}

export const reportsService = {
  // Get attendance report
  async getAttendanceReport(
    startDate: string,
    endDate: string,
    employeeId?: string
  ): Promise<AttendanceReportData[]> {
    const params = new URLSearchParams();
    params.append("startDate", startDate);
    params.append("endDate", endDate);
    if (employeeId) params.append("employeeId", employeeId);
    return apiClient.get<AttendanceReportData[]>(`/reports/attendance?${params.toString()}`);
  },

  // Get expense report
  async getExpenseReport(
    startDate: string,
    endDate: string,
    employeeId?: string,
    categoryId?: string
  ): Promise<ExpenseReportData[]> {
    const params = new URLSearchParams();
    params.append("startDate", startDate);
    params.append("endDate", endDate);
    if (employeeId) params.append("employeeId", employeeId);
    if (categoryId) params.append("categoryId", categoryId);
    return apiClient.get<ExpenseReportData[]>(`/reports/expenses?${params.toString()}`);
  },

  // Get leave report
  async getLeaveReport(
    startDate: string,
    endDate: string,
    employeeId?: string,
    leaveTypeId?: string
  ): Promise<LeaveReportData[]> {
    const params = new URLSearchParams();
    params.append("startDate", startDate);
    params.append("endDate", endDate);
    if (employeeId) params.append("employeeId", employeeId);
    if (leaveTypeId) params.append("leaveTypeId", leaveTypeId);
    return apiClient.get<LeaveReportData[]>(`/reports/leave?${params.toString()}`);
  },

  // Get overview report
  async getOverviewReport(startDate: string, endDate: string): Promise<OverviewReport> {
    const params = new URLSearchParams();
    params.append("startDate", startDate);
    params.append("endDate", endDate);
    return apiClient.get<OverviewReport>(`/reports/overview?${params.toString()}`);
  },

  // Get department distribution
  async getDepartmentDistribution(): Promise<DepartmentDistribution[]> {
    return apiClient.get<DepartmentDistribution[]>("/reports/departments");
  },
};
