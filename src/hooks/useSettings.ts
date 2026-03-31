import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { settingsService, Settings, OrganizationSettings, WorkHoursSettings, LeaveSettings } from "@/services/settings";
import { toast } from "sonner";
import i18n from "@/i18n/config";

export const useSettings = () => {
  return useQuery({
    queryKey: ["settings"],
    queryFn: () => settingsService.getAll(),
    retry: (failureCount, error: any) => {
      if (error?.status === 401) {
        return false;
      }
      return failureCount < 3;
    },
  });
};

export const useSetting = (key: string) => {
  return useQuery({
    queryKey: ["settings", key],
    queryFn: () => settingsService.getByKey(key),
    enabled: !!key,
  });
};

export const useUpdateSetting = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ key, value }: { key: string; value: any }) =>
      settingsService.updateByKey(key, value),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      queryClient.invalidateQueries({ queryKey: ["settings", variables.key] });
      toast.success(i18n.t("settingsPage.settingUpdatedSuccess"));
    },
    onError: (error: any) => {
      toast.error(error.message || i18n.t("settingsPage.settingUpdatedFailed"));
    },
  });
};

export const useUpdateSettings = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (updates: Partial<Settings>) => settingsService.updateMultiple(updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      toast.success(i18n.t("settingsPage.settingsUpdatedSuccess"));
    },
    onError: (error: any) => {
      toast.error(error.message || i18n.t("settingsPage.settingsUpdatedFailed"));
    },
  });
};
