import { useAuth } from "@/contexts/AuthContext";
import { UserRole, hasPermission, isAdmin, isManagerOrAdmin } from "@/lib/rbac";

/**
 * Hook to check user roles and permissions
 */
export const useRole = () => {
  const { user } = useAuth();
  const userRole = (user?.role || "employee") as UserRole;

  return {
    userRole,
    isAdmin: isAdmin(userRole),
    isManagerOrAdmin: isManagerOrAdmin(userRole),
    hasPermission: (resource: string, action: string) =>
      hasPermission(userRole, resource, action),
  };
};
