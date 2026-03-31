import { createContext, useContext, useEffect, useRef, useState } from "react";
import { apiClient } from "@/lib/api-client";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

interface User {
  id: string;
  email: string;
  full_name?: string;
  role?: string;
  must_change_password?: boolean;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  signIn: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  signUp: (email: string, password: string, fullName: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const defaultAuthContext: AuthContextType = {
  user: null,
  token: null,
  loading: true,
  signIn: async () => {
    throw new Error("Auth is not initialized yet");
  },
  signUp: async () => {
    throw new Error("Auth is not initialized yet");
  },
  signOut: async () => {
    // no-op fallback
  },
};

const AuthContext = createContext<AuthContextType>(defaultAuthContext);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const configuredIdleMinutes = Number(import.meta.env.VITE_IDLE_TIMEOUT_MINUTES ?? 15);
  const idleMinutes =
    Number.isFinite(configuredIdleMinutes) && configuredIdleMinutes > 0
      ? configuredIdleMinutes
      : 15;
  const IDLE_TIMEOUT_MS = idleMinutes * 60 * 1000;
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const idleTimerRef = useRef<number | null>(null);
  const authCheckStartedRef = useRef(false);
  
  // Get queryClient - must be called unconditionally (hooks rule)
  // QueryClientProvider wraps AuthProvider in App.tsx, so this should always work
  const queryClient = useQueryClient();

  // Listen for unauthorized events from API client
  useEffect(() => {
    const handleUnauthorized = () => {
      // Revalidate session before force-logout to avoid false redirects
      apiClient
        .get<{ user: User }>("/auth/me", {
          suppressUnauthorizedEvent: true,
          suppressDevLogs: true,
        })
        .then((response) => {
          if (response?.user) {
            setUser(response.user);
            setToken("cookie-session");
          }
        })
        .catch(() => {
          // Clear React Query cache
          try {
            queryClient.clear();
          } catch (error) {
            // QueryClient might not be available during hot reload - ignore
          }

          // Clear auth state
          apiClient.setToken(null);
          setToken(null);
          setUser(null);
          localStorage.removeItem("remember_me");

          // Redirect to login if not already there
          const currentPath = window.location.pathname;
          if (!currentPath.includes("/login") && !currentPath.includes("/signup")) {
            window.location.href = "/login";
          }
        });
    };

    window.addEventListener("auth:unauthorized", handleUnauthorized);
    return () => {
      window.removeEventListener("auth:unauthorized", handleUnauthorized);
    };
  }, [queryClient]);

  useEffect(() => {
    // In React StrictMode (dev), effects run twice. Guard to avoid duplicate /auth/me probes.
    if (authCheckStartedRef.current) return;
    authCheckStartedRef.current = true;

    apiClient
      .get<{ user: User }>("/auth/me", {
        // Boot-time session probe: 401 is expected when not logged in.
        suppressUnauthorizedEvent: true,
        suppressDevLogs: true,
      })
      .then((response) => {
        setUser(response.user);
        setToken("cookie-session");
      })
      .catch((error: any) => {
        const isExpectedError =
          error.message?.includes("User not found") ||
          error.message?.includes("please login again") ||
          error.message?.includes("Invalid token") ||
          error.message?.includes("No token provided") ||
          error.message?.includes("Authentication failed") ||
          error.status === 401 ||
          error.status === 404;

        if (!isExpectedError) {
          console.warn("Auth check failed:", error.message);
        }
        apiClient.setToken(null);
        setUser(null);
        setToken(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const signIn = async (email: string, password: string, rememberMe: boolean = false) => {
    try {
      const response = await apiClient.post<{ user: User; token: string }>("/auth/login", {
        email,
        password,
        rememberMe,
      });

      apiClient.setToken(response.token || null);
      setToken(response.token ? "bearer-session" : "cookie-session");
      setUser(response.user);
      
      // If backend requires password change, force redirect to security page
      if (response.user?.must_change_password) {
        navigate("/settings/security", { replace: true });
      }
      
      // Store remember me preference
      if (rememberMe) {
        localStorage.setItem("remember_me", "true");
      } else {
        localStorage.removeItem("remember_me");
      }
      
      toast.success(t("auth.signedInSuccess"));
    } catch (error: any) {
      toast.error(error.message || t("auth.signInFailed"));
      throw error;
    }
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    try {
      const response = await apiClient.post<{ user: User; token: string }>("/auth/register", {
        email,
        password,
        fullName,
      });

      // Don't auto-login on signup - user should login manually
      // Just show success message
      toast.success(t("auth.accountCreatedSignIn"));
    } catch (error: any) {
      toast.error(error.message || t("auth.signUpFailed"));
      throw error;
    }
  };

  const signOut = async () => {
    try {
      // Clear React Query cache
      try {
        queryClient.clear();
      } catch (error) {
        // QueryClient might not be available during hot reload - ignore
      }
      
      // Clear everything
      await apiClient.post("/auth/logout");
      apiClient.setToken(null);
      setToken(null);
      setUser(null);
      localStorage.removeItem("remember_me");
      toast.success(t("auth.signedOutSuccess"));
    } catch (error: any) {
      // Even if there's an error, clear local state
      try {
        queryClient.clear();
      } catch (clearError) {
        // QueryClient might not be available - ignore
      }
      apiClient.setToken(null);
      setToken(null);
      setUser(null);
      localStorage.removeItem("remember_me");
    }
  };

  // Enforce 15-minute idle logout for non-remembered sessions.
  useEffect(() => {
    if (!user) return;
    const rememberMe = localStorage.getItem("remember_me") === "true";
    if (rememberMe) return;

    const clearIdleTimer = () => {
      if (idleTimerRef.current) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
    };

    const forceIdleLogout = async () => {
      try {
        await apiClient.post("/auth/logout");
      } catch {
        // Ignore network errors; still clear client session.
      }
      try {
        queryClient.clear();
      } catch {
        // Ignore cache clear issues.
      }
      apiClient.setToken(null);
      setToken(null);
      setUser(null);
      localStorage.removeItem("remember_me");
      toast.error(t("auth.sessionExpired", { minutes: idleMinutes }));
      const currentPath = window.location.pathname;
      if (!currentPath.includes("/login") && !currentPath.includes("/signup")) {
        window.location.href = "/login";
      }
    };

    const resetIdleTimer = () => {
      clearIdleTimer();
      idleTimerRef.current = window.setTimeout(forceIdleLogout, IDLE_TIMEOUT_MS);
    };

    const activityEvents: Array<keyof WindowEventMap> = [
      "mousemove",
      "mousedown",
      "keydown",
      "scroll",
      "touchstart",
      "click",
    ];

    activityEvents.forEach((eventName) =>
      window.addEventListener(eventName, resetIdleTimer, { passive: true })
    );
    resetIdleTimer();

    return () => {
      clearIdleTimer();
      activityEvents.forEach((eventName) =>
        window.removeEventListener(eventName, resetIdleTimer as EventListener)
      );
    };
  }, [user, queryClient, t, idleMinutes]);

  return (
    <AuthContext.Provider value={{ user, token, loading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  return useContext(AuthContext);
};
