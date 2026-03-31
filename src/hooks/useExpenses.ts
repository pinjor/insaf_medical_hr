import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { expenseService, Expense } from "@/services/expenses";
import { toast } from "sonner";
import i18n from "@/i18n/config";

export const useExpenseCategories = () => {
  return useQuery({
    queryKey: ["expense-categories"],
    queryFn: () => expenseService.getCategories(),
  });
};

export const useExpenses = (employeeId?: string, status?: string, options?: { enabled?: boolean }) => {
  // Always enable the query unless explicitly disabled
  // This allows managers/admins to fetch all expenses (when both employeeId and status are undefined)
  const isEnabled = options?.enabled !== false;
  
  return useQuery({
    queryKey: ["expenses", employeeId, status],
    queryFn: async () => {
      console.log("[useExpenses] Fetching expenses with:", { employeeId, status });
      const result = await expenseService.getExpenses(employeeId, status);
      console.log("[useExpenses] Received expenses:", {
        count: result?.length || 0,
        expenses: result,
        employeeId,
        status
      });
      return result;
    },
    enabled: isEnabled,
    staleTime: 0, // Always consider data stale to ensure fresh data
    refetchOnWindowFocus: true, // Refetch on window focus to catch updates
    refetchOnMount: true, // Refetch on mount to ensure fresh data
    retry: 2, // Only retry 2 times on failure
  });
};

export const useCreateExpense = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (expense: Partial<Expense>) => {
      console.log("[useCreateExpense] Creating expense:", expense);
      return expenseService.create(expense);
    },
    onSuccess: (data, variables) => {
      console.log("[useCreateExpense] Expense created successfully:", data);
      console.log("[useCreateExpense] Variables:", variables);
      
      // Invalidate all expense queries to ensure "My Expenses" refreshes
      queryClient.invalidateQueries({ queryKey: ["expenses"] });
      
      // Also specifically invalidate queries with employeeId (with and without status)
      if (variables.employee_id) {
        // Invalidate query with undefined status (for "My Expenses" tab)
        queryClient.invalidateQueries({ 
          queryKey: ["expenses", variables.employee_id, undefined],
          exact: false 
        });
        // Also invalidate with just employeeId to catch any variations
        queryClient.invalidateQueries({ 
          queryKey: ["expenses", variables.employee_id],
          exact: false 
        });
      }
      
      // Note: We don't show toast here because ExpenseClaimDialog handles it
      // to avoid duplicate toasts
    },
    onError: (error: any) => {
      console.error("[useCreateExpense] Error:", error);
      const errorMessage = error?.response?.data?.error || error?.message || i18n.t("expensesPage.claimError");
      toast.error(errorMessage);
    },
  });
};

export const useUpdateExpenseStatus = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      status,
      approverId,
      rejectionReason,
    }: {
      id: string;
      status: "approved" | "rejected" | "paid";
      approverId: string;
      rejectionReason?: string;
    }) => expenseService.updateStatus(id, status, approverId, rejectionReason),
    onSuccess: (data, variables) => {
      // Invalidate all expense queries
      queryClient.invalidateQueries({ queryKey: ["expenses"] });
      // Also specifically invalidate queries with employeeId to ensure "My Expenses" refreshes
      // Note: We don't know the employeeId here, so invalidating all is safer
      toast.success(i18n.t("expensesPage.statusUpdatedSuccess"));
    },
    onError: (error: any) => {
      toast.error(error.message || i18n.t("expensesPage.statusUpdatedFailed"));
    },
  });
};
