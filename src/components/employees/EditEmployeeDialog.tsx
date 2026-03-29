import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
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

const employeeSchema = z.object({
  full_name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email address"),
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

type EmployeeFormData = z.infer<typeof employeeSchema>;

interface EditEmployeeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee: Employee;
}

export const EditEmployeeDialog = ({ open, onOpenChange, employee }: EditEmployeeDialogProps) => {
  const updateEmployee = useUpdateEmployee();
  const { data: employees = [], isLoading: employeesLoading } = useEmployees();
  const [avatar, setAvatar] = useState<string | null>(employee.avatar || null);
  const { isAdmin } = useRole();
  const { data: currentEmployee } = useCurrentEmployee();
  const isSelf = currentEmployee?.id === employee.id;
  const lockAdminOnly = !isAdmin && isSelf;
  const managerName =
    employees.find((e) => e.id === (employee.manager_id || ""))?.full_name ||
    (employee.manager_id ? "Unknown" : "No Manager");
  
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
    resolver: zodResolver(employeeSchema),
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
      }
      await updateEmployee.mutateAsync({
        id: employee.id,
        updates: {
          full_name: safeUpdates.full_name,
          email: safeUpdates.email,
          phone: safeUpdates.phone,
          department: safeUpdates.department,
          designation: safeUpdates.designation,
          location: safeUpdates.location,
          address: safeUpdates.address,
          emergency_contact: safeUpdates.emergency_contact,
          join_date: safeUpdates.join_date,
          status: safeUpdates.status,
          avatar: avatar,
          manager_id: safeUpdates.manager_id || undefined,
        },
      });
      
      onOpenChange(false);
    } catch (error: any) {
      toast.error(error.message || "Failed to update employee");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Employee</DialogTitle>
          <DialogDescription>
            Update employee information.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Profile Picture Upload */}
          <div className="flex flex-col items-center gap-4 pb-4 border-b">
            <Label>Profile Picture</Label>
            <ImageUpload
              currentImage={avatar}
              onImageChange={setAvatar}
              size="md"
              disabled={updateEmployee.isPending}
              name={employee.full_name}
            />
            <p className="text-xs text-muted-foreground text-center">
              Click on the image to upload a new picture (max 5MB)
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="full_name">Full Name *</Label>
              <Input
                id="full_name"
                {...register("full_name")}
                placeholder="Employee full name"
              />
              {errors.full_name && (
                <p className="text-sm text-destructive">{errors.full_name.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email *</Label>
              <Input
                id="email"
                type="email"
                {...register("email")}
                placeholder="employee@workforce.com"
              />
              {errors.email && (
                <p className="text-sm text-destructive">{errors.email.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                {...register("phone")}
                placeholder="+880-1712-345678"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="department">Department</Label>
              {lockAdminOnly ? (
                <div className="h-10 px-3 py-2 rounded-md border border-border bg-muted/40 text-sm text-foreground flex items-center">
                  {employee.department || "-"}
                </div>
              ) : (
                <Input
                  id="department"
                  {...register("department")}
                  placeholder="Department name"
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="designation">Designation</Label>
              {lockAdminOnly ? (
                <div className="h-10 px-3 py-2 rounded-md border border-border bg-muted/40 text-sm text-foreground flex items-center">
                  {employee.designation || "-"}
                </div>
              ) : (
                <Input
                  id="designation"
                  {...register("designation")}
                  placeholder="Job title"
                />
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="location">Location</Label>
              <Input
                id="location"
                {...register("location")}
                placeholder="City name"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="address">Address</Label>
            <Input
              id="address"
              {...register("address")}
              placeholder="Full address"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="emergency_contact">Emergency Contact</Label>
              <Input
                id="emergency_contact"
                {...register("emergency_contact")}
                placeholder="+880-1712-345679"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="join_date">Join Date</Label>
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

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <Select
                value={watch("status")}
                onValueChange={(value) => setValue("status", value as "active" | "inactive" | "on-leave")}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                  <SelectItem value="on-leave">On Leave</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="manager_id">Reporting Manager</Label>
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
                    <SelectValue placeholder={employeesLoading ? "Loading..." : "Select manager (optional)"} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Manager</SelectItem>
                    {activeEmployees.map((emp) => (
                      <SelectItem key={emp.id} value={emp.id}>
                        {emp.full_name} {emp.department ? `(${emp.department})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <p className="text-xs text-muted-foreground">
                Leave requests and expense claims will be routed to this manager for approval
              </p>
              {lockAdminOnly && (
                <p className="text-[11px] text-muted-foreground mt-1">
                  Only admins can change department, designation, join date, or manager.
                </p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={updateEmployee.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={updateEmployee.isPending}>
              {updateEmployee.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Updating...
                </>
              ) : (
                "Update Employee"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
