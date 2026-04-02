import { apiClient } from "@/lib/api-client";

export interface ShiftTemplate {
  id: string;
  name: string;
  start_time: string;
  end_time: string;
  color?: string;
  created_at: string;
}

export interface Shift {
  id: string;
  employee_id: string;
  shift_template_id: string;
  shift_date: string;
  start_time: string;
  end_time: string;
  status: "scheduled" | "active" | "completed" | "cancelled";
  created_at: string;
  updated_at: string;
}

export const shiftService = {
  // Get all shift templates
  async getTemplates(): Promise<ShiftTemplate[]> {
    return apiClient.get<ShiftTemplate[]>("/shifts/templates");
  },

  // Get shifts for a date range
  async getShifts(startDate: string, endDate: string): Promise<Shift[]> {
    return apiClient.get<Shift[]>(`/shifts?startDate=${startDate}&endDate=${endDate}`);
  },

  // Get shifts for an employee
  async getByEmployee(employeeId: string, startDate?: string, endDate?: string): Promise<Shift[]> {
    const params = new URLSearchParams();
    if (startDate) params.append("startDate", startDate);
    if (endDate) params.append("endDate", endDate);
    const query = params.toString();
    return apiClient.get<Shift[]>(`/shifts/employee/${employeeId}${query ? `?${query}` : ""}`);
  },

  // Create shift
  async create(shift: Partial<Shift>): Promise<Shift> {
    return apiClient.post<Shift>("/shifts", shift);
  },

  // Update shift
  async update(id: string, updates: Partial<Shift>): Promise<Shift> {
    return apiClient.put<Shift>(`/shifts/${id}`, updates);
  },

  // Delete shift
  async delete(id: string): Promise<void> {
    await apiClient.delete(`/shifts/${id}`);
  },

  // Create shift template
  async createTemplate(template: Partial<ShiftTemplate>): Promise<ShiftTemplate> {
    return apiClient.post<ShiftTemplate>("/shifts/templates", template);
  },

  // Update shift template
  async updateTemplate(id: string, template: Partial<ShiftTemplate>): Promise<ShiftTemplate> {
    return apiClient.put<ShiftTemplate>(`/shifts/templates/${id}`, template);
  },

  // Delete shift template
  async deleteTemplate(id: string): Promise<void> {
    await apiClient.delete(`/shifts/templates/${id}`);
  },

  // Bulk create shifts
  async bulkCreate(data: {
    employee_ids: string[];
    shift_template_id: string;
    start_date: string;
    end_date: string;
  }): Promise<{ message: string; shifts: Shift[] }> {
    return apiClient.post<{ message: string; shifts: Shift[] }>("/shifts/bulk", data);
  },
};
