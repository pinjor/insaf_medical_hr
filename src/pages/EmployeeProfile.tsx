import { useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProfileHeader } from "@/components/employee/ProfileHeader";
import { PersonalInfo } from "@/components/employee/PersonalInfo";
import { AttendanceHistory } from "@/components/employee/AttendanceHistory";
import { LeaveBalance } from "@/components/employee/LeaveBalance";
import { AssignedShifts } from "@/components/employee/AssignedShifts";
import { ChangePassword } from "@/components/employee/ChangePassword";
import { useAuth } from "@/contexts/AuthContext";
import { useEmployee } from "@/hooks/useEmployees";
import { Employee } from "@/services/employees";

const EmployeeProfile = () => {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const { data: employee, isLoading, error } = useEmployee(id || "");
  
  // Check if this is the current user's profile
  const isOwnProfile = id === "me" || (employee && user?.id === employee.user_id);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !employee) {
    const isMeRoute = id === "me";
    return (
      <>
        <div className="flex flex-col items-center justify-center h-[60vh]">
          <h2 className="text-xl font-semibold text-foreground mb-2">
            {isMeRoute ? t("employeeProfile.notAvailableTitle") : t("employeeProfile.notFoundTitle")}
          </h2>
          <p className="text-muted-foreground mb-4">
            {isMeRoute 
              ? t("employeeProfile.notAvailableDesc")
              : t("employeeProfile.notFoundDesc")}
          </p>
          <Button onClick={() => navigate("/employees")}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            {t("employeeProfile.backToEmployees")}
          </Button>
        </div>
      </>
    );
  }

  return (
    <>
      {/* Back Button */}
      <motion.div
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
        className="mb-6"
      >
        <Button variant="ghost" onClick={() => navigate("/employees")} className="gap-2 w-full sm:w-auto justify-start">
          <ArrowLeft className="w-4 h-4" />
          {t("employeeProfile.backToEmployees")}
        </Button>
      </motion.div>

      {/* Profile Header */}
      <ProfileHeader employee={employee} />

      {/* Tabs for different sections */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="mt-6"
      >
        <Tabs defaultValue="personal" className="w-full">
          <TabsList className={`grid w-full ${isOwnProfile ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2 sm:grid-cols-3"} h-auto`}>
            <TabsTrigger value="personal">{t("employeeProfile.tabPersonal")}</TabsTrigger>
            {isOwnProfile && <TabsTrigger value="password">{t("employeeProfile.tabPassword")}</TabsTrigger>}
            <TabsTrigger value="attendance">{t("employeeProfile.tabAttendance")}</TabsTrigger>
            <TabsTrigger value="leave">{t("employeeProfile.tabLeave")}</TabsTrigger>
          </TabsList>

          <TabsContent value="personal" className="mt-6">
            <PersonalInfo employee={employee} />
          </TabsContent>

          {isOwnProfile && (
            <TabsContent value="password" className="mt-6">
              <ChangePassword />
            </TabsContent>
          )}

          <TabsContent value="attendance" className="mt-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-1">
                <AssignedShifts employeeId={employee.id} />
              </div>
              <div className="lg:col-span-2">
                <AttendanceHistory employeeId={String(employee.id)} />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="leave" className="mt-6">
            <LeaveBalance employeeId={employee.id} />
          </TabsContent>

        </Tabs>
      </motion.div>
    </>
  );
};

export default EmployeeProfile;
