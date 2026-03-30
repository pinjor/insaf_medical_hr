import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { MainLayout } from "@/components/layout/MainLayout";

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export const ProtectedRoute = ({ children }: ProtectedRouteProps) => {
  const { user, loading, token } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // If no user and no token, redirect to login
  if (!user && !token) {
    return <Navigate to="/login" replace />;
  }

  // If we have a token but no user (auth check failed), redirect to login
  if (token && !user) {
    return <Navigate to="/login" replace />;
  }

  // Enforce first-login password change
  if (user?.must_change_password && !location.pathname.startsWith("/settings/security")) {
    return <Navigate to="/settings/security" replace />;
  }

  return <MainLayout>{children}</MainLayout>;
};
