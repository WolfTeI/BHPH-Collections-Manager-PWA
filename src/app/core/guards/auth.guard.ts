import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * Guard de autenticación funcional (OWASP A01 & A07).
 * Valida de forma síncrona/reactiva que el usuario tenga acceso concedido antes de activar cualquier ruta protegida.
 */
export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  // Asegurar que el estado inicial de SQLite se haya resuelto
  await auth.ensureInitialized();

  if (auth.isAuthEnabled() && !auth.isAuthenticated()) {
    return router.createUrlTree(['/login'], {
      queryParams: { returnUrl: state.url !== '/login' ? state.url : '/dashboard' },
    });
  }

  return true;
};

/**
 * Guard de invitados para la pantalla de Login.
 * Si la autenticación no está habilitada o el usuario ya inició sesión, redirige directamente al Dashboard.
 */
export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  await auth.ensureInitialized();

  if (!auth.isAuthEnabled() || auth.isAuthenticated()) {
    return router.createUrlTree(['/dashboard']);
  }

  return true;
};
