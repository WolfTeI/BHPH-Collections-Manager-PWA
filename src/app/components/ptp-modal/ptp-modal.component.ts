import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EnrichedDeal } from '../../core/models';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';

/**
 * Componente modal para pactar formalmente una Promesa de Pago (Promise to Pay / PTP).
 * Pausa recordatorios agresivos y asienta el acuerdo con fecha comprometida y monto.
 */
@Component({
  selector: 'app-ptp-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './ptp-modal.component.html',
  styleUrls: ['./ptp-modal.component.css'],
})
export class PtpModalComponent implements OnInit {
  public i18n = inject(I18nService);
  private toast = inject(ToastService);

  @Input({ required: true }) deal!: EnrichedDeal;
  @Output() close = new EventEmitter<void>();
  @Output() submitPtp = new EventEmitter<{
    dealId: string;
    promiseDate: string;
    amount: number;
    note: string;
  }>();

  public promiseDate = signal<string>('');
  public amount = signal<number>(0);
  public note = signal<string>('');

  ngOnInit(): void {
    if (this.deal) {
      // Por defecto sugiere 5 días a partir de hoy
      const defaultDate = new Date();
      defaultDate.setDate(defaultDate.getDate() + 5);
      this.promiseDate.set(defaultDate.toISOString().substring(0, 10));

      const suggestedAmount = this.deal.due_amount > 0 ? this.deal.due_amount : this.deal.contracted_payment;
      this.amount.set(suggestedAmount);
      this.note.set('Acuerdo de pago comprometido con el cliente');
    }
  }

  public onSubmit(): void {
    if (!this.deal) return;
    if (!this.promiseDate().trim()) {
      this.toast.warning('Ingresá una fecha límite comprometida.');
      return;
    }
    if (this.amount() <= 0) {
      this.toast.warning('El monto comprometido debe ser mayor a cero.');
      return;
    }

    this.submitPtp.emit({
      dealId: this.deal.deal_id,
      promiseDate: this.promiseDate().trim(),
      amount: Number(this.amount()),
      note: this.note().trim() || 'Promesa de pago acordada',
    });
  }
}
