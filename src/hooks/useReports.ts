import { useQuery } from "@tanstack/react-query";
import {
  reportsService,
  AttendanceReportData,
  ExpenseReportData,
  LeaveReportData,
  OverviewReport,
  DepartmentDistribution,
} from "@/services/reports";

export const useAttendanceReport = (
  startDate: string,
  endDate: string,
  employeeId?: string
) => {
  return useQuery({
    queryKey: ["reports", "attendance", startDate, endDate, employeeId],
    queryFn: () => reportsService.getAttendanceReport(startDate, endDate, employeeId),
    enabled: !!startDate && !!endDate,
  });
};

export const useExpenseReport = (
  startDate: string,
  endDate: string,
  employeeId?: string,
  categoryId?: string
) => {
  return useQuery({
    queryKey: ["reports", "expenses", startDate, endDate, employeeId, categoryId],
    queryFn: () => reportsService.getExpenseReport(startDate, endDate, employeeId, categoryId),
    enabled: !!startDate && !!endDate,
  });
};

export const useLeaveReport = (
  startDate: string,
  endDate: string,
  employeeId?: string,
  leaveTypeId?: string
) => {
  return useQuery({
    queryKey: ["reports", "leave", startDate, endDate, employeeId, leaveTypeId],
    queryFn: () => reportsService.getLeaveReport(startDate, endDate, employeeId, leaveTypeId),
    enabled: !!startDate && !!endDate,
  });
};

export const useOverviewReport = (startDate: string, endDate: string) => {
  return useQuery({
    queryKey: ["reports", "overview", startDate, endDate],
    queryFn: () => reportsService.getOverviewReport(startDate, endDate),
    enabled: !!startDate && !!endDate,
  });
};

export const useDepartmentDistribution = () => {
  return useQuery({
    queryKey: ["reports", "departments"],
    queryFn: () => reportsService.getDepartmentDistribution(),
  });
};
