import { Component, computed, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DealStoreService } from '../../core/services/deal-store.service';
import { I18nService } from '../../core/services/i18n.service';
import { BankTransaction } from '../../core/models';

import { AppCurrencyPipe, AppDatePipe } from '../../core/pipes';
import { DealSearchPickerComponent } from '../../components/deal-search-picker/deal-search-picker.component';
import { NoticeModalComponent } from '../../components/notice-modal/notice-modal.component';
import { NoticePreviewModalComponent } from '../../components/notice-preview-modal/notice-preview-modal.component';
import { GlassButtonComponent, ReconciliationReportModalComponent } from '../../components';
import { FitValueDirective } from '../../core/directives';

/**
 * Vista de Conciliación Bancaria Automática (Chase CSV).
 * Empareja depósitos recibidos con contratos BHPH mediante algoritmos
 * de coincidencia difusa (Fuzzy Matching) y similitud de nombres Zelle/ATM/CashApp con avisos previos.
 */
@Component({
  selector: 'app-reconciliation',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    AppCurrencyPipe,
    AppDatePipe,
    DealSearchPickerComponent,
    NoticeModalComponent,
    NoticePreviewModalComponent,
    GlassButtonComponent,
    ReconciliationReportModalComponent,
    FitValueDirective,
  ],
  templateUrl: './reconciliation.component.html',
  styleUrls: ['./reconciliation.component.css'],
})
export class ReconciliationComponent implements OnInit, OnDestroy {
  public store = inject(DealStoreService);
  public i18n = inject(I18nService);

  /** Estado visual cuando un archivo se arrastra sobre el dropzone. */
  public isDraggingOver = signal<boolean>(false);
  private unlistenTauriDrop?: () => void;

  public async ngOnInit(): Promise<void> {
    // En Tauri v2, el drag-and-drop nativo de archivos desde el Explorador de Windows
    // se despacha vía getCurrentWebview().onDragDropEvent en lugar del evento DOM 'drop'.
    // PWA Web: utiliza eventos estándar HTML5 (dragover / drop)
        });
      } catch (err) {
        console.warn('[Reconciliation] No se pudo suscribir a onDragDropEvent de Tauri:', err);
      }
    }
  }

  public ngOnDestroy(): void {
    if (this.unlistenTauriDrop) {
      this.unlistenTauriDrop();
      this.unlistenTauriDrop = undefined;
    }
  }

  public onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDraggingOver.set(true);
  }

  public onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDraggingOver.set(false);
  }

  public async onDrop(event: DragEvent): Promise<void> {
    event.preventDefault();
    event.stopPropagation();
    this.isDraggingOver.set(false);
    const files = event.dataTransfer?.files;
    if (!files || files.length === 0) return;
    for (let i = 0; i < files.length; i++) {
      await this.store.handleChaseFile(files[i]);
    }
  }

  // --- Selección individual y múltiple para reportes y exportación ---
  public selectedTxIds = signal<Set<number>>(new Set());
  public isReportModalOpen = signal<boolean>(false);
  public isAdvancedFiltersOpen = signal<boolean>(false);

  public selectedTxsList = computed<BankTransaction[]>(() => {
    const ids = this.selectedTxIds();
    return this.store.bankTransactions().filter((t) => t.id && ids.has(t.id));
  });

  public selectedCount = computed(() => this.selectedTxIds().size);

  public isAllSelected = computed(() => {
    const list = this.store.filteredTransactions();
    return list.length > 0 && list.every((t) => t.id && this.selectedTxIds().has(t.id));
  });

  public hasActiveAdvancedFilters = computed(() => {
    return !!(
      this.store.reconciliationDateFrom() ||
      this.store.reconciliationDateTo() ||
      this.store.reconciliationMinAmount() !== null ||
      this.store.reconciliationMaxAmount() !== null
    );
  });


  public onChaseUpload(event: Event): void {
    this.store.handleChaseUpload(event);
  }

  public onCsvUpload(event: Event): void {
    this.store.handleChaseUpload(event);
  }

  public onApplySingle(tx: BankTransaction, dealId: string): void {
    this.store.applySingleReconciliation(tx, dealId);
  }

  public onApplyAllAutoMatches(): void {
    this.store.applyAllAutoMatches();
  }

  public onOpenSplitModal(tx: BankTransaction): void {
    this.store.openSplitModal(tx);
  }

  public onOpenNoticeModal(): void {
    this.store.openNoticeModal();
  }

  public onCloseNoticeModal(): void {
    this.store.closeNoticeModal();
  }

  public onSubmitNotice(notice: any): void {
    this.store.createPaymentNotice(notice);
  }

  public onOpenPreviewNotice(noticeId: number): void {
    const notice = this.store.paymentNotices().find((n) => n.id === noticeId);
    if (notice) {
      this.store.openPreviewNoticeImage(notice);
    }
  }

  public onClosePreviewNotice(): void {
    this.store.closePreviewNoticeImage();
  }

  public onDismissNotice(noticeId?: number): void {
    if (noticeId && confirm(this.i18n.t().dialogs.dismissNoticeConfirm)) {
      this.store.dismissPaymentNotice(noticeId);
    }
  }

  public onRevertPayment(tx: BankTransaction): void {
    if (!tx.id) return;
    const msg = this.i18n.currentLang() === 'es'
      ? `¿Estás seguro de revertir este pago conciliado del contrato #${tx.matched_deal_id || ''}? Se restaurará el saldo adeudado del cliente y el movimiento volverá a pendiente.`
      : `Are you sure you want to revert this reconciled payment for deal #${tx.matched_deal_id || ''}? Balance will be restored and transaction will return to pending.`;
    if (confirm(msg)) {
      this.store.revertReconciliation(tx.id);
    }
  }

  public onIgnoreTx(tx: BankTransaction): void {
    if (tx.id) {
      this.store.ignoreBankTransaction(tx.id);
    }
  }

  public onUnignoreTx(tx: BankTransaction): void {
    if (tx.id) {
      this.store.unignoreBankTransaction(tx.id);
    }
  }

  public onDeleteTx(tx: BankTransaction): void {
    if (!tx.id) return;
    const msg = this.i18n.currentLang() === 'es'
      ? `¿Eliminar permanentemente este movimiento bancario de $${tx.amount.toFixed(2)} (${tx.raw_description.substring(0, 40)}...)? Esta acción no se puede deshacer.`
      : `Permanently delete this bank transaction of $${tx.amount.toFixed(2)}? This action cannot be undone.`;
    if (confirm(msg)) {
      this.store.deleteBankTransaction(tx.id);
    }
  }

  public onClearMatch(tx: BankTransaction): void {
    this.store.clearTransactionDealMatch(tx);
  }

  public onSearchInput(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.store.reconciliationSearchTerm.set(val);
  }

  public onChannelChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.store.reconciliationChannelFilter.set(val);
  }

  /**
   * Determina si transcurrieron 48 horas hábiles (2 días laborables) desde la fecha del comprobante.
   */
  public isOver48BusinessHours(notice: import('../../core/models').PaymentNotice): boolean {
    if (!notice.notice_date) return false;
    const parts = notice.notice_date.split('-');
    if (parts.length < 3) return false;
    const noticeDate = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (isNaN(noticeDate.getTime())) return false;

    const now = new Date();
    let current = new Date(noticeDate);
    let businessDays = 0;
    while (current < now) {
      current.setDate(current.getDate() + 1);
      const day = current.getDay();
      if (day !== 0 && day !== 6) { // Excluir sábado y domingo
        businessDays++;
      }
    }
    return businessDays >= 2;
  }

  // --- Operaciones de Selección y Generación de Reportes ---

  public toggleSelectTx(id: number, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.selectedTxIds.update((set) => {
      const next = new Set(set);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  public toggleSelectAll(): void {
    const list = this.store.filteredTransactions();
    const allSelected = list.length > 0 && list.every((t) => t.id && this.selectedTxIds().has(t.id));

    this.selectedTxIds.update((set) => {
      const next = new Set(set);
      if (allSelected) {
        list.forEach((t) => {
          if (t.id) next.delete(t.id);
        });
      } else {
        list.forEach((t) => {
          if (t.id) next.add(t.id);
        });
      }
      return next;
    });
  }

  public clearSelection(): void {
    this.selectedTxIds.set(new Set());
  }

  public openReportModal(): void {
    this.isReportModalOpen.set(true);
  }

  public closeReportModal(): void {
    this.isReportModalOpen.set(false);
  }

  public toggleAdvancedFilters(): void {
    this.isAdvancedFiltersOpen.update((v) => !v);
  }

  public onDateFromChange(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.store.reconciliationDateFrom.set(val);
  }

  public onDateToChange(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.store.reconciliationDateTo.set(val);
  }

  public onMinAmountChange(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    const num = val ? parseFloat(val) : null;
    this.store.reconciliationMinAmount.set(isNaN(num as number) ? null : num);
  }

  public onMaxAmountChange(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    const num = val ? parseFloat(val) : null;
    this.store.reconciliationMaxAmount.set(isNaN(num as number) ? null : num);
  }

  public onResetAllFilters(): void {
    this.store.resetAllFilters();
  }
}


