import { Component, EventEmitter, Input, Output, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EnrichedDeal, PaymentNotice } from '../../core/models';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { DealSearchPickerComponent } from '../deal-search-picker/deal-search-picker.component';

/**
 * Componente modal para registrar un aviso o comprobante de pago previo (Cash App, Zelle, ATM).
 * Permite adjuntar captura de WhatsApp/comprobante con previsualización en vivo.
 */
@Component({
  selector: 'app-notice-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, DealSearchPickerComponent],
  templateUrl: './notice-modal.component.html',
  styleUrls: ['./notice-modal.component.css'],
})
export class NoticeModalComponent {
  public i18n = inject(I18nService);
  private toast = inject(ToastService);
  @Input() availableDeals: EnrichedDeal[] = [];
  @Output() close = new EventEmitter<void>();
  @Output() submitNotice = new EventEmitter<PaymentNotice>();

  public selectedDealId = signal<string>('');
  public amount = signal<number>(0);
  public channel = signal<string>('Cash App');
  public payerName = signal<string>('');
  public referenceNote = signal<string>('');
  public noticeDate = signal<string>(new Date().toISOString().substring(0, 10));
  public imageData = signal<string | null>(null);
  public isDragging = signal<boolean>(false);

  public onDealSelected(dealId: string): void {
    this.selectedDealId.set(dealId);
    const deal = this.availableDeals.find((d) => d.deal_id === dealId);
    if (deal) {
      if (this.amount() <= 0) {
        this.amount.set(deal.due_amount > 0 ? deal.due_amount : deal.contracted_payment);
      }
      if (!this.payerName()) {
        this.payerName.set(deal.buyer_name);
      }
      if (!this.referenceNote()) {
        this.referenceNote.set(`Pago cuota ${deal.vehicle_desc}`);
      }
    }
  }

  public onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      this.processFile(input.files[0]);
    }
  }

  public onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDragging.set(true);
  }

  public onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.isDragging.set(false);
  }

  public onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDragging.set(false);
    if (event.dataTransfer?.files && event.dataTransfer.files[0]) {
      this.processFile(event.dataTransfer.files[0]);
    }
  }

  private processFile(file: File): void {
    if (!file.type.startsWith('image/')) {
      this.toast.error(this.i18n.t().modals.noticeModal.invalidFileAlert);
      return;
    }
    this.parseFileInfo(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      this.imageData.set(result);
    };
    reader.readAsDataURL(file);
  }

  /**
   * Extracción asistida: analiza el nombre del archivo para autocompletar monto, canal y fecha.
   */
  private parseFileInfo(file: File): void {
    const name = file.name;
    const amountMatch = name.match(/(?:\$|_|\b)([0-9]+(?:\.[0-9]{2})?)(?:\b|_)/);
    if (amountMatch && (!this.amount() || this.amount() <= 0)) {
      const parsed = parseFloat(amountMatch[1]);
      if (parsed > 10 && parsed < 20000) {
        this.amount.set(parsed);
      }
    }

    const lower = name.toLowerCase();
    if (lower.includes('cashapp') || lower.includes('cash_app') || lower.includes('cash app')) {
      this.channel.set('Cash App');
    } else if (lower.includes('zelle')) {
      this.channel.set('Zelle');
    } else if (lower.includes('atm') || lower.includes('cajero')) {
      this.channel.set('Depósito ATM');
    } else if (lower.includes('venmo')) {
      this.channel.set('Venmo');
    }

    const dateMatch = name.match(/(202\d)[\-_]?(\d{2})[\-_]?(\d{2})/);
    if (dateMatch) {
      this.noticeDate.set(`${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}`);
    }
  }

  public removeImage(): void {
    this.imageData.set(null);
  }

  public get isValid(): boolean {
    return !!this.selectedDealId() && this.amount() > 0 && !!this.channel() && !!this.noticeDate();
  }

  public onSubmit(): void {
    if (!this.isValid) return;

    const notice: PaymentNotice = {
      deal_id: this.selectedDealId(),
      amount: Number(this.amount()),
      channel: this.channel(),
      payer_name: this.payerName() || undefined,
      reference_note: this.referenceNote() || undefined,
      notice_date: this.noticeDate(),
      image_data: this.imageData() || undefined,
      status: 'InTransit',
    };

    this.submitNotice.emit(notice);
  }
}
