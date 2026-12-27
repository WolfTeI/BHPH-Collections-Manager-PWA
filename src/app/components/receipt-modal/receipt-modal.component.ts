import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { OfficialReceipt } from '../../core/models';
import { I18nService } from '../../core/services/i18n.service';

import { PdfGeneratorService } from '../../core/services/pdf-generator.service';

/**
 * Componente modal para previsualizar, descargar e imprimir recibos oficiales con soporte multilenguaje (es/en).
 * Cumple con el principio de Separación de Intereses (SoC).
 */
@Component({
  selector: 'app-receipt-modal',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './receipt-modal.component.html',
  styleUrls: ['./receipt-modal.component.css'],
})
export class ReceiptModalComponent {
  public i18n = inject(I18nService);
  private pdfService = inject(PdfGeneratorService);

  @Input() receipt: OfficialReceipt | null = null;
  @Output() close = new EventEmitter<void>();

  public printReceipt(): void {
    window.print();
  }

  public async downloadPdf(): Promise<void> {
    if (this.receipt) {
      await this.pdfService.generateOfficialReceiptPdf(this.receipt);
    }
  }
}
