import React from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { RoleProtectedRoute } from "@/components/auth/RoleProtectedRoute";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Index from "./pages/Index";
import Employees from "./pages/Employees";
import EmployeeProfile from "./pages/EmployeeProfile";
import Shifts from "./pages/Shifts";
import Attendance from "./pages/Attendance";
import Leave from "./pages/Leave";
import Expenses from "./pages/Expenses";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import BiometricIntegration from "./pages/BiometricIntegration";
import Payroll from "./pages/Payroll";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            {/* Public routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            
            {/* Protected routes - All users */}
            <Route path="/" element={<ProtectedRoute><Index /></ProtectedRoute>} />
            <Route path="/shifts" element={<ProtectedRoute><Shifts /></ProtectedRoute>} />
            <Route path="/attendance" element={<Navigate to="/attendance/my-attendance" replace />} />
            <Route path="/attendance/:section" element={<ProtectedRoute><Attendance /></ProtectedRoute>} />
            <Route path="/leave" element={<Navigate to="/leave/overview" replace />} />
            <Route path="/leave/:section" element={<ProtectedRoute><Leave /></ProtectedRoute>} />
            <Route path="/expenses" element={<ProtectedRoute><Expenses /></ProtectedRoute>} />
            <Route path="/employees/:id" element={<ProtectedRoute><EmployeeProfile /></ProtectedRoute>} />
            
            {/* Role-protected routes - Admin and Manager only */}
            <Route 
              path="/employees" 
              element={
                <RoleProtectedRoute requiredRole={["admin", "manager"]}>
                  <Employees />
                </RoleProtectedRoute>
              } 
            />
            <Route 
              path="/reports" 
              element={<Navigate to="/reports/overview" replace />} 
            />
            <Route 
              path="/reports/:section" 
              element={
                <RoleProtectedRoute requiredRole={["admin", "manager"]}>
                  <Reports />
                </RoleProtectedRoute>
              } 
            />
            
            {/* Settings - Admin can access all sections, Employees can only access Security */}
            <Route 
              path="/payroll"
              element={<Navigate to="/payroll/components" replace />}
            />
            <Route 
              path="/payroll/:section"
              element={
                <RoleProtectedRoute requiredRole={["admin", "manager"]}>
                  <Payroll />
                </RoleProtectedRoute>
              }
            />
            <Route 
              path="/machine-integration"
              element={
                <RoleProtectedRoute requiredRole={["admin"]}>
                  <BiometricIntegration />
                </RoleProtectedRoute>
              }
            />
            <Route path="/settings" element={<Navigate to="/settings/security" replace />} />
            <Route path="/settings/:section" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
            
            {/* 404 */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
