import { useState } from "react";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { Mail, Phone, MapPin, Calendar, Edit } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { EditEmployeeDialog } from "@/components/employees/EditEmployeeDialog";
import { Employee } from "@/services/employees";
import { ImageUpload } from "./ImageUpload";
import { useAuth } from "@/contexts/AuthContext";
import { useUpdateEmployee } from "@/hooks/useEmployees";

interface ProfileHeaderProps {
  employee: Employee;
}

export const ProfileHeader = ({ employee }: ProfileHeaderProps) => {
  const { t } = useTranslation();
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const { user } = useAuth();
  const updateEmployee = useUpdateEmployee();
  
  // Check if current user can edit this profile (own profile or admin)
  const canEdit = user?.id === employee.user_id || user?.role === "admin";

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const handleImageChange = async (imageData: string | null) => {
    if (!canEdit) {
      toast.error(t("profileComponents.profileHeader.noPermission"));
      return;
    }

    try {
      await updateEmployee.mutateAsync({
        id: employee.id,
        updates: { avatar: imageData },
      });
      toast.success(t("profileComponents.profileHeader.avatarUpdated"));
    } catch (error: any) {
      toast.error(error.message || t("profileComponents.profileHeader.avatarUpdateFailed"));
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-xl p-4 sm:p-6 shadow-card border border-border/50"
    >
      <div className="flex flex-col md:flex-row gap-6">
        {/* Avatar */}
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="flex-shrink-0"
        >
          <ImageUpload
            currentImage={employee.avatar}
            onImageChange={handleImageChange}
            size="md"
            disabled={!canEdit || updateEmployee.isPending}
            name={employee.full_name}
          />
        </motion.div>

        {/* Main Info */}
        <div className="flex-1">
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div>
              <div className="flex items-center gap-3 mb-1 flex-wrap">
                <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-foreground break-words">
                  {employee.full_name}
                </h1>
                <Badge
                  className={
                    employee.status === "active"
                      ? "bg-success/10 text-success hover:bg-success/20"
                      : employee.status === "on-leave"
                      ? "bg-warning/10 text-warning hover:bg-warning/20"
                      : "bg-destructive/10 text-destructive hover:bg-destructive/20"
                  }
                >
                  {employee.status === "active"
                    ? t("profileComponents.profileHeader.statusActive")
                    : employee.status === "on-leave"
                    ? t("profileComponents.profileHeader.statusOnLeave")
                    : t("profileComponents.profileHeader.statusInactive")}
                </Badge>
              </div>
              <p className="text-base sm:text-lg text-muted-foreground break-words">{employee.designation}</p>
              <p className="text-sm text-primary font-medium break-words">{employee.department}</p>
            </div>

            <Button 
              className="gradient-primary text-primary-foreground shadow-glow w-full sm:w-auto"
              onClick={() => setEditDialogOpen(true)}
            >
              <Edit className="w-4 h-4 mr-2" />
              {t("profileComponents.profileHeader.editProfile")}
            </Button>
          </div>

          {/* Quick Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mt-6">
            <div className="flex items-center gap-2 text-sm min-w-0">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <Mail className="w-4 h-4 text-primary" />
              </div>
              <span className="text-muted-foreground truncate">{employee.email}</span>
            </div>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <Phone className="w-4 h-4 text-primary" />
              </div>
              <span className="text-muted-foreground break-all">{employee.phone}</span>
            </div>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <MapPin className="w-4 h-4 text-primary" />
              </div>
              <span className="text-muted-foreground break-words">{employee.location}</span>
            </div>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <Calendar className="w-4 h-4 text-primary" />
              </div>
              <span className="text-muted-foreground break-words">{t("profileComponents.profileHeader.joinedOn")} {formatDate(employee.join_date)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Employee Dialog */}
      <EditEmployeeDialog 
        open={editDialogOpen} 
        onOpenChange={setEditDialogOpen}
        employee={employee}
      />
    </motion.div>
  );
};
