import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EnrichedDeal } from '../../core/models';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { DealStoreService } from '../../core/services/deal-store.service';

/**
 * Modal para visualizar y actualizar la cobertura, aseguradora y póliza de un Deal BHPH.
 * Ofrece accesos rápidos para intimar al cliente con el mensaje oficial de 24hs por seguro cancelado.
 */
@Component({
  selector: 'app-insurance-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './insurance-modal.component.html',
  styleUrls: ['./insurance-modal.component.css'],
})
export class InsuranceModalComponent implements OnInit {
  public i18n = inject(I18nService);
  public store = inject(DealStoreService);
  private toast = inject(ToastService);

  @Input({ required: true }) deal!: EnrichedDeal;
  @Output() close = new EventEmitter<void>();

  public company = signal<string>('');
  public policyNo = signal<string>('');
  public dueDate = signal<string>('');
  public status = signal<string>('Active');

  ngOnInit(): void {
    if (this.deal) {
      this.company.set(this.deal.insurance_company || '');
      this.policyNo.set(this.deal.insurance_policy_no || '');
      this.dueDate.set(this.deal.insurance_due_date || '');
      this.status.set(this.deal.insurance_status || 'Active');
    }
  }

  public async onSubmit(): Promise<void> {
    if (!this.deal) return;

    await this.store.saveInsuranceData(
      this.deal.deal_id,
      this.company(),
      this.policyNo(),
      this.dueDate(),
      this.status()
    );
    this.close.emit();
  }

  public onCopyCanceledNotice(): void {
    this.store.copyInsuranceCanceledMessage(this.deal);
  }

  public onSendWhatsAppNotice(): void {
    this.store.openInsuranceCanceledWhatsApp(this.deal);
  }
}
