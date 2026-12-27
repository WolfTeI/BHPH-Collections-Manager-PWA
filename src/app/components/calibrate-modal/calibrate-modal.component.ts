import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EnrichedDeal } from '../../core/models';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';

/**
 * Componente modal para calibrar manualmente el saldo de corte y días de mora
 * de una cuenta o contrato preexistente (migrada de DealerCenter, Excel o legacy).
 */
@Component({
  selector: 'app-calibrate-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './calibrate-modal.component.html',
  styleUrls: ['./calibrate-modal.component.css'],
})
export class CalibrateModalComponent implements OnInit {
  public i18n = inject(I18nService);
  private toast = inject(ToastService);

  @Input({ required: true }) deal!: EnrichedDeal;
  @Output() close = new EventEmitter<void>();
  @Output() submitCalibrate = new EventEmitter<{
    dealId: string;
    dueAmount: number;
    daysPastDue: number;
    nextDueDate: string;
    note: string;
  }>();

  public dueAmount = signal<number>(0);
  public daysPastDue = signal<number>(0);
  public nextDueDate = signal<string>('');
  public note = signal<string>('');

  ngOnInit(): void {
    if (this.deal) {
      this.dueAmount.set(this.deal.due_amount);
      this.daysPastDue.set(this.deal.days_past_due);
      this.nextDueDate.set(
        this.deal.next_due_date && this.deal.next_due_date.length >= 10
          ? this.deal.next_due_date.substring(0, 10)
          : new Date().toISOString().substring(0, 10)
      );
      this.note.set('Ajuste de saldo y días de corte contable');
    }
  }

  public onSubmit(): void {
    if (!this.deal) return;
    if (this.dueAmount() < 0) {
      this.toast.warning('El monto exigible no puede ser negativo.');
      return;
    }
    if (this.daysPastDue() < 0) {
      this.toast.warning('Los días de atraso no pueden ser negativos.');
      return;
    }
    if (!this.nextDueDate().trim()) {
      this.toast.warning('Seleccioná una fecha de próximo vencimiento válida.');
      return;
    }

    this.submitCalibrate.emit({
      dealId: this.deal.deal_id,
      dueAmount: Number(this.dueAmount()),
      daysPastDue: Math.floor(Number(this.daysPastDue())),
      nextDueDate: this.nextDueDate().trim(),
      note: this.note().trim() || 'Calibración de cuenta histórica',
    });
  }
}
