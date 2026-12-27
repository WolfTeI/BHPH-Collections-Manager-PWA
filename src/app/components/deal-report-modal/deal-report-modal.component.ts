import {
  Component,
  EventEmitter,
  Input,
  OnInit,
  Output,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EnrichedDeal, Payment, PupInstallment } from '../../core/models';
import { PdfGeneratorService } from '../../core/services/pdf-generator.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';

/**
 * Componente Modal para la Configuración, Personalización y Generación
 * del Estado de Cuenta Individual y Auditoría del Deal (PDF y CSV).
 */
@Component({
  selector: 'app-deal-report-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './deal-report-modal.component.html',
  styleUrls: ['./deal-report-modal.component.css'],
})
export class DealReportModalComponent implements OnInit {
  private pdfGenerator = inject(PdfGeneratorService);
  public i18n = inject(I18nService);
  private toast = inject(ToastService);

  @Input({ required: true }) deal!: EnrichedDeal;
  @Input() payments: Payment[] = [];
  @Input() schedule: PupInstallment[] = [];

  @Output() close = new EventEmitter<void>();

  // Estado reactivo de configuración
  public exportFormat = signal<'pdf' | 'csv'>('pdf');
  public includeCreditScore = signal<boolean>(true);
  public includeFinancialSummary = signal<boolean>(true);
  public includePaymentHistory = signal<boolean>(true);
  public includePupSchedule = signal<boolean>(true);
  public includeInsurance = signal<boolean>(true);
  public includePayoffQuote = signal<boolean>(true);
  public customTitle = signal<string>('');
  public customNotes = signal<string>('');
  public isGenerating = signal<boolean>(false);

  ngOnInit(): void {
    const isEs = this.i18n.currentLang() === 'es';
    this.customTitle.set(
      isEs
        ? `Estado de Cuenta y Resumen Contractual - Deal #${this.deal.deal_id}`
        : `Customer Account Statement & Contract Audit - Deal #${this.deal.deal_id}`
    );
  }

  public onBackdropClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('modal-backdrop')) {
      this.close.emit();
    }
  }

  public async generateReport(): Promise<void> {
    if (this.isGenerating()) return;
    this.isGenerating.set(true);

    try {
      const options = {
        deal: this.deal,
        payments: this.payments,
        schedule: this.schedule,
        includeCreditScore: this.includeCreditScore(),
        includeFinancialSummary: this.includeFinancialSummary(),
        includePaymentHistory: this.includePaymentHistory(),
        includePupSchedule: this.includePupSchedule(),
        includeInsurance: this.includeInsurance(),
        includePayoffQuote: this.includePayoffQuote(),
        customTitle: this.customTitle().trim() || undefined,
        customNotes: this.customNotes().trim() || undefined,
        lang: this.i18n.currentLang(),
      };

      if (this.exportFormat() === 'pdf') {
        const saved = await this.pdfGenerator.generateDealStatement(options);
        if (saved) {
          this.close.emit();
        }
      } else {
        const saved = await this.pdfGenerator.generateDealStatementCsv(options);
        if (saved) {
          this.close.emit();
        }
      }
    } catch (err) {
      console.error('Error generando reporte individual del deal:', err);
      this.toast.error(
        this.i18n.currentLang() === 'es'
          ? 'Error al generar el reporte del cliente'
          : 'Error generating customer report'
      );
    } finally {
      this.isGenerating.set(false);
    }
  }
}
