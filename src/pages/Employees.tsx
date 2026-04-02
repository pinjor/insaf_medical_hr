import { useState, useMemo, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Plus, Filter, MoreHorizontal, Mail, Phone, MapPin, Loader2, Edit, Calendar, Trash2, List, Grid3x3, User, ArrowUpDown, ChevronLeft, ChevronRight, Mic, MicOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useEmployees, useDeleteEmployee, useUpdateEmployee } from "@/hooks/useEmployees";
import { AddEmployeeDialog } from "@/components/employees/AddEmployeeDialog";
import { EditEmployeeDialog } from "@/components/employees/EditEmployeeDialog";
import { useRole } from "@/hooks/useRole";
import { useConfirmDialog } from "@/hooks/useConfirmDialog";
import { useTranslation } from "react-i18next";

type ViewMode = "grid" | "list";

type SortOption = "alphabetical" | "recent";

const Employees = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [hasSpeech, setHasSpeech] = useState(false);
  const recognitionRef = useRef<any>(null);
  const [selectedDepartment, setSelectedDepartment] = useState("all");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [sortOption, setSortOption] = useState<SortOption>("alphabetical");
  const [newlyAddedIds, setNewlyAddedIds] = useState<Set<string>>(new Set());
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(12);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<any>(null);
  const { data: employees = [], isLoading, error } = useEmployees();
  const deleteEmployee = useDeleteEmployee();
  const { isAdmin, hasPermission } = useRole();
  const { confirm, Dialog } = useConfirmDialog();

  // If user gets 403, they shouldn't be on this page - redirect handled by RoleProtectedRoute
  // But handle gracefully in case of race condition
  useEffect(() => {
    if (error && (error as any)?.status === 403) {
      // RoleProtectedRoute should handle this, but just in case
      console.warn("Access denied to employees list - user should be redirected");
    }
  }, [error]);

  // Setup Web Speech API (admin only)
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition && isAdmin) {
      setHasSpeech(true);
      const rec = new SpeechRecognition();
      rec.lang = "en-US";
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.onresult = (e: any) => {
        let transcript = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          transcript += e.results[i][0].transcript;
        }
        setSearchQuery(transcript.trim());
      };
      rec.onerror = () => setIsListening(false);
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
    } else {
      setHasSpeech(false);
    }
    return () => {
      try {
        recognitionRef.current?.stop?.();
      } catch {}
    };
  }, [isAdmin]);

  const toggleVoice = () => {
    if (!hasSpeech) return;
    const rec = recognitionRef.current;
    if (!rec) return;
    if (!isListening) {
      try {
        setIsListening(true);
        rec.start();
      } catch {
        setIsListening(false);
      }
    } else {
      try {
        rec.stop();
      } finally {
        setIsListening(false);
      }
    }
  };

  const filteredEmployees = useMemo(() => {
    if (!employees || employees.length === 0) return [];
    
    let filtered = employees.filter((employee) => {
      const matchesSearch =
        employee.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        employee.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        employee.department?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesDepartment =
        selectedDepartment === "all" || employee.department === selectedDepartment;
      return matchesSearch && matchesDepartment;
    });

    // Sort employees
    if (sortOption === "recent") {
      // Sort by created_at descending (newest first)
      filtered = [...filtered].sort((a, b) => {
        const dateA = new Date(a.created_at).getTime();
        const dateB = new Date(b.created_at).getTime();
        return dateB - dateA;
      });
    } else {
      // Alphabetical sort (default)
      // If there are newly added employees, show them first, then sort alphabetically
      const newlyAdded = filtered.filter(emp => newlyAddedIds.has(emp.id));
      const others = filtered.filter(emp => !newlyAddedIds.has(emp.id));
      
      newlyAdded.sort((a, b) => 
        (a.full_name || "").localeCompare(b.full_name || "")
      );
      others.sort((a, b) => 
        (a.full_name || "").localeCompare(b.full_name || "")
      );
      
      filtered = [...newlyAdded, ...others];
    }

    return filtered;
  }, [employees, searchQuery, selectedDepartment, sortOption, newlyAddedIds]);

  // Pagination calculations
  const totalEmployees = filteredEmployees.length;
  const totalPages = Math.ceil(totalEmployees / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedEmployees = filteredEmployees.slice(startIndex, endIndex);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedDepartment, sortOption]);

  const departments = useMemo(() => {
    // Only show departments that currently have employees
    const depts = employees
      .map((e) => e.department)
      .filter((d): d is string => !!d);
    const uniqueDepts = Array.from(new Set(depts)).sort();
    return ["all", ...uniqueDepts];
  }, [employees]);

  const handleDelete = async (id: string, name: string) => {
    confirm(
      t("common.confirmDeleteEmployee", { name }),
      async () => {
        try {
          await deleteEmployee.mutateAsync(id);
        } catch (error) {
          // Error handled by mutation
        }
      },
      {
        title: t("common.confirmDeleteTitle"),
        confirmText: t("common.delete"),
        cancelText: t("confirm.cancel"),
        type: "delete",
        variant: "destructive",
      }
    );
  };

  if (error) {
    return (
      <>
        <div className="text-center py-12">
          <p className="text-destructive">{t("common.errorLoading", { message: (error as Error).message })}</p>
        </div>
      </>
    );
  }

  return (
    <>
      <Dialog />
      {/* Page Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8"
      >
        <div>
          <h1 className="text-2xl font-bold text-foreground">{t("employeesPage.title")}</h1>
          <p className="text-muted-foreground mt-1">
            {t("employeesPage.subtitle")}
          </p>
        </div>
        <Button 
          className="gradient-primary text-primary-foreground shadow-glow w-full sm:w-auto"
          onClick={() => setAddDialogOpen(true)}
        >
          <Plus className="w-4 h-4 mr-2" />
          {t("employeesPage.addEmployee")}
        </Button>
      </motion.div>

      {/* Filters */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex flex-col gap-4 mb-6"
      >
        {/* Search Bar + Voice (Admin) */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none z-10" />
          <Input
            placeholder={t("employeesPage.searchPlaceholder")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={isAdmin && hasSpeech ? "pl-10 pr-12" : "pl-10"}
          />
          {isAdmin && hasSpeech && (
            <button
              type="button"
              onClick={toggleVoice}
              aria-label={isListening ? t("common.voiceSearchStop") : t("common.voiceSearchStart")}
              className={`absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-md border flex items-center justify-center transition-colors ${isListening ? "bg-destructive text-destructive-foreground border-destructive" : "bg-muted/40 text-foreground border-border hover:bg-muted"}`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* Filter Controls */}
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
          {/* Department Filter - Scrollable */}
          <div className="flex-1 w-full sm:w-auto min-w-0">
            <div className="flex items-center gap-2 overflow-x-auto pb-2 -mx-1 px-1 scrollbar-thin scrollbar-thumb-muted-foreground/30 scrollbar-track-transparent hover:scrollbar-thumb-muted-foreground/50">
              {departments.map((dept) => (
                <Button
                  key={dept}
                  variant={selectedDepartment === dept ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSelectedDepartment(dept)}
                  className="capitalize whitespace-nowrap flex-shrink-0"
                >
                  {dept === "all" ? t("common.all") : dept}
                </Button>
              ))}
            </div>
          </div>

          {/* Sort and View Controls */}
          <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
            <div className="flex items-center gap-1 border rounded-lg p-1 bg-muted/30">
              <Button
                variant={sortOption === "alphabetical" ? "default" : "ghost"}
                size="sm"
                onClick={() => {
                  setSortOption("alphabetical");
                  setNewlyAddedIds(new Set()); // Clear newly added when switching to alphabetical
                }}
                className="h-8 px-3 text-xs"
                title={t("common.sortAlphabetical")}
              >
                <ArrowUpDown className="w-3 h-3 mr-1" />
                {t("common.sortAZ")}
              </Button>
              <Button
                variant={sortOption === "recent" ? "default" : "ghost"}
                size="sm"
                onClick={() => setSortOption("recent")}
                className="h-8 px-3 text-xs"
                title={t("common.sortRecent")}
              >
                <ArrowUpDown className="w-3 h-3 mr-1" />
                {t("common.recent")}
              </Button>
            </div>
            <div className="flex items-center gap-1 border rounded-lg p-1 bg-muted/30">
              <Button
                variant={viewMode === "grid" ? "default" : "ghost"}
                size="sm"
                onClick={() => setViewMode("grid")}
                className="h-8 w-8 p-0"
                title={t("common.gridView")}
              >
                <Grid3x3 className="w-4 h-4" />
              </Button>
              <Button
                variant={viewMode === "list" ? "default" : "ghost"}
                size="sm"
                onClick={() => setViewMode("list")}
                className="h-8 w-8 p-0"
                title={t("common.listView")}
              >
                <List className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Employee List/Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <AnimatePresence mode="popLayout">
            {paginatedEmployees.map((employee, index) => {
              const avatarInitials = employee.full_name?.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2) || "U";
              const avatarImage = employee.avatar;
              const isNewlyAdded = newlyAddedIds.has(employee.id);
              return (
                <motion.div
                  key={employee.id}
                  layout
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ duration: 0.3, delay: index * 0.05 }}
                  whileHover={{ y: -4 }}
                  onClick={() => navigate(`/employees/${employee.id}`)}
                  className={`bg-card rounded-xl p-4 sm:p-6 shadow-card hover:shadow-card-hover border transition-all cursor-pointer group ${
                    isNewlyAdded ? "border-primary/50 ring-2 ring-primary/20" : "border-border/50"
                  }`}
                >
                  {isNewlyAdded && (
                    <div className="mb-2">
                      <Badge className="bg-primary/10 text-primary border-primary/20">
                        {t("common.new")}
                      </Badge>
                    </div>
                  )}
                  <div className="mb-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold overflow-hidden flex-shrink-0">
                        {avatarImage && avatarImage.startsWith("data:image") ? (
                          <img
                            src={avatarImage}
                            alt={employee.full_name}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              const target = e.target as HTMLImageElement;
                              target.style.display = "none";
                              const parent = target.parentElement;
                              if (parent) {
                                parent.textContent = avatarInitials;
                              }
                            }}
                          />
                        ) : avatarImage ? (
                          <img
                            src={avatarImage}
                            alt={employee.full_name}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              const target = e.target as HTMLImageElement;
                              target.style.display = "none";
                              const parent = target.parentElement;
                              if (parent) {
                                parent.textContent = avatarInitials;
                              }
                            }}
                          />
                        ) : (
                          avatarInitials
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors break-words">
                          {employee.full_name}
                        </h3>
                        <p className="text-sm text-muted-foreground break-words">{employee.designation || t("common.designationFallback")}</p>
                      </div>
                    </div>
                    <div className="hidden sm:flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 hover:bg-primary/10"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/employees/${employee.id}`);
                        }}
                        title={t("common.viewProfile")}
                      >
                        <User className="w-4 h-4" />
                      </Button>
                      {isAdmin && (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 hover:bg-primary/10"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedEmployee(employee);
                              setEditDialogOpen(true);
                            }}
                            title={t("common.editEmployee")}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 hover:bg-destructive/10 hover:text-destructive"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(employee.id, employee.full_name || t("common.designationFallback"));
                            }}
                            title={t("common.deleteEmployee")}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </>
                      )}
                      {/* Schedule button hidden by request */}
                    </div>
                    </div>

                    <div className="sm:hidden mt-3 flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 hover:bg-primary/10"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/employees/${employee.id}`);
                        }}
                        title={t("common.viewProfile")}
                      >
                        <User className="w-4 h-4" />
                      </Button>
                      {isAdmin && (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 hover:bg-primary/10"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedEmployee(employee);
                              setEditDialogOpen(true);
                            }}
                            title={t("common.editEmployee")}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 hover:bg-destructive/10 hover:text-destructive"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(employee.id, employee.full_name || t("common.designationFallback"));
                            }}
                            title={t("common.deleteEmployee")}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2 mb-4">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Mail className="w-4 h-4" />
                      <span className="truncate">{employee.email}</span>
                    </div>
                    {employee.phone && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Phone className="w-4 h-4" />
                        <span className="break-all">{employee.phone}</span>
                      </div>
                    )}
                    {employee.location && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <MapPin className="w-4 h-4" />
                        <span className="break-words">{employee.location}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-border">
                    {employee.department && (
                      <Badge variant="secondary">{employee.department}</Badge>
                    )}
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
                        ? t("common.active")
                        : employee.status === "on-leave"
                        ? t("common.onLeave")
                        : t("common.inactive")}
                    </Badge>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      ) : (
        <div className="bg-gradient-to-br from-card via-card to-card/50 rounded-xl shadow-lg border-2 border-border/50 overflow-hidden">
          <div className="divide-y divide-border">
            <AnimatePresence mode="popLayout">
              {paginatedEmployees.map((employee, index) => {
                const avatarInitials = employee.full_name?.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2) || "U";
                const avatarImage = employee.avatar;
                const isNewlyAdded = newlyAddedIds.has(employee.id);
                return (
                  <motion.div
                    key={employee.id}
                    layout
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    transition={{ duration: 0.3, delay: index * 0.03 }}
                    onClick={() => navigate(`/employees/${employee.id}`)}
                    className={`p-4 hover:bg-muted/50 transition-colors cursor-pointer group ${
                      isNewlyAdded ? "bg-primary/5 border-l-4 border-l-primary" : ""
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold flex-shrink-0 overflow-hidden">
                        {avatarImage && avatarImage.startsWith("data:image") ? (
                          <img
                            src={avatarImage}
                            alt={employee.full_name}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              const target = e.target as HTMLImageElement;
                              target.style.display = "none";
                              const parent = target.parentElement;
                              if (parent) {
                                parent.textContent = avatarInitials;
                              }
                            }}
                          />
                        ) : avatarImage ? (
                          <img
                            src={avatarImage}
                            alt={employee.full_name}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              const target = e.target as HTMLImageElement;
                              target.style.display = "none";
                              const parent = target.parentElement;
                              if (parent) {
                                parent.textContent = avatarInitials;
                              }
                            }}
                          />
                        ) : (
                          avatarInitials
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-4 mb-1">
                          <div className="flex items-center gap-3 min-w-0">
                            <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                              {employee.full_name}
                            </h3>
                            {isNewlyAdded && (
                              <Badge className="bg-primary/10 text-primary border-primary/20 text-xs">
                                {t("common.new")}
                              </Badge>
                            )}
                            {employee.department && (
                              <Badge variant="secondary" className="text-xs flex-shrink-0">
                                {employee.department}
                              </Badge>
                            )}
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
                                  ? "bg-success/10 text-success hover:bg-success/20 text-xs flex-shrink-0"
                                  : employee.status === "on-leave"
                                  ? "bg-warning/10 text-warning hover:bg-warning/20 text-xs flex-shrink-0"
                                  : "text-xs flex-shrink-0"
                              }
                            >
                              {employee.status === "active"
                                ? t("common.active")
                                : employee.status === "on-leave"
                                ? t("common.onLeave")
                                : t("common.inactive")}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 hover:bg-primary/10"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/employees/${employee.id}`);
                              }}
                              title={t("common.viewProfile")}
                            >
                              <User className="w-4 h-4" />
                            </Button>
                            {isAdmin && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 hover:bg-primary/10"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedEmployee(employee);
                                    setEditDialogOpen(true);
                                  }}
                                  title={t("common.editEmployee")}
                                >
                                  <Edit className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 hover:bg-destructive/10 hover:text-destructive"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDelete(employee.id, employee.full_name || t("common.designationFallback"));
                                  }}
                                  title={t("common.deleteEmployee")}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 hover:bg-primary/10"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/shifts?employee=${employee.id}`);
                              }}
                              title={t("common.viewSchedule")}
                            >
                              <Calendar className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
                          <div className="flex items-center gap-2">
                            <Mail className="w-4 h-4" />
                            <span className="truncate">{employee.email}</span>
                          </div>
                          {employee.phone && (
                            <div className="flex items-center gap-2">
                              <Phone className="w-4 h-4" />
                              <span>{employee.phone}</span>
                            </div>
                          )}
                          {employee.location && (
                            <div className="flex items-center gap-2">
                              <MapPin className="w-4 h-4" />
                              <span>{employee.location}</span>
                            </div>
                          )}
                          {employee.designation && (
                            <span className="text-xs">{employee.designation}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      )}

      {totalEmployees === 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center py-12"
        >
          <p className="text-muted-foreground">{t("common.noEmployeesMatch")}</p>
        </motion.div>
      )}

      {/* Pagination and Count */}
      {totalEmployees > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mt-8 pt-6 border-t border-border"
        >
          {/* Left Side - Count and Items Per Page */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            {/* Count Display */}
            <div className="text-sm text-muted-foreground">
              {t("common.showing")}{" "}
              <span className="font-semibold text-foreground">{startIndex + 1}</span> {t("common.to")}{" "}
              <span className="font-semibold text-foreground">{Math.min(endIndex, totalEmployees)}</span> {t("common.of")}{" "}
              <span className="font-semibold text-foreground">{totalEmployees}</span>{" "}
              {totalEmployees === 1 ? t("common.employee_one") : t("common.employee_other")}
            </div>

            {/* Items Per Page Selector */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm text-muted-foreground">{t("common.show")}:</span>
              <Select
                value={itemsPerPage.toString()}
                onValueChange={(value) => {
                  setItemsPerPage(Number(value));
                  setCurrentPage(1);
                }}
              >
                <SelectTrigger className="h-8 w-[110px] text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="6">{t("common.perPage", { n: 6 })}</SelectItem>
                  <SelectItem value="12">{t("common.perPage", { n: 12 })}</SelectItem>
                  <SelectItem value="24">{t("common.perPage", { n: 24 })}</SelectItem>
                  <SelectItem value="48">{t("common.perPage", { n: 48 })}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Right Side - Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="gap-1"
              >
                <ChevronLeft className="h-4 w-4" />
                <span className="hidden sm:inline">{t("common.previous")}</span>
              </Button>

              {/* Page Numbers */}
              <div className="flex items-center gap-1">
                {(() => {
                  const pages: (number | string)[] = [];
                  
                  if (totalPages <= 7) {
                    // Show all pages if 7 or fewer
                    for (let i = 1; i <= totalPages; i++) {
                      pages.push(i);
                    }
                  } else {
                    // Always show first page
                    pages.push(1);
                    
                    if (currentPage <= 3) {
                      // Near the start
                      for (let i = 2; i <= 4; i++) {
                        pages.push(i);
                      }
                      pages.push("ellipsis");
                      pages.push(totalPages);
                    } else if (currentPage >= totalPages - 2) {
                      // Near the end
                      pages.push("ellipsis");
                      for (let i = totalPages - 3; i <= totalPages; i++) {
                        pages.push(i);
                      }
                    } else {
                      // In the middle
                      pages.push("ellipsis");
                      for (let i = currentPage - 1; i <= currentPage + 1; i++) {
                        pages.push(i);
                      }
                      pages.push("ellipsis");
                      pages.push(totalPages);
                    }
                  }

                  return pages.map((page, index) => {
                    if (page === "ellipsis") {
                      return (
                        <span key={`ellipsis-${index}`} className="flex h-9 w-9 items-center justify-center text-muted-foreground">
                          ...
                        </span>
                      );
                    }
                    const pageNum = page as number;
                    return (
                      <Button
                        key={pageNum}
                        variant={currentPage === pageNum ? "default" : "outline"}
                        size="sm"
                        onClick={() => setCurrentPage(pageNum)}
                        className="min-w-[2.5rem]"
                      >
                        {pageNum}
                      </Button>
                    );
                  });
                })()}
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
                className="gap-1"
              >
                <span className="hidden sm:inline">{t("common.next")}</span>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </motion.div>
      )}

      {/* Add Employee Dialog */}
      <AddEmployeeDialog 
        open={addDialogOpen} 
        onOpenChange={setAddDialogOpen}
        onEmployeeAdded={(employeeId) => {
          // Add the new employee ID to the newly added set
          setNewlyAddedIds(prev => new Set([...prev, employeeId]));
          // Switch to alphabetical sort to show new employee first
          setSortOption("alphabetical");
          // Clear the "new" status after 5 seconds
          setTimeout(() => {
            setNewlyAddedIds(prev => {
              const next = new Set(prev);
              next.delete(employeeId);
              return next;
            });
          }, 5000);
        }}
      />

      {/* Edit Employee Dialog */}
      {selectedEmployee && (
        <EditEmployeeDialog 
          open={editDialogOpen} 
          onOpenChange={setEditDialogOpen}
          employee={selectedEmployee}
        />
      )}
    </>
  );
};

export default Employees;
