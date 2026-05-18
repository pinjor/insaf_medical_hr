import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { leaveService, LeaveRequest } from "@/services/leave";
import { toast } from "sonner";
import i18n from "@/i18n/config";

export const useLeaveTypes = () => {
  return useQuery({
    queryKey: ["leave-types"],
    queryFn: () => leaveService.getLeaveTypes(),
  });
};

export const useLeaveBalance = (year?: number, options?: { enabled?: boolean }) => {
  const y = year ?? new Date().getFullYear();
  return useQuery({
    queryKey: ["leave-balance", "me", y],
    queryFn: () => leaveService.getMyBalance(y),
    enabled: options?.enabled !== false,
  });
};

export const useLeaveRequests = (employeeId?: string, status?: string) => {
  return useQuery({
    queryKey: ["leave-requests", employeeId, status],
    queryFn: () => leaveService.getRequests(employeeId, status),
  });
};

export const useCreateLeaveRequest = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: Partial<LeaveRequest>) => leaveService.createRequest(request),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave-requests"] });
      queryClient.invalidateQueries({ queryKey: ["leave-balance"] });
      toast.success(i18n.t("leavePage.requestSubmittedSuccess"));
    },
    onError: (error: any) => {
      console.error("Leave request creation error:", error);
      const errorMessage = error.message || error.error || i18n.t("leavePage.requestSubmitFailed");
      toast.error(errorMessage);
    },
  });
};

export const useUpdateLeaveRequestStatus = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      status,
      approverId,
      rejectionReason,
    }: {
      id: string;
      status: "approved" | "rejected";
      approverId: string;
      rejectionReason?: string;
    }) => leaveService.updateRequestStatus(id, status, approverId, rejectionReason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave-requests"] });
      queryClient.invalidateQueries({ queryKey: ["leave-balance"] });
      toast.success(i18n.t("leavePage.requestUpdatedSuccess"));
    },
    onError: (error: any) => {
      console.error("Leave request update error:", error);
      console.error("Error details:", {
        message: error?.message,
        status: error?.status,
        isNetworkError: error?.isNetworkError,
        stack: error?.stack
      });
      
      let errorMessage = i18n.t("leavePage.requestUpdateFailed");
      if (error?.isNetworkError) {
        errorMessage = i18n.t("leavePage.requestUpdateNetworkError");
      } else if (error?.message) {
        errorMessage = error.message;
      } else if (error?.error) {
        errorMessage = error.error;
      }
      
      toast.error(errorMessage);
    },
  });
};
