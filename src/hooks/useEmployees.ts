import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { employeeService, Employee } from "@/services/employees";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import i18n from "@/i18n/config";

export const useEmployees = () => {
  const { user } = useAuth();
  const userRole = (user?.role || "employee") as string;
  // Only allow admin and manager to fetch all employees
  const canAccess = userRole === "admin" || userRole === "manager";

  return useQuery({
    queryKey: ["employees"],
    queryFn: () => employeeService.getAll(),
    enabled: canAccess, // Only run query if user has permission
    retry: (failureCount, error: any) => {
      // Don't retry on 401 or 403 errors (unauthorized/forbidden)
      if (error?.status === 401 || error?.status === 403) {
        return false;
      }
      return failureCount < 3;
    },
    staleTime: 0, // Always consider data stale, so it refetches on mount
    refetchOnMount: true, // Always refetch when component mounts
    refetchOnWindowFocus: true, // Refetch when window regains focus
    // Don't throw errors for 403 - just return empty array
    throwOnError: false,
  });
};

export const useEmployee = (id: string) => {
  return useQuery({
    queryKey: ["employee", id],
    queryFn: () => employeeService.getById(id),
    enabled: !!id,
  });
};

export const useCreateEmployee = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (employee: Partial<Employee>) => employeeService.create(employee),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      toast.success(i18n.t("employeesPage.createdSuccess"));
    },
    onError: (error: any) => {
      toast.error(error.message || i18n.t("employeesPage.createFailed"));
    },
  });
};

export const useUpdateEmployee = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<Employee> }) =>
      employeeService.update(id, updates),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      queryClient.invalidateQueries({ queryKey: ["employee", variables.id] });
      toast.success(i18n.t("employeesPage.updatedSuccess"));
    },
    onError: (error: any) => {
      toast.error(error.message || i18n.t("employeesPage.updateFailed"));
    },
  });
};

export const useDeleteEmployee = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => employeeService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      toast.success(i18n.t("employeesPage.deletedSuccess"));
    },
    onError: (error: any) => {
      toast.error(error.message || i18n.t("employeesPage.deleteFailed"));
    },
  });
};
