import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Plus, UserPlus, Clock, FileText, Plane, RefreshCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useRole } from "@/hooks/useRole";
import { useTranslation } from "react-i18next";
import type { LucideIcon } from "lucide-react";
import { useSyncAllBiometric } from "@/hooks/useBiometricIntegration";

type ActionId = "addEmployee" | "logAttendance" | "newReport" | "requestLeave" | "myReports" | "syncBiometric";

type ActionDef = {
  id: ActionId;
  icon: LucideIcon;
  color: string;
};

const adminActions: ActionDef[] = [
  {
    id: "addEmployee",
    icon: UserPlus,
    color: "bg-primary/10 text-primary hover:bg-primary/20",
  },
  {
    id: "logAttendance",
    icon: Clock,
    color: "bg-success/10 text-success hover:bg-success/20",
  },
  {
    id: "newReport",
    icon: FileText,
    color: "bg-info/10 text-info hover:bg-info/20",
  },
  {
    id: "syncBiometric",
    icon: RefreshCcw,
    color: "bg-accent/10 text-accent-foreground hover:bg-accent/20",
  },
];

const employeeActions: ActionDef[] = [
  {
    id: "requestLeave",
    icon: Plane,
    color: "bg-info/10 text-info hover:bg-info/20",
  },
  {
    id: "myReports",
    icon: FileText,
    color: "bg-secondary/10 text-secondary hover:bg-secondary/20",
  },
];

export const QuickActions = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isAdmin, isManagerOrAdmin } = useRole();
  const actions = isAdmin || isManagerOrAdmin ? adminActions : employeeActions;
  const syncAll = useSyncAllBiometric();

  const handleAction = (id: ActionId) => {
    switch (id) {
      case "addEmployee":
        navigate("/employees");
        setTimeout(() => {
          const addButton = document.querySelector('[data-action="add-employee"]') as HTMLElement;
          if (addButton) addButton.click();
        }, 100);
        break;
      case "logAttendance":
        navigate("/attendance");
        break;
      case "newReport":
        navigate("/reports");
        break;
      case "requestLeave":
        navigate("/leave");
        break;
      case "myReports":
        navigate("/reports");
        break;
      case "syncBiometric":
        if (syncAll.isPending) return;
        syncAll.mutate();
        break;
      default:
        toast.info(t("dashboard.toastFeature", { label: id }));
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.2 }}
      className="bg-card rounded-xl p-6 shadow-card border border-border/50"
    >
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold text-foreground">{t("dashboard.quickActions")}</h3>
        {isAdmin || isManagerOrAdmin ? (
          <button
            type="button"
            className="p-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            onClick={() => navigate("/employees")}
            title={t("dashboard.goToEmployees")}
          >
            <Plus className="w-4 h-4" />
          </button>
        ) : null}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {actions.map((action, index) => (
          <motion.button
            key={action.id}
            type="button"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.2, delay: 0.3 + index * 0.1 }}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => handleAction(action.id)}
            className={cn(
              "flex flex-col items-start gap-2 p-4 rounded-xl transition-all duration-200",
              action.color
            )}
          >
            <action.icon className="w-5 h-5" />
            <div className="text-left">
              <p className="text-sm font-medium">{t(`dashboard.actions.${action.id}`)}</p>
              <p className="text-xs opacity-70">{t(`dashboard.actions.${action.id}Desc`)}</p>
            </div>
          </motion.button>
        ))}
      </div>
    </motion.div>
  );
};
