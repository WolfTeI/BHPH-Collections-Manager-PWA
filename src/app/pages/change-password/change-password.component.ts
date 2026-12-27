import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';

/**
 * Pantalla de cambio obligatorio de contraseña en el primer inicio de sesión (OWASP A07).
 * Si `must_change_password` es verdadero, bloquea el acceso al resto de la app hasta completar el cambio.
 */
@Component({
  selector: 'app-change-password',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './change-password.component.html',
  styleUrls: ['./change-password.component.css'],
})
export class ChangePasswordComponent {
  public authService = inject(AuthService);

  public currentPassword = signal<string>('');
  public newPassword = signal<string>('');
  public confirmPassword = signal<string>('');
  public errorMessage = signal<string>('');
  public isSubmitting = signal<boolean>(false);

  public async onSubmit(): Promise<void> {
    const current = this.currentPassword();
    const next = this.newPassword();
    const confirm = this.confirmPassword();

    if (!current || !next || !confirm) {
      this.errorMessage.set('Completá todos los campos.');
      return;
    }
    if (next.length < 8) {
      this.errorMessage.set('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (next === current) {
      this.errorMessage.set('La nueva contraseña debe ser diferente a la actual.');
      return;
    }
    if (next !== confirm) {
      this.errorMessage.set('Las contraseñas nuevas no coinciden.');
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set('');

    try {
      const res = await this.authService.changeOwnPassword(current, next);
      if (!res.success) {
        this.errorMessage.set(res.message || 'No se pudo actualizar la contraseña.');
      }
    } finally {
      this.isSubmitting.set(false);
    }
  }

  public logout(): void {
    this.authService.logout();
  }
}
