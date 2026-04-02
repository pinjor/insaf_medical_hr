import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { shiftService, ShiftTemplate, Shift } from "@/services/shifts";
import { toast } from "sonner";
import i18n from "@/i18n/config";

export const useShiftTemplates = () => {
  return useQuery({
    queryKey: ["shift-templates"],
    queryFn: () => shiftService.getTemplates(),
    retry: (failureCount, error: any) => {
      // Don't retry on 401 errors
      if (error?.status === 401) {
        return false;
      }
      return failureCount < 3;
    },
  });
};

export const useShifts = (startDate: string, endDate: string) => {
  return useQuery({
    queryKey: ["shifts", startDate, endDate],
    queryFn: () => shiftService.getShifts(startDate, endDate),
    enabled: !!startDate && !!endDate,
    retry: (failureCount, error: any) => {
      // Don't retry on 401 errors
      if (error?.status === 401) {
        return false;
      }
      return failureCount < 3;
    },
  });
};

export const useEmployeeShifts = (employeeId: string, startDate?: string, endDate?: string) => {
  return useQuery({
    queryKey: ["shifts", "employee", employeeId, startDate, endDate],
    queryFn: () => shiftService.getByEmployee(employeeId, startDate, endDate),
    enabled: !!employeeId,
  });
};

export const useCreateShift = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (shift: Partial<Shift>) => shiftService.create(shift),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["shifts"] });
      toast.success(i18n.t("shiftsPage.createdSuccess"));
    },
    onError: (error: any) => {
      toast.error(error.message || i18n.t("shiftsPage.createFailed"));
    },
  });
};

export const useUpdateShift = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<Shift> }) =>
      shiftService.update(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["shifts"] });
      toast.success(i18n.t("common.updatedSuccessfully"));
    },
    onError: (error: any) => {
      toast.error(error.message || i18n.t("common.updateFailed"));
    },
  });
};

export const useDeleteShift = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => shiftService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["shifts"] });
      toast.success(i18n.t("common.deletedSuccessfully"));
    },
    onError: (error: any) => {
      toast.error(error.message || i18n.t("common.deleteFailed"));
    },
  });
};

export const useCreateShiftTemplate = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (template: Partial<ShiftTemplate>) => shiftService.createTemplate(template),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["shift-templates"] });
      toast.success(i18n.t("shiftsPage.templateCreatedSuccess"));
    },
    onError: (error: any) => {
      toast.error(error.message || i18n.t("shiftsPage.templateCreateFailed"));
    },
  });
};

export const useUpdateShiftTemplate = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<ShiftTemplate> }) =>
      shiftService.updateTemplate(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["shift-templates"] });
      toast.success(i18n.t("common.updatedSuccessfully"));
    },
    onError: (error: any) => {
      toast.error(error.message || i18n.t("common.updateFailed"));
    },
  });
};

export const useDeleteShiftTemplate = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => shiftService.deleteTemplate(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["shift-templates"] });
      toast.success(i18n.t("common.deletedSuccessfully"));
    },
    onError: (error: any) => {
      toast.error(error.message || i18n.t("common.deleteFailed"));
    },
  });
};

export const useBulkCreateShifts = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: {
      employee_ids: string[];
      shift_template_id: string;
      start_date: string;
      end_date: string;
    }) => shiftService.bulkCreate(data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["shifts"] });
      toast.success(i18n.t("shiftsPage.assignSuccess", { count: data.shifts.length }));
    },
    onError: (error: any) => {
      toast.error(error.message || i18n.t("shiftsPage.assignFailed"));
    },
  });
};
