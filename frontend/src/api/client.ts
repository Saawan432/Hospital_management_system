import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import { useAuthStore } from "@/features/auth/authStore";
import type { ApiErrorResponse } from "@/types/api";
import type { TokenResponse } from "@/types/auth";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";

export const BACKEND_ORIGIN =
  import.meta.env.VITE_BACKEND_ORIGIN || "http://localhost:8000";

export class NormalizedApiError extends Error {
  code: string;
  status?: number;
  requestId?: string | null;

  constructor(
    message: string,
    code = "UNKNOWN_ERROR",
    status?: number,
    requestId?: string | null
  ) {
    super(message);
    this.name = "NormalizedApiError";
    this.code = code;
    this.status = status;
    this.requestId = requestId;
  }
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise: Promise<string | null> | null = null;

async function attemptTokenRefresh(): Promise<string | null> {
  const { refreshToken, setSession, clearSession } = useAuthStore.getState();
  if (!refreshToken) {
    clearSession();
    return null;
  }

  try {
    const { data } = await axios.post<TokenResponse>(
      `${API_BASE_URL}/auth/refresh`,
      { refresh_token: refreshToken },
      { headers: { "Content-Type": "application/json" } }
    );
    setSession(data);
    return data.access_token;
  } catch {
    clearSession();
    return null;
  }
}

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorResponse>) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;
    const isAuthEndpoint =
      originalRequest?.url?.includes("/auth/login") ||
      originalRequest?.url?.includes("/auth/refresh");

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthEndpoint
    ) {
      originalRequest._retry = true;
      if (!refreshPromise) {
        refreshPromise = attemptTokenRefresh().finally(() => {
          refreshPromise = null;
        });
      }
      const newToken = await refreshPromise;
      if (newToken) {
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(originalRequest);
      }
    }

    const apiError = error.response?.data?.error;
    if (apiError) {
      return Promise.reject(
        new NormalizedApiError(
          apiError.message,
          apiError.code,
          error.response?.status,
          apiError.request_id
        )
      );
    }

    return Promise.reject(
      new NormalizedApiError(
        error.message || "Unable to reach the backend server.",
        "NETWORK_ERROR",
        error.response?.status
      )
    );
  }
);
