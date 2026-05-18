import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  User,
  AlertCircle,
  Calendar,
  CalendarDays,
  Clock,
  Plane,
  Receipt,
  BarChart3,
  PieChart,
  CheckCircle,
  Settings,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Building2,
  Bell,
  Fingerprint,
  Wallet,
  FlaskConical,
  ClipboardList,
  ListChecks,
  FileText,
  Banknote,
  Gift
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { getAccessibleMenus, UserRole } from "@/lib/rbac";
import { useTranslation } from "react-i18next";

// Icon mapping
const iconMap: Record<string, any> = {
  LayoutDashboard,
  Users,
  Calendar,
  Clock,
  Plane,
  Receipt,
  BarChart3,
  PieChart,
  CheckCircle,
  Settings,
  Fingerprint,
  Wallet,
  // Extra icons for submenu
  FlaskConical,
  ClipboardList,
  ListChecks,
  FileText,
  Banknote,
  Gift,
  User,
  AlertCircle,
  CalendarDays,
};

interface SidebarProps {
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

export const Sidebar = ({ mobileOpen = false, onMobileClose }: SidebarProps) => {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const location = useLocation();
  const { user } = useAuth();
  const userRole = (user?.role || "employee") as UserRole;
  const accessibleMenus = getAccessibleMenus(userRole);

  const getIconByName = (name?: string) => {
    if (!name) return null;
    const key = String(name).trim();
    return iconMap[key] || null;
  };

  const getChildIcon = (child: { path: string; icon?: string }) => {
    const byName = getIconByName(child.icon);
    if (byName) return byName;
    // Hard fallbacks for known submenu routes
    if (child.path === "/settings/organization") return Building2;
    if (child.path === "/settings/notifications") return Bell;
    if (child.path.startsWith("/payroll/")) return Banknote;
    return null;
  };

  // Open the submenu for the active parent by default
  useEffect(() => {
    const updates: Record<string, boolean> = {};
    accessibleMenus.forEach((m) => {
      if (m.children?.length) {
        updates[m.path] = location.pathname.startsWith(m.path);
      }
    });
    setOpenGroups((prev) => ({ ...updates, ...prev }));
  }, [location.pathname]);

  // Expose sidebar width to the layout via CSS variable
  useEffect(() => {
    const width = isMobile ? "0px" : collapsed ? "80px" : "260px";
    document.documentElement.style.setProperty("--sidebar-width", width);
  }, [collapsed, isMobile]);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (!isMobile) return;
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isMobile, mobileOpen]);

  useEffect(() => {
    if (isMobile && mobileOpen) {
      onMobileClose?.();
    }
  }, [location.pathname]);

  return (
    <>
      {isMobile && mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 bg-black/40 z-40 md:hidden"
          onClick={onMobileClose}
          aria-label={t("ui.toggleSidebar")}
        />
      )}
      <motion.aside
        initial={false}
        animate={{
          width: isMobile ? 260 : collapsed ? 80 : 260,
          x: isMobile ? (mobileOpen ? 0 : -280) : 0,
        }}
        transition={{ duration: 0.3, ease: "easeInOut" }}
        className="fixed left-0 top-0 h-screen bg-sidebar z-50 flex flex-col border-r border-sidebar-border"
      >
      {/* Logo Section */}
      <div className="h-16 flex items-center px-4 border-b border-sidebar-border">
        <motion.div
          className="flex items-center gap-3"
          animate={{ justifyContent: collapsed ? "center" : "flex-start" }}
        >
          <div className="w-10 h-10 rounded-xl bg-sidebar-primary flex items-center justify-center shadow-glow">
            <Building2 className="w-5 h-5 text-sidebar-primary-foreground" />
          </div>
          <AnimatePresence>
            {!collapsed && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.2 }}
              >
                <h1 className="text-lg font-bold text-sidebar-foreground">{t("layout.brandTitle")}</h1>
                <p className="text-xs text-sidebar-foreground/60">{t("layout.brandSubtitle")}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-4 px-3 overflow-y-auto">
        <ul className="space-y-1">
          {accessibleMenus.map((item, index) => {
            const isActive = location.pathname === item.path;
            const IconComponent = getIconByName(item.icon);
            return (
              <motion.li
                key={item.path}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <div className="relative">
                  <NavLink
                    to={item.path}
                    onClick={() => {
                      if (isMobile) onMobileClose?.();
                    }}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 group relative",
                      isActive
                        ? "bg-sidebar-accent text-sidebar-primary"
                        : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                    )}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="activeTab"
                        className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-sidebar-primary rounded-r-full"
                        transition={{ type: "spring", stiffness: 500, damping: 30 }}
                      />
                    )}
                    {IconComponent && (
                      <IconComponent className={cn(
                        "w-5 h-5 flex-shrink-0 transition-transform duration-200",
                        !isActive && "group-hover:scale-110"
                      )} />
                    )}
                    <AnimatePresence>
                      {!collapsed && (
                        <motion.span
                          initial={{ opacity: 0, width: 0 }}
                          animate={{ opacity: 1, width: "auto" }}
                          exit={{ opacity: 0, width: 0 }}
                          transition={{ duration: 0.2 }}
                          className="text-sm font-medium whitespace-nowrap overflow-hidden flex-1 text-left"
                        >
                          {t(item.labelKey)}
                        </motion.span>
                      )}
                    </AnimatePresence>
                    {item.children && !collapsed && (
                      <button
                        type="button"
                        aria-label={t("layout.toggleSubmenu")}
                        className="ml-auto p-1 rounded hover:bg-sidebar-accent/60"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setOpenGroups((prev) => ({ ...prev, [item.path]: !prev[item.path] }));
                        }}
                      >
                        {openGroups[item.path] ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </button>
                    )}
                  </NavLink>
                </div>
                {/* Submenu for items with children */}
                {item.children && openGroups[item.path] && (
                  <ul className="mt-1 ml-6 space-y-1">
                    {item.children.map((child) => {
                      const ChildIcon = getChildIcon({ path: child.path, icon: child.icon as string | undefined });
                      const childActive = location.pathname.startsWith(child.path);
                      return (
                        <li key={child.path}>
                          <NavLink
                            to={child.path}
                            onClick={() => {
                              if (isMobile) onMobileClose?.();
                            }}
                            className={cn(
                              "group flex items-center gap-2 px-3 py-2 rounded-md relative",
                              childActive
                                ? "bg-sidebar-accent/60 text-sidebar-primary"
                                : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50"
                            )}
                          >
                            <span
                              className={cn(
                                "absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full transition-opacity",
                                childActive ? "bg-sidebar-primary opacity-100" : "bg-sidebar-primary/60 opacity-0 group-hover:opacity-70"
                              )}
                            />
                            {ChildIcon && <ChildIcon className="w-4 h-4" />}
                            <span className="text-sm">{t(child.labelKey)}</span>
                          </NavLink>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </motion.li>
            );
          })}
        </ul>
      </nav>

      {/* Collapse Toggle */}
      <div className="p-3 border-t border-sidebar-border">
        <button
          onClick={() => {
            if (isMobile) {
              onMobileClose?.();
              return;
            }
            setCollapsed(!collapsed);
          }}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground transition-colors"
        >
          {isMobile ? (
            <>
              <ChevronLeft className="w-5 h-5" />
              <span className="text-sm">{t("common.close")}</span>
            </>
          ) : collapsed ? (
            <ChevronRight className="w-5 h-5" />
          ) : (
            <>
              <ChevronLeft className="w-5 h-5" />
              <span className="text-sm">{t("layout.collapse")}</span>
            </>
          )}
        </button>
        {!collapsed && !isMobile && (
          <div className="mt-3 pt-3 border-t border-sidebar-border/70 text-xs text-sidebar-foreground/60">
            <span>{t("layout.poweredBy")} </span>
            <a
              href="https://inovasitech.net/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sidebar-primary hover:underline"
            >
              {t("layout.companyName")}
            </a>
          </div>
        )}
      </div>
      </motion.aside>
    </>
  );
};
