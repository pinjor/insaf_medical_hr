import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { attendanceService, Attendance, PunchRecord } from "@/services/attendance";
import { toast } from "sonner";

export const useAttendance = (date: string) => {
  return useQuery({
    queryKey: ["attendance", date],
    queryFn: () => attendanceService.getByDate(date),
  });
};

export const useEmployeeAttendance = (employeeId: string, startDate?: string, endDate?: string) => {
  return useQuery({
    queryKey: ["attendance", "employee", employeeId, startDate, endDate],
    queryFn: () => attendanceService.getByEmployee(employeeId, startDate, endDate),
    enabled: !!employeeId,
  });
};

export const usePunchRecords = (employeeId: string, date?: string) => {
  return useQuery({
    queryKey: ["punch-records", employeeId, date],
    queryFn: () => attendanceService.getPunchRecords(employeeId, date),
    enabled: !!employeeId,
  });
};

export const useClockIn = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ employeeId, latitude, longitude }: { employeeId: string; latitude?: number; longitude?: number }) =>
      attendanceService.clockIn(employeeId, latitude, longitude),
    onSuccess: (_, variables) => {
      const today = new Date().toISOString().split("T")[0];
      queryClient.invalidateQueries({ queryKey: ["attendance", today] });
      queryClient.invalidateQueries({ queryKey: ["attendance", "employee", variables.employeeId] });
      queryClient.invalidateQueries({ queryKey: ["punch-records", variables.employeeId] });
      toast.success("Clocked in successfully!");
    },
    onError: (error: any) => {
      console.error("Clock in error:", error);
      const errorMessage = error.error || error.message || "Failed to clock in";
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
      const today = new Date().toISOString().split("T")[0];
      queryClient.invalidateQueries({ queryKey: ["attendance", today] });
      queryClient.invalidateQueries({ queryKey: ["attendance", "employee", variables.employeeId] });
      queryClient.invalidateQueries({ queryKey: ["punch-records", variables.employeeId] });
      toast.success("Clocked out successfully!");
    },
    onError: (error: any) => {
      console.error("Clock out error:", error);
      const errorMessage = error.error || error.message || "Failed to clock out";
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
      const date = data.date || new Date().toISOString().split("T")[0];
      queryClient.invalidateQueries({ queryKey: ["attendance", date] });
      queryClient.invalidateQueries({ queryKey: ["attendance", "employee", data.employee_id] });
      toast.success("Attendance updated successfully!");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to update attendance");
    },
  });
};
