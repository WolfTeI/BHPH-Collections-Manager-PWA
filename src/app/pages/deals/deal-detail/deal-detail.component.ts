import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EnrichedDeal, Payment } from '../../../core/models';
import { DealStoreService } from '../../../core/services/deal-store.service';
import { I18nService } from '../../../core/services/i18n.service';
import { ToastService } from '../../../core/services/toast.service';
import { AppCurrencyPipe, AppDatePipe } from '../../../core/pipes';
import { GlassButtonComponent, DealReportModalComponent } from '../../../components';

/**
 * Componente modular para el Detalle Exhaustivo de un Deal/Cliente BHPH.
 * Visualiza perfil del comprador, datos de contacto, tarjeta de promesa de pago (PTP),
 * matriz de saldos de capital/interés/PUP y accesos rápidos de cobranza.
 */
@Component({
  selector: 'app-deal-detail',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    AppCurrencyPipe,
    AppDatePipe,
    GlassButtonComponent,
    DealReportModalComponent,
  ],
  templateUrl: './deal-detail.component.html',
  styleUrls: ['./deal-detail.component.css'],
})
export class DealDetailComponent {
  public store = inject(DealStoreService);
  public i18n = inject(I18nService);
  private toast = inject(ToastService);

  @Input({ required: true }) deal!: EnrichedDeal;
  @Output() back = new EventEmitter<void>();

  public showReportModal = signal<boolean>(false);

  public onBackToList(): void {
    this.back.emit();
  }

  public onOpenManualPayment(dealId: string): void {
    this.store.openManualPayModal(dealId);
  }

  public onOpenContractModal(deal: EnrichedDeal): void {
    this.store.openContractModal(deal);
  }

  public onCopyCustomerMessage(deal: EnrichedDeal): void {
    this.store.copyCustomerMessage(deal);
  }

  public onOpenReceipt(paymentId?: number): void {
    this.store.openReceipt(paymentId);
  }

  public callPhone(deal: EnrichedDeal): void {
    if (!deal.phone) {
      this.toast.info('No hay teléfono registrado. Podés configurarlo ahora.');
      this.store.openEditDealModal(deal);
      return;
    }
    window.open(`tel:${deal.phone}`, '_self');
  }

  public sendEmail(deal: EnrichedDeal): void {
    if (!deal.email) {
      this.toast.info('No hay correo registrado. Podés configurarlo ahora.');
      this.store.openEditDealModal(deal);
      return;
    }
    window.open(`mailto:${deal.email}`, '_blank');
  }

  public onEditCustomer(deal: EnrichedDeal): void {
    this.store.openEditDealModal(deal);
  }

  public async onEditWhatsAppGroup(deal: EnrichedDeal): Promise<void> {
    const current = deal.whatsapp_group_url || '';
    const res = window.prompt(
      `Enlace del Grupo de WhatsApp para ${deal.buyer_name} (Cuenta #${deal.deal_id}):\n\nPegá el enlace de invitación (ej: https://chat.whatsapp.com/...):`,
      current
    );
    if (res === null) return;
    await this.store.updateDealWhatsAppGroup(deal.deal_id, res.trim() || undefined);
  }

  public async onChangeCadence(dealId: string, event: Event): Promise<void> {
    const select = event.target as HTMLSelectElement;
    const newCadence = select.value;
    await this.store.updateDealCadence(dealId, newCadence);
  }

  public async onStartRepossession(deal: EnrichedDeal): Promise<void> {
    const confirmRepo = window.confirm(
      `¿Deseas iniciar la orden de embargo/secuestro vehicular para ${deal.buyer_name} (Cuenta #${deal.deal_id})?\n\nLa cuenta NO se cerrará ni se cancelará su deuda hasta que se asiente la reposición física de la unidad.`
    );
    if (!confirmRepo) return;
    const note = window.prompt(
      'Ingrese notas u orden de la agencia de reposición (opcional):',
      'Orden de secuestro emitida a la grúa / Búsqueda activa de la unidad.'
    );
    await this.store.startRepossession(deal.deal_id, note || undefined);
  }

  public async onConfirmUnitRepossessed(deal: EnrichedDeal): Promise<void> {
    const confirmDone = window.confirm(
      `¿Confirmar que la unidad de ${deal.buyer_name} (Cuenta #${deal.deal_id}) ha sido RECUPERADA FÍSICAMENTE e ingresó al lote?\n\nEsto cerrará el contrato por reposición vehicular.`
    );
    if (!confirmDone) return;
    const note = window.prompt(
      'Detalle de ingreso al lote (kilometraje, estado, depósito):',
      'Unidad ingresada al lote por la grúa. Reposición física completada.'
    );
    await this.store.confirmUnitRepossessed(deal.deal_id, note || undefined);
  }

  public async onAbortRepossession(deal: EnrichedDeal): Promise<void> {
    const confirmAbort = window.confirm(
      `¿Deseas ABORTAR la orden de embargo para ${deal.buyer_name} (Cuenta #${deal.deal_id})?\n\nLa cuenta regresará al estado regular y se registrará el acuerdo en la bitácora.`
    );
    if (!confirmAbort) return;
    const note = window.prompt(
      'Motivo del aborto / Detalle del arreglo de pago acordado:',
      'Cliente acordó regularización / Arreglo de pago pactado.'
    );
    await this.store.abortRepossession(deal.deal_id, note || undefined);
  }

  public async onMarkPaidOff(deal: EnrichedDeal): Promise<void> {
    const d = this.i18n.t().dialogs;
    const confirmPayoff = window.confirm(d.confirmPayoff(deal.buyer_name, deal.deal_id));
    if (!confirmPayoff) return;
    const note = window.prompt(d.payoffPrompt, d.payoffPromptDefault);
    await this.store.markDealPaidOff(deal.deal_id, note || undefined);
  }

  public async onMarkChargedOff(deal: EnrichedDeal): Promise<void> {
    const isEs = this.i18n.currentLang() === 'es';
    const msg = isEs
      ? `¿Confirmás el CASTIGO CONTABLE (Charge-Off) para ${deal.buyer_name} (Cuenta #${deal.deal_id})?\n\n` +
        `• La cuenta saldrá de la gestión de cobro activa.\n` +
        `• El contrato se trasladará a la pestaña de Recupero Vehicular (Repo - Estado Final).\n` +
        `• Podrás reactivarla en cualquier momento si el cliente reanuda pagos.`
      : `Confirm CHARGE-OFF for ${deal.buyer_name} (Deal #${deal.deal_id})?\n\n` +
        `• Account will be removed from active collections.\n` +
        `• Deal will move to Vehicle Repossession (Repo - Final State).\n` +
        `• You can reactivate it at any time if payment resumes.`;

    if (!window.confirm(msg)) return;

    const defaultNote = isEs
      ? 'Incobrabilidad confirmada / Castigo de cartera (Charge-Off)'
      : 'Confirmed uncollectible / Charged-Off';

    const note = window.prompt(
      isEs ? 'Detalle u observaciones del Charge-Off (opcional):' : 'Charge-Off notes (optional):',
      defaultNote
    );

    if (note === null) return;
    await this.store.markDealChargedOff(deal.deal_id, note || undefined);
  }

  public async onMarkCancelled(deal: EnrichedDeal): Promise<void> {
    const isEs = this.i18n.currentLang() === 'es';
    const msg = isEs
      ? `¿Confirmás la ANULACIÓN / CANCELACIÓN del contrato #${deal.deal_id} (${deal.buyer_name})?\n\n` +
        `• La deuda exigible y cuotas restantes se anularán.\n` +
        `• El contrato se trasladará a la pestaña de Cuentas Inactivas (Canceladas).\n` +
        `• Quedará registro de auditoría del motivo de anulación.`
      : `Confirm CANCELLATION for Deal #${deal.deal_id} (${deal.buyer_name})?\n\n` +
        `• Due balance and remaining installments will be zeroed.\n` +
        `• Deal will move to Inactive Accounts (Cancelled).\n` +
        `• Audit record will be kept for cancellation reason.`;

    if (!window.confirm(msg)) return;

    const defaultNote = isEs
      ? 'Contrato anulado / rescisión de operación'
      : 'Deal cancelled / contract voided';

    const note = window.prompt(
      isEs ? 'Motivo de la cancelación (quedará en la bitácora):' : 'Cancellation reason (will be logged in audit):',
      defaultNote
    );

    if (note === null) return;
    await this.store.markDealCancelled(deal.deal_id, note || undefined);
  }

  public async onReactivateDeal(deal: EnrichedDeal): Promise<void> {
    const isEs = this.i18n.currentLang() === 'es';
    const msg = isEs
      ? `¿Estás seguro de reactivar el contrato #${deal.deal_id} (${deal.buyer_name})?\n\nLa cuenta volverá al estado Activo/En Mora y quedará disponible para seguir cobrándose y conciliando pagos.`
      : `Are you sure you want to reactivate deal #${deal.deal_id} (${deal.buyer_name})?\n\nAccount will return to Active/Delinquent status and will be available for collections and reconciliation.`;

    if (!window.confirm(msg)) return;
    const note = window.prompt(
      isEs ? 'Motivo de la reactivación (opcional):' : 'Reactivation note (optional):',
      isEs ? 'Reactivación de contrato / Reversión de estado inactivo.' : 'Deal reactivation / Reverted inactive status.'
    );
    await this.store.reactivateDeal(deal.deal_id, note || undefined);
  }

  public onEditInsurance(deal: EnrichedDeal): void {
    this.store.activeInsuranceDeal.set(deal);
  }

  public onCopyInsuranceCanceledMessage(deal: EnrichedDeal): void {
    this.store.copyInsuranceCanceledMessage(deal);
  }

  public onOpenInsuranceCanceledWhatsApp(deal: EnrichedDeal): void {
    this.store.openInsuranceCanceledWhatsApp(deal);
  }

  public onDownloadStatementPdf(_deal: EnrichedDeal): void {
    this.showReportModal.set(true);
  }

  public onCloseReportModal(): void {
    this.showReportModal.set(false);
  }

  public async onRevertPayment(payment: Payment, deal: EnrichedDeal): Promise<void> {
    if (!payment.id) return;
    const isEs = this.i18n.currentLang() === 'es';
    const formattedAmt = `$${Number(payment.amount).toFixed(2)}`;
    const confirmMsg = isEs
      ? `¿Estás seguro de REVERTIR el pago de ${formattedAmt} del ${payment.payment_date} de ${deal.buyer_name} (Cuenta #${deal.deal_id})?\n\n` +
        `⚠️ ATENCIÓN:\n` +
        `• Se anulará el comprobante/recibo oficial de este pago.\n` +
        `• El saldo exigible y balance total del contrato aumentarán en ${formattedAmt}.\n` +
        `• La cuenta recalculará la mora y días de atraso de inmediato.\n` +
        `• Si este pago cubrió cuotas de enganche diferido (PUP), volverán a quedar pendientes.`
      : `Are you sure you want to REVERT payment of ${formattedAmt} on ${payment.payment_date} for ${deal.buyer_name} (Deal #${deal.deal_id})?\n\n` +
        `⚠️ WARNING:\n` +
        `• The official receipt and payment entry will be voided.\n` +
        `• Total balance and due amount will increase by ${formattedAmt}.\n` +
        `• Delinquency status and days past due will be recalculated.\n` +
        `• Covered PUP installments will be reset to unpaid.`;

    if (!window.confirm(confirmMsg)) return;

    const defaultReason = isEs
      ? 'Retorno bancario ACH / Rebote de débito (NSF)'
      : 'ACH return / NSF bounced check';

    const reason = window.prompt(
      isEs ? 'Motivo de la reversión (quedará registrado en la bitácora de auditoría):' : 'Reversal reason (will be logged in audit trail):',
      defaultReason
    );

    if (reason === null) return; // El usuario canceló

    await this.store.revertDealPayment(deal.deal_id, payment.id, reason || undefined);
  }

  public async onRevertBulk(deal: EnrichedDeal): Promise<void> {
    const isEs = this.i18n.currentLang() === 'es';
    const msg = isEs
      ? `¿Confirmás la REVERSIÓN (Buy-Back) de la cuenta #${deal.deal_id} (${deal.buyer_name})?\n\n` +
        `• La cuenta volverá a la gestión de cobro activa en mora.\n` +
        `• Deberás reintegrar a la agencia de cobros el dinero pagado por esta cuenta.\n` +
        `• Quedará registro en la bitácora histórica y restará puntuación al scoring crediticio.`
      : `Confirm BUY-BACK for Deal #${deal.deal_id} (${deal.buyer_name})?\n\n` +
        `• Account will return to active collections.\n` +
        `• Refund must be paid back to collection agency.\n` +
        `• Audit record will be logged and credit score will be penalized.`;

    if (!window.confirm(msg)) return;

    const defaultNote = isEs
      ? 'Mora superior a 10 días / Solicitud formal de Buy-Back de la agencia'
      : 'Delinquency exceeded 10 days / Agency buy-back request';

    const note = window.prompt(
      isEs ? 'Motivo del Buy-Back (quedará en la bitácora):' : 'Buy-Back reason (will be logged):',
      defaultNote
    );

    if (note === null) return;
    await this.store.revertBulkDeal(deal.deal_id, note || undefined);
  }
}

