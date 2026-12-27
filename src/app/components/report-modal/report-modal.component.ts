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
import { EnrichedDeal, DealDiscrepancy, MissingDealDiscrepancy } from '../../core/models';
import {
  AVAILABLE_REPORT_COLUMNS,
  ColumnDefinition,
  ReportColumnKey,
} from '../../core/services/pdf/accounts-report-pdf';
import { PdfGeneratorService } from '../../core/services/pdf-generator.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { AppCurrencyPipe } from '../../core/pipes';
import { FitValueDirective } from '../../core/directives/fit-value.directive';

export type DealsTab = 'active' | 'repo' | 'audit' | 'bulk' | 'paidoff';

/**
 * Componente Modal para la Configuración, Filtrado y Generación de Reportes
 * personalizados de Cuentas y Contratos (Activas, Repo, Auditoría y Liquidadas).
 */
@Component({
  selector: 'app-report-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, AppCurrencyPipe, FitValueDirective],
  templateUrl: './report-modal.component.html',
  styleUrls: ['./report-modal.component.css'],
})
export class ReportModalComponent implements OnInit {
  private pdfGenerator = inject(PdfGeneratorService);
  public i18n = inject(I18nService);
  private toast = inject(ToastService);

  @Input({ required: true }) tab: DealsTab = 'active';
  @Input() selectedDeals: EnrichedDeal[] = [];
  @Input() allDeals: EnrichedDeal[] = [];
  @Input() discrepancies: DealDiscrepancy[] = [];
  @Input() missingDeals: MissingDealDiscrepancy[] = [];

  @Output() close = new EventEmitter<void>();

  public availableColumns: ColumnDefinition[] = AVAILABLE_REPORT_COLUMNS;

  // Estado reactivo del modal
  public exportScope = signal<'selected' | 'all'>('selected');
  public exportFormat = signal<'pdf' | 'csv'>('pdf');
  public selectedColumnKeys = signal<Set<ReportColumnKey>>(new Set());
  public customTitle = signal<string>('');
  public customNotes = signal<string>('');
  public filterOnlyPastDue = signal<boolean>(false);
  public isGenerating = signal<boolean>(false);

  ngOnInit(): void {
    // Si no hay cuentas seleccionadas individualmente, usar por defecto todas las de la lista
    if (this.selectedDeals.length === 0) {
      this.exportScope.set('all');
    } else {
      this.exportScope.set('selected');
    }

    // Configurar columnas predeterminadas según la pestaña actual
    this.setDefaultColumns();
    this.setDefaultTitle();
  }

  /**
   * Establece las columnas recomendadas según la categoría auditada
   */
  public setDefaultColumns(): void {
    let defaults: ReportColumnKey[];
    switch (this.tab) {
      case 'active':
        defaults = [
          'deal_id',
          'buyer_name',
          'phone',
          'vehicle',
          'cadence',
          'contracted_payment',
          'next_due_date',
          'days_past_due',
          'due_amount',
          'principal_balance',
          'total_balance',
          'insurance',
          'status',
        ];
        break;
      case 'repo':
        defaults = [
          'deal_id',
          'buyer_name',
          'phone',
          'vehicle',
          'vin',
          'days_past_due',
          'due_amount',
          'total_balance',
          'status',
          'notes',
        ];
        break;
      case 'audit':
        defaults = [
          'deal_id',
          'buyer_name',
          'vehicle',
          'cadence',
          'due_amount',
          'days_past_due',
          'principal_balance',
          'total_balance',
          'status',
          'notes',
        ];
        break;
      case 'bulk':
        defaults = [
          'deal_id',
          'buyer_name',
          'phone',
          'vehicle',
          'vin',
          'total_balance',
          'status',
          'notes',
        ];
        break;
      case 'paidoff':
        defaults = [
          'deal_id',
          'buyer_name',
          'phone',
          'vehicle',
          'vin',
          'total_balance',
          'status',
          'notes',
        ];
        break;
    }
    this.selectedColumnKeys.set(new Set(defaults));
  }

  public setDefaultTitle(): void {
    const isEs = this.i18n.currentLang() === 'es';
    switch (this.tab) {
      case 'active':
        this.customTitle.set(isEs ? 'Reporte de Cuentas Activas y Cobranzas' : 'Active Accounts & Collections Report');
        break;
      case 'repo':
        this.customTitle.set(isEs ? 'Reporte de Recupero Vehicular (Repo & Castigo)' : 'Vehicle Repossession (Repo) Report');
        break;
      case 'audit':
        this.customTitle.set(isEs ? 'Reporte de Auditoría y Conciliación DealerCenter' : 'Audit & DealerCenter Discrepancy Report');
        break;
      case 'bulk':
        this.customTitle.set(isEs ? 'Reporte de Cesión de Cartera en Lote (Bulk Placement)' : 'Bulk Portfolio Placement Report');
        break;
      case 'paidoff':
        this.customTitle.set(isEs ? 'Reporte de Historial Cuentas Liquidadas' : 'Paid Off Accounts History Report');
        break;
    }
  }

  /**
   * Obtiene la lista final de cuentas enriquecidas a procesar
   */
  public dealsToExport = computed<EnrichedDeal[]>(() => {
    let source = this.exportScope() === 'selected' && this.selectedDeals.length > 0
      ? [...this.selectedDeals]
      : [...this.allDeals];

    if (this.filterOnlyPastDue()) {
      source = source.filter((d) => d.days_past_due > 0 || d.due_amount > 0);
    }
    return source;
  });

  public summaryCount = computed(() => this.dealsToExport().length);
  public summaryTotalDue = computed(() =>
    this.dealsToExport().reduce((acc, d) => acc + (Number(d.due_amount) || 0), 0)
  );
  public summaryTotalBalance = computed(() =>
    this.dealsToExport().reduce((acc, d) => acc + (Number(d.total_balance) || 0), 0)
  );

  public toggleColumn(key: ReportColumnKey): void {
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
    // Dejar al menos deal_id y buyer_name
    this.selectedColumnKeys.set(new Set(['deal_id', 'buyer_name']));
  }

  public getCategoryLabel(): string {
    const isEs = this.i18n.currentLang() === 'es';
    switch (this.tab) {
      case 'active':
        return isEs ? 'Cuentas Activas' : 'Active Accounts';
      case 'repo':
        return isEs ? 'Recupero Vehicular' : 'Vehicle Repo';
      case 'audit':
        return isEs ? 'Auditoría & Conciliación' : 'Audit & Reconciliation';
      case 'bulk':
        return isEs ? 'Cartera Cedida (Bulk)' : 'Bulk Portfolio';
      case 'paidoff':
        return isEs ? 'Historial Liquidadas' : 'Paid Off History';
    }
  }

  /**
   * Ejecuta la generación y descarga del reporte en el formato elegido
   */
  public async onGenerate(): Promise<void> {
    const deals = this.dealsToExport();
    if (deals.length === 0) {
      this.toast.warning(
        this.i18n.currentLang() === 'es'
          ? 'No hay cuentas para incluir en el reporte.'
          : 'No accounts to include in report.'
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
      const categoryName = this.getCategoryLabel();
      const scopeSummary = this.exportScope() === 'selected'
        ? `${deals.length} ${isEs ? 'cuentas seleccionadas individualmente' : 'manually selected accounts'}`
        : `${deals.length} ${isEs ? 'cuentas de la lista filtrada' : 'accounts from filtered list'}`;

      if (this.exportFormat() === 'pdf') {
        await this.pdfGenerator.generateAccountsReportPdf({
          title: this.customTitle() || `${isEs ? 'Reporte de' : 'Report on'} ${categoryName}`,
          categoryName,
          deals,
          selectedColumns: cols,
          lang: this.i18n.currentLang(),
          filterSummary: scopeSummary,
          customNotes: this.customNotes() || undefined,
        });
      } else {
        await this.pdfGenerator.generateAccountsReportCsv({
          categoryName,
          deals,
          selectedColumns: cols,
          lang: this.i18n.currentLang(),
        });
      }
      this.close.emit();
    } catch (err) {
      console.error('Error generando reporte:', err);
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
