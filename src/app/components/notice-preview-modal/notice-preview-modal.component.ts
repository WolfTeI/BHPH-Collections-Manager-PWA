import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PaymentNotice } from '../../core/models';
import { I18nService } from '../../core/services/i18n.service';
import { AppCurrencyPipe } from '../../core/pipes/format-number.pipe';

/**
 * Visor modal para inspeccionar a pantalla completa el comprobante o captura de WhatsApp
 */
@Component({
  selector: 'app-notice-preview-modal',
  standalone: true,
  imports: [CommonModule, AppCurrencyPipe],
  templateUrl: './notice-preview-modal.component.html',
  styleUrls: ['./notice-preview-modal.component.css'],
})
export class NoticePreviewModalComponent {
  public i18n = inject(I18nService);
  @Input() notice: PaymentNotice | null = null;
  @Output() close = new EventEmitter<void>();
}
