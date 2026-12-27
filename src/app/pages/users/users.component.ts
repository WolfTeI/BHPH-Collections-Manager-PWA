import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  AuthService,
  CloudUserProfile,
  CloudUserRole,
} from '../../core/services/auth.service';

/**
 * Panel técnico de gestión de usuarios (exclusivo `admin` + `is_tech`).
 * Permite dar de alta usuarios con contraseña temporal (exige cambio al primer login),
 * activar/desactivar cuentas y restablecer contraseñas.
 */
@Component({
  selector: 'app-users',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './users.component.html',
  styleUrls: ['./users.component.css'],
})
export class UsersComponent implements OnInit {
  public authService = inject(AuthService);

  public users = signal<CloudUserProfile[]>([]);
  public isLoading = signal<boolean>(true);
  public isSubmitting = signal<boolean>(false);
  public feedback = signal<{ type: 'ok' | 'error'; text: string } | null>(null);

  public newUsername = signal<string>('');
  public newFullName = signal<string>('');
  public newPassword = signal<string>('');
  public newRole = signal<CloudUserRole>('operator');
  public newIsTech = signal<boolean>(false);

  public async ngOnInit(): Promise<void> {
    await this.loadUsers();
  }

  public async loadUsers(): Promise<void> {
    this.isLoading.set(true);
    try {
      const list = await this.authService.listUsers();
      this.users.set(list);
    } catch {
      this.feedback.set({ type: 'error', text: 'No se pudo cargar la lista de usuarios.' });
    } finally {
      this.isLoading.set(false);
    }
  }

  public async createUser(): Promise<void> {
    const username = this.newUsername().trim().toLowerCase();
    const fullName = this.newFullName().trim();
    const password = this.newPassword();

    if (username.length < 3 || !fullName || password.length < 8) {
      this.feedback.set({
        type: 'error',
        text: 'Usuario mínimo 3 caracteres, nombre completo y contraseña mínimo 8.',
      });
      return;
    }

    this.isSubmitting.set(true);
    this.feedback.set(null);

    try {
      await this.authService.createUser({
        username,
        full_name: fullName,
        password,
        role: this.newRole(),
        is_tech: this.newRole() === 'admin' && this.newIsTech(),
      });
      this.newUsername.set('');
      this.newFullName.set('');
      this.newPassword.set('');
      this.newRole.set('operator');
      this.newIsTech.set(false);
      this.feedback.set({
        type: 'ok',
        text: 'Usuario creado. Deberá cambiar su contraseña en el primer inicio de sesión.',
      });
      await this.loadUsers();
    } catch (err: any) {
      this.feedback.set({
        type: 'error',
        text: err?.error?.error || 'No se pudo crear el usuario.',
      });
    } finally {
      this.isSubmitting.set(false);
    }
  }

  public async toggleActive(user: CloudUserProfile): Promise<void> {
    this.feedback.set(null);
    try {
      await this.authService.updateUser(user.id, { is_active: !user.is_active });
      await this.loadUsers();
    } catch (err: any) {
      this.feedback.set({
        type: 'error',
        text: err?.error?.error || 'No se pudo actualizar el estado del usuario.',
      });
    }
  }

  public async toggleTech(user: CloudUserProfile): Promise<void> {
    this.feedback.set(null);
    try {
      await this.authService.updateUser(user.id, { is_tech: !user.is_tech });
      await this.loadUsers();
    } catch (err: any) {
      this.feedback.set({
        type: 'error',
        text: err?.error?.error || 'No se pudo actualizar el permiso técnico.',
      });
    }
  }
}
