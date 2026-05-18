import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import i18n from "@/i18n/config";
import { payrollService, MonthlyBonusBulkPayload } from "@/services/payroll";

export const useMonthlyBonusBatches = (year: number, month: number) =>
  useQuery({
    queryKey: ["payroll", "monthly-batches", year, month],
    queryFn: () => payrollService.getMonthlyBatches(year, month),
  });

export const usePreviewMonthlyBonus = () =>
  useMutation({
    mutationFn: (payload: MonthlyBonusBulkPayload) => payrollService.previewMonthlyBonus(payload),
    onError: (error: any) => toast.error(error.message || i18n.t("monthlyBonus.previewFailed")),
  });

export const useApplyMonthlyBonusBulk = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: MonthlyBonusBulkPayload) => payrollService.applyMonthlyBonusBulk(payload),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["payroll", "monthly-batches"] });
      toast.success(i18n.t("monthlyBonus.applied", { count: data.applied }));
    },
    onError: (error: any) => toast.error(error.message || i18n.t("monthlyBonus.applyFailed")),
  });
};

export const useDeleteMonthlyBonusBatch = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => payrollService.deleteMonthlyBatch(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payroll", "monthly-batches"] });
      toast.success(i18n.t("monthlyBonus.deleted"));
    },
    onError: (error: any) => toast.error(error.message || i18n.t("monthlyBonus.deleteFailed")),
  });
};
