import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Mail, Phone, MapPin, Calendar, Building, Briefcase, Edit } from "lucide-react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProfileHeader } from "@/components/employee/ProfileHeader";
import { PersonalInfo } from "@/components/employee/PersonalInfo";
import { AttendanceHistory } from "@/components/employee/AttendanceHistory";
import { LeaveBalance } from "@/components/employee/LeaveBalance";
import { AssignedShifts } from "@/components/employee/AssignedShifts";

// Mock employee data - in production this would come from API/database
const employeesData: Record<string, {
  id: number;
  name: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  status: string;
  avatar: string;
  location: string;
  joinDate: string;
  employeeId: string;
  manager: string;
  emergencyContact: string;
  address: string;
}> = {
  "1": {
    id: 1,
    name: "Sarah Johnson",
    email: "sarah.johnson@treal.com",
    phone: "+1 (555) 123-4567",
    department: "Engineering",
    designation: "Senior Developer",
    status: "active",
    avatar: "SJ",
    location: "New York",
    joinDate: "2022-03-15",
    employeeId: "EMP-001",
    manager: "John Smith",
    emergencyContact: "+1 (555) 987-6543",
    address: "123 Tech Street, New York, NY 10001",
  },
  "2": {
    id: 2,
    name: "Michael Chen",
    email: "michael.chen@treal.com",
    phone: "+1 (555) 234-5678",
    department: "Design",
    designation: "UI/UX Lead",
    status: "active",
    avatar: "MC",
    location: "San Francisco",
    joinDate: "2021-08-20",
    employeeId: "EMP-002",
    manager: "Sarah Johnson",
    emergencyContact: "+1 (555) 876-5432",
    address: "456 Design Ave, San Francisco, CA 94102",
  },
  "3": {
    id: 3,
    name: "Emily Davis",
    email: "emily.davis@treal.com",
    phone: "+1 (555) 345-6789",
    department: "Marketing",
    designation: "Marketing Manager",
    status: "on-leave",
    avatar: "ED",
    location: "Chicago",
    joinDate: "2020-11-10",
    employeeId: "EMP-003",
    manager: "Robert Wilson",
    emergencyContact: "+1 (555) 765-4321",
    address: "789 Marketing Blvd, Chicago, IL 60601",
  },
  "4": {
    id: 4,
    name: "James Wilson",
    email: "james.wilson@treal.com",
    phone: "+1 (555) 456-7890",
    department: "Operations",
    designation: "Operations Specialist",
    status: "active",
    avatar: "JW",
    location: "Austin",
    joinDate: "2023-01-05",
    employeeId: "EMP-004",
    manager: "Emily Davis",
    emergencyContact: "+1 (555) 654-3210",
    address: "321 Ops Lane, Austin, TX 78701",
  },
  "5": {
    id: 5,
    name: "Amanda Rodriguez",
    email: "amanda.rodriguez@treal.com",
    phone: "+1 (555) 567-8901",
    department: "HR",
    designation: "HR Coordinator",
    status: "active",
    avatar: "AR",
    location: "Miami",
    joinDate: "2022-06-18",
    employeeId: "EMP-005",
    manager: "John Smith",
    emergencyContact: "+1 (555) 543-2109",
    address: "654 HR Plaza, Miami, FL 33101",
  },
  "6": {
    id: 6,
    name: "David Thompson",
    email: "david.thompson@treal.com",
    phone: "+1 (555) 678-9012",
    department: "Finance",
    designation: "Financial Analyst",
    status: "inactive",
    avatar: "DT",
    location: "Boston",
    joinDate: "2021-04-22",
    employeeId: "EMP-006",
    manager: "Robert Wilson",
    emergencyContact: "+1 (555) 432-1098",
    address: "987 Finance St, Boston, MA 02101",
  },
};

const EmployeeProfile = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  
  const employee = id ? employeesData[id] : null;

  if (!employee) {
    return (
      <MainLayout>
        <div className="flex flex-col items-center justify-center h-[60vh]">
          <h2 className="text-xl font-semibold text-foreground mb-2">Employee Not Found</h2>
          <p className="text-muted-foreground mb-4">The employee you're looking for doesn't exist.</p>
          <Button onClick={() => navigate("/employees")}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Employees
          </Button>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      {/* Back Button */}
      <motion.div
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
        className="mb-6"
      >
        <Button variant="ghost" onClick={() => navigate("/employees")} className="gap-2">
          <ArrowLeft className="w-4 h-4" />
          Back to Employees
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
          <TabsList className="grid w-full grid-cols-4 lg:w-auto lg:inline-grid">
            <TabsTrigger value="personal">Personal Info</TabsTrigger>
            <TabsTrigger value="attendance">Attendance</TabsTrigger>
            <TabsTrigger value="leave">Leave Balance</TabsTrigger>
            <TabsTrigger value="shifts">Shifts</TabsTrigger>
          </TabsList>

          <TabsContent value="personal" className="mt-6">
            <PersonalInfo employee={employee} />
          </TabsContent>

          <TabsContent value="attendance" className="mt-6">
            <AttendanceHistory employeeId={employee.id} />
          </TabsContent>

          <TabsContent value="leave" className="mt-6">
            <LeaveBalance employeeId={employee.id} />
          </TabsContent>

          <TabsContent value="shifts" className="mt-6">
            <AssignedShifts employeeId={employee.id} />
          </TabsContent>
        </Tabs>
      </motion.div>
    </MainLayout>
  );
};

export default EmployeeProfile;
