/**
 * Authentication Service
 * Connects the Next.js frontend to the FastAPI security & authentication endpoints.
 * Implements token storage, Player-only authentication, structured error handling,
 * email verification, password reset, and user profile mapping.
 */

import type { User, UserRole } from '../types';

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_AI_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://127.0.0.1:8000';

const TOKEN_STORAGE_KEY = 'batting_craft_token';
const LEGACY_ANALYSIS_STORAGE_KEY = 'batting_craft_latest_analysis';

/**
 * Remove any legacy unscoped analysis cache entries so data cannot leak across accounts.
 */
export function clearLegacyAnalysisStorage(): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(LEGACY_ANALYSIS_STORAGE_KEY);
  }
}

export type AuthErrorKind = 'auth' | 'validation' | 'conflict' | 'server' | 'network';

/**
 * Structured error thrown by authentication requests so callers can distinguish
 * genuine network connectivity issues from HTTP 4xx/5xx backend responses.
 */
export class AuthApiError extends Error {
  readonly status?: number;
  readonly isNetworkError: boolean;
  readonly isServerError: boolean;
  readonly kind: AuthErrorKind;

  constructor(
    message: string,
    options: {
      status?: number;
      isNetworkError?: boolean;
      kind?: AuthErrorKind;
    } = {}
  ) {
    super(message);
    this.name = 'AuthApiError';
    this.status = options.status;
    this.isNetworkError = Boolean(options.isNetworkError);
    this.isServerError = typeof options.status === 'number' && options.status >= 500;
    this.kind =
      options.kind ||
      (this.isNetworkError
        ? 'network'
        : this.isServerError
        ? 'server'
        : options.status === 409
        ? 'conflict'
        : options.status === 400 || options.status === 422
        ? 'validation'
        : 'auth');
  }
}

export function isAuthApiError(err: unknown): err is AuthApiError {
  return err instanceof AuthApiError || (typeof err === 'object' && err !== null && (err as any).name === 'AuthApiError');
}

export function getAuthErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

/**
 * Retrieve saved Bearer token from localStorage (safe in SSR/Node tests)
 */
export function getToken(): string | null {
  if (typeof localStorage === 'undefined') return null;
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

/**
 * Persist Bearer token into localStorage and cookie for middleware sync
 */
export function setToken(token: string): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  }
  if (typeof document !== 'undefined') {
    document.cookie = `${TOKEN_STORAGE_KEY}=${encodeURIComponent(token)}; path=/; max-age=604800; SameSite=Lax`;
  }
}

/**
 * Remove saved Bearer token and any stale cached analysis data
 */
export function clearToken(): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
  if (typeof document !== 'undefined') {
    document.cookie = `${TOKEN_STORAGE_KEY}=; path=/; max-age=0; SameSite=Lax`;
  }
  clearLegacyAnalysisStorage();
}

/**
 * Build Authorization header for authenticated requests
 */
export function getAuthHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/**
 * Formats error responses from FastAPI (supports string or Pydantic validation list)
 */
function extractErrorMessage(data: any, fallback: string): string {
  if (!data) return fallback;
  if (typeof data.detail === 'string' && data.detail.trim()) return data.detail;
  if (Array.isArray(data.detail) && data.detail.length > 0) {
    return data.detail
      .map((err: any) => err?.msg || JSON.stringify(err))
      .filter(Boolean)
      .join(', ');
  }
  if (typeof data.message === 'string' && data.message.trim()) return data.message;
  return fallback;
}

/**
 * Shared fetch wrapper for FastAPI endpoints that attaches HTTP status codes
 * and separates genuine network failures from HTTP 4xx/5xx backend responses.
 */
export async function requestAuthJson<T = any>(
  path: string,
  init: RequestInit,
  fallbackError: string
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, init);
  } catch {
    throw new AuthApiError(
      'Unable to reach the authentication server. Please check your network connection and verify the backend server is running.',
      { isNetworkError: true, kind: 'network' }
    );
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status >= 500) {
      throw new AuthApiError(
        extractErrorMessage(
          data,
          `Authentication server error (HTTP ${res.status}). Please try again shortly.`
        ),
        { status: res.status, kind: 'server' }
      );
    }

    const kind: AuthErrorKind =
      res.status === 409
        ? 'conflict'
        : res.status === 400 || res.status === 422
        ? 'validation'
        : 'auth';

    throw new AuthApiError(extractErrorMessage(data, fallbackError), {
      status: res.status,
      kind,
    });
  }

  return data as T;
}

/**
 * Maps FastAPI UserProfileResponse into the frontend User interface
 */
export function mapBackendUser(data: any): User {
  return {
    id: String(data.id),
    name: data.full_name || data.name || '',
    email: data.email || '',
    username: data.username || '',
    role: 'player',
    emailVerified:
      typeof data.email_verified === 'boolean' ? data.email_verified : undefined,
    photoUrl: data.photo_path || data.photoUrl || undefined,
    dateOfBirth: data.date_of_birth ? String(data.date_of_birth) : undefined,
    experience:
      data.experience_years !== null && data.experience_years !== undefined
        ? String(data.experience_years)
        : data.experience !== undefined
        ? String(data.experience)
        : undefined,
    contactNumber: data.contact_number || data.contactNumber || undefined,
    battingType: data.batting_type || data.battingType || undefined,
  };
}

export class AuthService {
  getToken = getToken;
  setToken = setToken;
  clearToken = clearToken;
  getAuthHeaders = getAuthHeaders;

  /**
   * Sign in with username/email and password (Player-only)
   */
  async login(
    usernameOrEmail: string,
    password: string,
    _role: UserRole = 'player'
  ): Promise<User> {
    const data = await requestAuthJson<{
      access_token?: string;
      token_type?: string;
      user?: any;
    }>(
      '/api/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username_or_email: usernameOrEmail.trim(),
          password,
          role: 'player',
        }),
      },
      'Authentication failed. Please verify your credentials.'
    );

    if (!data.access_token || !data.user) {
      throw new AuthApiError('Invalid authentication response from server.', {
        status: 500,
        kind: 'server',
      });
    }

    clearLegacyAnalysisStorage();
    setToken(data.access_token);
    return mapBackendUser(data.user);
  }

  /**
   * Register a new Player account (unverified until verify-email succeeds)
   */
  async signup(data: {
    name: string;
    email: string;
    password: string;
    role?: UserRole;
    battingType?: string;
  }): Promise<User> {
    const payload: Record<string, any> = {
      full_name: data.name.trim(),
      email: data.email.trim().toLowerCase(),
      password: data.password,
      role: 'player',
    };

    if (data.battingType) {
      payload.batting_type = data.battingType.toLowerCase().includes('left')
        ? 'Left-hand'
        : 'Right-hand';
    }

    const resData = await requestAuthJson<{
      status?: string;
      message?: string;
      user?: any;
    }>(
      '/api/auth/signup',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      'Failed to create account.'
    );

    const userObj = resData.user || resData;
    return mapBackendUser(userObj);
  }

  /**
   * Verify Player email address using one-time verification token
   */
  async verifyEmail(token: string): Promise<{ status: string; message: string }> {
    const trimmed = token.trim();
    if (!trimmed) {
      throw new AuthApiError('Email verification token is missing.', {
        status: 400,
        kind: 'validation',
      });
    }

    return requestAuthJson<{ status: string; message: string }>(
      '/api/auth/verify-email',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: trimmed }),
      },
      'Failed to verify email address.'
    );
  }

  /**
   * Resend email verification link
   */
  async resendVerificationEmail(email: string): Promise<boolean> {
    const normalized = email.trim().toLowerCase();
    if (!normalized) {
      throw new AuthApiError('Please enter your registered email address.', {
        status: 400,
        kind: 'validation',
      });
    }

    await requestAuthJson(
      '/api/auth/resend-verification',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalized }),
      },
      'Failed to resend verification email.'
    );

    return true;
  }

  /**
   * Request password reset link
   */
  async requestPasswordReset(email: string): Promise<boolean> {
    const normalized = email.trim().toLowerCase();
    if (!normalized) {
      throw new AuthApiError('Please enter your registered email address.', {
        status: 400,
        kind: 'validation',
      });
    }

    await requestAuthJson(
      '/api/auth/forgot-password',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalized }),
      },
      'Failed to request password reset.'
    );

    return true;
  }

  /**
   * Confirm password reset with token
   */
  async resetPassword(token: string, newPassword: string): Promise<boolean> {
    const trimmed = token.trim();
    if (!trimmed) {
      throw new AuthApiError(
        'Password reset token is missing. Please open the link from your email or paste your reset token.',
        {
          status: 400,
          kind: 'validation',
        }
      );
    }

    await requestAuthJson(
      '/api/auth/reset-password',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: trimmed,
          new_password: newPassword,
        }),
      },
      'Failed to reset password.'
    );

    return true;
  }

  /**
   * Logout current authenticated session.
   * Captures Bearer headers and clears local token/cookie synchronously before
   * issuing the backend revocation request so navigation never races ahead of clearToken().
   */
  async logout(): Promise<void> {
    const authHeaders = getAuthHeaders();
    clearToken();

    if (!authHeaders.Authorization) {
      return;
    }

    try {
      await fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: 'POST',
        keepalive: true,
        headers: {
          ...authHeaders,
          'Content-Type': 'application/json',
        },
      });
    } catch {
      // Ignore network errors on logout; local token and cookie remain cleared
    }
  }

  /**
   * Fetch currently authenticated user profile
   */
  async getCurrentUser(): Promise<User | null> {
    const token = getToken();
    if (!token) return null;

    try {
      const res = await fetch(`${API_BASE_URL}/api/users/me`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (res.status === 401 || res.status === 403) {
        clearToken();
        return null;
      }

      if (!res.ok) return null;

      const data = await res.json();
      return mapBackendUser(data);
    } catch {
      return null;
    }
  }
}

export const authService = new AuthService();
