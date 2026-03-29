import { useQuery } from "@tanstack/react-query";
import { dashboardService, DashboardStats } from "@/services/dashboard";

export const useDashboardStats = () => {
  return useQuery({
    queryKey: ["dashboard", "stats"],
    queryFn: () => dashboardService.getStats(),
    refetchInterval: 60000, // Refetch every minute for real-time updates
    retry: (failureCount, error: any) => {
      if (error?.status === 401) {
        return false;
      }
      return failureCount < 3;
    },
  });
};
