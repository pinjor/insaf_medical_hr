import { motion } from "framer-motion";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { User, Building, Briefcase, Users, Phone, MapPin, Hash, UserCircle } from "lucide-react";
import { Employee } from "@/services/employees";
import { useEmployees } from "@/hooks/useEmployees";
import { useQuery } from "@tanstack/react-query";
import { employeeService } from "@/services/employees";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";

interface PersonalInfoProps {
  employee: Employee;
}

export const PersonalInfo = ({ employee }: PersonalInfoProps) => {
  const { t } = useTranslation();
  const { data: employees = [] } = useEmployees();
  const navigate = useNavigate();

  const { data: manager } = useQuery({
    queryKey: ["employee-manager", employee.id],
    queryFn: () => employeeService.getManager(employee.id),
    enabled: !!employee.manager_id,
  });

  const managerFromList = employee.manager_id ? employees.find((e) => e.id === employee.manager_id) : null;
  const displayManager = manager || managerFromList;

  const na = "N/A";

  const infoSections = useMemo(
    () => [
      {
        title: t("profileComponents.basicInformation"),
        items: [
          { icon: Hash, label: t("profileComponents.employeeId"), value: employee.employee_id || na },
          { icon: User, label: t("profileComponents.fullName"), value: employee.full_name },
          {
            icon: Building,
            label: t("profileComponents.department", {
              defaultValue: t("employeesPage.department", { defaultValue: "Department" }),
            }),
            value: employee.department || na,
          },
          { icon: Briefcase, label: t("profileComponents.designation"), value: employee.designation || na },
        ],
      },
      {
        title: t("profileComponents.contactInformation"),
        items: [
          { icon: Phone, label: t("profileComponents.phone"), value: employee.phone || na },
          { icon: MapPin, label: t("profileComponents.location"), value: employee.location || na },
          {
            icon: MapPin,
            label: t("profileComponents.address", {
              defaultValue: t("employeesPage.address", { defaultValue: "Address" }),
            }),
            value: employee.address || na,
          },
          { icon: Phone, label: t("profileComponents.emergencyContact"), value: employee.emergency_contact || na },
        ],
      },
      {
        title: t("profileComponents.workInformation"),
        items: [
          {
            icon: Users,
            label: t("profileComponents.reportsTo"),
            value: displayManager ? (
              <div className="flex items-center gap-2">
                <span>{displayManager.full_name}</span>
                {displayManager.department && (
                  <span className="text-xs text-muted-foreground">({displayManager.department})</span>
                )}
                {displayManager.id && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-xs"
                    onClick={() => navigate(`/employees/${displayManager.id}`)}
                  >
                    <UserCircle className="w-3 h-3 mr-1" />
                    {t("profileComponents.view")}
                  </Button>
                )}
              </div>
            ) : (
              t("profileComponents.noManagerAssigned")
            ),
          },
          { icon: Building, label: t("profileComponents.officeLocation"), value: employee.location || na },
        ],
      },
    ],
    [t, employee, displayManager, navigate]
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {infoSections.map((section, sectionIndex) => (
        <motion.div
          key={section.title}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: sectionIndex * 0.1 }}
          className="bg-card rounded-xl p-4 sm:p-6 shadow-card border border-border/50"
        >
          <h3 className="text-lg font-semibold text-foreground mb-4">{section.title}</h3>
          <div className="space-y-4">
            {section.items.map((item, itemIndex) => (
              <motion.div
                key={`${item.label}-${itemIndex}`}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: sectionIndex * 0.1 + itemIndex * 0.05 }}
                className="flex items-start gap-3"
              >
                <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                  <item.icon className="w-4 h-4 text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-muted-foreground">{item.label}</p>
                  {typeof item.value === "string" ? (
                    <p className="text-foreground font-medium break-words">{item.value}</p>
                  ) : (
                    <div className="text-foreground font-medium min-w-0">{item.value}</div>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      ))}
    </div>
  );
};
