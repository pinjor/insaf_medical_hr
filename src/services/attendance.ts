import { apiClient } from "@/lib/api-client";

export interface Attendance {
  id: string;
  employee_id: string;
  shift_id?: string;
  date: string;
  clock_in?: string;
  clock_out?: string;
  location_latitude?: number;
  location_longitude?: number;
  status: "present" | "absent" | "late" | "leave" | "half-day" | "early-leave" | "holiday" | "weekly-off";
  hours_worked?: number;
  notes?: string;
  is_adjusted?: boolean;
  adjusted_by?: string;
  adjusted_at?: string;
  correction_request_id?: string;
  created_at: string;
  updated_at: string;
  // Employee details from JOIN (optional, populated by backend)
  employee_name?: string;
  employee_code?: string;
  department?: string;
  employee_email?: string;
  shift_start_time?: string;
  shift_end_time?: string;
  shift_name?: string;
}

export interface PunchRecord {
  id: string;
  employee_id: string;
  punch_type: "in" | "out";
  punch_time: string;
  location_latitude?: number;
  location_longitude?: number;
  device_info?: string;
  created_at: string;
}

export const attendanceService = {
  // Get attendance for a specific date
  async getByDate(date: string): Promise<Attendance[]> {
    return apiClient.get<Attendance[]>(`/attendance/date/${date}`);
  },

  // Get attendance for an employee
  async getByEmployee(employeeId: string, startDate?: string, endDate?: string): Promise<Attendance[]> {
    const params = new URLSearchParams();
    if (startDate) params.append("startDate", startDate);
    if (endDate) params.append("endDate", endDate);
    const query = params.toString();
    return apiClient.get<Attendance[]>(`/attendance/employee/${employeeId}${query ? `?${query}` : ""}`);
  },

  // Clock in
  async clockIn(
    employeeId: string,
    latitude?: number,
    longitude?: number
  ): Promise<{ attendance: Attendance; punchRecord: PunchRecord }> {
    return apiClient.post<{ attendance: Attendance; punchRecord: PunchRecord }>("/attendance/clock-in", {
      employeeId,
      latitude,
      longitude,
    });
  },

  // Clock out
  async clockOut(
    employeeId: string,
    latitude?: number,
    longitude?: number
  ): Promise<{ attendance: Attendance; punchRecord: PunchRecord }> {
    return apiClient.post<{ attendance: Attendance; punchRecord: PunchRecord }>("/attendance/clock-out", {
      employeeId,
      latitude,
      longitude,
    });
  },

  // Get punch records for an employee
  async getPunchRecords(employeeId: string, date?: string): Promise<PunchRecord[]> {
    const query = date ? `?date=${date}` : "";
    return apiClient.get<PunchRecord[]>(`/attendance/punch-records/${employeeId}${query}`);
  },

  // Update attendance record
  async update(id: string, updates: Partial<Attendance>): Promise<Attendance> {
    return apiClient.put<Attendance>(`/attendance/${id}`, updates);
  },
};
