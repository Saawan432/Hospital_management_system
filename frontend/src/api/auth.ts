import { apiClient } from "@/api/client";
import type {
  AuthUser,
  PaginatedResponse,
  PermissionRecord,
  RoleRecord,
  TokenResponse,
  UserRecord,
} from "@/types/auth";

export async function login(email: string, password: string): Promise<TokenResponse> {
  const { data } = await apiClient.post<TokenResponse>("/auth/login", {
    email,
    password,
  });
  return data;
}

export async function logout(refreshToken: string | null): Promise<void> {
  await apiClient.post("/auth/logout", { refresh_token: refreshToken });
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const { data } = await apiClient.get<AuthUser>("/auth/me");
  return data;
}

export async function requestPasswordReset(
  email: string
): Promise<{ message: string; dev_reset_token?: string | null }> {
  const { data } = await apiClient.post<{
    message: string;
    dev_reset_token?: string | null;
  }>("/auth/password-reset/request", { email });
  return data;
}

export async function confirmPasswordReset(
  token: string,
  newPassword: string
): Promise<{ message: string }> {
  const { data } = await apiClient.post<{ message: string }>(
    "/auth/password-reset/confirm",
    { token, new_password: newPassword }
  );
  return data;
}

export async function listUsers(params: {
  search?: string;
  role_id?: string;
  is_active?: boolean;
  page?: number;
  page_size?: number;
}): Promise<PaginatedResponse<UserRecord>> {
  const { data } = await apiClient.get<PaginatedResponse<UserRecord>>("/users", {
    params,
  });
  return data;
}

export async function createUser(payload: {
  email: string;
  full_name: string;
  phone?: string;
  password: string;
  role_id: string;
}): Promise<UserRecord> {
  const { data } = await apiClient.post<UserRecord>("/users", payload);
  return data;
}

export async function deactivateUser(userId: string): Promise<UserRecord> {
  const { data } = await apiClient.post<UserRecord>(`/users/${userId}/deactivate`);
  return data;
}

export async function activateUser(userId: string): Promise<UserRecord> {
  const { data } = await apiClient.post<UserRecord>(`/users/${userId}/activate`);
  return data;
}

export async function listRoles(): Promise<RoleRecord[]> {
  const { data } = await apiClient.get<RoleRecord[]>("/roles");
  return data;
}

export async function listPermissions(): Promise<PermissionRecord[]> {
  const { data } = await apiClient.get<PermissionRecord[]>("/permissions");
  return data;
}
