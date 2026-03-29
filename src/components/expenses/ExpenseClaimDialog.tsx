import { useState, useEffect } from "react";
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

const expenseSchema = z.object({
  category_id: z.string().min(1, "Category is required"),
  title: z.string().min(1, "Title is required"),
  amount: z.number().min(0.01, "Amount must be greater than 0"),
  expense_date: z.string().min(1, "Date is required"),
  description: z.string().optional(),
});

type ExpenseFormData = z.infer<typeof expenseSchema>;

interface ExpenseClaimDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const ExpenseClaimDialog = ({ open, onOpenChange }: ExpenseClaimDialogProps) => {
  const createExpense = useCreateExpense();
  const { data: categories = [] } = useExpenseCategories();
  const { data: currentEmployee } = useCurrentEmployee();
  const queryClient = useQueryClient();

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
      expense_date: new Date().toISOString().split("T")[0],
      title: "",
      amount: 0,
      description: "",
    },
  });

  const onSubmit = async (data: ExpenseFormData) => {
    if (!currentEmployee?.id) {
      toast.error("Employee information not found");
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
      
      toast.success("Expense claim submitted successfully!");
      reset();
      onOpenChange(false);
    } catch (error: any) {
      console.error("[ExpenseClaimDialog] Error creating expense:", error);
      const errorMessage = error?.response?.data?.error || error?.message || "Failed to submit expense claim";
      toast.error(errorMessage);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Submit Expense Claim</DialogTitle>
          <DialogDescription>
            Submit a new expense claim for approval.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="category_id">Category *</Label>
            <Select
              value={watch("category_id") || ""}
              onValueChange={(value) => setValue("category_id", value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select category" />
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
            <Label htmlFor="title">Title *</Label>
            <Input
              id="title"
              {...register("title")}
              placeholder="Expense title"
            />
            {errors.title && (
              <p className="text-sm text-destructive">{errors.title.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="amount">Amount (BDT) *</Label>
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
              <Label htmlFor="expense_date">Date *</Label>
              <Input
                id="expense_date"
                type="date"
                {...register("expense_date")}
                max={new Date().toISOString().split("T")[0]}
              />
              {errors.expense_date && (
                <p className="text-sm text-destructive">{errors.expense_date.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              {...register("description")}
              placeholder="Additional details about this expense"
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
              Cancel
            </Button>
            <Button type="submit" disabled={createExpense.isPending}>
              {createExpense.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Submitting...
                </>
              ) : (
                "Submit Claim"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
