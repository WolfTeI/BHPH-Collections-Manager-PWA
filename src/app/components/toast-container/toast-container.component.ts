import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService, ToastItem } from '../../core/services/toast.service';

/**
 * Componente contenedor visual para la renderización de Toasts y Snackbars nativos.
 * Posicionado flotante con animaciones fluidas y diseño temático oscuro.
 */
@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './toast-container.component.html',
  styleUrls: ['./toast-container.component.css'],
})
export class ToastContainerComponent {
  public toastService = inject(ToastService);

  public getIcon(type: string): string {
    switch (type) {
      case 'success':
        return '✅';
      case 'error':
        return '🚨';
      case 'warning':
        return '⚠️';
      case 'info':
      default:
        return 'ℹ️';
    }
  }

  public onDismiss(id: string): void {
    this.toastService.dismiss(id);
  }
}
