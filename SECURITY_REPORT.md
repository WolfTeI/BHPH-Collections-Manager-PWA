# Informe de Seguridad (SECURITY_REPORT.md)
## Clientes BHPH v2.0 — Desktop (Tauri Thin Client) & PWA Mobile-First (WolfTeI)

## 1. Auditoría de Stack y Dependencias
- **`reqwest` con `rustls-tls` (Desktop):** Comunicación HTTPS TLS 1.3 pura en Rust hacia `Server Gatos Garage` sin depender de OpenSSL del sistema ni almacenar datos sensibles en SQLite local (ISO 27001 Control 8.24).
- **Angular v22 (`HttpClient` + `cloudJwtInterceptor` en PWA):** Escapado automático del DOM contra XSS, `strictTemplates: true` y almacenamiento del JWT exclusivamente en `sessionStorage` de corta duración (se limpia al cerrar la pestaña móvil).
- **`rfd` + `tauri-plugin-opener` (Desktop):** Diálogos de archivos controlados por el usuario y apertura estricta de esquemas validados (`https://`, `whatsapp://`).

## 2. Mapa de Comandos Locales Expuestos (Desktop Thin Client)
| Comando Tauri | Nivel | Mecanismo de Seguridad |
| :--- | :--- | :--- |
| `check_cloud_health` | Local App | Verifica conectividad contra `/api/v1/health` con timeout de 30s. |
| `get_cloud_connection` / `set_cloud_server_url` | Local App | Valida esquema `https://` o `http://`; persiste en disco solo la URL del servidor (`access_token = None` en disco). |
| `cloud_login` / `cloud_logout` | Local App | Autentica contra `/api/v1/auth/login` y mantiene el JWT únicamente en memoria (`RwLock`) de la sesión activa. |
| `cloud_request` | Autenticado JWT | Proxy tipado (`GET/POST/PUT/DELETE`) que inyecta `Authorization: Bearer <jwt>`; la autorización final RBAC se valida siempre en `Server Gatos Garage` (OWASP A01). |
| `open_whatsapp_native` / `open_external_url` / `save_file_dialog` | Local App | Sanitización numérica estricta de teléfonos, lista blanca de protocolos y `CREATE_NO_WINDOW` (OWASP A03). |

## 3. Estrategia de Sanitización y Prevención (OWASP Top 10)
- **Cero datos financieros en reposo en terminales/celulares:** Al eliminar SQLite local del cliente, el robo o extravío de una PC o celular no compromete la cartera de clientes.
- **Prevención de XSS / Template Injection:** Interpolación plana de marcadores `{{...}}` en `renderNoticeTemplate` y sanitización nativa de Angular.
- **RBAC Server-Side (OWASP A01):** Ocultar botones en la UI móvil para el rol `accountant` es solo ergonómico; cada escritura es validada criptográficamente en `Server Gatos Garage`.
