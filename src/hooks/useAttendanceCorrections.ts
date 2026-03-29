import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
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
      toast.success("Correction request submitted successfully!");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to submit correction request");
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
      toast.success("Correction request approved successfully!");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to approve correction request");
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
      toast.success("Correction request rejected");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to reject correction request");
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
      toast.success("Correction request cancelled");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to cancel correction request");
    },
  });
};
