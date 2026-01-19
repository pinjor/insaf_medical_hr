import { useState } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Plus, Clock, Users } from "lucide-react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const shiftTemplates = [
  { id: 1, name: "Morning", time: "06:00 - 14:00", color: "bg-primary" },
  { id: 2, name: "Day", time: "09:00 - 17:00", color: "bg-secondary" },
  { id: 3, name: "Evening", time: "14:00 - 22:00", color: "bg-warning" },
  { id: 4, name: "Night", time: "22:00 - 06:00", color: "bg-info" },
];

const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const generateCalendarDays = () => {
  const days = [];
  for (let i = 0; i < 7; i++) {
    const date = new Date();
    date.setDate(date.getDate() - date.getDay() + 1 + i);
    days.push({
      day: weekDays[i],
      date: date.getDate(),
      fullDate: date,
      isToday: new Date().toDateString() === date.toDateString(),
    });
  }
  return days;
};

const scheduleData = [
  { day: 0, shifts: [{ template: 0, employees: 8 }, { template: 1, employees: 15 }] },
  { day: 1, shifts: [{ template: 0, employees: 10 }, { template: 1, employees: 18 }, { template: 2, employees: 6 }] },
  { day: 2, shifts: [{ template: 1, employees: 20 }, { template: 2, employees: 8 }] },
  { day: 3, shifts: [{ template: 0, employees: 9 }, { template: 1, employees: 17 }, { template: 3, employees: 4 }] },
  { day: 4, shifts: [{ template: 1, employees: 22 }, { template: 2, employees: 7 }] },
  { day: 5, shifts: [{ template: 0, employees: 5 }] },
  { day: 6, shifts: [{ template: 3, employees: 3 }] },
];

const Shifts = () => {
  const [currentWeek] = useState(new Date());
  const calendarDays = generateCalendarDays();

  return (
    <MainLayout>
      {/* Page Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8"
      >
        <div>
          <h1 className="text-2xl font-bold text-foreground">Shifts & Roster</h1>
          <p className="text-muted-foreground mt-1">
            Manage shift templates and employee schedules
          </p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline">
            <Clock className="w-4 h-4 mr-2" />
            New Template
          </Button>
          <Button className="gradient-primary text-primary-foreground shadow-glow">
            <Plus className="w-4 h-4 mr-2" />
            Assign Shifts
          </Button>
        </div>
      </motion.div>

      {/* Shift Templates */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8"
      >
        {shiftTemplates.map((template, index) => (
          <motion.div
            key={template.id}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 + index * 0.05 }}
            whileHover={{ scale: 1.02 }}
            className="bg-card rounded-xl p-4 shadow-card border border-border/50 cursor-pointer group"
          >
            <div className="flex items-center gap-3">
              <div className={cn("w-3 h-3 rounded-full", template.color)} />
              <div>
                <h3 className="font-medium text-foreground group-hover:text-primary transition-colors">
                  {template.name} Shift
                </h3>
                <p className="text-sm text-muted-foreground">{template.time}</p>
              </div>
            </div>
          </motion.div>
        ))}
      </motion.div>

      {/* Calendar Navigation */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="bg-card rounded-xl p-6 shadow-card border border-border/50"
      >
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon">
              <ChevronLeft className="w-5 h-5" />
            </Button>
            <h3 className="text-lg font-semibold text-foreground">
              {currentWeek.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            </h3>
            <Button variant="ghost" size="icon">
              <ChevronRight className="w-5 h-5" />
            </Button>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm">
              Week
            </Button>
            <Button variant="ghost" size="sm">
              Month
            </Button>
          </div>
        </div>

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 gap-4">
          {/* Day Headers */}
          {calendarDays.map((day, index) => (
            <motion.div
              key={day.day}
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 + index * 0.05 }}
              className={cn(
                "text-center p-3 rounded-lg",
                day.isToday ? "bg-primary text-primary-foreground" : "bg-muted/30"
              )}
            >
              <p className="text-xs font-medium opacity-70">{day.day}</p>
              <p className="text-lg font-bold">{day.date}</p>
            </motion.div>
          ))}

          {/* Shift Slots */}
          {scheduleData.map((dayData, dayIndex) => (
            <motion.div
              key={dayIndex}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 + dayIndex * 0.05 }}
              className="space-y-2 min-h-[120px]"
            >
              {dayData.shifts.map((shift, shiftIndex) => (
                <motion.div
                  key={shiftIndex}
                  whileHover={{ scale: 1.02 }}
                  className={cn(
                    "p-2 rounded-lg text-xs cursor-pointer transition-all",
                    shiftTemplates[shift.template].color,
                    "text-primary-foreground"
                  )}
                >
                  <p className="font-medium">{shiftTemplates[shift.template].name}</p>
                  <div className="flex items-center gap-1 mt-1 opacity-80">
                    <Users className="w-3 h-3" />
                    <span>{shift.employees}</span>
                  </div>
                </motion.div>
              ))}
              {dayData.shifts.length === 0 && (
                <div className="h-full flex items-center justify-center border-2 border-dashed border-border rounded-lg">
                  <Plus className="w-4 h-4 text-muted-foreground" />
                </div>
              )}
            </motion.div>
          ))}
        </div>
      </motion.div>
    </MainLayout>
  );
};

export default Shifts;
