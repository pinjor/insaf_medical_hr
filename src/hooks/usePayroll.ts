import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { payrollService } from "@/services/payroll";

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
      toast.success("Salary component saved");
    },
    onError: (error: any) => toast.error(error.message || "Failed to save component"),
  });
};

export const useUpdatePayrollComponent = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: any }) =>
      payrollService.updateComponent(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payroll", "components"] });
      toast.success("Salary component updated");
    },
    onError: (error: any) => toast.error(error.message || "Failed to update component"),
  });
};

export const useDeletePayrollComponent = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => payrollService.deleteComponent(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payroll", "components"] });
      toast.success("Salary component deleted");
    },
    onError: (error: any) => toast.error(error.message || "Failed to delete component"),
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
      toast.success("Employee salary saved");
    },
    onError: (error: any) => toast.error(error.message || "Failed to save employee salary"),
  });
};

export const useUpdateEmployeeSalary = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: any }) =>
      payrollService.updateEmployeeSalary(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payroll", "employee-salaries"] });
      toast.success("Employee salary updated");
    },
    onError: (error: any) => toast.error(error.message || "Failed to update employee salary"),
  });
};

export const useDeleteEmployeeSalary = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => payrollService.deleteEmployeeSalary(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payroll", "employee-salaries"] });
      toast.success("Employee salary deleted");
    },
    onError: (error: any) => toast.error(error.message || "Failed to delete employee salary"),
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
      toast.success("Payroll run created");
    },
    onError: (error: any) => toast.error(error.message || "Failed to create payroll run"),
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
      toast.success("Payslip marked as downloaded");
    },
    onError: (error: any) => toast.error(error.message || "Failed to update payslip"),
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
      toast.success("Salary process saved");
      return data;
    },
    onError: (error: any) => toast.error(error.message || "Failed to save salary process"),
  });
};

export const useApproveSalaryProcess = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: payrollService.approveSalaryProcess,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payroll", "salary-process"] });
      toast.success("Salary process approved");
    },
    onError: (error: any) => toast.error(error.message || "Failed to approve salary process"),
  });
};

export const useGeneratePayslipFromProcess = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: payrollService.generatePayslipFromProcess,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payroll", "payslips"] });
      qc.invalidateQueries({ queryKey: ["payroll", "runs"] });
      toast.success("Payslip generated");
    },
    onError: (error: any) => toast.error(error.message || "Failed to generate payslip"),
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
      toast.success("Payslip generated");
    },
    onError: (error: any) => toast.error(error.message || "Failed to generate payslip"),
  });
};

export const useImportPayrollRuns = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: payrollService.importRuns,
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["payroll", "runs"] });
      toast.success(`Imported ${data.inserted} payroll run(s)`);
    },
    onError: (error: any) => toast.error(error.message || "Failed to import payroll runs"),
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
      toast.success("Payroll run deleted");
    },
    onError: (error: any) => toast.error(error.message || "Failed to delete payroll run"),
  });
};

export const useGeneratePayslipsForRun = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: payrollService.generatePayslipsForRun,
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["payroll", "payslips"] });
      toast.success(`${data.generated} payslip(s) generated`);
    },
    onError: (error: any) => toast.error(error.message || "Failed to generate payslips"),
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
      toast.success("Attendance visibility updated for this run");
    },
    onError: (error: any) => toast.error(error.message || "Failed to update attendance flag"),
  });
};