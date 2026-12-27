import { HttpInterceptorFn } from '@angular/common/http';

/** Clave de sesión en `sessionStorage` para el JWT emitido por `Server Gatos Garage`. */
export const CLOUD_JWT_SESSION_KEY = 'bhph_cloud_jwt';
/** Clave para recordar la URL base del servidor en la PWA móvil. */
export const CLOUD_API_URL_KEY = 'bhph_cloud_api_url';

/**
 * Interceptor funcional HTTP que adjunta el Bearer Token JWT en todas las llamadas
 * de la PWA hacia `Server Gatos Garage` (`/api/v1/*`).
 */
export const cloudJwtInterceptor: HttpInterceptorFn = (req, next) => {
  const token = typeof sessionStorage !== 'undefined'
    ? sessionStorage.getItem(CLOUD_JWT_SESSION_KEY)
    : null;

  if (!token) {
    return next(req);
  }

  return next(
    req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    })
  );
};
