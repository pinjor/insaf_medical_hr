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
  async getAll(read?: boolean, limit?: number): Promise<Notification[]> {
    const params = new URLSearchParams();
    if (read !== undefined) params.append("read", String(read));
    if (limit) params.append("limit", String(limit));
    const query = params.toString();
    return apiClient.get<Notification[]>(`/notifications${query ? `?${query}` : ""}`);
  },

  // Get unread notification count
  async getUnreadCount(): Promise<number> {
    const result = await apiClient.get<{ count: number }>("/notifications/unread-count");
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
};
