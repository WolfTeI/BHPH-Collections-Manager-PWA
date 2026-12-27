import { Component, EventEmitter, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Deal } from '../../core/models';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';

/**
 * Modal reactivo para dar de alta un nuevo Contrato / Deal de forma 100% manual.
 * Permite ingresar la ficha del cliente, vehículo y condiciones financieras iniciales.
 */
@Component({
  selector: 'app-create-deal-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './create-deal-modal.component.html',
  styleUrls: ['./create-deal-modal.component.css'],
})
export class CreateDealModalComponent {
  public i18n = inject(I18nService);
  private toast = inject(ToastService);

  @Output() close = new EventEmitter<void>();
  @Output() saveDeal = new EventEmitter<Deal>();

  // Datos del Cliente y Ficha
  public dealId = signal<string>('');
  public buyerName = signal<string>('');
  public phone = signal<string>('');
  public email = signal<string>('');
  public vehicleDesc = signal<string>('');
  public stockNo = signal<string>('');
  public vin = signal<string>('');
  public whatsappGroupUrl = signal<string>('');

  // Condiciones Financieras
  public dealDate = signal<string>(new Date().toISOString().substring(0, 10));
  public totalBalance = signal<number>(5000);
  public contractedPayment = signal<number>(400);
  public dueAmount = signal<number>(400);
  public nextDueDate = signal<string>(
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().substring(0, 10)
  );
  public downPaymentBalance = signal<number>(0);

  public onSubmit(): void {
    const id = this.dealId().trim();
    const name = this.buyerName().trim();
    const vehicle = this.vehicleDesc().trim();

    if (!id) {
      this.toast.warning('El número de cuenta / Deal ID es obligatorio.');
      return;
    }
    if (!name) {
      this.toast.warning('El nombre del comprador es obligatorio.');
      return;
    }
    if (!vehicle) {
      this.toast.warning('La descripción del vehículo es obligatoria.');
      return;
    }

    const newDeal: Deal = {
      deal_id: id,
      buyer_name: name,
      phone: this.phone().trim() || undefined,
      email: this.email().trim() || undefined,
      vehicle_desc: vehicle,
      stock_no: this.stockNo().trim() || undefined,
      vin: this.vin().trim() || undefined,
      deal_date: this.dealDate(),
      principal_balance: Number(this.totalBalance()) || 0,
      interest_balance: 0,
      total_balance: Number(this.totalBalance()) || 0,
      contracted_payment: Number(this.contractedPayment()) || 0,
      due_amount: Number(this.dueAmount()) || 0,
      next_due_date: this.nextDueDate(),
      days_past_due: 0,
      remaining_payments: Math.ceil(
        (Number(this.totalBalance()) || 0) / (Number(this.contractedPayment()) || 1)
      ),
      down_payment_balance: Number(this.downPaymentBalance()) || 0,
      status: 'Active',
      whatsapp_group_url: this.whatsappGroupUrl().trim() || undefined,
    };

    this.saveDeal.emit(newDeal);
  }
}
