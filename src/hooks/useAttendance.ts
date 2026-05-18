import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { appTodayDateString } from "@/lib/app-timezone";
import { attendanceService, Attendance, PunchRecord } from "@/services/attendance";
import { toast } from "sonner";
import i18n from "@/i18n/config";

export const useAttendance = (date: string) => {
  return useQuery({
    queryKey: ["attendance", date],
    queryFn: () => attendanceService.getByDate(date),
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
  });
};

export const useEmployeeAttendance = (employeeId: string, startDate?: string, endDate?: string) => {
  return useQuery({
    queryKey: ["attendance", "employee", employeeId, startDate, endDate],
    queryFn: () => attendanceService.getByEmployee(employeeId, startDate, endDate),
    enabled: !!employeeId,
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
  });
};

export const usePunchRecords = (employeeId: string, date?: string) => {
  return useQuery({
    queryKey: ["punch-records", employeeId, date],
    queryFn: () => attendanceService.getPunchRecords(employeeId, date),
    enabled: !!employeeId,
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
  });
};

export const useClockIn = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ employeeId, latitude, longitude }: { employeeId: string; latitude?: number; longitude?: number }) =>
      attendanceService.clockIn(employeeId, latitude, longitude),
    onSuccess: (_, variables) => {
      const today = appTodayDateString();
      queryClient.invalidateQueries({ queryKey: ["attendance", today] });
      queryClient.invalidateQueries({ queryKey: ["attendance", "employee", variables.employeeId] });
      queryClient.invalidateQueries({ queryKey: ["punch-records", variables.employeeId] });
      toast.success(i18n.t("attendanceToast.clockInSuccess"));
    },
    onError: (error: any) => {
      console.error("Clock in error:", error);
      const errorMessage = error.error || error.message || i18n.t("attendanceToast.clockInFailed");
      toast.error(errorMessage);
    },
  });
};

export const useClockOut = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ employeeId, latitude, longitude }: { employeeId: string; latitude?: number; longitude?: number }) =>
      attendanceService.clockOut(employeeId, latitude, longitude),
    onSuccess: (_, variables) => {
      const today = appTodayDateString();
      queryClient.invalidateQueries({ queryKey: ["attendance", today] });
      queryClient.invalidateQueries({ queryKey: ["attendance", "employee", variables.employeeId] });
      queryClient.invalidateQueries({ queryKey: ["punch-records", variables.employeeId] });
      toast.success(i18n.t("attendanceToast.clockOutSuccess"));
    },
    onError: (error: any) => {
      console.error("Clock out error:", error);
      const errorMessage = error.error || error.message || i18n.t("attendanceToast.clockOutFailed");
      toast.error(errorMessage);
    },
  });
};

export const useUpdateAttendance = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<Attendance> }) =>
      attendanceService.update(id, updates),
    onSuccess: (data) => {
      const date = data.date || appTodayDateString();
      queryClient.invalidateQueries({ queryKey: ["attendance", date] });
      queryClient.invalidateQueries({ queryKey: ["attendance", "employee", data.employee_id] });
      toast.success(i18n.t("attendanceToast.updateSuccess"));
    },
    onError: (error: any) => {
      toast.error(error.message || i18n.t("attendanceToast.updateFailed"));
    },
  });
};
