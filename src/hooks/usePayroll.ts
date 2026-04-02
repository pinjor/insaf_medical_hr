import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { payrollService } from "@/services/payroll";
import i18n from "@/i18n/config";

export const usePayrollComponents = (filters?: { search?: string; type?: string; calculationType?: string; status?: string }) =>
  useQuery({
    queryKey: ["payroll", "components", filters],
    queryFn: () => payrollService.getComponents(filters),
  });

export const useCreatePayrollComponent = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: payrollService.createComponent,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payroll", "components"] });
      toast.success(i18n.t("payrollToasts.componentSaved"));
    },
    onError: (error: any) => toast.error(error.message || i18n.t("payrollToasts.componentSaveFailed")),
  });
};

export const useUpdatePayrollComponent = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: any }) =>
      payrollService.updateComponent(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payroll", "components"] });
      toast.success(i18n.t("payrollToasts.componentUpdated"));
    },
    onError: (error: any) => toast.error(error.message || i18n.t("payrollToasts.componentUpdateFailed")),
  });
};

export const useDeletePayrollComponent = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => payrollService.deleteComponent(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payroll", "components"] });
      toast.success(i18n.t("payrollToasts.componentDeleted"));
    },
    onError: (error: any) => toast.error(error.message || i18n.t("payrollToasts.componentDeleteFailed")),
  });
};

export const usePayrollEmployeeSalaries = () =>
  useQuery({
    queryKey: ["payroll", "employee-salaries"],
    queryFn: payrollService.getEmployeeSalaries,
  });

export const useUpsertEmployeeSalary = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: payrollService.upsertEmployeeSalary,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payroll", "employee-salaries"] });
      toast.success(i18n.t("payrollToasts.employeeSalarySaved"));
    },
    onError: (error: any) => toast.error(error.message || i18n.t("payrollToasts.employeeSalarySaveFailed")),
  });
};

export const useUpdateEmployeeSalary = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: any }) =>
      payrollService.updateEmployeeSalary(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payroll", "employee-salaries"] });
      toast.success(i18n.t("payrollToasts.employeeSalaryUpdated"));
    },
    onError: (error: any) => toast.error(error.message || i18n.t("payrollToasts.employeeSalaryUpdateFailed")),
  });
};

export const useDeleteEmployeeSalary = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => payrollService.deleteEmployeeSalary(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payroll", "employee-salaries"] });
      toast.success(i18n.t("payrollToasts.employeeSalaryDeleted"));
    },
    onError: (error: any) => toast.error(error.message || i18n.t("payrollToasts.employeeSalaryDeleteFailed")),
  });
};

export const usePayrollRuns = (filters?: { search?: string; frequency?: string; status?: string; from?: string; to?: string }) =>
  useQuery({
    queryKey: ["payroll", "runs", filters],
    queryFn: () => payrollService.getRuns(filters),
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

export const useCreatePayrollRun = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: payrollService.createRun,
    onSuccess: () => {
      // Invalidate all runs queries regardless of filters
      qc.invalidateQueries({
        predicate: (q) => Array.isArray(q.queryKey) && q.queryKey[0] === "payroll" && q.queryKey[1] === "runs",
      });
      qc.invalidateQueries({ queryKey: ["payroll", "payslips"] });
      toast.success(i18n.t("payrollToasts.runCreated"));
    },
    onError: (error: any) => toast.error(error.message || i18n.t("payrollToasts.runCreateFailed")),
  });
};

export const usePayrollPayslips = (filters?: { employee_id?: string; status?: string; search?: string; from?: string; to?: string }) =>
  useQuery({
    queryKey: ["payroll", "payslips", filters],
    queryFn: () => payrollService.getPayslips(filters),
  });

export const usePayrollRunItems = (runId?: string) =>
  useQuery({
    queryKey: ["payroll", "runs", runId, "items"],
    queryFn: () => payrollService.getRunItems(runId as string),
    enabled: !!runId,
  });

export const useMarkPayslipDownloaded = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: payrollService.markPayslipDownloaded,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payroll", "payslips"] });
      toast.success(i18n.t("payrollToasts.payslipMarkedDownloaded"));
    },
    onError: (error: any) => toast.error(error.message || i18n.t("payrollToasts.payslipUpdateFailed")),
  });
};

export const useSalaryProcess = (employeeId?: string, month?: number, year?: number, payrollType = "provisional") =>
  useQuery({
    queryKey: ["payroll", "salary-process", employeeId, month, year, payrollType],
    queryFn: () => payrollService.getSalaryProcess(employeeId as string, month as number, year as number, payrollType),
    enabled: !!employeeId && !!month && !!year,
  });

export const useSaveSalaryProcess = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: payrollService.saveSalaryProcess,
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["payroll", "salary-process"] });
      qc.invalidateQueries({ queryKey: ["payroll", "payslips"] });
      toast.success(i18n.t("payrollToasts.processSaved"));
      return data;
    },
    onError: (error: any) => toast.error(error.message || i18n.t("payrollToasts.processSaveFailed")),
  });
};

export const useApproveSalaryProcess = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: payrollService.approveSalaryProcess,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payroll", "salary-process"] });
      toast.success(i18n.t("payrollToasts.processApproved"));
    },
    onError: (error: any) => toast.error(error.message || i18n.t("payrollToasts.processApproveFailed")),
  });
};

export const useGeneratePayslipFromProcess = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: payrollService.generatePayslipFromProcess,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payroll", "payslips"] });
      qc.invalidateQueries({ queryKey: ["payroll", "runs"] });
      toast.success(i18n.t("payrollToasts.payslipGenerated"));
    },
    onError: (error: any) => toast.error(error.message || i18n.t("payrollToasts.payslipGenerateFailed")),
  });
};

export const useGeneratePayslipFromRunItem = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: payrollService.generatePayslipFromRunItem,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payroll", "payslips"] });
      qc.invalidateQueries({ queryKey: ["payroll", "runs"] });
      qc.invalidateQueries({
        predicate: (q) =>
          Array.isArray(q.queryKey) &&
          q.queryKey[0] === "payroll" &&
          q.queryKey[1] === "runs" &&
          q.queryKey[q.queryKey.length - 1] === "items",
      });
      toast.success(i18n.t("payrollToasts.payslipGenerated"));
    },
    onError: (error: any) => toast.error(error.message || i18n.t("payrollToasts.payslipGenerateFailed")),
  });
};

export const useImportPayrollRuns = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: payrollService.importRuns,
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["payroll", "runs"] });
      toast.success(i18n.t("payrollToasts.runsImported", { count: data.inserted }));
    },
    onError: (error: any) => toast.error(error.message || i18n.t("payrollToasts.runsImportFailed")),
  });
};

export const useDeletePayrollRun = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: payrollService.deleteRun,
    onSuccess: () => {
      qc.invalidateQueries({
        predicate: (q) => Array.isArray(q.queryKey) && q.queryKey[0] === "payroll" && q.queryKey[1] === "runs",
      });
      qc.invalidateQueries({ queryKey: ["payroll", "payslips"] });
      toast.success(i18n.t("payrollToasts.runDeleted"));
    },
    onError: (error: any) => toast.error(error.message || i18n.t("payrollToasts.runDeleteFailed")),
  });
};

export const useGeneratePayslipsForRun = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: payrollService.generatePayslipsForRun,
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["payroll", "payslips"] });
      toast.success(i18n.t("payrollToasts.payslipsGenerated", { count: data.generated }));
    },
    onError: (error: any) => toast.error(error.message || i18n.t("payrollToasts.payslipsGenerateFailed")),
  });
};
export const useUpdateRunAttendance = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, include }: { id: string; include: boolean }) =>
      payrollService.updateRunAttendance(id, include),
    onSuccess: () => {
      // Refresh runs and this run's items (columns visibility/values respond immediately)
      qc.invalidateQueries({
        predicate: (q) => Array.isArray(q.queryKey) && q.queryKey[0] === "payroll" && q.queryKey[1] === "runs",
      });
      toast.success(i18n.t("payrollToasts.runAttendanceUpdated"));
    },
    onError: (error: any) => toast.error(error.message || i18n.t("payrollToasts.runAttendanceUpdateFailed")),
  });
};

export const useRecalculateRunAttendance = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => payrollService.recalculateRunAttendance(id),
    onSuccess: () => {
      qc.invalidateQueries({
        predicate: (q) =>
          Array.isArray(q.queryKey) &&
          q.queryKey[0] === "payroll" &&
          (q.queryKey[1] === "runs" || q.queryKey[q.queryKey.length - 1] === "items"),
      });
      toast.success(i18n.t("payrollToasts.runAttendanceRecalculated", "Attendance recalculated"));
    },
    onError: (error: any) => toast.error(error.message || i18n.t("payrollToasts.runAttendanceRecalcFailed", "Failed to recalculate attendance")),
  });
};