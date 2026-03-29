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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { format } from "date-fns";
import { CalendarIcon, Plus, Loader2, Users, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useEmployees } from "@/hooks/useEmployees";
import { useShiftTemplates, useBulkCreateShifts } from "@/hooks/useShifts";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";

const assignShiftsSchema = z.object({
  employee_ids: z.array(z.string()).min(1, "At least one employee must be selected"),
  shift_template_id: z.string().min(1, "Shift template is required"),
  start_date: z.date({
    required_error: "Start date is required",
  }),
  end_date: z.date({
    required_error: "End date is required",
  }),
}).refine((data) => data.end_date >= data.start_date, {
  message: "End date must be after start date",
  path: ["end_date"],
});

type AssignShiftsFormData = z.infer<typeof assignShiftsSchema>;

interface AssignShiftsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const AssignShiftsDialog = ({ open, onOpenChange }: AssignShiftsDialogProps) => {
  const { user } = useAuth();
  const { data: employees = [], isLoading: employeesLoading } = useEmployees();
  const { data: shiftTemplates = [], isLoading: templatesLoading } = useShiftTemplates();
  const bulkCreateShifts = useBulkCreateShifts();
  
  const [selectedEmployees, setSelectedEmployees] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  
  const {
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    watch,
  } = useForm<AssignShiftsFormData>({
    resolver: zodResolver(assignShiftsSchema),
    defaultValues: {
      employee_ids: [],
      shift_template_id: "",
      start_date: new Date(),
      end_date: new Date(),
    },
  });

  const startDate = watch("start_date");
  const endDate = watch("end_date");
  const selectedTemplate = watch("shift_template_id");

  const toggleEmployee = (employeeId: string) => {
    setSelectedEmployees((prev) => {
      const newSelection = prev.includes(employeeId)
        ? prev.filter((id) => id !== employeeId)
        : [...prev, employeeId];
      setValue("employee_ids", newSelection, { shouldValidate: true });
      return newSelection;
    });
  };

  const selectAllEmployees = () => {
    const allIds = employees.map((emp) => emp.id);
    setSelectedEmployees(allIds);
    setValue("employee_ids", allIds, { shouldValidate: true });
  };

  const deselectAllEmployees = () => {
    setSelectedEmployees([]);
    setValue("employee_ids", [], { shouldValidate: true });
  };

  // Filter employees based on search query
  const filteredEmployees = employees.filter((employee) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return (
      employee.full_name.toLowerCase().includes(query) ||
      employee.email.toLowerCase().includes(query) ||
      employee.department?.toLowerCase().includes(query) ||
      employee.designation?.toLowerCase().includes(query) ||
      employee.employee_id?.toLowerCase().includes(query)
    );
  });

  const onSubmit = async (data: AssignShiftsFormData) => {
    try {
      await bulkCreateShifts.mutateAsync({
        employee_ids: data.employee_ids,
        shift_template_id: data.shift_template_id,
        start_date: data.start_date.toISOString().split('T')[0],
        end_date: data.end_date.toISOString().split('T')[0],
      });

      reset();
      setSelectedEmployees([]);
      setSearchQuery("");
      onOpenChange(false);
    } catch (error) {
      // Error handled by mutation
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="w-5 h-5" />
            Assign Shifts
          </DialogTitle>
          <DialogDescription>
            Assign shift schedules to employees for a date range
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Shift Template Selection */}
          <div className="space-y-2">
            <Label htmlFor="shift_template">Shift Template *</Label>
            <Select
              value={selectedTemplate}
              onValueChange={(value) => setValue("shift_template_id", value)}
              disabled={bulkCreateShifts.isPending || templatesLoading}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a shift template" />
              </SelectTrigger>
              <SelectContent>
                {shiftTemplates.map((template) => (
                  <SelectItem key={template.id} value={template.id}>
                    {template.name} ({template.start_time.slice(0, 5)} - {template.end_time.slice(0, 5)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.shift_template_id && (
              <p className="text-sm text-destructive">{errors.shift_template_id.message}</p>
            )}
          </div>

          {/* Date Range */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Start Date *</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !startDate && "text-muted-foreground"
                    )}
                    disabled={bulkCreateShifts.isPending}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {startDate ? format(startDate, "PPP") : <span>Pick a date</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={startDate}
                    onSelect={(date) => date && setValue("start_date", date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
              {errors.start_date && (
                <p className="text-sm text-destructive">{errors.start_date.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label>End Date *</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !endDate && "text-muted-foreground"
                    )}
                    disabled={bulkCreateShifts.isPending}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {endDate ? format(endDate, "PPP") : <span>Pick a date</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={endDate}
                    onSelect={(date) => date && setValue("end_date", date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
              {errors.end_date && (
                <p className="text-sm text-destructive">{errors.end_date.message}</p>
              )}
            </div>
          </div>

          {/* Employee Selection */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Select Employees *</Label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={selectAllEmployees}
                  disabled={bulkCreateShifts.isPending || employeesLoading}
                >
                  Select All
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={deselectAllEmployees}
                  disabled={bulkCreateShifts.isPending}
                >
                  Deselect All
                </Button>
              </div>
            </div>
            
            {/* Search Input */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Search employees by name, email, department..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
                disabled={bulkCreateShifts.isPending || employeesLoading}
              />
            </div>

            <div className="border rounded-lg p-4 max-h-[300px] overflow-y-auto">
              {employeesLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                </div>
              ) : filteredEmployees.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  {searchQuery ? "No employees found matching your search" : "No employees found"}
                </p>
              ) : (
                <div className="space-y-2">
                  {filteredEmployees.map((employee) => (
                    <div
                      key={employee.id}
                      className="flex items-center space-x-2 p-2 rounded-lg hover:bg-muted/50 transition-colors"
                    >
                      <Checkbox
                        id={`employee-${employee.id}`}
                        checked={selectedEmployees.includes(employee.id)}
                        onCheckedChange={() => toggleEmployee(employee.id)}
                        disabled={bulkCreateShifts.isPending}
                      />
                      <Label
                        htmlFor={`employee-${employee.id}`}
                        className="flex-1 cursor-pointer font-normal"
                      >
                        <div className="flex flex-col">
                          <span className="font-medium">{employee.full_name}</span>
                          <span className="text-xs text-muted-foreground">
                            {employee.department && `${employee.department}`}
                            {employee.department && employee.designation && " • "}
                            {employee.designation && `${employee.designation}`}
                          </span>
                        </div>
                      </Label>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {errors.employee_ids && (
              <p className="text-sm text-destructive">{errors.employee_ids.message}</p>
            )}
            {selectedEmployees.length > 0 && (
              <p className="text-sm text-muted-foreground">
                {selectedEmployees.length} employee{selectedEmployees.length !== 1 ? "s" : ""} selected
              </p>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                reset();
                setSelectedEmployees([]);
                setSearchQuery("");
                onOpenChange(false);
              }}
              disabled={bulkCreateShifts.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={bulkCreateShifts.isPending}>
              {bulkCreateShifts.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Assigning...
                </>
              ) : (
                <>
                  <Users className="w-4 h-4 mr-2" />
                  Assign Shifts
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
