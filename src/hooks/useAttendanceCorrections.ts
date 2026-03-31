import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import i18n from "@/i18n/config";
import {
  attendanceCorrectionService,
  AttendanceCorrectionRequest,
  CreateCorrectionRequestData,
  ApproveRejectData,
} from "@/services/attendanceCorrections";

/**
 * Get current employee's correction requests
 */
export const useMyCorrectionRequests = () => {
  return useQuery<AttendanceCorrectionRequest[], Error>({
    queryKey: ["attendance-corrections", "my-requests"],
    queryFn: () => attendanceCorrectionService.getMyRequests(),
    refetchInterval: 30000, // Refetch every 30 seconds
  });
};

/**
 * Get pending correction requests (for managers/admins)
 */
export const usePendingCorrectionRequests = () => {
  return useQuery<AttendanceCorrectionRequest[], Error>({
    queryKey: ["attendance-corrections", "pending"],
    queryFn: () => attendanceCorrectionService.getPendingRequests(),
    refetchInterval: 30000, // Refetch every 30 seconds
  });
};

/**
 * Get a specific correction request by ID
 */
export const useCorrectionRequest = (id: string | null) => {
  return useQuery<AttendanceCorrectionRequest, Error>({
    queryKey: ["attendance-corrections", id],
    queryFn: () => attendanceCorrectionService.getRequestById(id!),
    enabled: !!id,
  });
};

/**
 * Create a new correction request
 */
export const useCreateCorrectionRequest = () => {
  const queryClient = useQueryClient();

  return useMutation<AttendanceCorrectionRequest, Error, CreateCorrectionRequestData>({
    mutationFn: (data) => attendanceCorrectionService.createRequest(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance-corrections"] });
      queryClient.invalidateQueries({ queryKey: ["attendance"] }); // Refresh attendance data
      toast.success(i18n.t("attendanceCorrections.submittedSuccess"));
    },
    onError: (error: any) => {
      toast.error(error.message || i18n.t("attendanceCorrections.submitFailed"));
    },
  });
};

/**
 * Approve a correction request (Manager/Admin only)
 */
export const useApproveCorrectionRequest = () => {
  const queryClient = useQueryClient();

  return useMutation<
    { request: AttendanceCorrectionRequest; attendance: any },
    Error,
    { id: string; data?: ApproveRejectData }
  >({
    mutationFn: ({ id, data }) => attendanceCorrectionService.approveRequest(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance-corrections"] });
      queryClient.invalidateQueries({ queryKey: ["attendance"] }); // Refresh attendance data
      toast.success(i18n.t("attendanceCorrections.approvedSuccess"));
    },
    onError: (error: any) => {
      toast.error(error.message || i18n.t("attendanceCorrections.approveFailed"));
    },
  });
};

/**
 * Reject a correction request (Manager/Admin only)
 */
export const useRejectCorrectionRequest = () => {
  const queryClient = useQueryClient();

  return useMutation<AttendanceCorrectionRequest, Error, { id: string; data: ApproveRejectData }>({
    mutationFn: ({ id, data }) => attendanceCorrectionService.rejectRequest(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance-corrections"] });
      toast.success(i18n.t("attendanceCorrections.rejectedSuccess"));
    },
    onError: (error: any) => {
      toast.error(error.message || i18n.t("attendanceCorrections.rejectFailed"));
    },
  });
};

/**
 * Cancel a pending correction request (Employee only)
 */
export const useCancelCorrectionRequest = () => {
  const queryClient = useQueryClient();

  return useMutation<AttendanceCorrectionRequest, Error, string>({
    mutationFn: (id) => attendanceCorrectionService.cancelRequest(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance-corrections"] });
      toast.success(i18n.t("attendanceCorrections.cancelledSuccess"));
    },
    onError: (error: any) => {
      toast.error(error.message || i18n.t("attendanceCorrections.cancelFailed"));
    },
  });
};
