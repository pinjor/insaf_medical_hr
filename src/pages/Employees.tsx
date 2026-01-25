import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Plus, Filter, MoreHorizontal, Mail, Phone, MapPin } from "lucide-react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";

const employees = [
  {
    id: 1,
    name: "Sarah Johnson",
    email: "sarah.johnson@treal.com",
    phone: "+1 (555) 123-4567",
    department: "Engineering",
    designation: "Senior Developer",
    status: "active",
    avatar: "SJ",
    location: "New York",
  },
  {
    id: 2,
    name: "Michael Chen",
    email: "michael.chen@treal.com",
    phone: "+1 (555) 234-5678",
    department: "Design",
    designation: "UI/UX Lead",
    status: "active",
    avatar: "MC",
    location: "San Francisco",
  },
  {
    id: 3,
    name: "Emily Davis",
    email: "emily.davis@treal.com",
    phone: "+1 (555) 345-6789",
    department: "Marketing",
    designation: "Marketing Manager",
    status: "on-leave",
    avatar: "ED",
    location: "Chicago",
  },
  {
    id: 4,
    name: "James Wilson",
    email: "james.wilson@treal.com",
    phone: "+1 (555) 456-7890",
    department: "Operations",
    designation: "Operations Specialist",
    status: "active",
    avatar: "JW",
    location: "Austin",
  },
  {
    id: 5,
    name: "Amanda Rodriguez",
    email: "amanda.rodriguez@treal.com",
    phone: "+1 (555) 567-8901",
    department: "HR",
    designation: "HR Coordinator",
    status: "active",
    avatar: "AR",
    location: "Miami",
  },
  {
    id: 6,
    name: "David Thompson",
    email: "david.thompson@treal.com",
    phone: "+1 (555) 678-9012",
    department: "Finance",
    designation: "Financial Analyst",
    status: "inactive",
    avatar: "DT",
    location: "Boston",
  },
];

const Employees = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDepartment, setSelectedDepartment] = useState("all");

  const filteredEmployees = employees.filter((employee) => {
    const matchesSearch =
      employee.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      employee.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      employee.department.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDepartment =
      selectedDepartment === "all" || employee.department === selectedDepartment;
    return matchesSearch && matchesDepartment;
  });

  const departments = ["all", ...new Set(employees.map((e) => e.department))];

  return (
    <MainLayout>
      {/* Page Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8"
      >
        <div>
          <h1 className="text-2xl font-bold text-foreground">Employees</h1>
          <p className="text-muted-foreground mt-1">
            Manage your workforce directory and employee profiles
          </p>
        </div>
        <Button className="gradient-primary text-primary-foreground shadow-glow">
          <Plus className="w-4 h-4 mr-2" />
          Add Employee
        </Button>
      </motion.div>

      {/* Filters */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex flex-col md:flex-row gap-4 mb-6"
      >
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search employees..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex gap-2">
          {departments.map((dept) => (
            <Button
              key={dept}
              variant={selectedDepartment === dept ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedDepartment(dept)}
              className="capitalize"
            >
              {dept === "all" ? "All" : dept}
            </Button>
          ))}
        </div>
      </motion.div>

      {/* Employee Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <AnimatePresence mode="popLayout">
          {filteredEmployees.map((employee, index) => (
            <motion.div
              key={employee.id}
              layout
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.3, delay: index * 0.05 }}
              whileHover={{ y: -4 }}
              onClick={() => navigate(`/employees/${employee.id}`)}
              className="bg-card rounded-xl p-6 shadow-card hover:shadow-card-hover border border-border/50 transition-all cursor-pointer group"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold">
                    {employee.avatar}
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors">
                      {employee.name}
                    </h3>
                    <p className="text-sm text-muted-foreground">{employee.designation}</p>
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <MoreHorizontal className="w-4 h-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={(e) => { e.stopPropagation(); navigate(`/employees/${employee.id}`); }}>View Profile</DropdownMenuItem>
                    <DropdownMenuItem onClick={(e) => e.stopPropagation()}>Edit</DropdownMenuItem>
                    <DropdownMenuItem>View Schedule</DropdownMenuItem>
                    <DropdownMenuItem className="text-destructive">Deactivate</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <div className="space-y-2 mb-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Mail className="w-4 h-4" />
                  <span className="truncate">{employee.email}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Phone className="w-4 h-4" />
                  <span>{employee.phone}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <MapPin className="w-4 h-4" />
                  <span>{employee.location}</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-border">
                <Badge variant="secondary">{employee.department}</Badge>
                <Badge
                  variant={
                    employee.status === "active"
                      ? "default"
                      : employee.status === "on-leave"
                      ? "secondary"
                      : "destructive"
                  }
                  className={
                    employee.status === "active"
                      ? "bg-success/10 text-success hover:bg-success/20"
                      : employee.status === "on-leave"
                      ? "bg-warning/10 text-warning hover:bg-warning/20"
                      : ""
                  }
                >
                  {employee.status === "active"
                    ? "Active"
                    : employee.status === "on-leave"
                    ? "On Leave"
                    : "Inactive"}
                </Badge>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {filteredEmployees.length === 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center py-12"
        >
          <p className="text-muted-foreground">No employees found matching your criteria.</p>
        </motion.div>
      )}
    </MainLayout>
  );
};

export default Employees;
