import { useEffect, useState, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { useUpdateEmployee, useEmployees } from "@/hooks/useEmployees";
import { Employee } from "@/services/employees";
import { Loader2 } from "lucide-react";
import { ImageUpload } from "@/components/employee/ImageUpload";
import { useRole } from "@/hooks/useRole";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";

function buildEmployeeSchema(t: TFunction) {
  return z.object({
    full_name: z.string().min(1, t("employeeForm.nameRequired")),
    email: z.string().email(t("employeeForm.invalidEmail")),
    phone: z.string().optional(),
    department: z.string().optional(),
    designation: z.string().optional(),
    location: z.string().optional(),
    address: z.string().optional(),
    emergency_contact: z.string().optional(),
    join_date: z.string().optional(),
    status: z.enum(["active", "inactive", "on-leave"]).default("active"),
    manager_id: z.string().optional(),
  });
}

type EmployeeFormData = z.infer<ReturnType<typeof buildEmployeeSchema>>;

interface EditEmployeeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee: Employee;
}

export const EditEmployeeDialog = ({ open, onOpenChange, employee }: EditEmployeeDialogProps) => {
  const { t } = useTranslation();
  const employeeSchema = useMemo(() => buildEmployeeSchema(t), [t]);
  const updateEmployee = useUpdateEmployee();
  const { data: employees = [], isLoading: employeesLoading } = useEmployees();
  const [avatar, setAvatar] = useState<string | null>(employee.avatar || null);
  const { isAdmin } = useRole();
  const { data: currentEmployee } = useCurrentEmployee();
  const isSelf = currentEmployee?.id === employee.id;
  const lockAdminOnly = !isAdmin && isSelf;
  const managerName =
    employees.find((e) => e.id === (employee.manager_id || ""))?.full_name ||
    (employee.manager_id ? t("employeeForm.unknownManager") : t("employeeForm.noManagerDash"));
  
  // Filter active employees for manager selection (exclude current employee)
  const activeEmployees = employees.filter(emp => emp.status === "active" && emp.id !== employee.id);
  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    watch,
  } = useForm<EmployeeFormData>({
    resolver: zodResolver(employeeSchema as any),
    defaultValues: {
      full_name: employee.full_name,
      email: employee.email,
      phone: employee.phone || "",
      department: employee.department || "",
      designation: employee.designation || "",
      location: employee.location || "",
      address: employee.address || "",
      emergency_contact: employee.emergency_contact || "",
      join_date: employee.join_date,
      status: employee.status,
      manager_id: employee.manager_id || "",
    },
  });

  useEffect(() => {
    if (employee) {
      reset({
        full_name: employee.full_name,
        email: employee.email,
        phone: employee.phone || "",
        department: employee.department || "",
        designation: employee.designation || "",
        location: employee.location || "",
        address: employee.address || "",
        emergency_contact: employee.emergency_contact || "",
        join_date: employee.join_date,
        status: employee.status,
        manager_id: employee.manager_id || "",
      });
      setAvatar(employee.avatar || null);
    }
  }, [employee, reset]);

  const onSubmit = async (data: EmployeeFormData) => {
    try {
      // Protect admin-only fields on self-edit (frontend safeguard; backend should also enforce)
      const safeUpdates = { ...data } as any;
      if (lockAdminOnly) {
        delete safeUpdates.department;
        delete safeUpdates.designation;
        delete safeUpdates.join_date;
        delete safeUpdates.manager_id;
        delete safeUpdates.status;
      }
      const normalizeOptional = (v?: string) => {
        const next = (v ?? "").trim();
        return next.length ? next : undefined;
      };
      const normalizedJoinDate = normalizeOptional(safeUpdates.join_date);
      const candidateUpdates: Partial<Employee> = {
        full_name: safeUpdates.full_name?.trim(),
        email: safeUpdates.email?.trim(),
        phone: normalizeOptional(safeUpdates.phone),
        department: normalizeOptional(safeUpdates.department),
        designation: normalizeOptional(safeUpdates.designation),
        location: normalizeOptional(safeUpdates.location),
        address: normalizeOptional(safeUpdates.address),
        emergency_contact: normalizeOptional(safeUpdates.emergency_contact),
        join_date: normalizedJoinDate,
        status: safeUpdates.status,
        avatar: avatar ?? undefined,
        manager_id: normalizeOptional(safeUpdates.manager_id),
      };
      // Send only changed keys to avoid backend 400 on restricted/unchanged fields.
      const updates = Object.fromEntries(
        Object.entries(candidateUpdates).filter(([key, value]) => {
          if (value === undefined) return false;
          return String((employee as any)[key] ?? "") !== String(value ?? "");
        })
      ) as Partial<Employee>;
      if (Object.keys(updates).length === 0) {
        toast.message(t("employeeForm.noChanges", { defaultValue: "No changes to update" }));
        return;
      }
      await updateEmployee.mutateAsync({ id: employee.id, updates });
      
      onOpenChange(false);
    } catch (error: any) {
      const details = Array.isArray(error?.details) ? error.details.join(" ") : "";
      toast.error(details || error.message || t("employeeForm.failedUpdate"));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] sm:max-w-2xl max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="break-words pr-8">{t("employeeForm.titleEdit")}</DialogTitle>
          <DialogDescription className="break-words">
            {t("employeeForm.descEdit")}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Profile Picture Upload */}
          <div className="flex flex-col items-center gap-4 pb-4 border-b">
            <Label>{t("employeeForm.profilePicture")}</Label>
            <ImageUpload
              currentImage={avatar}
              onImageChange={setAvatar}
              size="md"
              disabled={updateEmployee.isPending}
              name={employee.full_name}
            />
            <p className="text-xs text-muted-foreground text-center">
              {t("employeeForm.imageHint")}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="full_name">{t("employeeForm.fullNameReq")}</Label>
              <Input
                id="full_name"
                {...register("full_name")}
                placeholder={t("employeeForm.placeholderFullName")}
              />
              {errors.full_name && (
                <p className="text-sm text-destructive">{errors.full_name.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">{t("employeeForm.emailReq")}</Label>
              <Input
                id="email"
                type="email"
                {...register("email")}
                placeholder={t("employeeForm.placeholderEmailWork")}
              />
              {errors.email && (
                <p className="text-sm text-destructive">{errors.email.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="phone">{t("employeeForm.phone")}</Label>
              <Input
                id="phone"
                {...register("phone")}
                placeholder={t("employeeForm.placeholderPhone")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="department">{t("employeeForm.department")}</Label>
              {lockAdminOnly ? (
                <div className="h-10 px-3 py-2 rounded-md border border-border bg-muted/40 text-sm text-foreground flex items-center">
                  {employee.department || "-"}
                </div>
              ) : (
                <Input
                  id="department"
                  {...register("department")}
                  placeholder={t("employeeForm.placeholderDept")}
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="designation">{t("employeeForm.designation")}</Label>
              {lockAdminOnly ? (
                <div className="h-10 px-3 py-2 rounded-md border border-border bg-muted/40 text-sm text-foreground flex items-center">
                  {employee.designation || "-"}
                </div>
              ) : (
                <Input
                  id="designation"
                  {...register("designation")}
                  placeholder={t("employeeForm.placeholderJob")}
                />
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="location">{t("employeeForm.location")}</Label>
              <Input
                id="location"
                {...register("location")}
                placeholder={t("employeeForm.placeholderCity")}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="address">{t("employeeForm.address")}</Label>
            <Input
              id="address"
              {...register("address")}
              placeholder={t("employeeForm.placeholderAddress")}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="emergency_contact">{t("employeeForm.emergencyContact")}</Label>
              <Input
                id="emergency_contact"
                {...register("emergency_contact")}
                placeholder={t("employeeForm.placeholderEmergency")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="join_date">{t("employeeForm.joinDate")}</Label>
              {lockAdminOnly ? (
                <div className="h-10 px-3 py-2 rounded-md border border-border bg-muted/40 text-sm text-foreground flex items-center">
                  {employee.join_date || "-"}
                </div>
              ) : (
                <Input
                  id="join_date"
                  type="date"
                  {...register("join_date")}
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="status">{t("common.status")}</Label>
              <Select
                value={watch("status")}
                onValueChange={(value) => setValue("status", value as "active" | "inactive" | "on-leave")}
              >
                <SelectTrigger>
                  <SelectValue placeholder={t("common.selectStatus")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">{t("common.active")}</SelectItem>
                  <SelectItem value="inactive">{t("common.inactive")}</SelectItem>
                  <SelectItem value="on-leave">{t("common.onLeave")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="manager_id">{t("employeeForm.reportingManager")}</Label>
              {lockAdminOnly ? (
                <div className="h-10 px-3 py-2 rounded-md border border-border bg-muted/40 text-sm text-foreground flex items-center">
                  {managerName}
                </div>
              ) : (
                <Select
                  value={watch("manager_id") || "none"}
                  onValueChange={(value) => setValue("manager_id", value === "none" ? undefined : value)}
                  disabled={employeesLoading}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={employeesLoading ? t("common.loadingEllipsis") : t("employeeForm.selectManagerOptional")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t("employeeForm.noManager")}</SelectItem>
                    {activeEmployees.map((emp) => (
                      <SelectItem key={emp.id} value={emp.id}>
                        {emp.full_name} {emp.department ? `(${emp.department})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <p className="text-xs text-muted-foreground">
                {t("employeeForm.managerHint")}
              </p>
              {lockAdminOnly && (
                <p className="text-[11px] text-muted-foreground mt-1">
                  {t("employeeForm.adminOnlyHint")}
                </p>
              )}
            </div>
          </div>

          <DialogFooter className="flex-col-reverse sm:flex-row gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={updateEmployee.isPending}
              className="w-full sm:w-auto"
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={updateEmployee.isPending} className="w-full sm:w-auto">
              {updateEmployee.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {t("employeeForm.updating")}
                </>
              ) : (
                t("employeeForm.updateEmployee")
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
