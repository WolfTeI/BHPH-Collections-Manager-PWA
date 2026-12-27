import {
  Component,
  EventEmitter,
  Input,
  OnInit,
  Output,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BankTransaction } from '../../core/models';
import {
  AVAILABLE_RECONCILIATION_COLUMNS,
  ReconciliationColumnDef,
  ReconciliationColumnKey,
} from '../../core/services/pdf/reconciliation-report-pdf';
import { PdfGeneratorService } from '../../core/services/pdf-generator.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { AppCurrencyPipe } from '../../core/pipes';
import { FitValueDirective } from '../../core/directives/fit-value.directive';

/**
 * Componente Modal para la Configuración, Filtrado y Generación de Reportes
 * de Conciliación Bancaria Chase (PDF y CSV).
 */
@Component({
  selector: 'app-reconciliation-report-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, AppCurrencyPipe, FitValueDirective],
  templateUrl: './reconciliation-report-modal.component.html',
  styleUrls: ['./reconciliation-report-modal.component.css'],
})
export class ReconciliationReportModalComponent implements OnInit {
  private pdfGenerator = inject(PdfGeneratorService);
  public i18n = inject(I18nService);
  private toast = inject(ToastService);

  @Input() selectedTransactions: BankTransaction[] = [];
  @Input() allTransactions: BankTransaction[] = [];

  @Output() close = new EventEmitter<void>();

  public availableColumns: ReconciliationColumnDef[] = AVAILABLE_RECONCILIATION_COLUMNS;

  // Estado reactivo del modal
  public exportScope = signal<'selected' | 'all'>('selected');
  public exportFormat = signal<'pdf' | 'csv'>('pdf');
  public selectedColumnKeys = signal<Set<ReconciliationColumnKey>>(new Set());
  public customTitle = signal<string>('');
  public customNotes = signal<string>('');
  public filterOnlyUnmatched = signal<boolean>(false);
  public isGenerating = signal<boolean>(false);

  ngOnInit(): void {
    if (this.selectedTransactions.length === 0) {
      this.exportScope.set('all');
    } else {
      this.exportScope.set('selected');
    }

    this.setDefaultColumns();
    this.setDefaultTitle();
  }

  public setDefaultColumns(): void {
    const defaults: ReconciliationColumnKey[] = [
      'date',
      'channel',
      'amount',
      'description',
      'extracted_payer',
      'matched_deal',
      'matched_client',
      'score',
      'status',
    ];
    this.selectedColumnKeys.set(new Set(defaults));
  }

  public setDefaultTitle(): void {
    const isEs = this.i18n.currentLang() === 'es';
    this.customTitle.set(
      isEs
        ? 'Reporte de Conciliación Bancaria Chase'
        : 'Chase Bank Reconciliation Audit Report'
    );
  }

  public transactionsToExport = computed<BankTransaction[]>(() => {
    let source =
      this.exportScope() === 'selected' && this.selectedTransactions.length > 0
        ? [...this.selectedTransactions]
        : [...this.allTransactions];

    if (this.filterOnlyUnmatched()) {
      source = source.filter((t) => t.status === 'Unmatched');
    }
    return source;
  });

  public summaryCount = computed(() => this.transactionsToExport().length);
  public summaryTotalAmount = computed(() =>
    this.transactionsToExport().reduce((acc, t) => acc + (Number(t.amount) || 0), 0)
  );
  public summaryAppliedAmount = computed(() =>
    this.transactionsToExport()
      .filter((t) => t.status === 'Applied')
      .reduce((acc, t) => acc + (Number(t.amount) || 0), 0)
  );
  public summaryUnmatchedAmount = computed(() =>
    this.transactionsToExport()
      .filter((t) => t.status === 'Unmatched' || t.status === 'AutoMatch' || t.status === 'ProbableMatch')
      .reduce((acc, t) => acc + (Number(t.amount) || 0), 0)
  );

  public toggleColumn(key: ReconciliationColumnKey): void {
    this.selectedColumnKeys.update((set) => {
      const next = new Set(set);
      if (next.has(key)) {
        if (next.size <= 1) {
          this.toast.warning('Debe haber al menos una columna seleccionada.');
          return next;
        }
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }

  public selectAllColumns(): void {
    this.selectedColumnKeys.set(new Set(this.availableColumns.map((c) => c.key)));
  }

  public clearAllColumns(): void {
    this.selectedColumnKeys.set(new Set(['date', 'amount', 'description', 'status']));
  }

  public async onGenerate(): Promise<void> {
    const txs = this.transactionsToExport();
    if (txs.length === 0) {
      this.toast.warning(
        this.i18n.currentLang() === 'es'
          ? 'No hay movimientos bancarios para incluir en el reporte.'
          : 'No bank transactions to include in report.'
      );
      return;
    }

    const cols = Array.from(this.selectedColumnKeys());
    if (cols.length === 0) {
      this.toast.warning(
        this.i18n.currentLang() === 'es'
          ? 'Seleccioná al menos una columna para el informe.'
          : 'Select at least one column for the report.'
      );
      return;
    }

    this.isGenerating.set(true);

    try {
      const isEs = this.i18n.currentLang() === 'es';
      const scopeSummary =
        this.exportScope() === 'selected'
          ? `${txs.length} ${isEs ? 'movimientos seleccionados' : 'selected transactions'}`
          : `${txs.length} ${isEs ? 'movimientos de la lista filtrada' : 'filtered transactions'}`;

      if (this.exportFormat() === 'pdf') {
        await this.pdfGenerator.generateReconciliationReportPdf({
          title: this.customTitle() || (isEs ? 'Reporte de Conciliación Bancaria Chase' : 'Chase Bank Reconciliation Report'),
          transactions: txs,
          selectedColumns: cols,
          lang: this.i18n.currentLang(),
          filterSummary: scopeSummary,
          customNotes: this.customNotes() || undefined,
        });
      } else {
        await this.pdfGenerator.generateReconciliationReportCsv({
          transactions: txs,
          selectedColumns: cols,
          lang: this.i18n.currentLang(),
        });
      }
      this.close.emit();
    } catch (err) {
      console.error('Error generando reporte de conciliación:', err);
      this.toast.error(
        this.i18n.currentLang() === 'es'
          ? 'Ocurrió un error al generar el archivo.'
          : 'An error occurred while generating file.'
      );
    } finally {
      this.isGenerating.set(false);
    }
  }

  public onBackdropClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('modal-backdrop')) {
      this.close.emit();
    }
  }
}
