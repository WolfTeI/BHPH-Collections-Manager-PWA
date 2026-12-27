import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { CLOUD_API_URL_KEY, CLOUD_JWT_SESSION_KEY } from '../interceptors/cloud-jwt.interceptor';

/** Roles corporativos definidos en `Server Gatos Garage` (OWASP A01). */
export type CloudUserRole = 'admin' | 'operator' | 'accountant';

/** Perfil de usuario autenticado devuelto por `/api/v1/auth/*`. */
export interface CloudUserProfile {
  id: string;
  username: string;
  full_name: string;
  role: CloudUserRole;
  is_active: boolean;
  is_tech: boolean;
  must_change_password: boolean;
  last_login_at: string | null;
}

/** Respuesta de `POST /api/v1/auth/login`. */
interface LoginApiResponse {
  access_token: string;
  expires_in_seconds: number;
  user: CloudUserProfile;
}

/** Payload para dar de alta un usuario desde el panel técnico. */
export interface CreateCloudUserPayload {
  username: string;
  full_name: string;
  password: string;
  role: CloudUserRole;
  is_tech: boolean;
}

/** Payload para actualizar un usuario existente. */
export interface UpdateCloudUserPayload {
  full_name?: string;
  role?: CloudUserRole;
  is_active?: boolean;
  is_tech?: boolean;
  new_password?: string;
}

/** Resultado estándar para formularios de autenticación. */
export interface AuthActionResult {
  success: boolean;
  message?: string;
  mustChangePassword?: boolean;
}

/**
 * Servicio de autenticación cloud (JWT + RBAC) para `BHPH Collections Manager PWA`.
 * Conecta directamente contra `Server Gatos Garage` (`/api/v1/auth/*`).
 */
@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  /** En la PWA cloud el control de acceso siempre está activo. */
  public readonly isAuthEnabled = signal<boolean>(true);
  public readonly isAuthenticated = signal<boolean>(false);
  public readonly currentUser = signal<CloudUserProfile | null>(null);
  public readonly currentUsername = computed(() => this.currentUser()?.username ?? null);
  public readonly mustChangePassword = computed(() => this.currentUser()?.must_change_password ?? false);
  public readonly isTechAdmin = computed(() => {
    const user = this.currentUser();
    return Boolean(user && user.role === 'admin' && user.is_tech);
  });
  public readonly isLoading = signal<boolean>(true);

  private initPromise: Promise<void> | null = null;

  /** URL base del backend cloud (por defecto el mismo origen servido por Caddy). */
  public get apiBaseUrl(): string {
    if (typeof sessionStorage !== 'undefined') {
      const saved = sessionStorage.getItem(CLOUD_API_URL_KEY)?.trim();
      if (saved) return saved.replace(/\/+$/, '');
    }
    return typeof window !== 'undefined' ? window.location.origin : '';
  }

  /** Garantiza que la validación inicial del JWT se ejecute una sola vez antes de los guards. */
  public ensureInitialized(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = this.restoreSession();
    }
    return this.initPromise;
  }

  /** Valida el token almacenado en `sessionStorage` contra `GET /api/v1/auth/me`. */
  private async restoreSession(): Promise<void> {
    this.isLoading.set(true);
    const token = typeof sessionStorage !== 'undefined'
      ? sessionStorage.getItem(CLOUD_JWT_SESSION_KEY)
      : null;

    if (!token) {
      this.clearSessionState();
      this.isLoading.set(false);
      return;
    }

    try {
      const profile = await firstValueFrom(
        this.http.get<CloudUserProfile>(`${this.apiBaseUrl}/api/v1/auth/me`)
      );
      this.currentUser.set(profile);
      this.isAuthenticated.set(true);
    } catch {
      this.clearSessionState();
    } finally {
      this.isLoading.set(false);
    }
  }

  /** Inicia sesión con usuario y contraseña contra `Server Gatos Garage`. */
  public async login(username: string, password: string): Promise<AuthActionResult> {
    try {
      const res = await firstValueFrom(
        this.http.post<LoginApiResponse>(`${this.apiBaseUrl}/api/v1/auth/login`, {
          username: username.trim().toLowerCase(),
          password,
        })
      );

      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(CLOUD_JWT_SESSION_KEY, res.access_token);
      }
      this.currentUser.set(res.user);
      this.isAuthenticated.set(true);

      if (res.user.must_change_password) {
        await this.router.navigate(['/change-password']);
      } else {
        await this.router.navigate(['/dashboard']);
      }

      return {
        success: true,
        mustChangePassword: res.user.must_change_password,
      };
    } catch (err: any) {
      const status = err?.status;
      if (status === 401) {
        return { success: false, message: 'Usuario o contraseña incorrectos.' };
      }
      return {
        success: false,
        message: 'No se pudo conectar con el servidor. Verificá tu conexión.',
      };
    }
  }

  /** Cambia la contraseña del usuario actual y limpia `must_change_password`. */
  public async changeOwnPassword(
    currentPassword: string,
    newPassword: string
  ): Promise<AuthActionResult> {
    try {
      await firstValueFrom(
        this.http.post(`${this.apiBaseUrl}/api/v1/auth/change-password`, {
          current_password: currentPassword,
          new_password: newPassword,
        })
      );

      this.currentUser.update((u) =>
        u ? { ...u, must_change_password: false } : u
      );
      await this.router.navigate(['/dashboard']);
      return { success: true };
    } catch (err: any) {
      const msg = err?.error?.error || 'No se pudo actualizar la contraseña.';
      return { success: false, message: msg };
    }
  }

  /** Cierra la sesión actual, borra el JWT y redirige al login. */
  public logout(): void {
    this.clearSessionState();
    this.router.navigate(['/login']);
  }

  /** Lista todos los usuarios (exclusivo `admin` + `is_tech`). */
  public listUsers(): Promise<CloudUserProfile[]> {
    return firstValueFrom(
      this.http.get<CloudUserProfile[]>(`${this.apiBaseUrl}/api/v1/auth/users`)
    );
  }

  /** Crea un nuevo usuario con cambio de contraseña obligatorio en el primer login. */
  public createUser(payload: CreateCloudUserPayload): Promise<CloudUserProfile> {
    return firstValueFrom(
      this.http.post<CloudUserProfile>(`${this.apiBaseUrl}/api/v1/auth/users`, payload)
    );
  }

  /** Actualiza datos, rol, estado o reseteo de clave de un usuario. */
  public updateUser(userId: string, payload: UpdateCloudUserPayload): Promise<CloudUserProfile> {
    return firstValueFrom(
      this.http.patch<CloudUserProfile>(`${this.apiBaseUrl}/api/v1/auth/users/${userId}`, payload)
    );
  }

  private clearSessionState(): void {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(CLOUD_JWT_SESSION_KEY);
    }
    this.currentUser.set(null);
    this.isAuthenticated.set(false);
  }
}
