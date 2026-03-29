import { useQuery } from "@tanstack/react-query";
import { activityService, Activity } from "@/services/activity";

export const useActivity = (limit?: number) => {
  return useQuery({
    queryKey: ["activity", limit],
    queryFn: () => activityService.getRecent(limit),
    refetchInterval: 30000, // Refetch every 30 seconds
    retry: (failureCount, error: any) => {
      if (error?.status === 401) {
        return false;
      }
      return failureCount < 3;
    },
  });
};
