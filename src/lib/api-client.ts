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

    const executeFetch = async (): Promise<Response> => {
      const fetchPromise = fetch(url, {
        ...options,
        headers,
        credentials: "include",
      });
      const timeoutPromise = new Promise<Response>((_, reject) => {
        setTimeout(() => reject(new Error("Request timeout after 60 seconds")), 60000);
      });
      return Promise.race([fetchPromise, timeoutPromise]);
    };

    const isTransientNetworkError = (msg: string) =>
      msg.includes("Failed to fetch") ||
      msg.includes("NetworkError") ||
      msg.includes("ERR_EMPTY_RESPONSE") ||
      msg.includes("Load failed") ||
      msg.includes("timeout");

    let response: Response;
    try {
      response = await executeFetch();
      if (IS_DEV && !meta.suppressDevLogs) {
        console.log(`[ApiClient] Response ${response.status} ${response.statusText}`);
      }
    } catch (networkError: any) {
      const firstMsg = String(networkError?.message || "Network error");
      // One automatic retry for transient errors during backend/container restarts
      if (isTransientNetworkError(firstMsg)) {
        try {
          await new Promise((r) => setTimeout(r, 700));
          response = await executeFetch();
          if (IS_DEV && !meta.suppressDevLogs) {
            console.warn("[ApiClient] Recovered after one network retry:", firstMsg);
          }
        } catch (retryErr: any) {
          const msg = String(retryErr?.message || firstMsg);
          if (IS_DEV && !meta.suppressDevLogs) {
            console.error("[ApiClient] Network error after retry:", msg);
          }
          const networkErr = new Error(
            "Connection issue with server. Please wait a moment and try again."
          ) as any;
          networkErr.status = 0;
          networkErr.isNetworkError = true;
          throw networkErr;
        }
      } else {
        if (IS_DEV && !meta.suppressDevLogs) {
          console.error("[ApiClient] Network error:", firstMsg);
        }
        const networkErr = new Error(firstMsg || "Network error: Failed to connect to server") as any;
        networkErr.status = 0;
        networkErr.isNetworkError = true;
        throw networkErr;
      }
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
      if (error?.details) {
        httpError.details = error.details;
      }
      if (error?.retryAfter != null) {
        httpError.retryAfter = Number(error.retryAfter);
      } else if (response.headers.get("Retry-After")) {
        httpError.retryAfter = Number(response.headers.get("Retry-After"));
      }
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
