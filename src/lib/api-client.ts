import { API_BASE_URL } from "./api-endpoints";
const API_URL = API_BASE_URL;
const IS_DEV = import.meta.env.DEV;

class ApiClient {
  private baseUrl: string;
  private token: string | null = null;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  setToken(token: string | null) {
    this.token = token;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
    meta: { suppressUnauthorizedEvent?: boolean; suppressDevLogs?: boolean } = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const headers: HeadersInit = {
      "Content-Type": "application/json",
      ...options.headers,
    };

    if (this.token) {
      headers["Authorization"] = `Bearer ${this.token}`;
    }

    if (IS_DEV && !meta.suppressDevLogs) {
      console.log(`[ApiClient] ${options.method || "GET"} ${url}`);
    }

    let response: Response;
    try {
      const fetchPromise = fetch(url, {
        ...options,
        headers,
        credentials: "include",
      });
      
      // Add a timeout wrapper
      const timeoutPromise = new Promise<Response>((_, reject) => {
        setTimeout(() => reject(new Error("Request timeout after 60 seconds")), 60000);
      });
      
      response = await Promise.race([fetchPromise, timeoutPromise]);
      if (IS_DEV && !meta.suppressDevLogs) {
        console.log(`[ApiClient] Response ${response.status} ${response.statusText}`);
      }
    } catch (networkError: any) {
      // Handle network errors (connection refused, timeout, etc.)
      if (IS_DEV && !meta.suppressDevLogs) {
        console.error("[ApiClient] Network error:", networkError?.message || networkError);
      }
      const networkErr = new Error(networkError?.message || "Network error: Failed to connect to server") as any;
      networkErr.status = 0;
      networkErr.isNetworkError = true;
      throw networkErr;
    }

    if (!response.ok) {
      // Handle 401 Unauthorized - clear token and redirect to login
      if (response.status === 401) {
        if (typeof window !== "undefined") {
          this.token = null;
          
          // Only dispatch redirect event when caller wants 401 handling.
          if (
            !meta.suppressUnauthorizedEvent &&
            !window.location.pathname.includes("/login") &&
            !window.location.pathname.includes("/signup")
          ) {
            // Dispatch a custom event that AuthContext can listen to
            window.dispatchEvent(new CustomEvent("auth:unauthorized"));
          }
        }
      }
      
      let error: any;
      try {
        error = await response.json();
      } catch {
        error = { error: response.statusText || `HTTP error! status: ${response.status}` };
      }
      
      const errorMessage = error.error || error.message || `HTTP error! status: ${response.status}`;
      const httpError = new Error(errorMessage) as any;
      httpError.status = response.status;
      httpError.response = response;
      throw httpError;
    }

    return response.json();
  }

  get<T>(endpoint: string, meta?: { suppressUnauthorizedEvent?: boolean; suppressDevLogs?: boolean }): Promise<T> {
    return this.request<T>(endpoint, { method: "GET" }, meta);
  }

  post<T>(endpoint: string, data?: any, meta?: { suppressUnauthorizedEvent?: boolean; suppressDevLogs?: boolean }): Promise<T> {
    return this.request<T>(endpoint, {
      method: "POST",
      body: JSON.stringify(data),
    }, meta);
  }

  put<T>(endpoint: string, data?: any, meta?: { suppressUnauthorizedEvent?: boolean; suppressDevLogs?: boolean }): Promise<T> {
    return this.request<T>(endpoint, {
      method: "PUT",
      body: JSON.stringify(data),
    }, meta);
  }

  delete<T>(endpoint: string, meta?: { suppressUnauthorizedEvent?: boolean; suppressDevLogs?: boolean }): Promise<T> {
    return this.request<T>(endpoint, { method: "DELETE" }, meta);
  }
}

export const apiClient = new ApiClient(API_URL);
