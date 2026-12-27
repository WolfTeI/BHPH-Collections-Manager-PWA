import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * Guard de autenticación funcional (OWASP A01 & A07).
 * Redirige a `/login` si no hay sesión y fuerza `/change-password` si el usuario
 * debe actualizar su contraseña en el primer inicio de sesión.
 */
export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  await auth.ensureInitialized();

  if (!auth.isAuthenticated()) {
    return router.createUrlTree(['/login'], {
      queryParams: { returnUrl: state.url !== '/login' ? state.url : '/dashboard' },
    });
  }

  if (auth.mustChangePassword()) {
    return router.createUrlTree(['/change-password']);
  }

  return true;
};

/**
 * Guard para la pantalla obligatoria de cambio de contraseña.
 * Solo permite acceder a usuarios con sesión activa.
 */
export const requireSessionGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  await auth.ensureInitialized();

  if (!auth.isAuthenticated()) {
    return router.createUrlTree(['/login']);
  }

  return true;
};

/**
 * Guard exclusivo para el panel de gestión de usuarios (`admin` + `is_tech`).
 */
export const techAdminGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  await auth.ensureInitialized();

  if (!auth.isAuthenticated()) {
    return router.createUrlTree(['/login']);
  }
  if (auth.mustChangePassword()) {
    return router.createUrlTree(['/change-password']);
  }
  if (!auth.isTechAdmin()) {
    return router.createUrlTree(['/dashboard']);
  }

  return true;
};

/**
 * Guard de invitados para la pantalla de Login.
 */
export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  await auth.ensureInitialized();

  if (auth.isAuthenticated()) {
    return router.createUrlTree([
      auth.mustChangePassword() ? '/change-password' : '/dashboard',
    ]);
  }

  return true;
};
