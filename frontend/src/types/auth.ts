export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  phone?: string | null;
  is_active: boolean;
  hospital_id?: string | null;
  role_name: string;
  role_display_name: string;
  permissions: string[];
  last_login_at?: string | null;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in_seconds: number;
  user: AuthUser;
}

export interface RoleSummary {
  id: string;
  name: string;
  display_name: string;
}

export interface UserRecord {
  id: string;
  email: string;
  full_name: string;
  phone?: string | null;
  is_active: boolean;
  hospital_id?: string | null;
  role: RoleSummary;
  last_login_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PermissionRecord {
  id: string;
  code: string;
  module: string;
  description?: string | null;
}

export interface RoleRecord {
  id: string;
  name: string;
  display_name: string;
  description?: string | null;
  is_system: boolean;
  permissions: PermissionRecord[];
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}
