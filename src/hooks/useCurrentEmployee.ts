import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { employeeService } from "@/services/employees";

export const useCurrentEmployee = () => {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["current-employee", user?.id],
    queryFn: () => {
      if (!user?.id) return null;
      return employeeService.getByUserId(user.id);
    },
    enabled: !!user?.id,
    retry: false,
  });
};
