import { Injectable, inject, signal } from '@angular/core';
import { TauriBridgeService } from '../tauri-bridge.service';
import { ToastService } from '../toast.service';
import { EnrichedDeal } from '../../models';

/**
 * Contrato extensible para futuros proveedores de correo transaccional (ej: SendGrid, Resend, SMTP, AWS SES).
 */
export interface EmailAutomatedProvider {
  sendEmail(toEmail: string, subject: string, bodyText: string, htmlBody?: string): Promise<{ success: boolean; id?: string; error?: string }>;
}

/**
 * Servicio modular de Correo Electrónico.
 * Centraliza la creación de correos formales (estados de cuenta, avisos de mora, seguros),
 * apertura a través del cliente de correo del sistema (Outlook/Thunderbird/Mailto) y
 * arquitectura lista para servicios automatizados en el backend/cloud.
 */
@Injectable({
  providedIn: 'root',
})
export class EmailService {
  private readonly tauri = inject(TauriBridgeService);
  private readonly toast = inject(ToastService);

  /** Indica si se detectó un cliente de correo configurado en el sistema operativo */
  public readonly hasDefaultClient = signal<boolean>(true);

  /** Nombre del cliente de correo detectado (ej: Microsoft Outlook) */
  public readonly clientName = signal<string | null>(null);

  /** Proveedor automatizado opcional para envíos desatendidos */
  private automatedProvider: EmailAutomatedProvider | null = null;

  constructor() {
    this.detectCapabilities();
  }

  /**
   * Consulta al backend de Rust sobre el cliente de correo predeterminado del sistema.
   */
  public async detectCapabilities(): Promise<void> {
    try {
      const caps = await this.tauri.checkSystemMessagingCapabilities();
      this.hasDefaultClient.set(caps.has_default_mail_client);
      this.clientName.set(caps.mail_client_name);
    } catch {
      this.hasDefaultClient.set(true);
      this.clientName.set(null);
    }
  }

  /**
   * Registra un proveedor automatizado externo para envíos directos sin cliente de correo local.
   */
  public registerAutomatedProvider(provider: EmailAutomatedProvider): void {
    this.automatedProvider = provider;
  }

  /**
   * Abre el cliente de correo local del sistema con el destinatario, asunto y cuerpo precargados.
   */
  public async openMailto(toEmail: string, subject: string, body: string): Promise<void> {
    if (!toEmail || !toEmail.includes('@')) {
      this.toast.warning('La cuenta no tiene un correo electrónico válido registrado.', 'Correo inválido');
      return;
    }

    const mailtoUrl = `mailto:${encodeURIComponent(toEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    await this.tauri.openUrl(mailtoUrl);
    this.toast.info('Abriendo cliente de correo...', 'Correo');
  }

  // --- MÉTODOS DE NEGOCIO BHPH ---

  /**
   * Genera y abre un correo con el estado de cuenta y resumen de deuda.
   */
  public async sendStatementEmail(deal: EnrichedDeal, customerEmail: string): Promise<void> {
    const firstName = deal.buyer_name.split(' ')[0] || 'Customer';
    const subject = `Account Statement - #${deal.deal_id} (${deal.vehicle_desc}) - Gato's Garage / Ferni's Garage`;
    const body = `Dear ${firstName},\n\nPlease find the account statement for your vehicle agreement #${deal.deal_id} (${deal.vehicle_desc}).\n\nCurrent Balance: $${(deal.total_balance || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}\nNext Payment Due: ${deal.next_due_date || 'N/A'}\nScheduled Payment: $${(deal.due_amount || deal.contracted_payment || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}\n\nIf you have any questions or would like to confirm your payment, please contact our office at (754) 209-5840 or reply to this email.\n\nBest regards,\nGato's Garage LLC / Ferni's Garage`;

    await this.openMailto(customerEmail, subject, body);
  }

  /**
   * Genera y abre un correo formal de aviso de mora o pago atrasado.
   */
  public async sendPastDueEmail(deal: EnrichedDeal, customerEmail: string): Promise<void> {
    const firstName = deal.buyer_name.split(' ')[0] || 'Customer';
    const subject = `PAST DUE NOTICE: Account #${deal.deal_id} - Gato's Garage / Ferni's Garage`;
    const body = `URGENT NOTICE\n\nDear ${firstName},\n\nThis is an official notice regarding your account #${deal.deal_id} for the vehicle ${deal.vehicle_desc}.\n\nAccording to our records, your payment of $${(deal.due_amount || deal.contracted_payment || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })} is currently ${deal.days_past_due} day(s) past due.\n\nPlease remit payment immediately via Zelle or call our office at (754) 209-5840 to discuss a payment arrangement and avoid further collection procedures.\n\nThank you for your prompt attention to this matter.\n\nAccounts Receivable Department\nGato's Garage / Ferni's Garage`;

    await this.openMailto(customerEmail, subject, body);
  }

  /**
   * Genera y abre un correo formal requiriendo comprobante de seguro vehicular activo.
   */
  public async sendInsuranceRequestEmail(deal: EnrichedDeal, customerEmail: string): Promise<void> {
    const firstName = deal.buyer_name.split(' ')[0] || 'Customer';
    const subject = `IMPORTANT: Proof of Insurance Required - Deal #${deal.deal_id} (${deal.vehicle_desc})`;
    const body = `Dear ${firstName},\n\nWe require an updated copy of your active auto insurance policy for your vehicle #${deal.deal_id} (${deal.vehicle_desc}).\n\nUnder your agreement terms, continuous comprehensive and collision insurance coverage is mandatory. Please reply to this email with a copy of your current insurance card or declaration page within 24 hours.\n\nThank you for your cooperation.\n\nGato's Garage / Ferni's Garage\nPhone: (754) 209-5840`;

    await this.openMailto(customerEmail, subject, body);
  }
}
