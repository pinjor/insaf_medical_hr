import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { biometricIntegrationService } from "@/services/biometricIntegration";
import i18n from "@/i18n/config";

export const useBiometricMachines = () =>
  useQuery({
    queryKey: ["biometric-machines"],
    queryFn: biometricIntegrationService.getMachines,
  });

export const useCreateBiometricMachine = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: biometricIntegrationService.createMachine,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["biometric-machines"] });
      toast.success(i18n.t("biometric.machineCreated"));
    },
    onError: (error: any) => toast.error(error.message || i18n.t("biometric.machineCreateFailed")),
  });
};

export const useSyncAllBiometric = () =>
  useMutation({
    mutationFn: () => biometricIntegrationService.syncAll(),
    onSuccess: (result: any) => {
      const total = result?.totalMachines ?? 0;
      const ok = Array.isArray(result?.results) ? result.results.filter((r: any) => r.status === "success").length : 0;
      toast.success(
        i18n.t("biometric.syncAllCompleted", {
          total,
          ok,
        })
      );
    },
    onError: (error: any) => toast.error(error.message || i18n.t("biometric.syncAllFailed", "Sync failed")),
  });

export const useUpdateBiometricMachine = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: any }) =>
      biometricIntegrationService.updateMachine(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["biometric-machines"] });
      toast.success(i18n.t("biometric.machineUpdated"));
    },
    onError: (error: any) => toast.error(error.message || i18n.t("biometric.machineUpdateFailed")),
  });
};

export const useTestBiometricMachine = () =>
  useMutation({
    mutationFn: (machineId: string) => biometricIntegrationService.testMachine(machineId),
    onSuccess: () => toast.success(i18n.t("biometric.machineTestPassed")),
    onError: (error: any) => toast.error(error.message || i18n.t("biometric.machineTestFailed")),
  });

export const useSyncBiometricMachine = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (machineId: string) => biometricIntegrationService.syncMachine(machineId),
    onSuccess: (result, machineId) => {
      queryClient.invalidateQueries({ queryKey: ["biometric-machines"] });
      queryClient.invalidateQueries({ queryKey: ["biometric-sync-runs", machineId] });
      toast.success(
        i18n.t("biometric.syncCompleted", {
          fetched: result.recordsFetched,
          inserted: result.recordsInserted,
        })
      );
    },
    onError: (error: any) => toast.error(error.message || i18n.t("biometric.machineSyncFailed")),
  });
};

export const useBiometricSyncRuns = (machineId?: string) =>
  useQuery({
    queryKey: ["biometric-sync-runs", machineId],
    queryFn: () => biometricIntegrationService.getSyncRuns(machineId as string),
    enabled: !!machineId,
  });

export const useProcessBiometricRaw = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (machineId: string) => biometricIntegrationService.processRaw(machineId),
    onSuccess: (_res, machineId) => {
      queryClient.invalidateQueries({ queryKey: ["biometric-sync-runs", machineId] });
      toast.success(i18n.t("biometric.processCompleted", "Processed raw logs into attendance"));
    },
    onError: (error: any) => toast.error(error.message || i18n.t("biometric.processFailed", "Processing failed")),
  });
};
export const useBiometricMappings = () =>
  useQuery({
    queryKey: ["biometric-mappings"],
    queryFn: async () => {
      try {
        return await biometricIntegrationService.getMappings();
      } catch (error: any) {
        // Backend may return 500 when mapping table/view is unavailable; keep UI usable.
        const status = error?.status || error?.response?.status;
        if (status >= 500) return [];
        throw error;
      }
    },
    retry: false,
    refetchOnWindowFocus: false,
  });

export const useCreateBiometricMapping = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: biometricIntegrationService.createMapping,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["biometric-mappings"] });
      toast.success(i18n.t("biometric.mappingCreated"));
    },
    onError: (error: any) => toast.error(error.message || i18n.t("biometric.mappingCreateFailed")),
  });
};

export const useDeleteBiometricMapping = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: biometricIntegrationService.deleteMapping,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["biometric-mappings"] });
      toast.success(i18n.t("biometric.mappingDeleted"));
    },
    onError: (error: any) => toast.error(error.message || i18n.t("biometric.mappingDeleteFailed")),
  });
};
