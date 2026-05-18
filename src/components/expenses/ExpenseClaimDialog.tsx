import { useMemo } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { useCreateExpense, useExpenseCategories } from "@/hooks/useExpenses";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { Loader2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { appTodayDateString } from "@/lib/app-timezone";

type ExpenseFormData = {
  category_id: string;
  title: string;
  amount: number;
  expense_date: string;
  description?: string;
};

interface ExpenseClaimDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const ExpenseClaimDialog = ({ open, onOpenChange }: ExpenseClaimDialogProps) => {
  const { t } = useTranslation();
  const createExpense = useCreateExpense();
  const { data: categories = [] } = useExpenseCategories();
  const { data: currentEmployee } = useCurrentEmployee();
  const queryClient = useQueryClient();
  const expenseSchema = useMemo(
    () =>
      z.object({
        category_id: z.string().min(1, t("expensesPage.claimFieldRequired")),
        title: z.string().min(1, t("expensesPage.claimFieldRequired")),
        amount: z.number().min(0.01, t("expensesPage.claimFieldRequired")),
        expense_date: z.string().min(1, t("expensesPage.claimFieldRequired")),
        description: z.string().optional(),
      }),
    [t]
  );

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    watch,
  } = useForm<ExpenseFormData>({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      category_id: "", // Initialize as empty string to keep it controlled
      expense_date: appTodayDateString(),
      title: "",
      amount: 0,
      description: "",
    },
  });

  const onSubmit = async (data: ExpenseFormData) => {
    if (!currentEmployee?.id) {
      toast.error(t("expensesPage.claimError"));
      return;
    }

    try {
      console.log("[ExpenseClaimDialog] Submitting expense:", {
        employee_id: currentEmployee.id,
        category_id: data.category_id,
        title: data.title,
        amount: data.amount,
        amountType: typeof data.amount,
        expense_date: data.expense_date,
        description: data.description,
        status: "pending",
      });
      
      const result = await createExpense.mutateAsync({
        employee_id: currentEmployee.id,
        category_id: data.category_id,
        title: data.title,
        amount: data.amount,
        expense_date: data.expense_date,
        description: data.description,
        status: "pending", // Set status to pending so it routes to manager for approval
      });
      
      console.log("[ExpenseClaimDialog] Expense created, result:", result);
      
      // Wait a bit for the mutation's onSuccess to complete
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // Explicitly invalidate and refetch "My Expenses" with the exact query key
      // Query key is: ["expenses", employeeId, status] where status is undefined
      await queryClient.invalidateQueries({ 
        queryKey: ["expenses", currentEmployee.id, undefined],
        exact: false 
      });
      
      // Also invalidate with just employeeId to catch any variations
      await queryClient.invalidateQueries({ 
        queryKey: ["expenses", currentEmployee.id],
        exact: false 
      });
      
      // Explicitly refetch the "My Expenses" query
      await queryClient.refetchQueries({ 
        queryKey: ["expenses", currentEmployee.id, undefined],
        exact: false 
      });
      
      console.log("[ExpenseClaimDialog] Queries invalidated and refetched");
      
      // Wait a bit more to ensure the refetch completes and UI updates
      await new Promise(resolve => setTimeout(resolve, 200));
      
      toast.success(t("expensesPage.claimSubmitted"));
      reset();
      onOpenChange(false);
    } catch (error: any) {
      console.error("[ExpenseClaimDialog] Error creating expense:", error);
      const errorMessage = error?.response?.data?.error || error?.message || t("expensesPage.claimError");
      toast.error(errorMessage);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("expensesPage.newClaim")}</DialogTitle>
          <DialogDescription>
            {t("expensesPage.subtitle")}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="category_id">{t("expensesPage.csvCategory")} *</Label>
            <Select
              value={watch("category_id") || ""}
              onValueChange={(value) => setValue("category_id", value)}
            >
              <SelectTrigger>
                <SelectValue placeholder={t("expensesPage.claimSelectCategory")} />
              </SelectTrigger>
              <SelectContent>
                {categories.map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.category_id && (
              <p className="text-sm text-destructive">{errors.category_id.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="title">{t("expensesPage.csvTitle")} *</Label>
            <Input
              id="title"
              {...register("title")}
              placeholder={t("expensesPage.untitled")}
            />
            {errors.title && (
              <p className="text-sm text-destructive">{errors.title.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="amount">{t("expensesPage.csvAmount")} (BDT) *</Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                min="0"
                {...register("amount", { valueAsNumber: true })}
                placeholder="0.00"
              />
              {errors.amount && (
                <p className="text-sm text-destructive">{errors.amount.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="expense_date">{t("expensesPage.csvDate")} *</Label>
              <Input
                id="expense_date"
                type="date"
                {...register("expense_date")}
                max={appTodayDateString()}
              />
              {errors.expense_date && (
                <p className="text-sm text-destructive">{errors.expense_date.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">{t("expensesPage.csvDescription")}</Label>
            <Textarea
              id="description"
              {...register("description")}
              placeholder={t("expensesPage.claimDescriptionPh")}
              rows={4}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={createExpense.isPending}
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={createExpense.isPending}>
              {createExpense.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {t("expensesPage.claimSubmitting")}
                </>
              ) : (
                t("expensesPage.claimSubmitBtn")
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
