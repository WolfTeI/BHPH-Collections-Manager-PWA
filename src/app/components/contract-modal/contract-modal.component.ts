import { Component, EventEmitter, Input, Output, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EnrichedDeal, PupContract, PupInstallment } from '../../core/models';
import { I18nService } from '../../core/services/i18n.service';

import { AppCurrencyPipe } from '../../core/pipes/format-number.pipe';

/**
 * Componente modal para administrar el cronograma de cuotas PUP y contratos de financiamiento.
 * Cumple con el principio de Separación de Intereses (SoC).
 */
@Component({
  selector: 'app-contract-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, AppCurrencyPipe],
  templateUrl: './contract-modal.component.html',
  styleUrls: ['./contract-modal.component.css'],
})
export class ContractModalComponent implements OnInit {
  public i18n = inject(I18nService);
  @Input() deal: EnrichedDeal | null = null;
  @Input() initialInstallments: PupInstallment[] = [];
  @Output() close = new EventEmitter<void>();
  @Output() submitContract = new EventEmitter<PupContract>();

  public installments: PupInstallment[] = [];

  public ngOnInit(): void {
    this.installments = JSON.parse(JSON.stringify(this.initialInstallments));
    if (this.installments.length === 0 && this.deal) {
      // Generar plantilla inicial de cuotas PUP
      this.installments = [
        {
          deal_id: this.deal.deal_id,
          sequence_num: 1,
          due_date: this.deal.next_due_date,
          amount: 400,
          tag_amount: 100,
          description: 'PUP 1 + TAG',
          installment_type: 'Pup',
          is_paid: false,
        },
        {
          deal_id: this.deal.deal_id,
          sequence_num: 2,
          due_date: this.deal.next_due_date,
          amount: 400,
          tag_amount: 100,
          description: 'PUP 2 + TAG',
          installment_type: 'Pup',
          is_paid: false,
        },
      ];
    }
  }

  public addPupRow(): void {
    if (!this.deal) return;
    const nextSeq = this.installments.length + 1;
    this.installments.push({
      deal_id: this.deal.deal_id,
      sequence_num: nextSeq,
      due_date: this.deal.next_due_date,
      amount: 400,
      tag_amount: 0,
      description: `PUP ${nextSeq}`,
      installment_type: 'Pup',
      is_paid: false,
    });
  }

  public saveContract(): void {
    if (!this.deal) return;
    const contract: PupContract = {
      deal_id: this.deal.deal_id,
      total_down_payment: this.deal.down_payment_balance,
      initial_down_paid: 0,
      frequency: 'weekly',
      monthly_payment_amount: this.deal.contracted_payment,
      first_monthly_date: this.deal.next_due_date,
      installments: this.installments,
    };
    this.submitContract.emit(contract);
  }
}
