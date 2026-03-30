import { apiClient } from "@/lib/api-client";

export interface Notification {
  id: string;
  user_id: string;
  employee_id?: string;
  type: string;
  title: string;
  message: string;
  link?: string;
  read: boolean;
  created_at: string;
  updated_at: string;
}

export const notificationService = {
  // Get user's notifications
  async getAll(read?: boolean, limit?: number, types?: string[]): Promise<Notification[]> {
    const params = new URLSearchParams();
    if (read !== undefined) params.append("read", String(read));
    if (limit) params.append("limit", String(limit));
    if (types && types.length > 0) params.append("types", types.join(","));
    const query = params.toString();
    return apiClient.get<Notification[]>(`/notifications${query ? `?${query}` : ""}`);
  },

  // Get unread notification count
  async getUnreadCount(types?: string[]): Promise<number> {
    const params = new URLSearchParams();
    if (types && types.length > 0) params.append("types", types.join(","));
    const query = params.toString();
    const result = await apiClient.get<{ count: number }>(`/notifications/unread-count${query ? `?${query}` : ""}`);
    return result.count;
  },

  // Mark notification as read
  async markAsRead(id: string): Promise<Notification> {
    return apiClient.put<Notification>(`/notifications/${id}/read`, {});
  },

  // Mark all notifications as read
  async markAllAsRead(): Promise<void> {
    await apiClient.put("/notifications/read-all", {});
  },

  // Delete notification
  async delete(id: string): Promise<void> {
    await apiClient.delete(`/notifications/${id}`);
  },

  // Delete old notifications older than N days (default 30)
  async deleteOld(days?: number): Promise<{ message: string; deleted: number }> {
    const params = new URLSearchParams();
    if (days) params.append("days", String(days));
    return apiClient.delete(`/notifications/old${params.size ? `?${params.toString()}` : ""}`);
  },
};
