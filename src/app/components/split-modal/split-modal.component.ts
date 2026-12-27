import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BankTransaction, EnrichedDeal, PaymentNotice, SplitPaymentItem } from '../../core/models';
import { I18nService } from '../../core/services/i18n.service';

import { AppCurrencyPipe } from '../../core/pipes/format-number.pipe';
import { DealSearchPickerComponent } from '../deal-search-picker/deal-search-picker.component';

/**
 * Componente modal para desglosar una transacción bancaria en múltiples deals.
 * Cumple con el principio de Separación de Intereses (SoC).
 */
@Component({
  selector: 'app-split-modal',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    AppCurrencyPipe,
    DealSearchPickerComponent,
  ],
  templateUrl: './split-modal.component.html',
  styleUrls: ['./split-modal.component.css'],
})
export class SplitModalComponent implements OnChanges {
  public i18n = inject(I18nService);
  @Input() transaction: BankTransaction | null = null;
  @Input() availableDeals: EnrichedDeal[] = [];
  @Input() pendingNotices: PaymentNotice[] = [];
  @Output() close = new EventEmitter<void>();
  @Output() submitSplit = new EventEmitter<{ transactionId: number; items: SplitPaymentItem[] }>();

  public rows: SplitPaymentItem[] = [
    { deal_id: '', amount: 0, note: '' },
    { deal_id: '', amount: 0, note: '' },
  ];

  public get activeNotices(): PaymentNotice[] {
    return (this.pendingNotices || []).filter((n) => n.status === 'Pending');
  }

  public get exactNoticesMatch(): PaymentNotice[] | null {
    if (!this.transaction) return null;
    const notices = this.activeNotices;
    const target = this.transaction.amount;
    const sumAll = notices.reduce((sum, n) => sum + (n.amount || 0), 0);
    if (Math.abs(sumAll - target) < 0.01 && notices.length > 0) {
      return notices;
    }
    return null;
  }

  public useNotice(notice: PaymentNotice): void {
    const newRow: SplitPaymentItem = {
      deal_id: notice.deal_id,
      amount: notice.amount,
      note: notice.reference_note || `Aviso ${notice.channel} ($${notice.amount})`,
    };

    const emptyIdx = this.rows.findIndex(r => !r.deal_id && (r.amount || 0) === 0);
    if (emptyIdx !== -1) {
      this.rows[emptyIdx] = newRow;
    } else {
      this.rows.push(newRow);
    }
  }

  public applyExactNoticesMatch(notices: PaymentNotice[]): void {
    this.rows = notices.map(n => ({
      deal_id: n.deal_id,
      amount: n.amount,
      note: n.reference_note || `Aviso ${n.channel} #${n.deal_id}`,
    }));
  }

  public ngOnChanges(changes: SimpleChanges): void {
    if (changes['transaction'] && this.transaction) {
      if (this.transaction.suggested_split?.items?.length) {
        this.rows = this.transaction.suggested_split.items.map((item) => ({
          deal_id: item.deal_id,
          amount: item.amount,
          note: item.note,
        }));
      } else {
        this.rows = [
          { deal_id: '', amount: 0, note: '' },
          { deal_id: '', amount: 0, note: '' },
        ];
      }
    }
  }

  public get totalSplit(): number {
    return this.rows.reduce((acc, r) => acc + (Number(r.amount) || 0), 0);
  }

  public get isValid(): boolean {
    if (!this.transaction) return false;
    const isSumValid = Math.abs(this.totalSplit - this.transaction.amount) < 0.01;
    // Filtrar filas con importe o deal para tolerar filas residuales sin asignar en 0
    const activeRows = this.rows.filter((r) => r.deal_id || Math.abs(Number(r.amount) || 0) > 0.001);
    if (activeRows.length === 0) return false;

    // Permitir montos negativos si la transacción original es negativa (ej. Debit Return ACH)
    const isNeg = this.transaction.amount < 0;
    const allDealsSelected = activeRows.every((r) => {
      const amt = Number(r.amount) || 0;
      if (!r.deal_id) return false;
      return isNeg ? amt < 0 : amt > 0;
    });

    return isSumValid && allDealsSelected;
  }

  public addRow(): void {
    this.rows.push({ deal_id: '', amount: 0, note: '' });
  }

  public removeRow(index: number): void {
    if (this.rows.length > 1) {
      this.rows.splice(index, 1);
    }
  }

  public toggleSalesRow(row: SplitPaymentItem): void {
    if (row.deal_id === 'SALES') {
      row.deal_id = '';
      if (row.note === 'Venta Externa / Financiera (Sales)') {
        row.note = '';
      }
    } else {
      row.deal_id = 'SALES';
      if (!row.note) {
        row.note = 'Venta Externa / Financiera (Sales)';
      }
    }
  }

  public saveSplit(): void {
    if (this.isValid && this.transaction?.id) {
      const activeRows = this.rows.filter(
        (r) => r.deal_id && Math.abs(Number(r.amount) || 0) > 0.001
      );
      this.submitSplit.emit({
        transactionId: this.transaction.id,
        items: activeRows.map((r) => ({
          ...r,
          amount: Number(r.amount),
        })),
      });
    }
  }
}
