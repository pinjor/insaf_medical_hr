import { useState } from "react";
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
import { useCreateEmployee, useEmployees } from "@/hooks/useEmployees";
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

interface AddEmployeeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEmployeeAdded?: (employeeId: string) => void;
}

export const AddEmployeeDialog = ({ open, onOpenChange, onEmployeeAdded }: AddEmployeeDialogProps) => {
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
    resolver: zodResolver(employeeSchema),
    defaultValues: {
      status: "active",
      join_date: new Date().toISOString().split("T")[0],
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
        join_date: data.join_date || new Date().toISOString().split("T")[0],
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
      toast.error(error.message || "Failed to add employee");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add New Employee</DialogTitle>
          <DialogDescription>
            Fill in the employee details to add them to the system.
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
              disabled={createEmployee.isPending}
              name={watch("full_name") || ""}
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
              disabled={createEmployee.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={createEmployee.isPending}>
              {createEmployee.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Adding...
                </>
              ) : (
                "Add Employee"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
