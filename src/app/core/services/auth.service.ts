import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TauriBridgeService } from './tauri-bridge.service';
import { AuthResultDto, AuthStatusDto } from '../models';

/**
 * Servicio de seguridad y autenticación de la aplicación (OWASP A07).
 * Gestiona el control de acceso desacoplado del cifrado de datos at-rest.
 */
@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly bridge = inject(TauriBridgeService);
  private readonly router = inject(Router);

  public readonly isAuthEnabled = signal<boolean>(false);
  public readonly isAuthenticated = signal<boolean>(false);
  public readonly currentUsername = signal<string | null>(null);
  public readonly isLoading = signal<boolean>(true);

  private initPromise: Promise<AuthStatusDto> | null = null;

  constructor() {
    this.ensureInitialized();
  }

  /**
   * Garantiza que la lectura inicial de estado desde la base de datos se ejecute una sola vez y resuelva antes de guards o renderizado
   */
  public ensureInitialized(): Promise<AuthStatusDto> {
    if (!this.initPromise) {
      this.initPromise = this.refreshStatus();
    }
    return this.initPromise;
  }

  /**
   * Consulta el estado de seguridad en la base de datos y actualiza las señales
   */
  public async refreshStatus(): Promise<AuthStatusDto> {
    this.isLoading.set(true);
    try {
      const status = await this.bridge.getAuthStatus();
      this.isAuthEnabled.set(status.is_enabled);
      this.currentUsername.set(status.username ?? null);

      // Si la autenticación no está activada, el usuario tiene acceso libre por defecto
      if (!status.is_enabled) {
        this.isAuthenticated.set(true);
      }
      return status;
    } catch (err) {
      console.error('Error al consultar estado de autenticación:', err);
      // En caso de fallo de conexión inicial, se asume no autenticado por seguridad
      return { is_enabled: false, username: null };
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Intenta autenticar al usuario con la contraseña proporcionada
   */
  public async login(password: string): Promise<AuthResultDto> {
    const user = this.currentUsername() || 'admin';
    try {
      const res = await this.bridge.verifyLogin(user, password);
      if (res.success) {
        this.isAuthenticated.set(true);
        if (res.username) {
          this.currentUsername.set(res.username);
        }
        await this.router.navigate(['/dashboard']);
      }
      return res;
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'Error de comunicación al validar credenciales.',
      };
    }
  }

  /**
   * Bloquea la sesión y redirige a /login si el sistema de auth está activo
   */
  public logout(): void {
    if (this.isAuthEnabled()) {
      this.isAuthenticated.set(false);
      this.router.navigate(['/login']);
    }
  }

  /**
   * Configura por primera vez el usuario y contraseña desde Mantenimiento
   */
  public async setupAuth(username: string, password: string): Promise<AuthResultDto> {
    try {
      const res = await this.bridge.setupAuth(username, password);
      if (res.success) {
        this.isAuthEnabled.set(true);
        this.isAuthenticated.set(true);
        this.currentUsername.set(res.username ?? username);
        // Sincronizar el vault cifrado de inmediato
        await this.bridge.syncDatabaseVault().catch(() => {});
      }
      return res;
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'Error al configurar credenciales.',
      };
    }
  }

  /**
   * Modifica el nombre de usuario o contraseña validando la contraseña previa
   */
  public async changeCredentials(
    currentPassword: string,
    newUsername: string,
    newPassword: string
  ): Promise<AuthResultDto> {
    try {
      const res = await this.bridge.changeCredentials(currentPassword, newUsername, newPassword);
      if (res.success) {
        this.currentUsername.set(res.username ?? newUsername);
        await this.bridge.syncDatabaseVault().catch(() => {});
      }
      return res;
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'Error al modificar credenciales.',
      };
    }
  }

  /**
   * Deshabilita el control de acceso tras validar la contraseña actual
   */
  public async disableAuth(currentPassword: string): Promise<AuthResultDto> {
    try {
      const res = await this.bridge.disableAuth(currentPassword);
      if (res.success) {
        this.isAuthEnabled.set(false);
        this.isAuthenticated.set(true);
        this.currentUsername.set(null);
        await this.bridge.syncDatabaseVault().catch(() => {});
      }
      return res;
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'Error al deshabilitar el control de acceso.',
      };
    }
  }
}
