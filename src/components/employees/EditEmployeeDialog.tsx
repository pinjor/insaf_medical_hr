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
      await updateEmployee.mutateAsync({
        id: employee.id,
        updates: {
          full_name: data.full_name,
          email: data.email,
          phone: data.phone,
          department: data.department,
          designation: data.designation,
          location: data.location,
          address: data.address,
          emergency_contact: data.emergency_contact,
          join_date: data.join_date,
          status: data.status,
          avatar: avatar,
          manager_id: data.manager_id || undefined,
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
              <Input
                id="department"
                {...register("department")}
                placeholder="Department name"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="designation">Designation</Label>
              <Input
                id="designation"
                {...register("designation")}
                placeholder="Job title"
              />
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
              <Input
                id="join_date"
                type="date"
                {...register("join_date")}
              />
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
              <p className="text-xs text-muted-foreground">
                Leave requests and expense claims will be routed to this manager for approval
              </p>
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
