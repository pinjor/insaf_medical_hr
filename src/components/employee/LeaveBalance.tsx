import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import { Calendar, Briefcase, Heart, Baby, Clock, CheckCircle, XCircle, AlertCircle } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";

interface LeaveBalanceProps {
  employeeId: number;
}

const leaveTypes = [
  { type: "Annual Leave", icon: Calendar, total: 20, used: 8, color: "primary" },
  { type: "Sick Leave", icon: Heart, total: 10, used: 2, color: "destructive" },
  { type: "Personal Leave", icon: Briefcase, total: 5, used: 1, color: "warning" },
  { type: "Parental Leave", icon: Baby, total: 30, used: 0, color: "info" },
];

const leaveHistory = [
  { id: 1, type: "Annual Leave", startDate: "2024-01-15", endDate: "2024-01-19", days: 5, status: "approved", reason: "Family vacation" },
  { id: 2, type: "Sick Leave", startDate: "2024-02-05", endDate: "2024-02-06", days: 2, status: "approved", reason: "Flu" },
  { id: 3, type: "Annual Leave", startDate: "2024-03-20", endDate: "2024-03-22", days: 3, status: "approved", reason: "Personal trip" },
  { id: 4, type: "Personal Leave", startDate: "2024-04-10", endDate: "2024-04-10", days: 1, status: "approved", reason: "Moving" },
  { id: 5, type: "Annual Leave", startDate: "2024-05-01", endDate: "2024-05-03", days: 3, status: "pending", reason: "Extended weekend" },
];

const getStatusIcon = (status: string) => {
  switch (status) {
    case "approved":
      return <CheckCircle className="w-4 h-4 text-success" />;
    case "rejected":
      return <XCircle className="w-4 h-4 text-destructive" />;
    case "pending":
      return <Clock className="w-4 h-4 text-warning" />;
    default:
      return <AlertCircle className="w-4 h-4 text-muted-foreground" />;
  }
};

export const LeaveBalance = ({ employeeId }: LeaveBalanceProps) => {
  const { t } = useTranslation();
  return (
    <div className="space-y-6">
      {/* Leave Balance Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {leaveTypes.map((leave, index) => {
          const remaining = leave.total - leave.used;
          const percentage = (leave.used / leave.total) * 100;
          
          return (
            <motion.div
              key={leave.type}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="bg-card rounded-xl p-4 sm:p-5 shadow-card border border-border/50"
            >
              <div className="flex items-center gap-3 mb-4 min-w-0">
                <div className={`w-10 h-10 rounded-lg bg-${leave.color}/10 flex items-center justify-center`}>
                  <leave.icon className={`w-5 h-5 text-${leave.color}`} />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground break-words">{leave.type}</p>
                </div>
              </div>
              
              <div className="space-y-3">
                <div className="flex justify-between items-end">
                  <div>
                    <p className="text-3xl font-bold text-foreground">{remaining}</p>
                    <p className="text-xs text-muted-foreground">{t("profileComponents.leaveBalance.remainingDaysSuffix")}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-muted-foreground">{leave.used} {t("leavePage.taken")}</p>
                    <p className="text-xs text-muted-foreground">{t("profileComponents.leaveBalance.ofTotalDays", { total: leave.total })}</p>
                  </div>
                </div>
                
                <Progress value={percentage} className="h-2" />
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Leave History */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="bg-card rounded-xl shadow-card border border-border/50 overflow-hidden"
      >
        <div className="p-4 border-b border-border">
          <h3 className="text-lg font-semibold text-foreground">{t("leavePage.takenLeavesHistory")}</h3>
          <p className="text-sm text-muted-foreground">{t("leavePage.myRequestsDesc")}</p>
        </div>
        
        <div className="divide-y divide-border">
          {leaveHistory.map((leave, index) => (
            <motion.div
              key={leave.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.5 + index * 0.05 }}
              className="p-4 hover:bg-muted/50 transition-colors"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Calendar className="w-5 h-5 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-foreground break-words">{leave.type}</p>
                    <p className="text-sm text-muted-foreground break-words">{leave.reason}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {leave.startDate} {leave.startDate !== leave.endDate && `→ ${leave.endDate}`}
                    </p>
                  </div>
                </div>
                
                <div className="flex items-center gap-3 flex-wrap">
                  <Badge variant="secondary" className="font-normal">
                    {leave.days} {leave.days === 1 ? t("profileComponents.leaveBalance.durationDay") : t("profileComponents.leaveBalance.durationDays")}
                  </Badge>
                  <Badge
                    className={
                      leave.status === "approved"
                        ? "bg-success/10 text-success hover:bg-success/20"
                        : leave.status === "pending"
                        ? "bg-warning/10 text-warning hover:bg-warning/20"
                        : "bg-destructive/10 text-destructive hover:bg-destructive/20"
                    }
                  >
                    <span className="flex items-center gap-1">
                      {getStatusIcon(leave.status)}
                      {leave.status.charAt(0).toUpperCase() + leave.status.slice(1)}
                    </span>
                  </Badge>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </div>
  );
};
