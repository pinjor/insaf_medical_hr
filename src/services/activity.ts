import { apiClient } from "@/lib/api-client";

export interface Activity {
  id: string;
  type: string;
  title: string;
  time: string;
  icon: string;
  color: string;
}

export const activityService = {
  // Get recent activity feed
  async getRecent(limit?: number): Promise<Activity[]> {
    const params = limit ? `?limit=${limit}` : "";
    return apiClient.get<Activity[]>(`/activity${params}`);
  },
};
