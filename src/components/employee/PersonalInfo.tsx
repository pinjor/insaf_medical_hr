import { motion } from "framer-motion";
import { User, Building, Briefcase, Users, Phone, MapPin, Hash } from "lucide-react";

interface Employee {
  id: number;
  name: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  location: string;
  joinDate: string;
  employeeId: string;
  manager: string;
  emergencyContact: string;
  address: string;
}

interface PersonalInfoProps {
  employee: Employee;
}

export const PersonalInfo = ({ employee }: PersonalInfoProps) => {
  const infoSections = [
    {
      title: "Basic Information",
      items: [
        { icon: Hash, label: "Employee ID", value: employee.employeeId },
        { icon: User, label: "Full Name", value: employee.name },
        { icon: Building, label: "Department", value: employee.department },
        { icon: Briefcase, label: "Designation", value: employee.designation },
      ],
    },
    {
      title: "Contact Information",
      items: [
        { icon: Phone, label: "Phone", value: employee.phone },
        { icon: MapPin, label: "Location", value: employee.location },
        { icon: MapPin, label: "Address", value: employee.address },
        { icon: Phone, label: "Emergency Contact", value: employee.emergencyContact },
      ],
    },
    {
      title: "Work Information",
      items: [
        { icon: Users, label: "Reports To", value: employee.manager },
        { icon: Building, label: "Office Location", value: employee.location },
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
                <div>
                  <p className="text-sm text-muted-foreground">{item.label}</p>
                  <p className="text-foreground font-medium">{item.value}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      ))}
    </div>
  );
};
