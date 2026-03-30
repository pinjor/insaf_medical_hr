import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { notificationService, Notification } from "@/services/notifications";
import { toast } from "sonner";

export const useNotifications = (read?: boolean, limit?: number, types?: string[]) => {
  return useQuery({
    queryKey: ["notifications", read, limit, types],
    queryFn: () => notificationService.getAll(read, limit, types),
    refetchInterval: 10000, // Poll every 10 seconds for near real-time updates
    refetchOnWindowFocus: true,
  });
};

export const useUnreadNotificationCount = (types?: string[]) => {
  return useQuery({
    queryKey: ["notifications", "unread-count", types],
    queryFn: () => notificationService.getUnreadCount(types),
    refetchInterval: 10000, // Poll every 10 seconds for near real-time updates
    refetchOnWindowFocus: true,
  });
};

export const useMarkNotificationAsRead = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => notificationService.markAsRead(id),
    onMutate: async (id: string) => {
      // Optimistic update for immediate UI feedback
      await queryClient.cancelQueries({ queryKey: ["notifications"] });
      const snapshots = queryClient.getQueriesData({ queryKey: ["notifications"] });
      snapshots.forEach(([key, data]) => {
        if (!Array.isArray(data)) return;
        queryClient.setQueryData(
          key,
          data.map((n: any) => (n?.id === id ? { ...n, read: true } : n))
        );
      });
      return { snapshots };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (_error, _id, ctx: any) => {
      if (ctx?.snapshots) {
        for (const [key, data] of ctx.snapshots) {
          queryClient.setQueryData(key, data);
        }
      }
    },
  });
};

export const useMarkAllNotificationsAsRead = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => notificationService.markAllAsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      toast.success("All notifications marked as read");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to mark notifications as read");
    },
  });
};

export const useDeleteNotification = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => notificationService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to delete notification");
    },
  });
};

export const useDeleteOldNotifications = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (days?: number) => notificationService.deleteOld(days),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      toast.success(result?.message || "Old notifications removed");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to remove old notifications");
    },
  });
};
