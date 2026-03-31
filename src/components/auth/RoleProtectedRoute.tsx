import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { MainLayout } from "@/components/layout/MainLayout";
import { UserRole, hasPermission } from "@/lib/rbac";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";

interface RoleProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: UserRole | UserRole[];
  requiredPermission?: { resource: string; action: string };
}

export const RoleProtectedRoute = ({ 
  children, 
  requiredRole,
  requiredPermission 
}: RoleProtectedRouteProps) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  const { t } = useTranslation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Enforce first-login password change before accessing role-protected pages
  if (user.must_change_password && !location.pathname.startsWith("/settings/security")) {
    return <Navigate to="/settings/security" replace />;
  }

  const userRole = (user.role || "employee") as UserRole;

  // Check role-based access
  if (requiredRole) {
    const allowedRoles = Array.isArray(requiredRole) ? requiredRole : [requiredRole];
    if (!allowedRoles.includes(userRole)) {
      toast.error(t("auth.noAccessPermission"));
      return <Navigate to="/" replace />;
    }
  }

  // Check permission-based access
  if (requiredPermission) {
    if (!hasPermission(userRole, requiredPermission.resource, requiredPermission.action)) {
      toast.error(t("auth.noAccessPermission"));
      return <Navigate to="/" replace />;
    }
  }

  return <MainLayout>{children}</MainLayout>;
};
