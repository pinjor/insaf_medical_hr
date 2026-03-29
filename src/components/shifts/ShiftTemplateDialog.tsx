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
import { Loader2, Clock } from "lucide-react";
import { useCreateShiftTemplate } from "@/hooks/useShifts";

const templateSchema = z.object({
  name: z.string().min(1, "Template name is required"),
  start_time: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, "Invalid time format (HH:MM)"),
  end_time: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, "Invalid time format (HH:MM)"),
  color: z.string().optional(),
});

type TemplateFormData = z.infer<typeof templateSchema>;

interface ShiftTemplateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const ShiftTemplateDialog = ({ open, onOpenChange }: ShiftTemplateDialogProps) => {
  const createTemplate = useCreateShiftTemplate();
  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    watch,
  } = useForm<TemplateFormData>({
    resolver: zodResolver(templateSchema),
    defaultValues: {
      name: "",
      start_time: "09:00",
      end_time: "17:00",
      color: "bg-primary",
    },
  });

  const onSubmit = async (data: TemplateFormData) => {
    try {
      // Convert time to HH:MM:SS format for database
      const startTime = `${data.start_time}:00`;
      const endTime = `${data.end_time}:00`;

      await createTemplate.mutateAsync({
        name: data.name,
        start_time: startTime,
        end_time: endTime,
        color: data.color,
      });

      reset();
      onOpenChange(false);
    } catch (error) {
      // Error handled by mutation
    }
  };

  const colorOptions = [
    { value: "bg-primary", label: "Primary (Blue)" },
    { value: "bg-secondary", label: "Secondary (Gray)" },
    { value: "bg-success", label: "Success (Green)" },
    { value: "bg-warning", label: "Warning (Orange)" },
    { value: "bg-info", label: "Info (Cyan)" },
    { value: "bg-destructive", label: "Destructive (Red)" },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5" />
            Create Shift Template
          </DialogTitle>
          <DialogDescription>
            Create a new shift template that can be used to assign shifts to employees
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Template Name</Label>
            <Input
              id="name"
              placeholder="e.g., Morning Shift, Day Shift"
              {...register("name")}
              disabled={createTemplate.isPending}
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="start_time">Start Time</Label>
              <Input
                id="start_time"
                type="time"
                {...register("start_time")}
                disabled={createTemplate.isPending}
              />
              {errors.start_time && (
                <p className="text-sm text-destructive">{errors.start_time.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="end_time">End Time</Label>
              <Input
                id="end_time"
                type="time"
                {...register("end_time")}
                disabled={createTemplate.isPending}
              />
              {errors.end_time && (
                <p className="text-sm text-destructive">{errors.end_time.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="color">Color</Label>
            <Select
              value={watch("color")}
              onValueChange={(value) => setValue("color", value)}
              disabled={createTemplate.isPending}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a color" />
              </SelectTrigger>
              <SelectContent>
                {colorOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                reset();
                onOpenChange(false);
              }}
              disabled={createTemplate.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={createTemplate.isPending}>
              {createTemplate.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Clock className="w-4 h-4 mr-2" />
                  Create Template
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
