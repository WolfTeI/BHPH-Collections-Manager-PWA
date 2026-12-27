import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';

/**
 * Pantalla de inicio de sesión cloud (JWT + RBAC) de la PWA (OWASP A07).
 * Autentica contra `Server Gatos Garage` (`/api/v1/auth/login`).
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

  public username = signal<string>('');
  public password = signal<string>('');
  public showPassword = signal<boolean>(false);
  public errorMessage = signal<string>('');
  public isSubmitting = signal<boolean>(false);

  public toggleShowPassword(): void {
    this.showPassword.update((val) => !val);
  }

  public async onSubmit(): Promise<void> {
    const user = this.username().trim();
    const pass = this.password();

    if (!user || !pass) {
      this.errorMessage.set('Por favor, ingresá tu usuario y contraseña.');
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set('');

    try {
      const res = await this.authService.login(user, pass);
      if (!res.success) {
        this.errorMessage.set(res.message || 'Usuario o contraseña incorrectos.');
      } else {
        this.password.set('');
      }
    } catch {
      this.errorMessage.set('Error al verificar credenciales.');
    } finally {
      this.isSubmitting.set(false);
    }
  }
}
