import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';

/**
 * Pantalla de inicio de sesión y autenticación de la aplicación (OWASP A07).
 * Se presenta al inicio cuando el control de acceso ha sido habilitado por el administrador.
 */
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css'],
})
export class LoginComponent {
  public authService = inject(AuthService);

  public password = signal<string>('');
  public showPassword = signal<boolean>(false);
  public errorMessage = signal<string>('');
  public isSubmitting = signal<boolean>(false);

  public toggleShowPassword(): void {
    this.showPassword.update((val) => !val);
  }

  public async onSubmit(): Promise<void> {
    const pass = this.password().trim();
    if (!pass) {
      this.errorMessage.set('Por favor, ingresá tu contraseña.');
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set('');

    try {
      const res = await this.authService.login(pass);
      if (!res.success) {
        this.errorMessage.set(res.message || 'Contraseña incorrecta.');
      } else {
        this.password.set('');
      }
    } catch (err: any) {
      this.errorMessage.set(err?.message || 'Error al verificar credenciales.');
    } finally {
      this.isSubmitting.set(false);
    }
  }
}
