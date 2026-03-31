import { motion } from "framer-motion";
import { Clock, UserCheck, Plane, Receipt, Calendar, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useActivity } from "@/hooks/useActivity";
import { formatDistanceToNow } from "date-fns";
import { useTranslation } from "react-i18next";

const iconMap: Record<string, typeof Clock> = {
  Clock,
  Plane,
  Receipt,
  Calendar,
  UserCheck,
};

export const RecentActivity = () => {
  const { t } = useTranslation();
  const { data: activities = [], isLoading } = useActivity(4);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.4 }}
      className="bg-card rounded-xl p-6 shadow-card border border-border/50"
    >
      <h3 className="text-lg font-semibold text-foreground mb-6">{t("activity.recentTitle")}</h3>
      <div className="space-y-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : activities.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">{t("activity.noRecent")}</p>
        ) : (
          activities.map((activity, index) => {
            const IconComponent = iconMap[activity.icon] || Clock;
            return (
              <motion.div
                key={activity.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3, delay: 0.5 + index * 0.1 }}
                className="flex items-start gap-4 p-3 rounded-lg hover:bg-muted/50 transition-colors cursor-pointer group"
              >
                <div className={cn("p-2 rounded-lg", activity.color)}>
                  <IconComponent className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors truncate">
                    {activity.title}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {formatDistanceToNow(new Date(activity.time), { addSuffix: true })}
                  </p>
                </div>
              </motion.div>
            );
          })
        )}
      </div>
      <button className="w-full mt-4 py-2 text-sm font-medium text-primary hover:text-primary/80 transition-colors">
        {t("activity.viewAll")}
      </button>
    </motion.div>
  );
};
