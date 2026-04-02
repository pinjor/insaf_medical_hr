import { useMemo, useEffect } from "react";
import { useTranslation } from "react-i18next";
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
import { useCreateShiftTemplate, useUpdateShiftTemplate } from "@/hooks/useShifts";
import type { ShiftTemplate } from "@/services/shifts";

const templateSchemaFactory = (requiredText: string) =>
  z.object({
    name: z.string().min(1, requiredText),
    start_time: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, requiredText),
    end_time: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/, requiredText),
    color: z.string().optional(),
  });
type TemplateFormData = {
  name: string;
  start_time: string;
  end_time: string;
  color?: string;
};

interface ShiftTemplateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingTemplate?: ShiftTemplate | null;
}

export const ShiftTemplateDialog = ({ open, onOpenChange, editingTemplate }: ShiftTemplateDialogProps) => {
  const { t } = useTranslation();
  const createTemplate = useCreateShiftTemplate();
  const updateTemplate = useUpdateShiftTemplate();
  const templateSchema = useMemo(() => templateSchemaFactory(t("shiftsPage.fieldRequired")), [t]);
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

  useEffect(() => {
    if (!open) return;
    if (editingTemplate) {
      setValue("name", editingTemplate.name || "");
      setValue("start_time", (editingTemplate.start_time || "09:00").slice(0, 5));
      setValue("end_time", (editingTemplate.end_time || "17:00").slice(0, 5));
      setValue("color", editingTemplate.color || "bg-primary");
      return;
    }
    reset({
      name: "",
      start_time: "09:00",
      end_time: "17:00",
      color: "bg-primary",
    });
  }, [open, editingTemplate, reset, setValue]);

  const isSaving = createTemplate.isPending || updateTemplate.isPending;

  const onSubmit = async (data: TemplateFormData) => {
    try {
      // Convert time to HH:MM:SS format for database
      const startTime = `${data.start_time}:00`;
      const endTime = `${data.end_time}:00`;
      if (editingTemplate?.id) {
        await updateTemplate.mutateAsync({
          id: editingTemplate.id,
          payload: {
            name: data.name,
            start_time: startTime,
            end_time: endTime,
            color: data.color,
          },
        });
      } else {
        await createTemplate.mutateAsync({
          name: data.name,
          start_time: startTime,
          end_time: endTime,
          color: data.color,
        });
      }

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
      <DialogContent className="w-[95vw] sm:max-w-[500px] max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5" />
            {editingTemplate ? t("common.edit") : t("shiftsPage.newTemplate")}
          </DialogTitle>
          <DialogDescription>
            {t("shiftsPage.subtitle")}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">{t("shiftsPage.templateName")}</Label>
            <Input
              id="name"
              placeholder={t("shiftsPage.newTemplate")}
              {...register("name")}
              disabled={isSaving}
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="start_time">{t("shiftsPage.templateStartTime")}</Label>
              <Input
                id="start_time"
                type="time"
                {...register("start_time")}
                disabled={isSaving}
              />
              {errors.start_time && (
                <p className="text-sm text-destructive">{errors.start_time.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="end_time">{t("shiftsPage.templateEndTime")}</Label>
              <Input
                id="end_time"
                type="time"
                {...register("end_time")}
                disabled={isSaving}
              />
              {errors.end_time && (
                <p className="text-sm text-destructive">{errors.end_time.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="color">{t("shiftsPage.templateColor")}</Label>
            <Select
              value={watch("color")}
              onValueChange={(value) => setValue("color", value)}
              disabled={isSaving}
            >
              <SelectTrigger>
                <SelectValue placeholder={t("shiftsPage.templateSelectColor")} />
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

          <DialogFooter className="flex-col-reverse sm:flex-row gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                reset();
                onOpenChange(false);
              }}
              disabled={isSaving}
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {editingTemplate ? `${t("common.update")}...` : t("shiftsPage.templateCreating")}
                </>
              ) : (
                <>
                  <Clock className="w-4 h-4 mr-2" />
                  {editingTemplate ? t("common.update") : t("shiftsPage.templateCreateBtn")}
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
