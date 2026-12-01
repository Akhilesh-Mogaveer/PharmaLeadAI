import { UserRole } from '@/types';
import { ApiEnvelope, AuthLoginPayload, AuthUser } from '@/types/api';
import { apiClient, clearAuthSession, setAuthSession } from './apiClient';

export interface RegisterRequestPayload {
  email: string;
  full_name: string;
  password: string;
  role_name: UserRole;
  phone?: string;
}

export async function loginWithEmail(email: string, password: string): Promise<AuthLoginPayload> {
  const res = await apiClient.post<ApiEnvelope<AuthLoginPayload>>('/auth/login', {
    email,
    password,
  });
  const payload = res.data.data;
  setAuthSession({
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token,
    user: payload.user,
  });
  return payload;
}

export async function registerUser(body: RegisterRequestPayload): Promise<AuthUser> {
  const res = await apiClient.post<ApiEnvelope<AuthUser>>('/auth/register', body);
  return res.data.data;
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const res = await apiClient.get<ApiEnvelope<AuthUser>>('/auth/me');
  return res.data.data;
}

export async function logoutSession(): Promise<void> {
  try {
    await apiClient.post('/auth/logout');
  } catch {
    // Ignore revoke failure if token is already expired
  } finally {
    clearAuthSession();
  }
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await apiClient.post('/auth/change-password', {
    current_password: currentPassword,
    new_password: newPassword,
  });
}

export async function fetchUsersList(): Promise<AuthUser[]> {
  const res = await apiClient.get<ApiEnvelope<AuthUser[]>>('/users');
  return res.data.data;
}

export async function setUserActivationApi(userId: string, isActive: boolean): Promise<AuthUser> {
  const res = await apiClient.patch<ApiEnvelope<AuthUser>>(`/users/${userId}/activation`, {
    is_active: isActive,
  });
  return res.data.data;
}
