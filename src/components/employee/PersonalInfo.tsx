import { motion } from "framer-motion";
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
  const { data: employees = [] } = useEmployees();
  const navigate = useNavigate();
  
  // Fetch manager details using the API endpoint
  const { data: manager } = useQuery({
    queryKey: ["employee-manager", employee.id],
    queryFn: () => employeeService.getManager(employee.id),
    enabled: !!employee.manager_id,
  });
  
  // Fallback to local lookup if API fails
  const managerFromList = employee.manager_id ? employees.find(e => e.id === employee.manager_id) : null;
  const displayManager = manager || managerFromList;
  
  const infoSections = [
    {
      title: "Basic Information",
      items: [
        { icon: Hash, label: "Employee ID", value: employee.employee_id || "N/A" },
        { icon: User, label: "Full Name", value: employee.full_name },
        { icon: Building, label: "Department", value: employee.department || "N/A" },
        { icon: Briefcase, label: "Designation", value: employee.designation || "N/A" },
      ],
    },
    {
      title: "Contact Information",
      items: [
        { icon: Phone, label: "Phone", value: employee.phone || "N/A" },
        { icon: MapPin, label: "Location", value: employee.location || "N/A" },
        { icon: MapPin, label: "Address", value: employee.address || "N/A" },
        { icon: Phone, label: "Emergency Contact", value: employee.emergency_contact || "N/A" },
      ],
    },
    {
      title: "Work Information",
      items: [
        {
          icon: Users,
          label: "Reports To",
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
                  View
                </Button>
              )}
            </div>
          ) : "No Manager Assigned",
        },
        { icon: Building, label: "Office Location", value: employee.location || "N/A" },
      ],
    },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {infoSections.map((section, sectionIndex) => (
        <motion.div
          key={section.title}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: sectionIndex * 0.1 }}
          className="bg-card rounded-xl p-6 shadow-card border border-border/50"
        >
          <h3 className="text-lg font-semibold text-foreground mb-4">{section.title}</h3>
          <div className="space-y-4">
            {section.items.map((item, itemIndex) => (
              <motion.div
                key={item.label}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: sectionIndex * 0.1 + itemIndex * 0.05 }}
                className="flex items-start gap-3"
              >
                <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                  <item.icon className="w-4 h-4 text-muted-foreground" />
                </div>
                <div className="flex-1">
                  <p className="text-sm text-muted-foreground">{item.label}</p>
                  {typeof item.value === "string" ? (
                    <p className="text-foreground font-medium">{item.value}</p>
                  ) : (
                    <div className="text-foreground font-medium">{item.value}</div>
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
