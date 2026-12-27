import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ThemeService } from '../../core/services/theme.service';
import { I18nService } from '../../core/services/i18n.service';
import { DealStoreService } from '../../core/services/deal-store.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { TauriBridgeService } from '../../core/services/tauri-bridge.service';
import { NoticeSettingsComponent } from '../../pages/settings/notices/notice-settings.component';

/**
 * Componente de encabezado de la aplicación.
 * Orquesta la barra superior, switch de idioma rápido y el Centro de Ajustes General
 * (Apariencia, Seguridad, Base de Datos, Notices & Mensajes y Acerca de).
 */
@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, FormsModule, NoticeSettingsComponent],
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.css'],
})
export class HeaderComponent {
  public theme = inject(ThemeService);
  public i18n = inject(I18nService);
  public store = inject(DealStoreService);
  public auth = inject(AuthService);
  public toast = inject(ToastService);
  public bridge = inject(TauriBridgeService);
  private readonly router = inject(Router);

  /** Control del menú desplegable compacto del header */
  public isHeaderMenuOpen = signal<boolean>(false);

  public toggleHeaderMenu(): void {
    this.isHeaderMenuOpen.update((v) => !v);
  }

  public closeHeaderMenu(): void {
    this.isHeaderMenuOpen.set(false);
  }

  /** Navega al panel de gestión de usuarios (exclusivo Admin + Técnico). */
  public onOpenUsers(): void {
    this.closeHeaderMenu();
    void this.router.navigate(['/users']);
  }

  /** Control del Centro de Ajustes Integral */
  public isSettingsModalOpen = signal<boolean>(false);
  public activeSettingsCategory = signal<'appearance' | 'security' | 'database' | 'notices' | 'about'>('appearance');

  /** Control del modal de seguridad para vaciado de base de datos */
  public isResetModalOpen = signal<boolean>(false);
  public resetConfirmInput = signal<string>('');
  public isResetting = signal<boolean>(false);

  /** Control de sincronización forzada del vault cifrado y exportación de paquete completo */
  public isSyncingVault = signal<boolean>(false);
  public isExportingPackage = signal<boolean>(false);

  /** Control de sub-pestañas de seguridad */
  public securityTab = signal<'setup' | 'change' | 'disable'>('setup');
  public isSecuritySubmitting = signal<boolean>(false);

  // Formulario de activación inicial
  public setupUser = signal<string>('admin');
  public setupPass = signal<string>('');
  public setupPassConfirm = signal<string>('');

  // Formulario de cambio de credenciales
  public changeCurrentPass = signal<string>('');
  public changeNewUser = signal<string>('');
  public changeNewPass = signal<string>('');
  public changeNewPassConfirm = signal<string>('');

  // Formulario de desactivación
  public disableCurrentPass = signal<string>('');

  public openSettingsModal(category: 'appearance' | 'security' | 'database' | 'notices' | 'about' = 'appearance'): void {
    this.activeSettingsCategory.set(category);

    // Reset de campos de seguridad
    this.setupPass.set('');
    this.setupPassConfirm.set('');
    this.changeCurrentPass.set('');
    this.changeNewUser.set(this.auth.currentUsername() || 'admin');
    this.changeNewPass.set('');
    this.changeNewPassConfirm.set('');
    this.disableCurrentPass.set('');

    if (this.auth.isAuthEnabled()) {
      this.securityTab.set('change');
    } else {
      this.securityTab.set('setup');
    }

    this.isSettingsModalOpen.set(true);
  }

  public closeSettingsModal(): void {
    if (this.isSecuritySubmitting() || this.isResetting()) return;
    this.isSettingsModalOpen.set(false);
  }

  public onLockApp(): void {
    this.closeSettingsModal();
    this.auth.logout();
  }

  public openSecurityModal(): void {
    this.openSettingsModal('security');
  }

  public closeSecurityModal(): void {
    this.closeSettingsModal();
  }

  public async onSetupAuth(): Promise<void> {
    const user = this.setupUser().trim();
    const pass = this.setupPass().trim();
    const confirm = this.setupPassConfirm().trim();

    if (!user) {
      this.toast.error('El nombre de usuario es obligatorio.');
      return;
    }
    if (pass.length < 4) {
      this.toast.error('La contraseña debe tener al menos 4 caracteres.');
      return;
    }
    if (pass !== confirm) {
      this.toast.error('Las contraseñas ingresadas no coinciden.');
      return;
    }

    this.toast.info(
      'En BHPH v2.0 la autenticación siempre está activa y se gestiona desde el servidor.',
      'Seguridad Cloud'
    );
    this.closeSecurityModal();
  }

  public async onChangeCredentials(): Promise<void> {
    const currentPass = this.changeCurrentPass().trim();
    const newUser = this.changeNewUser().trim();
    const newPass = this.changeNewPass().trim();
    const confirm = this.changeNewPassConfirm().trim();

    if (!currentPass) {
      this.toast.error('Ingresá la contraseña actual.');
      return;
    }
    if (!newUser) {
      this.toast.error('El nombre de usuario no puede estar vacío.');
      return;
    }
    if (newPass.length < 8) {
      this.toast.error('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (newPass !== confirm) {
      this.toast.error('Las nuevas contraseñas no coinciden.');
      return;
    }

    this.isSecuritySubmitting.set(true);
    try {
      const res = await this.auth.changeOwnPassword(currentPass, newPass);
      if (res.success) {
        this.toast.success('Contraseña actualizada correctamente.', 'Credenciales Actualizadas');
        this.closeSecurityModal();
      } else {
        this.toast.error(res.message || 'No se pudo actualizar la contraseña.', 'Error');
      }
    } finally {
      this.isSecuritySubmitting.set(false);
    }
  }

  public async onDisableAuth(): Promise<void> {
    const currentPass = this.disableCurrentPass().trim();
    if (!currentPass) {
      this.toast.error('Ingresá tu contraseña actual para confirmar la desactivación.');
      return;
    }

    this.toast.info(
      'En BHPH v2.0 la autenticación cloud no puede deshabilitarse por seguridad.',
      'Seguridad Cloud'
    );
    this.closeSecurityModal();
  }

  public onToggleTheme(): void {
    this.theme.toggleTheme();
  }

  public async onCreateBackup(): Promise<void> {
    await this.store.createBackup();
  }

  /**
   * Exporta en un único archivo .ZIP toda la base de datos SQLite y los comprobantes físicos (receipts/),
   * permitiendo elegir la ubicación mediante diálogo nativo del sistema operativo.
   */
  public async onExportFullPackage(): Promise<void> {
    if (this.isExportingPackage()) return;
    this.isExportingPackage.set(true);
    try {
      const res = await this.bridge.exportFullPackage();
      if (!res) return; // El usuario canceló el diálogo "Guardar como..."
      const kb = Math.max(1, Math.round(res.size_bytes / 1024));
      this.toast.success(
        `Guardado en: ${res.saved_path} (${kb.toLocaleString()} KB • ${res.receipts_count} comprobante(s) incluido(s)).`,
        'Paquete Completo Exportado'
      );
    } catch (err: any) {
      const msg = typeof err === 'string' ? err : (err?.message || 'No se pudo exportar el paquete completo.');
      this.toast.error(msg, 'Error al Exportar');
    } finally {
      this.isExportingPackage.set(false);
    }
  }

  public openResetModal(): void {
    this.resetConfirmInput.set('');
    this.isResetModalOpen.set(true);
  }

  public closeResetModal(): void {
    if (this.isResetting()) return;
    this.isResetModalOpen.set(false);
    this.resetConfirmInput.set('');
  }

  public canConfirmReset = computed(() => this.resetConfirmInput().trim().toUpperCase() === 'VACIAR');

  public async onConfirmResetDatabase(): Promise<void> {
    if (!this.canConfirmReset() || this.isResetting()) return;
    this.isResetting.set(true);
    try {
      await this.store.resetDatabase(true);
      this.closeResetModal();
      this.closeSettingsModal();
    } finally {
      this.isResetting.set(false);
    }
  }

  public async onSyncVaultNow(): Promise<void> {
    if (this.isSyncingVault()) return;
    this.isSyncingVault.set(true);
    try {
      await this.bridge.syncDatabaseVault();
      this.toast.success('Contenedor bhph.vault cifrado y consolidado con éxito.', 'Cifrado At-Rest');
    } catch (err: any) {
      this.toast.error(err?.message || 'Error al sincronizar contenedor cifrado.', 'Fallo de Cifrado');
    } finally {
      this.isSyncingVault.set(false);
    }
  }
}

