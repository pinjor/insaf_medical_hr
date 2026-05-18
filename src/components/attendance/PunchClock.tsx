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
import { useTranslation } from "react-i18next";
import { appTodayDateString } from "@/lib/app-timezone";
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
  const { t } = useTranslation();
  const { data: currentEmployee } = useCurrentEmployee();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isPunchedIn, setIsPunchedIn] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [location, setLocation] = useState<GeolocationPosition | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [placeName, setPlaceName] = useState<string | null>(null);
  const [showFullLocation, setShowFullLocation] = useState(false);
  const [currentShift, setCurrentShift] = useState<ShiftInfo | null>(null);
  
  const today = appTodayDateString();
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
  }, [t]);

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
      setLocationError(t("punchClock.geoNotSupported"));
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
            setLocationError(t("punchClock.locationPermissionDenied"));
            break;
          case error.POSITION_UNAVAILABLE:
            setLocationError(t("punchClock.locationUnavailable"));
            break;
          case error.TIMEOUT:
            setLocationError(t("punchClock.locationTimedOut"));
            break;
          default:
            setLocationError(t("punchClock.unknownLocationError"));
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

    // Also start watching for changes to keep coordinates fresh
    let watchId: number | null = null;
    if (navigator.geolocation) {
      watchId = navigator.geolocation.watchPosition(
        (pos) => setLocation(pos),
        () => {}, // ignore errors here; one-off handler above already reports
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
      );
    }
    return () => {
      if (watchId !== null && navigator.geolocation?.clearWatch) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [getLocation]);

  // Reverse geocode coordinates → human-readable place (OpenStreetMap Nominatim)
  useEffect(() => {
    const fetchPlace = async () => {
      try {
        if (!location?.coords) {
          setPlaceName(null);
          return;
        }
        const { latitude, longitude } = location.coords;
        // Nominatim usage: include a descriptive User-Agent
        const controller = new AbortController();
        const id = setTimeout(() => controller.abort(), 8000);
        const resp = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`,
          {
            headers: {
              "User-Agent": "Innovasi-HRM/1.0 (reverse-geocode; contact admin)",
              "Accept": "application/json",
            },
            signal: controller.signal,
          }
        );
        clearTimeout(id);
        if (!resp.ok) {
          setPlaceName(null);
          return;
        }
        const data = await resp.json();
        // Build a more specific label: road/house + area + city + state + country
        const a = (data.address || {}) as Record<string, string | undefined>;
        const line1 = [a.house_number, a.road || a.pedestrian || a.footway || a.cycleway]
          .filter(Boolean)
          .join(" ");
        const area = a.neighbourhood || a.suburb || a.quarter || a.hamlet || a.locality;
        const city = a.city || a.town || a.village || a.municipality || a.county;
        const admin = a.state_district || a.state;
        const country = a.country_code ? a.country?.replace(/,? People's Republic/i, "") : a.country;
        const line2Parts = [area, city, admin, a.postcode].filter(Boolean);
        const candidate = [line1 || area, ...line2Parts, country].filter(Boolean).join(", ");
        const label = candidate || (data.display_name as string | undefined);
        setPlaceName(label ? String(label) : null);
      } catch {
        setPlaceName(null);
      }
    };
    // Debounce to avoid spamming service on slight GPS changes
    const t = setTimeout(fetchPlace, 500);
    return () => clearTimeout(t);
  }, [location]);

  const handlePunch = async () => {
    if (!currentEmployee?.id) {
      toast.error(t("attendanceToast.employeeRecordNotFound"));
      return;
    }

    // Check if employee is active
    if (currentEmployee.status !== "active") {
      toast.error(t("attendanceToast.employeeInactive"));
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

  const locationLabel = placeName || (location ? `${location.coords.latitude.toFixed(4)}, ${location.coords.longitude.toFixed(4)}` : "");
  const isLongLocation = locationLabel.length > 52;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="bg-card rounded-xl shadow-card border border-border/50 overflow-hidden"
    >
      {/* Header */}
      <div className="bg-gradient-to-r from-primary to-primary/80 p-4 sm:p-6 text-primary-foreground">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-lg font-semibold">{t("punchClock.title")}</h3>
            <p className="text-primary-foreground/80 text-sm mt-1 break-words">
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
              {isPunchedIn ? t("punchClock.clockedIn") : t("punchClock.clockedOut")}
            </Badge>
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-6">
        {/* Real-time Clock Display */}
        <motion.div
          key={currentTime.getSeconds()}
          initial={{ scale: 0.98 }}
          animate={{ scale: 1 }}
          className="text-center mb-6"
        >
          <div className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground font-mono tracking-wider break-all">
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
              <div className="flex flex-col sm:flex-row sm:items-center justify-center gap-2 sm:gap-3 p-3 rounded-lg bg-primary/5 border border-primary/20 text-center sm:text-left">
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
                    ? t("punchClock.shiftActive")
                    : currentShift.status === "upcoming"
                    ? t("punchClock.shiftUpcoming")
                    : t("punchClock.shiftEnded")}
                </Badge>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* GPS Location */}
        <div className="mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3 rounded-lg bg-muted/50">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">{t("punchClock.location")}:</span>
            </div>
            {locationLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" />
                {t("punchClock.detecting")}
              </div>
            ) : locationError ? (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm text-destructive break-words">{locationError}</span>
                <Button variant="ghost" size="sm" onClick={getLocation}>
                  {t("common.retry")}
                </Button>
              </div>
            ) : location ? (
              <div className="flex items-center gap-3 text-sm flex-wrap">
                <span className="flex items-center gap-2 text-success min-w-0">
                  <CheckCircle2 className="w-4 h-4" />
                  <span className={cn("break-words", !showFullLocation && isLongLocation && "line-clamp-1")}>
                    {locationLabel}
                  </span>
                </span>
                {isLongLocation && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => setShowFullLocation((prev) => !prev)}
                  >
                    {showFullLocation ? t("common.showLess") : t("common.showMore")}
                  </Button>
                )}
                <span className="text-muted-foreground">
                  ±{Math.round(location.coords.accuracy)}m
                </span>
                <span className="text-muted-foreground">
                  {new Date(location.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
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
                <p className="text-sm text-muted-foreground mb-1">{t("punchClock.timeWorkedToday")}</p>
                <p className="text-xl sm:text-2xl font-bold text-foreground">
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
              "w-full h-12 sm:h-14 text-base sm:text-lg font-semibold transition-all duration-300",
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
              ? t("punchClock.processing")
              : isPunchedIn
              ? t("punchClock.punchOut")
              : t("punchClock.punchIn")}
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
              {t("punchClock.todaysRecords")}
            </h4>
            <div className="space-y-2">
              {punchRecords.map((record) => (
                <motion.div
                  key={record.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex items-center justify-between gap-2 p-3 rounded-lg bg-muted/30"
                >
                  <div className="flex items-center gap-2">
                    {record.punch_type === "in" ? (
                      <LogIn className="w-4 h-4 text-success" />
                    ) : (
                      <LogOut className="w-4 h-4 text-destructive" />
                    )}
                    <span className="text-sm font-medium text-foreground">
                      {record.punch_type === "in" ? t("punchClock.punchIn") : t("punchClock.punchOut")}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 sm:gap-3 flex-wrap justify-end">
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
              {t("punchClock.locationWarning")}
            </p>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
};
