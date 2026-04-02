import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Bell, User, ChevronDown, Trash2, Moon, Sun, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { useAuth } from "@/contexts/AuthContext";
import { useConfirmDialog } from "@/hooks/useConfirmDialog";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useNotifications, useUnreadNotificationCount, useMarkNotificationAsRead, useMarkAllNotificationsAsRead, useDeleteNotification, useDeleteOldNotifications } from "@/hooks/useNotifications";
import { formatDistanceToNow } from "date-fns";
import { bn as bnLocale, enUS } from "date-fns/locale";
import { useTranslation } from "react-i18next";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";

interface HeaderProps {
  onMenuToggle?: () => void;
}

export const Header = ({ onMenuToggle }: HeaderProps) => {
  const { t, i18n } = useTranslation();
  const dateLocale = i18n.language?.startsWith("bn") ? bnLocale : enUS;
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { confirm, Dialog } = useConfirmDialog();
  const { data: currentEmployee } = useCurrentEmployee();
  const notificationTypes = [
    "leave_request_pending",
    "leave_request_approved",
    "leave_request_rejected",
    "attendance_reconciliation_pending",
    "attendance_reconciliation_approved",
    "attendance_reconciliation_rejected",
  ];
  // Only show attendance and leave related notifications
  const { data: notifications = [], isLoading: notificationsLoading } = useNotifications(
    undefined,
    10,
    notificationTypes
  );
  const { data: unreadCount = 0 } = useUnreadNotificationCount(notificationTypes);
  const markAsRead = useMarkNotificationAsRead();
  const markAllAsRead = useMarkAllNotificationsAsRead();
  const deleteNotification = useDeleteNotification();
  const deleteOldNotifications = useDeleteOldNotifications();

  // Theme toggle (persistent, reactive)
  const [isDark, setIsDark] = useState(false);
  useEffect(() => {
    try {
      const saved = localStorage.getItem("theme");
      const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
      const dark = saved ? saved === "dark" : prefersDark;
      setIsDark(dark);
      document.documentElement.classList.toggle("dark", dark);
    } catch {}
  }, []);
  const toggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      try {
        document.documentElement.classList.toggle("dark", next);
        localStorage.setItem("theme", next ? "dark" : "light");
      } catch {}
      return next;
    });
  }, []);

  const handleLogout = async () => {
    confirm(
      t("header.confirmLogoutMessage"),
      async () => {
        await signOut();
        navigate("/login");
      },
      {
        title: t("header.confirmLogoutTitle"),
        confirmText: t("header.logout"),
        cancelText: t("confirm.cancel"),
        type: "logout",
        variant: "default",
      }
    );
  };

  const handleNotificationClick = async (notification: any) => {
    if (!notification.read) {
      await markAsRead.mutateAsync(notification.id);
    }
    if (notification.link) {
      navigate(notification.link);
    }
  };

  const handleMarkAllAsRead = async () => {
    await markAllAsRead.mutateAsync();
  };

  const handleDeleteNotification = async (e: React.MouseEvent, notificationId: string) => {
    e.stopPropagation();
    await deleteNotification.mutateAsync(notificationId);
  };

  const userDisplayName = currentEmployee?.full_name || user?.full_name || user?.email?.split("@")[0] || t("common.user");
  const userEmail = user?.email || "";
  
  // Get avatar - use employee avatar if available, otherwise use initials
  const avatarUrl = currentEmployee?.avatar;
  const avatarInitials = userDisplayName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <>
      <Dialog />
      <motion.header
        key="app-header"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="h-16 bg-card border-b border-border px-4 sm:px-6 flex items-center justify-between sticky top-0 z-40"
      >
      <div className="md:hidden">
        <Button variant="ghost" size="icon" onClick={onMenuToggle} aria-label={t("ui.toggleSidebar")}>
          <Menu className="w-5 h-5" />
        </Button>
      </div>
      {/* Right Section */}
      <div className="ml-auto flex items-center gap-4">
        <LanguageSwitcher />
        {/* Theme Toggle */}
        <Button variant="ghost" size="icon" onClick={toggleTheme} title={isDark ? t("header.themeLight") : t("header.themeDark")}>
          {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </Button>
        {/* Notifications */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative">
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 bg-destructive rounded-full animate-pulse" />
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80 max-h-[500px] overflow-y-auto">
            <div className="flex items-center justify-between px-2 py-1.5">
              <DropdownMenuLabel>{t("header.notifications")}</DropdownMenuLabel>
              <div className="flex items-center gap-1">
                {unreadCount > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={handleMarkAllAsRead}
                  >
                    {t("header.markAllRead")}
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => deleteOldNotifications.mutate(30)}
                  title={t("header.clear30dTitle")}
                >
                  {t("header.clear30d")}
                </Button>
              </div>
            </div>
            <DropdownMenuSeparator />
            {notificationsLoading ? (
              <div className="px-2 py-4 text-center text-sm text-muted-foreground">
                {t("header.loadingNotifications")}
              </div>
            ) : notifications.length === 0 ? (
              <div className="px-2 py-4 text-center text-sm text-muted-foreground">
                {t("header.noNotifications")}
              </div>
            ) : (
              notifications.map((notification) => (
                <DropdownMenuItem
                  key={notification.id}
                  className={`flex flex-col items-start gap-1 py-3 cursor-pointer ${
                    !notification.read ? "bg-muted/50" : ""
                  }`}
                  onClick={() => handleNotificationClick(notification)}
                >
                  <div className="flex items-start justify-between w-full gap-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className={`font-medium ${!notification.read ? "font-semibold" : ""}`}>
                          {notification.title}
                        </span>
                        {!notification.read && (
                          <span className="w-2 h-2 bg-primary rounded-full" />
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground block mt-1">
                        {notification.message}
                      </span>
                      <span className="text-xs text-muted-foreground mt-1">
                        {formatDistanceToNow(new Date(notification.created_at), { addSuffix: true, locale: dateLocale })}
                      </span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 opacity-0 group-hover:opacity-100"
                      onClick={(e) => handleDeleteNotification(e, notification.id)}
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </DropdownMenuItem>
              ))
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* User Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="flex items-center gap-2 px-2">
              <Avatar className="w-8 h-8">
                {avatarUrl ? (
                  <AvatarImage src={avatarUrl} alt={userDisplayName} />
                ) : null}
                <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                  {avatarInitials || <User className="w-4 h-4" />}
                </AvatarFallback>
              </Avatar>
              <div className="text-left hidden md:block">
                <p className="text-sm font-medium">{userDisplayName}</p>
                <p className="text-xs text-muted-foreground">{userEmail}</p>
              </div>
              <ChevronDown className="w-4 h-4 text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel>{t("header.myAccount")}</DropdownMenuLabel>
            <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate("/employees/me")}>{t("header.profile")}</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem 
              className="text-destructive"
              onClick={handleLogout}
            >
              {t("header.logout")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </motion.header>
    </>
  );
};
