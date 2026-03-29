import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Clock, 
  MapPin, 
  CheckCircle2, 
  LogIn, 
  LogOut, 
  Loader2,
  AlertCircle,
  Briefcase
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useClockIn, useClockOut, usePunchRecords } from "@/hooks/useAttendance";
import { 
  useEmployeeShifts, 
  useShiftTemplates 
} from "@/hooks/useShifts";

interface ShiftInfo {
  name: string;
  startTime: string;
  endTime: string;
  status: "upcoming" | "active" | "ended";
}


// Real shift data from API

export const PunchClock = () => {
  const { data: currentEmployee } = useCurrentEmployee();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isPunchedIn, setIsPunchedIn] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [location, setLocation] = useState<GeolocationPosition | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [currentShift, setCurrentShift] = useState<ShiftInfo | null>(null);
  
  const today = new Date().toISOString().split("T")[0];
  const { data: punchRecords = [] } = usePunchRecords(currentEmployee?.id || "", today);
  const clockInMutation = useClockIn();
  const clockOutMutation = useClockOut();
  
  // Get today's shift for current employee
  const { data: todayShifts = [] } = useEmployeeShifts(
    currentEmployee?.id || "",
    today,
    today
  );
  const { data: templates = [] } = useShiftTemplates();
  
  // Detect current shift from real data
  const detectCurrentShift = useCallback((): ShiftInfo | null => {
    if (todayShifts.length === 0 || templates.length === 0) return null;
    
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    const currentTime = currentHour * 60 + currentMinute;
    
    // Find today's shift
    const todayShift = todayShifts[0];
    const template = templates.find(t => t.id === todayShift.shift_template_id);
    if (!template) return null;
    
    const [startHour, startMin] = template.start_time.split(":").map(Number);
    const [endHour, endMin] = template.end_time.split(":").map(Number);
    
    const startTime = startHour * 60 + startMin;
    let endTime = endHour * 60 + endMin;
    
    // Handle overnight shifts
    if (endTime < startTime) {
      endTime += 24 * 60; // Add 24 hours for overnight
    }
    
    let status: "upcoming" | "active" | "ended" = "upcoming";
    if (endTime < startTime) {
      // Overnight shift
      if (currentTime >= startTime || currentTime < (endTime % (24 * 60))) {
        status = "active";
      } else if (currentTime < startTime) {
        status = "upcoming";
      } else {
        status = "ended";
      }
    } else {
      // Regular shift
      if (currentTime >= startTime && currentTime < endTime) {
        status = "active";
      } else if (currentTime < startTime) {
        status = "upcoming";
      } else {
        status = "ended";
      }
    }
    
    return {
      name: template.name,
      startTime: template.start_time,
      endTime: template.end_time,
      status,
    };
  }, [todayShifts, templates]);

  // Check if user is punched in based on today's records
  useEffect(() => {
    if (punchRecords.length > 0) {
      const lastPunch = punchRecords[0]; // Most recent
      const isIn = lastPunch.punch_type === "in";
      setIsPunchedIn(isIn);
    }
  }, [punchRecords]);

  // Real-time clock
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Detect current shift from real data
  useEffect(() => {
    if (todayShifts.length > 0 && templates.length > 0) {
      const shift = detectCurrentShift();
      setCurrentShift(shift);
    }
    
    // Update shift every minute
    const interval = setInterval(() => {
      if (todayShifts.length > 0 && templates.length > 0) {
        const shift = detectCurrentShift();
        setCurrentShift(shift);
      }
    }, 60000);
    
    return () => clearInterval(interval);
  }, [todayShifts, templates, detectCurrentShift]);

  // Get GPS location
  const getLocation = useCallback(() => {
    setLocationLoading(true);
    setLocationError(null);

    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported by your browser");
      setLocationLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation(position);
        setLocationLoading(false);
      },
      (error) => {
        switch (error.code) {
          case error.PERMISSION_DENIED:
            setLocationError("Location permission denied");
            break;
          case error.POSITION_UNAVAILABLE:
            setLocationError("Location unavailable");
            break;
          case error.TIMEOUT:
            setLocationError("Location request timed out");
            break;
          default:
            setLocationError("An unknown error occurred");
        }
        setLocationLoading(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  }, []);

  // Auto-fetch location on mount
  useEffect(() => {
    getLocation();
  }, [getLocation]);

  const handlePunch = async () => {
    if (!currentEmployee?.id) {
      toast.error("Employee record not found. Please contact administrator.");
      return;
    }

    // Check if employee is active
    if (currentEmployee.status !== "active") {
      toast.error("Cannot clock in/out. Your employee account is not active. Please contact administrator.");
      return;
    }

    const latitude = location?.coords.latitude;
    const longitude = location?.coords.longitude;

    try {
      if (isPunchedIn) {
        await clockOutMutation.mutateAsync({
          employeeId: currentEmployee.id,
          latitude,
          longitude,
        });
      } else {
        await clockInMutation.mutateAsync({
          employeeId: currentEmployee.id,
          latitude,
          longitude,
        });
      }
    } catch (error: any) {
      // Error is handled by the mutation, but log for debugging
      console.error("Punch error:", error);
      // The mutation's onError will show the toast, so we don't need to show it here
    }
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const lastPunchIn = punchRecords.find((r) => r.punch_type === "in");
  const totalWorkedMs = lastPunchIn && isPunchedIn
    ? currentTime.getTime() - new Date(lastPunchIn.punch_time).getTime()
    : 0;
  const workedHours = Math.floor(totalWorkedMs / (1000 * 60 * 60));
  const workedMinutes = Math.floor((totalWorkedMs % (1000 * 60 * 60)) / (1000 * 60));

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="bg-card rounded-xl shadow-card border border-border/50 overflow-hidden"
    >
      {/* Header */}
      <div className="bg-gradient-to-r from-primary to-primary/80 p-6 text-primary-foreground">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold">Punch Clock</h3>
            <p className="text-primary-foreground/80 text-sm mt-1">
              {formatDate(currentTime)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant="secondary"
              className={cn(
                "text-xs",
                isPunchedIn
                  ? "bg-success/20 text-success border-success/30"
                  : "bg-muted/20 text-primary-foreground/70"
              )}
            >
              {isPunchedIn ? "Clocked In" : "Clocked Out"}
            </Badge>
          </div>
        </div>
      </div>

      <div className="p-6">
        {/* Real-time Clock Display */}
        <motion.div
          key={currentTime.getSeconds()}
          initial={{ scale: 0.98 }}
          animate={{ scale: 1 }}
          className="text-center mb-6"
        >
          <div className="text-5xl font-bold text-foreground font-mono tracking-wider">
            {formatTime(currentTime)}
          </div>
        </motion.div>

        {/* Shift Detection */}
        <AnimatePresence mode="wait">
          {currentShift && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="mb-6"
            >
              <div className="flex items-center justify-center gap-3 p-3 rounded-lg bg-primary/5 border border-primary/20">
                <Briefcase className="w-4 h-4 text-primary" />
                <span className="text-sm font-medium text-foreground">
                  {currentShift.name}
                </span>
                <span className="text-sm text-muted-foreground">
                  ({currentShift.startTime} - {currentShift.endTime})
                </span>
                <Badge
                  variant="outline"
                  className={cn(
                    "text-xs",
                    currentShift.status === "active"
                      ? "border-success text-success"
                      : currentShift.status === "upcoming"
                      ? "border-info text-info"
                      : "border-muted-foreground text-muted-foreground"
                  )}
                >
                  {currentShift.status === "active"
                    ? "Active"
                    : currentShift.status === "upcoming"
                    ? "Upcoming"
                    : "Ended"}
                </Badge>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* GPS Location */}
        <div className="mb-6">
          <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Location:</span>
            </div>
            {locationLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" />
                Detecting...
              </div>
            ) : locationError ? (
              <div className="flex items-center gap-2">
                <span className="text-sm text-destructive">{locationError}</span>
                <Button variant="ghost" size="sm" onClick={getLocation}>
                  Retry
                </Button>
              </div>
            ) : location ? (
              <div className="flex items-center gap-2 text-sm text-success">
                <CheckCircle2 className="w-4 h-4" />
                {location.coords.latitude.toFixed(4)}, {location.coords.longitude.toFixed(4)}
              </div>
            ) : null}
          </div>
        </div>

        {/* Worked Time (when punched in) */}
        <AnimatePresence>
          {isPunchedIn && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="mb-6"
            >
              <div className="p-4 rounded-lg bg-success/5 border border-success/20 text-center">
                <p className="text-sm text-muted-foreground mb-1">Time Worked Today</p>
                <p className="text-2xl font-bold text-foreground">
                  {workedHours}h {workedMinutes}m
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Punch Button */}
        <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
          <Button
            onClick={handlePunch}
            disabled={clockInMutation.isPending || clockOutMutation.isPending || locationLoading || !currentEmployee}
            className={cn(
              "w-full h-14 text-lg font-semibold transition-all duration-300",
              isPunchedIn
                ? "bg-destructive hover:bg-destructive/90"
                : "bg-success hover:bg-success/90"
            )}
          >
            {(clockInMutation.isPending || clockOutMutation.isPending) ? (
              <Loader2 className="w-5 h-5 animate-spin mr-2" />
            ) : isPunchedIn ? (
              <LogOut className="w-5 h-5 mr-2" />
            ) : (
              <LogIn className="w-5 h-5 mr-2" />
            )}
            {(clockInMutation.isPending || clockOutMutation.isPending)
              ? "Processing..."
              : isPunchedIn
              ? "Punch Out"
              : "Punch In"}
          </Button>
        </motion.div>

        {/* Today's Punch Records */}
        {punchRecords.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-6"
          >
            <h4 className="text-sm font-medium text-foreground mb-3">
              Today's Records
            </h4>
            <div className="space-y-2">
              {punchRecords.map((record) => (
                <motion.div
                  key={record.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/30"
                >
                  <div className="flex items-center gap-2">
                    {record.punch_type === "in" ? (
                      <LogIn className="w-4 h-4 text-success" />
                    ) : (
                      <LogOut className="w-4 h-4 text-destructive" />
                    )}
                    <span className="text-sm font-medium text-foreground">
                      {record.punch_type === "in" ? "Punch In" : "Punch Out"}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    {(record.location_latitude && record.location_longitude) && (
                      <MapPin className="w-3 h-3 text-muted-foreground" />
                    )}
                    <span className="text-sm text-muted-foreground font-mono">
                      {new Date(record.punch_time).toLocaleTimeString("en-US", {
                        hour: "2-digit",
                        minute: "2-digit",
                        hour12: true,
                      })}
                    </span>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Location Warning */}
        {!location && !locationLoading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-4 flex items-start gap-2 p-3 rounded-lg bg-warning/5 border border-warning/20"
          >
            <AlertCircle className="w-4 h-4 text-warning flex-shrink-0 mt-0.5" />
            <p className="text-xs text-muted-foreground">
              Location tracking is recommended for accurate attendance records.
              Please enable location access for full functionality.
            </p>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
};
