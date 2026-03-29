import { apiClient } from "@/lib/api-client";

export interface Employee {
  id: string;
  user_id: string;
  employee_id: string;
  full_name: string;
  email: string;
  phone?: string;
  department?: string;
  designation?: string;
  location?: string;
  address?: string;
  manager_id?: string;
  emergency_contact?: string;
  join_date: string;
  status: "active" | "inactive" | "on-leave";
  avatar?: string;
  created_at: string;
  updated_at: string;
}

export const employeeService = {
  // Get all employees
  async getAll(): Promise<Employee[]> {
    return apiClient.get<Employee[]>("/employees");
  },

  // Get current user's employee record
  async getMe(): Promise<Employee | null> {
    try {
      return await apiClient.get<Employee>(`/employees/me`);
    } catch (error: any) {
      // Return null for 404 (employee not found) - this is expected for users without employee records
      // Admin users and users who haven't been set up as employees won't have records
      if (error.status === 404 || error.message?.includes("404") || error.message?.includes("Not Found")) {
        console.log("Employee record not found for current user (expected for non-employee users)");
        return null;
      }
      // Log other errors for debugging
      console.error("Error fetching employee me:", error);
      // Re-throw other errors (including 500)
      throw error;
    }
  },

  // Get employee by ID
  async getById(id: string): Promise<Employee | null> {
    try {
      // Handle "me" case
      if (id === "me") {
        return await this.getMe();
      }
      return await apiClient.get<Employee>(`/employees/${id}`);
    } catch (error: any) {
      if (error.status === 404 || error.message?.includes("404") || error.message?.includes("Not Found")) {
        return null;
      }
      throw error;
    }
  },

  // Get employee by user_id
  async getByUserId(userId: string): Promise<Employee | null> {
    try {
      return await apiClient.get<Employee>(`/employees/user/${userId}`);
    } catch (error: any) {
      // Return null for 404 (employee not found) - this is expected for users without employee records
      // Admin users and users who haven't been set up as employees won't have records
      if (error.status === 404 || error.message?.includes("404") || error.message?.includes("Not Found")) {
        // Silently return null - this is expected behavior
        console.log(`Employee for user ${userId} not found (expected for non-employee users)`);
        return null;
      }
      // Log other errors for debugging
      console.error("Error fetching employee by user ID:", error);
      // Re-throw other errors
      throw error;
    }
  },

  // Create employee
  async create(employee: Partial<Employee>): Promise<Employee> {
    return apiClient.post<Employee>("/employees", employee);
  },

  // Update employee
  async update(id: string, updates: Partial<Employee>): Promise<Employee> {
    return apiClient.put<Employee>(`/employees/${id}`, updates);
  },

  // Delete employee
  async delete(id: string): Promise<void> {
    await apiClient.delete(`/employees/${id}`);
  },

  // Search employees
  async search(query: string): Promise<Employee[]> {
    return apiClient.get<Employee[]>(`/employees/search/${encodeURIComponent(query)}`);
  },

  // Get direct reports of an employee
  async getReports(employeeId: string): Promise<Employee[]> {
    return apiClient.get<Employee[]>(`/employees/${employeeId}/reports`);
  },

  // Get manager information for an employee
  async getManager(employeeId: string): Promise<Employee | null> {
    try {
      return await apiClient.get<Employee>(`/employees/${employeeId}/manager`);
    } catch (error: any) {
      if (error.status === 404 || error.message?.includes("404") || error.message?.includes("Not Found")) {
        return null;
      }
      throw error;
    }
  },
};
