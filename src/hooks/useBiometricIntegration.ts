import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { biometricIntegrationService } from "@/services/biometricIntegration";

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
      toast.success("Machine created");
    },
    onError: (error: any) => toast.error(error.message || "Failed to create machine"),
  });
};

export const useUpdateBiometricMachine = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: any }) =>
      biometricIntegrationService.updateMachine(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["biometric-machines"] });
      toast.success("Machine updated");
    },
    onError: (error: any) => toast.error(error.message || "Failed to update machine"),
  });
};

export const useTestBiometricMachine = () =>
  useMutation({
    mutationFn: (machineId: string) => biometricIntegrationService.testMachine(machineId),
    onSuccess: () => toast.success("Machine connection test passed"),
    onError: (error: any) => toast.error(error.message || "Machine test failed"),
  });

export const useSyncBiometricMachine = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (machineId: string) => biometricIntegrationService.syncMachine(machineId),
    onSuccess: (result, machineId) => {
      queryClient.invalidateQueries({ queryKey: ["biometric-machines"] });
      queryClient.invalidateQueries({ queryKey: ["biometric-sync-runs", machineId] });
      toast.success(
        `Sync completed. Fetched ${result.recordsFetched}, inserted ${result.recordsInserted}`
      );
    },
    onError: (error: any) => toast.error(error.message || "Machine sync failed"),
  });
};

export const useBiometricSyncRuns = (machineId?: string) =>
  useQuery({
    queryKey: ["biometric-sync-runs", machineId],
    queryFn: () => biometricIntegrationService.getSyncRuns(machineId as string),
    enabled: !!machineId,
  });

export const useBiometricMappings = () =>
  useQuery({
    queryKey: ["biometric-mappings"],
    queryFn: biometricIntegrationService.getMappings,
  });

export const useCreateBiometricMapping = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: biometricIntegrationService.createMapping,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["biometric-mappings"] });
      toast.success("Employee mapping created");
    },
    onError: (error: any) => toast.error(error.message || "Failed to create mapping"),
  });
};

export const useDeleteBiometricMapping = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: biometricIntegrationService.deleteMapping,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["biometric-mappings"] });
      toast.success("Mapping deleted");
    },
    onError: (error: any) => toast.error(error.message || "Failed to delete mapping"),
  });
};
