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

interface ShiftInfo {
  name: string;
  startTime: string;
  endTime: string;
  status: "upcoming" | "active" | "ended";
}

interface PunchRecord {
  type: "in" | "out";
  time: Date;
  location?: {
    latitude: number;
    longitude: number;
    address?: string;
  };
}

// Mock shift data - in real app, this would come from API
const shifts: ShiftInfo[] = [
  { name: "Morning Shift", startTime: "06:00", endTime: "14:00", status: "ended" },
  { name: "Day Shift", startTime: "09:00", endTime: "17:00", status: "active" },
  { name: "Evening Shift", startTime: "14:00", endTime: "22:00", status: "upcoming" },
  { name: "Night Shift", startTime: "22:00", endTime: "06:00", status: "upcoming" },
];

const detectCurrentShift = (): ShiftInfo | null => {
  const now = new Date();
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();
  const currentTime = currentHour * 60 + currentMinute;

  for (const shift of shifts) {
    const [startHour, startMin] = shift.startTime.split(":").map(Number);
    const [endHour, endMin] = shift.endTime.split(":").map(Number);
    
    const startTime = startHour * 60 + startMin;
    let endTime = endHour * 60 + endMin;
    
    // Handle overnight shifts
    if (endTime < startTime) {
      if (currentTime >= startTime || currentTime < endTime) {
        return { ...shift, status: "active" };
      }
    } else if (currentTime >= startTime && currentTime < endTime) {
      return { ...shift, status: "active" };
    }
  }
  
  // Return the Day Shift as default for demo
  return shifts[1];
};

export const PunchClock = () => {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isPunchedIn, setIsPunchedIn] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [location, setLocation] = useState<GeolocationPosition | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [punchRecords, setPunchRecords] = useState<PunchRecord[]>([]);
  const [currentShift, setCurrentShift] = useState<ShiftInfo | null>(null);

  // Real-time clock
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Detect current shift
  useEffect(() => {
    const shift = detectCurrentShift();
    setCurrentShift(shift);
    
    // Update shift every minute
    const interval = setInterval(() => {
      setCurrentShift(detectCurrentShift());
    }, 60000);
    
    return () => clearInterval(interval);
  }, []);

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
    setIsLoading(true);
    
    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 1500));
    
    const newRecord: PunchRecord = {
      type: isPunchedIn ? "out" : "in",
      time: new Date(),
      location: location
        ? {
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
          }
        : undefined,
    };
    
    setPunchRecords((prev) => [...prev, newRecord]);
    setIsPunchedIn(!isPunchedIn);
    setIsLoading(false);
    
    toast.success(
      isPunchedIn ? "Successfully punched out!" : "Successfully punched in!",
      {
        description: `Time: ${currentTime.toLocaleTimeString()}`,
      }
    );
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

  const lastPunchIn = punchRecords.filter((r) => r.type === "in").pop();
  const totalWorkedMs = lastPunchIn
    ? currentTime.getTime() - lastPunchIn.time.getTime()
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
            disabled={isLoading || locationLoading}
            className={cn(
              "w-full h-14 text-lg font-semibold transition-all duration-300",
              isPunchedIn
                ? "bg-destructive hover:bg-destructive/90"
                : "bg-success hover:bg-success/90"
            )}
          >
            {isLoading ? (
              <Loader2 className="w-5 h-5 animate-spin mr-2" />
            ) : isPunchedIn ? (
              <LogOut className="w-5 h-5 mr-2" />
            ) : (
              <LogIn className="w-5 h-5 mr-2" />
            )}
            {isLoading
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
              {punchRecords.map((record, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/30"
                >
                  <div className="flex items-center gap-2">
                    {record.type === "in" ? (
                      <LogIn className="w-4 h-4 text-success" />
                    ) : (
                      <LogOut className="w-4 h-4 text-destructive" />
                    )}
                    <span className="text-sm font-medium text-foreground">
                      {record.type === "in" ? "Punch In" : "Punch Out"}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    {record.location && (
                      <MapPin className="w-3 h-3 text-muted-foreground" />
                    )}
                    <span className="text-sm text-muted-foreground font-mono">
                      {record.time.toLocaleTimeString("en-US", {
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
