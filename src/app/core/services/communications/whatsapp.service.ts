import { Injectable, inject, signal } from '@angular/core';
import { TauriBridgeService } from '../tauri-bridge.service';
import { ToastService } from '../toast.service';
import { I18nService } from '../i18n.service';
import { EnrichedDeal } from '../../models';

/**
 * Contrato extensible para futuros proveedores automatizados (ej: Twilio, WhatsApp Cloud API).
 */
export interface WhatsAppAutomatedProvider {
  sendMessage(toPhone: string, messageText: string): Promise<{ success: boolean; messageId?: string; error?: string }>;
}

/**
 * Servicio modular de WhatsApp.
 * Centraliza la sanitización de teléfonos estadounidenses, integración nativa exclusiva
 * con la aplicación oficial de WhatsApp para Windows, copiado al portapapeles y extensión a Twilio.
 * Por diseño profesional, no utiliza ni abre pestañas en navegadores web.
 */
@Injectable({
  providedIn: 'root',
})
export class WhatsAppService {
  private readonly tauri = inject(TauriBridgeService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);

  /** Indica si la aplicación nativa de WhatsApp para Windows fue detectada en el sistema */
  public readonly isDesktopInstalled = signal<boolean>(false);

  /** ID del deal cuyo mensaje fue copiado recientemente (para feedback visual reactivo) */
  public readonly copiedId = signal<string | null>(null);

  /** Proveedor automatizado opcional (para futura inyección de Twilio) */
  private automatedProvider: WhatsAppAutomatedProvider | null = null;

  constructor() {
    this.detectCapabilities();
  }

  /**
   * Consulta al backend de Rust si la aplicación de escritorio de WhatsApp está registrada en Windows.
   */
  public async detectCapabilities(): Promise<boolean> {
    try {
      const caps = await this.tauri.checkSystemMessagingCapabilities();
      this.isDesktopInstalled.set(caps.is_whatsapp_installed);
      return caps.is_whatsapp_installed;
    } catch (err) {
      console.warn('[WhatsAppService] No se pudieron detectar capacidades del SO:', err);
      this.isDesktopInstalled.set(false);
      return false;
    }
  }

  /**
   * Configura un proveedor automatizado externo (e.g. Twilio) para envíos desatendidos.
   */
  public registerAutomatedProvider(provider: WhatsAppAutomatedProvider): void {
    this.automatedProvider = provider;
  }

  /**
   * Limpia y normaliza un número de teléfono a formato internacional de EE.UU. (+1).
   */
  public formatUsPhone(rawPhone: string | null | undefined): string | null {
    if (!rawPhone) return null;
    const digits = rawPhone.replace(/\D/g, '');
    if (digits.length < 7) return null;

    if (digits.length === 10) {
      return '1' + digits;
    }
    return digits;
  }

  /**
   * Abre directamente la conversación en la aplicación nativa de WhatsApp para Windows con el texto precargado.
   * No utiliza navegadores web bajo ninguna circunstancia.
   */
  public async openChat(rawPhone: string | null | undefined, message: string, clientName?: string): Promise<void> {
    const formattedPhone = this.formatUsPhone(rawPhone);
    if (!formattedPhone) {
      this.toast.warning(
        `El cliente ${clientName || 'seleccionado'} no tiene un número telefónico válido registrado.`,
        'Teléfono no disponible'
      );
      return;
    }

    try {
      await this.tauri.openWhatsAppNative(formattedPhone, message);
    } catch (err) {
      console.error('[WhatsAppService] Error al abrir WhatsApp nativo:', err);
      this.toast.error(
        'No se pudo abrir WhatsApp Desktop. Verificá que la aplicación oficial de WhatsApp para Windows esté instalada.',
        'Error de WhatsApp'
      );
    }
  }

  /**
   * Copia el mensaje al portapapeles con feedback instantáneo y marca reactiva de éxito.
   */
  public async copyMessage(message: string, dealId?: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(message);
      if (dealId) {
        this.copiedId.set(dealId);
        setTimeout(() => {
          if (this.copiedId() === dealId) {
            this.copiedId.set(null);
          }
        }, 2500);
      }
      this.toast.info('Mensaje copiado al portapapeles listo para enviar.', 'Copiado');
    } catch {
      this.toast.error('No se pudo acceder al portapapeles.', 'Error');
    }
  }

  // --- MÉTODOS DE NEGOCIO BHPH ---

  /**
   * Normaliza un enlace de invitación a grupo de WhatsApp (https://chat.whatsapp.com/...)
   * al protocolo nativo de escritorio (whatsapp://chat/?code=...) para evitar abrir
   * el navegador web (Chrome, Edge) y lanzar directamente la aplicación de escritorio.
   */
  public normalizeGroupUrl(rawUrl: string): string {
    const trimmed = rawUrl.trim();
    const match = trimmed.match(/chat\.whatsapp\.com\/([A-Za-z0-9_-]+)/);
    if (match && match[1]) {
      return `whatsapp://chat/?code=${match[1]}`;
    }
    return trimmed;
  }

  /**
   * Abre el grupo de WhatsApp o el chat individual del cliente.
   * Si el contrato tiene configurado un enlace de grupo (https://chat.whatsapp.com/...),
   * copia automáticamente el mensaje oficial al portapapeles y abre el grupo en WhatsApp Desktop
   * mediante el protocolo nativo directo whatsapp://chat/?code=... (sin pasar por Chrome).
   * Si no tiene enlace de grupo, abre la conversación privada 1 a 1 con el texto precargado.
   */
  public async openDealWhatsApp(deal: EnrichedDeal, message: string): Promise<void> {
    const rawGroupUrl = deal.whatsapp_group_url?.trim();
    if (rawGroupUrl) {
      // 1. Copiar mensaje oficial al portapapeles con feedback reactivo
      await this.copyMessage(message, deal.deal_id);

      // 2. Normalizar a protocolo nativo para saltear el navegador Chrome/Edge
      const targetUrl = this.normalizeGroupUrl(rawGroupUrl);

      // 3. Abrir directamente en la app de escritorio de WhatsApp
      await this.tauri.openUrl(targetUrl);

      this.toast.info(
        'Abriendo grupo en WhatsApp Desktop... El mensaje oficial fue copiado al portapapeles (pegalo con Ctrl + V).',
        'Grupo WhatsApp'
      );
      return;
    }

    // Fallback: Abrir chat privado 1 a 1
    await this.openChat(deal.phone, message, deal.buyer_name || deal.deal_id);
  }

  /**
   * Envía o abre el recordatorio periódico de pago de un Deal.
   */
  public async sendDealReminder(deal: EnrichedDeal): Promise<void> {
    const message = this.i18n.generateCustomerMessage(deal);
    await this.openDealWhatsApp(deal, message);
  }

  /**
   * Envía o abre la intimación de 24 horas por póliza de seguro cancelada.
   */
  public async sendInsuranceCanceledNotice(deal: EnrichedDeal): Promise<void> {
    const message = this.i18n.generateInsuranceCanceledMessage(deal);
    await this.openDealWhatsApp(deal, message);
  }

  /**
   * Envía o abre el recordatorio preventivo de renovación de seguro.
   */
  public async sendInsuranceRenewalNotice(deal: EnrichedDeal): Promise<void> {
    const message = this.i18n.generateInsuranceRenewalMessage(deal);
    await this.openDealWhatsApp(deal, message);
  }

  /**
   * Ejecuta el envío automatizado desatendido mediante proveedor externo (Twilio / API), si está configurado.
   */
  public async sendAutomated(rawPhone: string, message: string): Promise<boolean> {
    if (!this.automatedProvider) {
      throw new Error('No hay un proveedor automatizado de WhatsApp (ej: Twilio) configurado.');
    }
    const phone = this.formatUsPhone(rawPhone);
    if (!phone) throw new Error('Número telefónico inválido.');
    const result = await this.automatedProvider.sendMessage(phone, message);
    return result.success;
  }
}
