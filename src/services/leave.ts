import { apiClient } from "@/lib/api-client";
import { employeeService } from "@/services/employees";

export interface LeaveType {
  id: string;
  name: string;
  max_days: number;
  carry_forward: boolean;
  max_carry_forward: number;
  created_at: string;
}

export interface LeaveBalance {
  id: string;
  employee_id: string;
  leave_type_id: string;
  total_days: number;
  used_days: number;
  remaining_days: number;
  year: number;
  created_at: string;
  updated_at: string;
  /** Present on API responses (join); use for display when leave types list is unavailable */
  leave_type_name?: string;
}

export interface LeaveRequest {
  id: string;
  employee_id: string;
  leave_type_id: string;
  start_date: string;
  end_date: string;
  days: number;
  reason?: string;
  status: "pending" | "approved" | "rejected" | "cancelled";
  approver_id?: string;
  rejection_reason?: string;
  created_at: string;
  updated_at: string;
  // Additional fields from backend joins
  employee_name?: string;
  employee_code?: string;
  leave_type_name?: string;
  approver_name?: string;
  approver_code?: string;
}

export const leaveService = {
  // Get all leave types
  async getLeaveTypes(): Promise<LeaveType[]> {
    return apiClient.get<LeaveType[]>("/leave/types");
  },

  // Get leave balance for an employee (admin / HR viewing a specific person)
  async getBalance(employeeId: string, year?: number): Promise<LeaveBalance[]> {
    const currentYear = year || new Date().getFullYear();
    return apiClient.get<LeaveBalance[]>(`/leave/balance/${employeeId}?year=${currentYear}`);
  },

  /**
   * Logged-in user's balance: `/leave/balance/me` (JWT → employee; policy rows if no employee row).
   * On 404 (older backend without `/me`), falls back to `/leave/balance/:employeeId` when `GET /employees/me` returns an id.
   */
  async getMyBalance(year?: number): Promise<LeaveBalance[]> {
    const currentYear = year ?? new Date().getFullYear();
    const q = `/leave/balance/me?year=${currentYear}`;
    try {
      return await apiClient.get<LeaveBalance[]>(q);
    } catch (e: any) {
      if (e?.status !== 404) throw e;
      const me = await employeeService.getMe();
      if (me?.id) {
        return apiClient.get<LeaveBalance[]>(`/leave/balance/${me.id}?year=${currentYear}`);
      }
      throw e;
    }
  },

  // Get leave requests
  async getRequests(employeeId?: string, status?: string): Promise<LeaveRequest[]> {
    const params = new URLSearchParams();
    if (employeeId) params.append("employeeId", employeeId);
    if (status) params.append("status", status);
    const query = params.toString();
    return apiClient.get<LeaveRequest[]>(`/leave/requests${query ? `?${query}` : ""}`);
  },

  // Create leave request
  async createRequest(request: Partial<LeaveRequest>): Promise<LeaveRequest> {
    return apiClient.post<LeaveRequest>("/leave/requests", request);
  },

  // Update leave request status
  async updateRequestStatus(
    id: string,
    status: "approved" | "rejected",
    approverId: string,
    rejectionReason?: string
  ): Promise<LeaveRequest> {
    console.log("[leaveService] updateRequestStatus called", { id, status, approverId, rejectionReason });
    const result = await apiClient.put<LeaveRequest>(`/leave/requests/${id}/status`, {
      status,
      approver_id: approverId,
      rejection_reason: rejectionReason,
    });
    console.log("[leaveService] updateRequestStatus result", result);
    return result;
  },
};
