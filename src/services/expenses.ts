import { apiClient } from "@/lib/api-client";

export interface ExpenseCategory {
  id: string;
  name: string;
  budget_limit?: number;
  created_at: string;
}

export interface Expense {
  id: string;
  employee_id: string;
  category_id: string;
  title: string;
  amount: number;
  expense_date: string;
  description?: string;
  receipt_urls?: string[];
  status: "pending" | "approved" | "rejected" | "paid";
  approver_id?: string;
  rejection_reason?: string;
  created_at: string;
  updated_at: string;
  employee_name?: string; // Added from JOIN
  employee_email?: string; // Added from JOIN
}

export const expenseService = {
  // Get all expense categories
  async getCategories(): Promise<ExpenseCategory[]> {
    return apiClient.get<ExpenseCategory[]>("/expenses/categories");
  },

  // Get expenses
  async getExpenses(employeeId?: string, status?: string): Promise<Expense[]> {
    const params = new URLSearchParams();
    if (employeeId) params.append("employeeId", employeeId);
    if (status) params.append("status", status);
    const query = params.toString();
    return apiClient.get<Expense[]>(`/expenses${query ? `?${query}` : ""}`);
  },

  // Create expense
  async create(expense: Partial<Expense>): Promise<Expense> {
    return apiClient.post<Expense>("/expenses", expense);
  },

  // Update expense status
  async updateStatus(
    id: string,
    status: "approved" | "rejected" | "paid",
    approverId: string,
    rejectionReason?: string
  ): Promise<Expense> {
    return apiClient.put<Expense>(`/expenses/${id}/status`, {
      status,
      approver_id: approverId,
      rejection_reason: rejectionReason,
    });
  },
};
