import { Injectable, signal } from '@angular/core';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  type: ToastType;
  title?: string;
  message: string;
  durationMs: number;
}

/**
 * Servicio reactivo centralizado para notificaciones tipo Toast / Snackbar.
 * Reemplaza de forma nativa e interactiva cualquier alert() del navegador,
 * y opcionalmente despacha notificaciones nativas de Windows mediante el Notification API.
 */
@Injectable({
  providedIn: 'root',
})
export class ToastService {
  public toasts = signal<ToastItem[]>([]);

  /**
   * Muestra un toast de éxito.
   */
  public success(message: string, title?: string, durationMs: number = 4000): void {
    this.addToast('success', message, title, durationMs);
  }

  /**
   * Muestra un toast de error o alerta crítica.
   */
  public error(message: string, title?: string, durationMs: number = 6000): void {
    this.addToast('error', message, title, durationMs);
  }

  /**
   * Muestra un toast de advertencia.
   */
  public warning(message: string, title?: string, durationMs: number = 5000): void {
    this.addToast('warning', message, title, durationMs);
  }

  /**
   * Muestra un toast informativo.
   */
  public info(message: string, title?: string, durationMs: number = 4000): void {
    this.addToast('info', message, title, durationMs);
  }

  /**
   * Elimina un toast por su identificador único.
   */
  public dismiss(id: string): void {
    this.toasts.update((current) => current.filter((t) => t.id !== id));
  }

  /**
   * Envía una notificación nativa al Centro de Notificaciones de Windows si hay permisos.
   */
  public async sendWindowsNotification(title: string, body: string, icon: string = '🚗'): Promise<void> {
    try {
      if ('Notification' in window) {
        if (Notification.permission === 'default') {
          await Notification.requestPermission();
        }
        if (Notification.permission === 'granted') {
          new Notification(title, {
            body,
            icon,
            silent: false,
          });
        }
      }
    } catch (e) {
      console.warn('No se pudo enviar notificación nativa de Windows:', e);
    }
  }

  private addToast(type: ToastType, message: string, title?: string, durationMs: number = 4000): void {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const newToast: ToastItem = {
      id,
      type,
      title,
      message,
      durationMs,
    };

    this.toasts.update((current) => [...current, newToast]);

    if (durationMs > 0) {
      setTimeout(() => {
        this.dismiss(id);
      }, durationMs);
    }
  }
}
