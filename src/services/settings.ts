import { apiClient } from "@/lib/api-client";

export interface OrganizationSettings {
  name: string;
  timezone: string;
  address: string;
  phone?: string;
  email?: string;
}

export interface WorkHoursSettings {
  workStart: string;
  workEnd: string;
  lateGracePeriod: number;
  requireLocation: boolean;
  autoClockOut: boolean;
  saturdayWork: boolean;
  sundayWork: boolean;
}

export interface LeaveSettings {
  annualLeaveDays: number;
  sickLeaveDays: number;
  personalLeaveDays: number;
  maxCarryForward: number;
  multiLevelApproval: boolean;
}

export interface Settings {
  organization?: OrganizationSettings;
  work_hours?: WorkHoursSettings;
  leave?: LeaveSettings;
}

export const settingsService = {
  // Get all settings
  async getAll(): Promise<Settings> {
    return apiClient.get<Settings>("/settings");
  },

  // Get setting by key
  async getByKey(key: string): Promise<any> {
    return apiClient.get(`/settings/${key}`);
  },

  // Update setting by key
  async updateByKey(key: string, value: any): Promise<any> {
    return apiClient.put(`/settings/${key}`, { value });
  },

  // Update multiple settings
  async updateMultiple(updates: Partial<Settings>): Promise<Settings> {
    return apiClient.put<Settings>("/settings", updates);
  },
};
