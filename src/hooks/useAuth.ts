import { useMutation } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { toast } from "sonner";
import i18n from "@/i18n/config";

export const useChangePassword = () => {
  return useMutation({
    mutationFn: async (data: { currentPassword: string; newPassword: string }) => {
      return apiClient.post("/auth/change-password", data);
    },
    onSuccess: () => {
      toast.success(i18n.t("settingsPage.passwordChanged"));
    },
    onError: (error: any) => {
      toast.error(error.message || i18n.t("settingsPage.passwordChangeFailed"));
    },
  });
};
