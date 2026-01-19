import { motion } from "framer-motion";
import { Plus, Receipt, DollarSign, TrendingUp, Clock, CheckCircle, XCircle, FileText } from "lucide-react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

const budgetData = [
  { category: "Travel", used: 12500, total: 20000, color: "bg-primary" },
  { category: "Equipment", used: 8000, total: 15000, color: "bg-secondary" },
  { category: "Training", used: 3500, total: 10000, color: "bg-info" },
  { category: "Miscellaneous", used: 2200, total: 5000, color: "bg-warning" },
];

const expenseClaims = [
  {
    id: 1,
    employee: "Sarah Johnson",
    avatar: "SJ",
    title: "Client Meeting - NYC",
    category: "Travel",
    amount: 450,
    date: "Jan 15, 2025",
    status: "pending",
    receipts: 3,
  },
  {
    id: 2,
    employee: "Michael Chen",
    avatar: "MC",
    title: "Software License",
    category: "Equipment",
    amount: 299,
    date: "Jan 14, 2025",
    status: "approved",
    receipts: 1,
  },
  {
    id: 3,
    employee: "Emily Davis",
    avatar: "ED",
    title: "Team Lunch",
    category: "Miscellaneous",
    amount: 185,
    date: "Jan 13, 2025",
    status: "pending",
    receipts: 2,
  },
  {
    id: 4,
    employee: "James Wilson",
    avatar: "JW",
    title: "Conference Registration",
    category: "Training",
    amount: 599,
    date: "Jan 12, 2025",
    status: "rejected",
    receipts: 1,
  },
  {
    id: 5,
    employee: "Amanda Rodriguez",
    avatar: "AR",
    title: "Office Supplies",
    category: "Miscellaneous",
    amount: 125,
    date: "Jan 11, 2025",
    status: "approved",
    receipts: 4,
  },
];

const statusConfig = {
  pending: { label: "Pending", color: "bg-warning/10 text-warning", icon: Clock },
  approved: { label: "Approved", color: "bg-success/10 text-success", icon: CheckCircle },
  rejected: { label: "Rejected", color: "bg-destructive/10 text-destructive", icon: XCircle },
};

const Expenses = () => {
  const totalBudget = budgetData.reduce((sum, item) => sum + item.total, 0);
  const totalUsed = budgetData.reduce((sum, item) => sum + item.used, 0);
  const pendingAmount = expenseClaims
    .filter((c) => c.status === "pending")
    .reduce((sum, c) => sum + c.amount, 0);

  return (
    <MainLayout>
      {/* Page Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8"
      >
        <div>
          <h1 className="text-2xl font-bold text-foreground">Expense Management</h1>
          <p className="text-muted-foreground mt-1">
            Track expenses and manage reimbursement claims
          </p>
        </div>
        <Button className="gradient-primary text-primary-foreground shadow-glow">
          <Plus className="w-4 h-4 mr-2" />
          New Expense Claim
        </Button>
      </motion.div>

      {/* Summary Stats */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
          className="bg-card rounded-xl p-6 shadow-card border border-border/50"
        >
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm font-medium text-muted-foreground">Total Budget</p>
            <div className="p-2 rounded-lg bg-primary/10">
              <DollarSign className="w-5 h-5 text-primary" />
            </div>
          </div>
          <p className="text-3xl font-bold text-foreground">
            ${totalBudget.toLocaleString()}
          </p>
          <Progress value={(totalUsed / totalBudget) * 100} className="mt-3 h-2" />
          <p className="text-sm text-muted-foreground mt-2">
            ${totalUsed.toLocaleString()} used ({Math.round((totalUsed / totalBudget) * 100)}%)
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.15 }}
          className="bg-card rounded-xl p-6 shadow-card border border-border/50"
        >
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm font-medium text-muted-foreground">Pending Claims</p>
            <div className="p-2 rounded-lg bg-warning/10">
              <Receipt className="w-5 h-5 text-warning" />
            </div>
          </div>
          <p className="text-3xl font-bold text-foreground">
            ${pendingAmount.toLocaleString()}
          </p>
          <p className="text-sm text-muted-foreground mt-2">
            {expenseClaims.filter((c) => c.status === "pending").length} claims awaiting approval
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
          className="bg-card rounded-xl p-6 shadow-card border border-border/50"
        >
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm font-medium text-muted-foreground">This Month</p>
            <div className="p-2 rounded-lg bg-success/10">
              <TrendingUp className="w-5 h-5 text-success" />
            </div>
          </div>
          <p className="text-3xl font-bold text-foreground">$8,450</p>
          <p className="text-sm text-success mt-2">↓ 12% vs last month</p>
        </motion.div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Budget by Category */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="bg-card rounded-xl p-6 shadow-card border border-border/50"
        >
          <h3 className="font-semibold text-foreground mb-6">Budget by Category</h3>
          <div className="space-y-4">
            {budgetData.map((item, index) => (
              <motion.div
                key={item.category}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 + index * 0.05 }}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className={cn("w-2 h-2 rounded-full", item.color)} />
                    <span className="text-sm font-medium text-foreground">{item.category}</span>
                  </div>
                  <span className="text-sm text-muted-foreground">
                    ${item.used.toLocaleString()} / ${item.total.toLocaleString()}
                  </span>
                </div>
                <Progress value={(item.used / item.total) * 100} className="h-2" />
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Recent Claims */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="lg:col-span-2 bg-card rounded-xl shadow-card border border-border/50"
        >
          <div className="p-4 border-b border-border">
            <h3 className="font-semibold text-foreground">Recent Expense Claims</h3>
          </div>
          <div className="divide-y divide-border">
            {expenseClaims.map((claim, index) => {
              const status = statusConfig[claim.status as keyof typeof statusConfig];
              const StatusIcon = status.icon;
              return (
                <motion.div
                  key={claim.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.35 + index * 0.05 }}
                  className="p-4 hover:bg-muted/50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium text-primary">
                        {claim.avatar}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="font-medium text-foreground">{claim.title}</h4>
                          <Badge variant="secondary" className="text-xs">
                            {claim.category}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <span>{claim.employee}</span>
                          <span>{claim.date}</span>
                          <span className="flex items-center gap-1">
                            <FileText className="w-3 h-3" />
                            {claim.receipts} receipts
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-lg font-semibold text-foreground">
                        ${claim.amount}
                      </span>
                      <Badge className={cn("gap-1", status.color)}>
                        <StatusIcon className="w-3 h-3" />
                        {status.label}
                      </Badge>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </motion.div>
      </div>
    </MainLayout>
  );
};

export default Expenses;
