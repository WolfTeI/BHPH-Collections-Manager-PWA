import { Injectable, inject, signal, computed } from '@angular/core';
import { TauriBridgeService } from '../tauri-bridge.service';
import { ToastService } from '../toast.service';
import { I18nService } from '../i18n.service';
import { PaymentNotice } from '../../models';

/**
 * Store de Dominio para Avisos de Pago y Comprobantes Previos (Payment Notices).
 * Centraliza la ingesta de fotos/capturas (WhatsApp, Cash App, Zelle, ATM),
 * modal de captura y lightbox de previsualización sin acoplarse al store de clientes.
 */
@Injectable({
  providedIn: 'root',
})
export class PaymentNoticeStoreService {
  private readonly tauri = inject(TauriBridgeService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);

  // Estados reactivos con Signals
  public readonly paymentNotices = signal<PaymentNotice[]>([]);
  public readonly activeNoticeModal = signal<boolean>(false);
  public readonly previewNoticeImage = signal<PaymentNotice | null>(null);
  public readonly isLoading = signal<boolean>(false);

  /** Cantidad de avisos de comprobantes pendientes de conciliación bancaria */
  public readonly pendingNoticesCount = computed(() =>
    this.paymentNotices().filter((n) => n.status === 'Pending' || n.status === 'InTransit').length
  );

  /**
   * Carga los avisos de pago desde la base de datos local SQLite.
   */
  public async loadNotices(): Promise<PaymentNotice[]> {
    try {
      const data = await this.tauri.getPaymentNotices();
      this.paymentNotices.set(data);
      return data;
    } catch (err) {
      console.error('[PaymentNoticeStore] Error al cargar avisos de pago:', err);
      return [];
    }
  }

  public openNoticeModal(): void {
    this.activeNoticeModal.set(true);
  }

  public closeNoticeModal(): void {
    this.activeNoticeModal.set(false);
  }

  public openPreview(notice: PaymentNotice): void {
    this.previewNoticeImage.set(notice);
  }

  public closePreview(): void {
    this.previewNoticeImage.set(null);
  }

  /**
   * Registra un nuevo aviso de pago con foto/captura.
   */
  public async createNotice(notice: PaymentNotice, onCreated?: () => Promise<void>): Promise<void> {
    this.isLoading.set(true);
    try {
      await this.tauri.createPaymentNotice(notice);
      this.closeNoticeModal();
      await this.loadNotices();
      if (onCreated) await onCreated();
      this.toast.success(
        this.i18n.currentLang() === 'es'
          ? 'Aviso de pago registrado correctamente.'
          : 'Payment notice created successfully.'
      );
    } catch (err) {
      console.error('Error al registrar aviso de pago:', err);
      this.toast.error(this.i18n.t().dialogs.noticeError(err));
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Descarta un aviso de pago.
   */
  public async dismissNotice(noticeId: number, onDismissed?: () => Promise<void>): Promise<void> {
    try {
      await this.tauri.dismissPaymentNotice(noticeId);
      await this.loadNotices();
      if (onDismissed) await onDismissed();
      this.toast.info(
        this.i18n.currentLang() === 'es'
          ? 'Aviso de pago descartado.'
          : 'Payment notice dismissed.'
      );
    } catch (err) {
      console.error('Error al descartar aviso de pago:', err);
    }
  }
}
