import { apiClient } from "@/lib/api-client";

export interface DashboardStats {
  totalEmployees: number;
  activeEmployees: number;
  presentToday: number;
  attendanceRate: number;
  onLeaveToday: number;
  pendingLeaveCount: number;
  pendingExpenseCount: number;
  pendingExpenseAmount: number;
}

export const dashboardService = {
  // Get dashboard statistics
  async getStats(): Promise<DashboardStats> {
    return apiClient.get<DashboardStats>("/dashboard/stats");
  },
};
