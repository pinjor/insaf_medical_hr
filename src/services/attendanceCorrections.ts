import { apiClient } from "@/lib/api-client";

export interface AttendanceCorrectionRequest {
  id: string;
  employee_id: string;
  attendance_id?: string;
  request_date: string;
  correction_type?: "in_time" | "out_time" | "status";
  corrected_time?: string;
  current_status: string;
  requested_status: string;
  reason: string;
  supporting_notes?: string;
  status: "pending" | "approved" | "rejected" | "cancelled";
  reviewed_by?: string;
  reviewed_at?: string;
  review_notes?: string;
  created_at: string;
  updated_at: string;
  // Joined data from backend
  employee_name?: string;
  employee_code?: string;
}

export interface CreateCorrectionRequestData {
  attendance_id?: string;
  request_date: string;
  correction_type: "in_time" | "out_time" | "status";
  corrected_time?: string; // For in_time/out_time corrections (format: HH:mm)
  current_status: string;
  requested_status: string;
  reason: string;
  supporting_notes?: string;
}

export interface ApproveRejectData {
  review_notes?: string;
}

export const attendanceCorrectionService = {
  /**
   * Create a new attendance correction request
   */
  async createRequest(data: CreateCorrectionRequestData): Promise<AttendanceCorrectionRequest> {
    return apiClient.post<AttendanceCorrectionRequest>("/attendance-corrections", data);
  },

  /**
   * Get current employee's correction requests
   */
  async getMyRequests(): Promise<AttendanceCorrectionRequest[]> {
    return apiClient.get<AttendanceCorrectionRequest[]>("/attendance-corrections/my-requests");
  },

  /**
   * Get pending correction requests (for managers/admins)
   */
  async getPendingRequests(): Promise<AttendanceCorrectionRequest[]> {
    return apiClient.get<AttendanceCorrectionRequest[]>("/attendance-corrections/pending");
  },

  /**
   * Get a specific correction request by ID
   */
  async getRequestById(id: string): Promise<AttendanceCorrectionRequest> {
    return apiClient.get<AttendanceCorrectionRequest>(`/attendance-corrections/${id}`);
  },

  /**
   * Approve a correction request (Manager/Admin only)
   */
  async approveRequest(id: string, data?: ApproveRejectData): Promise<{ request: AttendanceCorrectionRequest; attendance: any }> {
    return apiClient.put<{ request: AttendanceCorrectionRequest; attendance: any }>(
      `/attendance-corrections/${id}/approve`,
      data || {}
    );
  },

  /**
   * Reject a correction request (Manager/Admin only)
   */
  async rejectRequest(id: string, data: ApproveRejectData): Promise<AttendanceCorrectionRequest> {
    return apiClient.put<AttendanceCorrectionRequest>(
      `/attendance-corrections/${id}/reject`,
      data
    );
  },

  /**
   * Cancel a pending correction request (Employee only)
   */
  async cancelRequest(id: string): Promise<AttendanceCorrectionRequest> {
    return apiClient.put<AttendanceCorrectionRequest>(
      `/attendance-corrections/${id}/cancel`,
      {}
    );
  },
};
