import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EnrichedDeal, PaymentFrequency } from '../../core/models';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';

/**
 * Modal reactivo para editar la información de contacto y ficha técnica de un Deal/Cliente.
 * Permite actualizar teléfono (WhatsApp/llamadas), email, nombre, auto, stock, VIN y frecuencia de pago en SQLite.
 */
@Component({
  selector: 'app-edit-deal-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './edit-deal-modal.component.html',
  styleUrls: ['./edit-deal-modal.component.css'],
})
export class EditDealModalComponent implements OnInit {
  public i18n = inject(I18nService);
  private toast = inject(ToastService);

  @Input({ required: true }) deal!: EnrichedDeal;
  @Output() close = new EventEmitter<void>();
  @Output() submitEdit = new EventEmitter<{
    dealId: string;
    buyerName: string;
    phone?: string;
    email?: string;
    vehicleDesc: string;
    stockNo?: string;
    vin?: string;
    paymentFrequency?: PaymentFrequency;
    whatsappGroupUrl?: string;
  }>();

  public buyerName = signal<string>('');
  public phone = signal<string>('');
  public email = signal<string>('');
  public vehicleDesc = signal<string>('');
  public stockNo = signal<string>('');
  public vin = signal<string>('');
  public paymentFrequency = signal<PaymentFrequency>('BIWEEKLY');
  public whatsappGroupUrl = signal<string>('');

  ngOnInit(): void {
    if (this.deal) {
      this.buyerName.set(this.deal.buyer_name || '');
      this.phone.set(this.deal.phone || '');
      this.email.set(this.deal.email || '');
      this.vehicleDesc.set(this.deal.vehicle_desc || '');
      this.stockNo.set(this.deal.stock_no || '');
      this.vin.set(this.deal.vin || '');
      this.paymentFrequency.set(this.deal.payment_frequency || 'BIWEEKLY');
      this.whatsappGroupUrl.set(this.deal.whatsapp_group_url || '');
    }
  }

  public onSubmit(): void {
    if (!this.deal) return;

    const trimmedName = this.buyerName().trim();
    if (!trimmedName) {
      this.toast.warning('El nombre del cliente no puede estar vacío.');
      return;
    }

    const trimmedEmail = this.email().trim();
    if (trimmedEmail && (!trimmedEmail.includes('@') || !trimmedEmail.includes('.'))) {
      this.toast.warning('El formato del correo electrónico ingresado es inválido.');
      return;
    }

    this.submitEdit.emit({
      dealId: this.deal.deal_id,
      buyerName: trimmedName,
      phone: this.phone().trim() || undefined,
      email: trimmedEmail || undefined,
      vehicleDesc: this.vehicleDesc().trim() || this.deal.vehicle_desc,
      stockNo: this.stockNo().trim() || undefined,
      vin: this.vin().trim().toUpperCase() || undefined,
      paymentFrequency: this.paymentFrequency(),
      whatsappGroupUrl: this.whatsappGroupUrl().trim() || undefined,
    });
  }
}
