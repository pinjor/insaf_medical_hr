import { useState, useMemo } from "react";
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
import { useCreateEmployee, useEmployees } from "@/hooks/useEmployees";
import { Loader2 } from "lucide-react";
import { ImageUpload } from "@/components/employee/ImageUpload";
import { appTodayDateString } from "@/lib/app-timezone";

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

interface AddEmployeeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEmployeeAdded?: (employeeId: string) => void;
}

export const AddEmployeeDialog = ({ open, onOpenChange, onEmployeeAdded }: AddEmployeeDialogProps) => {
  const { t } = useTranslation();
  const employeeSchema = useMemo(() => buildEmployeeSchema(t), [t]);
  const createEmployee = useCreateEmployee();
  const { data: employees = [], isLoading: employeesLoading } = useEmployees();
  const [avatar, setAvatar] = useState<string | null>(null);
  
  // Filter active employees for manager selection
  const activeEmployees = employees.filter(emp => emp.status === "active");
  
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
      status: "active",
      join_date: appTodayDateString(),
    },
  });

  const onSubmit = async (data: EmployeeFormData) => {
    try {
      // Generate employee ID
      const employeeId = String(Date.now()).slice(-9); // numeric-only
      
      const savedEmployee = await createEmployee.mutateAsync({
        full_name: data.full_name,
        email: data.email,
        phone: data.phone,
        department: data.department,
        designation: data.designation,
        location: data.location,
        address: data.address,
        emergency_contact: data.emergency_contact,
        join_date: data.join_date || appTodayDateString(),
        status: data.status,
        employee_id: employeeId,
        manager_id: data.manager_id || undefined,
        avatar: avatar || undefined,
      });
      
      // Verify employee was saved (has an ID)
      if (savedEmployee?.id) {
        console.log("Employee saved successfully with ID:", savedEmployee.id);
        // Notify parent component about the new employee
        onEmployeeAdded?.(savedEmployee.id);
      } else {
        console.error("Employee save response missing ID:", savedEmployee);
      }
      
      reset();
      setAvatar(null); // Reset avatar state
      onOpenChange(false);
    } catch (error: any) {
      toast.error(error.message || t("employeeForm.failedAdd"));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("employeeForm.titleAdd")}</DialogTitle>
          <DialogDescription>
            {t("employeeForm.descAdd")}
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
              disabled={createEmployee.isPending}
              name={watch("full_name") || ""}
            />
            <p className="text-xs text-muted-foreground text-center">
              {t("employeeForm.imageHint")}
            </p>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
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

          <div className="grid grid-cols-2 gap-4">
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
              <Input
                id="department"
                {...register("department")}
                placeholder={t("employeeForm.placeholderDept")}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="designation">{t("employeeForm.designation")}</Label>
              <Input
                id="designation"
                {...register("designation")}
                placeholder={t("employeeForm.placeholderJob")}
              />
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

          <div className="grid grid-cols-2 gap-4">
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
              <Input
                id="join_date"
                type="date"
                {...register("join_date")}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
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
              <p className="text-xs text-muted-foreground">
                {t("employeeForm.managerHint")}
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={createEmployee.isPending}
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={createEmployee.isPending}>
              {createEmployee.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {t("employeeForm.adding")}
                </>
              ) : (
                t("employeesPage.addEmployee")
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
